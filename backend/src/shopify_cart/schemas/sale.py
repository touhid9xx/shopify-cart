"""Sale / discount schemas."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class SaleItemRead(BaseModel):
    """One discounted product inside a sale."""

    id: int
    product_id: int
    product_name: str
    product_sku: str
    image_url: str | None = None
    product_price: Decimal
    sale_price: Decimal
    discount_percent: int


class SaleRead(BaseModel):
    """Sale campaign summary."""

    id: int
    name: str
    description: str | None = None
    discount_percent: int
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool
    item_count: int = 0
    created_at: datetime


class SaleWithItems(SaleRead):
    """Sale campaign with its discounted products."""

    items: list[SaleItemRead] = Field(default_factory=list)


class SaleCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    discount_percent: int = Field(default=10, ge=1, le=90)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool = True


class SaleUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    discount_percent: int | None = Field(default=None, ge=1, le=90)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool | None = None


class SaleItemCreate(BaseModel):
    """Add a product to a sale.

    Provide either `sale_price` (explicit) or `discount_percent` (computed
    from the product price). If neither is given the sale's default
    percentage is used.
    """

    product_id: int = Field(gt=0)
    sale_price: Decimal | None = Field(default=None, gt=0)
    discount_percent: int | None = Field(default=None, ge=1, le=90)


class RandomSaleItemsRequest(BaseModel):
    count: int = Field(default=10, ge=1, le=50)
    discount_percent: int | None = Field(default=None, ge=1, le=90)


class FeaturedSaleItem(BaseModel):
    """A random discounted product for storefront advertising."""

    product_id: int
    name: str
    sku: str
    image_url: str | None = None
    price: Decimal
    sale_price: Decimal
    discount_percent: int
    sale_name: str
