import { describe, expect, it } from "vitest";
import { FEE_DEFAULTS as F, closingCosts, type ClosingInputs } from "./closingCosts";
import { compareFiveYears } from "./closingReadiness";
import { DEFAULT_OFFER, evaluateOffer, side, stockTreatment, type Job, type OfferInputs } from "./jobOffer";
import { DEFAULT_STRESS, stressTest } from "./jobStress";
import { DEFAULT_INPUTS, analyze, verdict, type FixerInputs } from "./fixerUpper";
import { RENTAL_DEFAULTS, compareWithReady, drawSchedule, rentalAnalysis, rentalVerdict, stressTests, suggestedReserve, type RentalInputs } from "./fixerRisk";
import { planTotals } from "./relocationPlan";
import { STATES } from "./states";
import { estimateNetBreakdown } from "./wageTax";

/**
 * Checks asked for by the fourth review (2026-12-05). Where possible the expected figure is worked by hand or rebuilt a
 * different way, not taken from the code under test.
 */

const buyer: ClosingInputs = {
  role: "buyer", place: "tx", price: 400_000, loan: 320_000, closingYear: 2026, singleFamily: true, customTransferPct: 0, negotiableSharePct: 50,
  originationPct: F.originationPct, lenderFees: F.lenderFees, titlePct: 0.5, recording: 200, attorney: 0, inspection: 450, taxMonths: 3,
  insuranceYear: 1_800, commissionPct: 5, otherFees: 0,
};

describe("partial title quotes", () => {
  const title = (i: Partial<ClosingInputs>) => closingCosts({ ...buyer, ...i }).lines.filter((l) => /title/i.test(l.label)).reduce((s, l) => s + l.amount, 0);

  it("keeps the estimate for everything else when only the owner's policy is quoted", () => {
    expect(title({})).toBe(2_000);
    expect(title({ titleOwner: 900 })).toBe(2_900);
    const labels = closingCosts({ ...buyer, titleOwner: 900 }).lines.map((l) => l.label);
    expect(labels).toContain("Title search, settlement and lender's policy (estimate)");
  });
  it("uses a quote for the rest as given, including a quote of zero", () => {
    expect(title({ titleLender: 1_100 })).toBe(1_100);
    expect(title({ titleLender: 1_100, titleOwner: 900 })).toBe(2_000);
    expect(title({ titleLender: 0, titleOwner: 900 })).toBe(900);
  });
  it("moves cash to close by exactly the change in title costs", () => {
    const plain = closingCosts(buyer);
    expect(closingCosts({ ...buyer, titleOwner: 900 }).cashToClose - plain.cashToClose).toBeCloseTo(900, 6);
  });
});

describe("two lenders over five years", () => {
  it("names the lower figure, calls a match a match, and waits for both", () => {
    expect(compareFiveYears(100_000, 103_500)).toEqual({ cheaper: 0, gap: 3_500 });
    expect(compareFiveYears(103_500, 100_000)).toEqual({ cheaper: 1, gap: 3_500 });
    expect(compareFiveYears(100_000, 100_000.4)?.cheaper).toBeNull();
    expect(compareFiveYears(100_000, null)).toBeNull();
    expect(compareFiveYears(Number.NaN, 1)).toBeNull();
  });
});

