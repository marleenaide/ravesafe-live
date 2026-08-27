import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  listErrorEvents,
  resolveErrorFingerprint,
  clearResolvedErrors,
  requireAdminForErrors,
} from "./adminErrors.server";

export const adminListErrors = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) =>
    z
      .object({ includeResolved: z.boolean().optional() })
      .default({})
      .parse(data ?? {}),
  )
  .handler(async ({ data }) => {
    if (!(await requireAdminForErrors())) {
      return { authRequired: true as const, groups: [], total: 0, releases: [] };
    }
    return listErrorEvents(data.includeResolved === true);
  });

export const adminResolveError = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ fingerprint: z.string().min(1).max(300) }).parse(data),
  )
  .handler(async ({ data }) => {
    if (!(await requireAdminForErrors())) return { authRequired: true as const, ok: false };
    return resolveErrorFingerprint(data.fingerprint);
  });

export const adminClearResolvedErrors = createServerFn({ method: "POST" }).handler(async () => {
  if (!(await requireAdminForErrors())) return { authRequired: true as const, ok: false };
  return clearResolvedErrors();
});
