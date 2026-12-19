from typing import Optional

from fastapi import APIRouter, Query

from maps import _approx, _nearby_sql, _run

router = APIRouter()

# Rule-based first; replace with an LLM suggestion later. Names must match your categories.
SUPPLIER_MAP = {
    "bakery": ["dairy", "grocery", "packaging"],
    "sweets": ["dairy", "grocery", "packaging"],
    "catering": ["grocery", "vegetables", "packaging"],
    "restaurant": ["grocery", "vegetables", "dairy"],
    "florist": ["flowers", "packaging"],
    "tailor": ["textile", "fabric"],
}


@router.get("/nearby/suppliers")
def nearby_suppliers(
    lat: float,
    lng: float,
    for_category: Optional[str] = None,
    category: Optional[str] = None,
    radius_km: float = Query(10, gt=0, le=100),
    limit: int = Query(20, ge=1, le=50),
):
    # Feature 46: nearby business-to-business connect
    cats = [category] if category else SUPPLIER_MAP.get((for_category or "").lower(), [])
    if not cats:
        return {"count": 0, "suppliers": [], "hint": "Pass category or for_category"}
    rows = _approx(
        _run(
            _nearby_sql("AND category = ANY(%(cats)s)"),
            dict(lat=lat, lng=lng, radius=radius_km, limit=limit, cats=cats),
        )
    )
    return {"count": len(rows), "looked_for": cats, "suppliers": rows}
