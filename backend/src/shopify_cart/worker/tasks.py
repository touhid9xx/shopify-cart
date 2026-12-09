"""Celery tasks for background work."""

from __future__ import annotations

import smtplib
from email.message import EmailMessage
from typing import Any

from shopify_cart.config import get_settings
from shopify_cart.logging_config import get_logger
from shopify_cart.worker.celery_app import celery_app

logger = get_logger(__name__)


@celery_app.task(  # type: ignore[untyped-decorator]
    name="shopify_cart.worker.send_email",
    bind=True,
    max_retries=3,
    default_retry_delay=30,
)
def send_email(
    self: Any,
    *,
    to: str,
    subject: str,
    text: str,
    html: str | None = None,
) -> str:
    """Deliver one email over SMTP. Retries transient failures.

    Returns "sent" or "disabled" (when EMAIL_ENABLED is false).
    """
    settings = get_settings()

    if not settings.email_enabled:
        logger.info("email_skipped_disabled", to=to, subject=subject)
        return "disabled"

    msg = EmailMessage()
    msg["From"] = settings.email_sender
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")

    try:
        with smtplib.SMTP(
            settings.email_host,
            settings.email_port,
            timeout=20,
        ) as smtp:
            if settings.email_use_tls:
                smtp.starttls()
            if settings.email_host_user:
                smtp.login(settings.email_host_user, settings.email_host_password)
            smtp.send_message(msg)
    except (OSError, smtplib.SMTPException) as exc:
        logger.warning("email_send_failed", to=to, subject=subject, error=str(exc))
        raise self.retry(exc=exc) from exc

    logger.info("email_sent", to=to, subject=subject)
    return "sent"
