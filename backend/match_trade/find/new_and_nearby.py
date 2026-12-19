import hashlib
from datetime import date

from fastapi import APIRouter, Query

from maps import _approx, _nearby_sql, _run

router = APIRouter()


@router.get("/new-and-nearby")
def new_and_nearby(
    lat: float,
    lng: float,
    radius_km: float = Query(5, gt=0, le=50),
    days: int = Query(30, ge=1, le=365),
    limit: int = Query(5, ge=1, le=20),
):
    # Feature 19: new businesses, fair weekly rotation so the same few do not always win
    where = "AND created_at >= now() - make_interval(days => %(days)s)"
    rows = _approx(
        _run(
            _nearby_sql(where),
            dict(lat=lat, lng=lng, radius=radius_km, limit=100, days=days),
        )
    )
    week = date.today().isocalendar()[1]
    rows.sort(key=lambda r: hashlib.md5(f"{r['id']}{week}".encode()).hexdigest())
    return {"week": week, "count": len(rows[:limit]), "shops": rows[:limit]}
