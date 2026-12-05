import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  encodeShareState, hashWithoutSavings, parseInternationalShare, parseRefinanceShare, parseUsShare, readShareState, sharedTab,
  type InternationalShare, type MortgageShare, type RefinanceShare, type UsShare,
} from "./mortgageShareState";

const refinance: RefinanceShare = {
  tab: "refinance", curBalance: "412345", curRate: "7.9", curMonthsLeft: "281", newRate: "5.85", newTerm: "15", closingCosts: "6100",
};

const us: UsShare = {
  tab: "us", propertyState: "tx", homePrice: "987654", downPct: "33", rate: "5.9", term: "20", closingCostPct: "3.75",
  propertyTaxRate: "2.05", insurance: "312", hoa: "85", maintenanceRate: "1.4", extraMonthly: "250", grossIncome: "231000",
  otherDebts: "0", monthlyRent: "3100", appreciation: "-1.5", rentGrowth: "4", investReturn: "5.5", taxDeductRate: "22",
  emergencyFundMonths: "9", movingBudget: "", sellingCostPct: "7.5", utilities: "410", renovationCost: "42000", contingencyPct: "18",
  stayState: "ca", stayFiling: "married", stayHousing: "2950", stayOtherSpending: "3300", stressLevel: "moderate",
  biweekly: "true", appreciationPMI: "false", renovationFinanced: "true", scenarioNames: ["Now", "Later – 2 años", "Smaller", "More down"],
};

const international: InternationalShare = {
  tab: "international", countryCode: "MX", residencyStatus: "resident", useCustomRate: "true", customRate: "8.25", term: "15",
  homePrice: "275000", downPct: "45", closingCostPct: "9", annualTaxAmt: "640", insurance: "55", extraMonthly: "100",
  grossIncome: "98000", otherDebts: "150", monthlyRent: "1100", appreciation: "2", rentGrowth: "1.5", investReturn: "6", maintenanceRate: "1.25",
};

const COUNTRY_CODES = ["PT", "MX"];

/** The way a recipient receives it: encoded into a link, then read back from the fragment. */
const travel = (state: MortgageShare) => readShareState(new URL(`https://example.com/mortgage-calculator#state=${encodeShareState(state)}`).hash);
const without = <T extends MortgageShare>(state: T) => {
  const rest: Record<string, unknown> = { ...state };
  delete rest.tab;
  return rest;
};

describe("mortgage share link", () => {
  it("restores every field each tab shares", () => {
    expect(parseRefinanceShare(travel(refinance))).toEqual(without(refinance));
    expect(parseUsShare(travel(us))).toEqual(without(us));
    expect(parseInternationalShare(travel(international), COUNTRY_CODES)).toEqual(without(international));
  });

  it("opens the tab the link was made on, and only a known one", () => {
    expect(sharedTab(travel(refinance))).toBe("refinance");
    expect(sharedTab(travel(international))).toBe("international");
    expect(sharedTab({ tab: "admin" })).toBeNull();
    expect(sharedTab(null)).toBeNull();
  });

  it("gives each tab only its own link", () => {
    expect(parseUsShare(travel(refinance))).toBeNull();
    expect(parseRefinanceShare(travel(us))).toBeNull();
    expect(parseInternationalShare(travel(us), COUNTRY_CODES)).toBeNull();
  });

  it("never restores savings, even from an older link that carries them", () => {
    const parsed = parseUsShare({ ...us, currentSavings: "999999" })!;
    expect(parsed).toEqual(without(us));
    expect(parsed).not.toHaveProperty("currentSavings");
  });

  it("strips savings from an older link and keeps everything else", () => {
    const old = `#state=${btoa(encodeURIComponent(JSON.stringify({ ...us, currentSavings: "999999", monthlySaving: "1500" })))}`;
    const clean = hashWithoutSavings(old)!;
    expect(readShareState(clean)).toEqual(us);
    expect(hashWithoutSavings(clean)).toBeNull();
    expect(hashWithoutSavings("#section")).toBeNull();
  });

  it("drops switches, choices and states it does not know", () => {
    expect(parseUsShare({ tab: "us", biweekly: true, appreciationPMI: "yes", renovationFinanced: 1, stressLevel: "extreme", stayState: "zz", stayFiling: "head" })).toEqual({});
  });

  it("ignores unknown keys", () => {
    const parsed = parseRefinanceShare({ tab: "refinance", curRate: "6", surprise: "1", __proto__x: "2", constructor: "3" });
    expect(parsed).toEqual({ curRate: "6" });
  });

  it("drops values of the wrong type or shape and keeps the rest", () => {
    expect(parseUsShare({
      tab: "us", homePrice: 987654, downPct: "abc", rate: "6.5%", hoa: null, insurance: ["1"], grossIncome: { a: 1 },
      otherDebts: "Infinity", monthlyRent: "1e999", appreciation: "0x10", rentGrowth: " 3", investReturn: "9".repeat(40),
      term: "27", propertyState: "zz", scenarioNames: ["only", "three", "names"], movingBudget: "4200",
    })).toEqual({ movingBudget: "4200" });
    expect(parseUsShare({ tab: "us", propertyState: "toString", term: 30, scenarioNames: ["a", "b", "c", 4] })).toEqual({});
    expect(parseUsShare({ tab: "us", scenarioNames: ["a", "b", "c", "d".repeat(101)] })).toEqual({});
    expect(parseRefinanceShare({ tab: "refinance", newTerm: 30, curBalance: true })).toEqual({});
    expect(parseInternationalShare({ tab: "international", countryCode: "XX", residencyStatus: "citizen", useCustomRate: true, term: "99" }, COUNTRY_CODES)).toEqual({});
  });

  it("accepts what a number input can hold, including an emptied field", () => {
    expect(parseUsShare({ tab: "us", homePrice: "", rate: ".5", downPct: "20.", grossIncome: "1.2e5", appreciation: "-2" }))
      .toEqual({ homePrice: "", rate: ".5", downPct: "20.", grossIncome: "1.2e5", appreciation: "-2" });
  });

  it("reads nothing from a missing or unreadable fragment", () => {
    const wrap = (text: string) => `#state=${btoa(encodeURIComponent(text))}`;
    for (const hash of ["", "#", "#section", "#state=", "#state=!!!not-base64", `#state=${btoa("%E0%A4%A")}`, wrap("{broken"), wrap("null"), wrap("42"), wrap('"us"'), wrap('["us"]')]) {
      expect(readShareState(hash), hash).toBeNull();
    }
  });
});

describe("the calculator uses the shared state", () => {
  const source = readFileSync(new URL("../components/MortgageCalculator.tsx", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const between = (from: string, to: string) => source.slice(source.indexOf(from), source.indexOf(to));
  const tabs: [string, string, MortgageShare][] = [
    ["function RefinanceTab()", "function USTab()", refinance],
    ["function USTab()", "function InternationalTab()", us],
    ["function InternationalTab()", "export default function MortgageCalculator()", international],
  ];

  it.each(tabs)("%s applies every field it shares", (from, to, sample) => {
    const body = between(from, to);
    for (const key of Object.keys(without(sample))) expect(body, key).toMatch(new RegExp(`\\bs\\.${key}\\b`));
  });

  it("leaves savings out of the US tab's shared state", () => {
    const start = source.indexOf("const shareState: UsShare = {");
    const literal = source.slice(start, source.indexOf("};", start));
    expect(literal).toContain("homePrice");
    expect(literal).not.toContain("currentSavings");
    expect(literal).not.toMatch(/\bmonthlySaving\b/);
  });
});
