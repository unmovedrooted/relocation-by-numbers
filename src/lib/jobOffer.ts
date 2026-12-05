import { estimateNetBreakdown, EMPLOYEE_401K_LIMIT } from "./wageTax";
import { findCity } from "./cities";
import { governmentCity, governmentState } from "./governmentData";
import { nonHousingPriceLevel } from "./mortgageExtras";
import type { StateCode } from "./states";
import type { FilingStatus } from "./tax";

/**
 * Compares a current job with an out-of-state offer as whole packages: pay after tax, retirement money, health premiums and cost of
 * living on both sides, the relocation package and signing bonus after tax, the raise needed to break even, and what leaving early
 * would cost under a clawback.
 *
 * Taxes come from the same wage tax engine as the site's other calculators (annual liability, not paycheck withholding).
 */

export type Job = {
  state: StateCode;
  cityId: string;
  salary: number;
  bonus: number;
  /** Your own 401(k) contribution, percent of salary. */
  contribPct: number;
  /** Employer match: this percent of what you contribute... */
  matchRatePct: number;
  /** ...on contributions up to this percent of salary. */
  matchCapPct: number;
  /** Your share of health premiums per month, assumed to come out before tax. */
  premiumMonthly: number;
  /** Monthly rent or mortgage; null uses the Census median rent for the city. */
  housingMonthly: number | null;
};

export type OfferInputs = {
  filing: FilingStatus;
  current: Job;
  offer: Job;
  /** Everything besides housing that you spend each month where you live now. */
  otherMonthly: number;
  /** The same after the move; null scales your current figure by the two places' price levels. */
  otherMonthlyOffer: number | null;
  signingBonus: number;
  relocationPackage: number;
  /** "taxable" for most employees; "taxFree" for an Armed Forces PCS move or intelligence community relocation; "grossedUp" when the employer pays the tax. */
  relocationTax: "taxable" | "taxFree" | "grossedUp";
  movingCost: number;
  clawbackMonths: number;
  clawbackType: "prorated" | "full";
  clawbackIncludesRelocation: boolean;
  leaveAfterMonths: number;
};

const nn = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

const realCity = (id: string) => {
  const c = findCity(id);
  return c && !c.id.startsWith("other-") ? c : null;
};

/** Census median rent for the city, falling back to the state's. */
export function typicalRent(state: StateCode, cityId: string): number {
  return realCity(cityId)?.defaultRent ?? governmentState(state)?.census?.rentUsed ?? 0;
}

const priceLevel = (job: Job) => nonHousingPriceLevel((realCity(job.cityId) ? governmentCity(job.cityId)?.rpp : null) ?? governmentState(job.state)?.rpp);

/** Other monthly spending after the move, scaled by the two places' price levels for goods and services. */
export function scaledOtherSpending(i: Pick<OfferInputs, "current" | "offer" | "otherMonthly">): number {
  const here = priceLevel(i.current);
  const there = priceLevel(i.offer);
  const base = nn(i.otherMonthly);
  return here && there ? (base * there) / here : base;
}

export type Side = Readonly<{
  salary: number;
  bonus: number;
  match: number;
  contribution: number;
  premiums: number;
  taxes: number;
  takeHome: number;
  housing: number;
  other: number;
  /** Take-home pay after living costs: what is left to spend or save outside the 401(k). */
  leftOver: number;
  /** Left over plus your 401(k) contribution and the employer match. */
  annualValue: number;
  totalCompensation: number;
}>;

function wages(job: Job, extra = 0) {
  return Math.max(0, nn(job.salary) + nn(job.bonus) - nn(job.premiumMonthly) * 12) + extra;
}
const contributionOf = (job: Job) => Math.min((nn(job.salary) * nn(job.contribPct)) / 100, EMPLOYEE_401K_LIMIT);

function breakdown(job: Job, filing: FilingStatus, extra = 0) {
  return estimateNetBreakdown({
    grossAnnual: wages(job, extra), state: job.state, filing, k401Pct: 0,
    k401Dollar: contributionOf(job), cityId: realCity(job.cityId)?.id,
  });
}

export function side(job: Job, filing: FilingStatus, otherMonthly: number): Side {
  const b = breakdown(job, filing);
  const contribution = b.k401;
  const matched = nn(job.salary) > 0 ? Math.min((contribution / nn(job.salary)) * 100, nn(job.matchCapPct)) : 0;
  const match = (nn(job.salary) * matched * nn(job.matchRatePct)) / 10_000;
  const housing = (job.housingMonthly === null ? typicalRent(job.state, job.cityId) : nn(job.housingMonthly)) * 12;
  const other = nn(otherMonthly) * 12;
  const leftOver = b.net - housing - other;
  return {
    salary: nn(job.salary), bonus: nn(job.bonus), match, contribution, premiums: nn(job.premiumMonthly) * 12, taxes: b.totalTax,
    takeHome: b.net, housing, other, leftOver, annualValue: leftOver + contribution + match, totalCompensation: nn(job.salary) + nn(job.bonus) + match,
  };
}

/** What is left of a one-time taxable payment after the extra tax it adds in the new job. */
export function afterTax(job: Job, filing: FilingStatus, payment: number): number {
  const p = nn(payment);
  if (p === 0) return 0;
  const added = breakdown(job, filing, p).totalTax - breakdown(job, filing).totalTax;
  return p - added;
}

