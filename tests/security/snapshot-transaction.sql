\set ON_ERROR_STOP on

do $body$
begin
  if (
    select admin_role
    from public.user_roles
    where user_id='00000000-0000-4000-8000-000000000099'
  ) <> 'viewer' then
    raise exception 'legacy admin did not fail closed to viewer';
  end if;
end
$body$;

do $body$
declare
  plan_id uuid;
begin
  insert into public.admin_change_log(tool,target,old_value,new_value)
  values (
    'snapshot_prepare',
    'session-a',
    public.admin_content_snapshot()::text,
    jsonb_build_object(
      'mode','merge',
      'tables',jsonb_build_object(
        'site_content',jsonb_build_array(jsonb_build_object('key','about','content','Changed')),
        'posts',jsonb_build_array(
          jsonb_build_object(
            'id','00000000-0000-4000-8000-000000000002',
            'slug','existing',
            'title','Conflict',
            'content','Body',
            'published',false,
            'published_at',null
          )
        )
      )
    )::text
  )
  returning id into plan_id;

  begin
    perform public.admin_apply_content_snapshot(plan_id, 'session-a');
    raise exception 'expected unique conflict';
  exception
    when unique_violation then null;
  end;

  if (select content from public.site_content where key='about') <> 'Original' then
    raise exception 'partial site_content write survived failed transaction';
  end if;
  if (select tool from public.admin_change_log where id=plan_id) <> 'snapshot_prepare' then
    raise exception 'failed transaction changed plan state';
  end if;
end
$body$;

do $body$
declare
  plan_id uuid;
begin
  insert into public.admin_change_log(tool,target,old_value,new_value)
  values (
    'snapshot_prepare',
    'session-b',
    public.admin_content_snapshot()::text,
    '{"mode":"replace","tables":{"site_content":[]}}'
  )
  returning id into plan_id;

  update public.site_content set content='Concurrent', updated_at=now() where key='about';

  begin
    perform public.admin_apply_content_snapshot(plan_id, 'session-b');
    raise exception 'expected stale snapshot rejection';
  exception
    when others then
      if sqlerrm not like '%Content changed since preview%' then raise; end if;
  end;

  if (select content from public.site_content where key='about') <> 'Concurrent' then
    raise exception 'concurrent content was overwritten';
  end if;
end
$body$;

do $body$
declare
  plan_id uuid;
  post_count bigint;
begin
  insert into public.admin_change_log(tool,target,old_value,new_value)
  values (
    'snapshot_prepare',
    'session-c',
    public.admin_content_snapshot()::text,
    '{"mode":"replace","tables":{"site_content":[]}}'
  )
  returning id into plan_id;

  begin
    perform public.admin_apply_content_snapshot(plan_id, 'wrong-session');
    raise exception 'expected session binding rejection';
  exception
    when others then
      if sqlerrm not like '%Snapshot approval invalid or expired%' then raise; end if;
  end;

  perform public.admin_apply_content_snapshot(plan_id, 'session-c');

  if exists(select 1 from public.site_content) then
    raise exception 'replace did not remove supplied table rows';
  end if;
  select count(*) into post_count from public.posts;
  if post_count <> 1 then
    raise exception 'replace touched an unspecified table';
  end if;

  begin
    perform public.admin_apply_content_snapshot(plan_id, 'session-c');
    raise exception 'expected replay rejection';
  exception
    when others then
      if sqlerrm not like '%Snapshot approval invalid or expired%' then raise; end if;
  end;
end
$body$;

do $body$
begin
  if has_function_privilege('anon', 'public.admin_content_snapshot()', 'EXECUTE') then
    raise exception 'anon can execute admin_content_snapshot';
  end if;
  if has_function_privilege('authenticated', 'public.admin_content_snapshot()', 'EXECUTE') then
    raise exception 'authenticated can execute admin_content_snapshot';
  end if;
  if has_function_privilege(
    'anon',
    'public.admin_apply_content_snapshot(uuid,text)',
    'EXECUTE'
  ) then
    raise exception 'anon can execute admin_apply_content_snapshot';
  end if;
  if has_function_privilege(
    'authenticated',
    'public.admin_apply_content_snapshot(uuid,text)',
    'EXECUTE'
  ) then
    raise exception 'authenticated can execute admin_apply_content_snapshot';
  end if;
end
$body$;

select 'snapshot transaction security passed' as result;
