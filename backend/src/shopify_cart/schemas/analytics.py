"""Analytics schemas - KPI totals and bucketed time series."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

Granularity = Literal["day", "week", "month"]


class KpiTotals(BaseModel):
    """Aggregate KPIs for a period."""

    revenue: Decimal
    orders: int
    units: int
    avg_order_value: Decimal


class TimeSeriesPoint(BaseModel):
    """One bucket (day/week/month) of the KPI history."""

    bucket: date
    label: str
    revenue: Decimal
    orders: int
    units: int
    avg_order_value: Decimal


class TimeSeriesResponse(BaseModel):
    """Bucketed history plus period-over-period comparison."""

    granularity: Granularity
    start_date: date
    end_date: date
    days: int
    points: list[TimeSeriesPoint]
    totals: KpiTotals
    previous_totals: KpiTotals
    change_pct: dict[str, float | None] = Field(default_factory=dict)
