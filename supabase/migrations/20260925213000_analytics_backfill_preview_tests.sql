-- Testzugriffe auf Vercel-Previews vom 25.09.2026 markieren: Seiten, die es zu
-- diesem Zeitpunkt nur in der Preview gab (/datenschutz, /blog, /substances/*,
-- /mix/*), wurden ausschließlich von automatisierten Tests aufgerufen. Alle
-- Aufrufe derselben Tageskennung an diesem Tag gelten als intern.
update public.page_views p
   set is_internal = true, internal_reason = 'preview-test'
 where not p.is_internal
   and p.created_at >= timestamptz '2026-09-25 00:00:00+02'
   and p.created_at <  timestamptz '2026-09-26 00:00:00+02'
   and p.session_id in (
     select distinct session_id from public.page_views
      where session_id is not null
        and created_at >= timestamptz '2026-09-25 00:00:00+02'
        and created_at <  timestamptz '2026-09-25 22:00:00+02'
        and (path in ('/datenschutz', '/blog') or path like '/substances/%' or path like '/mix/%'));

update public.usage_events e
   set is_internal = true
 where not e.is_internal
   and e.created_at >= timestamptz '2026-09-25 00:00:00+02'
   and e.session_id in (select distinct session_id from public.page_views
                         where internal_reason = 'preview-test');
