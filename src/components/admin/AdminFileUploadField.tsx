"use client";

import { useId, useRef, useState, type ChangeEvent } from "react";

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
  /** One-line guide under the field: what goes here and what happens if it's left blank. */
  readonly hint?: string;
}

/**
 * A URL/path text field paired with a button that uploads a local file to
 * `/api/admin/upload` and fills the field with the returned path — the
 * admin UI's only path to that endpoint. The text field stays editable
 * directly too, so pasting an external `https://` URL (no upload needed)
 * still works.
 */
export function AdminFileUploadField({ label, value, onChange, accept, placeholder, hint }: AdminFileUploadFieldProps) {
  const inputId = useId();
  const hintId = `${inputId}-hint`;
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
    <div className="text-sm">
      <label htmlFor={inputId} className="ed-label block">
        {label}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-describedby={hint ? hintId : undefined}
          className="ed-input min-w-0 flex-1"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          aria-label={`Upload a file for ${label}`}
          className="ed-btn shrink-0"
        >
          {uploading ? "Uploading…" : "Upload file"}
        </button>
      </div>
      {hint && (
        <p id={hintId} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
      <input ref={fileInputRef} type="file" accept={accept} onChange={handleFileChange} className="hidden" />
      {error && (
        <p role="alert" className="ed-error mt-1.5 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
