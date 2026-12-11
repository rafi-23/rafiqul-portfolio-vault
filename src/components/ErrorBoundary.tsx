"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  readonly children: ReactNode;
  /** Shown in the fallback and the console log, e.g. a section id/title. */
  readonly label?: string;
}

interface ErrorBoundaryState {
  readonly error: Error | null;
}

/**
 * Isolates a render error to the section it happened in. Without this,
 * React 19 unmounts the entire tree on any uncaught error during render —
 * exactly the "blank page, no visible error" failure mode. Wrap each
 * independent section (not the whole app in one boundary) so one broken
 * section doesn't take the rest of the page down with it.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[ErrorBoundary${this.props.label ? `: ${this.props.label}` : ""}]`, error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div role="alert" className="mx-auto max-w-5xl px-6 py-10">
          <p className="font-mono text-xs uppercase tracking-wide text-accent">
            {this.props.label ? `${this.props.label} — ` : ""}Something went wrong
          </p>
          <p className="mt-1 text-sm text-foreground/70">
            This section couldn&apos;t be displayed. The rest of the page is unaffected.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
