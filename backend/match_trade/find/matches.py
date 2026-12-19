from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from psycopg2.extras import Json, RealDictCursor

from db import get_conn

router = APIRouter()

SHOPS_TABLE = "dev_shops"  # later: change to Part 2's "shops" table
MAX_RESULTS = 3            # "match, not catalogue"

def score_shop(distance_km: float, radius_km: float) -> tuple[float, list[str]]:
    """Rule-based score out of 100: category match (40) + closeness (up to 60)."""
    closeness = max(0.0, 1 - distance_km / radius_km) * 60
    score = round(40 + closeness, 1)
    reasons = ["same category"]
    if distance_km <= radius_km / 2:
        reasons.append("nearby")
    return score, reasons

@router.get("/matches/{need_id}")
def get_matches(need_id: UUID, radius_km: float = Query(5, gt=0, le=50)):
    conn = get_conn()
    try:
        with conn, conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                "SELECT category, location IS NOT NULL AS has_location "
                "FROM find_needs WHERE id = %s", (str(need_id),))
            need = cur.fetchone()
            if not need:
                raise HTTPException(status_code=404, detail="Need not found")
            if not need["has_location"]:
                raise HTTPException(status_code=400, detail="This need has no location")

            cur.execute(
                f"""
                SELECT s.id, s.name,
                       ST_Distance(s.location, n.location) / 1000 AS distance_km
                FROM find_needs n
                JOIN {SHOPS_TABLE} s
                  ON s.category = n.category
                 AND ST_DWithin(s.location, n.location, %s)
                WHERE n.id = %s
                """,
                (radius_km * 1000, str(need_id)),
            )
            shops = cur.fetchall()

            results = []
            for shop in shops:
                score, reasons = score_shop(shop["distance_km"], radius_km)
                results.append({
                    "shopId": str(shop["id"]),
                    "name": shop["name"],
                    "score": score,
                    "distanceKm": round(shop["distance_km"], 2),
                    "reasons": reasons,
                })
            results.sort(key=lambda r: r["score"], reverse=True)
            top = results[:MAX_RESULTS]

            for r in top:
                cur.execute(
                    """INSERT INTO find_matches (need_id, shop_id, score, reasons)
                       VALUES (%s, %s, %s, %s)
                       ON CONFLICT (need_id, shop_id)
                       DO UPDATE SET score = EXCLUDED.score, reasons = EXCLUDED.reasons""",
                    (str(need_id), r["shopId"], r["score"], Json(r["reasons"])),
                )
            return top
    finally:
        conn.close()