// Gemeinsame Helfer für Titel, Beschreibung, Canonical und Social-Preview.
export const SITE_URL = "https://ravesafe.app";
export const OG_IMAGE = `${SITE_URL}/og-image.png`;

type PageMetaInput = {
  title: string;
  description: string;
  /** Pfad ab Root, z. B. "/substances/lsd". */
  path: string;
  image?: string;
  type?: "website" | "article";
  noindex?: boolean;
};

export function pageMeta({
  title,
  description,
  path,
  image = OG_IMAGE,
  type = "website",
  noindex = false,
}: PageMetaInput) {
  const url = `${SITE_URL}${path}`;
  const meta: Array<Record<string, string>> = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { property: "og:type", content: type },
    { property: "og:image", content: image },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
  ];
  if (noindex) meta.push({ name: "robots", content: "noindex, follow" });
  return {
    meta,
    links: noindex ? [] : [{ rel: "canonical", href: url }],
  };
}

/** Kürzt Text auf eine Meta-Description-taugliche Länge. */
export function clip(text: string, max = 158): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return `${cut.slice(0, sp > 80 ? sp : cut.length).replace(/[,;:.\s–-]+$/, "")}…`;
}
