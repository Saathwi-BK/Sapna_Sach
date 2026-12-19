-- Half A: Find and Match. All tables start with find_.
-- Needs PostgreSQL with the PostGIS extension.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ===== SHARED TABLES (written by Half A, read-only for Half B) =====
-- Change these only by a pull request approved by both halves.
CREATE TABLE IF NOT EXISTS find_needs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id    text NOT NULL,
  category    text NOT NULL,
  budget      numeric(12,2) CHECK (budget IS NULL OR budget >= 0),
  area        text,
  needed_by   date,
  details     text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS find_needs_buyer_idx    ON find_needs (buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS find_needs_category_idx ON find_needs (category, created_at DESC);

CREATE TABLE IF NOT EXISTS find_listings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id   text NOT NULL,
  shop_id     text NOT NULL,
  title       text NOT NULL,
  price       numeric(12,2) NOT NULL CHECK (price >= 0),
  category    text NOT NULL,
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active','sold','hidden')),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS find_listings_shop_idx     ON find_listings (shop_id, status);
CREATE INDEX IF NOT EXISTS find_listings_category_idx ON find_listings (category, status, created_at DESC);

-- ===== PRIVATE TABLES (Half A only) =====
-- Extra need data kept out of the shared table so its fields stay as agreed.
CREATE TABLE IF NOT EXISTS find_need_meta (
  need_id   uuid PRIMARY KEY REFERENCES find_needs(id) ON DELETE CASCADE,
  raw_text  text,                       -- masked text the buyer typed
  occasion  text,
  quantity  integer,
  language  text NOT NULL DEFAULT 'en',
  geog      geography(Point,4326),      -- approximate location of the need
  source    text NOT NULL DEFAULT 'rules' -- 'rules' or 'llm' (honest AI label)
);
CREATE INDEX IF NOT EXISTS find_need_meta_geog_idx ON find_need_meta USING GIST (geog);

CREATE TABLE IF NOT EXISTS find_listing_meta (
  listing_id  uuid PRIMARY KEY REFERENCES find_listings(id) ON DELETE CASCADE,
  description text NOT NULL DEFAULT '',
  image_urls  text[] NOT NULL DEFAULT '{}'
);

-- Approximate shop location (rounded to about 100 m) used by every nearby query.
CREATE TABLE IF NOT EXISTS find_shop_locations (
  shop_id    text PRIMARY KEY,
  geog       geography(Point,4326) NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS find_shop_locations_geog_idx ON find_shop_locations USING GIST (geog);

CREATE TABLE IF NOT EXISTS find_matches (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  need_id    uuid NOT NULL REFERENCES find_needs(id) ON DELETE CASCADE,
  shop_id    text NOT NULL,
  score      numeric(5,4) NOT NULL,
  reasons    jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (need_id, shop_id)
);
CREATE INDEX IF NOT EXISTS find_matches_need_idx ON find_matches (need_id, score DESC);

CREATE TABLE IF NOT EXISTS find_alerts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    text NOT NULL,
  category   text,
  keywords   text[] NOT NULL DEFAULT '{}',
  max_price  numeric(12,2),
  geog       geography(Point,4326),
  radius_m   integer NOT NULL DEFAULT 5000 CHECK (radius_m BETWEEN 100 AND 50000),
  active     boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS find_alerts_user_idx ON find_alerts (user_id);
CREATE INDEX IF NOT EXISTS find_alerts_geog_idx ON find_alerts USING GIST (geog);

-- Which shop launches were already sent to which alert (no repeat notifications).
CREATE TABLE IF NOT EXISTS find_launch_log (
  shop_id  text NOT NULL,
  alert_id uuid NOT NULL REFERENCES find_alerts(id) ON DELETE CASCADE,
  sent_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (shop_id, alert_id)
);

CREATE TABLE IF NOT EXISTS find_favourites (
  user_id    text NOT NULL,
  shop_id    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, shop_id)
);

-- How often a shop was shown in "New and Nearby" (fair rotation).
CREATE TABLE IF NOT EXISTS find_exposure (
  shop_id     text NOT NULL,
  week_start  date NOT NULL,
  impressions integer NOT NULL DEFAULT 0,
  PRIMARY KEY (shop_id, week_start)
);

CREATE TABLE IF NOT EXISTS find_group_buys (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organiser_id text NOT NULL,
  title        text NOT NULL,
  category     text NOT NULL,
  target_qty   integer NOT NULL CHECK (target_qty > 1),
  deadline     timestamptz NOT NULL,
  status       text NOT NULL DEFAULT 'open' CHECK (status IN ('open','ready','closed','expired')),
  geog         geography(Point,4326) NOT NULL,
  radius_m     integer NOT NULL DEFAULT 3000,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS find_group_buys_geog_idx ON find_group_buys USING GIST (geog);

CREATE TABLE IF NOT EXISTS find_group_buy_members (
  group_id   uuid NOT NULL REFERENCES find_group_buys(id) ON DELETE CASCADE,
  user_id    text NOT NULL,
  qty        integer NOT NULL CHECK (qty > 0),
  joined_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS find_event_bundles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id   text NOT NULL,
  event_text text NOT NULL,
  event_type text NOT NULL,
  guests     integer,
  event_date date,
  budget     numeric(12,2),
  parts      jsonb NOT NULL,
  quote      jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS find_custom_orders (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id   text NOT NULL,
  category   text NOT NULL,
  details    text NOT NULL,
  summary    text NOT NULL,
  budget     numeric(12,2),
  geog       geography(Point,4326),
  status     text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS find_custom_orders_geog_idx ON find_custom_orders USING GIST (geog);

CREATE TABLE IF NOT EXISTS find_custom_order_responses (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id   uuid NOT NULL REFERENCES find_custom_orders(id) ON DELETE CASCADE,
  shop_id    text NOT NULL,
  seller_id  text NOT NULL,
  message    text NOT NULL,
  quote      numeric(12,2),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, shop_id)
);

CREATE TABLE IF NOT EXISTS find_notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    text NOT NULL,
  type       text NOT NULL,
  title      text NOT NULL,
  body       text NOT NULL DEFAULT '',
  data       jsonb NOT NULL DEFAULT '{}',
  read_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS find_notifications_user_idx ON find_notifications (user_id, created_at DESC);
