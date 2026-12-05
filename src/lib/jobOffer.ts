import { estimateNetBreakdown, EMPLOYEE_401K_LIMIT } from "./wageTax";
import { findCity } from "./cities";
import { governmentCity, governmentState } from "./governmentData";
import { nonHousingPriceLevel } from "./mortgageExtras";
import type { StateCode } from "./states";
import type { FilingStatus } from "./tax";

/**
 * Compares a current job with an out-of-state offer as whole packages: pay after tax, retirement money, health premiums and cost of
 * living on both sides, the relocation package and signing bonus after tax, the raise needed to break even, and what leaving early
 * would cost under a clawback. Money you can spend is kept apart from retirement and health savings and from company stock.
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

  // Everything below is optional. Left out, it counts as nothing (or as the usual case).
  /** Share of the stated bonus you expect to be paid, percent; left out means all of it. */
  bonusPayoutPct?: number;
  /** Roth contributions come out after tax; left out means traditional, before income tax. */
  k401Type?: "traditional" | "roth";
  /** False when your health premium comes out of pay after tax. */
  premiumsPreTax?: boolean;
  /** Company stock that vests in a typical year, at today's price; taxed as pay. */
  stockAnnual?: number;
  /**
   * Stock vesting in each of the first four years, when it is uneven. Yearly comparisons then use the four-year average, the first
   * year uses year one, and years after the fourth use `stockAnnual`.
   */
  stockSchedule?: readonly number[];
  /** The health plan's out-of-pocket maximum a year, used to test a bad health year. */
  outOfPocketMax?: number;
  /** Other money the employer puts into your retirement each year, such as a pension or non-matching contribution. */
  pensionAnnual?: number;
  /** Employer contribution to a health savings account each year. */
  hsaEmployerAnnual?: number;
  /** What you expect to pay in deductibles and other out-of-pocket medical costs each year. */
  medicalAnnual?: number;
  commuteMonthly?: number;
  commuteHoursWeek?: number;
  ptoDays?: number;
  /** How the employer match becomes yours; left out means at once. */
  vesting?: Vesting;
  /** Yearly raise above inflation, percent, used for the years ahead. */
  raisePct?: number;
};

/** "cliff": nothing until the year is reached, then all. "graded": equal steps each year up to the year given. */
export type Vesting = { type: "immediate" | "cliff" | "graded"; years: number };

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
  /** Change in a partner's yearly take-home pay caused by the move; negative when income is lost. */
  partnerChangeAnnual?: number;
  /** Money you give up by leaving now: unvested match, stock or bonus. */
  forfeitedOnLeaving?: number;
  /** Yearly rise in rent or housing cost above inflation, percent, used for the years ahead. */
  housingRisePct?: number;
};

/** Entries beyond these are mistakes; capping them keeps the arithmetic finite. */
const MAX_AMOUNT = 1_000_000_000;
const MAX_GROWTH_PCT = 100;
const nn = (v: number) => (Number.isFinite(v) && v > 0 ? Math.min(v, MAX_AMOUNT) : 0);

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
  /** The bonus you expect to be paid. */
  bonus: number;
  match: number;
  contribution: number;
  premiums: number;
  /** Tax on pay, not counting stock. */
  taxes: number;
  takeHome: number;
  housing: number;
  other: number;
  medical: number;
  commute: number;
  /** Take-home pay after living costs: the money you can actually spend or save outside retirement accounts. */
  leftOver: number;
  /** Employer pension or other contributions, and the employer's health savings account money. */
  employerSavings: number;
  /** Your 401(k) contribution, the match and the other employer savings. */
  savings: number;
  /** Vested company stock after the tax it adds. */
  stock: number;
  /** Spendable money, savings and stock together. */
  annualValue: number;
  totalCompensation: number;
}>;

export const SCHEDULE_YEARS = 4;

/** Stock vesting in year `year`, counting from zero. */
export function stockInYear(job: Job, year: number): number {
  if (!job.stockSchedule || year >= SCHEDULE_YEARS) return nn(job.stockAnnual ?? 0);
  return nn(job.stockSchedule[year] ?? 0);
}

/** The yearly stock figure used for a typical year. */
export function typicalStock(job: Job): number {
  if (!job.stockSchedule) return nn(job.stockAnnual ?? 0);
  return Array.from({ length: SCHEDULE_YEARS }, (_, y) => stockInYear(job, y)).reduce((a, b) => a + b, 0) / SCHEDULE_YEARS;
}

/** In plain words, which stock the years-ahead totals count for a job; null when it has none. */
export function stockTreatment(job: Job): { scheduled: boolean; laterYears: number } | null {
  const scheduled = job.stockSchedule !== undefined;
  const laterYears = nn(job.stockAnnual ?? 0);
  const early = job.stockSchedule?.some((v) => nn(v) > 0) ?? false;
  return early || laterYears > 0 ? { scheduled, laterYears } : null;
}

/** The job as it is in one particular year, for stock that vests unevenly. */
const inStockYear = (job: Job, year: number): Job => ({ ...job, stockSchedule: undefined, stockAnnual: stockInYear(job, year) });

