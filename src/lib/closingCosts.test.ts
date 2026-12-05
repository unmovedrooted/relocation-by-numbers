import { describe, expect, it } from "vitest";
import { EXTRA_PLACES, FEE_DEFAULTS, FILLED_PLACES, closingCosts, propertyTaxPct, transferTaxes, washingtonReet, type ClosingInputs, type TaxContext } from "./closingCosts";
import { STATES } from "./states";

const ctx = (place: string, price: number, loan = 0, extra: Partial<TaxContext> = {}): TaxContext => ({ place, price, loan, closingYear: 2026, singleFamily: true, ...extra });
const amounts = (c: TaxContext) => Object.fromEntries(transferTaxes(c).map((t) => [t.key, Math.round(t.amount * 100) / 100]));

describe("transfer taxes, hand-calculated", () => {
  it("New York City, $1.2 million with a $960,000 loan", () => {
    expect(amounts(ctx("nyc", 1_200_000, 960_000))).toEqual({ nys: 4_800, rptt: 17_100, mansion: 12_000, mrt: 20_880 });
  });
  it("New York City adds the supplemental tax from $2 million and the state's extra tax from $3 million", () => {
    expect(amounts(ctx("nyc", 2_500_000))).toMatchObject({ supplemental: 6_250, mansion: 25_000 });
    const three = amounts(ctx("nyc", 3_000_000));
    expect(three["nys-add"]).toBe(7_500);
    expect(three.supplemental).toBe(15_000);
  });
  it("New York City small loan and low price use the lower rates", () => {
    expect(amounts(ctx("nyc", 500_000, 400_000))).toEqual({ nys: 2_000, rptt: 5_000, mrt: 8_200 });
  });
  it("New York outside the city: state tax, mansion tax and the mortgage recording tax at the county rate", () => {
    expect(amounts(ctx("ny", 1_000_000, 800_000))).toEqual({ nys: 4_000, mansion: 10_000, mrt: 8_400 });
    expect(amounts(ctx("ny", 400_000, 320_000, { localPct: 1.3 })).mrt).toBe(4_160);
  });
  it("New York co-ops carry no mortgage recording tax, and city houses get the small transit exclusion", () => {
    expect(amounts(ctx("nyc", 1_200_000, 960_000, { propertyType: "coop" }))).toEqual({ nys: 4_800, rptt: 17_100, mansion: 12_000 });
    expect(amounts(ctx("ny", 400_000, 320_000, { propertyType: "coop" }))).toEqual({ nys: 1_600 });
    expect(amounts(ctx("nyc", 1_200_000, 960_000, { propertyType: "house" })).mrt).toBe(20_850);
  });
  it("Washington D.C. steps from 1.1% to 1.45% at $400,000", () => {
    expect(amounts(ctx("dc", 399_000))).toEqual({ "dc-transfer": 4_389, "dc-record": 4_389 });
    expect(amounts(ctx("dc", 500_000))).toEqual({ "dc-transfer": 7_250, "dc-record": 7_250 });
  });
  it("Florida deed, mortgage and intangible taxes; Miami-Dade differs", () => {
    expect(amounts(ctx("fl", 400_000, 320_000))).toEqual({ "fl-deed": 2_800, "fl-mortgage": 1_120, "fl-intangible": 640 });
    expect(amounts(ctx("fl-md", 400_000))).toEqual({ "fl-deed": 2_400 });
    expect(amounts(ctx("fl-md", 400_000, 0, { singleFamily: false }))).toEqual({ "fl-deed": 2_400, "fl-surtax": 1_800 });
  });
  it("Georgia transfer tax and the capped intangibles tax", () => {
    expect(amounts(ctx("ga", 300_000, 240_000))).toEqual({ "ga-transfer": 300, "ga-intangible": 720 });
    expect(amounts(ctx("ga", 12_000_000, 10_000_000))["ga-intangible"]).toBe(25_000);
  });
  it("Nevada rates by county", () => {
    expect(amounts(ctx("nv-clark", 400_000)).nv).toBe(2_040);
    expect(amounts(ctx("nv-washoe", 400_000)).nv).toBe(1_640);
    expect(amounts(ctx("nv", 400_000)).nv).toBe(1_560);
  });
  it("Washington is graduated and its thresholds rise in 2027", () => {
    expect(washingtonReet(600_000, 2026)).toBeCloseTo(5_775 + 960, 6);
    expect(washingtonReet(600_000, 2027)).toBeCloseTo(6_061 + 627.2, 6);
    expect(amounts(ctx("wa", 500_000, 0, { localPct: 0.5 }))).toEqual({ "wa-state": 5_500, "wa-local": 2_500 });
  });
  it("Philadelphia, North Carolina, Arizona and Texas", () => {
    expect(amounts(ctx("phl", 300_000)).phl).toBeCloseTo(13_734, 2);
    expect(amounts(ctx("nc", 350_000))).toEqual({ nc: 700 });
    expect(amounts(ctx("az", 350_000))).toEqual({ az: 2 });
    expect(transferTaxes(ctx("tx", 900_000, 700_000))).toEqual([]);
  });
});

