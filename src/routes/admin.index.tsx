import { createFileRoute } from "@tanstack/react-router";

/** Temporär: volle Admin-Datei wird wiederhergestellt. Nicht nach main mergen. */
export const Route = createFileRoute("/admin/")({
  component: function AdminOfflineNotice() {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted-foreground">
        Admin-Navigation wird wiederhergestellt. Diese Branch-Version nicht live schalten.
      </div>
    );
  },
});
