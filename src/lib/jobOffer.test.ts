import { describe, expect, it } from "vitest";
import { DEFAULT_OFFER, afterTax, breakEvenSalary, evaluateOffer, netOneTimes, repaymentAt, side, typicalRent, type Job, type OfferInputs } from "./jobOffer";
import { citiesForState } from "./cities";
import { STATES } from "./states";

const tx: Job = { state: "tx", cityId: "austin-tx", salary: 100_000, bonus: 0, contribPct: 0, matchRatePct: 0, matchCapPct: 0, premiumMonthly: 0, housingMonthly: 0 };

const flat: OfferInputs = {
  ...DEFAULT_OFFER, current: tx, offer: { ...tx, salary: 110_000 }, otherMonthly: 0, otherMonthlyOffer: 0,
  signingBonus: 10_000, relocationPackage: 0, movingCost: 0,
};

describe("side", () => {
  it("hand-calculated: Texas, single, $100,000, no extras (2026 rules)", () => {
    // Taxable 83,900: tax 13,170. FICA 7,650. Take-home 79,180.
    const s = side(tx, "single", 0);
    expect(s.takeHome).toBeCloseTo(79_180, 2);
    expect(s.annualValue).toBeCloseTo(79_180, 2);
  });

  it("counts the 401(k) contribution and match, and caps the match", () => {
    const s = side({ ...tx, contribPct: 10, matchRatePct: 50, matchCapPct: 6 }, "single", 0);
    expect(s.contribution).toBeCloseTo(10_000, 2);
    expect(s.match).toBeCloseTo(3_000, 2); // 50% of the first 6% of 100,000
    expect(s.annualValue).toBeCloseTo(s.takeHome + 13_000, 2);
    expect(s.takeHome).toBeLessThan(79_180);
  });

  it("subtracts premiums before tax and living costs after", () => {
    const s = side({ ...tx, premiumMonthly: 100, housingMonthly: 1_500 }, "single", 1_000);
    expect(s.premiums).toBe(1_200);
    expect(s.housing).toBe(18_000);
    expect(s.leftOver).toBeCloseTo(s.takeHome - 30_000, 2);
    // 1,200 less taxable pay in the 22% bracket with 7.65% payroll tax: take-home falls by 1,200 x (1 - 0.2965).
    expect(79_180 - s.takeHome).toBeCloseTo(1_200 * (1 - 0.22 - 0.0765), 2);
  });

  it("uses the Census median rent when housing is left blank", () => {
    expect(typicalRent("tx", "austin-tx")).toBeGreaterThan(500);
    expect(side({ ...tx, housingMonthly: null }, "single", 0).housing).toBe(typicalRent("tx", "austin-tx") * 12);
  });
});

describe("one-time money after tax", () => {
  it("hand-calculated: $10,000 signing bonus on top of $110,000 in Texas", () => {
    // All in the 22% bracket (taxable 93,900 to 103,900) plus 7.65%: 2,965 of tax.
    expect(afterTax({ ...tx, salary: 110_000 }, "single", 10_000)).toBeCloseTo(7_035, 2);
  });

  it("relocation is taxable by default, face value when tax-free or grossed up", () => {
    const base = { ...flat, signingBonus: 0, relocationPackage: 8_000 };
    expect(netOneTimes(base).relocation).toBeLessThan(8_000);
    expect(netOneTimes({ ...base, relocationTax: "taxFree" }).relocation).toBe(8_000);
    expect(netOneTimes({ ...base, relocationTax: "grossedUp" }).relocation).toBe(8_000);
  });

  it("splits tax on the bonus and a taxable package in proportion", () => {
    const o = netOneTimes({ ...flat, signingBonus: 5_000, relocationPackage: 5_000 });
    expect(o.signing).toBeCloseTo(o.relocation, 6);
    expect(o.total).toBeCloseTo(7_035, 2);
  });
});

describe("break-even salary", () => {
  it("equals the current salary when both jobs are otherwise identical", () => {
    expect(breakEvenSalary(flat)!).toBeCloseTo(100_000, -1);
  });
  it("rises when the new place costs more, and the offer there is worth exactly the current job", () => {
    const i = { ...flat, offer: { ...flat.offer, housingMonthly: 500 } };
    const needed = breakEvenSalary(i)!;
    expect(needed).toBeGreaterThan(100_000);
    expect(side({ ...i.offer, salary: needed }, "single", 0).annualValue).toBeCloseTo(side(i.current, "single", 0).annualValue, -1);
  });
});

describe("clawback", () => {
  const i = { ...flat, signingBonus: 12_000, relocationPackage: 8_000, clawbackMonths: 24 };
  it("prorated: half back after 12 of 24 months, and more than you kept", () => {
    const r = repaymentAt(i, 12);
    expect(r.repay).toBeCloseTo(10_000, 6);
    expect(r.youKept).toBeLessThan(r.repay);
    expect(r.outOfPocket).toBeCloseTo(r.repay - r.youKept, 6);
  });
  it("full: everything back until the period ends, then nothing", () => {
    expect(repaymentAt({ ...i, clawbackType: "full" }, 23).repay).toBe(20_000);
    expect(repaymentAt({ ...i, clawbackType: "full" }, 24).repay).toBe(0);
  });
  it("can leave the relocation package out", () => {
    expect(repaymentAt({ ...i, clawbackIncludesRelocation: false }, 0).repay).toBe(12_000);
  });
  it("is nothing without a clawback period", () => {
    expect(repaymentAt({ ...i, clawbackMonths: 0 }, 1).repay).toBe(0);
  });
});

describe("evaluateOffer", () => {
  it("adds one-time money and takes off moving costs in the first year", () => {
    const r = evaluateOffer({ ...flat, movingCost: 9_000 });
    expect(r.firstYearDifference).toBeCloseTo(r.yearlyDifference + r.oneTimes.total - 9_000, 6);
    expect(r.paybackMonths).toBeCloseTo(((9_000 - r.oneTimes.total) / r.yearlyDifference) * 12, 6);
  });
  it("never recovers moving costs when the offer is worth less each year", () => {
    const r = evaluateOffer({ ...flat, offer: { ...tx, salary: 90_000 }, signingBonus: 0, movingCost: 5_000 });
    expect(r.yearlyDifference).toBeLessThan(0);
    expect(r.paybackMonths).toBeNull();
    expect(r.raiseNeeded!).toBeCloseTo(0, -1);
  });
  it("runs on the default example", () => {
    const r = evaluateOffer(DEFAULT_OFFER);
    expect(Number.isFinite(r.yearlyDifference)).toBe(true);
    expect(r.breakEvenSalary).not.toBeNull();
  });
});

describe("state then city selection", () => {
  it("every state has named cities and a somewhere-else choice with a rent figure", () => {
    for (const { code } of STATES) {
      const cities = citiesForState(code);
      expect(cities[0]?.id.startsWith("other-"), code).toBe(false);
      expect(cities.map((c) => c.id), code).toContain(`other-${code}`);
      expect(typicalRent(code, `other-${code}`), code).toBeGreaterThan(0);
    }
  });
});
