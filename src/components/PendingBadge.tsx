interface PendingBadgeProps {
  readonly className?: string;
}

/** Visible marker for data not yet confirmed against a source document — see SourceStatus in src/types/vault.ts. */
export function PendingBadge({ className }: PendingBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wide text-foreground/60 ${className ?? ""}`}
    >
      Pending verification
    </span>
  );
}
