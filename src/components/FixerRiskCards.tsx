import Disclosure from "./Disclosure";
import { RESERVE_MONTHS, type CashPlan, type DrawSchedule, type ReadyComparison, type RentalResult, type StressRow } from "../lib/fixerRisk";

/** Result cards for the Fixer-Upper Calculator: cash on hand, downside scenarios, move-in-ready comparison and rental figures. */

const cardCls = "rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800";
const headCls = "mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100";
const noteCls = "text-xs leading-5 text-slate-500 dark:text-slate-400";
const good = "text-emerald-700 dark:text-emerald-300";
const bad = "text-rose-700 dark:text-rose-300";

const labelCls = "mb-1 text-xs font-medium leading-4 text-slate-600 dark:text-slate-400";
const inputCls =
  "h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-cyan-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800";

function NumberField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="flex flex-col justify-end text-sm">
      <div className={labelCls}>{label}</div>
      <input className={inputCls} type="number" inputMode="decimal" min="0" step="any" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? "0"} />
    </label>
  );
}

const money = (n: number | null) => (n === null || !Number.isFinite(n) ? "n/a" : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, minimumFractionDigits: 0 }));
const percent = (n: number | null) => (n === null || !Number.isFinite(n) ? "n/a" : `${(n * 100).toFixed(1)}%`);

function Line({ label, value, strong = false, tone = "" }: { label: string; value: string; strong?: boolean; tone?: string }) {
  return (
    <div className={`flex justify-between gap-3 ${strong ? "border-t border-slate-200 pt-2 dark:border-slate-800" : ""}`}>
      <span className={strong ? "font-semibold text-slate-900 dark:text-slate-100" : ""}>{label}</span>
      <span className={`text-right font-semibold ${tone || "text-slate-900 dark:text-slate-100"}`}>{value}</span>
    </div>
  );
}

