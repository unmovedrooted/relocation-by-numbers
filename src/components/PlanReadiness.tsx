"use client";

import { useState } from "react";
import { readiness } from "../lib/closingReadiness";
import { monthsText } from "./ClosingReadiness";

/** Whether savings cover everything in the plan. The figures stay in this page's memory and are not saved. */

const cardCls = "rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800";
const labelCls = "mb-1 text-xs font-medium leading-4 text-slate-600 dark:text-slate-400";
const inputCls =
  "h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-cyan-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800";
const money = (n: number) => `${n < -0.5 ? "-" : ""}${Math.abs(n).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, minimumFractionDigits: 0 })}`;
const optional = (v: string) => (v.trim() !== "" && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : null);

export default function PlanReadiness({ cashNeeded, cashIn }: { cashNeeded: number; cashIn: number }) {
  const [savings, setSavings] = useState("");
  const [essentials, setEssentials] = useState("");
  // Employer money often arrives after the bills, so the cushion is worked out without it.
  const r = readiness({ cashToClose: cashNeeded, savings: optional(savings), moving: 0, setup: 0, monthlyEssentials: optional(essentials) });
  const field = (label: string, value: string, set: (v: string) => void) => (
    <label className="flex flex-col justify-end text-sm">
      <div className={labelCls}>{label}</div>
      <input className={inputCls} type="number" inputMode="decimal" min="0" step="any" value={value} onChange={(e) => set(e.target.value)} placeholder="Not entered" />
    </label>
  );
  return (
    <section aria-labelledby="cover-heading" className={cardCls}>
      <h2 id="cover-heading" className="text-sm font-semibold text-slate-900 dark:text-white">Do your savings cover it?</h2>
      <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Optional, and not saved.</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {field("Savings you can use now ($)", savings, setSavings)}
        {field("Essential monthly expenses after the move ($)", essentials, setEssentials)}
      </div>
      <div aria-live="polite">
        {r && (
          <div className="mt-3 space-y-1 text-sm text-slate-700 dark:text-slate-300">
            <p>If you pay all {money(cashNeeded)} yourself, you would have <strong className="text-slate-900 dark:text-white">{money(r.remaining)}</strong> left{r.months !== null ? <>, about <strong className="text-slate-900 dark:text-white">{monthsText(r.months)}</strong> of essential expenses</> : ""}.</p>
            {r.band === "short" && <p className="font-semibold text-rose-700 dark:text-rose-300">Your savings would not cover it before any employer money arrives.</p>}
            {r.band === "thin" && <p className="font-semibold text-amber-700 dark:text-amber-300">That is a thin cushion: under 3 months of essentials.</p>}
            {cashIn > 0 && <p>With the employer&apos;s {money(cashIn)} once it arrives: {money(r.remaining + cashIn)}.</p>}
            <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">Check what the plan leaves out, such as repairs and furnishing if you did not count them. The 3 month mark is a planning guide, not a rule.</p>
          </div>
        )}
      </div>
    </section>
  );
}
