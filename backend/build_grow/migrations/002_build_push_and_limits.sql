-- Web Push subscriptions (one row per browser), daily AI limit index, push delivery flag.
create table build_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references build_users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index on build_push_subscriptions (user_id);
alter table build_push_subscriptions enable row level security;

alter table build_notifications add column pushed boolean not null default false;
-- Old notifications must not be pushed when this is first deployed.
update build_notifications set pushed = true;
create index on build_notifications (pushed) where not pushed;

create index on build_ai_logs (created_at) where not sample;
