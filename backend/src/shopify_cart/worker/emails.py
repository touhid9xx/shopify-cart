"""Transactional email builders + best-effort enqueue helpers.

The HTML templates are table-based with inline styles so they render
consistently in Gmail, Outlook and Apple Mail. All user-supplied text is
HTML-escaped. Enqueueing never raises: email is a side effect and must not
break an API request.
"""

from __future__ import annotations

import html
from decimal import Decimal

from shopify_cart.config import get_settings
from shopify_cart.logging_config import get_logger
from shopify_cart.worker.tasks import send_email

logger = get_logger(__name__)

_BRAND = "Shopify Cart"
_INK = "#18181b"
_BODY_INK = "#3f3f46"
_MUTED = "#71717a"
_BORDER = "#e4e4e7"
_CANVAS = "#f4f4f5"
_FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"


# ----------------------------------------------------------------------
# Formatting helpers
# ----------------------------------------------------------------------
def _money(amount: Decimal | str | int) -> str:
    return f"${Decimal(str(amount)):,.2f}"


def _frontend_url() -> str:
    return get_settings().frontend_url.rstrip("/")


def _paragraph(text: str, *, muted: bool = False) -> str:
    color = _MUTED if muted else _BODY_INK
    return f'<p style="margin:0 0 14px;font-size:14px;line-height:1.65;color:{color};">{text}</p>'


def _panel(rows: list[tuple[str, str]]) -> str:
    """A subtle card with label/value rows (order summaries, receipts)."""
    parts: list[str] = []
    for i, (label, value) in enumerate(rows):
        border = "" if i == len(rows) - 1 else "border-bottom:1px solid #f1f1f3;"
        parts.append(
            f"<tr>"
            f'<td style="padding:12px 16px;{border}font-size:13px;color:{_MUTED};">'
            f"{label}</td>"
            f'<td align="right" style="padding:12px 16px;{border}font-size:13px;'
            f'font-weight:600;color:{_INK};">{value}</td>'
            f"</tr>"
        )

    return (
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        f'style="margin:4px 0 22px;background:#fafafa;border:1px solid {_BORDER};'
        f'border-radius:12px;">' + "".join(parts) + "</table>"
    )


def _button(label: str, url: str) -> str:
    return (
        '<table role="presentation" cellpadding="0" cellspacing="0" '
        'style="margin:4px 0 8px;">'
        f'<tr><td style="border-radius:10px;background:{_INK};">'
        f'<a href="{url}" style="display:inline-block;padding:12px 22px;'
        f"font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;"
        f'border-radius:10px;">{label}</a>'
        "</td></tr></table>"
    )


def _quote(text: str) -> str:
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        'style="margin:0 0 18px;"><tr>'
        f'<td style="padding:12px 16px;border-left:3px solid {_INK};'
        "background:#fafafa;border-radius:0 8px 8px 0;font-size:13px;"
        f'line-height:1.6;color:{_BODY_INK};">{text}</td>'
        "</tr></table>"
    )


def _layout(
    *,
    heading: str,
    body: str,
    preheader: str = "",
    eyebrow: str | None = None,
) -> str:
    eyebrow_html = (
        f'<p style="margin:0 0 8px;font-size:11px;letter-spacing:.12em;'
        f'text-transform:uppercase;color:{_MUTED};">{eyebrow}</p>'
        if eyebrow
        else ""
    )

    return f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>{heading}</title>
  </head>
  <body style="margin:0;padding:0;background:{_CANVAS};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
      {preheader}
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
           style="background:{_CANVAS};">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                 style="max-width:560px;font-family:{_FONT};">
            <tr>
              <td style="padding:0 4px 16px;">
                <span style="font-size:16px;font-weight:700;letter-spacing:-.01em;
                             color:{_INK};">{_BRAND}</span>
              </td>
            </tr>
            <tr>
              <td style="border-radius:16px;overflow:hidden;background:#ffffff;
                         border:1px solid {_BORDER};">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="height:5px;background:{_INK};
                               background-image:linear-gradient(90deg,#6d28d9,#0891b2);
                               font-size:0;line-height:0;">&nbsp;</td>
                  </tr>
                  <tr>
                    <td style="padding:32px;">
                      {eyebrow_html}
                      <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;
                                 font-weight:600;letter-spacing:-.02em;
                                 color:{_INK};">{heading}</h1>
                      {body}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 4px;color:{_MUTED};font-size:12px;
                         line-height:1.6;">
                You received this email because you have an account at {_BRAND}.
                <br />Questions? Just reply to this email.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>"""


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
        + _paragraph(
            "Your Shopify Cart account is ready. Browse the catalog, fill your "
            "cart and check out in seconds."
        )
        + _button("Start shopping", f"{_frontend_url()}/products")
        + _paragraph("Happy shopping!", muted=True)
    )
    _enqueue(
        to=to,
        subject=subject,
        text=text,
        html_body=_layout(
            eyebrow="Welcome",
            heading="Welcome aboard",
            preheader="Your Shopify Cart account is ready.",
            body=body,
        ),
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
        "Thanks for your order!\n\n"
        f"Order: #{order_id}\n"
        f"Items: {item_count}\n"
        f"Total: {_money(total)}\n\n"
        "We'll email you again when its status changes."
    )
    body = (
        _paragraph(
            "Thanks for your order! We&rsquo;ve received it and will email you "
            "again as soon as its status changes."
        )
        + _panel(
            [
                ("Order", f"#{order_id}"),
                ("Items", str(item_count)),
                ("Total", _money(total)),
            ]
        )
        + _button("View order", f"{_frontend_url()}/orders/{order_id}")
    )
    _enqueue(
        to=to,
        subject=subject,
        text=text,
        html_body=_layout(
            eyebrow="Order confirmation",
            heading=f"Order #{order_id} confirmed",
            preheader=f"Order #{order_id} · {_money(total)}",
            body=body,
        ),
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
        "We received your payment.\n\n"
        f"Order: #{order_id}\n"
        f"Payment: #{payment_id}\n"
        f"Amount: {_money(amount)}\n\n"
        "Your order is now marked as paid."
    )
    body = (
        _paragraph("We received your payment &mdash; thank you!")
        + _panel(
            [
                ("Order", f"#{order_id}"),
                ("Payment", f"#{payment_id}"),
                ("Amount", _money(amount)),
            ]
        )
        + _button("View order", f"{_frontend_url()}/orders/{order_id}")
    )
    _enqueue(
        to=to,
        subject=subject,
        text=text,
        html_body=_layout(
            eyebrow="Receipt",
            heading="Payment received",
            preheader=f"Payment of {_money(amount)} received for order #{order_id}.",
            body=body,
        ),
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

    body = _paragraph(html.escape(default_line)) + _panel(
        [
            ("Order", f"#{order_id}"),
            ("Status", html.escape(status)),
        ]
    )
    if message:
        body += _quote(html.escape(message))
    body += _button("View order", f"{_frontend_url()}/orders/{order_id}")

    _enqueue(
        to=to,
        subject=subject,
        text=text,
        html_body=_layout(
            eyebrow="Order update",
            heading=heading,
            preheader=default_line,
            body=body,
        ),
    )
