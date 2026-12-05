import { describe, expect, it } from "vitest";
import { closingExample, fixerExample, jobExample } from "./workedExamples";

// The expected figures are worked by hand from the published rates and the calculator's stated starting estimates.
const figure = (rows: readonly (readonly [string, string])[], label: string) => rows.find(([l]) => l === label)![1];

describe("worked examples", () => {
  it("adds up the New York City condo", () => {
    const f = closingExample().figures;
    // Mansion tax 1% of $1,200,000 = $12,000; mortgage recording tax 2.175% of $960,000 = $20,880.
    expect(figure(f, "Transfer and mortgage taxes the buyer pays")).toBe("$32,880");
    // $7,200 origination + $1,500 lender + $6,000 title + $200 recording + $2,000 attorney + $450 inspection.
    expect(figure(f, "Fees")).toBe("$17,350");
  });
  it("adds up the fixer-upper", () => {
    const f = fixerExample().figures;
    // 300,000 + 9,000 closing + 69,000 renovation + 12 x 700 holding.
    expect(figure(f, "All-in cost")).toBe("$386,400");
    expect(figure(f, "Profit before income tax")).toBe("$41,100");
  });
  it("gives every example a link into its calculator and no blank figures", () => {
    for (const [e, path] of [[closingExample(), "/closing-costs-calculator?"], [jobExample(), "/job-offer-calculator?"], [fixerExample(), "/fixer-upper-calculator?"]] as const) {
      expect(e.href.startsWith(path)).toBe(true);
      for (const [label, value] of e.figures) {
        expect(label.length).toBeGreaterThan(0);
        expect(value).toMatch(/\d|none|no price/);
      }
    }
  });
});
