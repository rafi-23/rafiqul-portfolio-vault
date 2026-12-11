/**
 * Section visibility/order normalization — the single source of truth
 * for "which sections exist, in what order, and which are shown".
 *
 * Stored `sectionSettings` can be incomplete: empty before anything was
 * ever saved, missing custom sections created after the last save, or
 * holding settings for sections since deleted. Both the public render
 * (`resolveProfileData`) and the admin API (`/api/admin/section-settings`)
 * run stored settings through `normalizeSectionSettings`, so the
 * dashboard always edits exactly the list the page renders, and a newly
 * created custom section can never be silently invisible.
 *
 * Pure and framework-agnostic.
 */

import type { CoreSectionId, CustomSection, SectionSetting } from "@/types/adminStore";

export const DEFAULT_CORE_SECTION_ORDER: readonly CoreSectionId[] = [
  "hero",
  "cvs",
  "career",
  "education-awards",
  "vault-explorer",
  "contact",
];

export function normalizeSectionSettings(
  stored: readonly SectionSetting[],
  customSections: readonly CustomSection[],
): SectionSetting[] {
  const customIds = new Set(customSections.map((section) => section.id));
  const seen = new Set<string>();
  const kept: SectionSetting[] = [];

  for (const setting of stored) {
    const key = `${setting.kind}:${setting.id}`;
    if (seen.has(key)) {
      continue; // drop duplicates — first one wins
    }
    if (setting.kind === "custom" && !customIds.has(setting.id)) {
      continue; // section was deleted
    }
    if (setting.kind === "core" && !DEFAULT_CORE_SECTION_ORDER.includes(setting.id)) {
      continue;
    }
    seen.add(key);
    kept.push(setting);
  }

  let nextOrder = kept.reduce((max, setting) => Math.max(max, setting.order), -1) + 1;

  for (const id of DEFAULT_CORE_SECTION_ORDER) {
    if (!seen.has(`core:${id}`)) {
      // Never-saved core sections keep their natural position when nothing
      // was stored at all; otherwise they're appended after what exists.
      const order = stored.length === 0 ? DEFAULT_CORE_SECTION_ORDER.indexOf(id) : nextOrder++;
      kept.push({ kind: "core", id, visible: true, order });
    }
  }
  if (stored.length === 0) {
    nextOrder = DEFAULT_CORE_SECTION_ORDER.length;
  }

  const unsettledCustom = customSections
    .filter((section) => !seen.has(`custom:${section.id}`))
    .sort((a, b) => a.order - b.order);
  for (const section of unsettledCustom) {
    kept.push({ kind: "custom", id: section.id, visible: section.visible, order: nextOrder++ });
  }

  return kept.sort((a, b) => a.order - b.order).map((setting, position) => ({ ...setting, order: position }));
}