describe("company stock in the stress test, by hand", () => {
  // Austin offer: $100,000 salary, $5,000 bonus, $3,000 premiums, $6,000 traditional 401(k). Taxable pay stays inside the 22%
  // federal bracket with or without $20,000 of stock, and Texas has no wage tax, so each stock dollar keeps 1 - 0.22 - 0.0765.
  const kept = 1 - 0.22 - 0.0765;
  const withStock = (offer: Partial<Job>): OfferInputs => ({ ...DEFAULT_OFFER, offer: { ...DEFAULT_OFFER.offer, ...offer } });
  const drop = (i: OfferInputs) => {
    const rows = stressTest(i, { ...DEFAULT_STRESS, stockFallPct: 25 });
    return rows.find((r) => r.key === "expected")!.yearly - rows.find((r) => r.key === "stock")!.yearly;
  };
  it("takes the stated share off the stock, after the tax on it", () => {
    expect(side(withStock({ stockAnnual: 20_000 }).offer, "single", 0).stock).toBeCloseTo(20_000 * kept, 2);
    expect(drop(withStock({ stockAnnual: 20_000 }))).toBeCloseTo(5_000 * kept, 2);
  });
  it("cuts every year of an uneven schedule by the same share", () => {
    const i = withStock({ stockAnnual: 0, stockSchedule: [5_000, 15_000, 25_000, 35_000] });
    expect(drop(i)).toBeCloseTo(5_000 * kept, 2);
    const rows = stressTest(i, { ...DEFAULT_STRESS, stockFallPct: 25 });
    expect(rows.find((r) => r.key === "expected")!.firstYear - rows.find((r) => r.key === "stock")!.firstYear).toBeCloseTo(1_250 * kept, 2);
  });
});

describe("stock after year four", () => {
  const job = (offer: Partial<Job>) => ({ ...DEFAULT_OFFER.offer, ...offer });
  it("says which figure the later years count", () => {
    expect(stockTreatment(job({}))).toBeNull();
    expect(stockTreatment(job({ stockAnnual: 8_000 }))).toEqual({ scheduled: false, laterYears: 8_000 });
    expect(stockTreatment(job({ stockSchedule: [1, 2, 3, 4] }))).toEqual({ scheduled: true, laterYears: 0 });
    expect(stockTreatment(job({ stockSchedule: [0, 0, 0, 0] }))).toBeNull();
  });
  it("matches the ten-year total: nothing after year four unless a typical-year figure is given", () => {
    const total = (offer: Partial<Job>, years: number) => evaluateOffer({ ...DEFAULT_OFFER, offer: job(offer) }).horizons.find((h) => h.years === years)!.total;
    const added = (offer: Partial<Job>, years: number) => total(offer, years) - total({}, years);
    const laterFive = (offer: Partial<Job>) => added(offer, 10) - added(offer, 5);
    expect(laterFive({ stockSchedule: [10_000, 10_000, 10_000, 10_000] })).toBeCloseTo(0, 2);
    expect(laterFive({ stockAnnual: 10_000 })).toBeCloseTo(5 * side(job({ stockAnnual: 10_000 }), "single", 0).stock, 2);
    expect(laterFive({ stockAnnual: 6_000, stockSchedule: [0, 0, 0, 40_000] })).toBeCloseTo(5 * side(job({ stockAnnual: 6_000 }), "single", 0).stock, 2);
  });
});

describe("pay that does not cover the health premium", () => {
  const job = (j: Partial<Job>): Job => ({ ...DEFAULT_OFFER.offer, bonus: 0, ...j });
  it("still charges the premium", () => {
    expect(side(job({ salary: 0 }), "single", 0).takeHome).toBeCloseTo(-3_000, 6);
    expect(side(job({ salary: 2_000, contribPct: 0 }), "single", 0).takeHome).toBeCloseTo(-1_000, 6);
    expect(side(job({ salary: 0, premiumsPreTax: false }), "single", 0).takeHome).toBeCloseTo(-3_000, 6);
  });
  it("keeps charging it through a full year without pay", () => {
    const gap = stressTest(DEFAULT_OFFER, { ...DEFAULT_STRESS, monthsWithoutPay: 12 }).find((r) => r.key === "gap")!;
    const expected = evaluateOffer(DEFAULT_OFFER);
    // With no pay at all, the offer's money to spend is simply minus its costs and premiums.
    const o = expected.offer;
    expect(gap.monthly * 12).toBeCloseTo(-(o.premiums + o.housing + o.other) - expected.current.leftOver, 4);
  });
});

