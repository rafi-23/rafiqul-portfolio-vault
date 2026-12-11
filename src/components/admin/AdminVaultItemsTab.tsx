"use client";

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import {
  buildEntryFromDraft,
  draftFromEntry,
  DRAFT_KIND_LABEL,
  emptyDraft,
  type DraftKind,
  type ItemDraft,
} from "@/lib/adminItemDraft";
import type { VaultEntry } from "@/types/vault";
import { AdminFileUploadField } from "./AdminFileUploadField";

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
  const [form, setForm] = useState<ItemDraft>(emptyDraft());
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNotices, setSavedNotices] = useState<readonly string[] | null>(null);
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
    setForm(emptyDraft());
    setFormError(null);
    setSavedNotices(null);
    setShowForm(true);
  }

  function startEdit(item: VaultEntry): void {
    setEditingId(item.id);
    setForm(draftFromEntry(item));
    setFormError(null);
    setSavedNotices(null);
    setShowForm(true);
  }

  async function handleSubmit(): Promise<void> {
    setSubmitting(true);
    setFormError(null);
    try {
      const existing = editingId ? adminItems.find((item) => item.id === editingId) : undefined;
      const { value: entry, notices } = buildEntryFromDraft(form, {
        existing,
        takenIds: new Set([...adminItems, ...baseItems].map((item) => item.id)),
        today: new Date().toISOString().slice(0, 10),
      });
      const url = editingId ? `/api/admin/vault-items/${editingId}` : "/api/admin/vault-items";
      const response = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry),
      });
      const body = (await response.json()) as MutationResponse;
      if (!response.ok || !body.ok) {
        const details = body.fieldErrors
          ? Object.entries(body.fieldErrors)
              .map(([field, messages]) => `${field}: ${messages.join(", ")}`)
              .join(" · ")
          : "";
        setFormError(`${body.error ?? "Something went wrong."}${details ? ` (${details})` : ""}`);
        return;
      }
      setShowForm(false);
      setSavedNotices(notices);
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
      {savedNotices && !showForm && (
        <div role="status" className="rounded-[4px] border border-border bg-surface px-4 py-3 text-sm text-foreground">
          <p className="font-semibold">Saved.</p>
          {savedNotices.length > 0 && (
            <>
              <p className="mt-1 text-muted">Smart defaults applied — edit the item any time to fill these in:</p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-muted">
                {savedNotices.map((notice) => (
                  <li key={notice}>{notice}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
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
  readonly form: ItemDraft;
  readonly onChange: (form: ItemDraft) => void;
  readonly onSubmit: () => void;
  readonly onCancel: () => void;
  readonly submitting: boolean;
  readonly error: string | null;
  readonly isEditing: boolean;
}

const KIND_OPTIONS: readonly { readonly value: DraftKind; readonly label: string }[] = (
  ["project", "video", "pdf", "link", "event", "cv"] as const
).map((value) => ({ value, label: DRAFT_KIND_LABEL[value] }));

const TRACK_OPTIONS = [
  { value: "all", label: "Both desks (Tech + PR & Stage)" },
  { value: "tech-product-data", label: "Tech Desk — Tech, Product & Data" },
  { value: "events-media-leadership", label: "PR & Stage — Events, Media & Leadership" },
] as const;

/** What the Link box means for each type, and what happens when it's blank. */
const LINK_GUIDE: Record<DraftKind, { readonly label: string; readonly placeholder: string; readonly hint: string }> = {
  project: {
    label: "Link",
    placeholder: "github.com/you/repo or a live demo URL",
    hint: "Repo, demo or case study. Blank → no button. “https://” is added for you.",
  },
  video: {
    label: "Link",
    placeholder: "youtube.com/watch?v=… or upload an MP4",
    hint: "YouTube embeds in the proof viewer. Blank → “Proof not attached yet”.",
  },
  pdf: {
    label: "Link",
    placeholder: "Upload a PDF or paste https://…",
    hint: "The PDF opens in the proof viewer. Blank → “Proof not attached yet”.",
  },
  link: {
    label: "Link",
    placeholder: "example.com/article, name@mail.com, or tel:+880…",
    hint: "Press coverage, profile, article. Blank → “Proof not attached yet”.",
  },
  event: {
    label: "Link",
    placeholder: "Event page, photo album, or press release URL",
    hint: "Optional — shows an “Event page” button.",
  },
  cv: {
    label: "Link",
    placeholder: "Upload a PDF/DOCX CV or paste https://…",
    hint: "Format is detected from the file. Blank → no download button yet.",
  },
};

const PLACE_GUIDE: Record<DraftKind, string> = {
  project: "Client, team or company — e.g. Airloom.",
  video: "Channel, client or venue — e.g. Airloom.",
  pdf: "Issuer or publisher — e.g. a university or PUNAB.",
  link: "Outlet or site — e.g. a newspaper name.",
  event: "Venue or host — e.g. PUNAB, Dhaka.",
  cv: "Optional — who this CV version was prepared for.",
};

function ItemForm({ form, onChange, onSubmit, onCancel, submitting, error, isEditing }: ItemFormProps) {
  function set<K extends keyof ItemDraft>(key: K, value: ItemDraft[K]): void {
    onChange({ ...form, [key]: value });
  }
  const linkGuide = LINK_GUIDE[form.kind];
  const usesUpload = form.kind === "pdf" || form.kind === "cv" || form.kind === "video";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      noValidate
      className="ed-panel space-y-5 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-4">
        <h3 className="font-serif text-2xl text-foreground">{isEditing ? "Edit item" : "New item"}</h3>
        <span className="ed-eyebrow text-accent">{isEditing ? "Editing" : "Draft"}</span>
        <p className="basis-full text-sm text-muted">
          Every box is optional — fill in what you know and press Save. Blank boxes get clean defaults, and anything
          missing (a year, a file) is shown on the site as pending instead of guessed.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Type" hint="What kind of proof this is. Default: Project.">
          {(id, hintId) => (
            <select
              id={id}
              aria-describedby={hintId}
              value={form.kind}
              disabled={isEditing}
              onChange={(event) => set("kind", event.target.value as DraftKind)}
              className="ed-input"
            >
              {KIND_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <TextField
          label="Title"
          value={form.title}
          onChange={(value) => set("title", value)}
          placeholder="e.g. Playwright regression suite"
          hint="The headline on the card. Blank → “Untitled …” (or the type + place)."
        />
        <Field label="Desk / Track" hint="Which desk shows it. Default: both desks.">
          {(id, hintId) => (
            <select
              id={id}
              aria-describedby={hintId}
              value={form.track}
              onChange={(event) => set("track", event.target.value as ItemDraft["track"])}
              className="ed-input"
            >
              {TRACK_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <TextField
          label="Place / Org"
          value={form.place}
          onChange={(value) => set("place", value)}
          placeholder="e.g. PUNAB, Airloom, Dhaka"
          hint={PLACE_GUIDE[form.kind]}
        />
        <TextField
          label="Year"
          value={form.year}
          onChange={(value) => set("year", value)}
          placeholder="2024, 2024-05 or May 2024"
          hint="Blank → shown as “Pending verification”, never a guessed date."
        />
        {usesUpload ? (
          <AdminFileUploadField
            label={linkGuide.label}
            value={form.link}
            onChange={(value) => set("link", value)}
            accept={form.kind === "pdf" ? "application/pdf" : form.kind === "cv" ? "application/pdf,.docx" : "video/mp4,video/webm"}
            placeholder={linkGuide.placeholder}
            hint={linkGuide.hint}
          />
        ) : (
          <TextField
            label={linkGuide.label}
            value={form.link}
            onChange={(value) => set("link", value)}
            placeholder={linkGuide.placeholder}
            hint={linkGuide.hint}
          />
        )}
      </div>

      <TextAreaField
        label="Short Note"
        value={form.note}
        onChange={(value) => set("note", value)}
        rows={3}
        placeholder="One or two sentences: what it was and what you did."
        hint="Shown on the card and in the proof viewer. Blank → “Details to follow.”"
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextAreaField
          label="Proof Points"
          value={form.proofPoints}
          onChange={(value) => set("proofPoints", value)}
          rows={3}
          placeholder={"One per line, e.g.\nRuns on every pull request\nCut release QA from a day to an hour"}
          hint="Short bullets shown as Highlights in the proof viewer."
        />
        <TextField
          label="Tags"
          value={form.tags}
          onChange={(value) => set("tags", value)}
          placeholder="playwright, qa, n8n"
          hint="Comma-separated words that help search. Optional."
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
        <Field label="Visibility" hint="Public = everywhere · Unlisted = only by direct proof link · Private = never sent to visitors.">
          {(id, hintId) => (
            <select
              id={id}
              aria-describedby={hintId}
              value={form.visibility}
              onChange={(event) => set("visibility", event.target.value as ItemDraft["visibility"])}
              className="ed-input"
            >
              <option value="public">Public</option>
              <option value="unlisted">Unlisted</option>
              <option value="private">Private</option>
            </select>
          )}
        </Field>
        <label className="flex items-center gap-2 pt-7 text-sm text-foreground">
          <input type="checkbox" checked={form.featured} onChange={(event) => set("featured", event.target.checked)} />
          Featured (shown in “Selected works”)
        </label>
      </div>

      <details className="rounded-[4px] border border-border px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-foreground">
          More details for {DRAFT_KIND_LABEL[form.kind]} <span className="font-normal text-muted">(optional)</span>
        </summary>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {form.kind === "project" && (
            <>
              <TextField label="Your role" value={form.role} onChange={(value) => set("role", value)} placeholder="e.g. QA automation lead" hint="Blank → the role row is hidden." />
              <SelectField
                label="Status"
                value={form.status}
                onChange={(value) => set("status", value as ItemDraft["status"])}
                options={[["live", "Live"], ["in-progress", "In progress"], ["archived", "Archived"], ["concept", "Concept"]]}
                hint="Default: Live."
              />
              <TextField label="Tools used" value={form.techStack} onChange={(value) => set("techStack", value)} placeholder="Playwright, TypeScript, n8n" hint="Comma-separated." />
            </>
          )}
          {form.kind === "event" && (
            <>
              <TextField label="Event name" value={form.eventName} onChange={(value) => set("eventName", value)} placeholder="e.g. PUNAB Youth Summit" hint="Blank → uses the Title." />
              <SelectField
                label="Your role at the event"
                value={form.eventRole}
                onChange={(value) => set("eventRole", value as ItemDraft["eventRole"])}
                options={[["organizer", "Organizer"], ["speaker", "Speaker"], ["panelist", "Panelist"], ["mentor", "Mentor"], ["participant", "Participant"], ["attendee", "Attendee"]]}
                hint="Default: Organizer."
              />
              <SelectField
                label="Event format"
                value={form.eventFormat}
                onChange={(value) => set("eventFormat", value as ItemDraft["eventFormat"])}
                options={[["in-person", "In person"], ["virtual", "Virtual"], ["hybrid", "Hybrid"]]}
                hint="Default: In person."
              />
            </>
          )}
          {form.kind === "pdf" && (
            <SelectField
              label="Document category"
              value={form.pdfCategory}
              onChange={(value) => set("pdfCategory", value as ItemDraft["pdfCategory"])}
              options={[["certificate", "Certificate"], ["report", "Report"], ["whitepaper", "Whitepaper"], ["transcript", "Transcript"], ["reference", "Reference"], ["other", "Other"]]}
              hint="Default: Other."
            />
          )}
          {form.kind === "link" && (
            <SelectField
              label="Link category"
              value={form.linkCategory}
              onChange={(value) => set("linkCategory", value as ItemDraft["linkCategory"])}
              options={[["press", "Press"], ["publication", "Publication"], ["portfolio", "Portfolio"], ["social", "Social"], ["contact", "Contact"], ["other", "Other"]]}
              hint="Default: Other."
            />
          )}
          {form.kind === "video" && (
            <>
              <SelectField
                label="Video platform"
                value={form.provider}
                onChange={(value) => set("provider", value as ItemDraft["provider"])}
                options={[["auto", "Detect from link"], ["youtube", "YouTube"], ["vimeo", "Vimeo"], ["self-hosted", "Uploaded file"]]}
                hint="Default: detected from the link."
              />
              <TextField label="Video ID" value={form.videoId} onChange={(value) => set("videoId", value)} placeholder="Read from the YouTube link" hint="Rarely needed — taken from the link." />
            </>
          )}
          {form.kind === "cv" && (
            <>
              <SelectField
                label="File format"
                value={form.format}
                onChange={(value) => set("format", value as ItemDraft["format"])}
                options={[["auto", "Detect from file"], ["pdf", "PDF"], ["docx", "Word (.docx)"]]}
                hint="Default: detected from the file."
              />
              <TextField label="Language" value={form.language} onChange={(value) => set("language", value)} placeholder="en" hint="Default: en." />
              <TextField label="Version" value={form.version} onChange={(value) => set("version", value)} placeholder="2025-01" hint="Default: the Year, or today." />
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input type="checkbox" checked={form.isPrimary} onChange={(event) => set("isPrimary", event.target.checked)} />
                Primary CV for its track
              </label>
            </>
          )}
        </div>
      </details>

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

/** A label + control + one-line guide, wired with `htmlFor` / `aria-describedby`. */
function Field({
  label,
  hint,
  children,
}: {
  readonly label: string;
  readonly hint?: string;
  readonly children: (id: string, hintId: string | undefined) => ReactNode;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="text-sm">
      <label htmlFor={id} className="ed-label">
        {label}
      </label>
      {children(id, hintId)}
      {hint && (
        <p id={hintId} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

interface TextFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly hint?: string;
}

function TextField({ label, value, onChange, placeholder, hint }: TextFieldProps) {
  return (
    <Field label={label} hint={hint}>
      {(id, hintId) => (
        <input
          id={id}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-describedby={hintId}
          className="ed-input"
        />
      )}
    </Field>
  );
}

function TextAreaField({ rows, ...props }: TextFieldProps & { readonly rows: number }) {
  return (
    <Field label={props.label} hint={props.hint}>
      {(id, hintId) => (
        <textarea
          id={id}
          value={props.value}
          onChange={(event) => props.onChange(event.target.value)}
          placeholder={props.placeholder}
          rows={rows}
          aria-describedby={hintId}
          className="ed-input"
        />
      )}
    </Field>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly options: readonly (readonly [string, string])[];
  readonly hint?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      {(id, hintId) => (
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)} aria-describedby={hintId} className="ed-input">
          {options.map(([optionValue, optionLabel]) => (
            <option key={optionValue} value={optionValue}>
              {optionLabel}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