const base: ClosingInputs = {
  role: "buyer", place: "phl", price: 300_000, loan: 240_000, closingYear: 2026, singleFamily: true, customTransferPct: 0, negotiableSharePct: 50,
  originationPct: 1, lenderFees: 1_000, titlePct: 0.5, recording: 200, attorney: 0, inspection: 400, taxMonths: 0, insuranceYear: 0, commissionPct: 5, otherFees: 0,
};

describe("closingCosts", () => {
  it("buyer: shared transfer tax, fees and cash to close, by hand", () => {
    const r = closingCosts(base);
    expect(r.taxes).toBeCloseTo(6_867, 2);
    expect(r.fees).toBe(2_400 + 1_000 + 1_500 + 200 + 400);
    expect(r.total).toBeCloseTo(6_867 + 5_500, 2);
    expect(r.downPayment).toBe(60_000);
    expect(r.cash).toBeCloseTo(60_000 + r.total, 2);
    expect(r.pctOfPrice).toBeCloseTo(r.total / 300_000, 10);
  });

  it("seller: pays their taxes and commission, loan payoff comes out of the proceeds", () => {
    const r = closingCosts({ ...base, role: "seller", place: "nyc", price: 1_200_000, loan: 700_000, titlePct: 0.1, recording: 300, attorney: 2_000 });
    expect(r.taxes).toBeCloseTo(4_800 + 17_100, 2); // no mansion or mortgage tax for a seller
    expect(r.fees).toBeCloseTo(60_000 + 1_200 + 300 + 2_000, 2);
    expect(r.cash).toBeCloseTo(1_200_000 - r.total - 700_000, 2);
  });

  it("a place that is not filled in uses the visitor's rate and says so", () => {
    const r = closingCosts({ ...base, place: "ks", customTransferPct: 0.4 });
    expect(r.filled).toBe(false);
    expect(r.taxes).toBeCloseTo(1_200, 6);
  });

  it("collects property tax months and insurance as prepaids outside the closing-cost total", () => {
    const r = closingCosts({ ...base, taxMonths: 3, insuranceYear: 1_500 });
    const monthly = (300_000 * propertyTaxPct("phl")!) / 100 / 12;
    expect(r.prepaids).toBeCloseTo(monthly * 3 + 1_500, 6);
    expect(r.total).toBeCloseTo(closingCosts(base).total, 6);
    expect(r.cash).toBeCloseTo(closingCosts(base).cash + r.prepaids, 6);
  });

  it("every location runs, and each has a property tax figure", () => {
    for (const place of [...STATES.map((s) => s.code), ...EXTRA_PLACES.map((p) => p.value)]) {
      const r = closingCosts({ ...base, place, price: 450_000, loan: 360_000, taxMonths: FEE_DEFAULTS.taxMonths });
      expect(Number.isFinite(r.total), place).toBe(true);
      expect(propertyTaxPct(place), place).not.toBeNull();
    }
    for (const place of FILLED_PLACES) expect([...STATES.map((s) => s.code), ...EXTRA_PLACES.map((p) => p.value)], place).toContain(place);
  });
});
