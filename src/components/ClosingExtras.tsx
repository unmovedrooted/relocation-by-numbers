import Disclosure from "./Disclosure";
import { FHA_UPFRONT_PCT, USDA_UPFRONT_PCT, type ClosingResult, type LoanProgram } from "../lib/closingCosts";
import { ESTIMATE_SWING_PCT, cashRange } from "../lib/closingReadiness";

/** Loan program, timing and credit inputs, and the cash-to-close statement, for the Closing Costs Calculator. */

const cardCls = "rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800";
const headCls = "mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100";
const checkCls = "flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300";

const money = (n: number) => (!Number.isFinite(n) ? "n/a" : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, minimumFractionDigits: 0 }));

export type DealFields = { program: LoanProgram; vaFirst: boolean; vaExempt: boolean; financeFee: boolean; points: string; rate: string; date: string; hoa: string; proration: string; earnest: string; paid: string; sellerCredit: string; lenderCredit: string };
export const BLANK_DEAL: DealFields = { program: "conventional", vaFirst: true, vaExempt: false, financeFee: true, points: "", rate: "", date: "", hoa: "", proration: "", earnest: "", paid: "", sellerCredit: "", lenderCredit: "" };

type FieldFn = (label: string, value: string, setter: (v: string) => void, opts?: { tip?: string; placeholder?: string }) => React.ReactNode;

export function DealCard({ buying, deal, set, field, labelCls, inputCls, price, loan }: {
  buying: boolean;
  deal: DealFields;
  set: <K extends keyof DealFields>(key: K, value: DealFields[K]) => void;
  field: FieldFn;
  labelCls: string;
  inputCls: string;
  price: number;
  loan: number;
}) {
  const text = (key: "points" | "rate" | "hoa" | "earnest" | "paid" | "sellerCredit" | "lenderCredit") => (v: string) => set(key, v);
  const signedField = (label: string, tip: string) => (
    <label className="text-sm">
      <div className={labelCls}>{label}</div>
      <input className={inputCls} type="number" inputMode="numeric" step="any" value={deal.proration} onChange={(e) => set("proration", e.target.value)} placeholder="0" aria-describedby="proration-note" />
      <p id="proration-note" className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{tip}</p>
    </label>
  );
  if (!buying) {
    return (
      <Disclosure className={cardCls} startOpen={deal.sellerCredit !== "" || deal.hoa !== "" || deal.proration !== ""} summary="Credits and adjustments (optional)">
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {field("Credit you give the buyer ($)", deal.sellerCredit, text("sellerCredit"), { placeholder: "0", tip: "Also called a seller concession." })}
          {field("HOA, condo or co-op fees ($)", deal.hoa, text("hoa"), { placeholder: "0", tip: "Transfer, document or move-out fees charged to you." })}
          {signedField("Tax and fee adjustment you owe ($)", "Your share of taxes or dues not yet paid. Enter a negative number if the buyer repays you.")}
        </div>
      </Disclosure>
    );
  }
  const downPct = price > 0 ? ((price - loan) / price) * 100 : 0;
  return (
    <>
      <div className={cardCls}>
        <div className={headCls}>Loan type and closing date</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm sm:col-span-2">
            <div className={labelCls}>Loan program</div>
            <select className={inputCls} value={deal.program} onChange={(e) => set("program", e.target.value as LoanProgram)}>
              <option value="conventional">Conventional or other</option>
              <option value="fha">FHA ({FHA_UPFRONT_PCT}% upfront insurance)</option>
              <option value="va">VA (funding fee by down payment)</option>
              <option value="usda">USDA guaranteed ({USDA_UPFRONT_PCT}% upfront fee)</option>
            </select>
          </label>
          {deal.program === "va" && (
            <>
              <label className={checkCls}><input type="checkbox" className="mt-1" checked={deal.vaFirst} onChange={(e) => set("vaFirst", e.target.checked)} /><span>First time using the VA home loan benefit</span></label>
              <label className={checkCls}><input type="checkbox" className="mt-1" checked={deal.vaExempt} onChange={(e) => set("vaExempt", e.target.checked)} /><span>Exempt from the funding fee, for example with VA disability compensation</span></label>
            </>
          )}
          {deal.program !== "conventional" && <label className={`${checkCls} sm:col-span-2`}><input type="checkbox" className="mt-1" checked={deal.financeFee} onChange={(e) => set("financeFee", e.target.checked)} /><span>Add the program&apos;s upfront fee to the loan instead of paying it at closing</span></label>}
          {deal.program === "fha" && loan > 0 && downPct < 3.5 - 1e-9 && <p className="text-xs leading-5 text-amber-700 sm:col-span-2 dark:text-amber-300">FHA loans generally need at least 3.5% down. Check the loan amount.</p>}
          {deal.program === "usda" && <p className="text-xs leading-5 text-slate-500 sm:col-span-2 dark:text-slate-400">The 1% figure is from USDA&apos;s January 2026 program overview, which also lists a 0.35% annual fee and a $25 technology fee. This estimate leaves those two out. Fees can change, so confirm them with your lender.</p>}
          {field("Interest rate (%)", deal.rate, text("rate"), { placeholder: "For interest at closing" })}
          <label className="text-sm">
            <div className={labelCls}>Closing date</div>
            <input className={inputCls} type="date" value={deal.date} onChange={(e) => set("date", e.target.value)} />
          </label>
          {field("Discount points (% of loan)", deal.points, text("points"), { placeholder: "0", tip: "Paid to lower the rate. One point is 1% of the loan." })}
          {field("HOA, condo or co-op fees ($)", deal.hoa, text("hoa"), { placeholder: "0", tip: "Transfer, application, capital contribution and move-in fees." })}
        </div>
      </div>
      <Disclosure className={cardCls} startOpen={deal.earnest !== "" || deal.paid !== "" || deal.sellerCredit !== "" || deal.lenderCredit !== "" || deal.proration !== ""} summary="Already paid, credits and adjustments (optional)">
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {field("Earnest money already paid ($)", deal.earnest, text("earnest"), { placeholder: "0" })}
          {field("Fees already paid before closing ($)", deal.paid, text("paid"), { placeholder: "0", tip: "For example an inspection or appraisal you have paid. It stays in your total cost but comes off what you still bring." })}
          {field("Seller credit ($)", deal.sellerCredit, text("sellerCredit"), { placeholder: "0", tip: "Money the seller gives toward your costs. Loan programs limit how much." })}
          {field("Lender credit ($)", deal.lenderCredit, text("lenderCredit"), { placeholder: "0", tip: "Often given in exchange for a higher rate." })}
          {signedField("Tax and fee adjustment you owe ($)", "Taxes or dues the seller paid ahead. Enter a negative number if the seller owes you.")}
        </div>
      </Disclosure>
    </>
  );
}

