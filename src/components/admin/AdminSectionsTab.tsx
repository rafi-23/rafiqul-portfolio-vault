"use client";

import { useEffect, useId, useState } from "react";
import { cleanSectionEntry, optionalText } from "@/lib/adminDefaults";
import type { CustomSection, CustomSectionEntry, SectionLayout, SectionSetting } from "@/types/adminStore";
import { AdminFileUploadField } from "./AdminFileUploadField";

const LAYOUTS: readonly SectionLayout[] = ["cards", "list", "timeline", "media-grid"];

const LAYOUT_LABEL: Record<SectionLayout, string> = {
  cards: "Cards — a grid of work cards",
  list: "List — compact rows",
  timeline: "Timeline — ordered by year",
  "media-grid": "Media grid — PDFs & videos up front",
};

function emptyEntry(): CustomSectionEntry {
  return { id: `entry-${Date.now()}`, title: "" };
}

interface SectionsFetchResult {
  readonly sections: CustomSection[];
  readonly sectionSettings: SectionSetting[];
}

/** Pure fetch — no setState — so it's safe to call from an effect without tripping react-hooks/set-state-in-effect. */
async function fetchSectionsAndSettings(): Promise<SectionsFetchResult> {
  const [sectionsRes, settingsRes] = await Promise.all([
    fetch("/api/admin/sections"),
    fetch("/api/admin/section-settings"),
  ]);
  const sectionsBody = (await sectionsRes.json()) as { ok: boolean; sections?: CustomSection[] };
  const settingsBody = (await settingsRes.json()) as { ok: boolean; sectionSettings?: SectionSetting[] };
  return { sections: sectionsBody.sections ?? [], sectionSettings: settingsBody.sectionSettings ?? [] };
}

