"""Aggregation for admin analytics - bucketed KPI history."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from shopify_cart.models.analytics import DailySales
from shopify_cart.schemas.analytics import (
    Granularity,
    KpiTotals,
    TimeSeriesPoint,
    TimeSeriesResponse,
)

_ZERO = Decimal("0.00")


# ----------------------------------------------------------------------
# Bucket helpers (pure - easy to unit test)
# ----------------------------------------------------------------------
@dataclass
class _Bucket:
    revenue: Decimal = field(default_factory=lambda: _ZERO)
    orders: int = 0
    units: int = 0


def bucket_start(day: date, granularity: Granularity) -> date:
    """First day of the bucket containing `day`."""
    if granularity == "week":
        return day - timedelta(days=day.weekday())
    if granularity == "month":
        return day.replace(day=1)
    return day


def next_bucket(start: date, granularity: Granularity) -> date:
    """First day of the bucket after the one starting at `start`."""
    if granularity == "week":
        return start + timedelta(days=7)
    if granularity == "month":
        return date(start.year + (1 if start.month == 12 else 0), start.month % 12 + 1, 1)
    return start + timedelta(days=1)


def bucket_label(start: date, granularity: Granularity) -> str:
    if granularity == "month":
        return start.strftime("%b %Y")
    if granularity == "week":
        return f"Week of {start.strftime('%b %d')}"
    return start.strftime("%b %d")


def pct_change(current: Decimal | int, previous: Decimal | int) -> float | None:
    """Percentage change, or None when there is no baseline."""
    prev = float(previous)
    if prev == 0:
        return None
    return round((float(current) - prev) / prev * 100, 1)


# ----------------------------------------------------------------------
# Service
# ----------------------------------------------------------------------
class AnalyticsService:
    @staticmethod
    def _totals(rows: list[DailySales]) -> KpiTotals:
        revenue = sum((r.revenue for r in rows), _ZERO)
        orders = sum(r.order_count for r in rows)
        units = sum(r.quantity for r in rows)
        aov = (revenue / orders).quantize(Decimal("0.01")) if orders else _ZERO
        return KpiTotals(
            revenue=revenue,
            orders=orders,
            units=units,
            avg_order_value=aov,
        )

    @staticmethod
    def time_series(
        db: Session,
        *,
        days: int = 30,
        granularity: Granularity = "day",
    ) -> TimeSeriesResponse:
        """Aggregate DailySales into buckets with a previous-period compare."""
        end_date = date.today()
        start_date = end_date - timedelta(days=days - 1)
        prev_end = start_date - timedelta(days=1)
        prev_start = prev_end - timedelta(days=days - 1)

        rows = list(
            db.execute(
                select(DailySales).where(
                    DailySales.sales_date >= prev_start,
                    DailySales.sales_date <= end_date,
                )
            )
            .scalars()
            .all()
        )
        current = [r for r in rows if start_date <= r.sales_date <= end_date]
        previous = [r for r in rows if prev_start <= r.sales_date <= prev_end]

        # Accumulate the current period into buckets.
        buckets: dict[date, _Bucket] = {}
        for row in current:
            key = bucket_start(row.sales_date, granularity)
            acc = buckets.setdefault(key, _Bucket())
            acc.revenue += row.revenue
            acc.orders += row.order_count
            acc.units += row.quantity

        # Emit a dense series (empty buckets included) for smooth charts.
        points: list[TimeSeriesPoint] = []
        cursor = bucket_start(start_date, granularity)
        while cursor <= end_date:
            acc = buckets.get(cursor, _Bucket())
            aov = (acc.revenue / acc.orders).quantize(Decimal("0.01")) if acc.orders else _ZERO
            points.append(
                TimeSeriesPoint(
                    bucket=cursor,
                    label=bucket_label(cursor, granularity),
                    revenue=acc.revenue,
                    orders=acc.orders,
                    units=acc.units,
                    avg_order_value=aov,
                )
            )
            cursor = next_bucket(cursor, granularity)

        totals = AnalyticsService._totals(current)
        previous_totals = AnalyticsService._totals(previous)

        return TimeSeriesResponse(
            granularity=granularity,
            start_date=start_date,
            end_date=end_date,
            days=days,
            points=points,
            totals=totals,
            previous_totals=previous_totals,
            change_pct={
                "revenue": pct_change(totals.revenue, previous_totals.revenue),
                "orders": pct_change(totals.orders, previous_totals.orders),
                "units": pct_change(totals.units, previous_totals.units),
                "avg_order_value": pct_change(
                    totals.avg_order_value, previous_totals.avg_order_value
                ),
            },
        )
