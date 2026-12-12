import { useEffect, useMemo, useState } from "react";
import {
  designStudioList,
  designStudioPropose,
  designStudioPush,
  designStudioRead,
  designStudioStatus,
  designStudioOpenPr,
  designStudioMergePr,
  designStudioDiscard,
} from "@/lib/adminDesign.functions";

type RepoFile = { path: string; type: "file" | "dir"; size?: number };
type Proposal = {
  path: string;
  sha: string;
  oldContent: string;
  newContent: string;
  reason: string;
  message: string;
};

type Review = {
  sha: string;
  branch: string;
  compareUrl: string;
  prNumber?: number;
  prUrl?: string;
  merged?: boolean;
};

const START_PATHS = ["src/routes", "src/components", "src/lib/theme.ts", "src/styles.css"];

function lineDiff(oldText: string, newText: string) {
  const oldLines = oldText.split("\n");
  const newLines = newText.split("\n");
  const max = Math.max(oldLines.length, newLines.length);
  const rows: Array<{ kind: "same" | "add" | "del"; text: string }> = [];
  for (let i = 0; i < max; i++) {
    const a = oldLines[i];
    const b = newLines[i];
    if (a === b) {
      if (a !== undefined) rows.push({ kind: "same", text: a });
    } else {
      if (a !== undefined) rows.push({ kind: "del", text: a });
      if (b !== undefined) rows.push({ kind: "add", text: b });
    }
  }
  return rows.filter((row) => row.kind !== "same").slice(0, 80);
}

