-- LOCAL DEVELOPMENT ONLY. Never run in staging or production.
-- Half A only READS these tables. Part 2 owns "shops" and Half B owns "deal_deals".

-- Same shape as Part 2's real table (backend/shared/migrations/001_shared.sql).
CREATE TABLE IF NOT EXISTS shops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "ownerId" uuid NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL,
  description text NOT NULL DEFAULT '',
  languages text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','paused','deleted')),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "approxLat" double precision,
  "approxLng" double precision,
  "approxAreaName" text,
  "verificationLevel" int NOT NULL DEFAULT 0 CHECK ("verificationLevel" BETWEEN 0 AND 4),
  badges jsonb NOT NULL DEFAULT '[]'
);

-- NOT the real Half B table yet: Half B's deal_deals has buyer_user_id, seller_user_id,
-- done_at and no need link. Half A and Half B must agree this (see README).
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
