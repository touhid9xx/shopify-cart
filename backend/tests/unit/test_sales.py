"""Unit tests for sale pricing helpers (no DB)."""

from __future__ import annotations

from decimal import Decimal

from shopify_cart.services.sale_service import percent_off, price_from_percent


def test_percent_off() -> None:
    assert percent_off(Decimal("100.00"), Decimal("75.00")) == 25
    assert percent_off(Decimal("19.99"), Decimal("9.99")) == 50


def test_percent_off_zero_price() -> None:
    assert percent_off(Decimal("0"), Decimal("0")) == 0


def test_price_from_percent() -> None:
    assert price_from_percent(Decimal("19.99"), 10) == Decimal("17.99")


def test_price_from_percent_rounds_to_cents() -> None:
    # 9.99 * 0.85 = 8.4915 -> 8.49
    assert price_from_percent(Decimal("9.99"), 15) == Decimal("8.49")
