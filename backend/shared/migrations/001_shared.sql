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

-- SHARED ITEM 3: written by Part 3, read only for Part 2.
create table if not exists shop_stats (
  "shopId" uuid primary key references shops(id) on delete cascade,
  "responseTimeAvg" double precision,  -- PROPOSED unit: minutes
  "ratingAvg" double precision,        -- 0 to 5
  "reviewCount" int not null default 0,
  "dealsDone" int not null default 0,
  "offersReceived" int not null default 0,
  "lastActive" timestamptz
);

-- Block Supabase's public API keys. The backends connect server-side.
alter table shops enable row level security;
alter table shop_stats enable row level security;
