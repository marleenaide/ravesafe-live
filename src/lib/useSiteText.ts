import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLocale } from "@/lib/locale";

/** English overrides use a separate .en key; never display a German override in English. */
export function useSiteText(key: string, fallback: string, englishFallback?: string): string {
  const locale = useLocale();
  const resolvedKey = locale === "en" ? `${key}.en` : key;
  const defaultValue = locale === "en" ? (englishFallback ?? fallback) : fallback;
  const [result, setResult] = useState<{ key: string; value: string } | null>(null);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    void supabase
      .from("site_content")
      .select("content")
      .eq("key", resolvedKey)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const next = data?.content;
        setResult({
          key: resolvedKey,
          value: typeof next === "string" && next.trim() ? next : defaultValue,
        });
      });
    return () => {
      cancelled = true;
    };
  }, [key, resolvedKey, defaultValue]);
  return result?.key === resolvedKey ? result.value : defaultValue;
}

/** Only set for content actually published in the studio for this language. */
export function useSiteOverride(key: string): string | null {
  const locale = useLocale();
  const resolvedKey = locale === "en" ? `${key}.en` : key;
  const [result, setResult] = useState<{ key: string; value: string | null } | null>(null);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    void supabase
      .from("site_content")
      .select("content")
      .eq("key", resolvedKey)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const next = data?.content?.trim();
        setResult({
          key: resolvedKey,
          value: typeof next === "string" && next.length > 0 ? next : null,
        });
      });
    return () => {
      cancelled = true;
    };
  }, [key, resolvedKey]);
  return key && result?.key === resolvedKey ? result.value : null;
}
