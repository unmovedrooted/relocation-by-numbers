import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { setShared } from "./shareParams";

describe("share link parameters", () => {
  const written = (value: string, starting: string | undefined) => {
    const qs = new URLSearchParams();
    setShared(qs, "k", value, starting);
    return qs.get("k");
  };
  it("keeps a cleared field cleared when it starts out filled in", () => {
    expect(written("", "7000")).toBe("");
    expect(written("0", "7000")).toBe("0");
    expect(written("12", undefined)).toBe("12");
  });
  it("leaves out a blank field that starts out blank", () => {
    expect(written("", "")).toBeNull();
    expect(written("", undefined)).toBeNull();
  });
  it.each(["JobOfferCalculator", "FixerUpperCalculator", "ClosingCostsCalculator", "MovingCostCalculator"])("%s writes its fields through it", (name) => {
    const source = readFileSync(new URL(`../components/${name}.tsx`, import.meta.url), "utf8");
    expect(source).toContain("setShared(qs,");
    expect(source).not.toMatch(/if ((val|value|v|job[k]) !== "") qs.set/);
  });
});
