import { describe, expect, it } from "vitest";
import { EXTRA_PLACES, closingCosts, type ClosingInputs, type LoanProgram, type PropertyType } from "./closingCosts";
import { DEFAULT_INPUTS as FIXER, analyze, type FixerInputs } from "./fixerUpper";
import { stressTests } from "./fixerRisk";
import { DEFAULT_OFFER, evaluateOffer, type OfferInputs } from "./jobOffer";
import { DEFAULT_MOVING, HOME_SIZES, estimateMove, type MovingInputs } from "./movingCost";
import { STATES } from "./states";

/**
 * Cross-checks for the four decision calculators that do not reuse the calculators' own formulas: month-by-month loan simulation,
 * plugging solved prices and salaries back in, accounting identities, and many generated and extreme inputs.
 */

/** A small seeded generator, so a failure can be repeated. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const between = (r: () => number, lo: number, hi: number) => lo + r() * (hi - lo);
const pick = <T,>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length)];

/** Every number anywhere inside a result. */
function numbers(value: unknown, out: number[] = []): number[] {
  if (typeof value === "number") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => numbers(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => numbers(v, out));
  return out;
}
const HOSTILE = [0, -1, -1e12, Number.NaN, Number.POSITIVE_INFINITY, 1e12] as const;

describe("fixer-upper against a month-by-month simulation", () => {
  const r = random(1);
  const cases: FixerInputs[] = Array.from({ length: 150 }, () => ({
    ...FIXER,
    purchasePrice: Math.round(between(r, 30_000, 2_000_000)),
    closingMode: pick(r, ["usd", "pct"] as const),
    closingValue: between(r, 0, 6),
    premiumPct: pick(r, [0, 5, 10]),
    renovationBudget: Math.round(between(r, 0, 500_000)),
    contingencyPct: between(r, 0, 40),
    months: Math.round(between(r, 0, 36)),
    tempHousingMonthly: pick(r, [0, 1_500]),
    financing: "loan",
    loanToCostPct: between(r, 10, 100),
    ratePct: pick(r, [0, between(r, 1, 18)]),
    pointsPct: between(r, 0, 4),
    interestOnly: r() < 0.5,
    termYears: pick(r, [1, 5, 15, 30]),
    financeRenovation: r() < 0.5,
    strategy: pick(r, ["sell", "keep", "rent"] as const),
    arv: Math.round(between(r, 50_000, 3_000_000)),
    brokerPct: between(r, 0, 6),
    customTransferPct: between(r, 0, 2),
    targetProfitPct: between(r, 0, 30),
  }));

  it("agrees on all-in cost, loan still owed and cash put in", () => {
    for (const i of cases) {
      const renovation = i.renovationBudget * (1 + i.contingencyPct / 100);
      const closing = i.closingMode === "usd" ? i.closingValue : (i.purchasePrice * i.closingValue) / 100;
      const premium = (i.purchasePrice * i.premiumPct) / 100;
      const loan = ((i.purchasePrice + (i.financeRenovation ? renovation : 0)) * i.loanToCostPct) / 100;
      const rate = i.ratePct / 100 / 12;
      const n = i.termYears * 12;
      const payment = i.interestOnly ? null : rate === 0 ? loan / n : (loan * rate) / (1 - (1 + rate) ** -n);
      let balance = loan;
      let interest = 0;
      let principal = 0;
      for (let m = 0; m < i.months && balance > 1e-7; m++) {
        const due = balance * rate;
        interest += due;
        if (payment !== null) {
          const paid = Math.min(balance, payment - due);
          principal += paid;
          balance -= paid;
        }
      }
      const holding = i.months * (i.taxMonthly + i.insuranceMonthly + i.utilitiesMonthly + (i.tempHousingMonthly ?? 0));
      const allIn = i.purchasePrice + closing + premium + renovation + holding + (loan * i.pointsPct) / 100 + interest;
      const result = analyze(i);
      expect(result.allInCost).toBeCloseTo(allIn, 3);
      expect(result.loanPayoff).toBeCloseTo(balance, 3);
      expect(result.cashNeeded).toBeCloseTo(allIn - loan + principal, 3);
      expect(result.equity).toBeCloseTo(i.arv - balance, 3);
      if (i.strategy !== "sell") expect(result.equity - result.cashNeeded).toBeCloseTo(result.profit, 3);
    }
  });

  it("returns a maximum offer that earns exactly the target when plugged back in", () => {
    let solved = 0;
    for (const i of cases) {
      const { maxOffer, breakEvenPrice } = analyze(i);
      if (maxOffer !== null && maxOffer > 0) {
        solved++;
        expect(analyze({ ...i, purchasePrice: maxOffer }).roi! * 100).toBeCloseTo(i.targetProfitPct, 5);
      }
      if (breakEvenPrice !== null && breakEvenPrice > 0) expect(analyze({ ...i, purchasePrice: breakEvenPrice }).profit).toBeCloseTo(0, 3);
    }
    expect(solved).toBeGreaterThan(30);
  });

  it("never turns a hostile input into a broken number", () => {
    const keys = ["purchasePrice", "closingValue", "premiumPct", "renovationBudget", "contingencyPct", "months", "taxMonthly", "ratePct", "pointsPct", "loanToCostPct", "termYears", "arv", "brokerPct", "targetProfitPct"] as const;
    for (const key of keys) for (const bad of HOSTILE) {
      const i = { ...FIXER, financing: "loan" as const, interestOnly: false, [key]: bad };
      expect(numbers([analyze(i), stressTests(i)]).filter(Number.isNaN), `${key}=${bad}`).toEqual([]);
    }
  });
});

