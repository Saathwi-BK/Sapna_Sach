from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

from common import ensure, q

router = APIRouter()

ensure(
    "CREATE TABLE IF NOT EXISTS find_alerts ("
    "id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, "
    "category text, keyword text, kind text DEFAULT 'post', "
    "created_at timestamptz DEFAULT now())"
)
ensure(
    "CREATE TABLE IF NOT EXISTS find_notifications ("
    "id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, "
    "kind text, message text, read boolean DEFAULT false, "
    "created_at timestamptz DEFAULT now())"
)


class AlertIn(BaseModel):
    user_id: str
    category: Optional[str] = None
    keyword: Optional[str] = None
    kind: str = "post"  # post = new need/listing, launch = new business


class MatchIn(BaseModel):
    category: Optional[str] = None
    title: str = ""


@router.post("/alerts")
def create_alert(a: AlertIn):
    # Feature 57: save an alert
    row = q(
        "INSERT INTO find_alerts (user_id, category, keyword, kind) "
        "VALUES (%(u)s, %(c)s, %(k)s, %(kind)s) RETURNING id",
        {"u": a.user_id, "c": a.category, "k": a.keyword, "kind": a.kind},
        one=True,
    )
    return {"id": row["id"]}


@router.post("/alerts/match")
def match_alerts(m: MatchIn):
    # Call this after a new need or listing is created
    n = q(
        "INSERT INTO find_notifications (user_id, kind, message) "
        "SELECT user_id, 'alert', 'New post matches your alert: ' || %(t)s "
        "FROM find_alerts WHERE kind = 'post' "
        "AND (category IS NULL OR category = %(c)s) "
        "AND (keyword IS NULL OR %(t)s ILIKE '%%' || keyword || '%%')",
        {"c": m.category, "t": m.title},
    )
    return {"notified": n}


@router.post("/alerts/run-launches")
def run_launch_alerts():
    # Feature 45: run daily (cron) to notify about new businesses
    n = q(
        "INSERT INTO find_notifications (user_id, kind, message) "
        "SELECT a.user_id, 'launch', "
        "'New ' || s.category || ' business nearby: ' || s.name "
        "FROM find_alerts a JOIN shops s "
        "ON (a.category IS NULL OR a.category = s.category) "
        "WHERE a.kind = 'launch' AND s.created_at >= now() - interval '1 day'"
    )
    return {"notified": n}


@router.get("/notifications")
def notifications(user_id: str):
    rows = q(
        "SELECT id, kind, message, read, created_at FROM find_notifications "
        "WHERE user_id = %(u)s ORDER BY created_at DESC LIMIT 50",
        {"u": user_id},
    )
    return {"count": len(rows), "notifications": rows}
