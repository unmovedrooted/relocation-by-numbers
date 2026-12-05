import { describe, expect, it } from "vitest";
import { FEE_DEFAULTS as F, closingCosts, type ClosingInputs } from "./closingCosts";
import { asLoanEstimate, cashRange, downPaymentRows, readiness } from "./closingReadiness";

const base: ClosingInputs = {
  role: "buyer", place: "tx", price: 400_000, loan: 320_000, closingYear: 2026, singleFamily: true,
  customTransferPct: 0, negotiableSharePct: 50, originationPct: F.originationPct, lenderFees: F.lenderFees,
  titlePct: F.titleBuyerPct, recording: F.recording, attorney: 0, inspection: F.inspection,
  taxMonths: 3, insuranceYear: 1_800, commissionPct: 5, otherFees: 0,
};
const ready = { cashToClose: 90_000, savings: 120_000, moving: 5_000, setup: 7_000, monthlyEssentials: 4_000 };

describe("money left after closing", () => {
  it("subtracts closing, moving and setup from savings and counts months", () => {
    expect(readiness(ready)).toEqual({ remaining: 18_000, usedPct: 85, months: 4.5, band: "workable", missing: [] });
  });
  it("puts the band edges at three and six months", () => {
    const at = (savings: number) => readiness({ ...ready, savings })!.band;
    expect(at(101_999)).toBe("short");
    expect(at(102_000)).toBe("thin");
    expect(at(113_999)).toBe("thin");
    expect(at(114_000)).toBe("workable");
    expect(at(126_000)).toBe("strong");
  });
  it("says nothing without savings, and names what was not entered", () => {
    expect(readiness({ ...ready, savings: null })).toBeNull();
    expect(readiness({ ...ready, moving: null, setup: null, monthlyEssentials: null })).toEqual({ remaining: 30_000, usedPct: 75, months: null, band: null, missing: ["moving", "setup"] });
  });
  it("still reports a shortfall without monthly expenses, and never counts credits as new cash", () => {
    expect(readiness({ ...ready, savings: 50_000, monthlyEssentials: null })!.band).toBe("short");
    expect(readiness({ ...ready, cashToClose: -3_000, moving: 0, setup: 0 })!.remaining).toBe(120_000);
  });
});

describe("fees paid before closing", () => {
  it("narrow the range, stay on the Loan Estimate cash to close, and give no share of savings when short", () => {
    const plain = closingCosts(base);
    const paid = closingCosts({ ...base, paidBeforeClosing: 500 });
    expect(cashRange(paid).high - cashRange(paid).low).toBeCloseTo(cashRange(plain).high - cashRange(plain).low - 250, 6);
    expect(asLoanEstimate(paid).cashToClose).toBeCloseTo(asLoanEstimate(plain).cashToClose!, 6);
    expect(readiness({ ...ready, savings: 50_000 })!.usedPct).toBeNull();
  });
});

describe("range and down payments", () => {
  it("moves only fees and prepaids", () => {
    const r = closingCosts(base);
    const range = cashRange(r);
    expect(range.high - r.cashToClose).toBeCloseTo((r.fees + r.prepaids) * 0.25, 6);
    expect(r.cashToClose - range.low).toBeCloseTo(range.high - r.cashToClose, 6);
  });
  it("lists the choices in order with the visitor's own marked once", () => {
    const rows = downPaymentRows(base);
    expect(rows.map((r) => r.downPct)).toEqual([3, 5, 10, 20]);
    expect(rows.filter((r) => r.current)).toHaveLength(1);
    expect(rows.find((r) => r.current)!.cashToClose).toBeCloseTo(closingCosts(base).cashToClose, 6);
  });
  it("adds an unusual down payment as its own row, and shows nothing for a cash purchase", () => {
    expect(downPaymentRows({ ...base, loan: 340_000 }).map((r) => r.downPct)).toEqual([3, 5, 10, 15, 20]);
    expect(downPaymentRows({ ...base, loanProgram: "va" })[0].downPct).toBe(0);
    expect(downPaymentRows({ ...base, loan: 0 })).toEqual([]);
  });
});

describe("matching a Loan Estimate", () => {
  it("adds up the way the form does", () => {
    const r = closingCosts({ ...base, loanProgram: "fha", lenderCredit: 1_000, sellerCredit: 2_000, earnestMoney: 5_000 });
    const le = asLoanEstimate(r);
    // Cash to close on the form: J, less costs financed, plus down payment, less deposit and seller credits.
    expect(le.totalClosing! - r.financedFee + r.downPayment - r.earnestMoney - r.sellerCredit).toBeCloseTo(le.cashToClose!, 6);
    expect(le.taxes).toBeCloseTo(r.taxes + F.recording, 6);
    expect(le.fiveYears).toBeNull();
  });
});

describe("home type, title quotes, escrow and new construction", () => {
  const sum = (r: ReturnType<typeof closingCosts>, text: string) => r.lines.filter((l) => l.label.includes(text)).reduce((s, l) => s + l.amount, 0);
  it("collects escrow only for a loan on something other than a co-op", () => {
    expect(sum(closingCosts({ ...base, insuranceMonths: 2 }), "held in escrow")).toBeCloseTo(300, 6);
    for (const i of [{ ...base, loan: 0, insuranceMonths: 2 }, { ...base, propertyType: "coop" as const, insuranceMonths: 2 }]) {
      const r = closingCosts(i);
      expect(sum(r, "held in escrow") + sum(r, "Property tax")).toBe(0);
      expect(sum(r, "First year")).toBe(1_800);
    }
  });
  it("replaces the title estimate with quotes", () => {
    const r = closingCosts({ ...base, titleLender: 1_200, titleOwner: 900 });
    expect(sum(r, "Title insurance and settlement")).toBe(0);
    expect(sum(r, "lender's policy")).toBe(1_200);
    expect(sum(r, "Owner's title")).toBe(900);
  });
  it("moves the seller's transfer taxes to the buyer when the contract says so", () => {
    const ny: ClosingInputs = { ...base, place: "nyc", price: 1_500_000, loan: 1_000_000, propertyType: "condo", sellerTaxesToBuyer: true, builderFees: 3_000 };
    const plain = closingCosts({ ...ny, sellerTaxesToBuyer: false, builderFees: 0 });
    const sellerPlain = closingCosts({ ...ny, role: "seller", sellerTaxesToBuyer: false });
    const shifted = closingCosts(ny);
    expect(shifted.taxes).toBeCloseTo(plain.taxes + sellerPlain.taxes, 6);
    expect(closingCosts({ ...ny, role: "seller" }).taxes).toBe(0);
    expect(shifted.total - plain.total).toBeCloseTo(sellerPlain.taxes + 3_000, 6);
  });
  it("gives a townhouse the same New York mortgage tax as a house", () => {
    const tax = (propertyType: "house" | "townhouse" | "condo") => closingCosts({ ...base, place: "nyc", propertyType }).taxes;
    expect(tax("townhouse")).toBe(tax("house"));
    expect(tax("condo")).toBeGreaterThan(tax("house"));
  });
});
