import { describe, expect, it } from "vitest";
import { DEFAULT_INPUTS, analyze, loanFactors, nycTransferTaxRate, priceForTarget, saleSide, sensitivity, verdict, type FixerInputs } from "./fixerUpper";

/** The owner's test case: cash purchase, flat-dollar closing costs, New York City sale. */
const CASE: FixerInputs = {
  ...DEFAULT_INPUTS,
  purchasePrice: 500_000,
  closingMode: "usd",
  closingValue: 20_000,
  premiumPct: 0,
  renovationBudget: 391_304,
  contingencyPct: 15,
  months: 12,
  taxMonthly: 3_333.33,
  insuranceMonthly: 0,
  utilitiesMonthly: 0,
  financing: "cash",
  strategy: "sell",
  arv: 950_000,
  brokerPct: 5,
  transferPreset: "nyc",
  targetProfitPct: 15,
};

const within1k = (actual: number | null, expected: number) => {
  expect(actual).not.toBeNull();
  expect(Math.abs((actual as number) - expected)).toBeLessThan(1_000);
};

describe("owner's test case", () => {
  const r = analyze(CASE);

  it("all-in cost is about $1,010,000", () => within1k(r.allInCost, 1_010_000));
  it("selling costs are about $64,838", () => within1k(r.sale.sellingCosts, 64_838));
  it("profit is about -$124,838", () => within1k(r.profit, -124_838));
  it("break-even purchase price is about $375,160", () => within1k(r.breakEvenPrice, 375_160));
  it("maximum offer at a 15% target is about $259,700", () => within1k(r.maxOffer, 259_700));

  it("matches the hand calculation to the cent", () => {
    // Renovation 391,304 x 1.15 = 449,999.60; holding 3,333.33 x 12 = 39,999.96.
    expect(r.renovation).toBeCloseTo(449_999.6, 2);
    expect(r.holding).toBeCloseTo(39_999.96, 2);
    expect(r.allInCost).toBeCloseTo(1_009_999.56, 2);
    // 950,000: broker 47,500; NYC 1.425% = 13,537.50; NYS 0.4% = 3,800.
    expect(r.sale.sellingCosts).toBeCloseTo(64_837.5, 2);
    expect(r.breakEvenPrice!).toBeCloseTo(375_162.94, 2);
  });

  it("says what the owner expects in plain words", () => {
    expect(verdict(CASE, r)).toEqual({ tone: "risk", text: "At this price you'd lose about $125k selling. To break even, buy at about $375k or less." });
  });

  it("buying at the solved prices gives exactly zero profit and exactly the target", () => {
    expect(analyze({ ...CASE, purchasePrice: r.breakEvenPrice! }).profit).toBeCloseTo(0, 6);
    expect(analyze({ ...CASE, purchasePrice: r.maxOffer! }).roi!).toBeCloseTo(0.15, 10);
  });

  it("70% rule: 950,000 x 0.70 - 449,999.60", () => expect(r.seventyPercentRule).toBeCloseTo(215_000.4, 2));
});

describe("NYC transfer taxes", () => {
  it("uses 1% city tax at $500,000 or less and 1.425% above, plus 0.4% state", () => {
    expect(nycTransferTaxRate(500_000)).toBeCloseTo(0.014, 10);
    expect(nycTransferTaxRate(500_001)).toBeCloseTo(0.01825, 10);
  });
  it("adds the state's 0.25% additional base tax from $3,000,000", () => {
    expect(nycTransferTaxRate(2_999_999)).toBeCloseTo(0.01825, 10);
    expect(nycTransferTaxRate(3_000_000)).toBeCloseTo(0.02075, 10);
  });
  it("a custom percentage replaces the preset", () => {
    expect(saleSide({ ...CASE, transferPreset: "custom", customTransferPct: 1 }).transferTax).toBeCloseTo(9_500, 6);
  });
});

