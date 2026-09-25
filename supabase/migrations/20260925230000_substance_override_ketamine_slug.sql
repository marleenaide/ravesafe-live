-- Override was stored under the German alias "ketamin", but the substance id
-- is "ketamine" -> the patch never applied. Merge it into the canonical slug
-- (existing "ketamine" fields win) and drop the alias row.
insert into public.substance_overrides (slug, patch, updated_at)
select 'ketamine', o.patch, o.updated_at
from public.substance_overrides o
where o.slug = 'ketamin'
on conflict (slug) do update
  set patch = excluded.patch || public.substance_overrides.patch,
      updated_at = greatest(public.substance_overrides.updated_at, excluded.updated_at);

delete from public.substance_overrides where slug = 'ketamin';
