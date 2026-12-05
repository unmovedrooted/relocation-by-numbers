import { describe, expect, it } from "vitest";
import { nextStepLink, parsePlan, planTotals, type Plan, type PlanEntry } from "./relocationPlan";

const entry = (key: PlanEntry["key"], path: string, extra: Partial<PlanEntry> = {}): PlanEntry => ({ key, url: `${path}?a=1`, headline: "h", figures: [{ label: "L", value: "V" }], savedOn: "2026-12-05", ...extra });
const plan: Plan = {
  job: entry("job", "/job-offer-calculator", { cashIn: 12_000, monthlyChange: 899, fromCity: "chicago-il", toCity: "austin-tx", salary: 90_000 }),
  move: entry("move", "/moving-cost-calculator", { cashNeeded: 5_000 }),
  closing: entry("closing", "/closing-costs-calculator", { cashNeeded: 100_000 }),
};

describe("relocation plan", () => {
  it("adds the move and the home and takes off the one-time money", () => {
    const t = planTotals(plan);
    expect([t.cashNeeded, t.cashIn, t.netCash, t.monthlyChange]).toEqual([105_000, 12_000, 93_000, 899]);
    expect(t.home).toBe("closing");
    expect(t.parts.map((p) => p.amount)).toEqual([5_000, 100_000, -12_000]);
  });

  it("counts only one home when both a purchase and a fixer-upper are saved", () => {
    const t = planTotals({ ...plan, fixer: entry("fixer", "/fixer-upper-calculator", { cashNeeded: 800_000 }) });
    expect(t.twoHomes).toBe(true);
    expect(t.cashNeeded).toBe(105_000);
    expect(planTotals({ fixer: entry("fixer", "/fixer-upper-calculator", { cashNeeded: 800_000 }) }).home).toBe("fixer");
    expect(planTotals({}).monthlyChange).toBeNull();
  });

  it("starts the next calculator from the cities already chosen", () => {
    expect(nextStepLink("move", plan)).toBe("/moving-cost-calculator?fromCity=chicago-il&toCity=austin-tx&salary=90000");
    expect(nextStepLink("closing", plan)).toBe("/closing-costs-calculator?role=buyer&place=tx");
    expect(nextStepLink("fixer", { job: entry("job", "/job-offer-calculator", { toCity: "nyc-ny" }) })).toBe("/fixer-upper-calculator?loc=nyc");
    expect(nextStepLink("closing", { job: entry("job", "/job-offer-calculator", { toCity: "chicago-il" }) })).toBe("/closing-costs-calculator?role=buyer&place=il-chicago");
    expect(nextStepLink("job", plan)).toContain("moving=5000");
    expect(nextStepLink("closing", {})).toBe("/closing-costs-calculator");
  });

  it("reads only well-formed entries that reopen a page on this site", () => {
    expect(parsePlan(JSON.stringify(plan))).toMatchObject({ job: { cashIn: 12_000 }, move: { cashNeeded: 5_000 } });
    expect(parsePlan("not json")).toEqual({});
    expect(parsePlan(null)).toEqual({});
    for (const url of ["https://example.org/", "javascript:alert(1)", "//example.org", "/job-offer-calculator-evil", "/moving-cost-calculator"]) {
      expect(parsePlan(JSON.stringify({ job: { ...plan.job, url } })), url).toEqual({});
    }
    expect(parsePlan(JSON.stringify({ job: { ...plan.job, cashIn: "12", toCity: "<x>" } })).job).toMatchObject({ cashIn: undefined, toCity: undefined });
  });
});
