/**
 * Fixer-upper math: what a house that needs work really costs, and the most it makes sense to pay.
 *
 * Total project cost is linear in the purchase price, even when closing costs, a buyer's premium or a loan scale with the price:
 *
 *   all-in cost(P) = fixed + slope x P
 *
 * so the break-even price and the maximum offer are solved exactly, never searched for:
 *
 *   required all-in = net sale proceeds / (1 + target profit)
 *   purchase price  = (required all-in - fixed) / slope
 */

import { LIMITS, capped } from "./inputLimits";

export type ClosingMode = "usd" | "pct";
export type Financing = "cash" | "loan";
/** "keep" is living in the home; "rent" holds it as a rental. Neither has selling costs. */
export type Strategy = "sell" | "keep" | "rent";
export type TransferPreset = "nyc" | "custom";

export type FixerInputs = {
  purchasePrice: number;
  closingMode: ClosingMode;
  /** Dollars when closingMode is "usd", percent of the purchase price when "pct". */
  closingValue: number;
  /** Auction or buyer's premium, percent of the purchase price. */
  premiumPct: number;
  renovationBudget: number;
  contingencyPct: number;
  months: number;
  taxMonthly: number;
  insuranceMonthly: number;
  utilitiesMonthly: number;
  /** Rent paid elsewhere while the work runs. */
  tempHousingMonthly?: number;
  financing: Financing;
  /** Loan as a percent of the cost it funds: the purchase price, plus the renovation budget with contingency when that is financed. */
  loanToCostPct: number;
  ratePct: number;
  pointsPct: number;
  interestOnly: boolean;
  /** Amortization period, used only when the loan is not interest-only. */
  termYears: number;
  financeRenovation: boolean;
  strategy: Strategy;
  arv: number;
  brokerPct: number;
  transferPreset: TransferPreset;
  customTransferPct: number;
  targetProfitPct: number;
};

export const RENOVATION_ITEMS = [
  { key: "kitchen", label: "Kitchen" },
  { key: "bathrooms", label: "Bathrooms" },
  { key: "electrical", label: "Electrical" },
  { key: "plumbing", label: "Plumbing" },
  { key: "hvac", label: "Heating and cooling" },
  { key: "roof", label: "Roof" },
  { key: "windows", label: "Windows and doors" },
  { key: "flooring", label: "Flooring" },
  { key: "insulation", label: "Insulation and drywall" },
  { key: "painting", label: "Painting and finishes" },
  { key: "basement", label: "Basement" },
  { key: "structural", label: "Structural and foundation" },
  { key: "garage", label: "Garage and outbuildings" },
  { key: "exterior", label: "Exterior and landscaping" },
  { key: "design", label: "Design and permits" },
] as const;

export type RenovationItemKey = (typeof RENOVATION_ITEMS)[number]["key"];

export const DEFAULT_INPUTS: FixerInputs = {
  purchasePrice: 300_000,
  closingMode: "pct",
  closingValue: 3,
  premiumPct: 0,
  renovationBudget: 60_000,
  contingencyPct: 15,
  months: 12,
  taxMonthly: 350,
  insuranceMonthly: 150,
  utilitiesMonthly: 200,
  financing: "cash",
  loanToCostPct: 80,
  ratePct: 10,
  pointsPct: 2,
  interestOnly: true,
  termYears: 30,
  financeRenovation: true,
  strategy: "sell",
  arv: 450_000,
  brokerPct: 5,
  transferPreset: "custom",
  customTransferPct: 0,
  targetProfitPct: 15,
};

/**
 * New York City transfer taxes on selling a one- to three-family home, or an individual condo or co-op unit:
 *  - NYC Real Property Transfer Tax: 1% of the price at $500,000 or less, 1.425% above (nyc.gov, Department of Finance, "RPTT Rates").
 *  - New York State real estate transfer tax: $2 per $500, that is 0.4% (tax.ny.gov, real estate transfer tax).
 *  - New York State additional base tax: $1.25 per $500, that is 0.25%, on residential conveyances in New York City of $3 million or more.
 * Both taxes are normally paid by the seller. The buyer-paid "mansion tax" on purchases of $1 million or more is not part of this.
 */
export const NYC_RPTT_THRESHOLD = 500_000;
export const NYS_ADDITIONAL_THRESHOLD = 3_000_000;

