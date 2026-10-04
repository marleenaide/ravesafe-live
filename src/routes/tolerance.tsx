import { createFileRoute, Link } from "@tanstack/react-router";
import { useLocale, useTranslation } from "@/lib/locale";
import { contentText } from "@/lib/substanceLocale";
import { useEffect, useState } from "react";
import { ArrowLeft, Hourglass } from "lucide-react";
import { allToleranceStatuses, STATUS_META } from "@/lib/tolerance";

export const Route = createFileRoute("/tolerance")({
  component: TolerancePage,
  head: () => ({
    meta: [
      { title: "Toleranz & Cooldowns — RaveSafe" },
      {
        name: "description",
        content: "Empfohlene Mindestabstände pro Substanz, automatisch aus deinem lokalen Log.",
      },
      { property: "og:title", content: "Toleranz & Cooldowns — RaveSafe" },
      { property: "og:description", content: "Cooldowns und Pausen — basierend auf deinem Log." },
      { property: "og:url", content: "https://ravesafe.app/tolerance" },
    ],
    links: [{ rel: "canonical", href: "https://ravesafe.app/tolerance" }],
  }),
});

function TolerancePage() {
  const tx = useTranslation();
  const locale = useLocale();
  const [items, setItems] = useState<ReturnType<typeof allToleranceStatuses>>([]);
  useEffect(() => setItems(allToleranceStatuses()), [locale]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {tx("zur Startseite", "back home")}
      </Link>
      <div>
        <div className="flex items-center gap-2">
          <Hourglass className="h-5 w-5 text-secondary" />
          <h1 className="text-2xl font-bold">
            {tx("Toleranz & Cooldowns", "Tolerance & cooldowns")}
          </h1>
        </div>
        <p className="mt-2 text-sm text-muted-foreground max-w-prose">
          {tx(
            "Pausen schützen Körper und Wirkung. Werte stammen aus deinem lokalen",
            "Breaks help protect your body and reduce tolerance. Values are based on your local",
          )}{" "}
          <Link to="/log" className="text-secondary underline">
            {tx("Konsum-Protokoll", "Substance-use log")}
          </Link>
          .
        </p>
      </div>

      <ul className="space-y-2">
        {items.map(({ id, name, status }) => {
          const meta = STATUS_META(status.status);
          return (
            <li key={id} className={`rounded-2xl glass p-4 ring-1 ${meta.ring}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Link to="/substances" hash={id} className="font-semibold hover:text-secondary">
                    {contentText(name)}
                  </Link>
                  <div className="text-xs text-muted-foreground mt-0.5">{status.message}</div>
                </div>
                <span
                  className={`text-xs rounded-full px-3 py-1 ${meta.bg} ${meta.color} ring-1 ${meta.ring} shrink-0`}
                >
                  {meta.label}
                </span>
              </div>
              {status.cooldown && (
                <p className="text-[11px] text-muted-foreground mt-2 italic">
                  {tx("Empfohlen", "Recommended")} ≥ {status.cooldown.minDays} {tx("Tage", "days")}{" "}
                  · {tx("ideal", "ideal")} {status.cooldown.idealDays} · {status.cooldown.reason}{" "}
                  {status.cooldown.idealDays >= 90 && (
                    <Link to="/blog/3-monats-regel" className="underline text-secondary not-italic">
                      {tx("Warum 3 Monate?", "Why three months?")}
                    </Link>
                  )}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
