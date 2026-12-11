"use client";

import { useEffect, useState } from "react";
import type { ContactLink, RoleTrack } from "@/types/profile";
import type { CoreSectionId, ProfileOverrides, SectionSetting } from "@/types/adminStore";

const CORE_SECTION_LABELS: Record<CoreSectionId, string> = {
  hero: "Hero",
  cvs: "CVs",
  career: "Experience & Leadership",
  "education-awards": "Education & Awards",
  "vault-explorer": "Work & Evidence Vault",
  contact: "Contact & Collaboration",
};

function isCore(setting: SectionSetting): setting is SectionSetting & { kind: "core"; id: CoreSectionId } {
  return setting.kind === "core";
}

export function AdminProfileTab() {
  const [headline, setHeadline] = useState("");
  const [summary, setSummary] = useState("");
  const [location, setLocation] = useState("");
  const [contactLinks, setContactLinks] = useState<ContactLink[]>([]);
  const [tracks, setTracks] = useState<RoleTrack[]>([]);
  const [allSettings, setAllSettings] = useState<SectionSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const [profileRes, sectionsRes] = await Promise.all([
        fetch("/api/admin/profile"),
        fetch("/api/admin/section-settings"),
      ]);
      const profileBody = (await profileRes.json()) as {
        ok: boolean;
        profileOverrides?: ProfileOverrides;
        baseTracks?: RoleTrack[];
      };
      const sectionsBody = (await sectionsRes.json()) as { ok: boolean; sectionSettings?: SectionSetting[] };

      if (profileBody.ok && profileBody.profileOverrides) {
        setHeadline(profileBody.profileOverrides.headline ?? "");
        setSummary(profileBody.profileOverrides.summary ?? "");
        setLocation(profileBody.profileOverrides.location ?? "");
        setContactLinks([...(profileBody.profileOverrides.contactLinks ?? [])]);
        setTracks([...(profileBody.profileOverrides.tracks ?? profileBody.baseTracks ?? [])]);
      }
      if (sectionsBody.ok && sectionsBody.sectionSettings) {
        setAllSettings(sectionsBody.sectionSettings);
      }
      setLoading(false);
    })();
  }, []);

  const coreSettings = [...allSettings].filter(isCore).sort((a, b) => a.order - b.order);

  function moveCoreSection(id: CoreSectionId, direction: -1 | 1): void {
    const ordered = coreSettings;
    const index = ordered.findIndex((setting) => setting.id === id);
    const targetIndex = index + direction;
    if (index === -1 || targetIndex < 0 || targetIndex >= ordered.length) {
      return;
    }
    const reordered = [...ordered];
    [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
    const renumbered = reordered.map((setting, position) => ({ ...setting, order: position }));
    const custom = allSettings.filter((setting) => setting.kind === "custom");
    setAllSettings([...renumbered, ...custom]);
  }

  function toggleCoreVisible(id: CoreSectionId): void {
    setAllSettings(
      allSettings.map((setting) => (setting.kind === "core" && setting.id === id ? { ...setting, visible: !setting.visible } : setting)),
    );
  }

  function addContactLink(): void {
    setContactLinks([...contactLinks, { id: `contact-${Date.now()}`, label: "", url: "", kind: "social" }]);
  }

  function updateContactLink(index: number, patch: Partial<ContactLink>): void {
    setContactLinks(contactLinks.map((link, i) => (i === index ? { ...link, ...patch } : link)));
  }

  function removeContactLink(index: number): void {
    setContactLinks(contactLinks.filter((_, i) => i !== index));
  }

  /** Track `id`s are fixed (see `TrackId` in src/types/shared.ts) — only label/description are editable. */
  function updateTrack(id: RoleTrack["id"], patch: Partial<Pick<RoleTrack, "label" | "description">>): void {
    setTracks(tracks.map((track) => (track.id === id ? { ...track, ...patch } : track)));
  }

  async function handleSave(): Promise<void> {
    setStatus("saving");
    setError(null);
    try {
      const profileResponse = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ headline, summary, location, contactLinks, tracks }),
      });
      const profileBody = (await profileResponse.json()) as { ok: boolean; error?: string };
      if (!profileResponse.ok || !profileBody.ok) {
        setError(profileBody.error ?? "Failed to save profile.");
        setStatus("error");
        return;
      }

      const sectionsResponse = await fetch("/api/admin/section-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(allSettings),
      });
      const sectionsBody = (await sectionsResponse.json()) as { ok: boolean; error?: string };
      if (!sectionsResponse.ok || !sectionsBody.ok) {
        setError(sectionsBody.error ?? "Failed to save section order.");
        setStatus("error");
        return;
      }

      setStatus("saved");
    } catch {
      setError("Network error — please try again.");
      setStatus("error");
    }
  }

  if (loading) {
    return <p className="text-sm text-muted">Loading…</p>;
  }

  return (
    <div className="max-w-2xl space-y-8">
      <div className="space-y-4">
        <h3 className="font-serif text-xl text-foreground">Hero & profile</h3>
        <LabeledField label="Headline (leave blank to use the default)" value={headline} onChange={setHeadline} />
        <div>
          <label className="ed-label">Summary (leave blank to use the default)</label>
          <textarea
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            rows={3}
            className="ed-input mt-1"
          />
        </div>
        <LabeledField label="Location (leave blank to use the default)" value={location} onChange={setLocation} />
      </div>

      <div className="space-y-3">
        <h3 className="font-serif text-xl text-foreground">Role tracks</h3>
        <p className="text-sm text-muted">
          Edit the label and description shown for each track in the track switcher. Tracks themselves can&apos;t be
          added or removed here — vault entries reference these three fixed ids.
        </p>
        {tracks.map((track) => (
          <div key={track.id} className="ed-panel space-y-2 p-4">
            <p className="ed-eyebrow">{track.id}</p>
            <input
              value={track.label}
              onChange={(event) => updateTrack(track.id, { label: event.target.value })}
              placeholder="Label"
              className="ed-input ed-input-sm"
            />
            <input
              value={track.description}
              onChange={(event) => updateTrack(track.id, { description: event.target.value })}
              placeholder="Description"
              className="ed-input ed-input-sm"
            />
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h3 className="font-serif text-xl text-foreground">Contact links</h3>
        {contactLinks.map((link, index) => (
          <div key={link.id} className="flex flex-wrap items-center gap-2">
            <input
              value={link.label}
              onChange={(event) => updateContactLink(index, { label: event.target.value })}
              placeholder="Label"
              className="ed-input ed-input-sm w-28"
            />
            <input
              value={link.url}
              onChange={(event) => updateContactLink(index, { url: event.target.value })}
              placeholder="URL (https://, mailto:, or tel:)"
              className="ed-input ed-input-sm flex-1"
            />
            <select
              value={link.kind}
              onChange={(event) => updateContactLink(index, { kind: event.target.value as ContactLink["kind"] })}
              className="ed-input ed-input-sm"
            >
              {(["email", "phone", "social", "website"] as const).map((kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => removeContactLink(index)} className="ed-action">
              Remove
            </button>
          </div>
        ))}
        <button type="button" onClick={addContactLink} className="ed-btn ed-btn-sm w-full border-dashed">
          + Add contact link
        </button>
      </div>

      <div className="ed-panel space-y-4 p-5 sm:p-6">
        <h3 className="font-serif text-xl text-foreground">Core sections</h3>
        <ul className="ed-ledger border-y border-border">
          {coreSettings.map((setting, index) => (
            <li key={setting.id} className="flex items-center justify-between gap-3 py-3">
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input type="checkbox" checked={setting.visible} onChange={() => toggleCoreVisible(setting.id)} />
                {CORE_SECTION_LABELS[setting.id]}
              </label>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => moveCoreSection(setting.id, -1)}
                  aria-label={`Move ${CORE_SECTION_LABELS[setting.id]} up`}
                  className="ed-btn ed-btn-icon h-7 w-7 text-xs"
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={index === coreSettings.length - 1}
                  onClick={() => moveCoreSection(setting.id, 1)}
                  aria-label={`Move ${CORE_SECTION_LABELS[setting.id]} down`}
                  className="ed-btn ed-btn-icon h-7 w-7 text-xs"
                >
                  ↓
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {error && <p className="ed-error">{error}</p>}
      {status === "saved" && <p className="text-sm text-muted">Saved.</p>}

      <button
        type="button"
        onClick={handleSave}
        disabled={status === "saving"}
        className="ed-btn ed-btn-primary"
      >
        {status === "saving" ? "Saving…" : "Save changes"}
      </button>
    </div>
  );
}

function LabeledField({ label, value, onChange }: { readonly label: string; readonly value: string; readonly onChange: (value: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="ed-label">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="ed-input mt-1"
      />
    </label>
  );
}