describe("offers that come out behind, and moves that are not recovered", () => {
  const worse: OfferInputs = { ...DEFAULT_OFFER, offer: { ...DEFAULT_OFFER.offer, salary: 70_000 }, signingBonus: 0, relocationPackage: 0, movingCost: 15_000 };
  it("shows a loss in every period and no payback", () => {
    const r = evaluateOffer(worse);
    expect(r.spendableDifference).toBeLessThan(0);
    expect(r.paybackMonths).toBeNull();
    expect(r.uncoveredCost).toBe(15_000);
    for (const h of r.horizons) expect(h.total).toBeLessThan(0);
    expect(r.firstYearDifference).toBeCloseTo(r.yearlyDifference - 15_000, 4);
    expect(r.horizons[3].spendable).toBeCloseTo(r.spendableDifference * 10 - 15_000, 2);
    expect(r.breakEvenSalary).toBeGreaterThan(70_000);
  });
  it("pays back in the month the running total of extra spending money reaches the cost", () => {
    const i: OfferInputs = { ...DEFAULT_OFFER, signingBonus: 0, relocationPackage: 0, movingCost: 15_000 };
    const r = evaluateOffer(i);
    let saved = 0;
    let month = 0;
    while (saved < 15_000) { saved += r.spendableDifference / 12; month++; }
    expect(Math.ceil(r.paybackMonths!)).toBe(month);
  });
});

describe("construction draws against a separate month-by-month ledger", () => {
  let seed = 7;
  const random = () => { seed = (seed * 48_271) % 2_147_483_647; return seed / 2_147_483_647; };
  const int = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));

  it("agrees on the peak and the final cash in 300 generated projects", () => {
    for (let n = 0; n < 300; n++) {
      const months = int(1, 30);
      const i: FixerInputs = {
        ...DEFAULT_INPUTS, financing: "loan", financeRenovation: true, purchasePrice: int(40, 900) * 1_000, renovationBudget: int(1, 300) * 1_000,
        contingencyPct: int(0, 30), closingMode: "usd", closingValue: int(0, 20_000), premiumPct: int(0, 5), months, loanToCostPct: int(10, 100),
        ratePct: int(0, 15), pointsPct: int(0, 3), interestOnly: random() < 0.5, termYears: int(5, 30),
      };
      const terms = { depositPct: int(0, 60), lagMonths: int(0, 4), workMonths: random() < 0.5 ? null : int(1, months) };
      const work = terms.workMonths ?? months;
      const planned = i.renovationBudget * (1 + i.contingencyPct / 100);
      const share = i.loanToCostPct / 100;
      const loan = share * (i.purchasePrice + planned);

      // The loan, one month at a time.
      const rate = i.ratePct / 1200;
      const length = i.termYears * 12;
      const payment = i.interestOnly ? loan * rate : rate === 0 ? loan / length : (loan * rate) / (1 - (1 + rate) ** -length);
      let balance = loan;
      let loanPaid = 0;
      for (let m = 0; m < months; m++) {
        loanPaid += payment;
        if (!i.interestOnly) balance -= payment - balance * rate;
      }
      const monthlyCosts = i.taxMonthly + i.insuranceMonthly + i.utilitiesMonthly + loanPaid / months;

      const ledger: number[] = Array(months + 8).fill(0);
      ledger[0] += i.purchasePrice * (1 - share) + i.closingValue + (i.purchasePrice * i.premiumPct) / 100 + (loan * i.pointsPct) / 100;
      const invoice = (m: number, amount: number) => { ledger[m] += amount; ledger[m + terms.lagMonths] -= amount * share; };
      invoice(0, (planned * terms.depositPct) / 100);
      for (let m = 1; m <= work; m++) invoice(m, (planned * (1 - terms.depositPct / 100)) / work);
      for (let m = 1; m <= months; m++) ledger[m] += monthlyCosts;
      let running = 0;
      let peak = -Infinity;
      for (const amount of ledger) { running += amount; peak = Math.max(peak, running); }

      const s = drawSchedule(i, terms)!;
      expect(s.end).toBeCloseTo(running, 3);
      expect(s.peak).toBeCloseTo(peak, 3);
    }
  });
});

