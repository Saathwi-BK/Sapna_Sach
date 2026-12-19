from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from common import ensure, q

router = APIRouter()

ensure(
    "CREATE TABLE IF NOT EXISTS find_favourites ("
    "id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "
    "user_id uuid NOT NULL, shop_id uuid NOT NULL, "
    "created_at timestamptz DEFAULT now(), UNIQUE (user_id, shop_id))"
)


class FavIn(BaseModel):
    user_id: str
    shop_id: str


@router.post("/favourites")
def add_favourite(f: FavIn):
    q(
        "INSERT INTO find_favourites (user_id, shop_id) VALUES (%(u)s, %(s)s) "
        "ON CONFLICT DO NOTHING",
        {"u": f.user_id, "s": f.shop_id},
    )
    return {"ok": True}


@router.get("/favourites")
def list_favourites(user_id: str):
    rows = q(
        "SELECT s.id, s.name, s.category FROM find_favourites f "
        "JOIN shops s ON s.id = f.shop_id WHERE f.user_id = %(u)s "
        "ORDER BY f.created_at DESC",
        {"u": user_id},
    )
    return {"count": len(rows), "favourites": rows}


@router.delete("/favourites")
def remove_favourite(user_id: str, shop_id: str):
    q(
        "DELETE FROM find_favourites WHERE user_id = %(u)s AND shop_id = %(s)s",
        {"u": user_id, "s": shop_id},
    )
    return {"ok": True}


@router.get("/favourites/reorder/{deal_id}")
def reorder(deal_id: str):
    # Feature 56: read the past deal (Half B's shared table, read only), prefill a new need
    # ASSUMPTION: deal_deals columns are need_id, listing_id, buyer_id, seller_id, price
    deal = q(
        "SELECT id, need_id, listing_id, buyer_id, seller_id, price "
        "FROM deal_deals WHERE id = %(d)s",
        {"d": deal_id},
        one=True,
    )
    if not deal:
        raise HTTPException(404, "Deal not found")
    cat = None
    if deal.get("need_id"):
        r = q("SELECT category FROM find_needs WHERE id = %(i)s",
              {"i": deal["need_id"]}, one=True)
        cat = r["category"] if r else None
    elif deal.get("listing_id"):
        r = q("SELECT category FROM find_listings WHERE id = %(i)s",
              {"i": deal["listing_id"]}, one=True)
        cat = r["category"] if r else None
    return {
        "prefill": {
            "buyer_id": deal["buyer_id"],
            "category": cat,
            "budget": deal["price"],
            "preferred_seller_id": deal["seller_id"],
        }
    }
