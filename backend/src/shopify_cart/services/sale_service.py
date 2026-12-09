"""Sale / discount business logic."""

from __future__ import annotations

from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.orm import Session, selectinload

from shopify_cart.exceptions import ConflictError, NotFoundError, ValidationError
from shopify_cart.logging_config import get_logger
from shopify_cart.models.product import Product
from shopify_cart.models.sale import Sale, SaleItem
from shopify_cart.models.user import User
from shopify_cart.schemas.sale import (
    FeaturedSaleItem,
    RandomSaleItemsRequest,
    SaleCreate,
    SaleItemCreate,
    SaleUpdate,
)

logger = get_logger(__name__)

_CENT = Decimal("0.01")


# ----------------------------------------------------------------------
# Pure helpers (unit-testable)
# ----------------------------------------------------------------------
def percent_off(price: Decimal, sale_price: Decimal) -> int:
    """Whole-percent discount between two prices."""
    if price <= 0:
        return 0
    return round((1 - sale_price / price) * 100)


def price_from_percent(price: Decimal, percent: int) -> Decimal:
    """Apply a percentage discount to a price, rounded to cents."""
    factor = Decimal(100 - percent) / Decimal(100)
    return (price * factor).quantize(_CENT, rounding=ROUND_HALF_UP)


def _active_window() -> list[ColumnElement[bool]]:
    """SQL predicates for a currently-active sale."""
    now = datetime.now(UTC)
    return [
        Sale.is_active.is_(True),
        (Sale.starts_at.is_(None)) | (Sale.starts_at <= now),
        (Sale.ends_at.is_(None)) | (Sale.ends_at >= now),
    ]


def _validate_window(starts_at: datetime | None, ends_at: datetime | None) -> None:
    if starts_at is not None and ends_at is not None and ends_at <= starts_at:
        raise ValidationError("ends_at must be after starts_at.")


