"use client";

import { useEffect, useState } from "react";
import { LE_ROWS, asLoanEstimate, compareFiveYears, downPaymentRows, readiness, type LeKey, type ReadinessBand } from "../lib/closingReadiness";
import type { ClosingInputs, ClosingResult } from "../lib/closingCosts";
import { PLAN_STORAGE_KEY, parsePlan } from "../lib/relocationPlan";

/**
 * What the closing estimate means for a buyer: money left afterward, other down payments, and a check against a lender's Loan Estimate.
 * Savings, spending and lender figures stay in this page's memory: they are not put in the address, so a shared link never carries them.
 */

const cardCls = "rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800";
const headCls = "text-sm font-semibold text-slate-900 dark:text-slate-100";
const summaryCls = "cursor-pointer py-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100";
const noteCls = "text-xs leading-5 text-slate-500 dark:text-slate-400";
const labelCls = "mb-1 text-xs font-medium leading-4 text-slate-600 dark:text-slate-400";
const inputCls =
  "h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-cyan-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800";

const money = (n: number) => (!Number.isFinite(n) ? "n/a" : `${n < -0.5 ? "-" : ""}${Math.abs(n).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, minimumFractionDigits: 0 })}`);
const optional = (v: string) => {
  const x = Number(v);
  return v.trim() !== "" && Number.isFinite(x) && x >= 0 ? x : null;
};

function Money({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="flex flex-col justify-end text-sm">
      <div className={labelCls}>{label}</div>
      <input className={inputCls} type="number" inputMode="decimal" min="0" step="any" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? "Not entered"} />
    </label>
  );
}

export type ReadyFields = { savings: string; moving: string; setup: string; essentials: string };
export const BLANK_READY: ReadyFields = { savings: "", moving: "", setup: "", essentials: "" };

export function readinessOf(cashToClose: number, f: ReadyFields) {
  return readiness({ cashToClose, savings: optional(f.savings), moving: optional(f.moving), setup: optional(f.setup), monthlyEssentials: optional(f.essentials) });
}

export const monthsText = (months: number) => (months >= 24 ? "24 months or more" : `${(Math.floor(months * 10) / 10).toFixed(1)} months`);

