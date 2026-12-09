"""Admin sale management - campaigns, items and random picks."""

from __future__ import annotations

from fastapi import APIRouter, status

from shopify_cart.api.deps import CurrentAdmin, DbSession
from shopify_cart.models.sale import Sale, SaleItem
from shopify_cart.schemas.sale import (
    RandomSaleItemsRequest,
    SaleCreate,
    SaleItemCreate,
    SaleItemRead,
    SaleRead,
    SaleUpdate,
    SaleWithItems,
)
from shopify_cart.services.sale_service import SaleService, percent_off

router = APIRouter(prefix="/admin/sales", tags=["admin:sales"])


# ----------------------------------------------------------------------
# Serializers
# ----------------------------------------------------------------------
def _to_read(sale: Sale) -> SaleRead:
    return SaleRead(
        id=sale.id,
        name=sale.name,
        description=sale.description,
        discount_percent=sale.discount_percent,
        starts_at=sale.starts_at,
        ends_at=sale.ends_at,
        is_active=sale.is_active,
        item_count=len(sale.items),
        created_at=sale.created_at,
    )


def _item_read(item: SaleItem) -> SaleItemRead:
    product = item.product
    return SaleItemRead(
        id=item.id,
        product_id=product.id,
        product_name=product.name,
        product_sku=product.sku,
        image_url=product.image_url,
        product_price=product.price,
        sale_price=item.sale_price,
        discount_percent=percent_off(product.price, item.sale_price),
    )


def _to_with_items(sale: Sale) -> SaleWithItems:
    base = _to_read(sale)
    return SaleWithItems(
        **base.model_dump(),
        items=[_item_read(i) for i in sale.items],
    )


# ----------------------------------------------------------------------
# Campaigns
# ----------------------------------------------------------------------
@router.get("", response_model=list[SaleRead], summary="List all sales")
def list_sales(db: DbSession, _admin: CurrentAdmin) -> list[SaleRead]:
    return [_to_read(s) for s in SaleService.list_all(db)]


@router.post(
    "",
    response_model=SaleRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a sale campaign",
)
def create_sale(
    db: DbSession,
    admin: CurrentAdmin,
    payload: SaleCreate,
) -> SaleRead:
    sale = SaleService.create(db, payload, admin=admin)
    return _to_read(sale)


@router.get(
    "/{sale_id}",
    response_model=SaleWithItems,
    summary="Get a sale with its discounted products",
)
def get_sale(db: DbSession, _admin: CurrentAdmin, sale_id: int) -> SaleWithItems:
    sale = SaleService.get_by_id(db, sale_id, load_items=True)
    return _to_with_items(sale)


@router.patch(
    "/{sale_id}",
    response_model=SaleRead,
    summary="Update a sale campaign",
)
def update_sale(
    db: DbSession,
    _admin: CurrentAdmin,
    sale_id: int,
    payload: SaleUpdate,
) -> SaleRead:
    sale = SaleService.update(db, sale_id, payload)
    db.refresh(sale)
    return _to_read(sale)


@router.delete(
    "/{sale_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_model=None,
    summary="Delete a sale and its items",
)
def delete_sale(db: DbSession, _admin: CurrentAdmin, sale_id: int) -> None:
    SaleService.delete(db, sale_id)


# ----------------------------------------------------------------------
# Items
# ----------------------------------------------------------------------
@router.post(
    "/{sale_id}/items",
    response_model=SaleItemRead,
    status_code=status.HTTP_201_CREATED,
    summary="Add a product to a sale",
)
def add_item(
    db: DbSession,
    _admin: CurrentAdmin,
    sale_id: int,
    payload: SaleItemCreate,
) -> SaleItemRead:
    item = SaleService.add_item(db, sale_id, payload)
    return _item_read(item)


@router.delete(
    "/{sale_id}/items/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_model=None,
    summary="Remove a product from a sale",
)
def remove_item(db: DbSession, _admin: CurrentAdmin, sale_id: int, item_id: int) -> None:
    SaleService.remove_item(db, sale_id, item_id)


@router.post(
    "/{sale_id}/items/random",
    response_model=list[SaleItemRead],
    summary="Add N random products at a percentage",
)
def add_random_items(
    db: DbSession,
    _admin: CurrentAdmin,
    sale_id: int,
    payload: RandomSaleItemsRequest,
) -> list[SaleItemRead]:
    items = SaleService.add_random_items(db, sale_id, payload)
    return [_item_read(i) for i in items]
