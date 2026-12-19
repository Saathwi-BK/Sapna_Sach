from fastapi import APIRouter

router = APIRouter()

SAMPLE_NEED = {
    "id": "need-1", "buyerId": "buyer-1", "category": "sweets",
    "budget": 2000, "area": "Indiranagar", "neededBy": "2026-12-10",
    "details": "10 boxes of sweets for a wedding", "createdAt": "2026-11-28T10:00:00Z",
}

SAMPLE_MATCH = {"shopId": "shop-1", "name": "Sri Sweets", "score": 87.5,
                "distanceKm": 1.2, "reasons": ["same category", "within budget", "nearby"]}

@router.get("/matches/{need_id}")
def get_matches(need_id: str): return [SAMPLE_MATCH]

@router.get("/new-and-nearby")
def new_and_nearby(): return [{"shopId": "shop-2", "name": "Fresh Bakes", "openedDaysAgo": 6}]


@router.get("/map/competitors")
def map_competitors(): return {"summary": "5 sweet shops within 2 km, 2 new this month", "shops": []}

@router.get("/map/launches")
def map_launches(): return [{"shopId": "shop-2", "lat": 12.98, "lng": 77.60}]

@router.get("/nearby/suppliers")
def nearby_suppliers(): return [{"shopId": "sup-1", "name": "Sugar Traders", "distanceKm": 2.4}]

@router.get("/prices/range")
def price_range(): return {"category": "sweets", "min": 400, "max": 900, "count": 12}

@router.get("/area-scan")
def area_scan(): return {"summary": "Many customers, 5 competitors, gap in eggless cakes."}

@router.post("/event-bundles")
def event_bundle(): return {"id": "bundle-1", "parts": [], "combinedQuote": 15000}

@router.post("/custom-orders")
def create_custom_order(): return {"id": "co-1", "summary": "Custom cake for 20 people"}

@router.get("/custom-orders")
def list_custom_orders(): return [{"id": "co-1", "summary": "Custom cake for 20 people"}]

@router.post("/group-buys")
def create_group_buy(): return {"id": "gb-1", "item": "Rice 50kg", "deadline": "2026-12-05T00:00:00Z"}

@router.post("/group-buys/{group_id}/join")
def join_group_buy(group_id: str): return {"id": group_id, "joined": True}

@router.post("/alerts")
def create_alert(): return {"id": "alert-1", "category": "sweets"}

@router.post("/favourites")
def add_favourite(): return {"shopId": "shop-1", "favourite": True}

@router.get("/favourites")
def list_favourites(): return [{"shopId": "shop-1", "name": "Sri Sweets"}]

@router.get("/notifications")
def notifications(): return [{"id": "n-1", "type": "new_match", "read": False}]