const BANDS: Record<ReadinessBand, { text: string; cls: string }> = {
  short: { text: "Short: your savings would not cover these costs.", cls: "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200" },
  thin: { text: "Thin cushion: under 3 months of essentials left.", cls: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" },
  workable: { text: "Some cushion: 3 to 6 months of essentials left.", cls: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200" },
  strong: { text: "Stronger cushion: 6 months of essentials or more left.", cls: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" },
};

export function ReadinessCard({ cashToClose, fields, set, missingTax }: { cashToClose: number; fields: ReadyFields; set: (key: keyof ReadyFields, value: string) => void; missingTax: boolean }) {
  // The moving estimate the visitor kept in My Relocation Plan, offered rather than filled in.
  const [planMove, setPlanMove] = useState<number | null>(null);
  useEffect(() => {
    try {
      const cash = parsePlan(window.localStorage.getItem(PLAN_STORAGE_KEY)).move?.cashNeeded;
      // Storage exists only in the browser, so it is read after the page is on screen.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (cash !== undefined && cash > 0) setPlanMove(Math.round(cash));
    } catch {
      // Storage can be blocked; the field still works by hand.
    }
  }, []);
  const r = readinessOf(cashToClose, fields);
  return (
    <div className={cardCls}>
      <div className={headCls}>Can you comfortably afford to close?</div>
      <p className={`mt-1 ${noteCls}`}>Optional. These figures stay on this page and are left out of the link you share.</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Money label="Savings you can use now ($)" value={fields.savings} onChange={(v) => set("savings", v)} />
        <Money label="Essential monthly expenses after you move ($)" value={fields.essentials} onChange={(v) => set("essentials", v)} placeholder="Include the new house payment" />
        <Money label="Moving costs ($)" value={fields.moving} onChange={(v) => set("moving", v)} />
        <Money label="Repairs and furnishing right away ($)" value={fields.setup} onChange={(v) => set("setup", v)} />
      </div>
      {planMove !== null && fields.moving !== String(planMove) && (
        <button type="button" onClick={() => set("moving", String(planMove))} className="mt-2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
          Use {money(planMove)} from your saved move
        </button>
      )}
      <div aria-live="polite">
        {r === null ? (
          <p className={`mt-3 ${noteCls}`}>Enter your savings to see what would be left. Do not count money already paid toward the purchase, or retirement money you do not plan to touch.</p>
        ) : (
          <div className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
            <div className="flex justify-between gap-3"><span className="font-semibold text-slate-900 dark:text-slate-100">Left after closing{fields.moving || fields.setup ? " and moving in" : ""}</span><span className="text-lg font-bold text-slate-900 dark:text-slate-100">{money(r.remaining)}</span></div>
            {r.usedPct !== null && <div className="flex justify-between gap-3"><span>Share of your savings used</span><span className="font-semibold text-slate-900 dark:text-slate-100">{r.usedPct.toFixed(1)}%</span></div>}
            {r.months !== null && <div className="flex justify-between gap-3"><span>Essential expenses that covers</span><span className="font-semibold text-slate-900 dark:text-slate-100">{monthsText(r.months)}</span></div>}
            {r.band !== null && <p className={`rounded-lg px-3 py-2 text-sm font-semibold ${BANDS[r.band].cls}`}>{BANDS[r.band].text}</p>}
            {r.band === null && <p className={noteCls}>Enter your essential monthly expenses to see how many months that covers.</p>}
            {r.missing.length > 0 && <p className="text-xs leading-5 text-amber-700 dark:text-amber-300">Not subtracted because not entered: {r.missing.map((m) => (m === "moving" ? "moving costs" : "repairs and furnishing")).join(" and ")}. Enter 0 if there are none.</p>}
            {missingTax && <p className="text-xs leading-5 text-amber-700 dark:text-amber-300">Transfer taxes are not in cash to close yet, so less may be left than shown.</p>}
            <p className={noteCls}>The month bands are a common planning guide, not a lending rule or advice for your situation. Some lenders require reserves of their own.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function DownPaymentTable({ input, savings }: { input: ClosingInputs; savings: string }) {
  const rows = downPaymentRows(input);
  if (rows.length === 0) return null;
  const have = optional(savings);
  return (
    <details className={cardCls}>
      <summary className={summaryCls}>Compare down payments</summary>
      <table className="mt-3 w-full table-fixed text-xs text-slate-700 dark:text-slate-300">
        <thead>
          <tr className="text-slate-500 dark:text-slate-400">
            <th scope="col" className="py-1.5 pr-1 text-left font-medium">Down</th>
            <th scope="col" className="px-1 py-1.5 text-right font-medium">Loan</th>
            <th scope="col" className="px-1 py-1.5 text-right font-medium">Cash to close</th>
            {have !== null && <th scope="col" className="py-1.5 pl-1 text-right font-medium">Savings left</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.downPct} className={`border-t border-slate-100 dark:border-slate-800 ${r.current ? "bg-emerald-50 font-semibold dark:bg-emerald-950/40" : ""}`}>
              <th scope="row" className="py-1.5 pr-1 text-left font-medium">{Number(r.downPct.toFixed(1))}%{r.current ? " (yours)" : ""}</th>
              <td className="whitespace-nowrap px-1 py-1.5 text-right">{money(r.loan)}</td>
              <td className="whitespace-nowrap px-1 py-1.5 text-right">{money(r.cashToClose)}</td>
              {have !== null && <td className="whitespace-nowrap py-1.5 pl-1 text-right">{money(have - Math.max(0, r.cashToClose))}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={`mt-2 ${noteCls}`}>Only the loan size changes. A smaller down payment usually adds mortgage insurance, can change the rate and raises the monthly payment. {have !== null ? "Savings left is before moving, repairs and furnishing." : ""} Not every loan program allows every row.</p>
    </details>
  );
}

type Offer = Record<LeKey, string>;
const BLANK_OFFER: Offer = { totalClosing: "", taxes: "", prepaids: "", cashToClose: "", fiveYears: "" };

export function LoanEstimateCheck({ result }: { result: ClosingResult }) {
  const [offers, setOffers] = useState<[Offer, Offer]>([BLANK_OFFER, BLANK_OFFER]);
  const [two, setTwo] = useState(false);
  const ours = asLoanEstimate(result);
  const shown = two ? [0, 1] : [0];
  const set = (n: number, key: LeKey, value: string) => setOffers((o) => o.map((x, i) => (i === n ? { ...x, [key]: value } : x)) as [Offer, Offer]);
  const name = (n: number) => (two ? `Lender ${n + 1}` : "Loan Estimate");
  const fives = offers.map((o) => optional(o.fiveYears));
  const five = two ? compareFiveYears(fives[0], fives[1]) : null;
  return (
    <details className={cardCls}>
      <summary className={summaryCls}>Check it against your Loan Estimate</summary>
      <p className={`mt-2 ${noteCls}`}>Copy these from the lender&apos;s three-page Loan Estimate. Nothing here is saved or added to the link.</p>
      <div className="mt-3 space-y-3">
        {LE_ROWS.map((row) => {
          const mine = ours[row.key];
          return (
            <div key={row.key} className="border-t border-slate-100 pt-2 dark:border-slate-800">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{row.label}</span>
                <span className={noteCls}>{row.where}</span>
              </div>
              <p className={noteCls}>{mine === null ? "We do not estimate this one. It is useful for comparing lenders." : `Our estimate: ${money(mine)}`}</p>
              <div className={`mt-1 grid gap-3 ${two ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
                {shown.map((n) => {
                  const theirs = optional(offers[n][row.key]);
                  const gap = theirs !== null && mine !== null ? theirs - mine : null;
                  return (
                    <label key={n} className="text-sm">
                      <div className={labelCls}>{name(n)} ($)<span className="sr-only">, {row.label}</span></div>
                      <input className={inputCls} type="number" inputMode="decimal" step="any" value={offers[n][row.key]} onChange={(e) => set(n, row.key, e.target.value)} />
                      {gap !== null && <div className="mt-1 text-xs text-slate-700 dark:text-slate-300">{Math.abs(gap) < 1 ? "Matches ours" : `${money(Math.abs(gap))} ${gap > 0 ? "above" : "below"} ours`}</div>}
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <button type="button" onClick={() => setTwo((t) => !t)} className="mt-3 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">{two ? "Remove the second lender" : "Compare a second lender"}</button>
      <div aria-live="polite">
        {five && (
          <div className="mt-3 space-y-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{five.cheaper === null ? "Both forms show the same amount paid in 5 years." : `Lender ${five.cheaper + 1}'s form shows ${money(five.gap)} less paid in 5 years.`}</p>
            <p className="text-xs leading-5 text-amber-700 dark:text-amber-300">This is a fair comparison only if both have the same loan type, amount, term and rate lock. Check page 1 of each. The figure includes principal, so also compare the principal paid off shown with it on page 3.</p>
          </div>
        )}
      </div>
      <p className={`mt-3 ${noteCls}`}>A gap is a question for the lender, not proof either figure is wrong: our estimate may include an inspection or other items a lender leaves off. The owner&apos;s title policy appears on page 2 under Other, marked optional.</p>
    </details>
  );
}
