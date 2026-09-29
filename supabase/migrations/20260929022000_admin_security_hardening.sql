-- Admin security hardening: scoped device grants + atomic content snapshots.
-- Additive only. Existing device grants intentionally fail closed to viewer.
alter table public.admin_device_tokens
  add column if not exists role text;

update public.admin_device_tokens
set role = case when label = 'Release-Link' then 'tech' else 'viewer' end
where role is null or role not in ('ceo', 'tech', 'editor', 'viewer');

alter table public.admin_device_tokens
  alter column role set default 'viewer',
  alter column role set not null;

alter table public.admin_device_tokens
  drop constraint if exists admin_device_tokens_role_check;

alter table public.admin_device_tokens
  add constraint admin_device_tokens_role_check
  check (role in ('ceo', 'tech', 'editor', 'viewer'));


alter table public.user_roles
  add column if not exists admin_role text;

update public.user_roles
set admin_role = 'viewer'
where role = 'admin'
  and (admin_role is null or admin_role not in ('ceo', 'tech', 'editor', 'viewer'));

alter table public.user_roles
  drop constraint if exists user_roles_admin_role_check;

alter table public.user_roles
  add constraint user_roles_admin_role_check
  check (
    (role = 'admin' and admin_role in ('ceo', 'tech', 'editor', 'viewer'))
    or (role <> 'admin' and admin_role is null)
  );

create or replace function public.admin_content_snapshot()
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'feature_flags', coalesce((select jsonb_agg(to_jsonb(t) order by t.key) from public.feature_flags t), '[]'::jsonb),
    'ui_texts', coalesce((select jsonb_agg(to_jsonb(t) order by t.key) from public.ui_texts t), '[]'::jsonb),
    'site_content', coalesce((select jsonb_agg(to_jsonb(t) order by t.key) from public.site_content t), '[]'::jsonb),
    'substance_overrides', coalesce((select jsonb_agg(to_jsonb(t) order by t.slug) from public.substance_overrides t), '[]'::jsonb),
    'posts', coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from public.posts t), '[]'::jsonb)
  );
$$;

revoke all on function public.admin_content_snapshot() from public, anon, authenticated;
grant execute on function public.admin_content_snapshot() to service_role;