export function CashCard({ cash, available, peakShort }: { cash: CashPlan; available: number | null; /** Cash missing at the peak while the work runs; null without a draw schedule. */ peakShort: number | null }) {
  const short = cash.downside.shortfall;
  const atPeak = (peakShort ?? 0) > 0.5;
  const message = available === null
    ? "Enter the cash you have to see whether it covers the project."
    : cash.plan.shortfall! > 0
      ? `You would be about ${money(cash.plan.shortfall)} short even if everything goes to plan.`
      : atPeak
        ? `Your cash covers the plan's total, but you would be about ${money(peakShort)} short at the peak while the work runs.${short! > 0 ? ` In the combined downside you would be about ${money(short)} short.` : ""}`
        : short! > 0
          ? `Your cash covers the plan, but you would be about ${money(short)} short in the combined downside.`
          : "Your cash covers the plan and the combined downside, with the reserve kept aside.";
  const tone = available === null ? "" : cash.plan.shortfall! > 0 ? bad : atPeak || short! > 0 ? "text-amber-700 dark:text-amber-300" : good;
  return (
    <div className={cardCls}>
      <div className={headCls}>Do you have enough cash to finish it?</div>
      <p className={`mb-3 text-sm font-semibold leading-6 ${tone || "text-slate-600 dark:text-slate-300"}`}>{message}</p>
      <table className="w-full text-xs text-slate-700 dark:text-slate-300">
        <thead>
          <tr className="text-slate-500 dark:text-slate-400"><th scope="col" className="py-1.5 pr-1 text-left font-medium"><span className="sr-only">Figure</span></th><th scope="col" className="px-1 py-1.5 text-right font-medium">On plan</th><th scope="col" className="py-1.5 pl-1 text-right font-medium">Combined downside</th></tr>
        </thead>
        <tbody>
          {([["Cash out of pocket", "needed"], ["Project emergency reserve", "reserve"], ["Cash to have", "total"]] as const).map(([label, key]) => (
            <tr key={key} className={`border-t border-slate-100 dark:border-slate-800 ${key === "total" ? "font-semibold text-slate-900 dark:text-slate-100" : ""}`}>
              <th scope="row" className="py-1.5 pr-1 text-left font-medium">{label}</th>
              <td className="px-1 py-1.5 text-right font-semibold">{money(cash.plan[key])}</td>
              <td className="py-1.5 pl-1 text-right font-semibold">{money(cash.downside[key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={`mt-2 ${noteCls}`}>Assumes all of it is needed before the home is sold or refinanced, and that any loan pays out when costs fall due. Lenders that release money in stages after the work is done can need you to carry more at once; with a financed renovation, the peak cash card shows how much.</p>
    </div>
  );
}

export type OwnCaseFields = { overrun: string; months: string; value: string; rate: string };
export const BLANK_OWN_CASE: OwnCaseFields = { overrun: "", months: "", value: "", rate: "" };

export function StressCard({ rows, planProfit, figure, own, setOwn, hasLoan }: { rows: readonly StressRow[]; planProfit: number; figure: string; own: OwnCaseFields; setOwn: (key: keyof OwnCaseFields, value: string) => void; hasLoan: boolean }) {
  return (
    <div className={cardCls}>
      <div className={headCls}>What if things go wrong?</div>
      <p className={`mb-2 ${noteCls}`}>Each line changes one thing at your price, except the combined ones. They are illustrations, not odds. On plan: {money(planProfit)}.{rows.some((r) => r.maxOffer === null) ? " A max offer of None means no price reaches your target in that case." : ""}</p>
      <table className="w-full table-fixed text-xs text-slate-700 dark:text-slate-300">
        <thead>
          <tr className="align-bottom text-slate-500 dark:text-slate-400"><th scope="col" className="w-[42%] py-1.5 pr-1 text-left font-medium">Scenario</th><th scope="col" className="px-1 py-1.5 text-right font-medium">{figure}, and change</th><th scope="col" className="py-1.5 pl-1 text-right font-medium">Max offer</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={`border-t border-slate-100 dark:border-slate-800 ${r.key === "combined" || r.key === "custom" ? "bg-slate-100 font-semibold dark:bg-slate-800" : ""}`}>
              <th scope="row" className="py-1.5 pr-1 text-left font-medium">{r.label}</th>
              <td className="px-1 py-1.5 text-right">
                <span className={`block font-semibold ${r.profit >= 0 ? good : bad}`}>{money(r.profit)}</span>
                <span className="block text-slate-600 dark:text-slate-400">{money(r.changeFromPlan)}</span>
              </td>
              <td className="py-1.5 pl-1 text-right">{r.maxOffer === null ? "None" : money(r.maxOffer)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Disclosure className="mt-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800" startOpen={Object.values(own).some((v) => v !== "")} summary="Set your own case">
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberField label="Renovation over by (%)" value={own.overrun} onChange={(v) => setOwn("overrun", v)} />
          <NumberField label="Extra months" value={own.months} onChange={(v) => setOwn("months", v)} />
          <NumberField label="Finished value lower by (%)" value={own.value} onChange={(v) => setOwn("value", v)} />
          {hasLoan && <NumberField label="Loan rate higher by (points)" value={own.rate} onChange={(v) => setOwn("rate", v)} />}
        </div>
      </Disclosure>
    </div>
  );
}

export type DrawFields = { deposit: string; lag: string; work: string };

export function DrawCard({ schedule, fields, set, months, reserve, available }: { schedule: DrawSchedule; fields: DrawFields; set: (key: keyof DrawFields, value: string) => void; months: number; reserve: number; available: number | null }) {
  const extra = schedule.peak - schedule.end;
  const short = available === null ? null : schedule.peak + reserve - available;
  return (
    <div className={cardCls}>
      <div className={headCls}>Peak cash while the work runs</div>
      <p className={`mb-3 ${noteCls}`}>Lenders often pay for renovation in draws, after you or the contractor have paid. Set the terms from your loan and contract.</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <NumberField label="Contractor deposit (%)" value={fields.deposit} onChange={(v) => set("deposit", v)} />
        <NumberField label="Months until a draw is paid back" value={fields.lag} onChange={(v) => set("lag", v)} />
        <NumberField label="Months of construction" value={fields.work} onChange={(v) => set("work", v)} placeholder={`All ${months}`} />
      </div>
      <p className="mt-3 text-sm font-semibold leading-6 text-slate-900 dark:text-slate-100" aria-live="polite">
        At most you would have about {money(schedule.peak)} of your own money in at once, {schedule.peakMonth === 0 ? "at the start" : `in month ${schedule.peakMonth}`}.
        {extra > 0.5 ? ` That is ${money(extra)} more than the ${money(schedule.end)} you end up putting in.` : " That is no more than you end up putting in."}
      </p>
      {short !== null && <p className={`mt-1 text-sm font-semibold ${short > 0.5 ? bad : good}`}>{short > 0.5 ? `With the ${money(reserve)} reserve kept aside, you would be about ${money(short)} short at that point.` : `Your cash covers that point with the ${money(reserve)} reserve kept aside.`}</p>}
      <details className="mt-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
        <summary className="cursor-pointer py-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">Month by month</summary>
        <table className="mt-2 w-full table-fixed text-xs text-slate-700 dark:text-slate-300">
          <thead>
            <tr className="align-bottom text-slate-500 dark:text-slate-400"><th scope="col" className="w-[18%] py-1.5 text-left font-medium">Month</th><th scope="col" className="px-1 py-1.5 text-right font-medium">You pay</th><th scope="col" className="px-1 py-1.5 text-right font-medium">Lender pays back</th><th scope="col" className="py-1.5 pl-1 text-right font-medium">Your money in</th></tr>
          </thead>
          <tbody>
            {schedule.months.map((m) => (
              <tr key={m.month} className={`border-t border-slate-100 dark:border-slate-800 ${m.month === schedule.peakMonth ? "bg-slate-100 font-semibold dark:bg-slate-800" : ""}`}>
                <th scope="row" className="py-1.5 text-left font-medium">{m.month === 0 ? "Start" : m.month}</th>
                <td className="whitespace-nowrap px-1 py-1.5 text-right">{money(m.paid)}</td>
                <td className="whitespace-nowrap px-1 py-1.5 text-right">{money(m.reimbursed)}</td>
                <td className="whitespace-nowrap py-1.5 pl-1 text-right font-semibold">{money(m.own)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={`mt-2 ${noteCls}`}>The contractor gets the deposit, then equal payments. Carrying and loan costs are spread evenly, with interest on the whole loan as in the main result, so a lender that charges only on money drawn would cost less. Lenders may also hold back a share until the work passes inspection.</p>
      </details>
    </div>
  );
}

export function ReadyCard({ comparison, price, finishedValue, readyPrice }: { comparison: ReadyComparison | null; price: number; finishedValue: number; readyPrice: number }) {
  if (!comparison) {
    return (
      <div className={cardCls}>
        <div className={headCls}>Fixer-upper or move-in-ready?</div>
        <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">Enter the price of a comparable finished home to compare the two.</p>
      </div>
    );
  }
  const more = comparison.difference > 0;
  // A finished value far from the "comparable" home's price means the two are probably not alike.
  const unlike = Math.abs(finishedValue - readyPrice) > readyPrice * 0.05;
  return (
    <div className={cardCls}>
      <div className={headCls}>Fixer-upper or move-in-ready?</div>
      <p className={`mb-3 text-sm font-semibold leading-6 ${more ? bad : good}`}>
        Getting into the fixer-upper costs about {money(Math.abs(comparison.difference))} {more ? "more" : "less"} than buying the finished home.
      </p>
      <div className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
        <Line label="Fixer-upper: price, closing, renovation, loan costs and rent elsewhere" value={money(comparison.fixerTotal)} />
        <Line label="Move-in-ready: price and closing" value={money(comparison.readyTotal)} />
        <Line label="Fixer-upper price that would cost the same" value={money(comparison.matchingPrice)} strong />
        <Line label="Your fixer-upper price" value={money(price)} />
      </div>
      {unlike && <p className="mt-3 text-xs leading-5 text-amber-700 dark:text-amber-300">You expect the fixer-upper to be worth {money(finishedValue)} when finished, but the comparable home costs {money(readyPrice)}. Check that the two really are alike, or that the finished value is realistic.</p>}
      <p className={`mt-3 ${noteCls}`}>Tax, insurance and utilities are left out of both, since you pay them on either home. A mortgage on the finished home has its own costs, which are not included. Time, disruption and the risk of overruns are not priced.</p>
    </div>
  );
}

export function RentalCard({ rental }: { rental: RentalResult }) {
  return (
    <div className={cardCls}>
      <div className={headCls}>As a rental</div>
      <div className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
        <Line label="Operating income a year, before the loan" value={money(rental.netOperatingIncome)} />
        <Line label="New loan after the work" value={money(rental.newLoan)} />
        <Line label="Loan payment a month" value={money(rental.monthlyPayment)} />
        <Line label="Cash flow a month" value={money(rental.monthlyCashFlow)} strong tone={rental.monthlyCashFlow >= 0 ? good : bad} />
        <Line label={rental.cashBack >= 0 ? "Cash the new loan gives back" : "Cash to add at the new loan"} value={money(Math.abs(rental.cashBack))} />
        <Line label="Your cash left in the property" value={rental.cashLeftIn > 0 ? money(rental.cashLeftIn) : "None: it all comes back"} />
        <Line label="Cap rate on all-in cost" value={percent(rental.capRate)} />
        <Line label="Yearly return on cash left in" value={percent(rental.cashOnCash)} />
        <Line label="Income divided by loan payments" value={rental.debtCoverage === null ? "n/a" : rental.debtCoverage.toFixed(2)} />
        <Line label="Rent needed to break even each month" value={money(rental.breakEvenRent)} />
      </div>
      <p className={`mt-3 ${noteCls}`}>Income tax, depreciation, rent growth, price changes and large replacements beyond your maintenance share are not included. A lender sets how much it will lend against the finished home and the income it requires.</p>
    </div>
  );
}

export const reserveHint = (suggested: number) => `${suggested} (${RESERVE_MONTHS} months of carrying costs)`;
