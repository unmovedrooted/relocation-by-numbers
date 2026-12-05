import { describe, expect, it } from "vitest";
import { DEFAULT_INPUTS, analyze, type FixerInputs } from "./fixerUpper";
import { DRAW_DEFAULTS, customStress, drawSchedule, stressTests, type DrawTerms } from "./fixerRisk";

const loan: FixerInputs = { ...DEFAULT_INPUTS, financing: "loan", financeRenovation: true, loanToCostPct: 80 };
const terms: DrawTerms = { ...DRAW_DEFAULTS, workMonths: null };

describe("cash while the work runs", () => {
  it("ends with the same cash as the main result, however the draws fall", () => {
    for (const interestOnly of [true, false]) {
      for (const t of [terms, { depositPct: 50, lagMonths: 3, workMonths: 4 }, { depositPct: 0, lagMonths: 0, workMonths: 1 }]) {
        for (const months of [0, 1, 7.5, 12]) {
          const i = { ...loan, interestOnly, months };
          const s = drawSchedule(i, t)!;
          expect(s.end).toBeCloseTo(analyze(i).cashNeeded, 4);
          expect(s.peak).toBeGreaterThanOrEqual(s.end - 1e-6);
        }
      }
    }
  });
  it("needs no extra cash when the lender pays at once", () => {
    const s = drawSchedule(loan, { ...terms, lagMonths: 0 })!;
    expect(s.peak).toBeCloseTo(s.end, 4);
  });
  it("needs more cash the longer the lender takes and the bigger the deposit", () => {
    // A short project, so carrying costs do not outgrow the money fronted early on.
    const peak = (t: Partial<DrawTerms>) => drawSchedule({ ...loan, months: 4 }, { ...terms, ...t })!.peak;
    expect(peak({ lagMonths: 3 })).toBeGreaterThan(peak({ lagMonths: 1 }));
    expect(peak({ lagMonths: 1 })).toBeGreaterThan(peak({ lagMonths: 0 }));
    expect(peak({ depositPct: 60 })).toBeGreaterThan(peak({ depositPct: 10 }));
  });
  it("works a month by hand", () => {
    // $100,000 home, no closing costs, $10,000 of work, 50% loan, 2 months, no carrying costs or interest.
    const i: FixerInputs = { ...loan, purchasePrice: 100_000, closingValue: 0, renovationBudget: 10_000, contingencyPct: 0, months: 2, taxMonthly: 0, insuranceMonthly: 0, utilitiesMonthly: 0, ratePct: 0, pointsPct: 0, loanToCostPct: 50 };
    const s = drawSchedule(i, { depositPct: 20, lagMonths: 1, workMonths: null })!;
    // Month 0: 50,000 of the price and a 2,000 deposit. Month 1: 4,000 paid, 1,000 back. Month 2: 4,000 paid, 2,000 back. Month 3: 2,000 back.
    expect(s.months.map((m) => Math.round(m.own))).toEqual([52_000, 55_000, 57_000, 55_000]);
    expect(s).toMatchObject({ peakMonth: 2 });
  });
  it("says nothing without a financed renovation, and survives odd input", () => {
    for (const i of [DEFAULT_INPUTS, { ...loan, financeRenovation: false }, { ...loan, renovationBudget: 0 }, { ...loan, loanToCostPct: 0 }]) expect(drawSchedule(i, terms)).toBeNull();
    const s = drawSchedule({ ...loan, months: 100_000 }, { depositPct: 900, lagMonths: 900, workMonths: -3 })!;
    expect(Number.isFinite(s.peak)).toBe(true);
    expect(s.months.length).toBeLessThan(200);
  });
});

describe("your own downside case", () => {
  it("is left out until something changes", () => {
    expect(customStress(loan, { overrunPct: 0, extraMonths: 0, valueDropPct: 0, ratePoints: 0 })).toBeNull();
    expect(customStress(DEFAULT_INPUTS, { overrunPct: 0, extraMonths: 0, valueDropPct: 0, ratePoints: 2 })).toBeNull();
  });
  it("matches the built-in combined case when set to the same figures", () => {
    const own = customStress(loan, { overrunPct: 15, extraMonths: 3, valueDropPct: 10, ratePoints: 0 })!;
    const combined = stressTests(loan).find((r) => r.key === "combined")!;
    expect(own.profit).toBeCloseTo(combined.profit, 6);
    expect(own.cashNeeded).toBeCloseTo(combined.cashNeeded, 6);
  });
});
