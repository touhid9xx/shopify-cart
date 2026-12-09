"""Payment endpoints - intents, confirmation, history, refunds."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Request, status

from shopify_cart.api.deps import CurrentAdmin, CurrentUser, DbSession
from shopify_cart.kafka.producer import KafkaProducer
from shopify_cart.models.payment import PaymentStatus
from shopify_cart.schemas.payment import (
    PaymentConfirmRequest,
    PaymentIntentRequest,
    PaymentIntentResponse,
    PaymentRead,
)
from shopify_cart.services.payment_service import PaymentService
from shopify_cart.worker.emails import send_payment_receipt

router = APIRouter(prefix="/payments", tags=["payments"])


def get_producer(request: Request) -> KafkaProducer:
    return request.app.state.kafka_producer  # type: ignore[no-any-return]


ProducerDep = Annotated[KafkaProducer, Depends(get_producer)]


@router.post(
    "/intents",
    response_model=PaymentIntentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create (or reuse) a payment intent for an order",
)
def create_intent(
    db: DbSession,
    user: CurrentUser,
    payload: PaymentIntentRequest,
) -> PaymentIntentResponse:
    payment, checkout_url = PaymentService.create_intent(db, user=user, order_id=payload.order_id)
    return PaymentIntentResponse(
        payment=PaymentRead.model_validate(payment),
        checkout_url=checkout_url,
    )


@router.get(
    "/order/{order_id}",
    response_model=list[PaymentRead],
    summary="List payment attempts for an order",
)
def list_payments(
    db: DbSession,
    user: CurrentUser,
    order_id: int,
) -> list[PaymentRead]:
    payments = PaymentService.list_for_order(db, order_id, user=user)
    return [PaymentRead.model_validate(p) for p in payments]


@router.post(
    "/{payment_id}/confirm",
    response_model=PaymentRead,
    summary="Confirm a payment with card details (dummy gateway)",
)
async def confirm_payment(
    db: DbSession,
    producer: ProducerDep,
    user: CurrentUser,
    payment_id: int,
    payload: PaymentConfirmRequest,
) -> PaymentRead:
    payment = await PaymentService.confirm(
        db,
        producer,
        user=user,
        payment_id=payment_id,
        card_number=payload.card_number,
        exp_month=payload.exp_month,
        exp_year=payload.exp_year,
    )

    if payment.status == PaymentStatus.SUCCEEDED:
        send_payment_receipt(
            to=user.email,
            order_id=payment.order_id,
            payment_id=payment.id,
            amount=payment.amount,
        )

    return PaymentRead.model_validate(payment)


@router.post(
    "/{payment_id}/refund",
    response_model=PaymentRead,
    summary="Refund a succeeded payment (admin only)",
)
def refund_payment(
    db: DbSession,
    admin: CurrentAdmin,
    payment_id: int,
) -> PaymentRead:
    payment = PaymentService.refund(db, admin=admin, payment_id=payment_id)
    return PaymentRead.model_validate(payment)
