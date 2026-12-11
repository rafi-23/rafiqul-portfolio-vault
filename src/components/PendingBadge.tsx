interface PendingBadgeProps {
  readonly className?: string;
}

/** Visible marker for data not yet confirmed against a source document — see SourceStatus in src/types/vault.ts. */
export function PendingBadge({ className }: PendingBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[2px] border border-dashed border-rule px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted ${className ?? ""}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent/70" />
      Pending verification
    </span>
  );
}