create or replace function public.admin_apply_content_snapshot(plan_id uuid, session_binding text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
set lock_timeout = '5s'
set statement_timeout = '30s'
as $$
declare
  plan public.admin_change_log%rowtype;
  payload jsonb;
  mode text;
  rows jsonb;
  expected_count integer;
  actual_count bigint;
  counts jsonb := '{}'::jsonb;
begin
  select * into plan
  from public.admin_change_log
  where id = plan_id
  for update;

  if not found
     or plan.tool <> 'snapshot_prepare'
     or plan.target <> session_binding
     or plan.created_at < now() - interval '15 minutes' then
    raise exception 'Snapshot approval invalid or expired';
  end if;

  lock table
    public.feature_flags,
    public.ui_texts,
    public.site_content,
    public.substance_overrides,
    public.posts
  in share row exclusive mode;

  if public.admin_content_snapshot() <> plan.old_value::jsonb then
    raise exception 'Content changed since preview';
  end if;

  payload := plan.new_value::jsonb;
  mode := payload->>'mode';
  if mode not in ('merge', 'replace') then
    raise exception 'Invalid snapshot mode';
  end if;

  if payload->'tables' ? 'feature_flags' then
    rows := payload->'tables'->'feature_flags';
    if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 5000 then
      raise exception 'Invalid feature_flags payload';
    end if;
    if exists (
      select 1
      from jsonb_to_recordset(rows) as x(key text, page text, label text, description text, enabled boolean)
      where x.enabled = false and (coalesce(x.key,'') || ' ' || coalesce(x.page,'')) ~* '(notfall|emergency|akut)'
    ) then
      raise exception 'Emergency path protected';
    end if;
    if mode = 'replace' then
      delete from public.feature_flags f
      where not exists (
        select 1 from jsonb_to_recordset(rows) as x(key text) where x.key = f.key
      );
    end if;
    insert into public.feature_flags(key,page,label,description,enabled)
    select x.key,x.page,x.label,x.description,x.enabled
    from jsonb_to_recordset(rows) as x(key text,page text,label text,description text,enabled boolean)
    on conflict(key) do update set
      page=excluded.page,label=excluded.label,description=excluded.description,
      enabled=excluded.enabled,updated_at=now();
    expected_count := jsonb_array_length(rows);
    select count(*) into actual_count
    from public.feature_flags f
    where exists (select 1 from jsonb_to_recordset(rows) as x(key text) where x.key=f.key);
    if actual_count <> expected_count then raise exception 'feature_flags healthcheck failed'; end if;
    counts := counts || jsonb_build_object('feature_flags', actual_count);
  end if;

  if payload->'tables' ? 'ui_texts' then
    rows := payload->'tables'->'ui_texts';
    if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 5000 then
      raise exception 'Invalid ui_texts payload';
    end if;
    if mode = 'replace' then
      delete from public.ui_texts t
      where not exists (
        select 1 from jsonb_to_recordset(rows) as x(key text) where x.key=t.key
      );
    end if;
    insert into public.ui_texts(key,value,description,category)
    select x.key,x.value,x.description,x.category
    from jsonb_to_recordset(rows) as x(key text,value text,description text,category text)
    on conflict(key) do update set
      value=excluded.value,description=excluded.description,category=excluded.category,updated_at=now();
    expected_count := jsonb_array_length(rows);
    select count(*) into actual_count
    from public.ui_texts t
    where exists (select 1 from jsonb_to_recordset(rows) as x(key text) where x.key=t.key);
    if actual_count <> expected_count then raise exception 'ui_texts healthcheck failed'; end if;
    counts := counts || jsonb_build_object('ui_texts', actual_count);
  end if;

  if payload->'tables' ? 'site_content' then
    rows := payload->'tables'->'site_content';
    if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 5000 then
      raise exception 'Invalid site_content payload';
    end if;
    if mode = 'replace' then
      delete from public.site_content t
      where not exists (
        select 1 from jsonb_to_recordset(rows) as x(key text) where x.key=t.key
      );
    end if;
    insert into public.site_content(key,content)
    select x.key,x.content
    from jsonb_to_recordset(rows) as x(key text,content text)
    on conflict(key) do update set content=excluded.content,updated_at=now();
    expected_count := jsonb_array_length(rows);
    select count(*) into actual_count
    from public.site_content t
    where exists (select 1 from jsonb_to_recordset(rows) as x(key text) where x.key=t.key);
    if actual_count <> expected_count then raise exception 'site_content healthcheck failed'; end if;
    counts := counts || jsonb_build_object('site_content', actual_count);
  end if;

  if payload->'tables' ? 'substance_overrides' then
    rows := payload->'tables'->'substance_overrides';
    if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 5000 then
      raise exception 'Invalid substance_overrides payload';
    end if;
    if mode = 'replace' then
      delete from public.substance_overrides t
      where not exists (
        select 1 from jsonb_to_recordset(rows) as x(slug text) where x.slug=t.slug
      );
    end if;
    insert into public.substance_overrides(slug,patch)
    select x.slug,x.patch
    from jsonb_to_recordset(rows) as x(slug text,patch jsonb)
    on conflict(slug) do update set patch=excluded.patch,updated_at=now();
    expected_count := jsonb_array_length(rows);
    select count(*) into actual_count
    from public.substance_overrides t
    where exists (select 1 from jsonb_to_recordset(rows) as x(slug text) where x.slug=t.slug);
    if actual_count <> expected_count then raise exception 'substance_overrides healthcheck failed'; end if;
    counts := counts || jsonb_build_object('substance_overrides', actual_count);
  end if;

  if payload->'tables' ? 'posts' then
    rows := payload->'tables'->'posts';
    if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 5000 then
      raise exception 'Invalid posts payload';
    end if;
    if mode = 'replace' then
      delete from public.posts p
      where not exists (
        select 1 from jsonb_to_recordset(rows) as x(id uuid) where x.id=p.id
      );
    end if;
    insert into public.posts(id,slug,title,excerpt,content,category,published,published_at,created_at)
    select x.id,x.slug,x.title,x.excerpt,x.content,x.category,x.published,x.published_at,coalesce(x.created_at,now())
    from jsonb_to_recordset(rows) as x(
      id uuid,slug text,title text,excerpt text,content text,category text,
      published boolean,published_at timestamptz,created_at timestamptz
    )
    on conflict(id) do update set
      slug=excluded.slug,title=excluded.title,excerpt=excluded.excerpt,content=excluded.content,
      category=excluded.category,published=excluded.published,published_at=excluded.published_at,
      updated_at=now();
    expected_count := jsonb_array_length(rows);
    select count(*) into actual_count
    from public.posts p
    where exists (select 1 from jsonb_to_recordset(rows) as x(id uuid) where x.id=p.id);
    if actual_count <> expected_count then raise exception 'posts healthcheck failed'; end if;
    counts := counts || jsonb_build_object('posts', actual_count);
  end if;

  update public.admin_change_log
  set tool='snapshot_applied',
      summary='Snapshot atomar angewendet und geprüft',
      updated_at=now()
  where id=plan_id;

  return counts;
end;
$$;

revoke all on function public.admin_apply_content_snapshot(uuid,text) from public, anon, authenticated;
grant execute on function public.admin_apply_content_snapshot(uuid,text) to service_role;
