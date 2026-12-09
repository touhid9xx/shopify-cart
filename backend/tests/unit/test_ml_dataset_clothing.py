"""Unit tests for the clothing (object-detection → crop) dataset conversion."""

from __future__ import annotations

from typing import Any

from PIL import Image

from shopify_cart.ml.dataset import (
    _category_name,
    _clothing_box_counts,
    _safe_name,
    clothing_category_names,
    iter_clothing_crops,
)

_NAMES = ["shirt, blouse", "pants", "shoe"]


class _ClassLabel:
    def __init__(self, names: list[str]) -> None:
        self.names = names


class _ListFeature:
    def __init__(self, inner: Any) -> None:
        self.feature = inner


class _ObjectsFeature:
    def __init__(self, names: list[str]) -> None:
        self.feature = {"category": _ClassLabel(names)}


class _FakeDataset:
    """Minimal stand-in for an HF Dataset with an `objects` column."""

    def __init__(self, rows: list[dict[str, Any]]) -> None:
        self._rows = rows
        self.features = {"objects": _ObjectsFeature(_NAMES)}

    def __iter__(self) -> Any:
        return iter(self._rows)

    def select_columns(self, columns: list[str]) -> _FakeDataset:
        # The real dataset drops image decoding here; for the fake one,
        # rows already contain plain dicts, so return self.
        return self


def _row() -> dict[str, Any]:
    return {
        "image": Image.new("RGB", (100, 100), color=(10, 20, 30)),
        "objects": {
            "category": [0, 1, 2],
            "bbox": [
                [10, 10, 50, 50],  # 40x40 → kept
                [0, 0, 20, 20],  # 20x20 → too small
                [5, 5, 95, 95],  # 90x90 → kept
            ],
        },
    }


def test_clothing_category_names() -> None:
    assert clothing_category_names(_FakeDataset([])) == _NAMES


def test_clothing_category_names_streaming_dict_shape() -> None:
    """Streaming datasets expose `objects` as a dict of List features."""
    ds = _FakeDataset([])
    ds.features = {"objects": {"category": _ListFeature(_ClassLabel(_NAMES))}}
    assert clothing_category_names(ds) == _NAMES


def test_iter_clothing_crops_skips_tiny_boxes() -> None:
    crops = list(iter_clothing_crops(_FakeDataset([_row()])))
    assert [cat for cat, _ in crops] == ["shirt, blouse", "shoe"]
    assert [crop.size for _, crop in crops] == [(40, 40), (90, 90)]


def test_clothing_box_counts() -> None:
    counts = _clothing_box_counts(_FakeDataset([_row()]), min_box_side=32)
    assert counts == {"shirt, blouse": 1, "shoe": 1}


def test_category_name_accepts_index_or_string() -> None:
    assert _category_name(_NAMES, 1) == "pants"
    assert _category_name(_NAMES, "already-decoded") == "already-decoded"
    assert _category_name(_NAMES, 99) == "class_99"


def test_safe_name_is_filesystem_friendly() -> None:
    assert _safe_name("shirt, blouse") == "shirt__blouse"
    assert _safe_name("bag, wallet") == "bag__wallet"
