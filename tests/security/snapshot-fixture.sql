create role anon;
create role authenticated;
create role service_role;

create table public.admin_device_tokens (
  id uuid primary key default gen_random_uuid(),
  label text not null default 'Device',
  token_hash text not null default '',
  expires_at timestamptz,
  last_used_at timestamptz,
  revoked boolean not null default false
);

create table public.feature_flags (
  key text primary key,
  page text not null,
  label text not null,
  description text,
  enabled boolean not null,
  updated_at timestamptz not null default now()
);
create table public.ui_texts (
  key text primary key,
  value text not null,
  description text,
  category text,
  updated_at timestamptz not null default now()
);
create table public.site_content (
  key text primary key,
  content text not null,
  updated_at timestamptz not null default now()
);
create table public.substance_overrides (
  slug text primary key,
  patch jsonb not null,
  updated_at timestamptz not null default now()
);
create table public.posts (
  id uuid primary key,
  slug text unique not null,
  title text not null,
  excerpt text,
  content text not null,
  category text,
  published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role text not null,
  unique(user_id, role)
);

insert into public.user_roles(user_id, role)
values ('00000000-0000-4000-8000-000000000099', 'admin');

create table public.admin_change_log (
  id uuid primary key default gen_random_uuid(),
  tool text not null,
  target text not null,
  old_value text,
  new_value text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  summary text
);

insert into public.site_content(key, content) values ('about', 'Original');
insert into public.posts(id, slug, title, content, published)
values ('00000000-0000-4000-8000-000000000001', 'existing', 'Title', 'Body', false);
