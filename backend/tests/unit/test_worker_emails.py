"""Unit tests for transactional email builders and enqueueing."""

from __future__ import annotations

from decimal import Decimal
from types import SimpleNamespace
from typing import Any

import pytest

from shopify_cart.worker import emails


class _FakeTask:
    def __init__(self) -> None:
        self.calls: list[dict[str, Any]] = []

    def delay(self, **kwargs: Any) -> None:
        self.calls.append(kwargs)


def _capture(monkeypatch: pytest.MonkeyPatch) -> dict[str, Any]:
    captured: dict[str, Any] = {}

    def fake_enqueue(**kwargs: Any) -> None:
        captured.update(kwargs)

    monkeypatch.setattr(emails, "_enqueue", fake_enqueue)
    return captured


# ----------------------------------------------------------------------
# Enqueue behaviour
# ----------------------------------------------------------------------
def test_enqueue_skips_when_email_disabled(monkeypatch: pytest.MonkeyPatch) -> None:
    fake = _FakeTask()
    monkeypatch.setattr(emails, "send_email", fake)
    monkeypatch.setattr(emails, "get_settings", lambda: SimpleNamespace(email_enabled=False))

    emails._enqueue(to="a@b.c", subject="s", text="t", html_body="<p>t</p>")

    assert fake.calls == []


def test_enqueue_dispatches_when_enabled(monkeypatch: pytest.MonkeyPatch) -> None:
    fake = _FakeTask()
    monkeypatch.setattr(emails, "send_email", fake)
    monkeypatch.setattr(emails, "get_settings", lambda: SimpleNamespace(email_enabled=True))

    emails._enqueue(to="a@b.c", subject="s", text="t", html_body="<p>t</p>")

    assert len(fake.calls) == 1
    assert fake.calls[0]["to"] == "a@b.c"


def test_enqueue_never_raises(monkeypatch: pytest.MonkeyPatch) -> None:
    class _Boom:
        def delay(self, **kwargs: Any) -> None:
            raise RuntimeError("broker down")

    monkeypatch.setattr(emails, "send_email", _Boom())
    monkeypatch.setattr(emails, "get_settings", lambda: SimpleNamespace(email_enabled=True))

    emails._enqueue(to="a@b.c", subject="s", text="t", html_body="<p>t</p>")


# ----------------------------------------------------------------------
# Templates
# ----------------------------------------------------------------------
def test_order_confirmation_content(monkeypatch: pytest.MonkeyPatch) -> None:
    captured = _capture(monkeypatch)

    emails.send_order_confirmation(to="x@y.z", order_id=7, total=Decimal("19.99"), item_count=2)

    assert "#7" in captured["subject"]
    assert "19.99" in captured["text"]
    assert "$19.99" in captured["html_body"]
    assert "Order #7 confirmed" in captured["html_body"]


def test_payment_receipt_content(monkeypatch: pytest.MonkeyPatch) -> None:
    captured = _capture(monkeypatch)

    emails.send_payment_receipt(to="x@y.z", order_id=3, payment_id=9, amount=Decimal("42.00"))

    assert "order #3" in captured["subject"]
    assert "$42.00" in captured["text"]


def test_status_email_includes_admin_message(monkeypatch: pytest.MonkeyPatch) -> None:
    captured = _capture(monkeypatch)

    emails.send_order_status_email(
        to="x@y.z", order_id=1, status="rejected", message="Out of stock"
    )

    assert "Out of stock" in captured["text"]
    assert "Out of stock" in captured["html_body"]


def test_welcome_email_escapes_user_name(monkeypatch: pytest.MonkeyPatch) -> None:
    captured = _capture(monkeypatch)

    emails.send_welcome_email(to="x@y.z", full_name="<script>alert(1)</script>")

    assert "<script>" not in captured["html_body"]
    assert "&lt;script&gt;" in captured["html_body"]
