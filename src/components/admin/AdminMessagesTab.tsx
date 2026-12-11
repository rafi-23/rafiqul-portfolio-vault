"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { CONTACT_TOPIC_LABEL, contactMessageSchema, type ContactMessage } from "@/lib/contactSchema";
import { SafeLink } from "../SafeLink";

const listResponseSchema = z.union([
  z.object({
    ok: z.literal(true),
    backend: z.enum(["supabase", "local-file", "unavailable"]),
    unread: z.number(),
    messages: z.array(contactMessageSchema),
  }),
  z.object({ ok: z.literal(false), error: z.string().optional() }),
]);

type Backend = "supabase" | "local-file" | "unavailable";
type Filter = "all" | "unread";

const BACKEND_NOTE: Record<Backend, { readonly tone: string; readonly text: string }> = {
  supabase: { tone: "text-foreground", text: "Stored in Supabase (contact_messages table) — kept across deploys and devices." },
  "local-file": {
    tone: "text-foreground",
    text: "Stored on this server in data/contact-messages.json. Fine locally; for Vercel production set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (see docs/deploying-persistent-storage.md).",
  },
  unavailable: {
    tone: "ed-error",
    text: "No message store is configured on this deployment, so the contact form is refusing messages (it tells visitors to use your contact links). Set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY to start receiving them.",
  },
};

type FetchResult =
  | { readonly ok: true; readonly backend: Backend; readonly messages: ContactMessage[] }
  | { readonly ok: false; readonly error: string };

/** Pure fetch — no setState — so it's safe to call from an effect. */
async function fetchMessages(): Promise<FetchResult> {
  try {
    const response = await fetch("/api/admin/messages", { cache: "no-store" });
    const parsed = listResponseSchema.safeParse(await response.json().catch(() => null));
    if (!response.ok || !parsed.success || !parsed.data.ok) {
      return {
        ok: false,
        error: response.status === 401 ? "Your session expired — sign in again." : (parsed.success && !parsed.data.ok && parsed.data.error) || "Couldn't load messages.",
      };
    }
    return { ok: true, backend: parsed.data.backend, messages: parsed.data.messages };
  } catch {
    return { ok: false, error: "Network error loading messages." };
  }
}

function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

/** Contact-form inbox: read / unread, reply by email, delete. */
export function AdminMessagesTab() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [backend, setBackend] = useState<Backend | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  function apply(result: FetchResult): void {
    if (result.ok) {
      setMessages(result.messages);
      setBackend(result.backend);
      setError(null);
    } else {
      setError(result.error);
    }
    setLoading(false);
  }

  useEffect(() => {
    void (async () => apply(await fetchMessages()))();
  }, []);

  async function refresh(): Promise<void> {
    setLoading(true);
    apply(await fetchMessages());
  }

  async function setRead(id: string, read: boolean): Promise<void> {
    setMessages((current) => current.map((message) => (message.id === id ? { ...message, read } : message)));
    const response = await fetch(`/api/admin/messages/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ read }),
    }).catch(() => null);
    if (!response?.ok) {
      setError("Couldn't update that message — reloading.");
      await refresh();
    }
  }

  async function remove(id: string): Promise<void> {
    if (!window.confirm("Delete this message? This can't be undone.")) {
      return;
    }
    const response = await fetch(`/api/admin/messages/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    if (!response?.ok) {
      setError("Couldn't delete that message.");
      return;
    }
    setMessages((current) => current.filter((message) => message.id !== id));
  }

  const unread = messages.filter((message) => !message.read).length;
  const shown = filter === "unread" ? messages.filter((message) => !message.read) : messages;

  return (
    <div className="space-y-6">
      {backend && <p className={`text-sm ${BACKEND_NOTE[backend].tone}`}>{BACKEND_NOTE[backend].text}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Filter messages" className="flex gap-1">
          {(["all", "unread"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`ed-btn ed-btn-sm ${filter === value ? "ed-btn-primary" : ""}`}
            >
              {value === "all" ? `All (${messages.length})` : `Unread (${unread})`}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => void refresh()} className="ed-btn ed-btn-sm ml-auto">
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      {error && (
        <p role="alert" className="ed-error">
          {error}
        </p>
      )}

      {!loading && shown.length === 0 && (
        <p className="border border-dashed border-rule px-6 py-10 text-center text-sm text-muted">
          {filter === "unread" ? "No unread messages." : "No messages yet. Messages sent from the contact form appear here."}
        </p>
      )}

      <ul className="space-y-3" aria-label="Messages">
        {shown.map((message) => {
          const who = message.name ?? message.email ?? "Anonymous visitor";
          return (
            <li key={message.id}>
              <article
                aria-label={`Message from ${who}`}
                className={`ed-panel space-y-3 p-5 ${message.read ? "opacity-80" : "border-l-4 border-l-accent"}`}
              >
                <header className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                      {!message.read && <span className="ed-tag text-accent">New</span>}
                      <span className="break-words">{who}</span>
                    </p>
                    <p className="text-xs text-muted">
                      {message.email && message.name ? `${message.email} · ` : ""}
                      <time dateTime={message.createdAt}>{formatWhen(message.createdAt)}</time>
                      {message.topic ? ` · ${CONTACT_TOPIC_LABEL[message.topic]}` : ""}
                    </p>
                  </div>
                </header>
                <p className="whitespace-pre-wrap break-words text-[0.9375rem] leading-relaxed text-foreground/90">{message.message}</p>
                <div className="flex flex-wrap gap-2">
                  {message.email && (
                    <SafeLink
                      href={`mailto:${message.email}?subject=${encodeURIComponent("Re: your message")}`}
                      allowedProtocols={["mailto:"]}
                      className="ed-btn ed-btn-sm ed-btn-primary"
                    >
                      Reply by email
                    </SafeLink>
                  )}
                  <button type="button" onClick={() => void setRead(message.id, !message.read)} className="ed-btn ed-btn-sm">
                    {message.read ? "Mark as unread" : "Mark as read"}
                  </button>
                  <button type="button" onClick={() => void remove(message.id)} className="ed-action">
                    Delete
                  </button>
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
