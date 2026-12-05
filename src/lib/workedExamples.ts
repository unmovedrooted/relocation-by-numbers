import { FEE_DEFAULTS as F, closingCosts, type ClosingInputs } from "./closingCosts";
import { DEFAULT_INPUTS, analyze } from "./fixerUpper";
import { DEFAULT_OFFER, evaluateOffer } from "./jobOffer";
import { startingBuyerShare } from "./transferTaxRules";

/**
 * Worked examples shown on the calculator pages. Every figure is worked out here by the calculator's own functions, and each link
 * opens the calculator on the same inputs, so an example cannot drift from what the tool says.
 */

export type WorkedExample = Readonly<{ title: string; situation: string; figures: readonly (readonly [string, string])[]; note: string; href: string }>;

const money = (n: number) => `${n < 0 ? "-" : ""}${Math.abs(n).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, minimumFractionDigits: 0 })}`;
const signed = (n: number) => `${n >= 0 ? "+" : ""}${money(n)}`;

/** A buyer with the calculator's starting estimates for everything not named. */
export function startingPurchase(place: string, price: number, loan: number, propertyType: ClosingInputs["propertyType"] = "house"): ClosingInputs {
  const ny = place === "ny" || place === "nyc";
  return {
    role: "buyer", place, propertyType, price, loan, closingYear: 2026, singleFamily: true, homeowner: true, customTransferPct: 0,
    negotiableSharePct: startingBuyerShare(place), originationPct: F.originationPct, lenderFees: F.lenderFees,
    titlePct: propertyType === "coop" ? 0 : F.titleBuyerPct, recording: F.recording, attorney: ny ? F.attorneyNy : F.attorney, inspection: F.inspection,
    taxMonths: F.taxMonths, insuranceYear: F.insuranceYear, insuranceMonths: F.insuranceMonths, commissionPct: F.commissionPct, otherFees: 0,
  };
}

export function closingExample(): WorkedExample {
  const r = closingCosts(startingPurchase("nyc", 1_200_000, 960_000, "condo"));
  return {
    title: "Buying a $1.2 million condo in New York City with 20% down",
    situation: "A $960,000 loan, with the calculator's starting estimates for lender, title and legal fees.",
    figures: [["Down payment", money(r.downPayment)], ["Transfer and mortgage taxes the buyer pays", money(r.taxes)], ["Fees", money(r.fees)], ["Prepaid and escrow", money(r.prepaids)], ["Cash to close", money(r.cashToClose)]],
    note: "Interest from closing to the end of the month is not in it until a rate and date are entered.",
    href: "/closing-costs-calculator?role=buyer&place=nyc&type=condo&price=1200000&loan=960000&year=2026",
  };
}

export function jobExample(): WorkedExample {
  const r = evaluateOffer(DEFAULT_OFFER);
  return {
    title: "$90,000 in Chicago against $100,000 in Austin",
    situation: "A single filer with a 6% 401(k) contribution, typical Census rents, a $10,000 signing bonus, an $8,000 relocation package and a $7,000 move.",
    figures: [["More to spend each month", signed(r.spendableDifference / 12)], ["Total yearly difference", signed(r.yearlyDifference)], ["First year, with one-time money and the move", signed(r.firstYearDifference)], ["Offer salary that matches the current job in total", r.breakEvenSalary === null ? "none in range" : money(r.breakEvenSalary)]],
    note: "Taxes are estimated for the year, not paycheck withholding.",
    href: "/job-offer-calculator?c_city=chicago-il&c_salary=90000&o_city=austin-tx&o_salary=100000",
  };
}

export function fixerExample(): WorkedExample {
  const r = analyze(DEFAULT_INPUTS);
  return {
    title: "A $300,000 house needing $60,000 of work, sold for $450,000",
    situation: "Paid in cash, with 3% closing costs, a 15% contingency, 12 months of holding costs and a 5% broker fee.",
    figures: [["All-in cost", money(r.allInCost)], ["Profit before income tax", money(r.profit)], ["Break-even purchase price", r.breakEvenPrice === null ? "none" : money(r.breakEvenPrice)], ["Most to pay for a 15% target", r.maxOffer === null ? "no price works" : money(r.maxOffer)]],
    note: "These are sample figures, not typical renovation costs for any place.",
    href: "/fixer-upper-calculator?price=300000&reno=60000&arv=450000&months=12&strat=sell&fin=cash&broker=5",
  };
}
