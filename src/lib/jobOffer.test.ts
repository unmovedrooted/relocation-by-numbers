import { describe, expect, it } from "vitest";
import { DEFAULT_OFFER, afterTax, breakEvenSalary, evaluateOffer, netOneTimes, projection, repaymentAt, side, typicalRent, vestedShare, type Job, type OfferInputs } from "./jobOffer";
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
    expect(r.paybackMonths).toBeCloseTo(((9_000 - r.oneTimes.total) / r.spendableDifference) * 12, 6);
    expect(r.uncoveredCost).toBeCloseTo(9_000 - r.oneTimes.total, 6);
  });
  it("does not let savings or stock pay a moving bill", () => {
    const r = evaluateOffer({ ...flat, offer: { ...tx, salary: 90_000, stockAnnual: 60_000 }, signingBonus: 0, relocationPackage: 0, movingCost: 5_000 });
    expect(r.yearlyDifference).toBeGreaterThan(0);
    expect(r.spendableDifference).toBeLessThan(0);
    expect(r.paybackMonths).toBeNull();
  });
  it("adds up pay, premiums, tax and 401(k) to take-home pay on both sides", () => {
    for (const job of [DEFAULT_OFFER.current, DEFAULT_OFFER.offer, { ...DEFAULT_OFFER.offer, k401Type: "roth" as const, premiumsPreTax: false }]) {
      const s = side(job, "single", 2_000);
      expect(s.salary + s.bonus - s.premiums - s.taxes - s.contribution).toBeCloseTo(s.takeHome, 4);
      expect(s.leftOver + s.contribution + s.match + s.employerSavings + s.stock).toBeCloseTo(s.annualValue, 4);
    }
  });
  it("shows the difference with bonus and stock taken out of both jobs", () => {
    const i = { ...DEFAULT_OFFER, current: { ...DEFAULT_OFFER.current, bonus: 0 }, offer: { ...DEFAULT_OFFER.offer, bonus: 0 } };
    expect(evaluateOffer({ ...i, offer: { ...i.offer, bonus: 30_000, stockAnnual: 10_000 } }).differenceWithoutExtras).toBeCloseTo(evaluateOffer(i).yearlyDifference, 6);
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

describe("spendable money, savings and stock", () => {
  it("splits the default yearly difference into money to spend and savings", () => {
    const r = evaluateOffer(DEFAULT_OFFER);
    // Savings: (6,000 + 4,000) offered against (5,400 + 2,700) now.
    expect(r.savingsDifference).toBeCloseTo(1_900, 6);
    expect(r.stockDifference).toBe(0);
    expect(r.spendableDifference + r.savingsDifference).toBeCloseTo(r.yearlyDifference, 6);
    expect(Math.round(r.spendableDifference)).toBe(10_787);
  });

  it("finds a separate break-even salary for spendable money", () => {
    const r = evaluateOffer(DEFAULT_OFFER);
    const atSpendable = evaluateOffer({ ...DEFAULT_OFFER, offer: { ...DEFAULT_OFFER.offer, salary: r.spendableBreakEven! } });
    expect(Math.abs(atSpendable.spendableDifference)).toBeLessThan(5);
    expect(r.spendableBreakEven!).toBeGreaterThan(r.breakEvenSalary!);
  });

  it("takes Roth contributions out after tax", () => {
    const roth = side({ ...tx, contribPct: 10, k401Type: "roth" }, "single", 0);
    expect(roth.takeHome).toBeCloseTo(79_180 - 10_000, 6); // same tax as with no contribution
    expect(roth.taxes).toBeCloseTo(side(tx, "single", 0).taxes, 6);
    expect(roth.savings).toBeCloseTo(10_000, 6);
    expect(roth.takeHome).toBeLessThan(side({ ...tx, contribPct: 10 }, "single", 0).takeHome);
  });

  it("counts the expected bonus, after-tax premiums, medical and commuting costs", () => {
    expect(side({ ...tx, bonus: 20_000, bonusPayoutPct: 50 }, "single", 0).bonus).toBe(10_000);
    const after = side({ ...tx, premiumMonthly: 500, premiumsPreTax: false }, "single", 0);
    expect(after.takeHome).toBeCloseTo(79_180 - 6_000, 6);
    const costs = side({ ...tx, medicalAnnual: 2_000, commuteMonthly: 100 }, "single", 0);
    expect(costs.leftOver).toBeCloseTo(79_180 - 3_200, 6);
  });

  it("taxes stock as pay and keeps it apart from spendable money", () => {
    const plain = side(tx, "single", 0);
    const withStock = side({ ...tx, stockAnnual: 10_000 }, "single", 0);
    // $100,000 salary: the extra $10,000 is taxed at 22% federal up to the bracket top, 24% above, plus 7.65% payroll.
    expect(withStock.stock).toBeLessThan(10_000);
    expect(withStock.stock).toBeGreaterThan(6_500);
    expect(withStock.leftOver).toBeCloseTo(plain.leftOver, 6);
    expect(withStock.annualValue).toBeCloseTo(plain.annualValue + withStock.stock, 6);
  });

  it("adds pension and health savings money to savings, and a partner's change to the offer", () => {
    const s = side({ ...tx, pensionAnnual: 3_000, hsaEmployerAnnual: 1_000 }, "single", 0);
    expect(s.employerSavings).toBe(4_000);
    const base = evaluateOffer(flat);
    const partner = evaluateOffer({ ...flat, partnerChangeAnnual: -20_000 });
    expect(partner.yearlyDifference).toBeCloseTo(base.yearlyDifference - 20_000, 6);
    expect(partner.spendableDifference).toBeCloseTo(base.spendableDifference - 20_000, 6);
    expect(partner.breakEvenSalary!).toBeGreaterThan(base.breakEvenSalary!);
  });
});

describe("the years ahead", () => {
  it("without raises, each period is the yearly gap times the years, plus the one-time money", () => {
    const r = evaluateOffer(DEFAULT_OFFER);
    const once = r.oneTimes.total - r.movingCost;
    for (const h of r.horizons) {
      expect(h.total).toBeCloseTo(r.yearlyDifference * h.years + once, 4);
      expect(h.spendable).toBeCloseTo(r.spendableDifference * h.years + once, 4);
    }
    expect(r.horizons.map((h) => h.years)).toEqual([1, 3, 5, 10]);
  });

  it("holds back an unvested match and charges what you give up", () => {
    expect([1, 2, 3, 5].map((y) => vestedShare({ type: "cliff", years: 3 }, y))).toEqual([0, 0, 1, 1]);
    expect(vestedShare({ type: "graded", years: 4 }, 1)).toBe(0.25);
    const cliff = evaluateOffer({ ...DEFAULT_OFFER, offer: { ...DEFAULT_OFFER.offer, vesting: { type: "cliff", years: 3 } } });
    const free = evaluateOffer(DEFAULT_OFFER);
    expect(free.horizons[0].total - cliff.horizons[0].total).toBeCloseTo(4_000, 4);
    expect(cliff.horizons[1].total).toBeCloseTo(free.horizons[1].total, 4);
    expect(cliff.firstYearUnvested).toBeCloseTo(4_000, 4);
    expect(cliff.firstYearDifference).toBeCloseTo(cliff.horizons[0].total, 4);
    const gave = evaluateOffer({ ...DEFAULT_OFFER, forfeitedOnLeaving: 5_000 });
    expect(gave.firstYearDifference).toBeCloseTo(free.firstYearDifference - 5_000, 4);
    expect(gave.horizons[3].total).toBeCloseTo(free.horizons[3].total - 5_000, 4);
  });

  it("applies raises above inflation to later years only", () => {
    const raised = projection({ ...DEFAULT_OFFER, offer: { ...DEFAULT_OFFER.offer, raisePct: 3 } });
    const level = projection(DEFAULT_OFFER);
    expect(raised[0].total).toBeCloseTo(level[0].total, 4);
    expect(raised[3].total).toBeGreaterThan(level[3].total);
  });
});
