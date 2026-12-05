import { describe, expect, it } from "vitest";
import { buildPairReport } from "./pairReport";
import { pairInsights } from "./pairInsights";

const PAIRS: Array<[string, string]> = [
  ["nyc-ny", "charlotte-nc"], ["nyc-ny", "austin-tx"], ["la-ca", "dallas-tx"], ["seattle-wa", "miami-fl"], ["boston-ma", "austin-tx"],
];

describe("pairInsights", () => {
  it("writes several sentences from the pair's own numbers", () => {
    const lines = pairInsights(buildPairReport("nyc-ny", "austin-tx")!);
    expect(lines.length).toBeGreaterThanOrEqual(4);
    expect(lines.join(" ")).toContain("Austin");
    expect(lines.join(" ")).not.toMatch(/NaN|undefined|Infinity/);
  });
  it("differs from one pair to the next", () => {
    const texts = PAIRS.map(([a, b]) => pairInsights(buildPairReport(a, b)!).join("\n"));
    expect(new Set(texts).size).toBe(PAIRS.length);
  });
  it("explains pay and rent correctly in each direction", () => {
    const real = buildPairReport("nyc-ny", "austin-tx")!;
    const rentLine = (pay: number, rent: number) =>
      pairInsights({ ...real, headline: { ...real.headline, takeHomeChange: pay }, budget: { ...real.budget, rentYear: [20_000, 20_000 + rent] } }).find((s) => s.startsWith("Take-home pay is $"))!;
    expect(rentLine(5_000, 2_000)).toContain("keep about $3,000 a year more there, because the gain in pay is larger than the extra rent.");
    expect(rentLine(2_000, 5_000)).toContain("keep about $3,000 a year less there, because the extra rent more than erases the gain in pay.");
    expect(rentLine(-2_000, -5_000)).toContain("keep about $3,000 a year more there, because the lower rent more than makes up for the lower pay.");
    expect(rentLine(-5_000, -2_000)).toContain("keep about $3,000 a year less there, because the lower rent only partly makes up for the lower pay.");
    expect(rentLine(5_000, -2_000)).toMatch(/\$7,000 a year more there\.$/);
    expect(rentLine(-5_000, 2_000)).toMatch(/\$7,000 a year less there\.$/);
  });
});
