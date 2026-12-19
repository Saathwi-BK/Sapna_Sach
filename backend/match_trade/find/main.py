from fastapi import FastAPI, HTTPException
from db import get_conn
from needs import router as needs_router
from listings import router as listings_router
from nearby import router as nearby_router
from matches import router as matches_router
from talk import router as talk_router
from stubs import router as stub_router

app = FastAPI(title="Half A - Find and Match")
app.include_router(needs_router, prefix="/api/trade/find")
app.include_router(listings_router, prefix="/api/trade/find")
app.include_router(nearby_router, prefix="/api/trade/find")
app.include_router(matches_router, prefix="/api/trade/find")
app.include_router(talk_router, prefix="/api/trade/find")
app.include_router(stub_router, prefix="/api/trade/find")

@app.get("/health")
def health():
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("SELECT PostGIS_Version();")
        row = cur.fetchone()
        if row is None:
            raise HTTPException(
                status_code=503,
                detail="PostGIS health query returned no result",
            )
        return {"status": "ok", "postgis": row[0]}
from maps import router as maps_router
app.include_router(maps_router)

from alerts import router as alerts_router
app.include_router(alerts_router)
from area_scan import router as area_scan_router
app.include_router(area_scan_router)
from custom_orders import router as custom_orders_router
app.include_router(custom_orders_router)
from event_bundles import router as event_bundles_router
app.include_router(event_bundles_router)
from favourites import router as favourites_router
app.include_router(favourites_router)
from group_buys import router as group_buys_router
app.include_router(group_buys_router)
from new_and_nearby import router as new_and_nearby_router
app.include_router(new_and_nearby_router)
from prices import router as prices_router
app.include_router(prices_router)
from suppliers import router as suppliers_router
app.include_router(suppliers_router)
