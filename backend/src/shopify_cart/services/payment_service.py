"""Payment business logic.

The gateway is the `merchants` SDK with its `dummy` provider: checkout
sessions are created and inspected through the SDK, while card-level
accept/decline decisions are made locally so the demo behaves
predictably (test card 4242… succeeds, 4000…0002 is declined).

Card numbers, expiry and CVC are validated and then discarded - they are
never persisted.
"""

from __future__ import annotations

import re
from datetime import UTC, datetime

from merchants import Client, PaymentState
from merchants.providers.dummy import DummyProvider
from sqlalchemy import select
from sqlalchemy.orm import Session

from shopify_cart.config import get_settings
from shopify_cart.exceptions import ConflictError, NotFoundError
from shopify_cart.kafka.events import OrderPaidEvent
from shopify_cart.kafka.producer import KafkaProducer
from shopify_cart.logging_config import get_logger
from shopify_cart.models.order import Order, OrderStatus
from shopify_cart.models.payment import Payment, PaymentStatus
from shopify_cart.models.user import User

logger = get_logger(__name__)

_DECLINE_PREFIX = "4000"
_DECLINE_SUFFIX = "0002"


# ----------------------------------------------------------------------
# Card helpers (pure - easy to unit test)
# ----------------------------------------------------------------------
def _digits(card_number: str) -> str:
    return re.sub(r"\D", "", card_number)


def luhn_valid(card_number: str) -> bool:
    """Validate a card number with the Luhn checksum."""
    digits = _digits(card_number)
    if not 12 <= len(digits) <= 19:
        return False
    total = 0
    for i, ch in enumerate(reversed(digits)):
        d = int(ch)
        if i % 2 == 1:
            d *= 2
            if d > 9:
                d -= 9
        total += d
    return total % 10 == 0


def card_decline_reason(card_number: str, exp_month: int, exp_year: int) -> str | None:
    """Return a human-readable reason to decline, or None to accept."""
    digits = _digits(card_number)
    if not luhn_valid(digits):
        return "Invalid card number."
    now = datetime.now(UTC)
    if (exp_year, exp_month) < (now.year, now.month):
        return "Card has expired."
    if digits.startswith(_DECLINE_PREFIX) and digits.endswith(_DECLINE_SUFFIX):
        return "Card declined by the issuer (test card)."
    return None


def _client() -> Client:
    # The demo gateway always reaches a terminal SUCCEEDED state; declines
    # are decided by card_decline_reason() before the provider is asked.
    return Client(provider=DummyProvider(always_state=PaymentState.SUCCEEDED))


