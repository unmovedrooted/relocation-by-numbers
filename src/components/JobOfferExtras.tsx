import Disclosure from "./Disclosure";
import { stockTreatment, vestedShare, type Horizon, type Job, type OfferResult, type Vesting } from "../lib/jobOffer";

/** Advanced pay and benefit inputs, and the headline and long-term cards, for the Job Offer Relocation Calculator. */

const cardCls = "rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800";
const noteCls = "text-xs leading-5 text-slate-500 dark:text-slate-400";
const good = "text-emerald-700 dark:text-emerald-300";
const bad = "text-rose-700 dark:text-rose-300";

const money = (n: number | null) => (n === null || !Number.isFinite(n) ? "n/a" : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, minimumFractionDigits: 0 }));
const signedMoney = (n: number) => (Math.abs(n) < 0.5 ? money(0) : `${n > 0 ? "+" : "-"}${money(Math.abs(n))}`);
const tone = (n: number) => (n > 0.5 ? good : n < -0.5 ? bad : "text-slate-900 dark:text-slate-100");

export type AdvancedFields = { payout: string; ktype: string; pretax: string; stock: string; sy1: string; sy2: string; sy3: string; sy4: string; pension: string; hsa: string; medical: string; oop: string; commute: string; hours: string; pto: string; vtype: string; vyears: string; raise: string };
export const ADVANCED_KEYS: (keyof AdvancedFields)[] = ["payout", "ktype", "pretax", "stock", "sy1", "sy2", "sy3", "sy4", "pension", "hsa", "medical", "oop", "commute", "hours", "pto", "vtype", "vyears", "raise"];
export const BLANK_ADVANCED: AdvancedFields = { payout: "", ktype: "", pretax: "", stock: "", sy1: "", sy2: "", sy3: "", sy4: "", pension: "", hsa: "", medical: "", oop: "", commute: "", hours: "", pto: "", vtype: "", vyears: "", raise: "" };
const SCHEDULE_KEYS = ["sy1", "sy2", "sy3", "sy4"] as const;

const num = (v: string) => (v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : 0);

/** The optional parts of a job, from the form's text fields. Blank means nothing, or the usual case. */
export function advancedJob(f: AdvancedFields): Partial<Job> {
  const vesting: Vesting | undefined = f.vtype === "cliff" || f.vtype === "graded" ? { type: f.vtype, years: num(f.vyears) } : undefined;
  return {
    bonusPayoutPct: f.payout.trim() === "" ? undefined : num(f.payout),
    k401Type: f.ktype === "roth" ? "roth" : "traditional",
    premiumsPreTax: f.pretax !== "no",
    stockAnnual: num(f.stock), stockSchedule: SCHEDULE_KEYS.some((k) => f[k].trim() !== "") ? SCHEDULE_KEYS.map((k) => num(f[k])) : undefined,
    outOfPocketMax: f.oop.trim() === "" ? undefined : num(f.oop), pensionAnnual: num(f.pension), hsaEmployerAnnual: num(f.hsa), medicalAnnual: num(f.medical),
    commuteMonthly: num(f.commute), commuteHoursWeek: num(f.hours), ptoDays: num(f.pto), vesting, raisePct: num(f.raise),
  };
}

