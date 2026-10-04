import "@/lib/zodConfig";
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
import { useEffect, useState } from "react";
import { initLocale, useLocale, useTranslation } from "@/lib/locale";

import appCss from "../styles.css?url";
import logo64Webp from "@/assets/brand/logo-64.webp";
import logo128Webp from "@/assets/brand/logo-128.webp";
import { OG_IMAGE } from "@/lib/seo";
import { Nav, Footer } from "../components/Nav";
import { EmergencyButton } from "../components/EmergencyButton";
import { AiAskButtonLazy } from "../components/AiAskButtonLazy";
import { WelcomeOnboarding } from "../components/WelcomeOnboarding";
import { SplashGreeting } from "../components/SplashGreeting";
import { OfflineSupport } from "../components/OfflineSupport";
import { SpotlightLazy } from "../components/SpotlightLazy";
import { BottomNav } from "../components/BottomNav";
import { trackPageView, trackEvent } from "@/lib/analytics";
import { initI18n, refreshI18n } from "@/lib/i18n";
import { initSubstanceOverrides, refreshSubstanceOverrides } from "@/lib/substancesRuntime";
import { initInteractionOverrides, refreshInteractionOverrides } from "@/lib/interactionsRuntime";
import { initFeatureFlags, refreshFeatureFlags } from "@/lib/featureFlags";
import { initTheme, refreshTheme } from "@/lib/theme";
import { PathFeatureGate } from "@/components/FeatureGate";
import { StudioRouteNote } from "@/components/StudioRouteNote";

function NotFoundComponent() {
  const tx = useTranslation();
  const links = [
    { to: "/", label: tx("Startseite", "Home") },
    { to: "/notfall", label: tx("Notfall", "Emergency") },
    { to: "/substances", label: tx("Substanz-Wiki", "Substance wiki") },
    { to: "/mix", label: "Mix-Check" },
  ] as const;
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <span className="tag-label">{tx("Fehler 404", "Error 404")}</span>
        <h1 className="mt-3 text-5xl font-extrabold tracking-tight text-foreground">
          {tx("Seite nicht gefunden", "Page not found")}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {tx(
            "Diese Seite existiert nicht (mehr) oder wurde verschoben. Im Notfall gilt immer:",
            "This page no longer exists or has moved. In an emergency, always:",
          )}{" "}
          <strong className="text-foreground">{tx("112 anrufen", "Call 112")}</strong>.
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
  const tx = useTranslation();
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {tx("Diese Seite konnte nicht geladen werden", "This page didn't load")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {tx(
            "Etwas ist schiefgelaufen. Versuche es erneut oder gehe zur Startseite.",
            "Something went wrong on our end. You can try refreshing or head back home.",
          )}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {tx("Erneut versuchen", "Try again")}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {tx("Zur Startseite", "Go home")}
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
      { property: "og:locale", content: "de_DE" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content: "RaveSafe – Harm Reduction: Substanz-Wiki, Mix-Check, Notfallhilfe",
      },
      { name: "twitter:image", content: OG_IMAGE },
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
      { rel: "stylesheet", href: appCss },
      {
        rel: "preload",
        href: "/fonts/manrope-latin-v20.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: "/fonts/archivo-latin-v25.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: logo64Webp,
        as: "image",
        type: "image/webp",
        imageSrcSet: `${logo64Webp} 1x, ${logo128Webp} 2x`,
      },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/favicon.png" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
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
              inLanguage: ["de", "en"],
              description:
                "Harm-Reduction-Begleiter: Substanz-Wiki, Mix-Check, Notfallhilfe und KI-Coach. Protokoll und Profil bleiben im Browser gespeichert.",
            },
            {
              "@type": "Organization",
              name: "RaveSafe",
              url: "https://ravesafe.app",
              logo: "https://ravesafe.app/icon-512.png",
              image: OG_IMAGE,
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
  const locale = useLocale();
  return (
    <html lang={locale}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const [localeReady, setLocaleReady] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAdminRoute = pathname.startsWith("/admin");
  const isFestivalRoute = pathname === "/festival";
  const showSiteChrome = !isAdminRoute && !isFestivalRoute;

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

  useEffect(() => {
    initI18n();
    initLocale();
    setLocaleReady(true);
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

  useEffect(() => {
    if (typeof window === "undefined") return;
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

  useEffect(() => {
    if (pathname) trackPageView(pathname);
  }, [pathname]);

  return (
    <QueryClientProvider client={queryClient}>
      <div
        className={
          isFestivalRoute ? "flex min-h-screen flex-col bg-[#090911]" : "flex min-h-screen flex-col"
        }
      >
        {!isAdminRoute && <OfflineSupport />}
        {showSiteChrome && <Nav />}
        <main className={showSiteChrome ? "flex-1 pb-bottomnav" : "flex-1"}>
          {showSiteChrome && <StudioRouteNote />}
          <PathFeatureGate pathname={pathname}>
            <Outlet />
          </PathFeatureGate>
        </main>
        {showSiteChrome && <Footer />}
        {showSiteChrome && <EmergencyButton />}
        {showSiteChrome && <AiAskButtonLazy />}
        {showSiteChrome && <BottomNav />}
        {showSiteChrome && localeReady && <WelcomeOnboarding />}
        {showSiteChrome && localeReady && <SplashGreeting />}
        {showSiteChrome && <SpotlightLazy />}
      </div>
    </QueryClientProvider>
  );
}
