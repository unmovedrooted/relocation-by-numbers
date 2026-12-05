import { RESERVE_MONTHS, type CashPlan, type ReadyComparison, type RentalResult, type StressRow } from "../lib/fixerRisk";

/** Result cards for the Fixer-Upper Calculator: cash on hand, downside scenarios, move-in-ready comparison and rental figures. */

const cardCls = "rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800";
const headCls = "mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100";
const noteCls = "text-xs leading-5 text-slate-500 dark:text-slate-400";
const good = "text-emerald-700 dark:text-emerald-300";
const bad = "text-rose-700 dark:text-rose-300";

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

export function CashCard({ cash, available }: { cash: CashPlan; available: number | null }) {
  const short = cash.downside.shortfall;
  const message = available === null
    ? "Enter the cash you have to see whether it covers the project."
    : cash.plan.shortfall! > 0
      ? `You would be about ${money(cash.plan.shortfall)} short even if everything goes to plan.`
      : short! > 0
        ? `Your cash covers the plan, but you would be about ${money(short)} short in the combined downside.`
        : "Your cash covers the plan and the combined downside, with the reserve kept aside.";
  const tone = available === null ? "" : cash.plan.shortfall! > 0 ? bad : short! > 0 ? "text-amber-700 dark:text-amber-300" : good;
  return (
    <div className={cardCls}>
      <div className={headCls}>Do you have enough cash to finish it?</div>
      <p className={`mb-3 text-sm font-semibold leading-6 ${tone || "text-slate-600 dark:text-slate-300"}`}>{message}</p>
      <table className="w-full text-xs text-slate-700 dark:text-slate-300">
        <thead>
          <tr className="text-slate-500 dark:text-slate-400"><th scope="col" className="py-1.5 pr-1 text-left font-medium"><span className="sr-only">Figure</span></th><th scope="col" className="px-1 py-1.5 text-right font-medium">On plan</th><th scope="col" className="py-1.5 pl-1 text-right font-medium">Combined downside</th></tr>
        </thead>
        <tbody>
          {([["Cash out of pocket", "needed"], ["Emergency reserve", "reserve"], ["Cash to have", "total"]] as const).map(([label, key]) => (
            <tr key={key} className={`border-t border-slate-100 dark:border-slate-800 ${key === "total" ? "font-semibold text-slate-900 dark:text-slate-100" : ""}`}>
              <th scope="row" className="py-1.5 pr-1 text-left font-medium">{label}</th>
              <td className="px-1 py-1.5 text-right font-semibold">{money(cash.plan[key])}</td>
              <td className="py-1.5 pl-1 text-right font-semibold">{money(cash.downside[key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={`mt-2 ${noteCls}`}>Assumes all of it is needed before the home is sold or refinanced, and that any loan pays out when costs fall due. Lenders that release money in stages after the work is done need you to carry more.</p>
    </div>
  );
}

export function StressCard({ rows, planProfit, figure }: { rows: readonly StressRow[]; planProfit: number; figure: string }) {
  return (
    <div className={cardCls}>
      <div className={headCls}>What if things go wrong?</div>
      <p className={`mb-2 ${noteCls}`}>Each line changes one thing at your price, except the last, which combines three. They are illustrations, not odds. On plan: {money(planProfit)}.</p>
      <table className="w-full table-fixed text-xs text-slate-700 dark:text-slate-300">
        <thead>
          <tr className="align-bottom text-slate-500 dark:text-slate-400"><th scope="col" className="w-[42%] py-1.5 pr-1 text-left font-medium">Scenario</th><th scope="col" className="px-1 py-1.5 text-right font-medium">{figure}, and change</th><th scope="col" className="py-1.5 pl-1 text-right font-medium">Max offer</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={`border-t border-slate-100 dark:border-slate-800 ${r.key === "combined" ? "bg-slate-100 font-semibold dark:bg-slate-800" : ""}`}>
              <th scope="row" className="py-1.5 pr-1 text-left font-medium">{r.label}</th>
              <td className="px-1 py-1.5 text-right">
                <span className={`block font-semibold ${r.profit >= 0 ? good : bad}`}>{money(r.profit)}</span>
                <span className="block text-slate-500 dark:text-slate-400">{money(r.changeFromPlan)}</span>
              </td>
              <td className="py-1.5 pl-1 text-right">{money(r.maxOffer)}</td>
            </tr>
          ))}
        </tbody>
      </table>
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