const expectedBonus = (job: Job) => (nn(job.bonus) * (job.bonusPayoutPct === undefined ? 100 : nn(job.bonusPayoutPct))) / 100;
const premiumsYear = (job: Job) => nn(job.premiumMonthly) * 12;

function wages(job: Job, extra = 0) {
  const beforeTaxPremiums = job.premiumsPreTax === false ? 0 : premiumsYear(job);
  return Math.max(0, nn(job.salary) + expectedBonus(job) - beforeTaxPremiums) + extra;
}
const contributionOf = (job: Job) => Math.min((nn(job.salary) * nn(job.contribPct)) / 100, EMPLOYEE_401K_LIMIT);

function breakdown(job: Job, filing: FilingStatus, extra = 0) {
  return estimateNetBreakdown({
    grossAnnual: wages(job, extra), state: job.state, filing, k401Pct: 0,
    k401Dollar: job.k401Type === "roth" ? 0 : contributionOf(job), cityId: realCity(job.cityId)?.id,
  });
}

export function side(job: Job, filing: FilingStatus, otherMonthly: number): Side {
  const b = breakdown(job, filing);
  const roth = job.k401Type === "roth";
  const contribution = roth ? Math.min(contributionOf(job), wages(job)) : b.k401;
  // A premium taken before tax is already out of the taxed pay. Any part larger than the pay is still owed.
  const unpaid = job.premiumsPreTax === false ? premiumsYear(job) : Math.max(0, premiumsYear(job) - nn(job.salary) - expectedBonus(job));
  const takeHome = b.net - (roth ? contribution : 0) - unpaid;
  const matched = nn(job.salary) > 0 ? Math.min((contribution / nn(job.salary)) * 100, nn(job.matchCapPct)) : 0;
  const match = (nn(job.salary) * matched * nn(job.matchRatePct)) / 10_000;
  const housing = (job.housingMonthly === null ? typicalRent(job.state, job.cityId) : nn(job.housingMonthly)) * 12;
  const other = nn(otherMonthly) * 12;
  const medical = nn(job.medicalAnnual ?? 0);
  const commute = nn(job.commuteMonthly ?? 0) * 12;
  const leftOver = takeHome - housing - other - medical - commute;
  const employerSavings = nn(job.pensionAnnual ?? 0) + nn(job.hsaEmployerAnnual ?? 0);
  const savings = contribution + match + employerSavings;
  const stockGross = typicalStock(job);
  const stock = stockGross === 0 ? 0 : stockGross - (breakdown(job, filing, stockGross).totalTax - b.totalTax);
  return {
    salary: nn(job.salary), bonus: expectedBonus(job), match, contribution, premiums: premiumsYear(job), taxes: b.totalTax,
    takeHome, housing, other, medical, commute, leftOver, employerSavings, savings, stock,
    annualValue: leftOver + savings + stock, totalCompensation: nn(job.salary) + expectedBonus(job) + match + employerSavings + stockGross,
  };
}

/** What is left of a one-time taxable payment after the extra tax it adds in the new job. */
export function afterTax(job: Job, filing: FilingStatus, payment: number): number {
  const p = nn(payment);
  if (p === 0) return 0;
  const stock = stockInYear(job, 0);
  const added = breakdown(job, filing, stock + p).totalTax - breakdown(job, filing, stock).totalTax;
  return p - added;
}

const MAX_SALARY = 5_000_000;
const signed = (v: number | undefined) => (v !== undefined && Number.isFinite(v) ? Math.max(-MAX_AMOUNT, Math.min(MAX_AMOUNT, v)) : 0);

/**
 * The offer salary at which the offer matches the current job each year, everything else unchanged: on total value, or on the money
 * you can spend alone ("leftOver"). A change in a partner's pay counts toward the offer.
 */
