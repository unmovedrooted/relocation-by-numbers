import { describe, expect, it } from "vitest";
import { DEFAULT_INPUTS as D, analyze, type FixerInputs } from "./fixerUpper";
import { RENTAL_DEFAULTS, cashPlan, compareWithReady, rentalAnalysis, stressTests, suggestedReserve } from "./fixerRisk";

// Defaults: $300,000 price, 3% closing, $60,000 + 15%, 12 months at $700, $450,000 after repair, 5% broker. Profit $41,100.
const row = (i: FixerInputs, key: string) => stressTests(i).find((r) => r.key === key)!;
const loan: FixerInputs = { ...D, financing: "loan" };

describe("downside scenarios, by hand", () => {
  it("overrun, delay and a lower value", () => {
    expect(row(D, "overrun15").changeFromPlan).toBeCloseTo(-10_350, 6);
    expect(row(D, "delay3").changeFromPlan).toBeCloseTo(-2_100, 6);
    expect(row(D, "value10").changeFromPlan).toBeCloseTo(-42_750, 6); // $45,000 less, $2,250 less broker fee
  });

  it("combines the three, including the cash they take", () => {
    const c = row(D, "combined");
    expect(c.profit).toBeCloseTo(41_100 - 10_350 - 2_100 - 42_750, 6);
    expect(c.cashNeeded).toBeCloseTo(386_400 + 10_350 + 2_100, 6);
  });

  it("shows rate scenarios only with a loan", () => {
    expect(stressTests(D).some((r) => r.key.startsWith("rate"))).toBe(false);
    expect(row(loan, "rate1").changeFromPlan).toBeCloseTo(-2_952, 6); // $295,200 x 1% for 12 months
  });

  it("temporary housing adds to holding costs and grows with delay", () => {
    const renting = { ...D, tempHousingMonthly: 2_000 };
    expect(analyze(renting).allInCost).toBeCloseTo(386_400 + 24_000, 6);
    expect(row(renting, "delay3").changeFromPlan).toBeCloseTo(-8_100, 6);
  });
});

describe("cash on hand", () => {
  it("suggests six months of carrying costs, including interest on a loan", () => {
    expect(suggestedReserve(D)).toBe(4_200);
    expect(suggestedReserve(loan)).toBe(19_000); // 6 x ($700 + $2,460), rounded up to $100
    // A loan being repaid costs its whole payment each month, not only the interest.
    expect(suggestedReserve({ ...loan, interestOnly: false, ratePct: 0, termYears: 10 })).toBeGreaterThan(suggestedReserve({ ...loan, ratePct: 0 }));
  });

  it("reports the shortfall on plan and in the downside", () => {
    const p = cashPlan(D, 10_000, 400_000);
    expect(p.plan.total).toBeCloseTo(396_400, 6);
    expect(p.plan.shortfall).toBe(0);
    expect(p.downside.shortfall).toBeCloseTo(398_850 + 10_000 - 400_000, 6);
    expect(cashPlan(D, 10_000, null).plan.shortfall).toBeNull();
  });
});

describe("against a move-in-ready home", () => {
  it("totals both sides and finds the matching price", () => {
    const c = compareWithReady(D, 400_000, 3)!;
    expect(c.fixerTotal).toBeCloseTo(378_000, 6); // $300,000 + $9,000 + $69,000
    expect(c.readyTotal).toBeCloseTo(412_000, 6);
    expect(c.difference).toBeCloseTo(-34_000, 6);
    expect(c.matchingPrice!).toBeCloseTo((412_000 - 69_000) / 1.03, 4);
    expect(compareWithReady({ ...D, tempHousingMonthly: 2_000 }, 400_000, 3)!.difference).toBeCloseTo(-10_000, 6);
  });

  it("says nothing without a price, and no price when the work alone costs more", () => {
    expect(compareWithReady(D, 0, 3)).toBeNull();
    expect(compareWithReady(D, 50_000, 0)!.matchingPrice).toBeNull();
  });
});

describe("as a rental", () => {
  const terms = { ...RENTAL_DEFAULTS, rentMonthly: 3_500 };
  it("runs income, the new loan and the cash left in, by hand", () => {
    const r = rentalAnalysis({ ...D, strategy: "rent" }, terms)!;
    const kept = 0.92 * 0.92 - 0.08;
    const noi = 42_000 * kept - 6_000;
    expect(r.netOperatingIncome).toBeCloseTo(noi, 6);
    expect(r.newLoan).toBe(337_500);
    expect(r.monthlyPayment).toBeCloseTo(2_245.4, 0);
    expect(r.cashBack).toBeCloseTo(327_375, 6);
    expect(r.cashLeftIn).toBeCloseTo(386_400 - 327_375, 6);
    expect(r.monthlyCashFlow).toBeCloseTo(noi / 12 - r.monthlyPayment, 6);
    expect(r.capRate!).toBeCloseTo(noi / 386_400, 10);
    expect(rentalAnalysis({ ...D, strategy: "rent" }, { ...terms, rentMonthly: r.breakEvenRent! })!.monthlyCashFlow).toBeCloseTo(0, 6);
  });

  it("pays off the renovation loan from the new one, and works without a new loan", () => {
    const withLoan = rentalAnalysis({ ...loan, strategy: "rent" }, terms)!;
    expect(withLoan.cashBack).toBeCloseTo(327_375 - 295_200, 6);
    const none = rentalAnalysis({ ...D, strategy: "rent" }, { ...terms, refiLtvPct: 0 })!;
    expect(none.monthlyPayment).toBe(0);
    expect(none.debtCoverage).toBeNull();
    expect(none.cashLeftIn).toBeCloseTo(386_400, 6);
  });

  it("gives no result without a rent", () => {
    expect(rentalAnalysis(D, { ...terms, rentMonthly: 0 })).toBeNull();
  });
});
