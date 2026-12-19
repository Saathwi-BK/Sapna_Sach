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