export function AdminDesignStudioTab() {
  const [githubReady, setGithubReady] = useState(false);
  const [aiReady, setAiReady] = useState(false);
  const [path, setPath] = useState("src/routes");
  const [files, setFiles] = useState<RepoFile[]>([]);
  const [selected, setSelected] = useState("");
  const [source, setSource] = useState("");
  const [prompt, setPrompt] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);

  const changed = useMemo(
    () => (proposal ? lineDiff(proposal.oldContent, proposal.newContent) : []),
    [proposal],
  );

  async function loadList(nextPath = path) {
    setError(null);
    const list = await designStudioList({ data: { path: nextPath } });
    setFiles(list);
    setPath(nextPath);
  }

  useEffect(() => {
    designStudioStatus()
      .then((s) => {
        setGithubReady(s.githubReady);
        setAiReady(s.aiReady);
      })
      .catch(() => {
        setGithubReady(false);
        setAiReady(false);
      });
    loadList("src/routes").catch((e) =>
      setError(e instanceof Error ? e.message : "Liste fehlgeschlagen"),
    );
  }, []);

  async function openFile(next: string) {
    setBusy(true);
    setError(null);
    setOk(null);
    setProposal(null);
    try {
      const file = await designStudioRead({ data: { path: next } });
      setSelected(file.path);
      setSource(file.content);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Datei nicht lesbar (oft verbotene Zone).");
    } finally {
      setBusy(false);
    }
  }

  async function propose() {
    if (!selected || prompt.trim().length < 8) return;
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      setProposal(await designStudioPropose({ data: { path: selected, prompt: prompt.trim() } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Vorschlag fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function pushBranch() {
    if (!proposal || !window.confirm("Geprüfte Datei auf einen neuen Vorschau-Branch schreiben?"))
      return;
    setBusy(true);
    setError(null);
    try {
      const result = await designStudioPush({
        data: {
          approved: true,
          path: proposal.path,
          sha: proposal.sha,
          content: proposal.newContent,
          message: proposal.message,
          prompt,
        },
      });
      setReview({ sha: result.sha, branch: result.branch, compareUrl: result.compareUrl });
      setOk(`Vorschau-Branch steht. Noch nicht live.`);
      setSource(proposal.newContent);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Branch fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function openPr() {
    if (!review || !window.confirm("Pull Request für diese Vorschau öffnen?")) return;
    setBusy(true);
    setError(null);
    try {
      const pr = await designStudioOpenPr({
        data: {
          approved: true,
          branch: review.branch,
          title: proposal?.message || prompt.slice(0, 60) || "Admin-Auftrag",
        },
      });
      setReview({ ...review, prNumber: pr.number, prUrl: pr.url });
      setOk(`Freigabe-PR #${pr.number} offen. Preview prüfen, dann Live.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "PR fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function mergePr() {
    if (!review?.prNumber) return;
    if (
      !window.confirm(
        "Zweite Bestätigung: Das geht nach Production. Deploy läuft danach. Wirklich mergen?",
      )
    )
      return;
    setBusy(true);
    setError(null);
    try {
      await designStudioMergePr({
        data: {
          number: review.prNumber,
          approved: "merge-main",
          branch: review.branch,
          sha: review.sha,
        },
      });
      setReview({ ...review, merged: true });
      setOk("Deploy läuft.");
      setProposal(null);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Merge fehlgeschlagen. Token braucht Pull-Requests: Write — sonst auf GitHub mergen.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function discard() {
    if (!review) return;
    if (!window.confirm("Vorschau-Branch verwerfen? Nichts geht live.")) return;
    setBusy(true);
    setError(null);
    try {
      await designStudioDiscard({ data: { approved: true, branch: review.branch } });
      setReview(null);
      setProposal(null);
      setOk("Verworfen.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verwerfen fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="space-y-2 border border-border p-3">
        <h2 className="text-base font-semibold">Auftrag</h2>
        <p className="text-xs text-muted-foreground">
          Satz schreiben → Vorschlag lesen → Vorschau-Branch → Freigabe → erst dann Live. Nie still
          auf main.
        </p>
        <div className="flex flex-wrap gap-2 text-[11px]">
          <span className={githubReady ? "text-secondary" : "text-amber-400"}>
            {githubReady ? "GitHub verbunden" : "GitHub-Token fehlt (Keys)"}
          </span>
          <span className={aiReady ? "text-secondary" : "text-amber-400"}>
            {aiReady ? "KI verbunden" : "KI-Key fehlt"}
          </span>
        </div>
      </header>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <aside className="border border-border p-3 space-y-2">
          <p className="text-[11px] text-muted-foreground">
            Datei (Notfall und Akut sind gesperrt)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {START_PATHS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() =>
                  loadList(p).catch((e) =>
                    setError(e instanceof Error ? e.message : "Liste fehlgeschlagen"),
                  )
                }
                className={`px-2 py-1 text-[11px] border ${path === p ? "border-primary bg-primary/15" : "border-border text-muted-foreground"}`}
              >
                {p.replace("src/", "")}
              </button>
            ))}
          </div>
          <ul className="max-h-64 space-y-1 overflow-auto sm:max-h-[28rem]">
            {files.map((file) => (
              <li key={file.path}>
                <button
                  type="button"
                  onClick={() => (file.type === "dir" ? loadList(file.path) : openFile(file.path))}
                  className={`w-full min-h-9 px-2 text-left text-sm ${selected === file.path ? "bg-primary/15" : "text-muted-foreground"}`}
                >
                  {file.type === "dir" ? "📁 " : ""}
                  {file.path.split("/").pop()}
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="space-y-3">
          <div className="border border-border p-3 space-y-2">
            <p className="text-[11px] text-muted-foreground">
              {selected || "Zuerst eine Datei wählen"}
            </p>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="z. B. Mach die Überschrift auf der Startseite kürzer."
              className="min-h-24 w-full border border-border bg-background p-3 text-sm"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || !selected || prompt.trim().length < 8}
                onClick={() => void propose()}
                className="min-h-10 bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50"
              >
                {busy ? "…" : "1 Vorschlag"}
              </button>
              <button
                type="button"
                disabled={busy || !proposal}
                onClick={() => void pushBranch()}
                className="min-h-10 border border-border px-3 text-sm disabled:opacity-50"
              >
                2 Vorschau-Branch
              </button>
            </div>
          </div>

          {proposal && (
            <div className="border border-border p-3 space-y-2 text-sm">
              <p>
                <span className="font-semibold">Verstanden:</span> {prompt}
              </p>
              <p>
                <span className="font-semibold">Vorschlag:</span> {proposal.path} —{" "}
                {proposal.reason}
              </p>
              <p className="text-amber-400">
                <span className="font-semibold text-foreground">Du musst:</span> Diff lesen, dann
                Vorschau-Branch. Risiko mittel. Live erst nach Freigabe.
              </p>
              <div className="max-h-64 overflow-auto font-mono text-[11px]">
                {changed.map((row, i) => (
                  <div
                    key={i}
                    className={
                      row.kind === "add"
                        ? "bg-emerald-500/10 text-emerald-300"
                        : "bg-red-500/10 text-red-300"
                    }
                  >
                    {row.kind === "add" ? "+ " : "- "}
                    {row.text}
                  </div>
                ))}
                {changed.length === 0 && (
                  <p className="text-muted-foreground">Kein sichtbarer Diff.</p>
                )}
              </div>
            </div>
          )}

          {review && (
            <div className="border border-border p-3 space-y-2 text-sm">
              <p className="font-semibold">Branch {review.branch}</p>
              <div className="flex flex-wrap gap-2 text-xs">
                <a href={review.compareUrl} target="_blank" rel="noreferrer" className="underline">
                  Diff auf GitHub
                </a>
                <a
                  href="https://ravesafe-live.vercel.app"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  Preview-Umgebung
                </a>
                {review.prUrl && (
                  <a href={review.prUrl} target="_blank" rel="noreferrer" className="underline">
                    PR #{review.prNumber}
                  </a>
                )}
              </div>
              {!review.merged && (
                <div className="flex flex-wrap gap-2">
                  {!review.prNumber && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void openPr()}
                      className="min-h-10 bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50"
                    >
                      3 Freigabe (PR)
                    </button>
                  )}
                  {review.prNumber && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void mergePr()}
                      className="min-h-10 border border-amber-500/50 px-3 text-sm text-amber-400 disabled:opacity-50"
                    >
                      4 Live (zweite Nachfrage)
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void discard()}
                    className="min-h-10 px-3 text-sm text-muted-foreground disabled:opacity-50"
                  >
                    Verwerfen
                  </button>
                </div>
              )}
              {review.merged && <p className="text-secondary">Deploy läuft.</p>}
            </div>
          )}

          {error && (
            <p className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}
          {ok && <p className="border border-border p-3 text-sm">{ok}</p>}

          {source && (
            <details className="border border-border p-3">
              <summary className="cursor-pointer text-xs text-muted-foreground">
                Aktuelle Datei
              </summary>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-[11px] text-muted-foreground">
                {source}
              </pre>
            </details>
          )}
        </section>
      </div>
    </div>
  );
}
