import { typicalStock, type Job, type OfferInputs, type OfferResult } from "../lib/jobOffer";
import { canTestHealth, hasBonus, hasStock, stressTest, type StressSettings } from "../lib/jobStress";
import { SHORTLIST_LIMIT } from "../lib/jobShortlist";

/** The stress test and the list of offers side by side, for the Job Offer Relocation Calculator. */

const cardCls = "rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800";
const headCls = "text-sm font-semibold text-slate-900 dark:text-slate-100";
const noteCls = "text-xs leading-5 text-slate-500 dark:text-slate-400";
const labelCls = "mb-1 text-xs font-medium leading-4 text-slate-600 dark:text-slate-400";
const inputCls =
  "h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-cyan-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800";
const buttonCls = "rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-default disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800";

const money = (n: number) => (!Number.isFinite(n) ? "n/a" : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, minimumFractionDigits: 0 }));
export const signedMoney = (n: number) => (Math.abs(n) < 0.5 ? money(0) : `${n > 0 ? "+" : "-"}${money(Math.abs(n))}`);
const tone = (n: number) => (n > 0.5 ? "text-emerald-700 dark:text-emerald-300" : n < -0.5 ? "text-rose-700 dark:text-rose-300" : "");

export type StressFields = { bonus: string; housing: string; stock: string; gap: string };
export const DEFAULT_STRESS_FIELDS: StressFields = { bonus: "50", housing: "10", stock: "25", gap: "0" };
export const stressSettings = (f: StressFields): StressSettings => ({ bonusCutPct: Number(f.bonus) || 0, housingRisePct: Number(f.housing) || 0, stockFallPct: Number(f.stock) || 0, monthsWithoutPay: Number(f.gap) || 0 });

function Size({ label, value, onChange, max }: { label: string; value: string; onChange: (v: string) => void; max: number }) {
  return (
    <label className="flex flex-col justify-end text-sm">
      <div className={labelCls}>{label}</div>
      <input className={inputCls} type="number" inputMode="decimal" min="0" max={max} step="any" value={value} onChange={(e) => onChange(e.target.value)} placeholder="0" />
    </label>
  );
}

/** Salary and employer contributions against the parts that depend on performance or the share price. */
const packageSplit = (job: Job, s: OfferResult["offer"]) => ({ fixed: s.salary + s.match + s.employerSavings, variable: s.bonus + typicalStock(job) });

