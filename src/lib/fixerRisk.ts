import { analyze, bounded, loanFactors, type FixerInputs } from "./fixerUpper";
import { LIMITS, capped } from "./inputLimits";

/**
 * What can go wrong with a fixer-upper, what it takes in cash, and how it compares with buying a finished home or renting it out.
 * Every scenario runs the same math as the main calculation with one or more inputs changed. They are illustrations, not odds.
 */

const nn = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

// ── Downside scenarios ──

type Scenario = Readonly<{ key: string; label: string; change: (i: FixerInputs) => FixerInputs; overrunPct?: number; loanOnly?: boolean }>;

const longer = (months: number) => (i: FixerInputs): FixerInputs => ({ ...i, months: nn(i.months) + months });
const worthLess = (pct: number) => (i: FixerInputs): FixerInputs => ({ ...i, arv: nn(i.arv) * (1 - pct / 100) });
const dearer = (points: number) => (i: FixerInputs): FixerInputs => ({ ...i, ratePct: nn(i.ratePct) + points });
const same = (i: FixerInputs) => i;

export const SCENARIOS: readonly Scenario[] = [
  { key: "overrun15", label: "Renovation runs 15% over", change: same, overrunPct: 15 },
  { key: "overrun30", label: "Renovation runs 30% over", change: same, overrunPct: 30 },
  { key: "delay3", label: "Work takes 3 months longer", change: longer(3) },
  { key: "delay6", label: "Work takes 6 months longer", change: longer(6) },
  { key: "value5", label: "Finished value 5% lower", change: worthLess(5) },
  { key: "value10", label: "Finished value 10% lower", change: worthLess(10) },
  { key: "value15", label: "Finished value 15% lower", change: worthLess(15) },
  { key: "rate1", label: "Loan rate 1 point higher", change: dearer(1), loanOnly: true },
  { key: "rate2", label: "Loan rate 2 points higher", change: dearer(2), loanOnly: true },
  { key: "combined", label: "15% over, 3 months late and worth 10% less", change: (i) => worthLess(10)(longer(3)(i)), overrunPct: 15 },
];

export type StressRow = Readonly<{ key: string; label: string; profit: number; changeFromPlan: number; maxOffer: number | null; cashNeeded: number }>;

export function stressTests(i: FixerInputs): StressRow[] {
  const plan = analyze(i);
  return SCENARIOS.filter((s) => !s.loanOnly || i.financing === "loan").map((s) => {
    const r = analyze(s.change(i), s.overrunPct ?? 0);
    return { key: s.key, label: s.label, profit: r.profit, changeFromPlan: r.profit - plan.profit, maxOffer: r.maxOffer, cashNeeded: r.cashNeeded };
  });
}

// ── Cash on hand ──

/** Months of carrying costs suggested as an emergency reserve: a planning figure, not a rule. */
export const RESERVE_MONTHS = 6;

export function suggestedReserve(entered: FixerInputs): number {
  const i = bounded(entered);
  const monthly = nn(i.taxMonthly) + nn(i.insuranceMonthly) + nn(i.utilitiesMonthly) + nn(i.tempHousingMonthly ?? 0);
  // The first month's loan payment per dollar: interest alone, or interest and principal when the loan is being repaid.
  const first = loanFactors(i.ratePct, 1, i.interestOnly, i.termYears);
  const payment = i.financing === "loan" ? analyze(i).loanAmount * (first.interest + first.principal) : 0;
  return Math.ceil(((monthly + payment) * RESERVE_MONTHS) / 100) * 100;
}

export type CashCase = Readonly<{ needed: number; reserve: number; total: number; /** Cash still missing; null when no savings figure was given. */ shortfall: number | null }>;
export type CashPlan = Readonly<{ plan: CashCase; downside: CashCase }>;

/** The out-of-pocket cash to finish, on plan and in the combined downside, with a reserve kept aside. */
export function cashPlan(i: FixerInputs, reserve: number, available: number | null): CashPlan {
  const make = (needed: number): CashCase => {
    const total = needed + nn(reserve);
    return { needed, reserve: nn(reserve), total, shortfall: available === null ? null : Math.max(0, total - nn(available)) };
  };
  return { plan: make(analyze(i).cashNeeded), downside: make(stressTests(i).find((r) => r.key === "combined")!.cashNeeded) };
}

// ── Against a move-in-ready home ──

export type ReadyComparison = Readonly<{
  fixerTotal: number;
  readyTotal: number;
  /** Positive when the fixer-upper costs more. */
  difference: number;
  temporaryHousing: number;
  /** The highest price for the fixer-upper that costs no more than the finished home; null when no price does. */
  matchingPrice: number | null;
}>;

/**
 * What it takes to get into a home you can live in. Tax, insurance and utilities are left out of both sides because they are paid on
 * either home; rent paid elsewhere while the work runs counts against the fixer-upper, as do its loan points and interest.
 */
