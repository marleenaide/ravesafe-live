import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const files = [
  "src/lib/admin.functions.ts",
  "src/lib/adminAi.functions.ts",
  "src/lib/adminAiKey.functions.ts",
  "src/lib/adminAnalytics.functions.ts",
  "src/lib/adminContent.functions.ts",
  "src/lib/adminCopilot.functions.ts",
  "src/lib/adminDesign.functions.ts",
  "src/lib/adminDevice.functions.ts",
  "src/lib/adminGroq.functions.ts",
  "src/lib/adminKeys.functions.ts",
  "src/lib/adminMagic.functions.ts",
  "src/lib/adminPasskey.functions.ts",
  "src/lib/adminRecovery.functions.ts",
  "src/lib/adminRelease.functions.ts",
  "src/lib/adminSecrets.functions.ts",
  "src/lib/adminSystemStatus.functions.ts",
  "src/lib/aiTraining.functions.ts",
  "src/lib/marleenQuality.functions.ts",
  "src/lib/marleenStudio.functions.ts",
];

const publicEndpoints = new Set([
  "adminLogin",
  "adminConfirmAccess",
  "adminLogout",
  "adminWhoami",
  "submitReaderPost",
  "adminDeviceLogin",
  "adminMagicExchange",
  "adminPasskeyStatus",
  "adminPasskeyAuthOptions",
  "adminPasskeyAuthVerify",
  "adminPasskeyStepUpOptions",
  "adminPasskeyStepUpVerify",
  "adminLoginWithRecoveryCode",
]);

const expectedCapability: Record<string, string> = {
  adminUpsertPost: "content_write",
  adminTogglePublish: "content_write",
  adminDeletePost: "content_write",
  adminUpdateSubmission: "content_write",
  adminDeleteSubmission: "content_write",
  adminSubmissionToDraft: "content_write",
  adminUpsertText: "content_write",
  adminDeleteText: "content_write",
  adminUpsertSubstanceOverride: "content_write",
  adminDeleteSubstanceOverride: "content_write",
  adminUpsertSiteContent: "content_write",
  adminDeleteSiteContent: "content_write",
  adminUpsertInteractionOverride: "content_write",
  adminDeleteInteractionOverride: "content_write",

  adminUpdateAiSettings: "ops_apply",
  adminResetAiSettings: "ops_apply",
  adminTestAiSettings: "ops_apply",
  adminTestAiKey: "ops_apply",
  adminUpsertFeatureFlag: "ops_apply",
  adminToggleFeatureFlag: "ops_apply",
  adminDeleteFeatureFlag: "ops_apply",
  copilotSaveTheme: "ops_apply",
  copilotRevert: "ops_apply",
  copilotPlan: "ops_apply",
  copilotAnalyze: "ops_apply",
  copilotApply: "ops_apply",
  copilotSelfCheck: "ops_apply",
  designStudioPropose: "ops_apply",
  designStudioPush: "ops_apply",
  designStudioOpenPr: "ops_apply",
  designStudioDiscard: "ops_apply",
  adminSecretTest: "ops_apply",
  adminGroqTest: "ops_apply",
  trainingRun: "ops_apply",
  trainingClear: "ops_apply",
  trainingSearch: "ops_apply",
  runMarleenQuality: "ops_apply",
  studioAppendMessage: "ops_apply",
  studioNewConversation: "ops_apply",
  studioCreatePromptVersion: "ops_apply",

  adminAccessKeyStatus: "access_manage",
  adminGetActiveSessions: "access_manage",
  adminListAuthUsers: "access_manage",
  adminGetKeyOverview: "access_manage",
  adminListDeviceTokens: "access_manage",
  adminListRecoveryCodes: "access_manage",
  adminSecretStatus: "access_manage",
  adminGroqStatus: "access_manage",
  adminGetAiKeyStatus: "access_manage",
  adminExportSnapshot: "access_manage",
  adminPrepareSnapshot: "access_manage",

  designStudioMergePr: "release_manage",
};

const highRisk = new Set([
  "adminSetAccessKey",
  "adminResetAccessKey",
  "adminCreateDeviceToken",
  "adminRotateReleaseLink",
  "adminRevokeDeviceToken",
  "adminDeleteDeviceToken",
  "adminCreateRecoveryCodes",
  "adminDeleteRecoveryCode",
  "adminPasskeyRegisterOptions",
  "adminPasskeyRegisterVerify",
  "adminPasskeyDelete",
  "adminSecretSave",
  "adminSecretDelete",
  "adminGroqSave",
  "adminGroqDelete",
  "adminDeleteAuthUser",
  "adminSetUserBan",
  "adminSetAdminRole",
  "adminPurgeAnalytics",
  "adminSendPasswordReset",
  "adminImportSnapshot",
  "designStudioMergePr",
]);

function exportedServerFunctions(source: string) {
  return [...source.matchAll(/export const (\w+)\s*=\s*createServerFn/g)].map((match) => ({
    name: match[1],
    index: match.index ?? 0,
  }));
}

for (const file of files) {
  const source = readFileSync(file, "utf8");
  const functions = exportedServerFunctions(source);

  for (let index = 0; index < functions.length; index += 1) {
    const current = functions[index];
    const end = functions[index + 1]?.index ?? source.length;
    const body = source.slice(current.index, end);

    if (publicEndpoints.has(current.name)) continue;

    test(`${file}: ${current.name} has a server-side authorization guard`, () => {
      expect(body).toMatch(
        /requireAdmin(?:Capability|StepUp|Session|Role)\s*\(|\.requireAdmin(?:Capability|StepUp|Session|Role)\s*\(/,
      );
    });

    const capability = expectedCapability[current.name];
    if (capability) {
      test(`${current.name} is mapped to ${capability}`, () => {
        expect(body).toContain(`"${capability}"`);
      });
    }

    if (highRisk.has(current.name)) {
      test(`${current.name} requires fresh step-up`, () => {
        expect(body).toMatch(/requireAdminStepUp/);
      });
    }
  }
}

test("all declared high-risk endpoints were found", () => {
  const allSource = files.map((file) => readFileSync(file, "utf8")).join("\n");
  for (const name of highRisk) {
    expect(allSource).toContain(`export const ${name}`);
  }
});
