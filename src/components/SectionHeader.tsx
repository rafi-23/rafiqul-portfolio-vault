import type { ReactNode } from "react";

interface SectionHeaderProps {
  /** Id applied to the heading so the parent `<section aria-labelledby>` resolves. */
  readonly id: string;
  /** Short mono label shown beside the § index (e.g. "Archive", "Record"). */
  readonly eyebrow: string;
  readonly title: string;
  readonly lede?: ReactNode;
  /** Optional right-aligned slot (a count, a filter summary). */
  readonly aside?: ReactNode;
}

/**
 * The editorial section masthead used by every numbered section. The
 * "§ 01" index comes from a CSS counter (`.ed-section-index` in
 * globals.css), so it always matches the rendered, admin-configured order.
 */
export function SectionHeader({ id, eyebrow, title, lede, aside }: SectionHeaderProps) {
  return (
    <header className="ed-section-head">
      <p className="ed-section-index">
        <span aria-hidden="true" className="h-px w-6 bg-rule" />
        <span>{eyebrow}</span>
      </p>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h2 id={id} className="ed-title">
            {title}
          </h2>
          {lede && <p className="ed-lede mt-4">{lede}</p>}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </header>
  );
}
