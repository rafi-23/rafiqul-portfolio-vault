import { Calendar, FileBadge, FileText, Layers, Link as LinkIcon, Video as VideoIcon } from "lucide-react";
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

interface VaultCardProps {
  readonly entry: ExplorerEntry;
  readonly onSelect: (entry: VaultEntry) => void;
}

export function VaultCard({ entry, onSelect }: VaultCardProps) {
  const Icon = KIND_ICON[entry.kind];

  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      className="flex h-full flex-col rounded-lg border border-border bg-surface p-4 text-left transition-colors hover:border-accent"
    >
      <div className="flex items-center justify-between">
        <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
        <span className="font-mono text-[11px] uppercase tracking-wide text-foreground/50">{entry.kind}</span>
      </div>
      <p className="mt-2 font-semibold text-foreground">{entry.title}</p>
      <p className="mt-1 line-clamp-2 text-sm text-foreground/70">{entry.description}</p>
      {(entry.tags ?? []).length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {(entry.tags ?? []).slice(0, 3).map((tag) => (
            <span key={tag} className="rounded-full border border-border px-2 py-0.5 font-mono text-[11px] text-foreground/60">
              #{tag}
            </span>
          ))}
        </div>
      )}
      {isPending(entry) && <PendingBadge className="mt-3 self-start" />}
    </button>
  );
}