describe("rental mode, by hand", () => {
  const home: FixerInputs = { ...DEFAULT_INPUTS, strategy: "rent", purchasePrice: 100_000, closingValue: 0, renovationBudget: 0, months: 0, taxMonthly: 100, insuranceMonthly: 50, arv: 150_000 };
  const terms: RentalInputs = { ...RENTAL_DEFAULTS, rentMonthly: 2_000, vacancyPct: 10, managementPct: 10, maintenancePct: 5, otherMonthly: 50, refiLtvPct: 70, refiRatePct: 0, refiTermYears: 10, refiCostPct: 2 };
  it("follows the rent through to cash flow and cash left in", () => {
    // Collected 21,600; management 2,160; maintenance 1,200; tax, insurance and other 2,400: 15,840. Loan 105,000 over 120 months.
    const r = rentalAnalysis(home, terms)!;
    expect(r.netOperatingIncome).toBeCloseTo(15_840, 6);
    expect(r.newLoan).toBeCloseTo(105_000, 6);
    expect(r.monthlyPayment).toBeCloseTo(875, 6);
    expect(r.monthlyCashFlow).toBeCloseTo(445, 6);
    expect(r.cashBack).toBeCloseTo(102_900, 6);
    expect(r.cashLeftIn).toBeCloseTo(-2_900, 6);
    expect(r.cashOnCash).toBeNull();
    expect(r.capRate).toBeCloseTo(0.1584, 6);
    expect(r.debtCoverage).toBeCloseTo(15_840 / 10_500, 6);
    expect(r.breakEvenRent).toBeCloseTo((2_400 + 10_500) / (12 * 0.76), 6);
  });
  it("breaks even at the break-even rent and reports a loss below it", () => {
    const even = rentalAnalysis(home, terms)!.breakEvenRent!;
    expect(rentalAnalysis(home, { ...terms, rentMonthly: even })!.monthlyCashFlow).toBeCloseTo(0, 6);
    const low = rentalAnalysis(home, { ...terms, rentMonthly: 1_000 })!;
    expect(low.monthlyCashFlow).toBeLessThan(0);
    expect(rentalVerdict(low, analyze(home).profit)).toMatchObject({ tone: "risk" });
  });
  it("has no break-even rent when costs take every rent dollar", () => {
    expect(rentalAnalysis(home, { ...terms, vacancyPct: 100 })!.breakEvenRent).toBeNull();
  });
});

describe("a project no price can rescue", () => {
  const hopeless: FixerInputs = { ...DEFAULT_INPUTS, arv: 50_000 };
  it("offers no price, and says so", () => {
    const r = analyze(hopeless);
    // Even at a price of nothing the renovation and carrying costs are more than the sale brings.
    expect(analyze({ ...hopeless, purchasePrice: 0 }).profit).toBeLessThan(0);
    expect(r.maxOffer).toBeNull();
    expect(r.breakEvenPrice).toBeNull();
    expect(verdict(hopeless, r).text).toContain("No purchase price breaks even");
    for (const row of stressTests(hopeless)) expect(row.maxOffer).toBeNull();
    expect(compareWithReady(hopeless, 10_000, 3)!.matchingPrice).toBeNull();
  });
  it("can break even yet miss the target", () => {
    const thin: FixerInputs = { ...DEFAULT_INPUTS, arv: 90_000, targetProfitPct: 40 };
    const r = analyze(thin);
    expect(r.breakEvenPrice).not.toBeNull();
    expect(r.maxOffer).toBeNull();
    expect(verdict(thin, r).text).not.toContain("NaN");
  });
});

describe("the relocation plan total", () => {
  it("adds the move and the home and takes off the employer's money once", () => {
    const entry = { headline: "", figures: [], url: "", savedOn: "2026-12-05" };
    const t = planTotals({
      move: { ...entry, key: "move", cashNeeded: 6_000, movingCost: 5_000 },
      closing: { ...entry, key: "closing", cashNeeded: 40_000 },
      job: { ...entry, key: "job", cashIn: 9_000, movingCost: 5_000, monthlyChange: 500 },
    });
    expect(t.cashNeeded).toBe(46_000);
    expect(t.netCash).toBe(37_000);
    expect(t.parts.reduce((s, p) => s + p.amount, 0)).toBe(37_000);
  });
});

