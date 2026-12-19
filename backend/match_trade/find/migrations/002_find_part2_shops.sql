-- Connects Half A to Part 2's real "shops" table (agreed contract, 18 Dec 2026).
-- Part 2's columns are camelCase with uuid ids ("ownerId", "createdAt") and have no
-- kind or tags. Half A keeps its own extras in find_shop_profiles, and reads shops
-- through the view find_shops, which uses the column names Half A's queries expect.
-- Needs Part 2's migrations to have run first (they create "shops").

CREATE TABLE IF NOT EXISTS find_shop_profiles (
  shop_id    text PRIMARY KEY,          -- = shops.id as text
  kind       text NOT NULL DEFAULT 'retail' CHECK (kind IN ('retail','supplier')),
  tags       text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Only published shops are found. Draft, paused and deleted shops never appear.
-- security_invoker: the view obeys the row level security of "shops", so it cannot
-- be used to read shops through Supabase's public API keys.
CREATE OR REPLACE VIEW find_shops WITH (security_invoker = true) AS
SELECT s.id::text           AS id,
       s."ownerId"::text    AS owner_id,
       s.name,
       s.category,
       coalesce(p.kind, 'retail')     AS kind,
       s.languages,
       coalesce(p.tags, '{}'::text[]) AS tags,
       s."createdAt"        AS created_at
  FROM shops s
  LEFT JOIN find_shop_profiles p ON p.shop_id = s.id::text
 WHERE s.status = 'published';

-- Row level security on every find_ table, like Part 2 and Half B. The backend connects
-- server-side and is not affected; Supabase's public API keys can read nothing.
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = current_schema() AND tablename LIKE 'find\_%' LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
