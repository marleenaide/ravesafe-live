import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useSiteText(key: string, fallback: string): string {
  const [value, setValue] = useState(fallback);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    void supabase
      .from("site_content")
      .select("content")
      .eq("key", key)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const next = data?.content;
        if (typeof next === "string") setValue(next);
      });
    return () => {
      cancelled = true;
    };
  }, [key]);
  return value;
}

/** Nur gesetzt, wenn im Studio wirklich etwas veröffentlicht wurde. */
export function useSiteOverride(key: string): string | null {
  const [value, setValue] = useState<string | null>(null);
  useEffect(() => {
    if (!key) {
      setValue(null);
      return;
    }
    let cancelled = false;
    void supabase
      .from("site_content")
      .select("content")
      .eq("key", key)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const next = data?.content?.trim();
        setValue(typeof next === "string" && next.length > 0 ? next : null);
      });
    return () => {
      cancelled = true;
    };
  }, [key]);
  return value;
}
