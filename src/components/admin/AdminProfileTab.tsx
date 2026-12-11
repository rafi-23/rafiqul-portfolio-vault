"use client";

import { useEffect, useState } from "react";
import type { ContactLink, RoleTrack } from "@/types/profile";
import type { CoreSectionId, HeroSettings, ProfileOverrides, SectionSetting } from "@/types/adminStore";
import { hostLabel, normalizeRating, normalizeUrl, optionalText, type CleanResult } from "@/lib/adminDefaults";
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

/**
 * Blank fields are dropped so the server-side schema (min length 1) never
 * sees `""`; the hero is saved as a full replace, so dropping a field
 * clears it (= the built-in default). A loose rating ("4/5", "★★★★") or a
 * bare-domain portrait URL is normalized instead of blocking the save.
 */
function formToHero(form: HeroForm): CleanResult<HeroSettings> {
  const rating = normalizeRating(form.rating);
  const portrait = normalizeUrl(form.portraitUrl, "Portrait image");
  return {
    value: {
      greeting: optionalText(form.greeting)?.slice(0, 40),
      role: optionalText(form.role)?.slice(0, 120),
      portraitUrl: portrait.value,
      quote: optionalText(form.quote)?.slice(0, 280),
      rating: rating.value,
      ratingLabel: optionalText(form.ratingLabel)?.slice(0, 80),
      statValue: optionalText(form.statValue)?.slice(0, 24),
      statLabel: optionalText(form.statLabel)?.slice(0, 80),
    },
    notices: [...rating.notices, ...portrait.notices],
  };
}

/** Drops blank contact rows, fixes up URLs, and labels unnamed links by their host. */
function cleanContactLinks(links: readonly ContactLink[]): CleanResult<ContactLink[]> {
  const notices: string[] = [];
  const value = links.flatMap((link, index) => {
    const url = normalizeUrl(link.url, `Contact link ${index + 1}`, { allowedProtocols: ["https:", "mailto:", "tel:"] });
    notices.push(...url.notices);
    if (!url.value) {
      return [];
    }
    const label = optionalText(link.label) ?? hostLabel(url.value) ?? "Link";
    return [{ ...link, label, url: url.value }];
  });
  return { value, notices };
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
  const [baseTracks, setBaseTracks] = useState<RoleTrack[]>([]);
  const [notices, setNotices] = useState<readonly string[]>([]);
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
        setBaseTracks([...(profileBody.baseTracks ?? [])]);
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
    setNotices([]);
    // Nothing here blocks a save: blank text overrides are omitted (blank =
    // "use the default"), loose values are normalized, and anything that
    // can't be made safe is left out and listed as a notice.
    const optional = optionalText;
    const heroResult = formToHero(hero);
    const contactResult = cleanContactLinks(contactLinks);
    const cleanTracks = tracks.map((track) => {
      const base = baseTracks.find((candidate) => candidate.id === track.id);
      return {
        ...track,
        label: optionalText(track.label) ?? base?.label ?? track.id,
        description: optionalText(track.description) ?? base?.description ?? track.id,
      };
    });
    try {
      const profileResponse = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headline: optional(headline),
          summary: optional(summary),
          location: optional(location),
          contactLinks: contactResult.value,
          tracks: cleanTracks,
          hero: heroResult.value,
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

      setContactLinks(contactResult.value);
      setTracks(cleanTracks);
      setNotices([...heroResult.notices, ...contactResult.notices]);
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
              type="text"
              inputMode="decimal"
              placeholder="4.5, 4/5 or ★★★★"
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
              placeholder="Track name (blank = default)"
              aria-label={`${track.id} track name`}
              className="ed-input ed-input-sm"
            />
            <input
              value={track.description}
              onChange={(event) => updateTrack(track.id, { description: event.target.value })}
              placeholder="One-line description (blank = default)"
              aria-label={`${track.id} track description`}
              className="ed-input ed-input-sm"
            />
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h3 className="font-serif text-xl text-foreground">Contact links</h3>
        <p className="text-sm text-muted">
          Optional. Paste a site, an email address or a phone link — “https://” or “mailto:” is added for you, a blank
          label uses the site name, and rows without a link are skipped.
        </p>
        {contactLinks.map((link, index) => (
          <div key={link.id} className="flex flex-wrap items-center gap-2">
            <input
              value={link.label}
              onChange={(event) => updateContactLink(index, { label: event.target.value })}
              placeholder="Label (optional)"
              aria-label={`Contact link ${index + 1} label`}
              className="ed-input ed-input-sm w-28"
            />
            <input
              value={link.url}
              onChange={(event) => updateContactLink(index, { url: event.target.value })}
              placeholder="linkedin.com/in/you or you@mail.com"
              aria-label={`Contact link ${index + 1} URL`}
              className="ed-input ed-input-sm flex-1"
            />
            <select
              value={link.kind}
              onChange={(event) => updateContactLink(index, { kind: event.target.value as ContactLink["kind"] })}
              aria-label={`Contact link ${index + 1} type`}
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
      {status === "saved" && (
        <div role="status" className="text-sm text-muted">
          <p>Saved.</p>
          {notices.length > 0 && (
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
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
