from typing import Optional

from fastapi import APIRouter, HTTPException, Query
from psycopg2.extras import RealDictCursor

from db import get_conn

router = APIRouter()

# ASSUMPTION: Part 2's read-only `shops` table has these columns.
# If yours differ, change only the names in this block.
SHOP_TABLE = "shops"
SHOP_COLS = "id, name, category, latitude, longitude, created_at"


def _nearby_sql(extra_where: str = "") -> str:
    """Distance in km (haversine), filtered by radius, nearest first."""
    return f"""
        SELECT * FROM (
            SELECT {SHOP_COLS},
                   6371 * acos(LEAST(1,
                       cos(radians(%(lat)s)) * cos(radians(latitude))
                       * cos(radians(longitude) - radians(%(lng)s))
                       + sin(radians(%(lat)s)) * sin(radians(latitude))
                   )) AS distance_km
            FROM {SHOP_TABLE}
            WHERE latitude IS NOT NULL AND longitude IS NOT NULL
            {extra_where}
        ) s
        WHERE distance_km <= %(radius)s
        ORDER BY distance_km
        LIMIT %(limit)s
    """


def _run(sql: str, params: dict) -> list:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(sql, params)
            return cur.fetchall()
    finally:
        conn.close()


def _approx(rows: list) -> list:
    """Round coordinates (about 100 m) so exact locations are not exposed."""
    for r in rows:
        r["latitude"] = round(float(r["latitude"]), 3)
        r["longitude"] = round(float(r["longitude"]), 3)
        r["distance_km"] = round(float(r["distance_km"]), 2)
    return rows


@router.get("/map/sellers")
def map_sellers(
    lat: float,
    lng: float,
    radius_km: float = Query(5, gt=0, le=50),
    category: Optional[str] = None,
    limit: int = Query(20, ge=1, le=50),
):
    """Nearby sellers for customers, nearest first (feature 43)."""
    where = "AND category = %(category)s" if category else ""
    params = dict(lat=lat, lng=lng, radius=radius_km, limit=limit, category=category)
    rows = _approx(_run(_nearby_sql(where), params))
    return {"count": len(rows), "sellers": rows}


@router.get("/map/competitors")
def map_competitors(
    lat: float,
    lng: float,
    category: str,
    radius_km: float = Query(2, gt=0, le=50),
    new_days: int = Query(30, ge=1, le=365),
):
    """Competitors of one category for sellers, with a summary line (feature 44)."""
    params = dict(lat=lat, lng=lng, radius=radius_km, limit=50, category=category)
    rows = _approx(_run(_nearby_sql("AND category = %(category)s"), params))

    from datetime import datetime, timedelta, timezone

    cutoff = datetime.now(timezone.utc) - timedelta(days=new_days)
    new_count = 0
    for r in rows:
        created = r.get("created_at")
        if created is not None:
            if created.tzinfo is None:
                created = created.replace(tzinfo=timezone.utc)
            if created >= cutoff:
                new_count += 1

    summary = (
        f"{len(rows)} {category} shops within {radius_km:g} km, "
        f"{new_count} new in the last {new_days} days"
    )
    return {"summary": summary, "count": len(rows), "new_count": new_count,
            "competitors": rows}


@router.get("/map/launches")
def map_launches(
    lat: float,
    lng: float,
    radius_km: float = Query(5, gt=0, le=50),
    days: int = Query(30, ge=1, le=365),
    limit: int = Query(20, ge=1, le=50),
):
    """Recently launched businesses nearby (feature 45 data source)."""
    where = "AND created_at >= now() - make_interval(days => %(days)s)"
    params = dict(lat=lat, lng=lng, radius=radius_km, limit=limit, days=days)
    rows = _approx(_run(_nearby_sql(where), params))
    return {"count": len(rows), "launches": rows}

