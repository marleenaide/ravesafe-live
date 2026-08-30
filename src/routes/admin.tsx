import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/admin")({
  component: () => <Outlet />,
  head: () => ({
    meta: [
      { title: "Admin — RaveSafe" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});
