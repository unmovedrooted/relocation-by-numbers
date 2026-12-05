import { closingCosts, type ClosingInputs, type ClosingResult, type LoanProgram } from "./closingCosts";

/**
 * What a buyer's closing estimate means for them: what is left afterward, how it moves with the down payment, and how it lines up
 * with a lender's Loan Estimate. The savings bands are a planning guide, not a lending rule.
 */

const nn = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

export type ReadinessInputs = Readonly<{
  cashToClose: number;
  /** null when not entered; nothing can be said without it. */
  savings: number | null;
  moving: number | null;
  /** Repairs and furnishing needed right away. */
  setup: number | null;
  /** Essential monthly spending after the move, including the new housing payment. */
  monthlyEssentials: number | null;
}>;

export type ReadinessBand = "short" | "thin" | "workable" | "strong";

export type Readiness = Readonly<{
  remaining: number;
  /** Share of the savings these costs use up, percent; null when they come to more than the savings. */
  usedPct: number | null;
  /** Months of essential expenses the remaining money covers; null without a monthly figure. */
  months: number | null;
  /** "short" can be known without a monthly figure; the others need one. */
  band: ReadinessBand | null;
  /** Costs not entered, so nothing was subtracted for them. */
  missing: readonly ("moving" | "setup")[];
}>;

export function readiness(i: ReadinessInputs): Readiness | null {
  if (i.savings === null || !Number.isFinite(i.savings)) return null;
  // Credits larger than the costs are not paid out as cash, so closing never adds to savings.
  const remaining = nn(i.savings) - Math.max(0, i.cashToClose) - nn(i.moving ?? 0) - nn(i.setup ?? 0);
  const essentials = nn(i.monthlyEssentials ?? 0);
  const months = essentials > 0 ? Math.max(0, remaining) / essentials : null;
  const band: ReadinessBand | null = remaining < 0 ? "short" : months === null ? null : months < 3 ? "thin" : months < 6 ? "workable" : "strong";
  const missing = [...(i.moving === null ? ["moving" as const] : []), ...(i.setup === null ? ["setup" as const] : [])];
  const savings = nn(i.savings);
  const usedPct = savings > 0 && remaining >= 0 ? ((savings - remaining) / savings) * 100 : null;
  return { remaining, usedPct, months, band, missing };
}

/** How far cash to close moves if every fee and prepaid item came in this much lower or higher. Taxes and credits stay put. */
export const ESTIMATE_SWING_PCT = 25;

export function cashRange(r: ClosingResult, swingPct: number = ESTIMATE_SWING_PCT): { low: number; high: number } {
  // What is already paid is known, so it does not swing.
  const swing = (Math.max(0, r.fees + r.prepaids - r.paidEarly) * nn(swingPct)) / 100;
  return { low: r.cashToClose - swing, high: r.cashToClose + swing };
}

const DOWN_CHOICES: Record<LoanProgram, readonly number[]> = { conventional: [3, 5, 10, 20], fha: [3.5, 5, 10, 20], va: [0, 5, 10, 20], usda: [0, 5, 10, 20] };

export type DownRow = Readonly<{ downPct: number; downPayment: number; loan: number; cashToClose: number; current: boolean }>;

/** The same purchase at several down payments. Mortgage insurance and rate differences are not part of it. */
export function downPaymentRows(i: ClosingInputs): DownRow[] {
  const price = nn(i.price);
  if (price === 0 || nn(i.loan) === 0) return [];
  const mine = Math.max(0, ((price - nn(i.loan)) / price) * 100);
  const choices: { pct: number; current: boolean }[] = DOWN_CHOICES[i.loanProgram ?? "conventional"].map((pct) => ({ pct, current: Math.abs(pct - mine) < 0.05 }));
  if (!choices.some((c) => c.current)) choices.push({ pct: mine, current: true });
  return choices
    .sort((a, b) => a.pct - b.pct)
    .map(({ pct, current }) => {
      const loan = current ? nn(i.loan) : price * (1 - pct / 100);
      const r = closingCosts({ ...i, loan });
      return { downPct: pct, downPayment: r.downPayment, loan, cashToClose: r.cashToClose, current };
    });
}

/** The figures a Loan Estimate states, by where the form puts them. */
export const LE_ROWS = [
  { key: "totalClosing", label: "Total closing costs", where: "page 2, section J" },
  { key: "taxes", label: "Taxes and government fees", where: "page 2, section E" },
  { key: "prepaids", label: "Prepaids and initial escrow", where: "page 2, sections F and G" },
  { key: "cashToClose", label: "Estimated cash to close", where: "page 2, Calculating Cash to Close" },
  { key: "fiveYears", label: "Paid in 5 years", where: "page 3, Comparisons" },
] as const;

export type LeKey = (typeof LE_ROWS)[number]["key"];

/** Two lenders' "paid in 5 years" figures. cheaper is null when they match; the result is null until both are entered. */
export function compareFiveYears(first: number | null, second: number | null): { cheaper: 0 | 1 | null; gap: number } | null {
  if (first === null || second === null || !Number.isFinite(first) || !Number.isFinite(second)) return null;
  const gap = Math.abs(first - second);
  return { cheaper: gap < 1 ? null : first < second ? 0 : 1, gap };
}

/** Our estimate arranged the way a Loan Estimate adds it up. We do not estimate the 5-year figure. */
export function asLoanEstimate(r: ClosingResult): Record<LeKey, number | null> {
  return {
    // The form counts a program fee added to the loan among the closing costs, and takes lender credits off them.
    totalClosing: r.total + r.prepaids + r.financedFee - r.lenderCredit,
    taxes: r.governmentFees,
    prepaids: r.prepaids,
    // A Loan Estimate does not take off fees you have already paid; the Closing Disclosure does that later.
    cashToClose: r.cashToClose + r.paidEarly,
    fiveYears: null,
  };
}
