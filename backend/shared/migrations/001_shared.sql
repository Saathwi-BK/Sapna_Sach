-- Shared tables. Any change needs approval from BOTH Part 2 and Part 3.

-- SHARED ITEM 2: written by Part 2, read only for Part 3. Approximate location only.
create table if not exists shops (
  id uuid primary key default gen_random_uuid(),
  "ownerId" uuid not null unique,
  name text not null,
  category text not null,
  description text not null default '',
  languages text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft','published','paused','deleted')),
  "createdAt" timestamptz not null default now(),
  "approxLat" double precision,
  "approxLng" double precision,
  "approxAreaName" text,
  "verificationLevel" int not null default 0 check ("verificationLevel" between 0 and 4),
  badges jsonb not null default '[]'
);

-- SHARED ITEM 3: shop_stats is OWNED and CREATED by Part 3 (Prisma, backend/match_trade/deal).
-- Agreed 18 Dec 2026: columns shop_id (text, = shops.id), response_time_avg (minutes),
-- rating_avg (0 to 5), review_count, deals_done, offers_received, last_active.
-- Part 2 only reads it and never creates or writes it.

-- Block Supabase's public API keys. The backends connect server-side.
alter table shops enable row level security;