export function nycTransferTaxRate(salePrice: number): number {
  const city = salePrice <= NYC_RPTT_THRESHOLD ? 0.01 : 0.01425;
  const state = 0.004 + (salePrice >= NYS_ADDITIONAL_THRESHOLD ? 0.0025 : 0);
  return city + state;
}

const nn = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

/** The inputs with anything absurd held at the limits. */
export function bounded(i: FixerInputs): FixerInputs {
  const money = <T extends number | undefined>(v: T) => capped(v, LIMITS.amount);
  const pct = (v: number) => capped(v, LIMITS.pct);
  return {
    ...i, purchasePrice: money(i.purchasePrice), closingValue: i.closingMode === "usd" ? money(i.closingValue) : pct(i.closingValue), premiumPct: pct(i.premiumPct),
    renovationBudget: money(i.renovationBudget), contingencyPct: pct(i.contingencyPct), months: capped(i.months, LIMITS.months), taxMonthly: money(i.taxMonthly),
    insuranceMonthly: money(i.insuranceMonthly), utilitiesMonthly: money(i.utilitiesMonthly), tempHousingMonthly: money(i.tempHousingMonthly),
    ratePct: capped(i.ratePct, LIMITS.ratePct), pointsPct: pct(i.pointsPct), termYears: capped(i.termYears, LIMITS.years), arv: money(i.arv),
    brokerPct: pct(i.brokerPct), customTransferPct: pct(i.customTransferPct), targetProfitPct: pct(i.targetProfitPct),
  };
}

export function transferTaxRate(i: Pick<FixerInputs, "transferPreset" | "customTransferPct">, salePrice: number): number {
  return i.transferPreset === "nyc" ? nycTransferTaxRate(salePrice) : nn(i.customTransferPct) / 100;
}

/**
 * Interest paid and principal repaid per dollar borrowed over `months`. Interest-only: the full balance is outstanding the whole time.
 * Amortizing: a level monthly payment over `termYears`; only the interest is a cost, the principal repaid comes back at the sale.
 */
export function loanFactors(ratePct: number, months: number, interestOnly: boolean, termYears: number): { interest: number; principal: number } {
  const r = nn(ratePct) / 100 / 12;
  const m = nn(months);
  if (interestOnly) return { interest: r * m, principal: 0 };
  const n = Math.max(1, Math.round(nn(termYears) * 12));
  const k = Math.min(m, n);
  if (r === 0) return { interest: 0, principal: k / n };
  const payment = r / (1 - Math.pow(1 + r, -n));
  const balance = Math.pow(1 + r, k) - payment * ((Math.pow(1 + r, k) - 1) / r);
  const principal = Math.min(1, Math.max(0, 1 - balance));
  return { interest: payment * k - principal, principal };
}

type Linear = {
  /** Cost that does not depend on the purchase price. */
  fixed: number;
  /** Extra cost for each dollar of purchase price (1 for the price itself, plus anything proportional to it). */
  slope: number;
  renovation: number;
  holding: number;
  /** Loan = loanPerPrice x price + loanFixed. */
  loanPerPrice: number;
  loanFixed: number;
  /** Points plus interest for each dollar borrowed. */
  financingPerDollar: number;
  principalPerDollar: number;
};

/** `overrunPct` adds that share of the planned renovation (budget plus contingency) on top, paid in cash and not financed. */
function costLine(entered: FixerInputs, overrunPct = 0): Linear {
  const i = bounded(entered);
  const planned = nn(i.renovationBudget) * (1 + nn(i.contingencyPct) / 100);
  const overrun = planned * (nn(overrunPct) / 100);
  const holding = nn(i.months) * (nn(i.taxMonthly) + nn(i.insuranceMonthly) + nn(i.utilitiesMonthly) + nn(i.tempHousingMonthly ?? 0));
  const loan = i.financing === "loan";
  const ltc = loan ? Math.min(100, nn(i.loanToCostPct)) / 100 : 0;
  const loanPerPrice = ltc;
  const loanFixed = loan && i.financeRenovation ? ltc * planned : 0;
  const factors = loanFactors(i.ratePct, i.months, i.interestOnly, i.termYears);
  const financingPerDollar = loan ? nn(i.pointsPct) / 100 + factors.interest : 0;
  const closingFlat = i.closingMode === "usd" ? nn(i.closingValue) : 0;
  const closingRate = i.closingMode === "pct" ? nn(i.closingValue) / 100 : 0;
  return {
    fixed: closingFlat + planned + overrun + holding + loanFixed * financingPerDollar,
    slope: 1 + closingRate + nn(i.premiumPct) / 100 + loanPerPrice * financingPerDollar,
    renovation: planned + overrun,
    holding,
    loanPerPrice,
    loanFixed,
    financingPerDollar,
    principalPerDollar: loan ? factors.principal : 0,
  };
}

