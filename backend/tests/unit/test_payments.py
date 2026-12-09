"""Unit tests for the payment card helpers (no DB, no gateway)."""

from __future__ import annotations

from shopify_cart.services.payment_service import (
    card_decline_reason,
    luhn_valid,
)


def test_luhn_accepts_known_test_card() -> None:
    assert luhn_valid("4242 4242 4242 4242") is True


def test_luhn_accepts_decline_test_card() -> None:
    # Stripe's classic decline card is a well-formed number.
    assert luhn_valid("4000 0000 0000 0002") is True


def test_luhn_rejects_bad_number() -> None:
    assert luhn_valid("1234 5678 9012 3456") is False


def test_luhn_rejects_too_short() -> None:
    assert luhn_valid("4242") is False


def test_expired_card_is_declined() -> None:
    assert card_decline_reason("4242 4242 4242 4242", 1, 2020) == "Card has expired."


def test_decline_test_card_is_rejected() -> None:
    assert (
        card_decline_reason("4000 0000 0000 0002", 12, 2030)
        == "Card declined by the issuer (test card)."
    )


def test_valid_card_is_accepted() -> None:
    assert card_decline_reason("4242 4242 4242 4242", 12, 2030) is None