export function compareWithReady(entered: FixerInputs, readyPrice: number, readyClosingPct: number): ReadyComparison | null {
  if (nn(readyPrice) === 0) return null;
  const i = bounded(entered);
  readyPrice = capped(readyPrice, LIMITS.amount);
  readyClosingPct = capped(readyClosingPct, LIMITS.pct);
  const total = (inputs: FixerInputs) => {
    const r = analyze(inputs);
    return nn(inputs.purchasePrice) + r.closing + r.premium + r.renovation + r.financingCosts + nn(inputs.months) * nn(inputs.tempHousingMonthly ?? 0);
  };
  const fixerTotal = total(i);
  const readyTotal = nn(readyPrice) * (1 + nn(readyClosingPct) / 100);
  // The total rises in a straight line with the price, so two points are enough to solve for the matching price.
  const atZero = total({ ...i, purchasePrice: 0 });
  const slope = (total({ ...i, purchasePrice: 1_000_000 }) - atZero) / 1_000_000;
  const matching = (readyTotal - atZero) / slope;
  return { fixerTotal, readyTotal, difference: fixerTotal - readyTotal, temporaryHousing: nn(i.months) * nn(i.tempHousingMonthly ?? 0), matchingPrice: matching >= 0 ? matching : null };
}

// ── As a rental ──

export type RentalInputs = {
  rentMonthly: number;
  vacancyPct: number;
  managementPct: number;
  maintenancePct: number;
  /** Anything else the owner pays each month: association dues, utilities, services. */
  otherMonthly: number;
  /** The long-term loan taken once the work is done, as a share of the finished value; 0 for none. */
  refiLtvPct: number;
  refiRatePct: number;
  refiTermYears: number;
  refiCostPct: number;
};

/** Planning starting points, all editable. */
export const RENTAL_DEFAULTS: Omit<RentalInputs, "rentMonthly"> = Object.freeze({
  vacancyPct: 8, managementPct: 8, maintenancePct: 8, otherMonthly: 0, refiLtvPct: 75, refiRatePct: 7, refiTermYears: 30, refiCostPct: 3,
});

export type RentalResult = Readonly<{
  /** Rent less vacancy, management, maintenance, property tax, insurance and other costs, a year, before any loan payment. */
  netOperatingIncome: number;
  newLoan: number;
  monthlyPayment: number;
  monthlyCashFlow: number;
  /** Money returned by the new loan after its costs and paying off the renovation loan; negative when you must add cash. */
  cashBack: number;
  cashLeftIn: number;
  /** Operating income as a share of all-in cost. */
  capRate: number | null;
  /** Yearly cash flow as a share of the cash left in the deal; null when none is left in. */
  cashOnCash: number | null;
  /** Operating income divided by loan payments; null without a new loan. */
  debtCoverage: number | null;
  breakEvenRent: number | null;
}>;

function levelPayment(principal: number, ratePct: number, termYears: number): number {
  if (principal <= 0) return 0;
  const n = Math.max(1, Math.round(nn(termYears) * 12));
  const r = nn(ratePct) / 100 / 12;
  return r === 0 ? principal / n : (principal * r) / (1 - Math.pow(1 + r, -n));
}

const dollars = (n: number) => `$${Math.round(Math.abs(n)).toLocaleString("en-US")}`;

/** The headline for a rental: cash flow first, then whether the finished home is worth what went into it. */
export function rentalVerdict(rental: RentalResult, surplus: number): { tone: "good" | "caution" | "risk"; text: string } {
  const flow = rental.monthlyCashFlow;
  const first = flow >= 0
    ? `As a rental this would clear about ${dollars(flow)} a month after expenses and the new loan.`
    : `As a rental this would lose about ${dollars(flow)} a month after expenses and the new loan.${rental.breakEvenRent === null ? "" : ` It breaks even at a rent of about ${dollars(rental.breakEvenRent)}.`}`;
  const second = surplus >= 0 ? `The finished home would be worth about ${dollars(surplus)} more than the project costs.` : `The project would cost about ${dollars(surplus)} more than the finished home is worth.`;
  return { tone: flow < 0 ? "risk" : surplus < 0 ? "caution" : "good", text: `${first} ${second}` };
}

