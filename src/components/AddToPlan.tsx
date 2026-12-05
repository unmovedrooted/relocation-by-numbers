"use client";

import Link from "next/link";
import { useState } from "react";
import { PLAN_STORAGE_KEY, parsePlan, type PlanEntry } from "../lib/relocationPlan";

/** Keeps this calculator's current result in "My Relocation Plan", in the visitor's own browser. */
export default function AddToPlan({ entry }: { entry: () => Omit<PlanEntry, "url" | "savedOn"> }) {
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const save = () => {
    try {
      const made = entry();
      const plan = parsePlan(window.localStorage.getItem(PLAN_STORAGE_KEY));
      plan[made.key] = { ...made, url: window.location.pathname + window.location.search, savedOn: new Date().toISOString().slice(0, 10) };
      window.localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan));
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-cyan-200 bg-cyan-50 p-4 text-sm dark:border-cyan-900/60 dark:bg-cyan-950/20">
      <button type="button" onClick={save} className="inline-flex items-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100">
        {status === "saved" ? "Update my relocation plan" : "Add to my relocation plan"}
      </button>
      <span className="text-slate-700 dark:text-slate-300" role="status">
        {status === "saved" ? <>Added. <Link href="/my-plan" className="font-semibold underline underline-offset-4 hover:no-underline">View my plan</Link></> : status === "error" ? "This browser would not save it." : <>Combine it with your other results. <Link href="/my-plan" className="underline underline-offset-4 hover:no-underline">My plan</Link></>}
      </span>
    </div>
  );
}
