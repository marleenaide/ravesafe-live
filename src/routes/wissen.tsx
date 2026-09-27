import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/wissen")({
  loader: () => {
    throw redirect({ to: "/substances" });
  },
});
