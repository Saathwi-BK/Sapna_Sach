-- LOCAL DEVELOPMENT ONLY. Never run in staging or production.
-- Half A only READS these tables. Part 2 owns "shops" and Half B owns "deal_deals";
-- the columns below are the ones Half A assumes (see README, "Assumptions").
CREATE TABLE IF NOT EXISTS shops (
  id         text PRIMARY KEY,
  owner_id   text NOT NULL,
  name       text NOT NULL,
  category   text NOT NULL,
  kind       text NOT NULL DEFAULT 'retail' CHECK (kind IN ('retail','supplier')),
  languages  text[] NOT NULL DEFAULT '{en}',
  tags       text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS deal_deals (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  need_id    uuid,
  listing_id uuid,
  buyer_id   text NOT NULL,
  seller_id  text NOT NULL,
  price      numeric(12,2),
  status     text NOT NULL CHECK (status IN ('offered','accepted','done','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
