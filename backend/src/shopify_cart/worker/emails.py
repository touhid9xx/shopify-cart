"""Transactional email builders + best-effort enqueue helpers.

All user-supplied text is HTML-escaped. Enqueueing never raises: email is a
side effect and must not break an API request.
"""

from __future__ import annotations

import html
from decimal import Decimal

from shopify_cart.config import get_settings
from shopify_cart.logging_config import get_logger
from shopify_cart.worker.tasks import send_email

logger = get_logger(__name__)

_BRAND = "Shopify Cart"


# ----------------------------------------------------------------------
# Small helpers
# ----------------------------------------------------------------------
def _money(amount: Decimal | str | int) -> str:
    return f"${Decimal(str(amount)):,.2f}"


def _layout(*, heading: str, body: str) -> str:
    return f"""<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f5f5f5;font-family:Segoe UI,Arial,sans-serif;color:#171717;">
    <div style="max-width:560px;margin:0 auto;padding:32px 16px;">
      <div style="padding:24px;border-radius:16px;background:#ffffff;border:1px solid #e5e5e5;">
        <p style="margin:0 0 24px;font-size:18px;font-weight:700;letter-spacing:-0.01em;">{_BRAND}</p>
        <h1 style="margin:0 0 16px;font-size:22px;">{heading}</h1>
        {body}
        <hr style="margin:24px 0;border:none;border-top:1px solid #e5e5e5;" />
        <p style="margin:0;font-size:12px;color:#737373;">
          You received this email because you have an account at {_BRAND}.
        </p>
      </div>
    </div>
  </body>
</html>"""


def _paragraph(text: str) -> str:
    return f'<p style="margin:0 0 12px;font-size:14px;line-height:1.6;">{text}</p>'


def _enqueue(*, to: str | None, subject: str, text: str, html_body: str) -> None:
    if not to:
        return
    if not get_settings().email_enabled:
        logger.info("email_skipped_disabled", to=to, subject=subject)
        return
    try:
        send_email.delay(to=to, subject=subject, text=text, html=html_body)
    except Exception as exc:  # noqa: BLE001 - email must never break a request
        logger.warning("email_enqueue_failed", to=to, subject=subject, error=str(exc))


# ----------------------------------------------------------------------
# Notifications
# ----------------------------------------------------------------------
def send_welcome_email(*, to: str, full_name: str | None) -> None:
    greeting = f"Hi {full_name}," if full_name else "Hi there,"
    subject = "Welcome to Shopify Cart"
    text = (
        f"{greeting}\n\n"
        "Welcome to Shopify Cart! Your account is ready.\n"
        "Browse the catalog, fill your cart and check out in seconds.\n\n"
        "Happy shopping!"
    )
    body = (
        _paragraph(html.escape(greeting))
        + _paragraph("Welcome to Shopify Cart! Your account is ready.")
        + _paragraph("Browse the catalog, fill your cart and check out in seconds.")
        + _paragraph("Happy shopping!")
    )
    _enqueue(
        to=to, subject=subject, text=text, html_body=_layout(heading="Welcome aboard", body=body)
    )


def send_order_confirmation(
    *,
    to: str,
    order_id: int,
    total: Decimal | str,
    item_count: int,
) -> None:
    subject = f"Order #{order_id} placed"
    text = (
        f"Thanks for your order!\n\n"
        f"Order: #{order_id}\n"
        f"Items: {item_count}\n"
        f"Total: {_money(total)}\n\n"
        "We'll email you again when its status changes."
    )
    body = (
        _paragraph(f"Thanks for your order <strong>#{order_id}</strong>!")
        + _paragraph(f"Items: {item_count}")
        + _paragraph(f"Total: <strong>{_money(total)}</strong>")
        + _paragraph("We'll email you again when its status changes.")
    )
    _enqueue(
        to=to, subject=subject, text=text, html_body=_layout(heading="Order received", body=body)
    )


def send_payment_receipt(
    *,
    to: str,
    order_id: int,
    payment_id: int,
    amount: Decimal | str,
) -> None:
    subject = f"Payment received for order #{order_id}"
    text = (
        f"We received your payment.\n\n"
        f"Order: #{order_id}\n"
        f"Payment: #{payment_id}\n"
        f"Amount: {_money(amount)}\n\n"
        "Your order is now marked as paid."
    )
    body = (
        _paragraph("We received your payment.")
        + _paragraph(f"Order: <strong>#{order_id}</strong>")
        + _paragraph(f"Payment: #{payment_id}")
        + _paragraph(f"Amount: <strong>{_money(amount)}</strong>")
        + _paragraph("Your order is now marked as paid.")
    )
    _enqueue(
        to=to, subject=subject, text=text, html_body=_layout(heading="Payment received", body=body)
    )


_STATUS_COPY: dict[str, tuple[str, str]] = {
    "confirmed": ("Order accepted", "Your order was accepted and is being prepared."),
    "shipped": ("Your order shipped", "Good news - your order is on its way."),
    "delivered": ("Order delivered", "Your order was delivered. Enjoy!"),
    "cancelled": ("Order cancelled", "Your order was cancelled."),
    "rejected": ("Order rejected", "Unfortunately your order was rejected."),
    "paid": ("Order paid", "We received your payment."),
}


def send_order_status_email(
    *,
    to: str,
    order_id: int,
    status: str,
    message: str | None = None,
) -> None:
    heading, default_line = _STATUS_COPY.get(
        status, ("Order update", f"Your order status is now {status}.")
    )
    subject = f"{heading} - order #{order_id}"
    note = f"\n\nMessage from the shop: {message}" if message else ""
    text = f"{default_line}\n\nOrder: #{order_id}\nStatus: {status}{note}"
    body = (
        _paragraph(html.escape(default_line))
        + _paragraph(f"Order: <strong>#{order_id}</strong>")
        + _paragraph(f"Status: {html.escape(status)}")
    )
    if message:
        body += _paragraph(f"Message from the shop: {html.escape(message)}")
    _enqueue(to=to, subject=subject, text=text, html_body=_layout(heading=heading, body=body))