describe("absurd entries", () => {
  it("does not throw, and keeps every job offer figure finite, whatever the state", () => {
    const huge = 1e308;
    const wild: Partial<Job> = { salary: huge, bonus: huge, premiumMonthly: huge, housingMonthly: huge, stockAnnual: huge, stockSchedule: [huge, huge, huge, huge], commuteMonthly: huge, medicalAnnual: huge, pensionAnnual: huge, raisePct: huge, bonusPayoutPct: huge, contribPct: huge, matchRatePct: huge, matchCapPct: huge };
    for (const s of STATES) {
      const job: Job = { ...DEFAULT_OFFER.offer, state: s.code, cityId: `other-${s.code}`, ...wild };
      const r = evaluateOffer({ ...DEFAULT_OFFER, offer: job, current: job, signingBonus: huge, relocationPackage: huge, movingCost: huge, otherMonthly: huge, partnerChangeAnnual: -huge, forfeitedOnLeaving: huge, housingRisePct: huge });
      for (const v of [r.yearlyDifference, r.firstYearDifference, r.offer.takeHome, r.horizons[3].total, r.clawback.repay]) expect(Number.isFinite(v)).toBe(true);
    }
  });
  it("leaves the shared wage tax engine working for a figure past any real wage", () => {
    for (const s of STATES) for (const gross of [1e13, Number.POSITIVE_INFINITY]) {
      expect(Number.isFinite(estimateNetBreakdown({ grossAnnual: gross, state: s.code, filing: "married", k401Pct: 5 }).totalTax)).toBe(true);
    }
  });
});

describe("absurd entries in the home calculators", () => {
  const huge = 1e308;
  /** Every number anywhere inside a result is finite. */
  const allFinite = (v: unknown): boolean => (typeof v === "number" ? Number.isFinite(v) : v && typeof v === "object" ? Object.values(v).every(allFinite) : true);
  const swamp = <T extends object>(base: T): T => Object.fromEntries(Object.entries(base).map(([k, v]) => [k, typeof v === "number" && k !== "closingYear" ? huge : v])) as T;

  it("keeps closing figures finite", () => {
    for (const role of ["buyer", "seller"] as const) {
      const wild: ClosingInputs = { ...swamp(buyer), role, loan: 1, price: 7, pointsPct: huge, hoaFees: huge, proration: -huge, earnestMoney: huge, paidBeforeClosing: huge, sellerCredit: huge, titleOwner: huge, builderFees: huge, ratePct: huge, closingDate: "2026-12-05", insuranceMonths: huge };
      expect(allFinite(closingCosts(wild))).toBe(true);
      expect(allFinite(closingCosts(swamp(wild)))).toBe(true);
    }
  });
  it("keeps fixer-upper figures finite", () => {
    for (const interestOnly of [true, false]) for (const financing of ["cash", "loan"] as const) {
      const wild: FixerInputs = { ...swamp(DEFAULT_INPUTS), financing, interestOnly, tempHousingMonthly: huge };
      for (const i of [wild, { ...wild, arv: 0.0001 }, { ...wild, purchasePrice: 1, renovationBudget: 0 }]) {
        expect(allFinite(analyze(i))).toBe(true);
        expect(allFinite(stressTests(i))).toBe(true);
        expect(allFinite(suggestedReserve(i))).toBe(true);
        expect(allFinite(compareWithReady(i, huge, huge))).toBe(true);
        expect(allFinite(drawSchedule(i, { depositPct: huge, lagMonths: huge, workMonths: huge }))).toBe(true);
        expect(allFinite(rentalAnalysis(i, swamp({ ...RENTAL_DEFAULTS, rentMonthly: 1 })))).toBe(true);
      }
    }
  });
});
