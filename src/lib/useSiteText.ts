import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Liest einen site_content-Schlüssel. Leer oder Fehler → Fallback. */
export function useSiteText(key: string, fallback: string): string {
  const [value, setValue] = useState(fallback);

  useEffect(() => {
    let cancelled = false;
    void supabase
      .from("site_content")
      .select("content")
      .eq("key", key)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const next = data?.content?.trim();
        if (next) setValue(next);
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return value;
}
