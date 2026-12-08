create table build_users (
  id uuid primary key default gen_random_uuid(),
  phone text unique,
  google_sub text unique,
  role text not null default 'user' check (role in ('user','admin')),
  language text not null default 'en',
  phone_verified_at timestamptz,
  created_at timestamptz not null default now()
);
create table build_otps (
  phone text primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  window_start timestamptz not null default now(),
  sent_count int not null default 1
);
create table build_sessions (
  token_hash text primary key,
  user_id uuid not null references build_users(id) on delete cascade,
  expires_at timestamptz not null
);
-- one row per user per kind: profile, business, brandkit, payment, quiz
create table build_docs (
  user_id uuid not null references build_users(id) on delete cascade,
  kind text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);
-- lists owned by a user: listings, ads, calculations, plans, goals, chat turns, social posts
create table build_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references build_users(id) on delete cascade,
  kind text not null,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index on build_items (user_id, kind, created_at desc);
-- EXACT location. Private to Part 2.
create table build_private_locations (
  user_id uuid primary key references build_users(id) on delete cascade,
  lat double precision not null,
  lng double precision not null
);
create table build_shop_pages (
  shop_id uuid primary key,
  user_id uuid not null unique references build_users(id) on delete cascade,
  slug text not null unique,
  page jsonb not null default '{}',
  show_contact boolean not null default false,
  views int not null default 0
);
create table build_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references build_users(id) on delete cascade,
  purpose text not null,
  path text not null,
  mime text not null,
  public boolean not null,
  sha256 text not null,
  created_at timestamptz not null default now()
);
create index on build_files (sha256);
create table build_trusted_sources (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('site','scheme','licence')),
  title text not null,
  url text not null unique,
  description text not null default '',
  tags text[] not null default '{}',
  active boolean not null default false,
  last_checked_at timestamptz,
  last_check_ok boolean
);
create table build_progress (
  user_id uuid not null references build_users(id) on delete cascade,
  step_key text not null,
  title text not null,
  position int not null,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  remind_at timestamptz,
  primary key (user_id, step_key)
);
create table build_lessons (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  language text not null,
  data jsonb not null,
  unique (topic, language)
);
create table build_lesson_done (
  user_id uuid not null references build_users(id) on delete cascade,
  lesson_id uuid not null references build_lessons(id) on delete cascade,
  primary key (user_id, lesson_id)
);
create table build_mentors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references build_users(id) on delete cascade,
  name text not null,
  skills text[] not null,
  languages text[] not null,
  bio text not null default '',
  verified boolean not null default false
);
create table build_mentor_requests (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references build_mentors(id) on delete cascade,
  user_id uuid not null references build_users(id) on delete cascade,
  message text not null,
  preferred_time timestamptz,
  status text not null default 'pending' check (status in ('pending','accepted','declined'))
);
create table build_mentor_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references build_mentor_requests(id) on delete cascade,
  sender_id uuid not null references build_users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create table build_festivals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  date date not null,
  categories text[] not null default '{}',
  unique (name, date)
);
create table build_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references build_users(id) on delete cascade,
  message text not null,
  due_at timestamptz not null,
  sent boolean not null default false
);
create table build_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references build_users(id) on delete cascade,
  message text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create table build_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references build_users(id) on delete cascade,
  type text not null check (type in ('live_work','business','gov_id')),
  status text not null check (status in ('pending','verified','rejected')),
  details jsonb not null default '{}',
  file_id uuid references build_files(id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create table build_challenges (
  user_id uuid primary key references build_users(id) on delete cascade,
  code text not null,
  expires_at timestamptz not null
);
create table build_stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references build_users(id) on delete cascade,
  title text not null,
  body text not null,
  consented_at timestamptz not null,
  approved boolean not null default false
);
create table build_ui_texts (
  language text not null,
  key text not null,
  value text not null,
  primary key (language, key)
);
create table build_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references build_users(id) on delete cascade,
  purpose text not null,
  granted boolean not null,
  created_at timestamptz not null default now()
);
-- Honest AI log. No prompts, replies or personal data.
create table build_ai_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references build_users(id) on delete set null,
  action text not null,
  model text not null,
  sample boolean not null,
  ok boolean not null,
  created_at timestamptz not null default now()
);

-- Official portals as STARTING entries. Inactive until an admin has checked each one.
insert into build_trusted_sources (kind,title,url,description,tags) values
 ('licence','Udyam Registration','https://udyamregistration.gov.in','MSME registration portal','{msme}'),
 ('licence','FoSCoS (FSSAI)','https://foscos.fssai.gov.in','Food business licence and registration','{food}'),
 ('licence','GST Portal','https://www.gst.gov.in','GST registration and filing','{tax}'),
 ('site','myScheme','https://www.myscheme.gov.in','Government scheme search','{scheme}');

-- Supabase: RLS with no policies blocks anon/authenticated API access to every Part 2 table.
do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = current_schema() and tablename like 'build\_%' loop
    execute format('alter table %I enable row level security', t.tablename);
  end loop;
end $$;
