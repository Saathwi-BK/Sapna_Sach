from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from common import ensure, q

router = APIRouter()

ensure(
    "CREATE TABLE IF NOT EXISTS find_custom_orders ("
    "id uuid PRIMARY KEY DEFAULT gen_random_uuid(), buyer_id uuid NOT NULL, "
    "shop_id uuid, details text NOT NULL, budget numeric, "
    "status text DEFAULT 'open', response text, "
    "created_at timestamptz DEFAULT now())"
)


class OrderIn(BaseModel):
    buyer_id: str
    shop_id: Optional[str] = None
    details: str
    budget: Optional[float] = None


class RespondIn(BaseModel):
    response: str


@router.post("/custom-orders")
def create_order(o: OrderIn):
    row = q(
        "INSERT INTO find_custom_orders (buyer_id, shop_id, details, budget) "
        "VALUES (%(b)s, %(s)s, %(d)s, %(bud)s) RETURNING id",
        {"b": o.buyer_id, "s": o.shop_id, "d": o.details, "bud": o.budget},
        one=True,
    )
    # Simple summary for the seller; swap for an LLM summary later
    return {"id": row["id"], "summary": o.details[:140]}


@router.get("/custom-orders")
def list_orders(shop_id: Optional[str] = None, buyer_id: Optional[str] = None):
    rows = q(
        "SELECT id, buyer_id, shop_id, details, budget, status, response, created_at "
        "FROM find_custom_orders "
        "WHERE (%(s)s::text IS NULL OR shop_id::text = %(s)s) "
        "AND (%(b)s::text IS NULL OR buyer_id::text = %(b)s) "
        "ORDER BY created_at DESC LIMIT 50",
        {"s": shop_id, "b": buyer_id},
    )
    return {"count": len(rows), "orders": rows}


@router.post("/custom-orders/{order_id}/respond")
def respond(order_id: str, r: RespondIn):
    n = q(
        "UPDATE find_custom_orders SET response = %(r)s, status = 'responded' "
        "WHERE id = %(i)s",
        {"r": r.response, "i": order_id},
    )
    if not n:
        raise HTTPException(404, "Order not found")
    return {"ok": True}
