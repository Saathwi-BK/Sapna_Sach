from typing import Optional
from uuid import UUID

from fastapi import APIRouter
from psycopg2.extras import RealDictCursor
from pydantic import BaseModel

from db import get_conn

router = APIRouter()

class ListingIn(BaseModel):
    sellerId: UUID
    shopId: Optional[UUID] = None
    title: str
    price: Optional[float] = None
    category: str

COLUMNS = "id, seller_id, shop_id, title, price, category, status, created_at"

@router.post("/listings")
def create_listing(item: ListingIn):
    conn = get_conn()
    try:
        with conn, conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                f"""INSERT INTO find_listings (seller_id, shop_id, title, price, category)
                    VALUES (%s, %s, %s, %s, %s) RETURNING {COLUMNS}""",
                (str(item.sellerId), str(item.shopId) if item.shopId else None,
                 item.title, item.price, item.category),
            )
            return cur.fetchone()
    finally:
        conn.close()

@router.get("/listings")
def list_listings(category: Optional[str] = None):
    conn = get_conn()
    try:
        with conn, conn.cursor(cursor_factory=RealDictCursor) as cur:
            if category:
                cur.execute(
                    f"SELECT {COLUMNS} FROM find_listings "
                    "WHERE status = 'active' AND category = %s "
                    "ORDER BY created_at DESC LIMIT 50", (category,))
            else:
                cur.execute(
                    f"SELECT {COLUMNS} FROM find_listings "
                    "WHERE status = 'active' ORDER BY created_at DESC LIMIT 50")
            return cur.fetchall()
    finally:
        conn.close()