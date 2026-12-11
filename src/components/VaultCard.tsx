import { ArrowUpRight, Calendar, FileBadge, FileText, Layers, Link as LinkIcon, Video as VideoIcon } from "lucide-react";
import { isPending, type ExplorerEntry } from "@/lib/vaultQuery";
import type { VaultEntry } from "@/types/vault";
import { PendingBadge } from "./PendingBadge";

const KIND_ICON = {
  cv: FileBadge,
  project: Layers,
  video: VideoIcon,
  pdf: FileText,
  link: LinkIcon,
  event: Calendar,
} as const;

const KIND_LABEL = {
  cv: "Curriculum vitae",
  project: "Project",
  video: "Video",
  pdf: "Document",
  link: "Link",
  event: "Event",
} as const;

/**
 * One expressive hue per record kind (icon badge only — graphics need 3:1,
 * and every 600 shade here clears that on both the ivory and dark canvas).
 */
const KIND_TONE = {
  cv: "bg-cyan-500/15 text-cyan-600",
  project: "bg-violet-500/15 text-violet-600",
  video: "bg-rose-500/15 text-rose-600",
  pdf: "bg-sky-500/15 text-sky-600",
  link: "bg-emerald-500/15 text-emerald-600",
  event: "bg-amber-500/20 text-amber-600",
} as const;

interface VaultCardProps {
  readonly entry: ExplorerEntry;
  readonly onSelect: (entry: VaultEntry) => void;
  /** 1-based catalogue number shown as "Nº 01"; omitted when not part of an indexed list. */
  readonly position?: number;
}

export function VaultCard({ entry, onSelect, position }: VaultCardProps) {
  const Icon = KIND_ICON[entry.kind];
  const tags = entry.tags ?? [];

  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      className="ed-card ed-card-interactive group flex h-full w-full flex-col p-5 text-left"
    >
      <span className="flex items-center justify-between gap-3 border-b border-border pb-3">
        <span className="ed-eyebrow flex items-center gap-2">
          <span className={`flex h-7 w-7 items-center justify-center rounded-full ${KIND_TONE[entry.kind]}`}>
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          {KIND_LABEL[entry.kind]}
        </span>
        {position !== undefined && <span className="ed-num">Nº {String(position).padStart(2, "0")}</span>}
      </span>

      <span className="mt-4 block font-serif text-[1.3125rem] leading-snug text-foreground text-balance">{entry.title}</span>
      <span className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{entry.description}</span>

      <span className="mt-auto flex items-end justify-between gap-3 pt-5">
        <span className="flex min-w-0 flex-wrap gap-1">
          {isPending(entry) && <PendingBadge />}
          {tags.slice(0, 3).map((tag) => (
            <span key={tag} className="ed-tag">
              {tag}
            </span>
          ))}
          {tags.length > 3 && <span className="ed-tag">+{tags.length - 3}</span>}
        </span>
        <ArrowUpRight
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
        />
      </span>
    </button>
  );
}
