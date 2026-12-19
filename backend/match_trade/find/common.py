from datetime import datetime, timedelta, timezone

from psycopg2.extras import RealDictCursor

from db import get_conn


def q(sql, params=None, one=False):
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(sql, params)
            if cur.description:
                res = cur.fetchone() if one else cur.fetchall()
            else:
                res = cur.rowcount
            conn.commit()
            return res
    finally:
        conn.close()


def ensure(sql):
    try:
        q(sql)
    except Exception as e:
        print("table setup skipped:", e)


def is_recent(dt, days):
    if dt is None:
        return False
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt >= datetime.now(timezone.utc) - timedelta(days=days)
