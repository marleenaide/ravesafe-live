-- Analytics-Qualität: interne/Bot-Zugriffe markieren (nicht löschen),
-- grobe Geräteklasse speichern und eine präzise, serverseitige Auswertung
-- (admin_analytics) für das Admin-Dashboard bereitstellen.

alter table public.page_views
  add column if not exists is_internal boolean not null default false,
  add column if not exists is_bot boolean not null default false,
  add column if not exists internal_reason text,
  add column if not exists device text;

alter table public.usage_events
  add column if not exists is_internal boolean not null default false,
  add column if not exists is_bot boolean not null default false;

create index if not exists idx_page_views_session_created on public.page_views (session_id, created_at);
create index if not exists idx_usage_events_session_created on public.usage_events (session_id, created_at);

-- ── Backfill (nur wo eindeutig bestimmbar) ─────────────────────────────
-- 1) Aufrufe aus Lovable-Editor/-Preview, localhost oder Vercel-Previews
update public.page_views
   set is_internal = true, internal_reason = 'preview-referrer'
 where not is_internal
   and referrer ~* '(lovable\.dev|lovableproject\.com|preview--[^/]*\.lovable\.app|localhost|127\.0\.0\.1|\.vercel\.app)';

-- 2) Aufrufe, die von einer Admin-Seite kamen
update public.page_views
   set is_internal = true, internal_reason = 'admin-referrer'
 where not is_internal
   and referrer ~* '^https?://[^/]+/admin';

-- 3) Kennungen, die je /admin aufgerufen haben (bis 25.09.2026 dauerhafte
--    Browser-Kennung, danach Tageskennung) = Admin-/Test-Browser
update public.page_views p
   set is_internal = true, internal_reason = 'admin-session'
 where not p.is_internal
   and p.session_id is not null
   and p.session_id in (select distinct session_id from public.page_views
                         where session_id is not null and path like '/admin%');

update public.usage_events e
   set is_internal = true
 where not e.is_internal
   and e.session_id is not null
   and e.session_id in (select distinct session_id from public.page_views where is_internal and session_id is not null);

-- ── Hilfsfunktionen ────────────────────────────────────────────────────
create or replace function public.analytics_ref_host(ref text)
returns text language sql immutable as $$
  select nullif(regexp_replace(lower(split_part(split_part(regexp_replace(coalesce(ref, ''), '^[a-z][a-z0-9+.-]*://', '', 'i'), '/', 1), ':', 1)), '^www\.', ''), '')
$$;

create or replace function public.analytics_source(ref text)
returns text language sql immutable as $$
  select case
    when h is null then 'direct'
    when h ~ '(^|\.)(ravesafe\.app|ravesave\.[a-z]+)$' then 'direct'
    when h ~ '(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|ecosia\.org|search\.yahoo\.com|yahoo\.com|yandex\.[a-z.]+|baidu\.com|qwant\.com|startpage\.com|search\.brave\.com|brave\.com)$'
      or h like 'com.google.android.googlequicksearchbox%' then 'search'
    when h ~ '(^|\.)(facebook\.com|fb\.com|instagram\.com|t\.co|twitter\.com|x\.com|reddit\.com|tiktok\.com|youtube\.com|youtu\.be|linkedin\.com|lnkd\.in|pinterest\.[a-z.]+|telegram\.org|t\.me|whatsapp\.com|wa\.me|discord\.com|discord\.gg|snapchat\.com|threads\.net|bsky\.app|mastodon\.[a-z.]+)$'
      or h ~ '^com\.(reddit|instagram|facebook|twitter|zhiliaoapp|whatsapp|discord|snapchat)' or h ~ '^org\.telegram' then 'social'
    else 'referral'
  end
  from (select public.analytics_ref_host(ref) as h) x
$$;

