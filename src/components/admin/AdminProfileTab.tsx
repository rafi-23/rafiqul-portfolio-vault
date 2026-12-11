"use client";

import { useEffect, useState } from "react";
import type { ContactLink, RoleTrack } from "@/types/profile";
import type { CoreSectionId, HeroSettings, ProfileOverrides, SectionSetting } from "@/types/adminStore";
import { AdminFileUploadField } from "./AdminFileUploadField";

/** Form-state mirror of `HeroSettings`: every field a string, blank = unset. */
type HeroForm = Record<keyof HeroSettings, string>;

const EMPTY_HERO_FORM: HeroForm = {
  greeting: "",
  role: "",
  portraitUrl: "",
  quote: "",
  rating: "",
  ratingLabel: "",
  statValue: "",
  statLabel: "",
};

function heroToForm(hero: HeroSettings | undefined): HeroForm {
  if (!hero) {
    return EMPTY_HERO_FORM;
  }
  return {
    greeting: hero.greeting ?? "",
    role: hero.role ?? "",
    portraitUrl: hero.portraitUrl ?? "",
    quote: hero.quote ?? "",
    rating: hero.rating === undefined ? "" : String(hero.rating),
    ratingLabel: hero.ratingLabel ?? "",
    statValue: hero.statValue ?? "",
    statLabel: hero.statLabel ?? "",
  };
}

/** Blank fields are dropped so the server-side schema (min length 1) never sees `""`; the hero is saved as a full replace, so dropping a field clears it. */
function formToHero(form: HeroForm): HeroSettings {
  const text = (value: string): string | undefined => (value.trim() === "" ? undefined : value.trim());
  const ratingText = form.rating.trim();
  return {
    greeting: text(form.greeting),
    role: text(form.role),
    portraitUrl: text(form.portraitUrl),
    quote: text(form.quote),
    rating: ratingText === "" ? undefined : Number(ratingText),
    ratingLabel: text(form.ratingLabel),
    statValue: text(form.statValue),
    statLabel: text(form.statLabel),
  };
}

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
  const [hero, setHero] = useState<HeroForm>(EMPTY_HERO_FORM);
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
        setHero(heroToForm(profileBody.profileOverrides.hero));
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

  function updateHero(field: keyof HeroForm, value: string): void {
    setHero((current) => ({ ...current, [field]: value }));
  }

  async function handleSave(): Promise<void> {
    setStatus("saving");
    setError(null);
    const rating = hero.rating.trim();
    if (rating !== "" && (!Number.isFinite(Number(rating)) || Number(rating) < 0 || Number(rating) > 5)) {
      setError("Hero rating must be a number from 0 to 5.");
      setStatus("error");
      return;
    }
    // Blank text overrides are omitted (JSON drops `undefined`) rather than
    // sent as "", which the schema rejects — blank means "use the default".
    const optional = (value: string): string | undefined => (value.trim() === "" ? undefined : value);
    try {
      const profileResponse = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headline: optional(headline),
          summary: optional(summary),
          location: optional(location),
          contactLinks,
          tracks,
          hero: formToHero(hero),
        }),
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
        <label className="block text-sm">
          <span className="ed-label">Summary (leave blank to use the default)</span>
          <textarea
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            rows={3}
            className="ed-input mt-1"
          />
        </label>
        <LabeledField label="Location (leave blank to use the default)" value={location} onChange={setLocation} />
      </div>

      <div className="ed-panel space-y-4 p-5 sm:p-6">
        <div>
          <h3 className="font-serif text-xl text-foreground">Hero showcase</h3>
          <p className="mt-1 text-sm text-muted">
            The greeting pill, highlighted role, portrait, and the two callouts beside it. Leave a field blank to hide it
            (or, for the role, to fall back to the headline). Only enter ratings and figures you can stand behind.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <LabeledField label="Greeting pill (e.g. Hello!)" value={hero.greeting} onChange={(value) => updateHero("greeting", value)} />
          <LabeledField label="Highlighted role line" value={hero.role} onChange={(value) => updateHero("role", value)} />
        </div>
        <AdminFileUploadField
          label="Portrait photo (upload, /uploads/… path, or https URL)"
          value={hero.portraitUrl}
          onChange={(value) => updateHero("portraitUrl", value)}
          accept="image/png,image/jpeg,image/webp"
          placeholder="/uploads/portrait.jpg"
        />
        <div>
          <label className="block text-sm">
            <span className="ed-label">Left callout quote (blank = show the summary)</span>
            <textarea
              value={hero.quote}
              onChange={(event) => updateHero("quote", event.target.value)}
              rows={3}
              className="ed-input mt-1"
            />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="ed-label">Star rating (0–5, blank = hidden)</span>
            <input
              type="number"
              min={0}
              max={5}
              step={0.5}
              value={hero.rating}
              onChange={(event) => updateHero("rating", event.target.value)}
              className="ed-input mt-1"
            />
          </label>
          <LabeledField label="Rating caption" value={hero.ratingLabel} onChange={(value) => updateHero("ratingLabel", value)} />
          <LabeledField label="Milestone figure (e.g. 8+)" value={hero.statValue} onChange={(value) => updateHero("statValue", value)} />
          <LabeledField label="Milestone caption (e.g. Years experience)" value={hero.statLabel} onChange={(value) => updateHero("statLabel", value)} />
        </div>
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
