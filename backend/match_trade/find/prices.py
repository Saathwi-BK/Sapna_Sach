from typing import Optional

from fastapi import APIRouter

from common import q

router = APIRouter()


def _f(x):
    return None if x is None else round(float(x), 2)


@router.get("/prices/range")
def price_range(category: str, price: Optional[float] = None):
    # Features 48 (range view, no seller names) and 31 (price helper)
    row = q(
        "SELECT count(*) AS n, min(price) AS low, max(price) AS high, "
        "avg(price) AS avg, "
        "percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS median "
        "FROM find_listings WHERE category = %(c)s AND price IS NOT NULL",
        {"c": category},
        one=True,
    )
    out = {
        "category": category,
        "count": row["n"],
        "low": _f(row["low"]),
        "high": _f(row["high"]),
        "average": _f(row["avg"]),
        "median": _f(row["median"]),
        "note": "Estimate based on listings in the app, not a fixed market price.",
    }
    if price is not None and row["n"] and row["low"] is not None:
        if price < float(row["low"]):
            pos = "below every listed price"
        elif price > float(row["high"]):
            pos = "above every listed price"
        elif price <= float(row["median"]):
            pos = "on the lower half of the range"
        else:
            pos = "on the higher half of the range"
        out["your_price"] = price
        out["explanation"] = f"Your price is {pos} for {category} (estimate)."
    return out
