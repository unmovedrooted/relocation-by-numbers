import { describe, expect, it } from "vitest";
import { DEFAULT_OFFER, evaluateOffer, side, stockInYear, typicalStock, type OfferInputs } from "./jobOffer";
import { DEFAULT_STRESS, stressTest } from "./jobStress";

const base: OfferInputs = { ...DEFAULT_OFFER, offer: { ...DEFAULT_OFFER.offer, stockAnnual: 20_000 } };
const rowOf = (i: OfferInputs, key: string, s = DEFAULT_STRESS) => stressTest(i, s).find((r) => r.key === key);

describe("job offer stress test", () => {
  it("starts from the comparison as entered", () => {
    const r = evaluateOffer(base);
    expect(rowOf(base, "expected")).toMatchObject({ yearly: r.yearlyDifference, firstYear: r.firstYearDifference });
  });
  it("lowers the result for each worse case, and most for them together", () => {
    const rows = stressTest(base, DEFAULT_STRESS);
    expect(rows.map((r) => r.key)).toEqual(["expected", "bonus", "housing", "stock", "combined"]);
    const [expected, ...worse] = rows;
    for (const r of worse) expect(r.yearly).toBeLessThan(expected.yearly);
    expect(rows[4].yearly).toBeLessThan(Math.min(...rows.slice(1, 4).map((r) => r.yearly)));
  });
  it("changes spending money by exactly the extra housing", () => {
    const rent = 1_000;
    const i = { ...base, offer: { ...base.offer, housingMonthly: rent } };
    expect(rowOf(i, "expected")!.monthly - rowOf(i, "housing")!.monthly).toBeCloseTo(100, 6);
  });
  it("leaves out tests with nothing to cut", () => {
    const plain = { ...DEFAULT_OFFER, offer: { ...DEFAULT_OFFER.offer, bonus: 0 } };
    expect(stressTest(plain, DEFAULT_STRESS).map((r) => r.key)).toEqual(["expected", "housing"]);
    expect(stressTest(base, { bonusCutPct: 0, housingRisePct: 0, stockFallPct: 0, monthsWithoutPay: 0 }).map((r) => r.key)).toEqual(["expected"]);
  });
  it("tests a bad health year only with both maximums", () => {
    const one = { ...base, offer: { ...base.offer, outOfPocketMax: 6_000 } };
    expect(rowOf(one, "health")).toBeUndefined();
    const both = { ...one, current: { ...base.current, outOfPocketMax: 2_000 } };
    expect(rowOf(both, "expected")!.yearly - rowOf(both, "health")!.yearly).toBeCloseTo(4_000, 6);
  });
  it("stops the stock along with the pay", () => {
    const gap = { ...DEFAULT_STRESS, monthsWithoutPay: 12 };
    const withStock = rowOf(base, "gap", gap)!;
    const without = rowOf({ ...base, offer: { ...base.offer, stockAnnual: 0 } }, "gap", gap)!;
    expect(withStock.yearly).toBeCloseTo(without.yearly, 6);
  });
  it("costs more the longer the pay stops, and stays finite at a full year", () => {
    const at = (monthsWithoutPay: number) => rowOf(base, "gap", { ...DEFAULT_STRESS, monthsWithoutPay })!.firstYear;
    expect(at(3)).toBeLessThan(rowOf(base, "expected")!.firstYear);
    expect(at(6)).toBeLessThan(at(3));
    expect(Number.isFinite(at(40))).toBe(true);
  });
});

describe("uneven stock vesting", () => {
  const uneven: OfferInputs = { ...DEFAULT_OFFER, offer: { ...DEFAULT_OFFER.offer, stockAnnual: 8_000, stockSchedule: [2_000, 6_000, 16_000, 16_000] } };
  it("averages four years for a typical year and uses the typical figure afterwards", () => {
    expect(typicalStock(uneven.offer)).toBe(10_000);
    expect([0, 3, 4, 9].map((y) => stockInYear(uneven.offer, y))).toEqual([2_000, 16_000, 8_000, 8_000]);
  });
  it("uses year one for the first year", () => {
    const even = { ...uneven, offer: { ...uneven.offer, stockSchedule: undefined, stockAnnual: 2_000 } };
    expect(evaluateOffer(uneven).firstYearDifference).toBeCloseTo(evaluateOffer(even).firstYearDifference, 6);
    expect(evaluateOffer(uneven).horizons[0].total).toBeCloseTo(evaluateOffer(uneven).firstYearDifference, 6);
  });
  it("adds each year's own vesting over the years ahead", () => {
    const flat = (stock: number) => side({ ...uneven.offer, stockSchedule: undefined, stockAnnual: stock }, uneven.filing, 2_000).annualValue;
    const [, three] = evaluateOffer({ ...uneven, otherMonthlyOffer: 2_000 }).horizons;
    const one = evaluateOffer({ ...uneven, otherMonthlyOffer: 2_000 }).horizons[0];
    expect(three.total - one.total).toBeCloseTo(flat(6_000) + flat(16_000) - 2 * side(uneven.current, uneven.filing, uneven.otherMonthly).annualValue, 4);
  });
  it("matches a plain yearly figure when the four years are equal", () => {
    const a = evaluateOffer({ ...DEFAULT_OFFER, offer: { ...DEFAULT_OFFER.offer, stockAnnual: 5_000, stockSchedule: [5_000, 5_000, 5_000, 5_000] } });
    const b = evaluateOffer({ ...DEFAULT_OFFER, offer: { ...DEFAULT_OFFER.offer, stockAnnual: 5_000 } });
    expect(a).toEqual(b);
  });
});
