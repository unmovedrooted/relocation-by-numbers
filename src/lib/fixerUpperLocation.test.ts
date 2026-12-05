import { describe, expect, it } from "vitest";
import { locationName, typicalPropertyTaxMonthly, typicalPropertyTaxPct } from "./fixerUpperLocation";
import { STATES } from "./states";

describe("fixer-upper location help", () => {
  it("has a typical property tax for all 50 states, DC and New York City", () => {
    for (const { code, name } of STATES) {
      const rate = typicalPropertyTaxPct(code);
      expect(rate, name).not.toBeNull();
      expect(rate!, name).toBeGreaterThan(0);
      expect(rate!, name).toBeLessThan(5);
    }
    expect(typicalPropertyTaxPct("nyc")).not.toBeNull();
  });

  it("turns the rate into a monthly figure on the purchase price", () => {
    const rate = typicalPropertyTaxPct("tx")!;
    expect(typicalPropertyTaxMonthly("tx", 300_000)).toBe(Math.round((300_000 * rate) / 100 / 12));
  });

  it("fills nothing in without a location or a price", () => {
    expect(typicalPropertyTaxPct("")).toBeNull();
    expect(typicalPropertyTaxPct("zz")).toBeNull();
    expect(typicalPropertyTaxMonthly("tx", 0)).toBeNull();
    expect(typicalPropertyTaxMonthly("", 300_000)).toBeNull();
  });

  it("names the location", () => {
    expect(locationName("oh")).toBe("Ohio");
    expect(locationName("nyc")).toBe("New York City");
    expect(locationName("")).toBeNull();
  });
});