export type SaleSide = Readonly<{ sellingCosts: number; transferTax: number; brokerFee: number; netProceeds: number }>;

/** What the finished home brings in. In "keep" mode nothing is sold, so there are no selling costs and the value is the ARV. */
export function saleSide(entered: FixerInputs): SaleSide {
  const i = bounded(entered);
  const arv = nn(i.arv);
  if (i.strategy !== "sell") return { sellingCosts: 0, transferTax: 0, brokerFee: 0, netProceeds: arv };
  const brokerFee = arv * (nn(i.brokerPct) / 100);
  const transferTax = arv * transferTaxRate(i, arv);
  return { sellingCosts: brokerFee + transferTax, transferTax, brokerFee, netProceeds: arv - brokerFee - transferTax };
}

/**
 * The highest purchase price at which the profit is `targetPct` of total project cost; 0 gives the break-even price.
 * null when no price works: the other costs alone are already too high.
 */
export function priceForTarget(i: FixerInputs, targetPct: number, overrunPct = 0): number | null {
  targetPct = capped(targetPct, LIMITS.pct);
  const line = costLine(i, overrunPct);
  const requiredAllIn = saleSide(i).netProceeds / (1 + nn(targetPct) / 100);
  const price = (requiredAllIn - line.fixed) / line.slope;
  return price >= 0 ? price : null;
}

export type FixerResult = Readonly<{
  closing: number;
  premium: number;
  renovation: number;
  contingency: number;
  holding: number;
  /** The part of the holding costs that is rent paid elsewhere while the work runs. */
  temporaryHousing: number;
  loanAmount: number;
  points: number;
  interest: number;
  financingCosts: number;
  allInCost: number;
  /** Cash put in from your own pocket by the end of the holding period. */
  cashNeeded: number;
  /** Loan balance still owed at the end of the holding period. */
  loanPayoff: number;
  sale: SaleSide;
  /** Sell: net sale proceeds minus all-in cost. Keep or rent: the finished value minus all-in cost, which is not the same as equity. */
  profit: number;
  /** The finished value less the loan still owed when the work is done: what you would own before any selling costs. */
  equity: number;
  /** Profit as a share of all-in cost; null when there is no cost. */
  roi: number | null;
  /** Profit as a share of the cash put in; null when no cash is put in. */
  cashReturn: number | null;
  annualizedRoi: number | null;
  allInToArv: number | null;
  breakEvenPrice: number | null;
  maxOffer: number | null;
  /** ARV x 70% minus the planned renovation: a rule of thumb, not part of the math above. */
  seventyPercentRule: number;
}>;

export function analyze(entered: FixerInputs, overrunPct = 0): FixerResult {
  const i = bounded(entered);
  const line = costLine(i, overrunPct);
  const price = nn(i.purchasePrice);
  const closing = i.closingMode === "usd" ? nn(i.closingValue) : (price * nn(i.closingValue)) / 100;
  const premium = (price * nn(i.premiumPct)) / 100;
  const planned = nn(i.renovationBudget) * (1 + nn(i.contingencyPct) / 100);
  const loanAmount = line.loanPerPrice * price + line.loanFixed;
  const factors = loanFactors(i.ratePct, i.months, i.interestOnly, i.termYears);
  const points = i.financing === "loan" ? (loanAmount * nn(i.pointsPct)) / 100 : 0;
  const interest = i.financing === "loan" ? loanAmount * factors.interest : 0;
  const principalRepaid = loanAmount * line.principalPerDollar;
  const allInCost = line.fixed + line.slope * price;
  const cashNeeded = allInCost - loanAmount + principalRepaid;
  const sale = saleSide(i);
  const profit = sale.netProceeds - allInCost;
  const roi = allInCost > 0 ? profit / allInCost : null;
  // With less than a month of holding time a yearly rate has no meaning.
  const months = nn(i.months);
  const yearly = roi === null || months < 1 ? null : roi <= -1 ? -1 : Math.pow(1 + roi, 12 / months) - 1;
  // A yearly rate in the millions of percent says nothing.
  const annualizedRoi = yearly !== null && yearly > 10_000 ? null : yearly;
  const arv = nn(i.arv);
  return {
    closing,
    premium,
    renovation: line.renovation,
    contingency: planned - nn(i.renovationBudget),
    holding: line.holding,
    temporaryHousing: nn(i.months) * nn(i.tempHousingMonthly ?? 0),
    loanAmount,
    points,
    interest,
    financingCosts: points + interest,
    allInCost,
    cashNeeded,
    loanPayoff: loanAmount - principalRepaid,
    sale,
    profit,
    equity: arv - (loanAmount - principalRepaid),
    roi,
    cashReturn: cashNeeded > 0 ? profit / cashNeeded : null,
    annualizedRoi,
    allInToArv: arv > 0 ? allInCost / arv : null,
    breakEvenPrice: priceForTarget(i, 0, overrunPct),
    maxOffer: priceForTarget(i, i.targetProfitPct, overrunPct),
    seventyPercentRule: arv * 0.7 - planned,
  };
}

