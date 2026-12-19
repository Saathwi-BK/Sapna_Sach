from datetime import date
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException
from psycopg2.extras import RealDictCursor
from pydantic import BaseModel

from db import get_conn

router = APIRouter()

class NeedIn(BaseModel):
    buyerId: UUID
    category: str
    budget: Optional[float] = None
    area: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    neededBy: Optional[date] = None
    details: Optional[str] = None

COLUMNS = "id, buyer_id, category, budget, area, needed_by, details, created_at"

@router.post("/needs")
def create_need(need: NeedIn):
    conn = get_conn()
    try:
        with conn, conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                f"""
                INSERT INTO find_needs
                  (buyer_id, category, budget, area, location, needed_by, details)
                VALUES (%s, %s, %s, %s,
                  CASE WHEN %s::float IS NULL OR %s::float IS NULL THEN NULL
                       ELSE ST_SetSRID(ST_MakePoint(%s::float, %s::float), 4326)::geography END,
                  %s, %s)
                RETURNING {COLUMNS}
                """,
                (str(need.buyerId), need.category, need.budget, need.area,
                 need.lng, need.lat, need.lng, need.lat,
                 need.neededBy, need.details),
            )
            return cur.fetchone()
    finally:
        conn.close()

@router.get("/needs")
def list_needs(category: Optional[str] = None):
    conn = get_conn()
    try:
        with conn, conn.cursor(cursor_factory=RealDictCursor) as cur:
            if category:
                cur.execute(
                    f"SELECT {COLUMNS} FROM find_needs WHERE category = %s "
                    "ORDER BY created_at DESC LIMIT 50", (category,))
            else:
                cur.execute(
                    f"SELECT {COLUMNS} FROM find_needs "
                    "ORDER BY created_at DESC LIMIT 50")
            return cur.fetchall()
    finally:
        conn.close()

@router.get("/needs/{need_id}")
def get_need(need_id: UUID):
    conn = get_conn()
    try:
        with conn, conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(f"SELECT {COLUMNS} FROM find_needs WHERE id = %s", (str(need_id),))
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Need not found")
            return row
    finally:
        conn.close()