-- ── Auswertung ─────────────────────────────────────────────────────────
-- Definitionen (auch im Admin-UI erklärt):
--  * Besucher: eindeutige Kennung pro Kalendertag (Europe/Berlin), summiert
--    über die Tage des Zeitraums. Seit 25.09.2026 ist die Kennung ein täglich
--    wechselnder Hash; ältere Daten werden identisch (pro Tag) gezählt.
--  * Besuch: Folge von Seitenaufrufen derselben Kennung ohne Pause > 30 Min.
--  * Absprungrate: Anteil der Besuche mit genau einem Seitenaufruf.
--  * Quelle: Referrer des ersten Aufrufs eines Besuchs.
create or replace function public.admin_analytics(p_from timestamptz, p_to timestamptz, p_include_internal boolean default false)
returns jsonb
language sql stable security definer
set search_path = public
as $$
with v as (
  select pv.id, pv.path, pv.country, pv.referrer, pv.device, pv.created_at,
         (pv.created_at at time zone 'Europe/Berlin')::date as d,
         coalesce(pv.session_id, 'anon:' || pv.id::text) as sid,
         pv.session_id is null as anon
    from public.page_views pv
   where pv.created_at >= p_from and pv.created_at < p_to
     and (p_include_internal or (not pv.is_internal and not pv.is_bot))
),
s as (
  select v.*,
         case when lag(created_at) over w is null
                or created_at - lag(created_at) over w > interval '30 minutes' then 1 else 0 end as nv
    from v window w as (partition by sid order by created_at, id)
),
s2 as (
  select s.*, sum(nv) over (partition by sid order by created_at, id rows unbounded preceding) as visit_no from s
),
visits as (
  select sid, visit_no,
         min(created_at) as started, max(created_at) as ended, count(*) as views,
         (array_agg(referrer order by created_at, id))[1] as ref,
         (array_agg(country order by created_at, id))[1] as country,
         (array_agg(device order by created_at, id))[1] as device,
         min(d) as d
    from s2 group by sid, visit_no
),
vis as (select distinct d, sid from v),
days as (
  select gs::date as d
    from generate_series((p_from at time zone 'Europe/Berlin')::date,
                         ((p_to - interval '1 microsecond') at time zone 'Europe/Berlin')::date,
                         interval '1 day') gs
),
ev as (
  select e.event_type, e.detail, e.session_id, e.created_at
    from public.usage_events e
   where e.created_at >= p_from and e.created_at < p_to
     and (p_include_internal or (not e.is_internal and not e.is_bot))
),
legacy as (
  -- Wiederkehrende Besucher sind nur mit der alten, dauerhaften Kennung messbar
  select count(*) filter (where nd > 1) as ret, count(*) as total
    from (select sid, count(distinct d) nd from v
           where not anon and created_at < timestamptz '2026-09-25 19:00:00+00' group by sid) q
)
select jsonb_build_object(
  'from', p_from, 'to', p_to,
  'totals', (select jsonb_build_object(
      'views', (select count(*) from v),
      'visitors', (select count(*) from vis),
      'visits', (select count(*) from visits),
      'bounces', (select count(*) from visits where views = 1),
      'avg_visit_seconds', (select coalesce(round(avg(extract(epoch from ended - started)) filter (where views > 1))::int, 0) from visits),
      'returning_legacy', (select ret from legacy),
      'legacy_visitors', (select total from legacy),
      'views_without_id', (select count(*) from v where anon)
  )),
  'excluded', (select jsonb_build_object(
      'internal', count(*) filter (where is_internal),
      'bot', count(*) filter (where is_bot and not is_internal))
      from public.page_views where created_at >= p_from and created_at < p_to),
  'daily', (select coalesce(jsonb_agg(jsonb_build_object(
        'day', days.d,
        'views', (select count(*) from v where v.d = days.d),
        'visitors', (select count(*) from vis where vis.d = days.d),
        'visits', (select count(*) from visits where visits.d = days.d)) order by days.d), '[]'::jsonb) from days),
  'sources', (select coalesce(jsonb_object_agg(src, n), '{}'::jsonb) from
      (select public.analytics_source(ref) src, count(*) n from visits group by 1) q),
  'referrers', (select coalesce(jsonb_agg(jsonb_build_object('host', h, 'source', src, 'visits', n) order by n desc, h), '[]'::jsonb) from
      (select public.analytics_ref_host(ref) h, public.analytics_source(ref) src, count(*) n
         from visits where public.analytics_source(ref) <> 'direct' group by 1, 2 order by 3 desc limit 25) q),
  'pages', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', n, 'visitors', u) order by n desc, path), '[]'::jsonb) from
      (select path, count(*) n, count(distinct (d, sid)) u from v group by path order by 2 desc limit 30) q),
  'substance_pages', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', n, 'visitors', u) order by n desc, path), '[]'::jsonb) from
      (select path, count(*) n, count(distinct (d, sid)) u from v where path like '/substances/%' group by path order by 2 desc limit 20) q),
  'mix_pages', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', n, 'visitors', u) order by n desc, path), '[]'::jsonb) from
      (select path, count(*) n, count(distinct (d, sid)) u from v where path like '/mix/%' group by path order by 2 desc limit 20) q),
  'entry_pages', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'visits', n) order by n desc, path), '[]'::jsonb) from
      (select entry as path, count(*) n from
         (select (array_agg(path order by created_at, id))[1] as entry from s2 group by sid, visit_no) e
        group by entry order by 2 desc limit 20) q),
  'countries', (select coalesce(jsonb_agg(jsonb_build_object('country', c, 'visitors', n) order by n desc, c), '[]'::jsonb) from
      (select coalesce(nullif(country, ''), '??') c, count(distinct (d, sid)) n from v group by 1 order by 2 desc limit 25) q),
  'devices', (select coalesce(jsonb_object_agg(dev, n), '{}'::jsonb) from
      (select coalesce(device, 'unbekannt') dev, count(*) n from visits group by 1) q),
  'features', (select jsonb_build_object(
      'marleen_chat', (select count(*) from ev where event_type = 'marleen_chat'),
      'marleen_chat_visitors', (select count(distinct session_id) from ev where event_type = 'marleen_chat'),
      'mix_check', (select count(*) from ev where event_type = 'mix_check'),
      'akut_coach', (select count(*) from ev where event_type = 'akut_coach'),
      'voice_start', (select count(*) from ev where event_type = 'voice_start'),
      'akut_page_views', (select count(*) from v where path = '/akut'),
      'chat_page_views', (select count(*) from v where path = '/chat'),
      'mix_page_views', (select count(*) from v where path = '/mix' or path like '/mix/%'),
      'pwa_installed', (select count(*) from ev where event_type = 'pwa_installed'),
      'pwa_standalone_open', (select count(*) from ev where event_type = 'pwa_standalone_open'),
      'by_type', (select coalesce(jsonb_object_agg(event_type, n), '{}'::jsonb) from
          (select event_type, count(*) n from ev group by 1) q)))
);
$$;

revoke all on function public.admin_analytics(timestamptz, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.admin_analytics(timestamptz, timestamptz, boolean) to service_role;
revoke all on function public.analytics_ref_host(text) from public, anon, authenticated;
revoke all on function public.analytics_source(text) from public, anon, authenticated;
grant execute on function public.analytics_ref_host(text) to service_role;
grant execute on function public.analytics_source(text) to service_role;
