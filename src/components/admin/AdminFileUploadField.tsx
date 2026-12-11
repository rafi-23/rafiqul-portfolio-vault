"use client";

import { useRef, useState, type ChangeEvent } from "react";

interface UploadResponse {
  readonly ok: boolean;
  readonly url?: string;
  readonly error?: string;
}

interface AdminFileUploadFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** Passed through to the file picker's `accept` attribute, e.g. `"application/pdf"`. */
  readonly accept: string;
  readonly placeholder?: string;
}

/**
 * A URL/path text field paired with a button that uploads a local file to
 * `/api/admin/upload` and fills the field with the returned path — the
 * admin UI's only path to that endpoint. The text field stays editable
 * directly too, so pasting an external `https://` URL (no upload needed)
 * still works.
 */
export function AdminFileUploadField({ label, value, onChange, accept, placeholder }: AdminFileUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/admin/upload", { method: "POST", body: formData });
      const body = (await response.json()) as UploadResponse;
      if (!response.ok || !body.ok || !body.url) {
        setError(body.error ?? "Upload failed.");
        return;
      }
      onChange(body.url);
    } catch {
      setError("Network error during upload.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  return (
    <div>
      <label className="block text-sm">
        <span className="font-medium text-foreground">{label}</span>
        <div className="mt-1 flex gap-2">
          <input
            type="text"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="shrink-0 rounded-md border border-border px-3 py-2 text-sm text-foreground hover:border-accent disabled:opacity-60"
          >
            {uploading ? "Uploading…" : "Upload file"}
          </button>
        </div>
      </label>
      <input ref={fileInputRef} type="file" accept={accept} onChange={handleFileChange} className="hidden" />
      {error && (
        <p role="alert" className="mt-1 text-xs text-accent">
          {error}
        </p>
      )}
    </div>
  );
}
