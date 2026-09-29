export type AdminRole = "ceo" | "tech" | "editor" | "viewer";

export const ADMIN_ROLE_LABEL: Record<AdminRole, string> = {
  ceo: "CEO",
  tech: "Technik",
  editor: "Redaktion",
  viewer: "Nur lesen",
};

export type AdminCapability =
  "read" | "content_write" | "ops_apply" | "access_manage" | "release_manage";

const ROLE_CAPABILITIES: Record<AdminRole, readonly AdminCapability[]> = {
  ceo: ["read", "content_write", "ops_apply", "access_manage", "release_manage"],
  tech: ["read", "ops_apply", "release_manage"],
  editor: ["read", "content_write"],
  viewer: ["read"],
};

export function adminRoleCan(role: AdminRole, capability: AdminCapability): boolean {
  return ROLE_CAPABILITIES[normalizeAdminRole(role)].includes(capability);
}

export function normalizeAdminRole(value: unknown): AdminRole {
  return value === "tech" || value === "editor" || value === "viewer" || value === "ceo"
    ? value
    : "viewer";
}
