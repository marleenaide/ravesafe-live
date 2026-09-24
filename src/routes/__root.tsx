import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";

import appCss from "../styles.css?url";
import { Nav, Footer } from "../components/Nav";
import { EmergencyButton } from "../components/EmergencyButton";
import { AiAskButton } from "../components/AiAskButton";
import { WelcomeOnboarding } from "../components/WelcomeOnboarding";
import { SplashGreeting } from "../components/SplashGreeting";
import { BottomNav } from "../components/BottomNav";
import { trackPageView, trackEvent } from "@/lib/analytics";
import { initI18n, refreshI18n } from "@/lib/i18n";
import { initSubstanceOverrides, refreshSubstanceOverrides } from "@/lib/substancesRuntime";
import { initInteractionOverrides, refreshInteractionOverrides } from "@/lib/interactionsRuntime";
import { initFeatureFlags, refreshFeatureFlags } from "@/lib/featureFlags";
import { initTheme, refreshTheme } from "@/lib/theme";
import { PathFeatureGate } from "@/components/FeatureGate";

function NotFoundComponent() {
  const links = [
    { to: "/", label: "Startseite" },
    { to: "/notfall", label: "Notfall" },
    { to: "/substances", label: "Substanz-Wiki" },
    { to: "/mix", label: "Mix-Check" },
  ] as const;
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <span className="tag-label">Fehler 404</span>
        <h1 className="mt-3 text-5xl font-extrabold tracking-tight text-foreground">
          Seite nicht gefunden
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Diese Seite existiert nicht (mehr) oder wurde verschoben. Im Notfall gilt immer:{" "}
          <strong className="text-foreground">112 anrufen</strong>.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="inline-flex min-h-11 items-center justify-center border border-border px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
            >
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "RaveSafe — Safer Use, Substanz-Wiki & Mix-Check" },
      {
        name: "description",
        content:
          "RaveSafe bündelt Substanz-Wiki, Mix-Check, Notfallhilfe und Aftercare — faktenbasierte Harm Reduction für Nächte, die sicher enden.",
      },
      { name: "author", content: "RaveSafe" },
      { name: "google-site-verification", content: "w7lClBKNJTXusB-dmHpSZ8x_yTNsxaAUzMzMzIjRRso" },
      { name: "theme-color", content: "#0c0a1c" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "RaveSafe" },
      { name: "mobile-web-app-capable", content: "yes" },
      { property: "og:site_name", content: "RaveSafe" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:site", content: "@Lovable" },
      {
        property: "og:image",
        content: "https://ravesafe.app/icon-512.png",
      },
      {
        name: "twitter:image",
        content: "https://ravesafe.app/icon-512.png",
      },
      { property: "og:title", content: "RaveSafe — Safer Use, Substanz-Wiki & Mix-Check" },
      { name: "twitter:title", content: "RaveSafe — Safer Use, Substanz-Wiki & Mix-Check" },
      {
        property: "og:description",
        content:
          "RaveSafe bündelt Substanz-Wiki, Mix-Check, Notfallhilfe und Aftercare — faktenbasierte Harm Reduction für Nächte, die sicher enden.",
      },
      {
        name: "twitter:description",
        content:
          "RaveSafe bündelt Substanz-Wiki, Mix-Check, Notfallhilfe und Aftercare — faktenbasierte Harm Reduction für Nächte, die sicher enden.",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800;900&family=Manrope:wght@400;500;600;700&display=swap",
      },

      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
      { rel: "icon", type: "image/png", sizes: "512x512", href: "/icon-512.png" },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/favicon.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebSite",
              name: "RaveSafe",
              url: "https://ravesafe.app",
              inLanguage: "de",
              description:
                "Harm-Reduction-Begleiter: Konsum protokollieren, Mischkonsum prüfen, Substanzen verstehen — alles lokal im Browser.",
            },
            {
              "@type": "Organization",
              name: "RaveSafe",
              url: "https://ravesafe.app",
              logo: "https://ravesafe.app/icon-512.png",
            },
          ],
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAdminRoute = pathname.startsWith("/admin");

  // Harmlose ResizeObserver-Loop-Meldungen (Radix/UI) unterdrücken.
  useEffect(() => {
    const isRoLoop = (msg: unknown) =>
      typeof msg === "string" &&
      (msg.includes("ResizeObserver loop completed with undelivered notifications") ||
        msg.includes("ResizeObserver loop limit exceeded"));
    const onError = (e: ErrorEvent) => {
      if (isRoLoop(e.message)) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    };
    window.addEventListener("error", onError, true);
    return () => window.removeEventListener("error", onError, true);
  }, []);

  // Boot: hydrate i18n + flag caches and refresh from server.
  useEffect(() => {
    initI18n();
    initSubstanceOverrides();
    initInteractionOverrides();
    initFeatureFlags();
    initTheme();
    void refreshI18n();
    void refreshSubstanceOverrides();
    void refreshInteractionOverrides();
    void refreshFeatureFlags();
    void refreshTheme();
  }, []);

  // PWA install tracking
  useEffect(() => {
    if (typeof window === "undefined") return;
    // Schon installiert (Standalone-Modus)?
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    try {
      const KEY = "rs_pwa_standalone_reported";
      if (isStandalone && !localStorage.getItem(KEY)) {
        trackEvent("pwa_standalone_open");
        localStorage.setItem(KEY, "1");
      }
    } catch {
      /* ignore */
    }

    const onBeforeInstall = () => trackEvent("pwa_install_prompt_shown");
    const onInstalled = () => trackEvent("pwa_installed");
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // Page-view tracking.
  useEffect(() => {
    if (pathname) trackPageView(pathname);
  }, [pathname]);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-screen flex-col">
        <Nav />
        <main className="flex-1 pb-bottomnav">
          <PathFeatureGate pathname={pathname}>
            <Outlet />
          </PathFeatureGate>
        </main>
        <Footer />
        <EmergencyButton />
        <AiAskButton />
        <BottomNav />
        {!isAdminRoute && <WelcomeOnboarding />}
        {!isAdminRoute && <SplashGreeting />}
      </div>
    </QueryClientProvider>
  );
}
