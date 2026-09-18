import { createServerFn } from "@tanstack/react-start";

export const getPublicSubstanceOverrides = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("substance_overrides")
    .select("slug,patch")
    .limit(500);

  if (error) throw new Error("Substanz-Ergänzungen konnten nicht geladen werden.");
  return data ?? [];
});