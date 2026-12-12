-- Only the server may prepare or consume plans. No client-supplied SQL identifiers.
create table public.admin_snapshot_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  created_at timestamptz not null default now(),
  applied_at timestamptz,
  backup jsonb not null,
  target jsonb not null
);
alter table public.admin_snapshot_plans enable row level security;
revoke all on public.admin_snapshot_plans from public, anon, authenticated;
grant select,insert,update,delete on public.admin_snapshot_plans to service_role;

create function public.admin_content_snapshot() returns jsonb
language sql security invoker set search_path = '' as $$
 select jsonb_build_object(
   'feature_flags',coalesce((select jsonb_agg(f order by key) from public.feature_flags f),'[]'),
   'ui_texts',coalesce((select jsonb_agg(t order by key) from public.ui_texts t),'[]'),
   'site_content',coalesce((select jsonb_agg(c order by key) from public.site_content c),'[]'),
   'substance_overrides',coalesce((select jsonb_agg(s order by slug) from public.substance_overrides s),'[]'),
   'posts',coalesce((select jsonb_agg(p order by id) from public.posts p),'[]')
 );
$$;

create function public.admin_snapshot_review(p_owner text,p_tables jsonb,p_replace boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  previous jsonb := public.admin_content_snapshot();
  changes jsonb := '{}';
  t text; k text; incoming jsonb; live jsonb; diff jsonb; plan uuid;
begin
  if p_tables is null or jsonb_typeof(p_tables) <> 'object' or p_tables='{}'
    then raise exception 'Empty snapshot'; end if;
  for t in select jsonb_object_keys(p_tables) loop
    if not previous ? t then raise exception 'Unknown table'; end if;
    k := case t when 'posts' then 'id' when 'substance_overrides' then 'slug' else 'key' end;
    select jsonb_object_agg(r->>k,r) into incoming from jsonb_array_elements(p_tables->t) r;
    if incoming is null or (select count(*) from jsonb_object_keys(incoming)) <> jsonb_array_length(p_tables->t)
      then raise exception 'Empty table or duplicate key: %',t; end if;
    select coalesce(jsonb_object_agg(r->>k,r),'{}') into live from jsonb_array_elements(previous->t) r;
    select jsonb_build_object(
      'added',count(*) filter(where not live ? id),
      'updated',count(*) filter(where live ? id and not ((live->id) @> (incoming->id))),
      'removed',count(*) filter(where p_replace and not incoming ? id)
    ) into diff from jsonb_object_keys(live || incoming) id;
    changes := changes || jsonb_build_object(t,diff);
  end loop;
  delete from public.admin_snapshot_plans where created_at < now() -
    case when applied_at is null then interval '15 minutes' else interval '7 days' end;
  insert into public.admin_snapshot_plans(owner_id,backup,target)
    values(p_owner,previous,jsonb_build_object('tables',p_tables,'replace',p_replace)) returning id into plan;
  return jsonb_build_object('plan',plan,'changes',changes);
end;
$$;

create function public.admin_snapshot_apply(p_owner text,p_plan uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  plan public.admin_snapshot_plans%rowtype;
  t text; k text; cols text; assignments text; rows_in jsonb; live jsonb;
begin
  select * into strict plan from public.admin_snapshot_plans
    where id=p_plan and owner_id=p_owner and applied_at is null and created_at > now()-interval '5 minutes'
    for update;
  lock table public.feature_flags, public.ui_texts, public.site_content, public.substance_overrides, public.posts in share row exclusive mode;
  if public.admin_content_snapshot() is distinct from plan.backup then raise exception 'Stale snapshot'; end if;
  for t, k, cols, assignments in select * from (values
    ('feature_flags','key','key,page,label,description,enabled','page=excluded.page,label=excluded.label,description=excluded.description,enabled=excluded.enabled'),
    ('ui_texts','key','key,value,description,category','value=excluded.value,description=excluded.description,category=excluded.category'),
    ('site_content','key','key,content','content=excluded.content'),
    ('substance_overrides','slug','slug,patch','patch=excluded.patch'),
    ('posts','id','id,slug,title,excerpt,content,category,published,published_at,created_at','slug=excluded.slug,title=excluded.title,excerpt=excluded.excerpt,content=excluded.content,category=excluded.category,published=excluded.published,published_at=excluded.published_at,created_at=excluded.created_at')
  ) spec loop
    rows_in := plan.target->'tables'->t;
    if rows_in is null then continue; end if;
    if (plan.target->>'replace')::boolean then
      execute format('delete from public.%I old where not exists (select from jsonb_populate_recordset(null::public.%I,$1) r where r.%I=old.%I)',t,t,k,k) using rows_in;
    end if;
    execute format('insert into public.%I as dst (%s) select %s from jsonb_populate_recordset(null::public.%I,$1)
       on conflict (%I) do update set %s,updated_at=now() where not (to_jsonb(dst) @> (to_jsonb(excluded) - array[''updated_at'',''author_id'',''updated_by'']))',t,cols,cols,t,k,assignments) using rows_in;
    -- Normalize timestamp/UUID representations through the actual table types.
    execute format('select jsonb_agg(to_jsonb(r) - array[''updated_at'',''author_id'',''updated_by'']) from jsonb_populate_recordset(null::public.%I,$1) r',t) into rows_in using rows_in;
    live := public.admin_content_snapshot()->t;
    if not (live @> rows_in) or ((plan.target->>'replace')::boolean and jsonb_array_length(live)<>jsonb_array_length(rows_in))
      then raise exception 'Snapshot health check failed: %',t; end if;
  end loop;
  update public.admin_snapshot_plans set applied_at=now() where id=p_plan;
end;
$$;
revoke execute on function public.admin_content_snapshot(),public.admin_snapshot_review(text,jsonb,boolean),public.admin_snapshot_apply(text,uuid) from public,anon,authenticated;
grant execute on function public.admin_content_snapshot(),public.admin_snapshot_review(text,jsonb,boolean),public.admin_snapshot_apply(text,uuid) to service_role;