export function AdvancedSection({ fields, onChange, field, labelCls, inputCls, isOffer }: {
  fields: AdvancedFields;
  onChange: (key: keyof AdvancedFields, value: string) => void;
  field: (label: string, value: string, setter: (v: string) => void, opts?: { tip?: string; placeholder?: string }) => React.ReactNode;
  labelCls: string;
  inputCls: string;
  isOffer: boolean;
}) {
  const set = (key: keyof AdvancedFields) => (value: string) => onChange(key, value);
  const select = (label: string, key: keyof AdvancedFields, options: [string, string][]) => (
    <label className="text-sm">
      <div className={labelCls}>{label}</div>
      <select className={inputCls} value={fields[key]} onChange={(e) => set(key)(e.target.value)}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
  const used = ADVANCED_KEYS.some((k) => fields[k] !== "");
  return (
    <Disclosure className="mt-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800" startOpen={used} summary="Advanced pay and benefits">
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {field("Bonus you expect to get (% of stated)", fields.payout, set("payout"), { placeholder: "100" })}
        {field("Stock vesting in a typical year ($)", fields.stock, set("stock"), { placeholder: "0", tip: "At today's share price. It is taxed as pay and kept apart from spendable money, because its value can change." })}
        <fieldset className="sm:col-span-2">
          <legend className={labelCls}>If vesting is uneven, stock vesting in each year ($)</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SCHEDULE_KEYS.map((k, n) => <div key={k}>{field(`Year ${n + 1}`, fields[k], set(k), { placeholder: "0" })}</div>)}
          </div>
          {SCHEDULE_KEYS.some((k) => fields[k] !== "") && <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">The yearly comparison uses the average of these four, and the first year uses year 1. From year 5 the typical-year figure above is used, so leave it blank if no new grants are promised.</p>}
        </fieldset>
        {select("Your 401(k) contributions", "ktype", [["", "Traditional (before tax)"], ["roth", "Roth (after tax)"]])}
        {select("Health premiums come out", "pretax", [["", "Before tax"], ["no", "After tax"]])}
        {field("Other employer retirement money ($/year)", fields.pension, set("pension"), { placeholder: "0", tip: "A pension's yearly value if you know it, or a contribution made whether or not you contribute." })}
        {field("Employer HSA contribution ($/year)", fields.hsa, set("hsa"), { placeholder: "0" })}
        {field("Expected out-of-pocket medical ($/year)", fields.medical, set("medical"), { placeholder: "0", tip: "Deductibles and copays you expect under this plan. Counted on top of other spending, so leave it out there." })}
        {field("Plan's out-of-pocket maximum ($/year)", fields.oop, set("oop"), { placeholder: "For a bad-year test", tip: "From the benefits summary. Enter it for both jobs to compare a bad health year." })}
        {field("Commuting cost ($/month)", fields.commute, set("commute"), { placeholder: "0", tip: "Counted on top of other spending, so leave commuting out there." })}
        {field("Commuting time (hours a week)", fields.hours, set("hours"), { placeholder: "0" })}
        {field("Paid days off a year", fields.pto, set("pto"), { placeholder: "0" })}
        {isOffer && select("The employer match is yours", "vtype", [["", "At once"], ["cliff", "All at once after some years"], ["graded", "In equal steps over some years"]])}
        {isOffer && (fields.vtype === "cliff" || fields.vtype === "graded") && field("Years until fully yours", fields.vyears, set("vyears"), { placeholder: "0" })}
        {field("Yearly raise above inflation (%)", fields.raise, set("raise"), { placeholder: "0", tip: "Used for the years ahead. 0 means pay keeps pace with prices." })}
      </div>
    </Disclosure>
  );
}

/** Beyond this, a count of months says less than "it does not really come back". */
const LONG_PAYBACK_MONTHS = 120;

/** How long the move takes to pay for itself in cash, in one sentence. */
export function paybackText(r: OfferResult): string {
  if (r.uncoveredCost <= 0) return r.movingCost > 0 || r.uncoveredCost < 0 ? `Moving: the one-time money covers your costs of leaving and moving, with ${money(-r.uncoveredCost)} left over.` : "Moving: no moving cost is entered.";
  if (r.paybackMonths === null) return `Moving: ${money(r.uncoveredCost)} is not covered by the one-time money, and with no extra money to spend each month you would not earn it back.`;
  const months = Math.ceil(r.paybackMonths);
  if (months > LONG_PAYBACK_MONTHS) return `Moving: ${money(r.uncoveredCost)} is not covered by the one-time money. At this year's figures your extra spending money would take more than ${LONG_PAYBACK_MONTHS / 12} years to earn it back.`;
  return `Moving: ${money(r.uncoveredCost)} is not covered by the one-time money. Your extra spending money earns it back in about ${months} ${months === 1 ? "month" : "months"}.`;
}

export function Headline({ result, offerSalary }: { result: OfferResult; offerSalary: number }) {
  const cash = result.spendableDifference;
  const total = result.yearlyDifference;
  const verdict = total >= 0 && cash >= 0
    ? "Yes on both counts: you would have more to spend and be better off overall."
    : total >= 0
      ? "Better overall, but you would have less to spend each month. The gain is in savings or stock."
      : cash >= 0
        ? "More to spend each month, but worse overall once savings and stock are counted."
        : "No on these numbers: you would have less to spend and be worse off overall.";
  const border = total >= 0 && cash >= 0 ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950" : total < 0 && cash < 0 ? "border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950" : "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950";
  const tile = (label: string, value: string, cls: string, big = false) => (
    <div>
      <dt className="text-xs text-slate-600 dark:text-slate-300">{label}</dt>
      <dd className={`font-bold ${big ? "text-2xl" : "text-lg"} ${cls}`}>{value}</dd>
    </div>
  );
  const salary = (s: number | null) => (s === null ? "None in range" : money(s));
  // What the uncovered cost holds beyond the move and the employer's money is what leaving gives up.
  const forfeited = Math.max(0, result.uncoveredCost - result.movingCost + result.oneTimes.total);
  const groupCls = "mt-3 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300";
  return (
    <div className={`rounded-2xl border p-5 ${border}`} aria-live="polite">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Is the new job financially worth it?</h2>
      <p className="mt-1 text-base font-bold leading-snug text-slate-900 dark:text-white">{verdict}</p>
      <h3 className={groupCls}>Repeats every year</h3>
      <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-3">
        {tile("More to spend each month", signedMoney(cash / 12), tone(cash), true)}
        {tile("Total yearly benefit", signedMoney(total), tone(total), true)}
        {tile("Retirement and health savings a year", signedMoney(result.savingsDifference), tone(result.savingsDifference))}
        {Math.abs(result.stockDifference) > 0.5 ? tile("Stock after tax, a year", signedMoney(result.stockDifference), tone(result.stockDifference)) : tile("Spendable a year", signedMoney(cash), tone(cash))}
      </dl>
      <h3 className={groupCls}>Happens once</h3>
      <dl className="mt-1 grid grid-cols-3 gap-x-3">
        {tile("Employer money after tax", signedMoney(result.oneTimes.total), tone(result.oneTimes.total))}
        {tile("Moving cost", signedMoney(-result.movingCost), tone(-result.movingCost))}
        {tile("Given up by leaving", signedMoney(-forfeited), tone(-forfeited))}
      </dl>
      <p className="mt-2 text-sm font-medium leading-6 text-slate-900 dark:text-white">{paybackText(result)}</p>
      <h3 className={groupCls}>Offer salary needed to break even</h3>
      <dl className="mt-1 grid grid-cols-2 gap-x-4">
        {tile("Same total yearly value", salary(result.breakEvenSalary), "text-slate-900 dark:text-white")}
        {tile("Same money to spend", salary(result.spendableBreakEven), "text-slate-900 dark:text-white")}
      </dl>
      <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">The offer salary entered is {money(offerSalary)}. Of the yearly {signedMoney(total)}: {signedMoney(cash)} to spend, {signedMoney(result.savingsDifference)} savings{Math.abs(result.stockDifference) > 0.5 ? `, ${signedMoney(result.stockDifference)} stock` : ""}.</p>
    </div>
  );
}

function StockNote({ name, job }: { name: string; job: Job }) {
  const t = stockTreatment(job);
  if (!t) return null;
  const later = t.laterYears > 0 ? `${money(t.laterYears)} a year` : "no stock";
  return (
    <p className={`mt-2 ${noteCls}`}>
      {t.scheduled
        ? `${name}: years 1 to 4 follow your vesting schedule. From year 5 the totals count ${later}, taken from the typical-year figure.`
        : `${name}: ${later} of stock is counted in every year, including after year 4. That assumes new grants keep coming. If your grant ends after four years, enter it by year and leave the typical-year figure blank.`}
    </p>
  );
}

export function YearsAhead({ horizons, current, offer }: { horizons: readonly Horizon[]; current: Job; offer: Job }) {
  const largest = Math.max(1, ...horizons.map((h) => Math.abs(h.total)));
  return (
    <div className={cardCls}>
      <div className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">The years ahead</div>
      <p className={`mb-3 ${noteCls}`}>How far ahead of staying you would be after each period, in today&apos;s money, counting the one-time money, the move and anything you give up.</p>
      <table className="w-full table-fixed text-xs text-slate-700 dark:text-slate-300">
        <thead><tr className="text-slate-500 dark:text-slate-400"><th scope="col" className="w-[22%] py-1.5 text-left font-medium">After</th><th scope="col" className="px-1 py-1.5 text-right font-medium">Total</th><th scope="col" className="px-1 py-1.5 text-right font-medium">To spend</th><th scope="col" className="w-[26%] py-1.5 pl-2 text-left font-medium"><span className="sr-only">Chart of the total</span></th></tr></thead>
        <tbody>
          {horizons.map((h) => (
            <tr key={h.years} className="border-t border-slate-100 dark:border-slate-800">
              <th scope="row" className="py-2 text-left font-medium">{h.years} {h.years === 1 ? "year" : "years"}</th>
              <td className={`px-1 py-2 text-right font-semibold ${tone(h.total)}`}>{signedMoney(h.total)}</td>
              <td className={`px-1 py-2 text-right ${tone(h.spendable)}`}>{signedMoney(h.spendable)}</td>
              <td className="py-2 pl-2"><div aria-hidden="true" className={`h-2.5 rounded-full ${h.total >= 0 ? "bg-emerald-500" : "bg-rose-500"}`} style={{ width: `${Math.max(4, (Math.abs(h.total) / largest) * 100)}%` }} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {offer.vesting && vestedShare(offer.vesting, 1) < 1 && <p className={`mt-2 ${noteCls}`}>The total leaves out the part of the new match that would not yet be yours at the end of each period.</p>}
      <StockNote name="New job stock" job={offer} />
      <StockNote name="Current job stock" job={current} />
      <p className={`mt-2 ${noteCls}`}>Uses this year&apos;s tax rules, with pay and rent growing only by what you enter above inflation. It assumes you are still in the job, and does not count investment growth.</p>
    </div>
  );
}

export function NotInTotals({ current, offer }: { current: Job; offer: Job }) {
  const days = (offer.ptoDays ?? 0) - (current.ptoDays ?? 0);
  const hours = ((offer.commuteHoursWeek ?? 0) - (current.commuteHoursWeek ?? 0)) * 48;
  return (
    <div className={cardCls}>
      <div className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">Check before you rely on this</div>
      {(days !== 0 || hours !== 0) && (
        <ul className="mb-2 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
          {days !== 0 && <li>{Math.abs(days)} {days > 0 ? "more" : "fewer"} paid days off a year, worth about {money((Math.abs(days) * offer.salary) / 260)} of the offer&apos;s pay.</li>}
          {hours !== 0 && <li>About {Math.round(Math.abs(hours))} {hours > 0 ? "more" : "fewer"} hours commuting a year, assuming 48 working weeks.</li>}
        </ul>
      )}
      <p className="text-sm text-slate-700 dark:text-slate-300">The result may not fit you if:</p>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-600 dark:text-slate-400">
        <li>you would live in one state and work in another, or work remotely for an employer elsewhere;</li>
        <li>you file jointly and your partner earns pay of their own: enter the change in their take-home pay, but their income also affects your tax bracket;</li>
        <li>you move partway through the year, since each job is taxed for a full year in its own state.</li>
      </ul>
    </div>
  );
}
