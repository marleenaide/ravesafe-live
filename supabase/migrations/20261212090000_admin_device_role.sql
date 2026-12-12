-- No data rewrite. Historical grants without an explicit role are read-only.
alter table public.admin_device_tokens add column if not exists role text
  check (role in ('ceo','tech','editor','viewer'));
