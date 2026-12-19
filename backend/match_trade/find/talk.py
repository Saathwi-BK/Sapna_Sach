import re
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from matches import get_matches
from needs import NeedIn, create_need

router = APIRouter()

CATEGORY_WORDS = {
    "sweets": ["sweet", "mithai", "laddu", "mysore pak", "halwa"],
    "bakery": ["cake", "bread", "bakery", "cookie", "pastry"],
    "groceries": ["grocery", "groceries", "rice", "dal", "vegetable"],
    "flowers": ["flower", "garland", "bouquet"],
    "tailoring": ["stitch", "tailor", "blouse", "alteration"],
    "catering": ["catering", "caterer", "meals for", "food for"],
}

def extract_need(text: str) -> dict:
    """Rule-based extractNeed. Replace with an LLM call later."""
    lower = text.lower()

    category = None
    for cat, words in CATEGORY_WORDS.items():
        if any(w in lower for w in words):
            category = cat
            break

    budget = None
    m = re.search(
        r"(?:under|below|within|upto|up to|max|budget(?: of)?)\s*(?:rs\.?|₹)?\s*(\d[\d,]*)", lower)
    if not m:
        m = re.search(r"(?:rs\.?|₹)\s*(\d[\d,]*)", lower)
    if m:
        budget = float(m.group(1).replace(",", ""))

    area = None
    m = re.search(r"(?:in|near|around)\s+([a-z ]+?)(?:\s+(?:under|below|within|for|by)\b|[,.]|$)", lower)
    if m:
        area = m.group(1).strip().title()

    return {"category": category, "budget": budget, "area": area}

class TalkIn(BaseModel):
    buyerId: UUID
    text: str
    lat: float
    lng: float

@router.post("/talk-to-find")
def talk_to_find(body: TalkIn):
    extracted = extract_need(body.text)
    if not extracted["category"]:
        raise HTTPException(
            status_code=422,
            detail="Could not tell what you need. Try words like sweets, cake, flowers.")

    need = create_need(NeedIn(
        buyerId=body.buyerId,
        category=extracted["category"],
        budget=extracted["budget"],
        area=extracted["area"],
        lat=body.lat,
        lng=body.lng,
        details=body.text,
    ))
    if need is None:
        raise HTTPException(status_code=500, detail="Could not create the need.")

    matches = get_matches(need["id"], radius_km=10)
    return {"need": need, "matches": matches}