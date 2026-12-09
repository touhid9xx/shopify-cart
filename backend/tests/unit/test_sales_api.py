"""Sale API integration tests - require MySQL running."""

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


def _make_admin(client: TestClient) -> dict[str, str]:
    email = f"sale-admin-{uuid.uuid4().hex[:8]}@example.com"
    client.post("/api/v1/auth/register", json={"email": email, "password": "pass12345"})
    with SessionLocal() as db:
        uid = db.execute(text("SELECT id FROM users WHERE email=:e"), {"e": email}).scalar_one()
        db.execute(text("UPDATE users SET is_admin=1 WHERE id=:i"), {"i": uid})
        db.commit()
    tokens = client.post(
        "/api/v1/auth/login", json={"email": email, "password": "pass12345"}
    ).json()
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def _make_product(client: TestClient, admin: dict[str, str], price: str = "100.00") -> int:
    sku = f"SALE-{uuid.uuid4().hex[:8].upper()}"
    r = client.post(
        "/api/v1/admin/products",
        headers=admin,
        json={"name": "Saleable", "sku": sku, "price": price},
    )
    assert r.status_code == 201, r.text
    return int(r.json()["id"])


def test_sale_lifecycle(client: TestClient) -> None:
    admin = _make_admin(client)
    product_id = _make_product(client, admin, "100.00")

    # Create campaign
    r = client.post(
        "/api/v1/admin/sales",
        headers=admin,
        json={
            "name": f"Test Sale {uuid.uuid4().hex[:6]}",
            "discount_percent": 20,
            "is_active": True,
        },
    )
    assert r.status_code == 201, r.text
    sale_id = int(r.json()["id"])

    # Add product at an explicit 25%
    r = client.post(
        f"/api/v1/admin/sales/{sale_id}/items",
        headers=admin,
        json={"product_id": product_id, "discount_percent": 25},
    )
    assert r.status_code == 201, r.text
    item = r.json()
    assert item["sale_price"] == "75.00"
    assert item["discount_percent"] == 25

    # Duplicate product is rejected
    r = client.post(
        f"/api/v1/admin/sales/{sale_id}/items",
        headers=admin,
        json={"product_id": product_id, "discount_percent": 10},
    )
    assert r.status_code == 409

    # Public product now exposes the sale price
    p = client.get(f"/api/v1/products/{product_id}").json()
    assert p["sale_price"] == "75.00"
    assert p["discount_percent"] == 25

    # Featured advertising includes it
    r = client.get("/api/v1/sales/featured?limit=10")
    assert r.status_code == 200
    assert any(x["product_id"] == product_id for x in r.json())

    # Random picks add another product
    _make_product(client, admin, "50.00")
    r = client.post(
        f"/api/v1/admin/sales/{sale_id}/items/random",
        headers=admin,
        json={"count": 1, "discount_percent": 10},
    )
    assert r.status_code == 200, r.text
    assert len(r.json()) >= 1

    # Removing the item clears the product's sale price
    r = client.delete(f"/api/v1/admin/sales/{sale_id}/items/{item['id']}", headers=admin)
    assert r.status_code == 204
    p = client.get(f"/api/v1/products/{product_id}").json()
    assert p["sale_price"] is None

    # Deleting the campaign
    r = client.delete(f"/api/v1/admin/sales/{sale_id}", headers=admin)
    assert r.status_code == 204