describe("percent-of-price costs and loans are solved algebraically", () => {
  const variants: Array<[string, Partial<FixerInputs>]> = [
    ["percent closing and premium", { closingMode: "pct", closingValue: 3, premiumPct: 5 }],
    ["interest-only loan financing the renovation", { financing: "loan", loanToCostPct: 85, ratePct: 11, pointsPct: 2, interestOnly: true, financeRenovation: true }],
    ["amortizing loan, renovation paid in cash", { financing: "loan", loanToCostPct: 75, ratePct: 7, pointsPct: 1, interestOnly: false, termYears: 30, financeRenovation: false }],
    ["everything at once", { closingMode: "pct", closingValue: 4, premiumPct: 10, financing: "loan", loanToCostPct: 90, ratePct: 12, pointsPct: 3, financeRenovation: true }],
  ];

  it.each(variants)("%s: zero profit at break-even and the exact target at the maximum offer", (_name, patch) => {
    const i = { ...CASE, ...patch };
    const r = analyze(i);
    expect(r.breakEvenPrice).not.toBeNull();
    expect(analyze({ ...i, purchasePrice: r.breakEvenPrice! }).profit).toBeCloseTo(0, 5);
    if (r.maxOffer !== null) expect(analyze({ ...i, purchasePrice: r.maxOffer }).roi!).toBeCloseTo(0.15, 10);
  });

  it("percent closing costs by hand", () => {
    // Net 885,162.50 - 449,999.60 - 39,999.96 = 395,162.94; divided by 1.03.
    expect(priceForTarget({ ...CASE, closingMode: "pct", closingValue: 3 }, 0)!).toBeCloseTo(395_162.94 / 1.03, 2);
  });

  it("interest-only loan by hand", () => {
    // LTC 80% of price plus renovation, 12% for 12 months, 2 points: financing = 14% of the loan.
    const i: FixerInputs = { ...CASE, financing: "loan", loanToCostPct: 80, ratePct: 12, pointsPct: 2, interestOnly: true, financeRenovation: true };
    const r = analyze(i);
    expect(r.loanAmount).toBeCloseTo(0.8 * (500_000 + 449_999.6), 2);
    expect(r.interest).toBeCloseTo(r.loanAmount * 0.12, 6);
    expect(r.points).toBeCloseTo(r.loanAmount * 0.02, 6);
    expect(r.allInCost).toBeCloseTo(1_009_999.56 + r.loanAmount * 0.14, 2);
    expect(r.cashNeeded).toBeCloseTo(r.allInCost - r.loanAmount, 6);
    expect(r.loanPayoff).toBeCloseTo(r.loanAmount, 6);
  });
});

describe("loanFactors", () => {
  it("interest-only keeps the whole balance outstanding", () => {
    expect(loanFactors(12, 12, true, 30)).toEqual({ interest: 0.12, principal: 0 });
  });
  it("amortizing: a $100,000, 30-year, 6% loan pays about $5,966.59 interest and $1,228.01 principal in year one", () => {
    const f = loanFactors(6, 12, false, 30);
    expect(f.interest * 100_000).toBeCloseTo(5_966.59, 1);
    expect(f.principal * 100_000).toBeCloseTo(1_228.01, 1);
  });
  it("handles a zero rate", () => {
    expect(loanFactors(0, 12, false, 10)).toEqual({ interest: 0, principal: 0.1 });
  });
});

describe("keep mode, sensitivity and edge cases", () => {
  it("keep mode has no selling costs: equity is the finished value minus all-in cost", () => {
    const r = analyze({ ...CASE, strategy: "keep" });
    expect(r.sale.sellingCosts).toBe(0);
    expect(r.profit).toBeCloseTo(950_000 - 1_009_999.56, 2);
    expect(r.allInToArv!).toBeCloseTo(1_009_999.56 / 950_000, 6);
    expect(r.breakEvenPrice!).toBeCloseTo(950_000 - 20_000 - 449_999.6 - 39_999.96, 2);
  });

  it("the sensitivity table matches the main result at today's price with no overrun, and overruns only cost money", () => {
    const rows = sensitivity(CASE);
    const current = rows.find((row) => row.isCurrent)!;
    expect(current.price).toBe(500_000);
    expect(current.cells[0].profit).toBeCloseTo(analyze(CASE).profit, 6);
    // A 15% overrun on 449,999.60 costs 67,499.94 more.
    expect(current.cells[0].profit - current.cells[1].profit).toBeCloseTo(67_499.94, 2);
    for (const row of rows) expect(row.cells[2].profit).toBeLessThan(row.cells[0].profit);
  });

  it("reports no workable price when other costs are already too high", () => {
    const i = { ...CASE, arv: 300_000 };
    const r = analyze(i);
    expect(r.breakEvenPrice).toBeNull();
    expect(r.maxOffer).toBeNull();
    expect(verdict(i, r).text).toContain("No purchase price breaks even");
  });

  it("annualizes the return over the holding period and never goes below -100%", () => {
    const i = { ...CASE, purchasePrice: 200_000, months: 6, taxMonthly: 0 };
    const r = analyze(i);
    expect(r.annualizedRoi!).toBeCloseTo(Math.pow(1 + r.roi!, 2) - 1, 10);
    expect(analyze({ ...CASE, arv: 0 }).annualizedRoi).toBe(-1);
  });

  it("verdict for a deal that meets the target", () => {
    const i = { ...CASE, purchasePrice: 200_000 };
    const v = verdict(i, analyze(i));
    expect(v.tone).toBe("good");
    expect(v.text).toContain("meeting your 15% target");
  });

  it("treats blanks and negatives as zero", () => {
    const r = analyze({ ...DEFAULT_INPUTS, purchasePrice: Number.NaN, renovationBudget: -5, arv: 0 });
    expect(Number.isFinite(r.allInCost)).toBe(true);
    expect(r.allInToArv).toBeNull();
  });
});