# ----------------------------------------------------------------------
# Service
# ----------------------------------------------------------------------
class SaleService:
    # ── Read ──
    @staticmethod
    def get_by_id(db: Session, sale_id: int, *, load_items: bool = False) -> Sale:
        stmt = select(Sale).where(Sale.id == sale_id)
        if load_items:
            stmt = stmt.options(selectinload(Sale.items).selectinload(SaleItem.product))
        sale = db.execute(stmt).scalar_one_or_none()
        if sale is None:
            raise NotFoundError(f"Sale {sale_id} not found.")
        return sale

    @staticmethod
    def list_all(db: Session) -> list[Sale]:
        return list(
            db.execute(
                select(Sale).options(selectinload(Sale.items)).order_by(Sale.created_at.desc())
            )
            .scalars()
            .all()
        )

    @staticmethod
    def list_active(db: Session) -> list[Sale]:
        return list(
            db.execute(
                select(Sale)
                .where(*_active_window())
                .options(selectinload(Sale.items))
                .order_by(Sale.created_at.desc())
            )
            .scalars()
            .all()
        )

    # ── Create / update / delete ──
    @staticmethod
    def create(db: Session, payload: SaleCreate, *, admin: User) -> Sale:
        _validate_window(payload.starts_at, payload.ends_at)
        sale = Sale(
            name=payload.name.strip(),
            description=payload.description,
            discount_percent=payload.discount_percent,
            starts_at=payload.starts_at,
            ends_at=payload.ends_at,
            is_active=payload.is_active,
            created_by=admin.id,
        )
        db.add(sale)
        db.commit()
        db.refresh(sale)
        logger.info("sale_created", sale_id=sale.id, name=sale.name)
        return sale

    @staticmethod
    def update(db: Session, sale_id: int, payload: SaleUpdate) -> Sale:
        sale = SaleService.get_by_id(db, sale_id)
        data = payload.model_dump(exclude_unset=True)

        _validate_window(
            data.get("starts_at", sale.starts_at),
            data.get("ends_at", sale.ends_at),
        )
        for field, value in data.items():
            setattr(sale, field, value)

        db.commit()
        db.refresh(sale)
        logger.info("sale_updated", sale_id=sale.id)
        return sale

    @staticmethod
    def delete(db: Session, sale_id: int) -> None:
        sale = SaleService.get_by_id(db, sale_id)
        db.delete(sale)
        db.commit()
        logger.info("sale_deleted", sale_id=sale_id)

    # ── Items ──
    @staticmethod
    def _resolve_sale_price(
        product: Product,
        sale: Sale,
        *,
        sale_price: Decimal | None,
        discount_percent: int | None,
    ) -> Decimal:
        if sale_price is not None:
            resolved = sale_price.quantize(_CENT)
        else:
            pct = discount_percent if discount_percent is not None else sale.discount_percent
            resolved = price_from_percent(product.price, pct)

        if resolved <= 0:
            raise ValidationError("Sale price must be greater than 0.")
        if resolved >= product.price:
            raise ValidationError("Sale price must be lower than the product's regular price.")
        return resolved

    @staticmethod
    def add_item(db: Session, sale_id: int, payload: SaleItemCreate) -> SaleItem:
        sale = SaleService.get_by_id(db, sale_id)
        product = db.get(Product, payload.product_id)
        if product is None or not product.is_active:
            raise NotFoundError(f"Product {payload.product_id} not found.")

        existing = db.execute(
            select(SaleItem).where(
                SaleItem.sale_id == sale.id,
                SaleItem.product_id == product.id,
            )
        ).scalar_one_or_none()
        if existing is not None:
            raise ConflictError("Product is already in this sale.")

        item = SaleItem(
            sale_id=sale.id,
            product_id=product.id,
            sale_price=SaleService._resolve_sale_price(
                product,
                sale,
                sale_price=payload.sale_price,
                discount_percent=payload.discount_percent,
            ),
        )
        db.add(item)
        db.commit()
        db.refresh(item)
        logger.info(
            "sale_item_added",
            sale_id=sale.id,
            product_id=product.id,
            sale_price=str(item.sale_price),
        )
        return item

    @staticmethod
    def remove_item(db: Session, sale_id: int, item_id: int) -> None:
        item = db.execute(
            select(SaleItem).where(SaleItem.id == item_id, SaleItem.sale_id == sale_id)
        ).scalar_one_or_none()
        if item is None:
            raise NotFoundError(f"Sale item {item_id} not found.")
        db.delete(item)
        db.commit()
        logger.info("sale_item_removed", sale_id=sale_id, item_id=item_id)

    @staticmethod
    def add_random_items(
        db: Session,
        sale_id: int,
        payload: RandomSaleItemsRequest,
    ) -> list[SaleItem]:
        """Pick random active products and add them at a chosen percentage."""
        sale = SaleService.get_by_id(db, sale_id)
        pct = (
            payload.discount_percent
            if payload.discount_percent is not None
            else sale.discount_percent
        )

        already = select(SaleItem.product_id).where(SaleItem.sale_id == sale.id)
        candidates = list(
            db.execute(
                select(Product)
                .where(Product.is_active.is_(True), Product.id.not_in(already))
                .order_by(func.rand())
                .limit(payload.count)
            )
            .scalars()
            .all()
        )
        if not candidates:
            raise ConflictError("No more products available for this sale.")

        added: list[SaleItem] = []
        for product in candidates:
            sale_price = price_from_percent(product.price, pct)
            if sale_price <= 0 or sale_price >= product.price:
                continue
            item = SaleItem(
                sale_id=sale.id,
                product_id=product.id,
                sale_price=sale_price,
            )
            db.add(item)
            added.append(item)

        db.commit()
        for item in added:
            db.refresh(item)
        logger.info(
            "sale_random_items_added",
            sale_id=sale.id,
            requested=payload.count,
            added=len(added),
            discount_percent=pct,
        )
        return added

    # ── Storefront helpers ──
    @staticmethod
    def featured(db: Session, *, limit: int = 10) -> list[FeaturedSaleItem]:
        """Random discounted products across active sales."""
        rows = db.execute(
            select(SaleItem, Product, Sale)
            .join(Product, Product.id == SaleItem.product_id)
            .join(Sale, Sale.id == SaleItem.sale_id)
            .where(Product.is_active.is_(True), *_active_window())
            .order_by(func.rand())
            .limit(limit * 4)
        ).all()

        out: list[FeaturedSaleItem] = []
        seen: set[int] = set()
        for item, product, sale in rows:
            if product.id in seen:
                continue
            seen.add(product.id)
            out.append(
                FeaturedSaleItem(
                    product_id=product.id,
                    name=product.name,
                    sku=product.sku,
                    image_url=product.image_url,
                    price=product.price,
                    sale_price=item.sale_price,
                    discount_percent=percent_off(product.price, item.sale_price),
                    sale_name=sale.name,
                )
            )
            if len(out) >= limit:
                break
        return out

    @staticmethod
    def best_prices(db: Session, product_ids: list[int]) -> dict[int, tuple[Decimal, int]]:
        """Lowest active sale price (and percent) per product."""
        if not product_ids:
            return {}

        rows = db.execute(
            select(SaleItem.product_id, SaleItem.sale_price, Product.price)
            .join(Product, Product.id == SaleItem.product_id)
            .join(Sale, Sale.id == SaleItem.sale_id)
            .where(
                SaleItem.product_id.in_(product_ids),
                Product.is_active.is_(True),
                *_active_window(),
            )
        ).all()

        best: dict[int, tuple[Decimal, int]] = {}
        for product_id, sale_price, price in rows:
            current = best.get(product_id)
            if current is None or sale_price < current[0]:
                best[product_id] = (sale_price, percent_off(price, sale_price))
        return best
