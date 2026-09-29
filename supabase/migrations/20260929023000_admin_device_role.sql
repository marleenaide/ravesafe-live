alter table public.admin_device_tokens
  add column if not exists role text not null default 'viewer'
  check (role in ('ceo', 'tech', 'editor', 'viewer'));

comment on column public.admin_device_tokens.role is
  'Server-enforced admin role for this revocable device grant. Existing grants intentionally fail closed to viewer.';
