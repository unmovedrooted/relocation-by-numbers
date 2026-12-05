"use client";

import { useState, type ReactNode } from "react";

/**
 * A collapsible section that opens by itself when it holds something the visitor should see, such as values from a shared link, and
 * never closes by itself: emptying the last field while typing must not snap it shut.
 */
export default function Disclosure({ summary, startOpen = false, className, summaryClassName = "cursor-pointer py-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100", children }: {
  summary: ReactNode;
  startOpen?: boolean;
  className?: string;
  summaryClassName?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);
  const [wanted, setWanted] = useState(startOpen);
  if (startOpen && !wanted) {
    setWanted(true);
    setOpen(true);
  }
  return (
    <details className={className} open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className={summaryClassName}>{summary}</summary>
      {children}
    </details>
  );
}
