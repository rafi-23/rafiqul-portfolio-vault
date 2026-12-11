"use client";

import { useEffect, useState } from "react";
import type { CustomSection, CustomSectionEntry, SectionLayout, SectionSetting } from "@/types/adminStore";
import { AdminFileUploadField } from "./AdminFileUploadField";

const LAYOUTS: readonly SectionLayout[] = ["cards", "list", "timeline", "media-grid"];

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
    if (!newTitle.trim()) {
      setCreateError("Title is required.");
      return;
    }
    const response = await fetch("/api/admin/sections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTitle, subtitle: newSubtitle || undefined, layout: newLayout }),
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
    return <p className="text-sm text-foreground/60">Loading…</p>;
  }

  const orderedSections = [...sections].sort((a, b) => {
    const orderA = customSettings.find((setting) => setting.id === a.id)?.order ?? 0;
    const orderB = customSettings.find((setting) => setting.id === b.id)?.order ?? 0;
    return orderA - orderB;
  });

  return (
    <div className="max-w-3xl space-y-8">
      <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <h3 className="font-semibold text-foreground">New section</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
            placeholder="Title"
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground sm:col-span-1"
          />
          <input
            value={newSubtitle}
            onChange={(event) => setNewSubtitle(event.target.value)}
            placeholder="Subtitle (optional)"
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground sm:col-span-1"
          />
          <select
            value={newLayout}
            onChange={(event) => setNewLayout(event.target.value as SectionLayout)}
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {LAYOUTS.map((layout) => (
              <option key={layout} value={layout}>
                {layout}
              </option>
            ))}
          </select>
        </div>
        {createError && <p className="text-sm text-accent">{createError}</p>}
        <button type="button" onClick={handleCreate} className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground">
          Create section
        </button>
      </div>

      {orderedSections.map((section, index) => {
        const setting = customSettings.find((candidate) => candidate.id === section.id);
        return (
          <SectionEditor
            key={section.id}
            section={section}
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
  readonly visible: boolean;
  readonly canMoveUp: boolean;
  readonly canMoveDown: boolean;
  readonly onMove: (direction: -1 | 1) => void;
  readonly onToggleVisible: () => void;
  readonly onDelete: () => void;
  readonly onSaved: () => void;
}

function SectionEditor({ section, visible, canMoveUp, canMoveDown, onMove, onToggleVisible, onDelete, onSaved }: SectionEditorProps) {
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

  async function handleSave(): Promise<void> {
    setSaving(true);
    setError(null);
    const response = await fetch(`/api/admin/sections/${section.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, subtitle: subtitle || undefined, layout, entries }),
    });
    const body = (await response.json()) as { ok: boolean; error?: string };
    setSaving(false);
    if (!response.ok || !body.ok) {
      setError(body.error ?? "Failed to save.");
      return;
    }
    onSaved();
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button type="button" disabled={!canMoveUp} onClick={() => onMove(-1)} className="rounded border border-border px-2 py-1 text-xs disabled:opacity-40">
            ↑
          </button>
          <button type="button" disabled={!canMoveDown} onClick={() => onMove(1)} className="rounded border border-border px-2 py-1 text-xs disabled:opacity-40">
            ↓
          </button>
          <label className="flex items-center gap-1.5 text-sm text-foreground">
            <input type="checkbox" checked={visible} onChange={onToggleVisible} />
            Visible
          </label>
        </div>
        <button type="button" onClick={onDelete} className="text-xs text-foreground/60 hover:text-accent">
          Delete section
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <input value={title} onChange={(event) => setTitle(event.target.value)} className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground" />
        <input
          value={subtitle}
          onChange={(event) => setSubtitle(event.target.value)}
          placeholder="Subtitle"
          className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
        />
        <select
          value={layout}
          onChange={(event) => setLayout(event.target.value as SectionLayout)}
          className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
        >
          {LAYOUTS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <h4 className="font-mono text-xs uppercase tracking-wide text-foreground/60">Entries</h4>
        {entries.map((entry, index) => (
          <div key={entry.id} className="grid grid-cols-1 gap-2 rounded-md border border-border bg-background p-3 sm:grid-cols-6">
            <input
              value={entry.title}
              onChange={(event) => updateEntry(index, { title: event.target.value })}
              placeholder="Title"
              className="rounded-md border border-border bg-surface px-2 py-1 text-sm text-foreground sm:col-span-2"
            />
            <input
              value={entry.date ?? ""}
              onChange={(event) => updateEntry(index, { date: event.target.value || undefined })}
              placeholder="Date"
              className="rounded-md border border-border bg-surface px-2 py-1 text-sm text-foreground"
            />
            <input
              value={entry.url ?? ""}
              onChange={(event) => updateEntry(index, { url: event.target.value || undefined })}
              placeholder="URL"
              className="rounded-md border border-border bg-surface px-2 py-1 text-sm text-foreground"
            />
            <div className="flex items-center gap-2 sm:col-span-2">
              <input
                value={entry.videoUrl ?? ""}
                onChange={(event) => updateEntry(index, { videoUrl: event.target.value || undefined })}
                placeholder="Video URL"
                className="min-w-0 flex-1 rounded-md border border-border bg-surface px-2 py-1 text-sm text-foreground"
              />
              <button type="button" onClick={() => removeEntry(index)} className="text-xs text-foreground/60 hover:text-accent">
                ✕
              </button>
            </div>
            <div className="sm:col-span-6">
              <AdminFileUploadField
                label="PDF"
                value={entry.pdfUrl ?? ""}
                onChange={(value) => updateEntry(index, { pdfUrl: value || undefined })}
                accept="application/pdf"
                placeholder="PDF URL"
              />
            </div>
            <textarea
              value={entry.description ?? ""}
              onChange={(event) => updateEntry(index, { description: event.target.value || undefined })}
              placeholder="Description"
              rows={2}
              className="rounded-md border border-border bg-surface px-2 py-1 text-sm text-foreground sm:col-span-6"
            />
          </div>
        ))}
        <button type="button" onClick={() => setEntries([...entries, emptyEntry()])} className="text-sm text-accent">
          + Add entry
        </button>
      </div>

      {error && <p className="text-sm text-accent">{error}</p>}
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save section"}
      </button>
    </div>
  );
}
