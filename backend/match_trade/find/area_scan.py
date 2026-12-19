from collections import Counter

from fastapi import APIRouter, Query

from common import q, is_recent
from maps import _nearby_sql, _run

router = APIRouter()


@router.get("/area-scan")
def area_scan(lat: float, lng: float, radius_km: float = Query(3, gt=0, le=50)):
    # Feature 8: summarise customers, competitors and gaps in an area
    shops = _run(
        _nearby_sql(), dict(lat=lat, lng=lng, radius=radius_km, limit=500)
    )
    by_cat = Counter(s["category"] for s in shops)
    new_count = sum(1 for s in shops if is_recent(s.get("created_at"), 30))
    needs = q(
        "SELECT category, count(*) AS n FROM find_needs "
        "WHERE created_at >= now() - interval '30 days' GROUP BY category"
    )
    gaps = [n["category"] for n in needs if by_cat.get(n["category"], 0) < 2]
    top = ", ".join(f"{c} ({n})" for c, n in by_cat.most_common(3)) or "none"
    summary = (
        f"{len(shops)} shops within {radius_km:g} km, {new_count} new this month. "
        f"Top categories: {top}. "
        f"Possible gaps (buyers asking, few shops): {', '.join(gaps) or 'none found'}."
    )
    return {
        "summary": summary,
        "shop_count": len(shops),
        "new_this_month": new_count,
        "categories": dict(by_cat),
        "gaps": gaps,
    }
