"""Payment API integration tests - require MySQL running."""

from __future__ import annotations

import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from shopify_cart.db.session import SessionLocal


@pytest.fixture(autouse=True)
def _require_mysql() -> None:
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1")).scalar()
    except SQLAlchemyError as exc:
        pytest.skip(f"MySQL not available: {exc}")


def _make_user(client: TestClient) -> dict[str, str]:
    email = f"pay-user-{uuid.uuid4().hex[:8]}@example.com"
    client.post("/api/v1/auth/register", json={"email": email, "password": "pass12345"})
    tokens = client.post(
        "/api/v1/auth/login", json={"email": email, "password": "pass12345"}
    ).json()
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def _make_admin(client: TestClient) -> dict[str, str]:
    email = f"pay-admin-{uuid.uuid4().hex[:8]}@example.com"
    client.post("/api/v1/auth/register", json={"email": email, "password": "pass12345"})
    with SessionLocal() as db:
        uid = db.execute(text("SELECT id FROM users WHERE email=:e"), {"e": email}).scalar_one()
        db.execute(text("UPDATE users SET is_admin=1 WHERE id=:i"), {"i": uid})
        db.commit()
    tokens = client.post(
        "/api/v1/auth/login", json={"email": email, "password": "pass12345"}
    ).json()
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def _place_order(client: TestClient, user: dict[str, str], admin: dict[str, str]) -> int:
    sku = f"PAY-{uuid.uuid4().hex[:8].upper()}"
    product = client.post(
        "/api/v1/admin/products",
        headers=admin,
        json={"name": "Payable", "sku": sku, "price": "12.50"},
    ).json()
    inv = client.get(f"/api/v1/inventory/product/{product['id']}").json()[0]
    client.patch(
        f"/api/v1/inventory/{inv['id']}/adjust",
        headers=admin,
        json={"delta": 5},
    )

    r = client.post(
        "/api/v1/cart/items",
        headers=user,
        json={"product_id": product["id"], "quantity": 1},
    )
    assert r.status_code == 200, r.text

    r = client.post(
        "/api/v1/orders/checkout",
        headers=user,
        json={"shipping_address": "1 Test Street, Testville"},
    )
    assert r.status_code == 201, r.text
    return int(r.json()["id"])


def _intent(client: TestClient, user: dict[str, str], order_id: int) -> dict[str, object]:
    r = client.post("/api/v1/payments/intents", headers=user, json={"order_id": order_id})
    assert r.status_code == 201, r.text
    return r.json()


def _card(number: str) -> dict[str, object]:
    return {
        "card_number": number,
        "exp_month": 12,
        "exp_year": 2030,
        "cvc": "123",
        "cardholder_name": "Test User",
    }


def test_payment_success_marks_order_paid(client: TestClient) -> None:
    admin = _make_admin(client)
    user = _make_user(client)
    order_id = _place_order(client, user, admin)

    intent = _intent(client, user, order_id)
    assert intent["checkout_url"]
    payment_id = intent["payment"]["id"]  # type: ignore[index]

    r = client.post(
        f"/api/v1/payments/{payment_id}/confirm",
        headers=user,
        json=_card("4242 4242 4242 4242"),
    )
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "succeeded"

    order = client.get(f"/api/v1/orders/{order_id}", headers=user).json()
    assert order["status"] == "paid"

    # Idempotent: confirming again returns the succeeded payment.
    r = client.post(
        f"/api/v1/payments/{payment_id}/confirm",
        headers=user,
        json=_card("4242 4242 4242 4242"),
    )
    assert r.status_code == 200
    assert r.json()["status"] == "succeeded"


def test_payment_decline_keeps_order_pending(client: TestClient) -> None:
    admin = _make_admin(client)
    user = _make_user(client)
    order_id = _place_order(client, user, admin)

    intent = _intent(client, user, order_id)
    payment_id = intent["payment"]["id"]  # type: ignore[index]

    r = client.post(
        f"/api/v1/payments/{payment_id}/confirm",
        headers=user,
        json=_card("4000 0000 0000 0002"),
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "failed"
    assert body["failure_reason"]

    order = client.get(f"/api/v1/orders/{order_id}", headers=user).json()
    assert order["status"] == "pending"


def test_admin_can_refund_succeeded_payment(client: TestClient) -> None:
    admin = _make_admin(client)
    user = _make_user(client)
    order_id = _place_order(client, user, admin)

    intent = _intent(client, user, order_id)
    payment_id = intent["payment"]["id"]  # type: ignore[index]
    client.post(
        f"/api/v1/payments/{payment_id}/confirm",
        headers=user,
        json=_card("4242 4242 4242 4242"),
    )

    r = client.post(f"/api/v1/payments/{payment_id}/refund", headers=admin)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "refunded"

    # Customer cannot refund.
    r = client.post(f"/api/v1/payments/{payment_id}/refund", headers=user)
    assert r.status_code == 403
