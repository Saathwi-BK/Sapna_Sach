import random
import uuid
from datetime import datetime, timedelta, timezone

from db import get_conn

random.seed(42)  # same data every run

# ASSUMPTION: these columns match your tables. Change here if your schema differs.
# Shops belong to Part 2; this only inserts sample rows for testing.

AREAS = {
    "Koramangala": (12.9352, 77.6245),
    "Indiranagar": (12.9719, 77.6412),
    "Jayanagar": (12.9250, 77.5938),
    "Whitefield": (12.9698, 77.7500),
    "Malleshwaram": (13.0035, 77.5710),
}
CATEGORIES = ["bakery", "catering", "florist", "decorator", "photographer",
              "rental", "tailor", "grocery", "dairy", "packaging"]
NAMES = ["Sri", "Royal", "Fresh", "Happy", "Golden", "City", "Star", "Lakshmi"]

NS = uuid.UUID("12345678-1234-5678-1234-567812345678")


def sid(kind, n):
    # Fixed ids so running the script twice does not duplicate rows
    return str(uuid.uuid5(NS, f"{kind}-{n}"))


DDL = [
    "CREATE TABLE IF NOT EXISTS shops (id uuid PRIMARY KEY, name text, "
    "category text, latitude double precision, longitude double precision, "
    "created_at timestamptz DEFAULT now())",
    "CREATE TABLE IF NOT EXISTS find_needs (id uuid PRIMARY KEY, buyer_id uuid, "
    "category text, budget numeric, area text, needed_by timestamptz, "
    "details text, created_at timestamptz DEFAULT now())",
    "CREATE TABLE IF NOT EXISTS find_listings (id uuid PRIMARY KEY, seller_id uuid, "
    "shop_id uuid, title text, price numeric, category text, "
    "status text DEFAULT 'active', created_at timestamptz DEFAULT now())",
]


def main():
    now = datetime.now(timezone.utc)
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            for ddl in DDL:
                cur.execute(ddl)

            shops = []
            n = 0
            for area, (lat, lng) in AREAS.items():
                for _ in range(12):
                    n += 1
                    cat = random.choice(CATEGORIES)
                    shop = dict(
                        id=sid("shop", n),
                        name=f"{random.choice(NAMES)} {cat.title()} {area}",
                        category=cat,
                        lat=round(lat + random.uniform(-0.02, 0.02), 6),
                        lng=round(lng + random.uniform(-0.02, 0.02), 6),
                        created=now - timedelta(days=random.choice([2, 5, 12, 20, 45, 90, 200])),
                    )
                    shops.append(shop)
                    cur.execute(
                        "INSERT INTO shops (id, name, category, latitude, longitude, created_at) "
                        "VALUES (%(id)s, %(name)s, %(category)s, %(lat)s, %(lng)s, %(created)s) "
                        "ON CONFLICT (id) DO NOTHING",
                        shop,
                    )

            for i in range(1, 21):
                cat = random.choice(CATEGORIES)
                cur.execute(
                    "INSERT INTO find_needs (id, buyer_id, category, budget, area, needed_by, details) "
                    "VALUES (%(id)s, %(b)s, %(c)s, %(bud)s, %(a)s, %(nb)s, %(d)s) "
                    "ON CONFLICT (id) DO NOTHING",
                    dict(
                        id=sid("need", i),
                        b=sid("buyer", (i % 5) + 1),
                        c=cat,
                        bud=random.choice([500, 1000, 2500, 5000, 10000]),
                        a=random.choice(list(AREAS)),
                        nb=now + timedelta(days=random.randint(2, 30)),
                        d=f"Looking for {cat} service, sample need {i}",
                    ),
                )

            for i in range(1, 21):
                shop = random.choice(shops)
                cur.execute(
                    "INSERT INTO find_listings (id, seller_id, shop_id, title, price, category) "
                    "VALUES (%(id)s, %(s)s, %(sh)s, %(t)s, %(p)s, %(c)s) "
                    "ON CONFLICT (id) DO NOTHING",
                    dict(
                        id=sid("listing", i),
                        s=sid("seller", (i % 10) + 1),
                        sh=shop["id"],
                        t=f"{shop['category'].title()} item {i}",
                        p=random.choice([150, 300, 600, 1200, 2500, 4000]),
                        c=shop["category"],
                    ),
                )
        conn.commit()
        print("Seeded 60 shops, 20 needs, 20 listings.")
        print("Test buyer id:", sid("buyer", 1))
        print("Test seller id:", sid("seller", 1))
        print("Try: /map/sellers?lat=12.9352&lng=77.6245")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