export function AdminSectionsTab() {
  const [sections, setSections] = useState<CustomSection[]>([]);
  const [settings, setSettings] = useState<SectionSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");
  const [newLayout, setNewLayout] = useState<SectionLayout>("cards");
  const [createError, setCreateError] = useState<string | null>(null);

  async function load(): Promise<void> {
    const result = await fetchSectionsAndSettings();
    setSections(result.sections);
    setSettings(result.sectionSettings);
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      const result = await fetchSectionsAndSettings();
      setSections(result.sections);
      setSettings(result.sectionSettings);
      setLoading(false);
    })();
  }, []);

  async function handleCreate(): Promise<void> {
    setCreateError(null);
    // Blank title → a numbered default, so creating never blocks.
    const title = optionalText(newTitle) ?? `Untitled section ${sections.length + 1}`;
    const response = await fetch("/api/admin/sections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, subtitle: optionalText(newSubtitle), layout: newLayout }),
    });
    const body = (await response.json()) as { ok: boolean; error?: string };
    if (!response.ok || !body.ok) {
      setCreateError(body.error ?? "Failed to create section.");
      return;
    }
    setNewTitle("");
    setNewSubtitle("");
    await load();
  }

  async function handleDeleteSection(id: string): Promise<void> {
    if (!window.confirm("Delete this section and all its entries?")) {
      return;
    }
    await fetch(`/api/admin/sections/${id}`, { method: "DELETE" });
    await load();
  }

  const customSettings = settings.filter((setting) => setting.kind === "custom");

  async function moveSection(id: string, direction: -1 | 1): Promise<void> {
    const ordered = [...customSettings].sort((a, b) => a.order - b.order);
    const index = ordered.findIndex((setting) => setting.id === id);
    const targetIndex = index + direction;
    if (index === -1 || targetIndex < 0 || targetIndex >= ordered.length) {
      return;
    }
    const reordered = [...ordered];
    [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
    const renumbered = reordered.map((setting, position) => ({ ...setting, order: position }));
    const core = settings.filter((setting) => setting.kind === "core");
    const updated = [...core, ...renumbered];
    setSettings(updated);
    await fetch("/api/admin/section-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    });
  }

  async function toggleVisible(id: string): Promise<void> {
    const updated = settings.map((setting) =>
      setting.kind === "custom" && setting.id === id ? { ...setting, visible: !setting.visible } : setting,
    );
    setSettings(updated);
    await fetch("/api/admin/section-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    });
  }

  if (loading) {
    return <p className="text-sm text-muted">Loading…</p>;
  }

  const orderedSections = [...sections].sort((a, b) => {
    const orderA = customSettings.find((setting) => setting.id === a.id)?.order ?? 0;
    const orderB = customSettings.find((setting) => setting.id === b.id)?.order ?? 0;
    return orderA - orderB;
  });

  return (
    <div className="space-y-8">
      <div className="ed-panel space-y-4 p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-serif text-xl text-foreground">New section</h3>
          <span className="ed-eyebrow">Draft</span>
        </div>
        <p className="text-sm text-muted">
          A section is a titled group of Custom Work Cards on the public page. Every box is optional — a blank title
          becomes “Untitled section”.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <GuidedInput label="Section title" value={newTitle} onChange={setNewTitle} placeholder="e.g. Campaign Videos" hint="Heading on the page." />
          <GuidedInput label="Subtitle" value={newSubtitle} onChange={setNewSubtitle} placeholder="e.g. Cuts edited for Airloom" hint="One line under the heading. Optional." />
          <LayoutSelect label="Layout" value={newLayout} onChange={setNewLayout} />
        </div>
        {createError && <p className="ed-error">{createError}</p>}
        <button type="button" onClick={handleCreate} className="ed-btn ed-btn-primary">
          Create section
        </button>
      </div>

      {orderedSections.map((section, index) => {
        const setting = customSettings.find((candidate) => candidate.id === section.id);
        return (
          <SectionEditor
            key={section.id}
            section={section}
            position={index + 1}
            visible={setting?.visible ?? true}
            canMoveUp={index > 0}
            canMoveDown={index < orderedSections.length - 1}
            onMove={(direction) => moveSection(section.id, direction)}
            onToggleVisible={() => toggleVisible(section.id)}
            onDelete={() => handleDeleteSection(section.id)}
            onSaved={load}
          />
        );
      })}
    </div>
  );
}

interface SectionEditorProps {
  readonly section: CustomSection;
  readonly position: number;
  readonly visible: boolean;
  readonly canMoveUp: boolean;
  readonly canMoveDown: boolean;
  readonly onMove: (direction: -1 | 1) => void;
  readonly onToggleVisible: () => void;
  readonly onDelete: () => void;
  readonly onSaved: () => void;
}

function SectionEditor({ section, position, visible, canMoveUp, canMoveDown, onMove, onToggleVisible, onDelete, onSaved }: SectionEditorProps) {
  const [title, setTitle] = useState(section.title);
  const [subtitle, setSubtitle] = useState(section.subtitle ?? "");
  const [layout, setLayout] = useState<SectionLayout>(section.layout);
  const [entries, setEntries] = useState<CustomSectionEntry[]>([...section.entries]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateEntry(index: number, patch: Partial<CustomSectionEntry>): void {
    setEntries(entries.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)));
  }

  function removeEntry(index: number): void {
    setEntries(entries.filter((_, i) => i !== index));
  }

  const [notices, setNotices] = useState<readonly string[] | null>(null);

  async function handleSave(): Promise<void> {
    setSaving(true);
    setError(null);
    setNotices(null);
    // Blank cards are dropped, blank titles defaulted, loose dates/links
    // normalized; unsafe links are left out and reported — never blocking.
    const cleaned = entries.map((entry, index) => cleanSectionEntry(entry, index + 1));
    const keptEntries = cleaned.flatMap((result) => (result.value ? [result.value] : []));
    const applied = cleaned.flatMap((result) => result.notices);
    const dropped = cleaned.length - keptEntries.length;
    if (dropped > 0) {
      applied.push(`${dropped} empty card${dropped === 1 ? " was" : "s were"} removed.`);
    }
    const cleanTitle = optionalText(title) ?? section.title;
    if (!optionalText(title)) {
      applied.push(`Section title was blank — kept “${section.title}”.`);
    }
    try {
      const response = await fetch(`/api/admin/sections/${section.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: cleanTitle, subtitle: optionalText(subtitle), layout, entries: keptEntries }),
      });
      const body = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !body.ok) {
        setError(body.error ?? "Failed to save.");
        return;
      }
      setEntries(keptEntries);
      setTitle(cleanTitle);
      setNotices(applied);
      onSaved();
    } catch {
      setError("Network error — nothing was saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={`ed-panel space-y-4 p-5 sm:p-6 ${visible ? "" : "border-dashed border-rule"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-baseline gap-3">
          <span className="ed-num text-accent">§ {String(position).padStart(2, "0")}</span>
          <span className="font-serif text-xl text-foreground">{section.title}</span>
          <span className="ed-tag">{section.layout}</span>
          {!visible && <span className="ed-eyebrow">Hidden</span>}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" disabled={!canMoveUp} onClick={() => onMove(-1)} aria-label={`Move "${section.title}" up`} className="ed-btn ed-btn-icon h-7 w-7 text-xs">
            ↑
          </button>
          <button type="button" disabled={!canMoveDown} onClick={() => onMove(1)} aria-label={`Move "${section.title}" down`} className="ed-btn ed-btn-icon h-7 w-7 text-xs">
            ↓
          </button>
          <label className="flex items-center gap-1.5 text-sm text-foreground">
            <input type="checkbox" checked={visible} onChange={onToggleVisible} />
            Visible
          </label>
          <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
          <button type="button" onClick={onDelete} className="ed-action">
            Delete
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <GuidedInput label="Section title" value={title} onChange={setTitle} placeholder={section.title} hint="Blank → keeps the current title." />
        <GuidedInput label="Subtitle" value={subtitle} onChange={setSubtitle} placeholder="Optional one-liner" hint="Optional." />
        <LayoutSelect label="Layout" value={layout} onChange={setLayout} />
      </div>

      <div className="space-y-2">
        <h4 className="ed-eyebrow flex items-baseline justify-between border-t border-border pt-4">
          <span>Entries</span>
          <span className="ed-num">{String(entries.length).padStart(2, "0")}</span>
        </h4>
        <p className="text-xs text-muted">
          Custom Work Cards — fill any boxes you like. Empty cards are removed on save; a card without a title is saved
          as “Untitled card”. Links get “https://” added automatically.
        </p>
        {entries.map((entry, index) => (
          <CardEditor
            key={entry.id}
            entry={entry}
            position={index + 1}
            onChange={(patch) => updateEntry(index, patch)}
            onRemove={() => removeEntry(index)}
          />
        ))}
        <button type="button" onClick={() => setEntries([...entries, emptyEntry()])} className="ed-btn ed-btn-sm w-full border-dashed">
          + Add card
        </button>
      </div>

      {error && <p className="ed-error">{error}</p>}
      {notices && (
        <div role="status" className="text-sm text-foreground">
          <p className="font-semibold">Section saved.</p>
          {notices.length > 0 && (
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted">
              {notices.map((notice) => (
                <li key={notice}>{notice}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="ed-btn ed-btn-primary"
      >
        {saving ? "Saving…" : "Save section"}
      </button>
    </div>
  );
}

function CardEditor({
  entry,
  position,
  onChange,
  onRemove,
}: {
  readonly entry: CustomSectionEntry;
  readonly position: number;
  readonly onChange: (patch: Partial<CustomSectionEntry>) => void;
  readonly onRemove: () => void;
}) {
  const optional = (value: string): string | undefined => (value === "" ? undefined : value);
  return (
    <fieldset className="grid grid-cols-1 gap-3 rounded-[2px] border border-border bg-background p-3 sm:grid-cols-6">
      <legend className="ed-eyebrow px-1">Card {position}</legend>
      <div className="sm:col-span-3">
        <GuidedInput label="Card title" value={entry.title} onChange={(value) => onChange({ title: value })} placeholder="e.g. Youth Summit recap" size="sm" />
      </div>
      <div className="sm:col-span-2">
        <GuidedInput label="Year" value={entry.date ?? ""} onChange={(value) => onChange({ date: optional(value) })} placeholder="2024 or 2024-05" size="sm" />
      </div>
      <div className="flex items-end justify-end sm:col-span-1">
        <button type="button" onClick={onRemove} aria-label={`Remove card ${position}`} className="ed-action pb-2">
          Remove
        </button>
      </div>
      <div className="sm:col-span-3">
        <GuidedInput label="Link" value={entry.url ?? ""} onChange={(value) => onChange({ url: optional(value) })} placeholder="example.com/article" size="sm" />
      </div>
      <div className="sm:col-span-3">
        <GuidedInput label="Video link" value={entry.videoUrl ?? ""} onChange={(value) => onChange({ videoUrl: optional(value) })} placeholder="youtube.com/watch?v=…" size="sm" />
      </div>
      <div className="sm:col-span-6">
        <AdminFileUploadField
          label="PDF"
          value={entry.pdfUrl ?? ""}
          onChange={(value) => onChange({ pdfUrl: optional(value) })}
          accept="application/pdf"
          placeholder="Upload a PDF or paste https://…"
        />
      </div>
      <div className="sm:col-span-4">
        <GuidedTextarea label="Short note" value={entry.description ?? ""} onChange={(value) => onChange({ description: optional(value) })} placeholder="One or two sentences about this work." />
      </div>
      <div className="sm:col-span-2">
        <GuidedInput
          label="Tags"
          value={(entry.tags ?? []).join(", ")}
          onChange={(value) => onChange({ tags: value.split(",").map((tag) => tag.trimStart()) })}
          placeholder="video, airloom"
          size="sm"
        />
      </div>
    </fieldset>
  );
}

function GuidedInput({
  label,
  value,
  onChange,
  placeholder,
  hint,
  size,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly hint?: string;
  readonly size?: "sm";
}) {
  const id = useId();
  return (
    <div className="text-sm">
      <label htmlFor={id} className="ed-label">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`ed-input ${size === "sm" ? "ed-input-sm" : ""}`}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

function GuidedTextarea({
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
  const id = useId();
  return (
    <div className="text-sm">
      <label htmlFor={id} className="ed-label">
        {label}
      </label>
      <textarea id={id} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} rows={2} className="ed-input ed-input-sm" />
    </div>
  );
}

function LayoutSelect({
  label,
  value,
  onChange,
}: {
  readonly label: string;
  readonly value: SectionLayout;
  readonly onChange: (value: SectionLayout) => void;
}) {
  const id = useId();
  return (
    <div className="text-sm">
      <label htmlFor={id} className="ed-label">
        {label}
      </label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value as SectionLayout)} className="ed-input">
        {LAYOUTS.map((option) => (
          <option key={option} value={option}>
            {LAYOUT_LABEL[option]}
          </option>
        ))}
      </select>
    </div>
  );
}
