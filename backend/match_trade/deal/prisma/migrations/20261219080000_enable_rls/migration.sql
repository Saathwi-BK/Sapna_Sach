-- Turn on row level security for every table this service owns.
-- The service connects with its own database role, which is not affected.
-- With no policies, Supabase's public (anon) keys can read or write nothing.
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = current_schema()
      AND (tablename LIKE 'deal\_%' OR tablename = 'shop_stats')
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
