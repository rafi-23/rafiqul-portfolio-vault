import { z } from "zod";
import type { VaultEntry } from "@/types/vault";
import { getEntryYear, hasResource, isPending } from "./vaultQuery";

/** Query param that deep-links straight to an entry's proof viewer (`/?proof=<id>`). */
export const PROOF_PARAM = "proof";

/** Validates the `?proof=` value before it's used as a lookup key. */
export const proofIdSchema = z.string().trim().min(1).max(200);

export interface ProofMeta {
  /** e.g. "Event", "Document · certificate". */
  readonly typeLabel: string;
  /** Four-digit year, or `null` when the date is pending verification/unknown. */
  readonly year: number | null;
  /** Who issued / hosted / owns the artifact, with a kind-appropriate label. */
  readonly organization: { readonly label: string; readonly value: string } | null;
  /** The primary resource behind the entry — still passes through SafeLink (isSafeUrl) when rendered. */
  readonly resource: { readonly url: string; readonly label: string } | null;
}

const TYPE_LABEL: Record<VaultEntry["kind"], string> = {
  cv: "Curriculum vitae",
  project: "Project",
  video: "Recording",
  pdf: "Document",
  link: "Link",
  event: "Event",
  experience: "Experience",
  leadership: "Leadership",
  education: "Education",
  award: "Award",
};

function hostnameOf(url: string): string | null {
  try {
    const { hostname } = new URL(url);
    return hostname ? hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}

/** Kind-aware metadata for the proof viewer's header strip. Pure: no rendering, no URL checks. */
export function getProofMeta(entry: VaultEntry): ProofMeta {
  const meta = getKindMeta(entry);
  // An admin-entered "Place / Org" fills the organization slot when the
  // kind has none of its own; a placeholder resource is never offered.
  return {
    ...meta,
    organization: meta.organization ?? (entry.place ? { label: "Place / Org", value: entry.place } : null),
    resource: meta.resource && hasResource(meta.resource.url) ? meta.resource : null,
  };
}

function getKindMeta(entry: VaultEntry): ProofMeta {
  const pending = isPending(entry);
  const year = getEntryYear(entry);
  const base = { year };

  switch (entry.kind) {
    case "cv":
      return {
        ...base,
        typeLabel: `${TYPE_LABEL.cv} · ${entry.format.toUpperCase()}`,
        organization: { label: "Edition", value: `${entry.language} · v${entry.version}` },
        resource: pending ? null : { url: entry.fileUrl, label: "Open CV file" },
      };
    case "project": {
      const primary = entry.links.find((link) => link.kind === "live-demo") ?? entry.links[0];
      return {
        ...base,
        typeLabel: `${TYPE_LABEL.project} · ${entry.status}`,
        organization: entry.role ? { label: "Role", value: entry.role } : null,
        resource: primary ? { url: primary.url, label: primary.label } : null,
      };
    }
    case "video": {
      const platform = entry.provider === "youtube" ? "YouTube" : entry.provider === "vimeo" ? "Vimeo" : "Self-hosted";
      return {
        ...base,
        typeLabel: TYPE_LABEL.video,
        organization: { label: "Platform", value: platform },
        resource: pending ? null : { url: entry.url, label: `Watch on ${platform}` },
      };
    }
    case "pdf":
      return {
        ...base,
        typeLabel: `${TYPE_LABEL.pdf} · ${entry.category}`,
        organization: null,
        resource: pending ? null : { url: entry.fileUrl, label: "Open PDF" },
      };
    case "link": {
      const host = hostnameOf(entry.url);
      return {
        ...base,
        typeLabel: `${TYPE_LABEL.link} · ${entry.category}`,
        organization: host ? { label: "Source", value: host } : null,
        resource: { url: entry.url, label: "Open link" },
      };
    }
    case "event":
      return {
        ...base,
        typeLabel: `${TYPE_LABEL.event} · ${entry.role}`,
        organization: { label: "Event", value: entry.place && entry.place !== entry.eventName ? `${entry.eventName} · ${entry.place}` : entry.eventName },
        resource: entry.url ? { url: entry.url, label: "Event page" } : null,
      };
    case "experience":
      return {
        ...base,
        typeLabel: `${TYPE_LABEL.experience} · ${entry.employmentType}`,
        organization: { label: "Organization", value: entry.company },
        resource: entry.companyUrl ? { url: entry.companyUrl, label: "Organization site" } : null,
      };
    case "leadership":
      return {
        ...base,
        typeLabel: TYPE_LABEL.leadership,
        organization: { label: "Organization", value: entry.organization },
        resource: entry.organizationUrl ? { url: entry.organizationUrl, label: "Organization site" } : null,
      };
    case "education":
      return {
        ...base,
        typeLabel: `${TYPE_LABEL.education} · ${entry.degree}`,
        organization: { label: "Institution", value: entry.institution },
        resource: entry.institutionUrl ? { url: entry.institutionUrl, label: "Institution site" } : null,
      };
    case "award": {
      const url = entry.credentialUrl ?? entry.certificateFileUrl;
      return {
        ...base,
        typeLabel: TYPE_LABEL.award,
        organization: { label: "Issuer", value: entry.issuer },
        resource: url ? { url, label: "View credential" } : null,
      };
    }
  }
}

/** Absolute, shareable URL that reopens this entry's proof viewer. */
export function buildProofUrl(origin: string, pathname: string, entryId: string): string {
  const params = new URLSearchParams({ [PROOF_PARAM]: entryId });
  return `${origin}${pathname}?${params.toString()}`;
}
