import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";

const MessageSchema = z.object({
  conversationId: z.string().uuid(),
  role: z.enum(["user", "assistant", "system", "tool"]),
  content: z.string().trim().min(1).max(20_000),
  model: z.string().max(160).nullable().optional(),
  provider: z.string().max(80).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type StudioMessage = {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  model: string | null;
  provider: string | null;
  created_at: string;
};

async function adminDependencies() {
  const [{ requireAdminSession }, { supabaseAdmin }] = await Promise.all([
    import("@/lib/adminSession.server"),
    import("@/integrations/supabase/client.server"),
  ]);
  await requireAdminSession();
  return supabaseAdmin;
}

export const studioLoadWorkspace = createServerFn({ method: "GET" }).handler(async () => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("read");
  const db = await adminDependencies();
  // eslint-disable-next-line prefer-const -- `conversation` wird unten neu zugewiesen
  let { data: conversation, error } = await db
    .from("admin_ai_conversations")
    .select("id, title, status, created_at, updated_at")
    .eq("status", "active")
    .maybeSingle();

  if (error) throw new Error("Der Marleen-Arbeitschat konnte nicht geladen werden.");
  if (!conversation) {
    const created = await db
      .from("admin_ai_conversations")
      .insert({ title: "RaveSafe Arbeitschat", status: "active" })
      .select("id, title, status, created_at, updated_at")
      .single();
    if (created.error || !created.data)
      throw new Error("Der Arbeitschat konnte nicht erstellt werden.");
    conversation = created.data;
  }

  const [{ data: messages }, { data: changeSets }, { data: prompts }, { data: repository }] =
    await Promise.all([
      db
        .from("admin_ai_messages")
        .select("id, role, content, model, provider, created_at")
        .eq("conversation_id", conversation.id)
        .order("created_at", { ascending: true })
        .limit(250),
      db
        .from("admin_ai_change_sets")
        .select("id, title, summary, status, risk, branch_name, compare_url, created_at")
        .eq("conversation_id", conversation.id)
        .order("created_at", { ascending: false })
        .limit(30),
      db
        .from("admin_ai_prompt_versions")
        .select("id, scope, version, name, prompt, active, created_at")
        .order("scope")
        .order("version", { ascending: false }),
      db
        .from("admin_repository_settings")
        .select("owner, repository, default_branch, work_branch_prefix, updated_at")
        .eq("id", "default")
        .maybeSingle(),
    ]);

  return {
    conversation,
    messages: (messages ?? []) as StudioMessage[],
    changeSets: changeSets ?? [],
    prompts: prompts ?? [],
    repository,
  };
});

export const studioAppendMessage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => MessageSchema.parse(input))
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("ops_apply");
    const db = await adminDependencies();
    const insert = await db
      .from("admin_ai_messages")
      .insert({
        conversation_id: data.conversationId,
        role: data.role,
        content: data.content,
        parts: [{ type: "text", text: data.content }],
        metadata: JSON.parse(JSON.stringify(data.metadata ?? {})) as Json,
        model: data.model ?? null,
        provider: data.provider ?? null,
      })
      .select("id, role, content, model, provider, created_at")
      .single();
    if (insert.error || !insert.data)
      throw new Error("Nachricht konnte nicht sicher gespeichert werden.");
    await db
      .from("admin_ai_conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", data.conversationId);
    return insert.data as StudioMessage;
  });

export const studioNewConversation = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ title: z.string().trim().min(1).max(100).optional() }).parse(input ?? {}),
  )
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("ops_apply");
    const db = await adminDependencies();
    const now = new Date().toISOString();
    await db
      .from("admin_ai_conversations")
      .update({ status: "archived", archived_at: now })
      .eq("status", "active");
    const created = await db
      .from("admin_ai_conversations")
      .insert({ title: data.title ?? "RaveSafe Arbeitschat", status: "active" })
      .select("id, title, status, created_at, updated_at")
      .single();
    if (created.error || !created.data)
      throw new Error("Neuer Arbeitschat konnte nicht erstellt werden.");
    return created.data;
  });

const PromptScope = z.enum(["coding", "design", "content", "quality"]);

export const studioCreatePromptVersion = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        scope: PromptScope,
        name: z.string().trim().min(2).max(100),
        prompt: z.string().trim().min(20).max(12_000),
        activate: z.boolean(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("ops_apply");
    const db = await adminDependencies();
    const { data: latest } = await db
      .from("admin_ai_prompt_versions")
      .select("version")
      .eq("scope", data.scope)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data.activate) {
      await db.from("admin_ai_prompt_versions").update({ active: false }).eq("scope", data.scope);
    }
    const created = await db
      .from("admin_ai_prompt_versions")
      .insert({
        scope: data.scope,
        version: (latest?.version ?? 0) + 1,
        name: data.name,
        prompt: data.prompt,
        active: data.activate,
      })
      .select("id, scope, version, name, prompt, active, created_at")
      .single();
    if (created.error || !created.data)
      throw new Error("Prompt-Version konnte nicht gespeichert werden.");
    return created.data;
  });

export const studioListPrompts = createServerFn({ method: "GET" }).handler(async () => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("read");
  const db = await adminDependencies();
  const { data, error } = await db
    .from("admin_ai_prompt_versions")
    .select("id, scope, version, name, prompt, active, created_at")
    .order("scope")
    .order("version", { ascending: false });
  if (error) throw new Error("Die Studio-Regeln konnten nicht geladen werden.");
  return data ?? [];
});