export const SENSITIVITY_PRICE_FACTORS = [0.7, 0.8, 0.9, 1, 1.1] as const;
export const SENSITIVITY_OVERRUNS = [0, 15, 30] as const;

export type SensitivityRow = Readonly<{ price: number; isCurrent: boolean; cells: readonly { overrunPct: number; profit: number }[] }>;

/** Profit (or equity, in keep mode) across purchase prices and renovation overruns. */
export function sensitivity(i: FixerInputs): SensitivityRow[] {
  const base = nn(i.purchasePrice);
  return SENSITIVITY_PRICE_FACTORS.map((factor) => {
    const price = factor === 1 ? base : Math.round((base * factor) / 1000) * 1000;
    return {
      price,
      isCurrent: factor === 1,
      cells: SENSITIVITY_OVERRUNS.map((overrunPct) => ({ overrunPct, profit: analyze({ ...i, purchasePrice: price }, overrunPct).profit })),
    };
  });
}

const thousands = (n: number) => {
  const a = Math.abs(n);
  return a >= 1000 ? `$${Math.round(a / 1000).toLocaleString("en-US")}k` : `$${Math.round(a).toLocaleString("en-US")}`;
};
/** For "pay this or less" figures: rounded down, so the advice never overshoots. */
const atMost = (n: number) => (n >= 1000 ? `$${Math.floor(n / 1000).toLocaleString("en-US")}k` : `$${Math.floor(n).toLocaleString("en-US")}`);

export type Verdict = Readonly<{ tone: "good" | "caution" | "risk"; text: string }>;

export function verdict(i: FixerInputs, r: FixerResult): Verdict {
  const target = nn(i.targetProfitPct);
  const meets = r.roi !== null && r.roi * 100 >= target - 1e-9;
  if (i.strategy === "sell") {
    if (r.profit < 0) {
      const fix = r.breakEvenPrice === null ? "No purchase price breaks even; the other costs already exceed what the sale would bring." : `To break even, buy at about ${atMost(r.breakEvenPrice)} or less.`;
      return { tone: "risk", text: `At this price you'd lose about ${thousands(r.profit)} selling. ${fix}` };
    }
    if (!meets) {
      const fix = r.maxOffer === null ? `No purchase price reaches your ${target}% target.` : `To reach your ${target}% target, buy at about ${atMost(r.maxOffer)} or less.`;
      return { tone: "caution", text: `At this price you'd make about ${thousands(r.profit)} selling, short of your target. ${fix}` };
    }
    return { tone: "good", text: `At this price you'd make about ${thousands(r.profit)} selling, meeting your ${target}% target. You could pay up to about ${atMost(r.maxOffer ?? 0)} and still reach it.` };
  }
  if (r.profit < 0) {
    const fix = r.breakEvenPrice === null ? "No purchase price closes the gap; the other costs already exceed the finished value." : `To break even, buy at about ${atMost(r.breakEvenPrice)} or less.`;
    return { tone: "risk", text: `At this price the project would cost about ${thousands(r.profit)} more than the finished home is worth. ${fix}` };
  }
  if (!meets) {
    const fix = r.maxOffer === null ? `No purchase price reaches your ${target}% cushion.` : `For a ${target}% cushion, buy at about ${atMost(r.maxOffer)} or less.`;
    return { tone: "caution", text: `At this price the finished home would be worth about ${thousands(r.profit)} more than the project costs. ${fix}` };
  }
  return { tone: "good", text: `At this price the finished home would be worth about ${thousands(r.profit)} more than the project costs, meeting your ${target}% cushion. You could pay up to about ${atMost(r.maxOffer ?? 0)} and still reach it.` };
}