describe("closing costs across every place", () => {
  const places = [...STATES.map((s) => s.code as string), ...EXTRA_PLACES.map((p) => p.value as string)];
  const base: ClosingInputs = {
    role: "buyer", place: "tx", price: 400_000, loan: 320_000, closingYear: 2026, singleFamily: true, customTransferPct: 0.5, negotiableSharePct: 50,
    originationPct: 0.75, lenderFees: 1_500, titlePct: 0.5, recording: 200, attorney: 0, inspection: 450, taxMonths: 3, insuranceYear: 1_800, commissionPct: 5, otherFees: 0,
  };
  const r = random(2);
  const cases: ClosingInputs[] = places.flatMap((place) => (["buyer", "seller"] as const).flatMap((role) => Array.from({ length: 6 }, () => {
    const price = Math.round(between(r, 20_000, 30_000_000));
    return {
      ...base, place, role, price, loan: Math.round(between(r, 0, price)), closingYear: pick(r, [2026, 2027]), singleFamily: r() < 0.5,
      propertyType: pick<PropertyType>(r, ["house", "condo", "coop"]), loanProgram: pick<LoanProgram>(r, ["conventional", "fha", "va", "usda"]),
      financeUpfrontFee: r() < 0.5, ratePct: between(r, 0, 12), closingDate: "2026-12-05", earnestMoney: pick(r, [0, 5_000]),
      sellerCredit: pick(r, [0, 3_000]), lenderCredit: pick(r, [0, 1_000]), proration: pick(r, [-800, 0, 800]),
    };
  })));

  it("adds up from its own lines for every place, side and price", () => {
    for (const i of cases) {
      const c = closingCosts(i);
      const sum = (kind: string) => c.lines.filter((l) => l.kind === kind).reduce((s, l) => s + l.amount, 0);
      const where = `${i.place} ${i.role} ${i.price}`;
      expect(c.lines.every((l) => Number.isFinite(l.amount) && l.amount > 0), where).toBe(true);
      expect(c.total, where).toBeCloseTo(sum("tax") + sum("fee"), 4);
      if (i.role === "buyer") {
        expect(c.cash, where).toBeCloseTo(i.price - i.loan + sum("tax") + sum("fee") + sum("prepaid") + i.proration! - i.sellerCredit! - i.lenderCredit!, 4);
        expect(c.cashToClose, where).toBeCloseTo(c.cash - i.earnestMoney!, 4);
      } else {
        expect(c.cash, where).toBeCloseTo(i.price - c.total - i.loan - i.sellerCredit! - i.proration!, 4);
        expect(sum("prepaid"), where).toBe(0);
      }
    }
  });

  it("never charges both sides more than the whole of a shared transfer tax", () => {
    for (const place of places) {
      const shared = (role: "buyer" | "seller", share: number) => closingCosts({ ...base, place, role, customTransferPct: 0, negotiableSharePct: share, loan: 0 }).taxes;
      const split = shared("buyer", 30) + shared("seller", 70);
      expect(split, place).toBeCloseTo(shared("buyer", 100) + shared("seller", 0), 4);
    }
  });

  it("never turns a hostile input into a broken number", () => {
    const keys = ["price", "loan", "originationPct", "lenderFees", "titlePct", "recording", "attorney", "inspection", "taxMonths", "insuranceYear", "commissionPct", "otherFees", "negotiableSharePct", "customTransferPct"] as const;
    for (const place of ["nyc", "wa", "fl-md", "dc", "zz"]) for (const key of keys) for (const bad of HOSTILE) {
      const c = closingCosts({ ...base, place, [key]: bad });
      expect(numbers(c).filter(Number.isNaN), `${place} ${key}=${bad}`).toEqual([]);
    }
  });
});

