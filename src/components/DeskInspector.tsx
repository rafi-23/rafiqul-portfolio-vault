"use client";

import { Check, ChevronDown, ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { flowSummary, stepCopyText, type InspectorFlow } from "@/data/inspectorFlows";
import { useCopyToClipboard } from "./useCopyToClipboard";

interface DeskInspectorProps {
  /** Desk name used in labels, e.g. "Tech Desk". */
  readonly deskName: string;
  /** Toggle button text, e.g. "Inspect QA & n8n flows". */
  readonly toggleLabel: string;
  readonly flows: readonly InspectorFlow[];
}

/**
 * A step-through drawer under a motion-stage desk: tabs pick a flow
 * (Playwright check / n8n workflow, or run-of-show / video cut), a stepper
 * walks its stages, and copy buttons hand over the current step or the
 * whole flow as plain text.
 *
 * Motion is limited to a short CSS rise on each newly shown step
 * (`sc-rise`), which globals.css removes under prefers-reduced-motion.
 */
export function DeskInspector({ deskName, toggleLabel, flows }: DeskInspectorProps) {
  const baseId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [open, setOpen] = useState(false);
  const [flowIndex, setFlowIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const { state: copyState, copiedKey, copy } = useCopyToClipboard();

  const flow = flows[flowIndex] ?? flows[0];
  if (!flow) {
    return null;
  }
  const step = flow.steps[stepIndex] ?? flow.steps[0];
  const lastStep = flow.steps.length - 1;
  const drawerId = `${baseId}-drawer`;
  const tabId = (index: number): string => `${baseId}-tab-${index}`;
  const panelId = `${baseId}-panel`;

  function selectFlow(index: number): void {
    setFlowIndex(index);
    setStepIndex(0);
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    const keys: Record<string, number> = {
      ArrowRight: (index + 1) % flows.length,
      ArrowLeft: (index - 1 + flows.length) % flows.length,
      Home: 0,
      End: flows.length - 1,
    };
    const next = keys[event.key];
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    selectFlow(next);
    tabRefs.current[next]?.focus();
  }

  const stepKey = `step-${flow.id}-${step.id}`;
  const flowKey = `flow-${flow.id}`;
  const status =
    copyState === "copied"
      ? copiedKey === flowKey
        ? `Copied the ${flow.label} ${flow.copyNoun}.`
        : `Copied the ${step.label} step.`
      : copyState === "failed"
        ? "Copy failed — select the text and copy it manually."
        : "";

  return (
    <div className="relative border-t border-white/10">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={drawerId}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-sm font-semibold text-white/90 transition-colors hover:bg-white/5 focus-visible:outline-offset-[-3px]"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="font-mono text-xs text-track">
            {open ? "▾" : "▸"}
          </span>
          <span className="truncate">{toggleLabel}</span>
        </span>
        <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>

      <div id={drawerId} hidden={!open} className="border-t border-white/10 bg-black/30 px-5 pb-5 pt-4">
        <div role="tablist" aria-label={`${deskName} flows`} className="flex flex-wrap gap-1.5">
          {flows.map((candidate, index) => {
            const selected = index === flowIndex;
            return (
              <button
                key={candidate.id}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                id={tabId(index)}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={panelId}
                tabIndex={selected ? 0 : -1}
                onClick={() => selectFlow(index)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  selected ? "bg-track text-brand-foreground" : "border border-white/15 text-white/75 hover:border-track hover:text-white"
                }`}
              >
                {candidate.label}
              </button>
            );
          })}
          <span className="ml-auto self-center rounded-full border border-white/10 px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-wider text-white/50">
            Sample
          </span>
        </div>

        <div id={panelId} role="tabpanel" aria-labelledby={tabId(flowIndex)} className="mt-4 min-w-0">
          <p className="text-sm text-white/65">{flow.intro}</p>

          <ol aria-label={`${flow.label} stages`} className="mt-4 grid grid-cols-1 gap-1.5 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
            {flow.steps.map((candidate, index) => {
              const current = index === stepIndex;
              const done = index < stepIndex;
              return (
                <li key={candidate.id} className="min-w-0">
                  <button
                    type="button"
                    aria-current={current ? "step" : undefined}
                    onClick={() => setStepIndex(index)}
                    className={`flex w-full min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                      current
                        ? "border-track bg-track/15 text-white"
                        : done
                          ? "border-white/15 text-white/80 hover:border-track"
                          : "border-white/10 text-white/55 hover:border-white/30 hover:text-white/80"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[0.625rem] ${
                        current ? "bg-track text-brand-foreground" : done ? "bg-white/15 text-white" : "border border-white/20"
                      }`}
                    >
                      {done ? "✓" : index + 1}
                    </span>
                    <span className="truncate">{candidate.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Re-keyed per step so the short CSS rise replays; static under reduced motion. */}
          <div key={stepKey} className="sc-rise mt-4 rounded-2xl border border-white/10 bg-black/40 p-4">
            <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-track">
              Stage {stepIndex + 1} / {flow.steps.length} · {step.label}
            </p>
            <h3 className="mt-1 text-base font-bold tracking-tight text-white">{step.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-white/70">{step.detail}</p>
            <ul className="mt-3 space-y-1">
              {step.checks.map((check) => (
                <li key={check} className="flex gap-2 text-sm text-white/80">
                  <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-track" />
                  <span>{check}</span>
                </li>
              ))}
            </ul>
            <pre
              tabIndex={0}
              aria-label={`${step.label} snippet`}
              className="mt-3 max-w-full overflow-x-auto rounded-xl border border-white/10 bg-black/60 p-3 font-mono text-[0.6875rem] leading-relaxed text-white/85 focus-visible:outline-offset-2"
            >
              <code>{step.snippet}</code>
            </pre>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStepIndex((index) => Math.max(0, index - 1))}
              disabled={stepIndex === 0}
              aria-label="Previous stage"
              className="grid h-9 w-9 place-items-center rounded-full border border-white/15 text-white transition-colors hover:border-track disabled:opacity-35"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setStepIndex((index) => Math.min(lastStep, index + 1))}
              disabled={stepIndex === lastStep}
              aria-label="Next stage"
              className="grid h-9 w-9 place-items-center rounded-full border border-white/15 text-white transition-colors hover:border-track disabled:opacity-35"
            >
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
            <span className="ml-auto" />
            <CopyButton
              label={`Copy ${step.label.toLowerCase()} step`}
              copied={copyState === "copied" && copiedKey === stepKey}
              onCopy={() => void copy(stepCopyText(flow, step), stepKey)}
            />
            <CopyButton
              label={`Copy ${flow.copyNoun}`}
              copied={copyState === "copied" && copiedKey === flowKey}
              onCopy={() => void copy(flowSummary(flow), flowKey)}
              primary
            />
          </div>
          <p role="status" aria-live="polite" className="mt-2 min-h-[1.25rem] text-xs text-track">
            {status}
          </p>
        </div>
      </div>
    </div>
  );
}

function CopyButton({
  label,
  copied,
  onCopy,
  primary = false,
}: {
  readonly label: string;
  readonly copied: boolean;
  readonly onCopy: () => void;
  readonly primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onCopy}
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-colors ${
        primary ? "bg-track text-brand-foreground hover:brightness-110" : "border border-white/15 text-white hover:border-track"
      }`}
    >
      {copied ? <Check aria-hidden="true" className="h-3.5 w-3.5" /> : <Copy aria-hidden="true" className="h-3.5 w-3.5" />}
      {copied ? "Copied" : label}
    </button>
  );
}
