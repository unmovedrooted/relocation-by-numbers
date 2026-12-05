import { describe, expect, it } from "vitest";
import { DEFAULT_MOVING, GAS_PRICE, estimateMove, estimatedTravelDays, methodCost, relocationLink, type MovingInputs } from "./movingCost";

const base: MovingInputs = { ...DEFAULT_MOVING };

describe("estimatedTravelDays", () => {
  it("is zero for a local move and one day per 500 miles after that", () => {
    expect(estimatedTravelDays(40)).toBe(0);
    expect(estimatedTravelDays(450)).toBe(1);
    expect(estimatedTravelDays(1_000)).toBe(2);
    expect(estimatedTravelDays(2_450)).toBe(5);
  });
});

describe("methodCost", () => {
  it("hand-calculated rental truck, 2 bedrooms, 1,000 miles, default extras", () => {
    const c = methodCost(base, "diy");
    // Truck 200 + 0.75 x 1000 = 950; fuel 1000 / 10 x 3.51 = 351; extras 140; supplies 175.
    expect(c.mover).toBeCloseTo(950 + 351 + 140 + 175, 6);
    // 2 days: 1 night x 1 room x 113; meals 2 x 2 x 68 = 272; car fuel 1000 / 25 x 3.51 = 140.40.
    expect(c.travel).toBeCloseTo(113 + 272 + 140.4, 6);
    expect(c.overlap).toBe(900);
    expect(c.fees).toBe(250);
    expect(c.lostPay).toBeCloseTo((70_000 / 260) * 3, 6);
    expect(c.trueCost).toBeCloseTo(c.mover + c.travel + c.overlap + c.fees + c.lostPay, 6);
  });

  it("refundable deposits are cash needed but not part of the true cost; lost pay is the reverse", () => {
    const c = methodCost(base, "full");
    expect(c.cashNeeded).toBeCloseTo(c.trueCost - c.lostPay + 1_800, 6);
  });

  it("full service by hand: 5,000 lb at 0.50 + 0.0004 x 1,000 per pound", () => {
    const c = methodCost(base, "full");
    expect(c.mover).toBeCloseTo(5_000 * 0.9 + 175, 6);
    expect(methodCost({ ...base, packing: true }, "full").mover).toBeCloseTo(4_500 + 1_250, 6);
  });

  it("a company quote replaces the estimate and keeps separately hired help", () => {
    const quoted = methodCost({ ...base, loadingHelp: 300, quotes: { ...base.quotes, diy: 1_234, full: 5_000 } }, "diy");
    expect(quoted.usedQuote).toBe(true);
    expect(quoted.mover).toBe(1_534);
    expect(methodCost({ ...base, loadingHelp: 300, quotes: { ...base.quotes, full: 5_000 } }, "full").mover).toBe(5_000);
  });

  it("storage, car shipping and travel days feed through", () => {
    const c = methodCost({ ...base, storageMonths: 2, carsShipped: 1, travelDays: 4, travelers: 3 }, "container");
    expect(c.mover).toBeCloseTo(700 + 1.2 * 1_000 + 175 + 2 * 200, 6);
    expect(c.cars).toBeCloseTo(600 + 0.4 * 1_000, 6);
    // 4 days: 3 nights x 2 rooms x 113; meals 4 x 3 x 68; one car driven.
    expect(c.travel).toBeCloseTo(3 * 2 * 113 + 4 * 3 * 68 + (1_000 / 25) * GAS_PRICE, 6);
  });

  it("the itemized lines add up to the true cost for every method", () => {
    const i = { ...base, packing: true, storageMonths: 1, carsShipped: 1, airfare: 400, leaseBreakFee: 1_800 };
    for (const m of ["diy", "container", "full"] as const) {
      const c = methodCost(i, m);
      expect(c.lines.reduce((s, l) => s + l.amount, 0), m).toBeCloseTo(c.trueCost, 6);
    }
  });

  it("blank and negative inputs count as zero", () => {
    const c = methodCost({ ...base, miles: Number.NaN, overlapMonths: -1, salary: 0, deposits: -5 }, "diy");
    expect(Number.isFinite(c.trueCost)).toBe(true);
    expect(c.overlap).toBe(0);
    expect(c.deposits).toBe(0);
  });
});

describe("estimateMove", () => {
  it("names the cheapest and priciest methods", () => {
    const r = estimateMove(base);
    expect(r.methods).toHaveLength(3);
    expect(r.cheapest.trueCost).toBe(Math.min(...r.methods.map((m) => m.trueCost)));
    expect(r.priciest.method).toBe("full");
    expect(estimateMove({ ...base, quotes: { ...base.quotes, full: 100 } }).cheapest.method).toBe("full");
  });

  it("longer moves cost more by every method", () => {
    const near = estimateMove({ ...base, miles: 300 });
    const far = estimateMove({ ...base, miles: 2_500 });
    far.methods.forEach((m, idx) => expect(m.trueCost).toBeGreaterThan(near.methods[idx].trueCost));
  });
});

describe("relocationLink", () => {
  it("fills the relocation calculator's one-time cost fields", () => {
    const c = methodCost(base, "full");
    const qs = new URLSearchParams(relocationLink(base, c, { fromState: "ny", fromCity: "nyc-ny", toState: "tx", toCity: "austin-tx" }).split("?")[1]);
    expect(qs.get("from")).toBe("ny");
    expect(qs.get("toCity")).toBe("austin-tx");
    expect(qs.get("movers")).toBe(String(Math.round(c.mover + c.cars)));
    expect(qs.get("travel")).toBe(String(Math.round(c.travel)));
    expect(qs.get("deposit")).toBe("1800");
    expect(qs.get("overlap")).toBe("0.5");
    expect(qs.get("currentHousing")).toBe("1800");
  });
});
