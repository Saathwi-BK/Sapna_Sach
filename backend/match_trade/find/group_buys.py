from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from common import ensure, q

router = APIRouter()

ensure(
    "CREATE TABLE IF NOT EXISTS find_group_buys ("
    "id uuid PRIMARY KEY DEFAULT gen_random_uuid(), creator_id uuid NOT NULL, "
    "category text, title text NOT NULL, deadline timestamptz, "
    "target_count int DEFAULT 5, participants jsonb DEFAULT '[]'::jsonb, "
    "status text DEFAULT 'open', created_at timestamptz DEFAULT now())"
)


class GroupIn(BaseModel):
    creator_id: str
    category: Optional[str] = None
    title: str
    deadline: Optional[str] = None
    target_count: int = 5


class JoinIn(BaseModel):
    user_id: str


@router.post("/group-buys")
def create_group(g: GroupIn):
    # Feature 29: no payments handled, only grouping people
    row = q(
        "INSERT INTO find_group_buys (creator_id, category, title, deadline, target_count) "
        "VALUES (%(c)s, %(cat)s, %(t)s, %(d)s, %(n)s) RETURNING id",
        {"c": g.creator_id, "cat": g.category, "t": g.title,
         "d": g.deadline, "n": g.target_count},
        one=True,
    )
    return {"id": row["id"]}


@router.get("/group-buys")
def list_groups(category: Optional[str] = None):
    rows = q(
        "SELECT id, category, title, deadline, target_count, status, "
        "jsonb_array_length(participants) AS joined FROM find_group_buys "
        "WHERE status = 'open' AND (%(c)s::text IS NULL OR category = %(c)s) "
        "ORDER BY created_at DESC LIMIT 50",
        {"c": category},
    )
    return {"count": len(rows), "groups": rows}


@router.post("/group-buys/{group_id}/join")
def join_group(group_id: str, j: JoinIn):
    row = q(
        "UPDATE find_group_buys SET participants = participants || to_jsonb(%(u)s::text) "
        "WHERE id = %(i)s AND status = 'open' AND NOT (participants ? %(u)s) "
        "RETURNING id, jsonb_array_length(participants) AS joined, target_count",
        {"u": j.user_id, "i": group_id},
        one=True,
    )
    if not row:
        raise HTTPException(409, "Group not found, closed, or already joined")
    return {"joined": row["joined"], "target": row["target_count"]}
