"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PlanReadiness from "./PlanReadiness";
import { downloadPdfReport } from "../lib/pdfExport";
import { PLAN_KEYS, PLAN_SECTIONS, PLAN_STORAGE_KEY, SAVED_DATA_KEYS, movingMismatch, nextStepLink, parsePlan, planTotals, type Plan, type PlanKey } from "../lib/relocationPlan";

const cardCls = "rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800";
const button = "inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800";
const money = (n: number) => `${n < 0 ? "-" : ""}${Math.abs(n).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, minimumFractionDigits: 0 })}`;

const INVITES: Record<PlanKey, string> = {
  job: "Is the offer worth it, after taxes and cost of living?",
  move: "What will the move itself cost?",
  closing: "How much cash does it take to buy there?",
  fixer: "Looking at a house that needs work instead?",
};

export default function RelocationPlanView() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [deleted, setDeleted] = useState<"idle" | "done" | "error">("idle");
  useEffect(() => {
    let stored: string | null = null;
    try { stored = window.localStorage.getItem(PLAN_STORAGE_KEY); } catch { /* storage unavailable */ }
    setPlan(parsePlan(stored));
  }, []);

  if (plan === null) return <p className="text-sm text-slate-500 dark:text-slate-400">Loading your plan.</p>;

  const write = (next: Plan) => {
    setPlan(next);
    try { window.localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };
  const remove = (key: PlanKey) => { const next = { ...plan }; delete next[key]; write(next); };
  const totals = planTotals(plan);
  const mismatch = movingMismatch(plan);
  const deleteAll = () => {
    if (!window.confirm("Delete your plan, your kept job offers and your saved scenarios from this browser? This cannot be undone.")) return;
    try {
      for (const key of SAVED_DATA_KEYS) window.localStorage.removeItem(key);
      setPlan({});
      setDeleted("done");
    } catch {
      setDeleted("error");
    }
  };
  const saved = PLAN_KEYS.filter((k) => plan[k]);
  const hasCosts = totals.cashNeeded > 0;
  const exportPdf = () =>
    downloadPdfReport({
      filename: "relocation-plan",
      title: "My Relocation Plan",
      subtitle: "Results saved from relocationbynumbers.com",
      rows: [
        ...totals.parts.map((p) => ({ Metric: p.label, Value: money(p.amount) })),
        ...(hasCosts ? [{ Metric: "Cash needed after one-time money (negative means money beyond costs)", Value: money(totals.netCash) }] : []),
        ...(totals.monthlyChange === null ? [] : [{ Metric: "Change in money to spend each month", Value: money(totals.monthlyChange) }]),
        ...saved.flatMap((k) => [{ Metric: PLAN_SECTIONS[k].name, Value: `Saved ${plan[k]!.savedOn}` }, ...plan[k]!.figures.map((f) => ({ Metric: f.label, Value: f.value }))]),
      ],
      footerNote: "Planning estimates only, not financial, tax or legal advice.",
    });

  return (
    <div className="space-y-4">
      {saved.length > 0 && (
        <section aria-labelledby="totals-heading" className={cardCls}>
          <h2 id="totals-heading" className="text-sm font-semibold text-slate-900 dark:text-white">What it adds up to</h2>
          <dl className="mt-3 grid grid-cols-2 gap-4">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">{hasCosts && totals.netCash < 0 ? "Employer money beyond your costs" : "Cash needed after one-time money"}</dt>
              <dd className={`font-bold text-slate-900 dark:text-white ${hasCosts ? "text-2xl" : "text-base"}`}>{hasCosts ? money(Math.abs(totals.netCash)) : "Add the move or a home"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Money to spend each month</dt>
              <dd className={`text-2xl font-bold ${totals.monthlyChange === null ? "text-slate-900 dark:text-white" : totals.monthlyChange >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>{totals.monthlyChange === null ? "Add a job offer" : `${totals.monthlyChange >= 0 ? "+" : ""}${money(totals.monthlyChange)}`}</dd>
            </div>
          </dl>
          {totals.parts.length > 0 && (
            <ul className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
              {totals.parts.map((p) => <li key={p.label} className="flex justify-between gap-3"><span>{p.label}</span><span className="whitespace-nowrap font-semibold">{money(p.amount)}</span></li>)}
            </ul>
          )}
          <div className="mt-3 space-y-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            {mismatch && <p className="font-medium text-amber-700 dark:text-amber-300">The job offer assumed a moving cost of {money(mismatch.assumed)}, but your saved move comes to {money(mismatch.estimate)}. <Link href={mismatch.url} className="underline underline-offset-2">Rework the offer with {money(mismatch.estimate)}</Link>, then update the plan.</p>}
            {totals.home && !plan.move && <p className="font-medium text-amber-700 dark:text-amber-300">The move itself is not in this plan yet.</p>}
            {totals.twoHomes && <p className="font-medium text-amber-700 dark:text-amber-300">You saved both a purchase and a fixer-upper. Only the purchase is counted; remove one to compare.</p>}
            {totals.monthlyChange !== null && totals.home && <p>The monthly figure comes from the job offer, which uses rent for housing. If you buy, check the mortgage payment against that rent.</p>}
            <p>Money from an employer may arrive after you need it, and may have to be repaid if you leave early. Each result is as of the day you saved it.</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={button} onClick={exportPdf}>Export PDF</button>
            <button type="button" className={button} onClick={() => { if (window.confirm("Remove everything from your plan?")) write({}); }}>Clear plan</button>
          </div>
        </section>
      )}

      {hasCosts && <PlanReadiness cashNeeded={totals.cashNeeded} cashIn={totals.cashIn} />}

      {PLAN_KEYS.map((key) => {
        const e = plan[key];
        return (
          <section key={key} aria-labelledby={`${key}-heading`} className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id={`${key}-heading`} className="text-sm font-semibold text-slate-900 dark:text-white">{PLAN_SECTIONS[key].name}</h2>
              {e && <span className="text-xs text-slate-500 dark:text-slate-400">Saved {e.savedOn}</span>}
            </div>
            {e ? (
              <>
                <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-300">{e.headline}</p>
                <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
                  {e.figures.map((f) => <div key={f.label} className="flex justify-between gap-3 sm:block"><dt className="text-slate-500 dark:text-slate-400">{f.label}</dt><dd className="font-semibold text-slate-900 dark:text-white">{f.value}</dd></div>)}
                </dl>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={e.url} className={button}>Open and edit</Link>
                  <button type="button" className={button} onClick={() => remove(key)}>Remove</button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{INVITES[key]}</p>
                <Link href={nextStepLink(key, plan)} className={`mt-3 ${button}`}>Work it out →</Link>
              </>
            )}
          </section>
        );
      })}

      <div className="text-xs leading-5 text-slate-500 dark:text-slate-400">
        <p>Your plan, kept job offers and saved scenarios live only in this browser.</p>
        <button type="button" className={`mt-2 ${button}`} onClick={deleteAll}>Delete everything saved in this browser</button>
        <p role="status" className="mt-1">{deleted === "done" ? "Deleted." : deleted === "error" ? "This browser would not allow it. Clear the site's data in your browser settings." : ""}</p>
      </div>
    </div>
  );
}
