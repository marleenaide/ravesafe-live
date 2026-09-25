import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { WifiOff } from "lucide-react";

/**
 * Offline-Unterstützung:
 * - registriert den Service Worker (/sw.js), der Notfall, Mix-Check, Akute Hilfe
 *   und das Wiki beim ersten Besuch auf dem Gerät speichert
 * - zeigt einen kurzen Hinweis, wenn das Netz weg ist
 */
export function OfflineSupport() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      const register = () => {
        navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
          /* z. B. privates Fenster — App funktioniert trotzdem online */
        });
      };
      // Erst nach dem Laden, damit die erste Seite nicht ausgebremst wird.
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register, { once: true });
    }
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-[60] flex items-center justify-center gap-2 bg-amber-500/95 px-3 py-1.5 text-xs font-medium text-black print:hidden"
    >
      <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
      <span>
        Offline —{" "}
        <Link to="/notfall" className="underline">
          Notfall
        </Link>
        , Mix-Check und Wiki funktionieren weiter. 112 geht immer.
      </span>
    </div>
  );
}