const MAX_SALARY = 5_000_000;

/** The offer salary at which the offer is worth exactly as much each year as the current job, everything else unchanged. */
export function breakEvenSalary(i: OfferInputs): number | null {
  const target = side(i.current, i.filing, i.otherMonthly).annualValue;
  const other = i.otherMonthlyOffer ?? scaledOtherSpending(i);
  const valueAt = (salary: number) => side({ ...i.offer, salary }, i.filing, other).annualValue;
  if (valueAt(MAX_SALARY) < target) return null;
  let lo = 0;
  let hi = MAX_SALARY;
  for (let k = 0; k < 40 && hi - lo > 1; k++) {
    const mid = (lo + hi) / 2;
    if (valueAt(mid) >= target) hi = mid;
    else lo = mid;
  }
  return hi;
}

export type Repayment = Readonly<{ month: number; repay: number; youKept: number; outOfPocket: number }>;

/** What leaving after `month` months costs: employers usually ask for the gross amount, which is more than you received after tax. */
export function repaymentAt(i: OfferInputs, month: number): Repayment {
  const period = Math.round(nn(i.clawbackMonths));
  const m = nn(month);
  const fraction = period === 0 || m >= period ? 0 : i.clawbackType === "full" ? 1 : (period - m) / period;
  const reloc = i.clawbackIncludesRelocation ? nn(i.relocationPackage) : 0;
  const gross = nn(i.signingBonus) + reloc;
  const kept = netOneTimes(i).signing + (i.clawbackIncludesRelocation ? netOneTimes(i).relocation : 0);
  return { month: m, repay: gross * fraction, youKept: kept * fraction, outOfPocket: (gross - kept) * fraction };
}

/** Signing bonus and relocation package after tax. Both are added on top of the new job's pay in the same year. */
export function netOneTimes(i: OfferInputs): { signing: number; relocation: number; total: number } {
  const signing = nn(i.signingBonus);
  const reloc = nn(i.relocationPackage);
  const taxableReloc = i.relocationTax === "taxable" ? reloc : 0;
  const together = afterTax(i.offer, i.filing, signing + taxableReloc);
  const signingNet = signing + taxableReloc > 0 ? (together * signing) / (signing + taxableReloc) : 0;
  const relocationNet = i.relocationTax === "taxable" ? together - signingNet : reloc;
  return { signing: signingNet, relocation: relocationNet, total: signingNet + relocationNet };
}

export type OfferResult = Readonly<{
  current: Side;
  offer: Side;
  offerOtherMonthly: number;
  /** Offer minus current, each year. */
  yearlyDifference: number;
  oneTimes: { signing: number; relocation: number; total: number };
  movingCost: number;
  /** The yearly difference plus the one-time money, minus what the move costs you. */
  firstYearDifference: number;
  /** Months of the yearly gain needed to recover moving costs not covered by the one-time money; null when it is never recovered. */
  paybackMonths: number | null;
  breakEvenSalary: number | null;
  /** Break-even offer salary minus current salary. */
  raiseNeeded: number | null;
  clawback: Repayment;
  clawbackSchedule: readonly Repayment[];
}>;

export function evaluateOffer(i: OfferInputs): OfferResult {
  const offerOther = i.otherMonthlyOffer ?? scaledOtherSpending(i);
  const current = side(i.current, i.filing, i.otherMonthly);
  const offer = side(i.offer, i.filing, offerOther);
  const yearlyDifference = offer.annualValue - current.annualValue;
  const oneTimes = netOneTimes(i);
  const movingCost = nn(i.movingCost);
  const uncovered = movingCost - oneTimes.total;
  const paybackMonths = uncovered <= 0 ? 0 : yearlyDifference > 0 ? (uncovered / yearlyDifference) * 12 : null;
  const needed = breakEvenSalary(i);
  const period = Math.round(nn(i.clawbackMonths));
  const months = [...new Set([0, 6, 12, 18, 24].filter((m) => m < period))];
  return {
    current, offer, offerOtherMonthly: offerOther, yearlyDifference, oneTimes, movingCost,
    firstYearDifference: yearlyDifference + oneTimes.total - movingCost,
    paybackMonths, breakEvenSalary: needed, raiseNeeded: needed === null ? null : needed - nn(i.current.salary),
    clawback: repaymentAt(i, i.leaveAfterMonths),
    clawbackSchedule: months.map((m) => repaymentAt(i, m)),
  };
}

export const DEFAULT_OFFER: OfferInputs = {
  filing: "single",
  current: { state: "il", cityId: "chicago-il", salary: 90_000, bonus: 5_000, contribPct: 6, matchRatePct: 50, matchCapPct: 6, premiumMonthly: 150, housingMonthly: null },
  offer: { state: "tx", cityId: "austin-tx", salary: 100_000, bonus: 5_000, contribPct: 6, matchRatePct: 100, matchCapPct: 4, premiumMonthly: 250, housingMonthly: null },
  otherMonthly: 2_000,
  otherMonthlyOffer: null,
  signingBonus: 10_000,
  relocationPackage: 8_000,
  relocationTax: "taxable",
  movingCost: 7_000,
  clawbackMonths: 24,
  clawbackType: "prorated",
  clawbackIncludesRelocation: true,
  leaveAfterMonths: 12,
};
