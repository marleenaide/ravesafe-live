import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const policy: Record<
  string,
  Record<
    string,
    | "read"
    | "content_write"
    | "ops_apply"
    | "access_manage"
    | "release_manage"
    | "step:access_manage"
    | "step:release_manage"
  >
> = {
  "src/lib/adminContent.functions.ts": {
    adminGetStats: "read",
    adminListTexts: "read",
    adminUpsertText: "content_write",
    adminDeleteText: "content_write",
    adminListSubstanceOverrides: "read",
    adminUpsertSubstanceOverride: "content_write",
    adminDeleteSubstanceOverride: "content_write",
    adminListFeatureFlags: "read",
    adminUpsertFeatureFlag: "ops_apply",
    adminToggleFeatureFlag: "ops_apply",
    adminDeleteFeatureFlag: "ops_apply",
    adminListSiteContent: "read",
    adminUpsertSiteContent: "content_write",
    adminDeleteSiteContent: "content_write",
    adminExportSnapshot: "access_manage",
    adminPrepareSnapshot: "access_manage",
    adminImportSnapshot: "step:access_manage",
    adminListAuthUsers: "access_manage",
    adminDeleteAuthUser: "step:access_manage",
    adminSendPasswordReset: "access_manage",
    adminSetUserBan: "step:access_manage",
    adminSetAdminRole: "step:access_manage",
    adminPurgeAnalytics: "step:access_manage",
    adminGetActiveSessions: "access_manage",
    adminListInteractionOverrides: "read",
    adminUpsertInteractionOverride: "content_write",
    adminDeleteInteractionOverride: "content_write",
  },
  "src/lib/adminDesign.functions.ts": {
    designStudioStatus: "read",
    designStudioList: "read",
    designStudioRead: "read",
    designStudioPropose: "ops_apply",
    designStudioPush: "release_manage",
    designStudioOpenPr: "release_manage",
    designStudioMergePr: "step:release_manage",
    designStudioDiscard: "release_manage",
  },
  "src/lib/adminAi.functions.ts": {
    adminGetAiSettings: "read",
    adminUpdateAiSettings: "ops_apply",
    adminTestAiSettings: "ops_apply",
    adminResetAiSettings: "ops_apply",
  },
  "src/lib/adminCopilot.functions.ts": {
    copilotGetTheme: "read",
    copilotSaveTheme: "ops_apply",
    copilotHistory: "read",
    copilotRevert: "ops_apply",
    copilotPlan: "ops_apply",
    copilotAnalyze: "ops_apply",
    copilotApply: "ops_apply",
    copilotSystemOverview: "read",
    copilotSelfCheck: "read",
  },
  "src/lib/marleenStudio.functions.ts": {
    studioLoadWorkspace: "read",
    studioAppendMessage: "ops_apply",
    studioNewConversation: "ops_apply",
    studioListPrompts: "read",
    studioCreatePromptVersion: "ops_apply",
  },
  "src/lib/marleenQuality.functions.ts": { runMarleenQuality: "ops_apply" },
  "src/lib/aiTraining.functions.ts": {
    trainingStatus: "read",
    trainingRun: "ops_apply",
    trainingClear: "ops_apply",
    trainingSearch: "read",
  },
};

function exportedBlock(source: string, name: string) {
  const start = source.indexOf(`export const ${name} =`);
  if (start < 0) throw new Error(`Missing endpoint ${name}`);
  const next = source.indexOf("\nexport const ", start + 1);
  return source.slice(start, next < 0 ? source.length : next);
}

for (const [file, endpoints] of Object.entries(policy)) {
  const source = readFileSync(file, "utf8");
  for (const [endpoint, capability] of Object.entries(endpoints)) {
    test(`${endpoint} is guarded server-side by ${capability}`, () => {
      const block = exportedBlock(source, endpoint);
      const step = capability.startsWith("step:");
      const cap = capability.replace("step:", "");
      const helper = step ? "requireAdminStepUp" : "requireAdminCapability";
      expect(block).toContain(`${helper}("${cap}")`);
      const guardAt = block.indexOf(`${helper}("${cap}")`);
      const mutationAt = Math.min(
        ...[".insert(", ".update(", ".upsert(", ".delete(", ".rpc(", "fetch("]
          .map((needle) => block.indexOf(needle))
          .filter((position) => position >= 0),
      );
      if (Number.isFinite(mutationAt)) expect(guardAt).toBeLessThan(mutationAt);
    });
  }
}
