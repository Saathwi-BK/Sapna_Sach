from typing import Optional

from fastapi import APIRouter, Query
from psycopg2.extras import RealDictCursor

from db import get_conn

router = APIRouter()

SHOPS_TABLE = "dev_shops"  # later: change to Part 2's "shops" table

@router.get("/map/sellers")
def map_sellers(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(2, gt=0, le=50),
    category: Optional[str] = None,
    limit: int = Query(10, ge=1, le=50),
):
    conn = get_conn()
    try:
        with conn, conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                f"""
                SELECT id, name, category,
                       ST_Y(location::geometry) AS lat,
                       ST_X(location::geometry) AS lng,
                       ROUND((ST_Distance(location,
                         ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography) / 1000)::numeric, 2)
                         AS distance_km
                FROM {SHOPS_TABLE}
                WHERE ST_DWithin(location,
                        ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography, %s)
                  AND (%s::text IS NULL OR category = %s)
                ORDER BY distance_km
                LIMIT %s
                """,
                (lng, lat, lng, lat, radius_km * 1000, category, category, limit),
            )
            return cur.fetchall()
    finally:
        conn.close()