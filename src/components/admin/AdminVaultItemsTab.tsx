"use client";

import { useEffect, useMemo, useState } from "react";
import type { VaultEntry } from "@/types/vault";
import { AdminFileUploadField } from "./AdminFileUploadField";

type Kind = "cv" | "project" | "video" | "pdf" | "link" | "event";

interface FormState {
  kind: Kind;
  title: string;
  description: string;
  tags: string;
  trackTech: boolean;
  trackEvents: boolean;
  visibility: "public" | "unlisted" | "private";
  featured: boolean;
  date: string;
  fileUrl: string;
  format: "pdf" | "docx";
  language: string;
  version: string;
  isPrimary: boolean;
  pdfCategory: "certificate" | "report" | "whitepaper" | "transcript" | "reference" | "other";
  linkCategory: "social" | "publication" | "press" | "portfolio" | "contact" | "other";
  url: string;
  provider: "youtube" | "vimeo" | "self-hosted";
  videoId: string;
  role: string;
  status: "live" | "in-progress" | "archived" | "concept";
  techStack: string;
  eventName: string;
  eventRole: "speaker" | "organizer" | "panelist" | "mentor" | "participant" | "attendee";
  eventFormat: "in-person" | "virtual" | "hybrid";
  location: string;
}

function emptyForm(): FormState {
  const today = new Date().toISOString().slice(0, 10);
  return {
    kind: "project",
    title: "",
    description: "",
    tags: "",
    trackTech: true,
    trackEvents: false,
    visibility: "public",
    featured: false,
    date: today,
    fileUrl: "",
    format: "pdf",
    language: "en",
    version: today,
    isPrimary: false,
    pdfCategory: "other",
    linkCategory: "other",
    url: "",
    provider: "youtube",
    videoId: "",
    role: "",
    status: "concept",
    techStack: "",
    eventName: "",
    eventRole: "attendee",
    eventFormat: "in-person",
    location: "",
  };
}

function slugify(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";
}