/** null until a rent is entered: an unknown rent is not zero rent. */
export function rentalAnalysis(entered: FixerInputs, terms: RentalInputs): RentalResult | null {
  const i = bounded(entered);
  const t: RentalInputs = {
    ...terms, rentMonthly: capped(terms.rentMonthly, LIMITS.amount), otherMonthly: capped(terms.otherMonthly, LIMITS.amount),
    managementPct: capped(terms.managementPct, LIMITS.pct), maintenancePct: capped(terms.maintenancePct, LIMITS.pct),
    refiRatePct: capped(terms.refiRatePct, LIMITS.ratePct), refiTermYears: capped(terms.refiTermYears, LIMITS.years), refiCostPct: capped(terms.refiCostPct, LIMITS.pct),
  };
  const rent = nn(t.rentMonthly);
  if (rent === 0) return null;
  const vacancy = Math.min(100, nn(t.vacancyPct)) / 100;
  const management = nn(t.managementPct) / 100;
  const maintenance = nn(t.maintenancePct) / 100;
  const fixedYear = (nn(i.taxMonthly) + nn(i.insuranceMonthly) + nn(t.otherMonthly)) * 12;
  // Management is charged on rent collected; maintenance is set aside on the full rent.
  const keptPerRentDollar = (1 - vacancy) * (1 - management) - maintenance;
  const noi = rent * 12 * keptPerRentDollar - fixedYear;
  const r = analyze(i);
  const newLoan = (nn(i.arv) * Math.min(100, nn(t.refiLtvPct))) / 100;
  const monthlyPayment = levelPayment(newLoan, t.refiRatePct, t.refiTermYears);
  const cashBack = newLoan * (1 - nn(t.refiCostPct) / 100) - r.loanPayoff;
  const cashLeftIn = r.cashNeeded - cashBack;
  const yearly = noi - monthlyPayment * 12;
  return {
    netOperatingIncome: noi, newLoan, monthlyPayment, monthlyCashFlow: yearly / 12, cashBack, cashLeftIn,
    capRate: r.allInCost > 0 ? noi / r.allInCost : null,
    cashOnCash: cashLeftIn > 0 ? yearly / cashLeftIn : null,
    debtCoverage: monthlyPayment > 0 ? noi / (monthlyPayment * 12) : null,
    breakEvenRent: keptPerRentDollar > 0 ? (fixedYear + monthlyPayment * 12) / (12 * keptPerRentDollar) : null,
  };
}

// ── Your own downside ──

export type CustomCase = Readonly<{ overrunPct: number; extraMonths: number; valueDropPct: number; ratePoints: number }>;

/** The visitor's own combination of things going wrong; null when nothing is changed. */
export function customStress(i: FixerInputs, c: CustomCase): StressRow | null {
  const overrun = nn(c.overrunPct);
  const months = nn(c.extraMonths);
  const drop = Math.min(100, nn(c.valueDropPct));
  const points = i.financing === "loan" ? nn(c.ratePoints) : 0;
  if (overrun + months + drop + points === 0) return null;
  const plan = analyze(i);
  const r = analyze(dearer(points)(worthLess(drop)(longer(months)(i))), overrun);
  return { key: "custom", label: "Your own case", profit: r.profit, changeFromPlan: r.profit - plan.profit, maxOffer: r.maxOffer, cashNeeded: r.cashNeeded };
}

// ── Cash while the work runs ──

export type DrawTerms = Readonly<{
  /** Share of the renovation paid to contractors before work starts, percent. */
  depositPct: number;
  /** Months between paying a contractor and the lender paying its share back; 0 when the lender pays at once. */
  lagMonths: number;
  /** Months the construction takes; null spreads it over the whole holding period. */
  workMonths: number | null;
}>;

export const DRAW_DEFAULTS = Object.freeze({ depositPct: 10, lagMonths: 1 });

export type DrawMonth = Readonly<{ month: number; paid: number; reimbursed: number; /** Your own money in the project so far. */ own: number }>;
export type DrawSchedule = Readonly<{ months: readonly DrawMonth[]; peak: number; peakMonth: number; /** Your own money once every draw has arrived. */ end: number }>;

/**
 * Month by month, for a renovation the lender pays back in draws after contractors are paid. Month 0 is the purchase. Contractors get
 * a deposit, then equal payments over the construction months. Carrying costs and loan payments are spread evenly over the holding
 * period; interest is the same total as in the main result, which charges it on the whole loan. null when no renovation is financed.
 */
export function drawSchedule(entered: FixerInputs, t: DrawTerms): DrawSchedule | null {
  const i = bounded(entered);
  const r = analyze(i);
  if (i.financing !== "loan" || !i.financeRenovation || r.renovation <= 0 || r.loanAmount <= 0) return null;
  const share = Math.min(100, nn(i.loanToCostPct)) / 100;
  const price = nn(i.purchasePrice);
  const holding = Math.min(120, Math.ceil(nn(i.months)));
  const work = holding === 0 ? 0 : Math.min(holding, Math.max(1, Math.round(t.workMonths === null || nn(t.workMonths) === 0 ? holding : t.workMonths)));
  const lag = Math.min(24, Math.round(nn(t.lagMonths)));
  const deposit = work === 0 ? 1 : Math.min(100, nn(t.depositPct)) / 100;
  const length = Math.max(holding, work + lag) + 1;
  const paid = Array<number>(length).fill(0);
  const back = Array<number>(length).fill(0);
  const contractor = (month: number, amount: number) => {
    paid[month] += amount;
    back[month + lag] += amount * share;
  };
  paid[0] += price * (1 - share) + r.closing + r.premium + r.points;
  contractor(0, r.renovation * deposit);
  for (let m = 1; m <= work; m++) contractor(m, (r.renovation * (1 - deposit)) / work);
  const carrying = r.holding + r.interest + (r.loanAmount - r.loanPayoff);
  if (holding === 0) paid[0] += carrying;
  else for (let m = 1; m <= holding; m++) paid[m] += carrying / holding;
  let own = 0;
  const months = paid.map((p, month) => {
    own += p - back[month];
    return { month, paid: p, reimbursed: back[month], own };
  });
  const top = months.reduce((a, b) => (b.own > a.own ? b : a));
  return { months, peak: top.own, peakMonth: top.month, end: own };
}
