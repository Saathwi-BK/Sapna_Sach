-- Addendum v1.1 Schema Extensions (Section 7)

ALTER TABLE IF EXISTS sellers
  ADD COLUMN IF NOT EXISTS share_slug TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS brand_colors JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS tagline TEXT;

CREATE TABLE IF NOT EXISTS buyer_saved_sellers (
  buyer_id TEXT NOT NULL,
  seller_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (buyer_id, seller_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  listing_id TEXT,
  need_id TEXT,
  buyer_id TEXT NOT NULL,
  seller_id TEXT NOT NULL,
  item TEXT NOT NULL,
  qty TEXT NOT NULL DEFAULT '1',
  price INTEGER NOT NULL CHECK (price >= 0),
  status TEXT NOT NULL CHECK (status IN ('Placed', 'Accepted', 'Preparing', 'Ready', 'Delivered', 'Cancelled')),
  status_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE IF EXISTS reviews
  ADD COLUMN IF NOT EXISTS order_id TEXT,
  ADD COLUMN IF NOT EXISTS voice_transcript TEXT,
  ADD COLUMN IF NOT EXISTS original_lang TEXT;

ALTER TABLE IF EXISTS messages
  ADD COLUMN IF NOT EXISTS msg_type TEXT NOT NULL DEFAULT 'text'
  CHECK (msg_type IN ('text', 'offer', 'system', 'order-status'));
