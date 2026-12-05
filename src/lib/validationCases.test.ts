import { describe, expect, it } from "vitest";
import { VALIDATION_CASES } from "./validationCases";

describe("published validation cases", () => {
  it("have unique ids and cover all three decision calculators", () => {
    expect(new Set(VALIDATION_CASES.map((c) => c.id)).size).toBe(VALIDATION_CASES.length);
    expect(new Set(VALIDATION_CASES.map((c) => c.calculator))).toEqual(new Set(["job-offer", "fixer-upper", "closing-costs"]));
  });

  for (const c of VALIDATION_CASES) {
    it(`${c.id}: ${c.title}`, () => {
      const actual = c.actual();
      if (c.expected === null) expect(actual).toBeNull();
      else expect(actual).toBeCloseTo(c.expected, 1);
    });
  }
});