function toList(input: string): string[] {
  return input
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/**
 * Builds the entry to save. When editing, the result is layered over the
 * existing entry (same kind only) so fields this form doesn't expose —
 * `order`, `sourceStatus`, `highlights`, extra project links, `endDate`,
 * the original `createdAt`, etc. — survive an edit instead of being
 * silently dropped. The server re-validates and strips anything foreign.
 */
function formToEntry(form: FormState, existing?: VaultEntry): VaultEntry {
  const built = buildEntryFromForm(form, existing);
  return existing && existing.kind === built.kind ? ({ ...existing, ...built } as VaultEntry) : built;
}

function buildEntryFromForm(form: FormState, existing?: VaultEntry): VaultEntry {
  const id = existing?.id ?? `${form.kind}-${slugify(form.title)}`;
  const trackIds = [
    ...(form.trackTech ? (["tech-product-data"] as const) : []),
    ...(form.trackEvents ? (["events-media-leadership"] as const) : []),
  ];
  const base = {
    id,
    title: form.title,
    description: form.description,
    tags: toList(form.tags).length > 0 ? toList(form.tags) : undefined,
    visibility: form.visibility,
    featured: form.featured ? true : undefined,
    trackIds: trackIds.length > 0 ? trackIds : (["tech-product-data"] as const),
    createdAt: existing?.createdAt ?? form.date,
    updatedAt: form.date,
  };

  switch (form.kind) {
    case "cv":
      return {
        ...base,
        kind: "cv",
        format: form.format,
        fileUrl: form.fileUrl,
        language: form.language || "en",
        version: form.version || form.date,
        isPrimary: form.isPrimary,
      };
    case "pdf":
      return { ...base, kind: "pdf", category: form.pdfCategory, fileUrl: form.fileUrl };
    case "link":
      return { ...base, kind: "link", category: form.linkCategory, url: form.url };
    case "video":
      return {
        ...base,
        kind: "video",
        provider: form.provider,
        url: form.url,
        videoId: form.videoId || slugify(form.title),
        publishedAt: form.date,
      };
    case "event":
      return {
        ...base,
        kind: "event",
        eventName: form.eventName || form.title,
        role: form.eventRole,
        format: form.eventFormat,
        location: form.location || undefined,
        startDate: form.date,
        url: form.url || undefined,
      };
    case "project":
      return {
        ...base,
        kind: "project",
        slug: slugify(form.title),
        role: form.role,
        status: form.status,
        techStack: toList(form.techStack),
        links: form.url ? [{ label: "Link", url: form.url, kind: "other" }] : [],
        startDate: form.date,
      };
  }
}

interface ListResponse {
  readonly ok: boolean;
  readonly baseItems?: VaultEntry[];
  readonly adminItems?: VaultEntry[];
  readonly error?: string;
}

interface MutationResponse {
  readonly ok: boolean;
  readonly error?: string;
  readonly fieldErrors?: Record<string, string[]>;
}

type VaultItemsFetchResult =
  | { readonly ok: true; readonly baseItems: VaultEntry[]; readonly adminItems: VaultEntry[] }
  | { readonly ok: false; readonly error: string };

/** Pure fetch — no setState — so it's safe to call from an effect without tripping react-hooks/set-state-in-effect. */
async function fetchVaultItems(): Promise<VaultItemsFetchResult> {
  try {
    const response = await fetch("/api/admin/vault-items");
    const body = (await response.json()) as ListResponse;
    if (!response.ok || !body.ok) {
      return { ok: false, error: body.error ?? "Failed to load items." };
    }
    return { ok: true, baseItems: body.baseItems ?? [], adminItems: body.adminItems ?? [] };
  } catch {
    return { ok: false, error: "Network error loading items." };
  }
}

export function AdminVaultItemsTab() {
  const [baseItems, setBaseItems] = useState<VaultEntry[]>([]);
  const [adminItems, setAdminItems] = useState<VaultEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function load(): Promise<void> {
    const result = await fetchVaultItems();
    if (result.ok) {
      setBaseItems(result.baseItems);
      setAdminItems(result.adminItems);
      setListError(null);
    } else {
      setListError(result.error);
    }
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      const result = await fetchVaultItems();
      if (result.ok) {
        setBaseItems(result.baseItems);
        setAdminItems(result.adminItems);
        setListError(null);
      } else {
        setListError(result.error);
      }
      setLoading(false);
    })();
  }, []);

  const filteredBase = useMemo(
    () => baseItems.filter((item) => matchesSearch(item, search)),
    [baseItems, search],
  );
  // Explicit `order` (set via the reorder buttons below) wins; items that
  // have never been reordered keep their stable insertion position.
  const sortedAdminItems = useMemo(
    () => [...adminItems].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [adminItems],
  );
  const filteredAdmin = useMemo(
    () => sortedAdminItems.filter((item) => matchesSearch(item, search)),
    [sortedAdminItems, search],
  );
  // Reordering a filtered subset would swap positions that aren't adjacent
  // in the real list, so only offer it against the full, unfiltered order.
  const canReorder = search.trim().length === 0;

  function startAdd(): void {
    setEditingId(null);
    setForm(emptyForm());
    setFormError(null);
    setShowForm(true);
  }

  function startEdit(item: VaultEntry): void {
    setEditingId(item.id);
    setForm(entryToForm(item));
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(): Promise<void> {
    setSubmitting(true);
    setFormError(null);
    try {
      const existing = editingId ? adminItems.find((item) => item.id === editingId) : undefined;
      const entry = formToEntry(form, existing);
      const url = editingId ? `/api/admin/vault-items/${editingId}` : "/api/admin/vault-items";
      const response = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry),
      });
      const body = (await response.json()) as MutationResponse;
      if (!response.ok || !body.ok) {
        setFormError(body.error ?? "Something went wrong.");
        return;
      }
      setShowForm(false);
      await load();
    } catch {
      setFormError("Network error — please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string): Promise<void> {
    if (!window.confirm("Delete this item? This can't be undone.")) {
      return;
    }
    await fetch(`/api/admin/vault-items/${id}`, { method: "DELETE" });
    await load();
  }

  async function handleMove(id: string, direction: -1 | 1): Promise<void> {
    const ordered = sortedAdminItems;
    const index = ordered.findIndex((item) => item.id === id);
    const targetIndex = index + direction;
    if (index === -1 || targetIndex < 0 || targetIndex >= ordered.length) {
      return;
    }
    const reordered = [...ordered];
    [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
    const renumbered = reordered.map((item, position) => ({ ...item, order: position }));

    const changed = renumbered.filter((item) => {
      const original = ordered.find((candidate) => candidate.id === item.id);
      return !original || original.order !== item.order;
    });
    setAdminItems(renumbered);
    await Promise.all(
      changed.map((item) =>
        fetch(`/api/admin/vault-items/${item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item),
        }),
      ),
    );
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by title or id…"
          className="ed-input flex-1 sm:max-w-sm"
        />
        <button
          type="button"
          onClick={startAdd}
          className="ed-btn ed-btn-primary"
        >
          Add item
        </button>
      </div>

      {listError && <p className="ed-error">{listError}</p>}
      {loading && <p className="text-sm text-muted">Loading…</p>}

      {showForm && (
        <ItemForm
          form={form}
          onChange={setForm}
          onSubmit={handleSubmit}
          onCancel={() => setShowForm(false)}
          submitting={submitting}
          error={formError}
          isEditing={Boolean(editingId)}
        />
      )}

      {!loading && (
        <div className="space-y-12">
          <ItemList
            title="Admin-added items"
            items={filteredAdmin}
            onEdit={startEdit}
            onDelete={handleDelete}
            onMove={canReorder ? handleMove : undefined}
            editable
          />
          <ItemList title="Base items (read-only, from source files)" items={filteredBase} />
        </div>
      )}
    </div>
  );
}

function matchesSearch(item: VaultEntry, search: string): boolean {
  if (!search.trim()) {
    return true;
  }
  const haystack = `${item.title} ${item.id}`.toLowerCase();
  return haystack.includes(search.trim().toLowerCase());
}

function entryToForm(item: VaultEntry): FormState {
  const base = emptyForm();
  const trackTech = item.trackIds.includes("tech-product-data");
  const trackEvents = item.trackIds.includes("events-media-leadership");
  const shared = {
    ...base,
    kind: item.kind as Kind,
    title: item.title,
    description: item.description,
    tags: (item.tags ?? []).join(", "),
    trackTech,
    trackEvents,
    visibility: item.visibility,
    featured: item.featured ?? false,
  };

  switch (item.kind) {
    case "cv":
      return { ...shared, date: item.createdAt, fileUrl: item.fileUrl, format: item.format, language: item.language, version: item.version, isPrimary: item.isPrimary };
    case "pdf":
      return { ...shared, date: item.createdAt, fileUrl: item.fileUrl, pdfCategory: item.category };
    case "link":
      return { ...shared, date: item.createdAt, url: item.url, linkCategory: item.category };
    case "video":
      return { ...shared, date: item.publishedAt, url: item.url, provider: item.provider, videoId: item.videoId };
    case "event":
      return {
        ...shared,
        date: item.startDate,
        eventName: item.eventName,
        eventRole: item.role,
        eventFormat: item.format,
        location: item.location ?? "",
        url: item.url ?? "",
      };
    case "project":
      return {
        ...shared,
        date: item.startDate,
        role: item.role,
        status: item.status,
        techStack: item.techStack.join(", "),
        url: item.links[0]?.url ?? "",
      };
    default:
      return shared;
  }
}

interface ItemListProps {
  readonly title: string;
  readonly items: readonly VaultEntry[];
  readonly onEdit?: (item: VaultEntry) => void;
  readonly onDelete?: (id: string) => void;
  /** Omit (or pass `undefined`) to hide reorder controls — e.g. while a search filter is active. */
  readonly onMove?: (id: string, direction: -1 | 1) => void;
  readonly editable?: boolean;
}

function ItemList({ title, items, onEdit, onDelete, onMove, editable }: ItemListProps) {
  return (
    <div>
      <h3 className="ed-eyebrow flex items-baseline justify-between gap-3">
        <span>{title}</span>
        <span className="ed-num">{String(items.length).padStart(2, "0")}</span>
      </h3>
      {editable && !onMove && items.length > 1 && (
        <p className="mt-1.5 text-xs text-muted">Clear the search box to reorder items.</p>
      )}
      <ul className="ed-ledger mt-3 border-y border-border">
        {items.map((item, index) => (
          <li
            key={item.id}
            className="group flex flex-wrap items-center justify-between gap-3 px-1 py-3 transition-colors hover:bg-surface/60"
          >
            <div className="flex min-w-0 items-baseline gap-3">
              <span className="ed-num w-6 shrink-0">{String(index + 1).padStart(2, "0")}</span>
              <span className="ed-tag shrink-0 uppercase">{item.kind}</span>
              <span className="min-w-0 truncate text-[0.9375rem] text-foreground">{item.title}</span>
            </div>
            {editable && (
              <div className="flex items-center gap-4">
                {onMove && (
                  <span className="flex gap-1">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => onMove(item.id, -1)}
                      className="ed-btn ed-btn-icon h-7 w-7 text-xs"
                      aria-label={`Move "${item.title}" up`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={index === items.length - 1}
                      onClick={() => onMove(item.id, 1)}
                      className="ed-btn ed-btn-icon h-7 w-7 text-xs"
                      aria-label={`Move "${item.title}" down`}
                    >
                      ↓
                    </button>
                  </span>
                )}
                <button type="button" onClick={() => onEdit?.(item)} className="ed-action">
                  Edit
                </button>
                <button type="button" onClick={() => onDelete?.(item.id)} className="ed-action">
                  Delete
                </button>
              </div>
            )}
          </li>
        ))}
        {items.length === 0 && <li className="px-1 py-4 text-sm text-muted">Nothing here yet.</li>}
      </ul>
    </div>
  );
}

interface ItemFormProps {
  readonly form: FormState;
  readonly onChange: (form: FormState) => void;
  readonly onSubmit: () => void;
  readonly onCancel: () => void;
  readonly submitting: boolean;
  readonly error: string | null;
  readonly isEditing: boolean;
}

function ItemForm({ form, onChange, onSubmit, onCancel, submitting, error, isEditing }: ItemFormProps) {
  function set<K extends keyof FormState>(key: K, value: FormState[K]): void {
    onChange({ ...form, [key]: value });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="ed-panel space-y-5 p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-3 border-b border-border pb-4">
        <h3 className="font-serif text-2xl text-foreground">{isEditing ? "Edit item" : "New item"}</h3>
        <span className="ed-eyebrow text-accent">{isEditing ? "Editing" : "Draft"}</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <LabeledSelect
          label="Type"
          value={form.kind}
          onChange={(value) => set("kind", value as Kind)}
          options={["project", "video", "pdf", "link", "event", "cv"]}
          disabled={isEditing}
        />
        <LabeledInput label="Title" value={form.title} onChange={(value) => set("title", value)} />
        <LabeledInput label="Date" value={form.date} onChange={(value) => set("date", value)} placeholder="YYYY-MM-DD" />
        <LabeledInput label="Tags (comma-separated)" value={form.tags} onChange={(value) => set("tags", value)} />
      </div>

      <label className="block text-sm">
        <span className="ed-label">Summary</span>
        <textarea
          value={form.description}
          onChange={(event) => set("description", event.target.value)}
          rows={3}
          className="ed-input mt-1"
        />
      </label>

      <div className="flex gap-4">
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={form.trackTech} onChange={(event) => set("trackTech", event.target.checked)} />
          Tech, Product & Data
        </label>
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={form.trackEvents} onChange={(event) => set("trackEvents", event.target.checked)} />
          Events, Media & Leadership
        </label>
      </div>

      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
        <LabeledSelect
          label="Visibility (private = never sent to visitors; unlisted = hidden from lists)"
          value={form.visibility}
          onChange={(value) => set("visibility", value as FormState["visibility"])}
          options={["public", "unlisted", "private"]}
        />
        <label className="flex items-center gap-2 pb-2 text-sm text-foreground">
          <input type="checkbox" checked={form.featured} onChange={(event) => set("featured", event.target.checked)} />
          Featured (shown in “Selected works”)
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {form.kind === "cv" && (
          <>
            <LabeledSelect label="Format" value={form.format} onChange={(value) => set("format", value as FormState["format"])} options={["pdf", "docx"]} />
            <AdminFileUploadField
              label="File"
              value={form.fileUrl}
              onChange={(value) => set("fileUrl", value)}
              accept="application/pdf,.docx"
              placeholder="/cvs/your-file.pdf"
            />
            <LabeledInput label="Language" value={form.language} onChange={(value) => set("language", value)} />
            <LabeledInput label="Version" value={form.version} onChange={(value) => set("version", value)} />
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={form.isPrimary} onChange={(event) => set("isPrimary", event.target.checked)} />
              Primary CV for its track
            </label>
          </>
        )}
        {form.kind === "pdf" && (
          <>
            <LabeledSelect
              label="Category"
              value={form.pdfCategory}
              onChange={(value) => set("pdfCategory", value as FormState["pdfCategory"])}
              options={["certificate", "report", "whitepaper", "transcript", "reference", "other"]}
            />
            <AdminFileUploadField
              label="File"
              value={form.fileUrl}
              onChange={(value) => set("fileUrl", value)}
              accept="application/pdf"
              placeholder="/pdfs/your-file.pdf"
            />
          </>
        )}
        {form.kind === "link" && (
          <>
            <LabeledSelect
              label="Category"
              value={form.linkCategory}
              onChange={(value) => set("linkCategory", value as FormState["linkCategory"])}
              options={["social", "publication", "press", "portfolio", "contact", "other"]}
            />
            <LabeledInput label="URL" value={form.url} onChange={(value) => set("url", value)} />
          </>
        )}
        {form.kind === "video" && (
          <>
            <LabeledSelect
              label="Provider"
              value={form.provider}
              onChange={(value) => set("provider", value as FormState["provider"])}
              options={["youtube", "vimeo", "self-hosted"]}
            />
            {form.provider === "self-hosted" ? (
              <AdminFileUploadField
                label="Video file"
                value={form.url}
                onChange={(value) => set("url", value)}
                accept="video/mp4,video/webm"
                placeholder="/uploads/your-video.mp4"
              />
            ) : (
              <LabeledInput label="Video URL" value={form.url} onChange={(value) => set("url", value)} />
            )}
            <LabeledInput label="Video ID (optional)" value={form.videoId} onChange={(value) => set("videoId", value)} />
          </>
        )}
        {form.kind === "event" && (
          <>
            <LabeledInput label="Event name" value={form.eventName} onChange={(value) => set("eventName", value)} />
            <LabeledSelect
              label="Role"
              value={form.eventRole}
              onChange={(value) => set("eventRole", value as FormState["eventRole"])}
              options={["speaker", "organizer", "panelist", "mentor", "participant", "attendee"]}
            />
            <LabeledSelect
              label="Format"
              value={form.eventFormat}
              onChange={(value) => set("eventFormat", value as FormState["eventFormat"])}
              options={["in-person", "virtual", "hybrid"]}
            />
            <LabeledInput label="Location (optional)" value={form.location} onChange={(value) => set("location", value)} />
            <LabeledInput label="Event URL (optional)" value={form.url} onChange={(value) => set("url", value)} />
          </>
        )}
        {form.kind === "project" && (
          <>
            <LabeledInput label="Role" value={form.role} onChange={(value) => set("role", value)} />
            <LabeledSelect
              label="Status"
              value={form.status}
              onChange={(value) => set("status", value as FormState["status"])}
              options={["live", "in-progress", "archived", "concept"]}
            />
            <LabeledInput label="Tech stack (comma-separated)" value={form.techStack} onChange={(value) => set("techStack", value)} />
            <LabeledInput label="Primary link URL (optional)" value={form.url} onChange={(value) => set("url", value)} />
          </>
        )}
      </div>

      {error && (
        <p role="alert" className="ed-error">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button type="submit" disabled={submitting} className="ed-btn ed-btn-primary">
          {submitting ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onCancel} className="ed-btn">
          Cancel
        </button>
      </div>
    </form>
  );
}

function LabeledInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="ed-label">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="ed-input mt-1"
      />
    </label>
  );
}

function LabeledSelect({
  label,
  value,
  onChange,
  options,
  disabled,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly options: readonly string[];
  readonly disabled?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="ed-label">{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="ed-input mt-1"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}
