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

-- Same columns Half A reads from Half B's real tables
-- (backend/match_trade/deal/prisma/schema.prisma). Half B creates the real ones.
CREATE TABLE IF NOT EXISTS deal_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_user_id text NOT NULL,
  seller_user_id text NOT NULL,
  product_name text NOT NULL,
  price numeric(12,2) NOT NULL,
  need_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS deal_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_user_id text NOT NULL,
  price numeric(12,2) NOT NULL,
  notes varchar(1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS deal_chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_one_user_id text NOT NULL,
  participant_two_user_id text NOT NULL,
  offer_id uuid,
  need_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS deal_deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid UNIQUE,
  quote_id uuid UNIQUE,
  buyer_user_id text NOT NULL,
  seller_user_id text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  done_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
