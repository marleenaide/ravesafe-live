-- Design Studio: Ziel-Repository auf marleenaide/ravesafe-live umstellen
UPDATE public.admin_repository_settings
SET owner = 'marleenaide', repository = 'ravesafe-live', default_branch = 'main'
WHERE id = 'default';
