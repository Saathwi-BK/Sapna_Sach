from typing import Optional

from fastapi import APIRouter
from psycopg2.extras import Json
from pydantic import BaseModel

from common import ensure, q
from maps import _approx, _nearby_sql, _run

router = APIRouter()

ensure(
    "CREATE TABLE IF NOT EXISTS find_event_bundles ("
    "id uuid PRIMARY KEY DEFAULT gen_random_uuid(), buyer_id uuid NOT NULL, "
    "request text NOT NULL, needs jsonb, created_at timestamptz DEFAULT now())"
)

# Rule-based split first; replace with an LLM splitEventRequest later.
# Category names must match the categories in your shops data.
KEYWORDS = {
    "cake": "bakery", "dessert": "bakery", "sweet": "bakery",
    "catering": "catering", "food": "catering", "biryani": "catering",
    "lunch": "catering", "dinner": "catering",
    "flower": "florist", "decor": "decorator", "decoration": "decorator",
    "photo": "photographer", "video": "photographer",
    "tent": "rental", "chair": "rental", "sound": "rental", "dj": "rental",
}


class BundleIn(BaseModel):
    buyer_id: str
    request: str
    lat: Optional[float] = None
    lng: Optional[float] = None
    radius_km: float = 10


@router.post("/event-bundles")
def create_bundle(b: BundleIn):
    # Feature 20: split an event request into needs and match sellers for each
    text = b.request.lower()
    cats = []
    for word, cat in KEYWORDS.items():
        if word in text and cat not in cats:
            cats.append(cat)
    needs, stored = [], []
    for cat in cats:
        sellers = []
        if b.lat is not None and b.lng is not None:
            sellers = _approx(
                _run(
                    _nearby_sql("AND category = %(category)s"),
                    dict(lat=b.lat, lng=b.lng, radius=b.radius_km,
                         limit=3, category=cat),
                )
            )
        needs.append({"category": cat, "sellers": sellers})
        stored.append({"category": cat, "seller_ids": [str(s["id"]) for s in sellers]})
    row = q(
        "INSERT INTO find_event_bundles (buyer_id, request, needs) "
        "VALUES (%(b)s, %(r)s, %(n)s) RETURNING id",
        {"b": b.buyer_id, "r": b.request, "n": Json(stored)},
        one=True,
    )
    return {"id": row["id"], "needs": needs, "quote": "pending seller quotes"}