export function CashToClose({ result, hasLoan }: { result: ClosingResult; hasLoan: boolean }) {
  const rows: [string, number][] = [
    ["Down payment", result.downPayment],
    ["Loan and closing costs, including taxes", result.total],
    ["Prepaids and escrow", result.prepaids],
    ...(result.proration ? [["Tax and fee adjustments", result.proration] as [string, number]] : []),
    ...(result.sellerCredit ? [["Seller credit", -result.sellerCredit] as [string, number]] : []),
    ...(result.lenderCredit ? [["Lender credit", -result.lenderCredit] as [string, number]] : []),
    ...(result.earnestMoney ? [["Earnest money already paid", -result.earnestMoney] as [string, number]] : []),
    ...(result.paidEarly ? [["Fees already paid before closing", -result.paidEarly] as [string, number]] : []),
  ];
  const credits = result.sellerCredit + result.lenderCredit;
  const range = cashRange(result);
  const signed = (n: number) => (n < 0 ? `-${money(-n)}` : money(n));
  return (
    <div className={cardCls}>
      <div className={headCls}>Estimated cash to close</div>
      <div className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
        {rows.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><span>{label}</span><span className="font-semibold text-slate-900 dark:text-slate-100">{value < 0 ? `-${money(-value)}` : money(value)}</span></div>)}
        <div className="flex justify-between gap-3 border-t border-slate-200 pt-2 dark:border-slate-800"><span className="font-semibold text-slate-900 dark:text-slate-100">Still to bring to closing</span><span className="text-lg font-bold text-slate-900 dark:text-slate-100">{signed(result.cashToClose)}</span></div>
        {result.earnestMoney + result.paidEarly > 0 && <div className="flex justify-between gap-3 text-xs"><span>All the cash the purchase takes, including what you have paid</span><span className="font-semibold">{money(result.cash)}</span></div>}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-xs text-slate-600 dark:text-slate-400">
        {([["Lower", range.low], ["Estimate", result.cashToClose], ["Higher", range.high]] as const).map(([label, value]) => (
          <div key={label} className="rounded-lg bg-slate-50 px-1 py-2 dark:bg-slate-800">
            <dt>{label}</dt>
            <dd className="mt-0.5 whitespace-nowrap text-sm font-semibold text-slate-900 dark:text-slate-100">{signed(value)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1.5 text-xs leading-5 text-slate-500 dark:text-slate-400">Lower and higher assume fees and prepaid items still to be paid come in {ESTIMATE_SWING_PCT}% under or over, with taxes unchanged. This is a rough range, not a probability.</p>
      {result.financedFee > 0 && <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">{money(result.financedFee)} of program fee is added to the loan, which becomes {money(result.loanTotal)}. You repay it with interest.</p>}
      {hasLoan && result.prepaidInterest === null && <p className="mt-3 text-xs font-medium leading-5 text-amber-700 dark:text-amber-300">Interest due at closing is not included yet. Enter the interest rate and closing date.</p>}
      {credits > result.total + result.prepaids && <p className="mt-3 text-xs font-medium leading-5 text-amber-700 dark:text-amber-300">The credits are larger than your costs. Lenders usually do not allow credits to be paid out or to cover the down payment.</p>}
    </div>
  );
}
