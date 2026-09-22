import { createServerFn } from "@tanstack/react-start";

/** Öffentlich lesbare, redaktionell gepflegte Kombi-Bewertungen. */
export const getPublicInteractionOverrides = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("interaction_overrides")
    .select("slug_a,slug_b,level,reason,mechanism,expert")
    .limit(2000);

  if (error) throw new Error("Kombi-Bewertungen konnten nicht geladen werden.");
  return data ?? [];
});