export function StressTest({ input, result, fields, set }: { input: OfferInputs; result: OfferResult; fields: StressFields; set: (key: keyof StressFields, value: string) => void }) {
  const rows = stressTest(input, stressSettings(fields));
  const worst = rows.slice(1).reduce((a, b) => (b.yearly < a.yearly ? b : a), rows[0]);
  const behind = rows.filter((r) => r.yearly < -0.5);
  const verdict = rows[0].yearly < -0.5
    ? "The offer is behind on the figures as entered, before anything goes wrong."
    : behind.length === 0
      ? `The offer stays ahead each year in every case here; the weakest is “${worst.label.toLowerCase()}”.`
      : `The offer falls behind in ${behind.length} of these cases: ${behind.map((r) => r.label.toLowerCase()).join("; ")}.`;
  const split = { now: packageSplit(input.current, result.current), then: packageSplit(input.offer, result.offer) };
  return (
    <div className={cardCls}>
      <h2 className={headCls}>Is the new job still worth it?</h2>
      <p className={`mt-1 ${noteCls}`}>The same comparison with things going worse. Set the sizes yourself; they are not forecasts.</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {hasBonus(input.offer) && <Size label="Bonus lower by (%)" value={fields.bonus} onChange={(v) => set("bonus", v)} max={100} />}
        <Size label="Housing higher by (%)" value={fields.housing} onChange={(v) => set("housing", v)} max={500} />
        {hasStock(input.offer) && <Size label="Stock lower by (%)" value={fields.stock} onChange={(v) => set("stock", v)} max={100} />}
        <Size label="Months without the new pay" value={fields.gap} onChange={(v) => set("gap", v)} max={12} />
      </div>
      <p className="mt-3 text-sm font-semibold leading-6 text-slate-900 dark:text-slate-100" aria-live="polite">{verdict}</p>
      <table className="mt-2 w-full table-fixed text-xs text-slate-700 dark:text-slate-300">
        <thead>
          <tr className="text-slate-500 dark:text-slate-400">
            <th scope="col" className="w-[37%] py-1.5 pr-1 text-left align-bottom font-medium">Case</th>
            <th scope="col" className="px-1 py-1.5 text-right align-bottom font-medium">Total a year</th>
            <th scope="col" className="px-1 py-1.5 text-right align-bottom font-medium">To spend a month</th>
            <th scope="col" className="py-1.5 pl-1 text-right align-bottom font-medium">First year</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-slate-100 dark:border-slate-800">
              <th scope="row" className="py-2 pr-1 text-left font-medium">{r.label}</th>
              <td className={`whitespace-nowrap px-1 py-2 text-right font-semibold ${tone(r.yearly)}`}>{signedMoney(r.yearly)}</td>
              <td className={`whitespace-nowrap px-1 py-2 text-right ${tone(r.monthly)}`}>{signedMoney(r.monthly)}</td>
              <td className={`whitespace-nowrap py-2 pl-1 text-right ${tone(r.firstYear)}`}>{signedMoney(r.firstYear)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={`mt-2 ${noteCls}`}>Each figure is the offer compared with your job now, which is left unchanged{canTestHealth(input) ? " except in the health case" : ""}. {Number(fields.gap) > 0 ? "In the months without pay, salary, bonus and stock stop, living costs and premiums carry on, and no unemployment benefits are counted." : ""}{!canTestHealth(input) ? " Add both plans’ out-of-pocket maximums under Advanced to test a bad health year." : ""}</p>
      <div className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-sm leading-6 text-slate-700 dark:border-slate-800 dark:text-slate-300">
        {result.yearlyDifference > 0.5 && <p>New housing could cost about <strong>{money(result.yearlyDifference / 12)} a month more</strong> than entered before the yearly gain is gone{result.spendableDifference > 0.5 && Math.abs(result.spendableDifference - result.yearlyDifference) > 12 ? `, or ${money(result.spendableDifference / 12)} before you would have less to spend` : ""}.</p>}
        <p>Salary and employer contributions: {money(split.now.fixed)} now, {money(split.then.fixed)} in the offer. Bonus and stock, which are not guaranteed: {money(split.now.variable)} now, {money(split.then.variable)} in the offer.</p>
        {split.now.variable + split.then.variable > 0 && <p>With no bonus or stock in either job, the offer would be <strong>{signedMoney(result.differenceWithoutExtras)} a year</strong>, against {signedMoney(result.yearlyDifference)} as entered.</p>}
      </div>
    </div>
  );
}

export type OfferRow = Readonly<{ id: string | null; name: string; result: OfferResult }>;

export function OfferShortlist({ rows, onKeep, onRemove, onOpen, alreadyKept, full }: { rows: readonly OfferRow[]; onKeep: () => void; onRemove: (id: string) => void; onOpen: (id: string) => void; alreadyKept: boolean; full: boolean }) {
  const best = rows.length > 1 ? rows.reduce((a, b) => (b.result.yearlyDifference > a.result.yearlyDifference ? b : a)) : null;
  return (
    <div className={cardCls}>
      <h2 className={headCls}>Weighing more than one offer?</h2>
      <p className={`mt-1 ${noteCls}`}>Keep the offer on screen, then change the offer card to the next one. Up to {SHORTLIST_LIMIT} are kept in this browser, each compared with your job now.</p>
      <button type="button" onClick={onKeep} disabled={alreadyKept || full} className={`mt-3 ${buttonCls}`}>{alreadyKept ? "This offer is kept" : full ? "Remove one to keep another" : "Keep this offer"}</button>
      {full && !alreadyKept && <p className={`mt-1 ${noteCls}`}>Opening a kept offer would lose the one on screen, so remove one first.</p>}
      {rows.length > 1 && (
        <ul className="mt-3 space-y-3">
          {rows.map((r) => (
            <li key={r.id ?? "screen"} className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{r.name}{r.id === null ? " (on screen)" : ""}{r === best ? <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">highest yearly total</span> : null}</span>
                {r.id !== null && (
                  <span className="flex gap-2">
                    <button type="button" onClick={() => onOpen(r.id!)} disabled={full && !alreadyKept} className={buttonCls}>Open<span className="sr-only"> {r.name}</span></button>
                    <button type="button" onClick={() => onRemove(r.id!)} className={buttonCls}>Remove<span className="sr-only"> {r.name}</span></button>
                  </span>
                )}
              </div>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-xs text-slate-600 dark:text-slate-400">
                {([["Total a year", r.result.yearlyDifference], ["To spend a month", r.result.spendableDifference / 12], ["First year", r.result.firstYearDifference]] as const).map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><dd className={`text-sm font-semibold ${tone(v) || "text-slate-900 dark:text-slate-100"}`}>{signedMoney(v)}</dd></div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
