import { describe, expect, it } from "vitest";
import { EXTRA_PLACES, FILLED_PLACES, transferTaxes } from "./closingCosts";
import { LOCAL_RATES, NO_TAX_NOTES, STARTING_BUYER_SHARE, hawaiiConveyanceTax, newJerseyGraduatedRate, newJerseyTransferFee } from "./transferTaxRules";
import { STATES } from "./states";

const lines = (place: string, price: number, loan = 0, extra: { localPct?: number; homeowner?: boolean } = {}) =>
  transferTaxes({ place, price, loan, closingYear: 2026, singleFamily: true, ...extra });
const amounts = (...args: Parameters<typeof lines>) => Object.fromEntries(lines(...args).map((t) => [t.key, Math.round(t.amount * 100) / 100]));
const paidBy = (payer: "buyer" | "seller", ...args: Parameters<typeof lines>) => Math.round(lines(...args).filter((t) => !t.negotiable && t.payer === payer).reduce((s, t) => s + t.amount, 0) * 100) / 100;

describe("state transfer taxes, hand-calculated on a $400,000 sale with a $320,000 loan unless stated", () => {
  it("flat rates the seller owes", () => {
    expect(amounts("wi", 400_000).wi).toBe(1_200);
    expect(amounts("sc", 400_000).sc).toBe(1_480);
    expect(amounts("sd", 400_000).sd).toBe(400);
    expect(amounts("ky", 400_000).ky).toBe(400);
    expect(amounts("ia", 400_000).ia).toBe(639.2);
    expect(amounts("ne", 400_000).ne).toBe(1_328);
    expect(amounts("mi", 400_000)).toEqual({ "mi-state": 3_000, "mi-county": 440 });
    expect(amounts("wv", 400_000)).toEqual({ "wv-state": 880, "wv-county": 440, "wv-fee": 20 });
  });

  it("charges for each $500 or part of it", () => {
    expect(amounts("sc", 400_001).sc).toBe(1_481.85);
    expect(amounts("ia", 2_600).ia).toBe(4); // the Iowa Department of Revenue's own example
    expect(amounts("ne", 256_732).ne).toBe(853.24); // the Nebraska Department of Revenue's own example
  });

  it("taxes on both the deed and the loan", () => {
    expect(amounts("al", 400_000, 320_000)).toEqual({ "al-deed": 400, "al-mortgage": 480 });
    expect(amounts("tn", 400_000, 320_000)).toEqual({ "tn-transfer": 1_480, "tn-mortgage": 365.7 });
    expect(amounts("mn", 400_000, 320_000)).toEqual({ "mn-deed": 1_320, "mn-mortgage": 736 });
    expect(amounts("mn-metro", 400_000, 320_000)).toMatchObject({ "mn-erf-deed": 40, "mn-erf-mortgage": 32 });
    expect(amounts("va", 400_000, 320_000)).toEqual({ "va-grantee": 1_000, "va-grantee-local": 333.33, "va-trust": 800, "va-trust-local": 266.67, "va-grantor": 400 });
    expect(amounts("va-nova", 400_000)["va-nova"]).toBe(400);
    expect(amounts("va-hr", 400_000)["va-hr"]).toBe(240);
  });

  it("splits fixed by law: Maine halves, New Hampshire charges each side", () => {
    expect(paidBy("buyer", "me", 400_000)).toBe(880);
    expect(paidBy("seller", "me", 400_000)).toBe(880);
    expect(paidBy("seller", "me", 1_500_000)).toBe(5_200); // Maine Revenue Services' own $1.5 million example
    expect(paidBy("buyer", "nh", 400_000)).toBe(3_000);
    expect(paidBy("seller", "nh", 400_000)).toBe(3_000);
    expect(paidBy("seller", "nh", 3_000)).toBe(20);
  });

  it("Chicago, Pittsburgh and Massachusetts", () => {
    expect(amounts("il-chicago", 400_000)).toEqual({ "il-state": 400, "il-cook": 200, "chi-city": 3_000, "chi-cta": 1_200 });
    expect(amounts("pa-pit", 400_000)["pa-pit"]).toBe(16_000);
    expect(amounts("pa", 400_000)).toEqual({ "pa-state": 4_000, "pa-local": 4_000 });
    expect(amounts("ma", 400_000).ma).toBe(1_824);
    expect(amounts("ma-barn", 400_000).ma).toBe(2_592);
  });

  it("graduated states: Connecticut, Rhode Island, Vermont", () => {
    expect(amounts("ct", 1_000_000)).toEqual({ "ct-state": 8_500, "ct-town": 2_500 });
    expect(amounts("ri", 400_000)).toEqual({ ri: 3_000 });
    expect(amounts("ri", 824_500)["ri-two"]).toBe(3.75); // the Division of Taxation's threshold for 2026
    expect(amounts("vt", 400_000)).toEqual({ vt: 3_500, "vt-water": 440 });
    expect(amounts("vt", 400_000, 0, { homeowner: false })).toEqual({ vt: 13_600, "vt-water": 880 });
  });

  it("New Jersey uses a different schedule above $350,000 and adds a percent fee above $1 million", () => {
    expect(newJerseyTransferFee(350_000)).toBe(600 + 335 + 1_170);
    expect(newJerseyTransferFee(400_000)).toBe(870 + 425 + 1_920);
    expect([1_000_000, 1_000_500, 2_750_000, 4_000_000].map(newJerseyGraduatedRate)).toEqual([0, 0.01, 0.025, 0.035]);
    expect(amounts("nj", 2_750_000)["nj-percent"]).toBe(68_750); // the Division of Taxation's own example
  });

  it("Hawaii applies one rate to the whole price", () => {
    expect(hawaiiConveyanceTax(599_999, true)).toBeCloseTo(599.999, 6);
    expect(hawaiiConveyanceTax(600_000, true)).toBe(1_200);
    expect(hawaiiConveyanceTax(600_000, false)).toBe(1_500);
  });

  it("local fields start from their listed figure and can be replaced", () => {
    expect(amounts("de", 400_000)).toEqual({ "de-state": 10_000, "de-local": 6_000 });
    expect(amounts("de", 400_000, 0, { localPct: 0 })).toEqual({ "de-state": 12_000 });
    expect(amounts("oh", 400_000)).toEqual({ "oh-fee": 400, "oh-county": 1_200 });
    expect(amounts("md", 400_000)).toEqual({ "md-state": 2_000 });
    expect(amounts("ca", 400_000, 0, { localPct: 0.5 })).toEqual({ "ca-county": 440, "ca-city": 2_000 });
  });

  it("places with no transfer tax add nothing", () => {
    for (const place of Object.keys(NO_TAX_NOTES)) expect(lines(place, 400_000, 320_000), place).toEqual([]);
  });

  it("every filled place either charges something or says why not, and the tables name real places", () => {
    const all: string[] = [...STATES.map((s) => s.code), ...EXTRA_PLACES.map((p) => p.value)];
    for (const place of FILLED_PLACES) expect(lines(place, 400_000, 320_000).length > 0 || place in NO_TAX_NOTES, place).toBe(true);
    for (const place of [...FILLED_PLACES, ...Object.keys(LOCAL_RATES), ...Object.keys(STARTING_BUYER_SHARE)]) expect(all, place).toContain(place);
    expect(STATES.filter((s) => !FILLED_PLACES.includes(s.code)).map((s) => s.code).sort()).toEqual(["ak", "id", "in", "ks", "ms", "nm", "ut", "wy"]);
  });
});
