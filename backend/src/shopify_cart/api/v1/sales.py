"""Public sale endpoints - active campaigns and featured deals."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query

from shopify_cart.api.deps import DbSession
from shopify_cart.models.sale import Sale
from shopify_cart.schemas.sale import FeaturedSaleItem, SaleRead
from shopify_cart.services.sale_service import SaleService

router = APIRouter(prefix="/sales", tags=["sales"])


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


@router.get(
    "",
    response_model=list[SaleRead],
    summary="List currently active sale campaigns",
)
def list_active_sales(db: DbSession) -> list[SaleRead]:
    return [_to_read(s) for s in SaleService.list_active(db)]


@router.get(
    "/featured",
    response_model=list[FeaturedSaleItem],
    summary="Random discounted products across active sales",
)
def featured_sales(
    db: DbSession,
    limit: Annotated[int, Query(ge=1, le=24)] = 10,
) -> list[FeaturedSaleItem]:
    return SaleService.featured(db, limit=limit)
