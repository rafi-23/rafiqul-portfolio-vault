import "server-only";

import crypto from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { contactMessageSchema, type ContactFormInput, type ContactMessage } from "./contactSchema";
import { getSupabaseClient, getSupabaseConfig } from "./vaultStorage";

/**
 * Persistence for messages sent through the public contact form.
 *
 * Same backend rule as the vault (`vaultStorage.ts`), chosen per call:
 *
 * - `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` set → Supabase table
 *   `contact_messages` (one row per message; SQL in
 *   docs/supabase-schema.sql). Survives any deploy.
 * - Otherwise, outside Vercel production → `data/contact-messages.json`
 *   on local disk (gitignored). Fine for local dev / a long-running server.
 * - Vercel production without Supabase → "unavailable": the filesystem is
 *   read-only/ephemeral there, so the contact route refuses (503) instead
 *   of pretending a message was saved and silently losing it.
 */

export type MessageBackend = "supabase" | "local-file" | "unavailable";

const TABLE = "contact_messages";
const LOCAL_PATH = path.join(process.cwd(), "data", "contact-messages.json");
/** Keeps the dev/local file bounded; the oldest messages beyond this are dropped. */
const LOCAL_MAX_MESSAGES = 2000;

export function getMessageBackend(): MessageBackend {
  if (getSupabaseConfig()) {
    return "supabase";
  }
  return process.env.VERCEL && process.env.NODE_ENV === "production" ? "unavailable" : "local-file";
}

export class MessageStoreUnavailableError extends Error {
  constructor() {
    super("No persistent message store is configured (set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).");
    this.name = "MessageStoreUnavailableError";
  }
}

function newMessage(input: ContactFormInput): ContactMessage {
  return contactMessageSchema.parse({
    id: `msg-${Date.now().toString(36)}-${crypto.randomBytes(5).toString("hex")}`,
    createdAt: new Date().toISOString(),
    name: input.name,
    email: input.email,
    topic: input.topic,
    message: input.message,
    read: false,
  });
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function addMessage(input: ContactFormInput): Promise<ContactMessage> {
  const message = newMessage(input);
  const backend = getMessageBackend();
  if (backend === "unavailable") {
    throw new MessageStoreUnavailableError();
  }
  if (backend === "supabase") {
    const client = await supabase();
    const { error } = await client.from(TABLE).insert(toRow(message));
    if (error) {
      throw new Error(`[messageStore] insert failed: ${error.message}`);
    }
    return message;
  }
  await mutateLocal((messages) => [message, ...messages].slice(0, LOCAL_MAX_MESSAGES));
  return message;
}

/** Newest first. */
export async function listMessages(): Promise<ContactMessage[]> {
  const backend = getMessageBackend();
  if (backend === "unavailable") {
    return [];
  }
  if (backend === "supabase") {
    const client = await supabase();
    const { data, error } = await client.from(TABLE).select("*").order("created_at", { ascending: false }).limit(1000);
    if (error) {
      throw new Error(`[messageStore] select failed: ${error.message}`);
    }
    return z.array(rowSchema).parse(data ?? []).map(fromRow);
  }
  return readLocal();
}

/** Returns false when no message has that id. */
export async function setMessageRead(id: string, read: boolean): Promise<boolean> {
  const backend = getMessageBackend();
  if (backend === "unavailable") {
    return false;
  }
  if (backend === "supabase") {
    const client = await supabase();
    const { data, error } = await client.from(TABLE).update({ read }).eq("id", id).select("id");
    if (error) {
      throw new Error(`[messageStore] update failed: ${error.message}`);
    }
    return (data ?? []).length > 0;
  }
  let found = false;
  await mutateLocal((messages) =>
    messages.map((message) => {
      if (message.id !== id) {
        return message;
      }
      found = true;
      return { ...message, read };
    }),
  );
  return found;
}

/** Returns false when no message has that id. */
export async function deleteMessage(id: string): Promise<boolean> {
  const backend = getMessageBackend();
  if (backend === "unavailable") {
    return false;
  }
  if (backend === "supabase") {
    const client = await supabase();
    const { data, error } = await client.from(TABLE).delete().eq("id", id).select("id");
    if (error) {
      throw new Error(`[messageStore] delete failed: ${error.message}`);
    }
    return (data ?? []).length > 0;
  }
  let found = false;
  await mutateLocal((messages) =>
    messages.filter((message) => {
      if (message.id === id) {
        found = true;
        return false;
      }
      return true;
    }),
  );
  return found;
}

// ---------------------------------------------------------------------------
// Supabase backend
// ---------------------------------------------------------------------------

async function supabase(): Promise<Awaited<ReturnType<typeof getSupabaseClient>>> {
  const config = getSupabaseConfig();
  if (!config) {
    throw new MessageStoreUnavailableError();
  }
  return getSupabaseClient(config);
}

const rowSchema = z.object({
  id: z.string(),
  created_at: z.string(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  topic: z.string().nullable(),
  message: z.string(),
  read: z.boolean(),
});

function toRow(message: ContactMessage): z.infer<typeof rowSchema> {
  return {
    id: message.id,
    created_at: message.createdAt,
    name: message.name ?? null,
    email: message.email ?? null,
    topic: message.topic ?? null,
    message: message.message,
    read: message.read,
  };
}

function fromRow(row: z.infer<typeof rowSchema>): ContactMessage {
  return contactMessageSchema.parse({
    id: row.id,
    createdAt: new Date(row.created_at).toISOString(),
    name: row.name ?? undefined,
    email: row.email ?? undefined,
    topic: row.topic ?? undefined,
    message: row.message,
    read: row.read,
  });
}

// ---------------------------------------------------------------------------
// Local file backend
// ---------------------------------------------------------------------------

async function readLocal(): Promise<ContactMessage[]> {
  let raw: string;
  try {
    raw = await readFile(LOCAL_PATH, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
  const parsed = z.array(contactMessageSchema).safeParse(JSON.parse(raw));
  if (!parsed.success) {
    throw new Error(`[messageStore] ${LOCAL_PATH} is corrupted: ${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

/**
 * Serialises read-modify-write cycles within this process (two messages
 * arriving at once must not overwrite each other) and writes atomically
 * via a temp file + rename, so a crash can't leave half a JSON file.
 */
let queue: Promise<unknown> = Promise.resolve();

async function mutateLocal(update: (messages: ContactMessage[]) => ContactMessage[]): Promise<void> {
  const run = queue.then(async () => {
    const next = update(await readLocal());
    await mkdir(path.dirname(LOCAL_PATH), { recursive: true });
    const tmp = `${LOCAL_PATH}.${process.pid}.tmp`;
    await writeFile(tmp, `${JSON.stringify(next, null, 2)}\n`, "utf8");
    await rename(tmp, LOCAL_PATH);
  });
  queue = run.catch(() => undefined);
  await run;
}
