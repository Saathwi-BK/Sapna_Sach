-- Links Half A to Half B and Part 2 (19 Dec 2026).

-- 1. Half B reads find_needs(id, user_id) and find_listings(id, user_id)
--    (deal/src/repositories/sharedTableAdapters.ts). Half A names these buyer_id and
--    seller_id, so user_id is added as an always-equal copy. Nothing in Half B changes.
ALTER TABLE find_needs    ADD COLUMN IF NOT EXISTS user_id text GENERATED ALWAYS AS (buyer_id) STORED;
ALTER TABLE find_listings ADD COLUMN IF NOT EXISTS user_id text GENERATED ALWAYS AS (seller_id) STORED;

-- 2. One shop location for everyone. Part 2 owns it (PUT /api/build/shop/location,
--    feature 47, stored in shops."approxLat"/"approxLng" on a ~1.1 km grid). Half A uses
--    that point; its own find_shop_locations is only used when Part 2 has none yet.
CREATE OR REPLACE VIEW find_shop_points WITH (security_invoker = true) AS
SELECT s.id::text AS shop_id,
       ST_SetSRID(ST_MakePoint(s."approxLng", s."approxLat"), 4326)::geography AS geog
  FROM shops s
 WHERE s."approxLat" IS NOT NULL AND s."approxLng" IS NOT NULL AND s.status = 'published'
UNION ALL
SELECT l.shop_id, l.geog
  FROM find_shop_locations l
 WHERE NOT EXISTS (
   SELECT 1 FROM shops s
    WHERE s.id::text = l.shop_id AND s."approxLat" IS NOT NULL AND s."approxLng" IS NOT NULL);
