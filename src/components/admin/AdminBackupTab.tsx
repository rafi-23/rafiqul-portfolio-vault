"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { importResponseSchema, type BackupSummary, type ImportResponse } from "@/lib/backupSummary";
import { useCopyToClipboard } from "../useCopyToClipboard";

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

interface ImportIssue {
  readonly path: string;
  readonly message: string;
}

/** Parses the import route's JSON reply with its zod schema instead of trusting its shape. */
function readImportResponse(value: unknown): ImportResponse {
  const parsed = importResponseSchema.safeParse(value);
  return parsed.success ? parsed.data : { ok: false, error: "Unexpected response from the server." };
}

function SummaryList({ summary }: { readonly summary: BackupSummary }) {
  return (
    <ul className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
      {[
        ["Vault items", summary.vaultItems],
        ["Custom sections", summary.customSections],
        ["Section settings", summary.sectionSettings],
        ["Profile fields", summary.profileFields.length],
      ].map(([label, count]) => (
        <li key={label} className="rounded-[4px] border border-border bg-surface px-3 py-2">
          <span className="block font-mono text-lg font-bold text-foreground">{count}</span>
          <span className="text-xs text-muted">{label}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Admin Studio backup & restore: export the current admin data (download
 * or copy), and import a backup by pasting or loading JSON. Imports are
 * validated server-side first (`?mode=validate`, nothing written) and only
 * replace the live data after an explicit confirmation.
 */
export function AdminBackupTab() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { state: copyState, copy } = useCopyToClipboard();
  const [exportSummary, setExportSummary] = useState<BackupSummary | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [draft, setDraft] = useState("");
  const [validated, setValidated] = useState<{ readonly text: string; readonly summary: BackupSummary } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importIssues, setImportIssues] = useState<readonly ImportIssue[]>([]);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [busy, setBusy] = useState<"validate" | "replace" | null>(null);
  const [replaced, setReplaced] = useState<BackupSummary | null>(null);

  async function fetchBackupText(): Promise<string | null> {
    setExportError(null);
    setExporting(true);
    try {
      const response = await fetch("/api/admin/backup", { cache: "no-store" });
      if (!response.ok) {
        setExportError(response.status === 401 ? "Your session expired — sign in again." : "Couldn't load the backup.");
        return null;
      }
      return await response.text();
    } catch {
      setExportError("Network error while loading the backup.");
      return null;
    } finally {
      setExporting(false);
    }
  }

  async function handleCopyExport(): Promise<void> {
    const text = await fetchBackupText();
    if (text === null) {
      return;
    }
    await copy(text, "export");
    await previewExport(text);
  }

  async function previewExport(text: string): Promise<void> {
    const response = await fetch("/api/admin/import?mode=validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: text,
    });
    const body = readImportResponse(await response.json().catch(() => null));
    setExportSummary(body.ok ? body.summary : null);
  }

  function resetImportResult(): void {
    setValidated(null);
    setImportError(null);
    setImportIssues([]);
    setConfirmReplace(false);
    setReplaced(null);
  }

  async function handleLoadFile(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (!file) {
      return;
    }
    resetImportResult();
    if (file.size > MAX_IMPORT_BYTES) {
      setImportError("That file is larger than 2 MB — it can't be a backup from this dashboard.");
      return;
    }
    setDraft(await file.text());
  }

  async function sendImport(mode: "validate" | "replace"): Promise<void> {
    const text = mode === "replace" && validated ? validated.text : draft;
    if (mode === "validate") {
      resetImportResult();
      if (!text.trim()) {
        setImportError("Paste a backup or load a .json file first.");
        return;
      }
      try {
        JSON.parse(text);
      } catch (error) {
        setImportError(`That isn't valid JSON${error instanceof SyntaxError ? `: ${error.message}` : "."}`);
        return;
      }
    }
    setBusy(mode);
    try {
      const response = await fetch(`/api/admin/import?mode=${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: text,
      });
      const body = readImportResponse(await response.json().catch(() => null));
      if (!response.ok || !body.ok) {
        setValidated(null);
        setImportError(
          response.status === 401
            ? "Your session expired — sign in again."
            : (!body.ok && body.error) || `Import failed (HTTP ${response.status}).`,
        );
        setImportIssues(!body.ok && body.issues ? body.issues : []);
        return;
      }
      if (mode === "validate") {
        setValidated({ text, summary: body.summary });
      } else {
        setReplaced(body.summary);
        setValidated(null);
        setConfirmReplace(false);
        setDraft("");
      }
    } catch {
      setImportError("Network error — nothing was changed.");
    } finally {
      setBusy(null);
    }
  }

  const draftChangedSinceValidation = validated !== null && validated.text !== draft;

  return (
    <div className="max-w-2xl space-y-10">
      <section aria-labelledby="backup-export-heading" className="space-y-3">
        <h3 id="backup-export-heading" className="font-serif text-xl text-foreground">
          Export JSON
        </h3>
        <p className="text-sm text-muted">
          Everything the dashboard has added or changed — vault items, custom sections, section order and
          visibility, and profile/hero overrides — as one JSON file.
        </p>
        <div className="flex flex-wrap gap-2">
          <a href="/api/admin/backup" download className="ed-btn ed-btn-primary">
            Download JSON
          </a>
          <button type="button" onClick={() => void handleCopyExport()} disabled={exporting} className="ed-btn">
            {copyState === "copied" ? "Copied ✓" : exporting ? "Loading…" : "Copy JSON"}
          </button>
        </div>
        <p role="status" aria-live="polite" className="min-h-[1.25rem] text-sm text-muted">
          {copyState === "copied"
            ? "Backup JSON copied to the clipboard."
            : copyState === "failed"
              ? "Couldn't copy automatically — use Download JSON instead."
              : ""}
        </p>
        {exportError && <p className="ed-error">{exportError}</p>}
        {exportSummary && (
          <div>
            <p className="ed-eyebrow">Current admin data</p>
            <SummaryList summary={exportSummary} />
          </div>
        )}
      </section>

      <section aria-labelledby="backup-import-heading" className="space-y-3">
        <h3 id="backup-import-heading" className="font-serif text-xl text-foreground">
          Import JSON
        </h3>
        <p className="text-sm text-muted">
          Paste a backup or load a <code className="font-mono">.json</code> file, then validate it. Replacing{" "}
          <strong>overwrites all current admin data</strong> with the backup&apos;s contents — download a fresh
          export first if you might want it back. Items from source files (hand-authored or added via{" "}
          <code className="font-mono">npm run vault:add</code>) are never touched.
        </p>

        <label className="block">
          <span className="ed-label">Backup JSON</span>
          <textarea
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setReplaced(null);
            }}
            rows={8}
            spellCheck={false}
            placeholder='{ "vaultItems": [], "customSections": [], "sectionSettings": [], "profileOverrides": {} }'
            className="ed-input mt-1 font-mono text-xs"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <label className="ed-btn cursor-pointer focus-within:outline-2 focus-within:outline-offset-2">
            Load .json file
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(event) => void handleLoadFile(event)}
              className="sr-only"
            />
          </label>
          <button type="button" onClick={() => void sendImport("validate")} disabled={busy !== null} className="ed-btn ed-btn-primary">
            {busy === "validate" ? "Validating…" : "Validate"}
          </button>
          {draft && (
            <button
              type="button"
              onClick={() => {
                setDraft("");
                resetImportResult();
              }}
              className="ed-btn"
            >
              Clear
            </button>
          )}
        </div>

        <div role="status" aria-live="polite">
          {importError && (
            <div className="ed-error">
              <p>{importError}</p>
              {importIssues.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 pl-5 font-mono text-xs">
                  {importIssues.map((issue) => (
                    <li key={`${issue.path}-${issue.message}`}>
                      {issue.path}: {issue.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {replaced && (
            <div className="text-sm text-foreground">
              <p className="font-semibold">Import complete — the live site now uses this backup.</p>
              <SummaryList summary={replaced} />
            </div>
          )}
        </div>

        {validated && !draftChangedSinceValidation && (
          <div className="space-y-3 rounded-[4px] border border-border p-4">
            <p className="text-sm font-semibold text-foreground">Valid backup. It contains:</p>
            <SummaryList summary={validated.summary} />
            <label className="flex items-start gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={confirmReplace}
                onChange={(event) => setConfirmReplace(event.target.checked)}
                className="mt-1"
              />
              <span>I understand this replaces all current admin data.</span>
            </label>
            <button
              type="button"
              onClick={() => void sendImport("replace")}
              disabled={!confirmReplace || busy !== null}
              className="ed-btn ed-btn-primary"
            >
              {busy === "replace" ? "Importing…" : "Replace with this backup"}
            </button>
          </div>
        )}
        {draftChangedSinceValidation && <p className="text-sm text-muted">The JSON changed — validate it again.</p>}
      </section>
    </div>
  );
}
