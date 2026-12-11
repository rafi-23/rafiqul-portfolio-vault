"use client";

import { useRef, useState, type ChangeEvent } from "react";

export function AdminBackupTab() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState(false);
  const [importing, setImporting] = useState(false);

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setImportError(null);
    setImportSuccess(false);
    setImporting(true);
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const response = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(json),
      });
      const body = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !body.ok) {
        setImportError(body.error ?? "Import failed.");
        return;
      }
      setImportSuccess(true);
    } catch {
      setImportError("That file isn't valid JSON.");
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  return (
    <div className="max-w-lg space-y-8">
      <div className="space-y-2">
        <h3 className="font-semibold text-foreground">Export</h3>
        <p className="text-sm text-foreground/60">
          Download everything the admin dashboard has added or changed — vault items, custom sections, section
          order, and profile overrides.
        </p>
        <a
          href="/api/admin/backup"
          className="inline-block rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
        >
          Download backup
        </a>
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold text-foreground">Import</h3>
        <p className="text-sm text-foreground/60">
          Importing a backup <strong>replaces</strong> all current admin overrides with the file&apos;s contents.
          It doesn&apos;t touch items from source files (hand-authored or CLI-added via{" "}
          <code className="font-mono">npm run vault:add</code>).
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          onChange={handleImportFile}
          disabled={importing}
          className="text-sm text-foreground"
        />
        {importError && <p className="text-sm text-accent">{importError}</p>}
        {importSuccess && <p className="text-sm text-foreground/60">Import succeeded. Refresh the site to see the changes.</p>}
      </div>
    </div>
  );
}
