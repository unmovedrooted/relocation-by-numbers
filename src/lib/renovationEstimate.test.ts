import { describe, expect, it } from "vitest";
import { DEFAULT_INPUTS } from "./fixerUpper";
import { CONDITIONS, estimateBySize, renovationOutcomes } from "./renovationEstimate";

describe("renovation estimate by size", () => {
  it("multiplies size by the contractor's price and adds work outside it", () => {
    expect(estimateBySize(1_316, 215)).toEqual({ living: 282_940, extras: 0, budget: 282_940 });
    expect(estimateBySize(1_500, 100, [20_000, 0, 15_000, 5_000])).toEqual({ living: 150_000, extras: 40_000, budget: 190_000 });
  });

  it("gives no figure, rather than zero, until size and price are both known", () => {
    for (const [size, rate] of [[0, 200], [1_500, 0], [Number.NaN, 200], [-5, 200]]) expect(estimateBySize(size, rate, [10_000])).toBeNull();
  });

  it("suggests a larger cushion the deeper the work goes", () => {
    const suggested = CONDITIONS.map((c) => c.contingencyPct);
    expect([...suggested].sort((a, b) => a - b)).toEqual(suggested);
  });
});

describe("renovation outcomes", () => {
  it("runs no surprises, the planning estimate and a large overrun, by hand", () => {
    // Defaults: $60,000 budget, 15% contingency, $41,100 profit.
    const [clean, planned, severe] = renovationOutcomes(DEFAULT_INPUTS);
    expect(clean.renovation).toBe(60_000);
    expect(clean.profit).toBeCloseTo(50_100, 6);
    expect(planned.renovation).toBeCloseTo(69_000, 6);
    expect(planned.profit).toBeCloseTo(41_100, 6);
    expect(severe.renovation).toBeCloseTo(89_700, 6);
    expect(severe.profit).toBeCloseTo(20_400, 6);
    expect(severe.maxOffer!).toBeLessThan(planned.maxOffer!);
    expect(planned.maxOffer!).toBeLessThan(clean.maxOffer!);
  });
});
