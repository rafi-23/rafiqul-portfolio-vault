"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function AdminLoginForm() {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const payload: unknown = await response.json().catch(() => null);

      if (response.ok) {
        router.refresh();
        return;
      }

      const message =
        typeof payload === "object" && payload !== null && "error" in payload && typeof (payload as { error: unknown }).error === "string"
          ? (payload as { error: string }).error
          : "Something went wrong.";
      setError(message);
    } catch {
      setError("Network error — please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <form onSubmit={handleSubmit} className="ed-panel w-full max-w-sm space-y-6 p-7 sm:p-8">
        <div className="border-b border-border pb-5">
          <p className="ed-eyebrow text-accent">Studio · Restricted</p>
          <h1 className="mt-3 font-serif text-3xl leading-tight text-foreground">Admin access</h1>
          <p className="mt-2 text-sm text-muted">Enter the admin passcode to continue.</p>
        </div>
        <div>
          <label htmlFor="admin-passcode" className="ed-label">
            Passcode
          </label>
          <input
            id="admin-passcode"
            type="password"
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            autoFocus
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            className="ed-input"
          />
        </div>
        {error && (
          <p role="alert" className="ed-error -mt-2">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting || passcode.length === 0}
          className="ed-btn ed-btn-primary w-full"
        >
          {submitting ? "Checking…" : "Enter"}
        </button>
      </form>
    </div>
  );
}
