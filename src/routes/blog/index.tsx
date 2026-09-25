import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Newspaper } from "lucide-react";
import { formatDate, listPublishedPosts, type Post } from "@/lib/posts";
import { pageMeta } from "@/lib/seo";

/** Redaktionelle Artikel, die als eigene Routen im Code liegen. */
export const STATIC_ARTICLES = [
  {
    to: "/blog/3-monats-regel",
    title: "MDMA 3-Monats-Regel: Was dahintersteckt",
    excerpt:
      "Warum nach MDMA 3 Monate Pause empfohlen werden: Serotonin-Erschöpfung, Neurotoxizität und Erholung des Nervensystems — verständlich erklärt, mit Fachebene.",
  },
] as const;

export const Route = createFileRoute("/blog/")({
  loader: async () => {
    try {
      const posts = await listPublishedPosts();
      return { posts };
    } catch {
      return { posts: [] as Post[] };
    }
  },
  head: () =>
    pageMeta({
      title: "Blog: Artikel & Erfahrungsberichte | RaveSafe",
      description:
        "Artikel und Erfahrungsberichte rund um Safer Use, Mischkonsum, Aftercare und Harm Reduction im Nachtleben.",
      path: "/blog",
    }),
  component: BlogIndexPage,
});

function BlogIndexPage() {
  const { posts } = Route.useLoaderData();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-10">
      <header className="space-y-3">
        <span className="tag-label inline-flex items-center gap-1.5">
          <Newspaper className="h-3.5 w-3.5" /> Blog
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          Artikel & Erfahrungsberichte
        </h1>
        <p className="text-muted-foreground">
          Hintergrundwissen und persönliche Berichte rund um Safer Use und Harm Reduction.
        </p>
      </header>

      <section aria-labelledby="artikel" className="space-y-3">
        <h2 id="artikel" className="section-label">
          Artikel
        </h2>
        <ul className="grid gap-px bg-border">
          {STATIC_ARTICLES.map((a) => (
            <li key={a.to} className="bg-background">
              <Link to={a.to} className="group block p-4 hover:bg-muted/20">
                <h3 className="text-lg font-bold group-hover:text-primary">{a.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{a.excerpt}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="berichte" className="space-y-3">
        <h2 id="berichte" className="section-label">
          Erfahrungsberichte
        </h2>
        {posts.length === 0 ? (
          <p className="text-sm text-muted-foreground">Noch keine veröffentlichten Berichte.</p>
        ) : (
          <ul className="grid gap-px bg-border">
            {posts.map((p) => (
              <li key={p.id} className="bg-background">
                <Link
                  to="/erfahrungen/$slug"
                  params={{ slug: p.slug }}
                  className="group block p-4 hover:bg-muted/20"
                >
                  <p className="text-xs text-muted-foreground">
                    {formatDate(p.published_at ?? p.created_at)}
                    {p.category ? ` · ${p.category}` : ""}
                  </p>
                  <h3 className="mt-1 text-lg font-bold group-hover:text-primary">{p.title}</h3>
                  {p.excerpt && <p className="mt-1 text-sm text-muted-foreground">{p.excerpt}</p>}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link
          to="/erfahrungen/einsenden"
          className="inline-flex items-center gap-1.5 text-sm text-secondary hover:underline"
        >
          Eigene Erfahrung einsenden <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    </div>
  );
}
