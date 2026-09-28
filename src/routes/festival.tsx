import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowLeft,
  GitMerge,
  HeartPulse,
  MessageCircle,
  PhoneCall,
  ShieldAlert,
} from "lucide-react";

export const Route = createFileRoute("/festival")({
  component: FestivalPage,
  head: () => ({
    meta: [
      { title: "Festival-Modus — RaveSafe" },
      {
        name: "description",
        content: "Schneller Zugang zu Notfallhilfe, Akutbegleitung, Mix-Check und deiner Session.",
      },
    ],
  }),
});

const actions = [
  {
    to: "/akut",
    title: "Mir geht es nicht gut",
    detail: "Ruhig werden und einschätzen",
    icon: HeartPulse,
  },
  {
    to: "/notfall",
    title: "Jemandem geht es nicht gut",
    detail: "Erste Hilfe und Notfallweg",
    icon: ShieldAlert,
  },
  { to: "/mix", title: "Mix prüfen", detail: "Kombinationen einschätzen", icon: GitMerge },
  {
    to: "/session/active",
    title: "Meine Session",
    detail: "Verlauf und Check-ins",
    icon: Activity,
  },
  { to: "/chat", title: "Marleen", detail: "Fragen stellen", icon: MessageCircle },
] as const;

function FestivalPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl space-y-5 bg-[#090911] px-4 py-6 text-white sm:my-6 sm:min-h-0 sm:rounded-3xl sm:border sm:border-violet-400/20 sm:p-8">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center gap-2 text-sm text-violet-200 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Zur normalen Ansicht
      </Link>

      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">RaveSafe</p>
        <h1 className="text-3xl font-bold tracking-tight">Festival-Modus</h1>
        <p className="text-sm text-slate-300">
          Die wichtigsten Wege mit einem Tippen. Bei einem Notfall direkt 112 anrufen.
        </p>
      </header>

      <a
        href="tel:112"
        className="flex min-h-24 items-center gap-4 rounded-2xl border-2 border-rose-300 bg-rose-950/70 px-5 py-4 font-bold text-white shadow-lg shadow-rose-950/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        aria-label="Notruf 112 anrufen"
      >
        <PhoneCall className="h-8 w-8 shrink-0" aria-hidden="true" />
        <span className="text-2xl">112 anrufen</span>
      </a>

      <nav aria-label="Schnelle Hilfe und Werkzeuge" className="grid gap-3">
        {actions.map(({ to, title, detail, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex min-h-20 items-center gap-4 rounded-2xl border border-violet-300/25 bg-[#171526] px-5 py-4 transition-colors hover:border-violet-300/70 hover:bg-[#211d36] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300"
          >
            <Icon className="h-7 w-7 shrink-0 text-violet-300" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-lg font-semibold">{title}</span>
              <span className="block text-sm text-slate-300">{detail}</span>
            </span>
          </Link>
        ))}
      </nav>
      <p className="text-xs text-slate-400">
        Marleen benötigt eine Verbindung. Die Notruf-Taste öffnet die Telefonfunktion deines
        Geräts.
      </p>
    </main>
  );
}