# ----------------------------------------------------------------------
# Service
# ----------------------------------------------------------------------
class PaymentService:
    @staticmethod
    def get_by_id(db: Session, payment_id: int) -> Payment:
        payment = db.get(Payment, payment_id)
        if payment is None:
            raise NotFoundError(f"Payment {payment_id} not found.")
        return payment

    @staticmethod
    def list_for_order(db: Session, order_id: int, *, user: User) -> list[Payment]:
        order = db.get(Order, order_id)
        if order is None or (order.user_id != user.id and not user.is_admin):
            # Don't leak existence.
            raise NotFoundError(f"Order {order_id} not found.")

        return list(
            db.execute(
                select(Payment)
                .where(Payment.order_id == order_id)
                .order_by(Payment.created_at.desc())
            )
            .scalars()
            .all()
        )

    @staticmethod
    def create_intent(
        db: Session,
        *,
        user: User,
        order_id: int,
    ) -> tuple[Payment, str]:
        """Create (or reuse) a pending payment + hosted-checkout URL."""
        order = db.get(Order, order_id)
        if order is None or (order.user_id != user.id and not user.is_admin):
            raise NotFoundError(f"Order {order_id} not found.")

        if order.status == OrderStatus.PAID:
            raise ConflictError(f"Order {order_id} is already paid.")
        if order.status not in {OrderStatus.PENDING, OrderStatus.CONFIRMED}:
            raise ConflictError(
                f"Order {order_id} cannot be paid in status {order.status.value!r}."
            )

        # Idempotent: reuse an open attempt instead of spawning duplicates.
        existing = (
            db.execute(
                select(Payment)
                .where(
                    Payment.order_id == order_id,
                    Payment.status.in_([PaymentStatus.PENDING, PaymentStatus.PROCESSING]),
                )
                .order_by(Payment.created_at.desc())
            )
            .scalars()
            .first()
        )
        if existing is not None and existing.checkout_url:
            return existing, existing.checkout_url

        settings = get_settings()
        frontend = settings.frontend_url.rstrip("/")
        session = _client().payments.create_checkout(
            amount=order.total_amount,
            currency="USD",
            success_url=f"{frontend}/orders/{order.id}",
            cancel_url=f"{frontend}/orders/{order.id}",
            metadata={"order_id": order.id, "user_id": user.id},
        )

        payment = Payment(
            order_id=order.id,
            user_id=user.id,
            amount=order.total_amount,
            currency="USD",
            status=PaymentStatus.PENDING,
            provider=session.provider,
            provider_reference=session.session_id,
            checkout_url=session.redirect_url,
        )
        db.add(payment)
        db.commit()
        db.refresh(payment)

        logger.info(
            "payment_intent_created",
            payment_id=payment.id,
            order_id=order.id,
            amount=str(payment.amount),
            provider=payment.provider,
        )
        return payment, session.redirect_url

    @staticmethod
    async def confirm(
        db: Session,
        producer: KafkaProducer,
        *,
        user: User,
        payment_id: int,
        card_number: str,
        exp_month: int,
        exp_year: int,
    ) -> Payment:
        """Process a card payment. Returns the payment in its final state."""
        payment = db.get(Payment, payment_id)
        if payment is None or (payment.user_id != user.id and not user.is_admin):
            raise NotFoundError(f"Payment {payment_id} not found.")

        # Idempotent: confirming a succeeded payment is a no-op.
        if payment.status == PaymentStatus.SUCCEEDED:
            return payment
        if payment.status not in {PaymentStatus.PENDING, PaymentStatus.PROCESSING}:
            raise ConflictError(
                f"Payment {payment_id} cannot be confirmed in status {payment.status.value!r}."
            )

        reason = card_decline_reason(card_number, exp_month, exp_year)
        if reason is not None:
            payment.status = PaymentStatus.FAILED
            payment.failure_reason = reason
            db.commit()
            db.refresh(payment)
            logger.info("payment_declined", payment_id=payment.id, reason=reason)
            return payment

        provider_state = _client().payments.get(payment.provider_reference or "")
        if provider_state.state is not PaymentState.SUCCEEDED:
            payment.status = PaymentStatus.FAILED
            payment.failure_reason = f"Provider state: {provider_state.state.value}"
            db.commit()
            db.refresh(payment)
            logger.warning(
                "payment_provider_failed",
                payment_id=payment.id,
                state=provider_state.state.value,
            )
            return payment

        payment.status = PaymentStatus.SUCCEEDED
        payment.paid_at = datetime.now(UTC)

        order = db.get(Order, payment.order_id)
        if order is not None and order.status in {OrderStatus.PENDING, OrderStatus.CONFIRMED}:
            order.status = OrderStatus.PAID

        db.commit()
        db.refresh(payment)

        # Event only after the commit succeeds.
        if order is not None:
            event = OrderPaidEvent(
                order_id=order.id,
                user_id=order.user_id,
                payment_id=payment.id,
                amount=payment.amount,
            )
            await producer.publish("order.paid", event, key=str(order.id))

        logger.info(
            "payment_succeeded",
            payment_id=payment.id,
            order_id=payment.order_id,
            amount=str(payment.amount),
        )
        return payment

    @staticmethod
    def refund(db: Session, *, admin: User, payment_id: int) -> Payment:
        payment = PaymentService.get_by_id(db, payment_id)
        if payment.status != PaymentStatus.SUCCEEDED:
            raise ConflictError(
                f"Only succeeded payments can be refunded (current: {payment.status.value})."
            )

        payment.status = PaymentStatus.REFUNDED
        db.commit()
        db.refresh(payment)

        logger.info(
            "payment_refunded",
            payment_id=payment.id,
            order_id=payment.order_id,
            admin_id=admin.id,
        )
        return payment
