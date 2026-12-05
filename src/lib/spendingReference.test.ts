import { describe, expect, it } from "vitest";
import { AHS_AREAS, AHS_PROJECTS, areaFor, spendingIn } from "./spendingReference";

describe("American Housing Survey spending reference", () => {
  it("matches figures read from the national and state tables", () => {
    const national = Object.fromEntries(spendingIn("National").map((r) => [r.key, [r.median, r.mean]]));
    expect(national.kitchen).toEqual([8_000, 16_960]);
    expect(national.roofing).toEqual([10_000, 11_610]);
    expect(national.hvac).toEqual([5_500, 6_836]);
    expect(spendingIn("California").find((r) => r.key === "kitchen")).toMatchObject({ median: 17_000, mean: 28_650 });
  });

  it("holds plausible figures for every area and project", () => {
    expect(AHS_AREAS[0]).toBe("National");
    expect(AHS_AREAS.length).toBe(30);
    for (const area of AHS_AREAS) {
      const rows = spendingIn(area);
      expect(rows.length, area).toBeGreaterThanOrEqual(8);
      for (const r of rows) for (const v of [r.median, r.mean]) if (v !== null) expect(v >= 400 && v <= 60_000, `${area} ${r.key} ${v}`).toBe(true);
    }
    expect(spendingIn("National")).toHaveLength(AHS_PROJECTS.length);
  });

  it("uses a state's own table when there is one and the nation otherwise", () => {
    expect(areaFor("ca")).toBe("California");
    expect(areaFor("nyc")).toBe("New York City");
    expect(areaFor("ny")).toBe("New York");
    expect(areaFor("wy")).toBe("National");
    expect(areaFor("")).toBe("National");
  });
});
