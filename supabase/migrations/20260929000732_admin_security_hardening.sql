-- Admin security hardening. Additive only: no content, credential or user rows are deleted.
alter table public.admin_device_tokens
  add column if not exists role text not null default 'viewer'
  check (role in ('ceo', 'tech', 'editor', 'viewer'));

create or replace function public.admin_content_snapshot()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  result jsonb := '{}'::jsonb;
  tbl text;
  rows jsonb;
begin
  foreach tbl in array array['feature_flags','ui_texts','site_content','substance_overrides','posts'] loop
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text), ''[]''::jsonb) from public.%I t',
      tbl
    ) into rows;
    result := result || jsonb_build_object(tbl, rows);
  end loop;
  return result;
end;
$$;

revoke all on function public.admin_content_snapshot() from public, anon, authenticated;
grant execute on function public.admin_content_snapshot() to service_role;

-- One PostgREST RPC executes in one transaction. Any raised exception rolls
-- back all table changes and audit changes.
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
  incoming jsonb;
  rows jsonb;
  tbl text;
  pk text;
  cols text;
  updates text;
  counts jsonb := '{}'::jsonb;
  actual_count bigint;
begin
  select * into plan
  from public.admin_change_log
  where id = plan_id
  for update;

  if not found
    or plan.tool <> 'snapshot_prepare'
    or plan.target <> session_binding
    or plan.created_at < now() - interval '15 minutes'
  then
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

  incoming := plan.new_value::jsonb;
  if incoming->>'mode' not in ('merge','replace') then
    raise exception 'Invalid mode';
  end if;

  foreach tbl in array array['feature_flags','ui_texts','site_content','substance_overrides','posts'] loop
    if not (incoming->'tables' ? tbl) then
      continue;
    end if;
    rows := incoming->'tables'->tbl;
    if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 5000 then
      raise exception 'Invalid rows';
    end if;

    case tbl
      when 'feature_flags' then
        pk := 'key'; cols := 'key,page,label,description,enabled';
        if exists(
          select 1 from jsonb_array_elements(rows) r
          where (r->>'enabled')::boolean = false
            and ((r->>'key') || ' ' || (r->>'page')) ~* '(notfall|emergency|akut)'
        ) then
          raise exception 'Emergency path protected';
        end if;
      when 'ui_texts' then pk := 'key'; cols := 'key,value,description,category';
      when 'site_content' then pk := 'key'; cols := 'key,content';
      when 'substance_overrides' then pk := 'slug'; cols := 'slug,patch';
      when 'posts' then pk := 'id'; cols := 'id,slug,title,excerpt,content,category,published,published_at';
    end case;

    if incoming->>'mode' = 'replace' then
      execute format(
        'delete from public.%I where %I::text not in (select value->>%L from jsonb_array_elements($1))',
        tbl, pk, pk
      ) using rows;
    end if;

    select string_agg(format('%I = excluded.%I', c, c), ',')
      into updates
      from unnest(string_to_array(cols, ',')) c
      where c <> pk;

    execute format(
      'insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1) on conflict (%I) do update set %s',
      tbl, cols, cols, tbl, pk, updates
    ) using rows;

    execute format(
      'select count(*) from public.%I where %I::text in (select value->>%L from jsonb_array_elements($1))',
      tbl, pk, pk
    ) into actual_count using rows;

    if actual_count <> jsonb_array_length(rows) then
      raise exception 'Snapshot healthcheck failed';
    end if;
    counts := counts || jsonb_build_object(tbl, actual_count);
  end loop;

  update public.admin_change_log
  set tool = 'snapshot_applied',
      summary = 'Snapshot atomar angewendet und geprüft'
  where id = plan_id;

  return counts;
end;
$$;

revoke all on function public.admin_apply_content_snapshot(uuid,text) from public, anon, authenticated;
grant execute on function public.admin_apply_content_snapshot(uuid,text) to service_role;