export function breakEvenSalary(i: OfferInputs, measure: "annualValue" | "leftOver" = "annualValue"): number | null {
  const target = side(i.current, i.filing, i.otherMonthly)[measure] - signed(i.partnerChangeAnnual);
  const other = i.otherMonthlyOffer ?? scaledOtherSpending(i);
  const valueAt = (salary: number) => side({ ...i.offer, salary }, i.filing, other)[measure];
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

/** The share of the employer match that is yours if you are still there after `years`. */
export function vestedShare(vesting: Vesting | undefined, years: number): number {
  if (!vesting || vesting.type === "immediate" || nn(vesting.years) === 0) return 1;
  if (vesting.type === "cliff") return years >= vesting.years ? 1 : 0;
  return Math.min(1, nn(years) / vesting.years);
}

export const HORIZONS = [1, 3, 5, 10] as const;

export type Horizon = Readonly<{
  years: number;
  /** Offer minus current over the whole period, with the one-time money, the move and anything given up. */
  total: number;
  /** The same for spendable money only. */
  spendable: number;
  /** Employer match in the offer that would not yet be yours. */
  unvested: number;
}>;

/**
 * Adds up the years ahead in today's money, under this year's tax rules: salaries and bonuses grow only by any raise above
 * inflation, and housing only by any rise above inflation. It assumes you are still in the job at the end of each period.
 */
export function projection(i: OfferInputs, horizons: readonly number[] = HORIZONS): Horizon[] {
  const offerOther = i.otherMonthlyOffer ?? scaledOtherSpending(i);
  const grow = (pct: number | undefined, year: number) => Math.pow(1 + Math.max(-50, Math.min(MAX_GROWTH_PCT, signed(pct))) / 100, year);
  const inYear = (job: Job, other: number, y: number) => {
    const factor = grow(job.raisePct, y);
    const rent = job.housingMonthly === null ? typicalRent(job.state, job.cityId) : nn(job.housingMonthly);
    return side({ ...inStockYear(job, y), salary: nn(job.salary) * factor, bonus: nn(job.bonus) * factor, housingMonthly: rent * grow(i.housingRisePct, y) }, i.filing, other);
  };
  const longest = Math.max(0, ...horizons);
  const years = Array.from({ length: longest }, (_, y) => ({ current: inYear(i.current, i.otherMonthly, y), offer: inYear(i.offer, offerOther, y) }));
  const once = netOneTimes(i).total - nn(i.movingCost);
  const forfeited = nn(i.forfeitedOnLeaving ?? 0);
  const partner = signed(i.partnerChangeAnnual);
  return horizons.map((n) => {
    const span = years.slice(0, n);
    const gap = span.reduce((sum, y) => sum + y.offer.annualValue - y.current.annualValue + partner, 0);
    const cash = span.reduce((sum, y) => sum + y.offer.leftOver - y.current.leftOver + partner, 0);
    const unvested = span.reduce((sum, y) => sum + y.offer.match, 0) * (1 - vestedShare(i.offer.vesting, n));
    return { years: n, total: gap + once - forfeited - unvested, spendable: cash + once - forfeited, unvested };
  });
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
  /** Offer minus current, each year, including any change in a partner's pay. */
  yearlyDifference: number;
  /** The parts of the yearly difference: money to spend, retirement and health savings, and stock. */
  spendableDifference: number;
  savingsDifference: number;
  stockDifference: number;
  /** The offer salary at which the money left to spend matches the current job. */
  spendableBreakEven: number | null;
  horizons: readonly Horizon[];
  oneTimes: { signing: number; relocation: number; total: number };
  movingCost: number;
  /** The first year's difference plus the one-time money, minus what the move costs you and any new match not yet yours. */
  firstYearDifference: number;
  /** Employer match in the offer that would not yet be yours after one year. */
  firstYearUnvested: number;
  /** Moving costs and money given up, less the one-time money; zero or below when that money covers them. */
  uncoveredCost: number;
  /** Months of extra spending money needed to recover the uncovered cost; null when there is no extra to recover it from. */
  paybackMonths: number | null;
  /** The yearly difference with the bonus and company stock taken out of both jobs. */
  differenceWithoutExtras: number;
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
  const partner = signed(i.partnerChangeAnnual);
  const yearlyDifference = offer.annualValue - current.annualValue + partner;
  const oneTimes = netOneTimes(i);
  const movingCost = nn(i.movingCost);
  const forfeited = nn(i.forfeitedOnLeaving ?? 0);
  const spendableDifference = offer.leftOver - current.leftOver + partner;
  // A moving bill is paid in cash, so only money you can spend recovers it: not retirement money or stock.
  const uncoveredCost = movingCost + forfeited - oneTimes.total;
  const paybackMonths = uncoveredCost <= 0 ? 0 : spendableDifference > 0 ? (uncoveredCost / spendableDifference) * 12 : null;
  const firstOffer = side(inStockYear(i.offer, 0), i.filing, offerOther);
  const firstCurrent = side(inStockYear(i.current, 0), i.filing, i.otherMonthly);
  const firstYearUnvested = firstOffer.match * (1 - vestedShare(i.offer.vesting, 1));
  const fixedPay = (job: Job): Job => ({ ...job, bonus: 0, stockAnnual: 0, stockSchedule: undefined });
  const differenceWithoutExtras = side(fixedPay(i.offer), i.filing, offerOther).annualValue - side(fixedPay(i.current), i.filing, i.otherMonthly).annualValue + partner;
  const needed = breakEvenSalary(i);
  const period = Math.round(nn(i.clawbackMonths));
  const months = [...new Set([0, 6, 12, 18, 24].filter((m) => m < period))];
  return {
    current, offer, offerOtherMonthly: offerOther, yearlyDifference, oneTimes, movingCost,
    firstYearDifference: firstOffer.annualValue - firstCurrent.annualValue + partner + oneTimes.total - movingCost - forfeited - firstYearUnvested,
    firstYearUnvested, uncoveredCost, differenceWithoutExtras, spendableDifference,
    savingsDifference: offer.savings - current.savings,
    stockDifference: offer.stock - current.stock,
    spendableBreakEven: breakEvenSalary(i, "leftOver"),
    horizons: projection(i),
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
