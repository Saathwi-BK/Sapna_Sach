-- Email and password accounts, name, seller/buyer type, sign-in lockout.
alter table build_users add column email text;
alter table build_users add column password_hash text;
alter table build_users add column name text;
alter table build_users add column user_type text check (user_type in ('seller','buyer','both'));
alter table build_users add column failed_logins int not null default 0;
alter table build_users add column locked_until timestamptz;
-- One account per email, ignoring capital letters.
create unique index build_users_email_unique on build_users (lower(email));
