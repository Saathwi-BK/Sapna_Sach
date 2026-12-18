-- shop_stats now belongs to Part 3 (agreed 18 Dec 2026). Earlier test databases got an
-- old Part 2 copy with camelCase columns: remove it so Part 3 can create the real one.
-- Only drops the OLD shape; never touches Part 3's table.
do $$ begin
  if exists (select 1 from information_schema.columns where table_name = 'shop_stats' and column_name = 'shopId') then
    drop table shop_stats;
  end if;
end $$;
