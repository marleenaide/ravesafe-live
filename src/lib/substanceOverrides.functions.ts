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
/** Admin-Patch + Änderungsdatum einer einzelnen Substanz (für die SEO-Einzelseiten). */
export const getSubstanceOverride = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => {
    const id = (d as { id?: unknown })?.id;
    if (typeof id !== "string" || !/^[a-z0-9-]{1,80}$/.test(id)) throw new Error("invalid id");
    return { id };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("substance_overrides")
      .select("patch,updated_at")
      .eq("slug", data.id)
      .maybeSingle();
    return row
      ? { patchJson: JSON.stringify(row.patch ?? {}), updatedAt: row.updated_at as string }
      : null;
  });