describe("job offer", () => {
  const r = random(3);
  const job = () => ({
    ...DEFAULT_OFFER.offer, state: "tx" as const, cityId: "austin-tx", salary: Math.round(between(r, 20_000, 600_000)), bonus: Math.round(between(r, 0, 80_000)),
    contribPct: between(r, 0, 20), matchRatePct: between(r, 0, 100), matchCapPct: between(r, 0, 10), premiumMonthly: between(r, 0, 800),
    housingMonthly: between(r, 500, 6_000), stockAnnual: pick(r, [0, 20_000]), medicalAnnual: pick(r, [0, 3_000]), commuteMonthly: pick(r, [0, 250]),
  });
  const cases: OfferInputs[] = Array.from({ length: 40 }, () => ({ ...DEFAULT_OFFER, filing: pick(r, ["single", "married"] as const), current: job(), offer: job() }));

  it("balances its totals and finds a break-even salary that really breaks even", () => {
    let solved = 0;
    for (const i of cases) {
      const res = evaluateOffer(i);
      for (const s of [res.current, res.offer]) {
        expect(s.leftOver).toBeCloseTo(s.takeHome - s.housing - s.other - s.medical - s.commute, 4);
        expect(s.annualValue).toBeCloseTo(s.leftOver + s.savings + s.stock, 4);
      }
      expect(res.yearlyDifference).toBeCloseTo(res.spendableDifference + res.savingsDifference + res.stockDifference, 4);
      if (res.breakEvenSalary !== null && res.breakEvenSalary > 1_000) {
        solved++;
        const at = evaluateOffer({ ...i, offer: { ...i.offer, salary: res.breakEvenSalary }, otherMonthlyOffer: res.offerOtherMonthly });
        expect(Math.abs(at.yearlyDifference)).toBeLessThan(25);
      }
    }
    expect(solved).toBeGreaterThan(20);
  });

  it("never turns a hostile input into a broken number", () => {
    for (const key of ["salary", "bonus", "contribPct", "matchRatePct", "premiumMonthly", "housingMonthly", "stockAnnual", "medicalAnnual"] as const) for (const bad of HOSTILE) {
      const res = evaluateOffer({ ...DEFAULT_OFFER, offer: { ...DEFAULT_OFFER.offer, [key]: bad } });
      expect(numbers(res).filter(Number.isNaN), `${key}=${bad}`).toEqual([]);
    }
  });
});

describe("moving cost", () => {
  const r = random(4);
  const cases: MovingInputs[] = Array.from({ length: 100 }, () => ({
    ...DEFAULT_MOVING, miles: Math.round(between(r, 0, 5_000)), size: pick(r, HOME_SIZES).value, packing: r() < 0.5, storageMonths: pick(r, [0, 3]),
    carsShipped: pick(r, [0, 1, 2]), carsDriven: pick(r, [0, 1]), travelers: Math.round(between(r, 0, 6)), airfare: pick(r, [0, 900]),
    loadingHelp: pick(r, [0, 400]), overlapMonths: pick(r, [0, 0.5, 2]), salary: Math.round(between(r, 0, 300_000)),
  }));

  it("adds up from its own lines for every method", () => {
    for (const i of cases) for (const m of estimateMove(i).methods) {
      expect(m.trueCost).toBeCloseTo(m.lines.reduce((s, l) => s + l.amount, 0), 4);
      expect(m.cashNeeded).toBeCloseTo(m.trueCost - m.lostPay + m.deposits, 4);
    }
  });

  it("never turns a hostile input into a broken number", () => {
    for (const key of ["miles", "storageMonths", "carsShipped", "carsDriven", "travelers", "airfare", "overlapMonths", "salary", "deposits"] as const) for (const bad of HOSTILE) {
      expect(numbers(estimateMove({ ...DEFAULT_MOVING, [key]: bad })).filter(Number.isNaN), `${key}=${bad}`).toEqual([]);
    }
  });
});
