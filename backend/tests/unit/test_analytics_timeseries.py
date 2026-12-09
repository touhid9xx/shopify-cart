"""Unit tests for the analytics bucketing helpers (no DB)."""

from __future__ import annotations

from datetime import date

from shopify_cart.services.analytics_service import (
    bucket_label,
    bucket_start,
    next_bucket,
    pct_change,
)


def test_bucket_start_day() -> None:
    assert bucket_start(date(2026, 12, 9), "day") == date(2026, 12, 9)


def test_bucket_start_week() -> None:
    # 2026-12-09 is a Wednesday -> Monday of that week.
    assert bucket_start(date(2026, 12, 9), "week") == date(2026, 12, 7)


def test_bucket_start_month() -> None:
    assert bucket_start(date(2026, 12, 9), "month") == date(2026, 12, 1)


def test_next_bucket_day() -> None:
    assert next_bucket(date(2026, 12, 9), "day") == date(2026, 12, 10)


def test_next_bucket_week() -> None:
    assert next_bucket(date(2026, 12, 7), "week") == date(2026, 12, 14)


def test_next_bucket_month_rolls_over_year() -> None:
    assert next_bucket(date(2026, 12, 1), "month") == date(2027, 1, 1)


def test_bucket_labels() -> None:
    assert bucket_label(date(2026, 12, 9), "day") == "Dec 09"
    assert bucket_label(date(2026, 12, 7), "week") == "Week of Dec 07"
    assert bucket_label(date(2026, 12, 1), "month") == "Dec 2026"


def test_pct_change() -> None:
    assert pct_change(150, 100) == 50.0
    assert pct_change(50, 100) == -50.0
    assert pct_change(10, 0) is None
