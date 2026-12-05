import { closingCosts, transferTaxes, FEE_DEFAULTS, type ClosingInputs, type TaxContext } from "./closingCosts";
import { DEFAULT_INPUTS as FIXER, analyze } from "./fixerUpper";
import { DEFAULT_OFFER, evaluateOffer, netOneTimes, repaymentAt, side, type Job } from "./jobOffer";
import { estimateBySize } from "./renovationEstimate";
import { RENTAL_DEFAULTS, compareWithReady, rentalAnalysis, stressTests } from "./fixerRisk";

/**
 * Worked test cases shown on the /accuracy page and run by the test suite. Each expected figure is worked out by hand (or taken from
 * an agency's own example) and written here as a number; `actual` runs the same code the calculator runs.
 */
export const VALIDATED_ON = "2026-12-05";

export type ValidationCase = Readonly<{
  id: string;
  calculator: "job-offer" | "fixer-upper" | "closing-costs";
  title: string;
  inputs: string;
  /** null means the calculator should say there is no answer. */
  expected: number | null;
  working: string;
  source?: { label: string; url: string };
  actual: () => number | null;
}>;

const texasJob: Job = { state: "tx", cityId: "austin-tx", salary: 100_000, bonus: 0, contribPct: 0, matchRatePct: 0, matchCapPct: 0, premiumMonthly: 0, housingMonthly: 0 };

const tax = (place: string, price: number, loan: number, key: string, extra: Partial<TaxContext> = {}) => () =>
  transferTaxes({ place, price, loan, closingYear: 2026, singleFamily: true, ...extra }).filter((t) => t.key === key).reduce((s, t) => s + t.amount, 0);

const cashPurchase: ClosingInputs = {
  role: "buyer", place: "tx", price: 400_000, loan: 0, closingYear: 2026, singleFamily: true, customTransferPct: 0, negotiableSharePct: 0,
  originationPct: FEE_DEFAULTS.originationPct, lenderFees: FEE_DEFAULTS.lenderFees, titlePct: 0.5, recording: 200, attorney: 0, inspection: 450,
  taxMonths: 0, insuranceYear: 0, commissionPct: 5, otherFees: 0,
};

const RP_2025_32 = { label: "IRS Rev. Proc. 2025-32 and Publication 15 (2026)", url: "https://www.irs.gov/pub/irs-drop/rp-25-32.pdf" };
const NYC_MRT = { label: "NYC Department of Finance: Mortgage Recording Tax profile, 2024", url: "https://www.nyc.gov/assets/finance/downloads/pdf/reports/reports_mrt/2024-mrt-report.pdf" };
const NY_LAW_253 = { label: "New York Tax Law 253(1-a)", url: "https://www.nysenate.gov/legislation/laws/TAX/253" };
const NY_RETT = { label: "New York Department of Taxation and Finance: real estate transfer tax", url: "https://www.tax.ny.gov/bus/transfer/rptidx.htm" };

export const VALIDATION_CASES: readonly ValidationCase[] = [
  {
    id: "job-texas-tax", calculator: "job-offer", title: "Yearly taxes in a state with no income tax",
    inputs: "$100,000 salary in Texas, single, no bonus, 401(k) or premiums",
    expected: 20_820,
    working: "Taxable income $83,900 after the $16,100 standard deduction. Federal tax $1,240 + $4,560 + $7,370 = $13,170. Social Security and Medicare at 7.65% = $7,650. No state tax.",
    source: RP_2025_32, actual: () => side(texasJob, "single", 0).taxes,
  },
  {
    id: "job-401k-limit", calculator: "job-offer", title: "401(k) contributions stop at the yearly limit",
    inputs: "$400,000 salary contributing 10%", expected: 24_500, working: "10% would be $40,000; the 2026 employee limit is $24,500.",
    source: { label: "IRS Notice 2025-67", url: "https://www.irs.gov/pub/irs-drop/n-25-67.pdf" },
    actual: () => side({ ...texasJob, salary: 400_000, contribPct: 10 }, "single", 0).contribution,
  },
  {
    id: "job-grossed-up", calculator: "job-offer", title: "A grossed-up relocation package is kept in full",
    inputs: "$8,000 relocation package, employer pays the tax", expected: 8_000, working: "The employer covers the tax, so the full amount is kept.",
    actual: () => netOneTimes({ ...DEFAULT_OFFER, relocationPackage: 8_000, relocationTax: "grossedUp" }).relocation,
  },
  {
    id: "job-early-departure", calculator: "job-offer", title: "Repayment when leaving halfway through a clawback",
    inputs: "$10,000 signing bonus and $8,000 relocation, both covered for 24 months, prorated, leaving after 12", expected: 9_000,
    working: "($10,000 + $8,000) x 12 remaining months / 24 = $9,000.",
    actual: () => repaymentAt({ ...DEFAULT_OFFER, signingBonus: 10_000, relocationPackage: 8_000, clawbackMonths: 24, clawbackType: "prorated", clawbackIncludesRelocation: true }, 12).repay,
  },
  {
    id: "job-savings", calculator: "job-offer", title: "Retirement money is counted apart from spending money",
    inputs: "$90,000 with 6% saved and half matched, against $100,000 with 6% saved and 4% matched in full", expected: 1_900,
    working: "Offer $6,000 + $4,000 = $10,000. Now $5,400 + $2,700 = $8,100.",
    actual: () => evaluateOffer(DEFAULT_OFFER).savingsDifference,
  },
  {
    id: "job-roth", calculator: "job-offer", title: "Roth contributions come out after tax",
    inputs: "$100,000 in Texas, single, 10% Roth contribution", expected: 69_180,
    working: "Same $20,820 tax as with no contribution: $100,000 - $20,820 - $10,000.",
    source: RP_2025_32, actual: () => side({ ...texasJob, contribPct: 10, k401Type: "roth" }, "single", 0).takeHome,
  },
  {
    id: "job-cliff", calculator: "job-offer", title: "A match on a three-year cliff is not yet yours after one",
    inputs: "Offer match of $4,000 a year vesting all at once after 3 years", expected: 4_000,
    working: "One year of the $4,000 match.",
    actual: () => evaluateOffer({ ...DEFAULT_OFFER, offer: { ...DEFAULT_OFFER.offer, vesting: { type: "cliff", years: 3 } } }).horizons[0].unvested,
  },
  {
    id: "fix-cash-profit", calculator: "fixer-upper", title: "Profit on a cash purchase",
    inputs: "$300,000 price, 3% closing, $60,000 renovation plus 15%, 12 months at $700 a month, sells for $450,000 with 5% broker fee", expected: 41_100,
    working: "All-in $300,000 + $9,000 + $69,000 + $8,400 = $386,400. Net sale $450,000 - $22,500 = $427,500.",
    actual: () => analyze(FIXER).profit,
  },
  {
    id: "fix-break-even", calculator: "fixer-upper", title: "Break-even purchase price", inputs: "Same project", expected: 339_902.91,
    working: "($427,500 - $69,000 - $8,400) / 1.03.", actual: () => analyze(FIXER).breakEvenPrice,
  },
  {
    id: "fix-max-offer", calculator: "fixer-upper", title: "Maximum offer for a 15% return", inputs: "Same project", expected: 285_766.15,
    working: "($427,500 / 1.15 - $77,400) / 1.03.", actual: () => analyze(FIXER).maxOffer,
  },
  {
    id: "fix-financed-cash", calculator: "fixer-upper", title: "Cash needed with a loan",
    inputs: "Same project; loan of 80% of price and renovation, 2 points, 10% interest only", expected: 126_624,
    working: "Loan $295,200. Points $5,904 and interest $29,520 raise all-in cost to $421,824. Less the loan: $126,624.",
    actual: () => analyze({ ...FIXER, financing: "loan" }).cashNeeded,
  },
  {
    id: "fix-equity", calculator: "fixer-upper", title: "Equity is not the same as value gained",
    inputs: "Same project lived in, with a loan of 80% of price and renovation, 2 points, 10% interest only", expected: 154_800,
    working: "$450,000 value - $295,200 loan owed. Less the $126,624 of your own cash, the value gained is $28,176.",
    actual: () => analyze({ ...FIXER, financing: "loan", strategy: "keep" }).equity,
  },
  {
    id: "fix-loss", calculator: "fixer-upper", title: "A loss is shown as a loss", inputs: "Same project selling for $350,000", expected: -53_900,
    working: "Net sale $332,500 - all-in $386,400.", actual: () => analyze({ ...FIXER, arv: 350_000 }).profit,
  },
  {
    id: "fix-overrun", calculator: "fixer-upper", title: "Renovation costs double", inputs: "Same project with a 100% overrun on the planned $69,000", expected: -27_900,
    working: "$41,100 profit - $69,000 extra cost.", actual: () => analyze(FIXER, 100).profit,
  },
  {
    id: "fix-impossible", calculator: "fixer-upper", title: "No purchase price can work", inputs: "Same project selling for $50,000", expected: null,
    working: "Net sale $47,500 is less than the $77,400 of costs that do not depend on the price.", actual: () => analyze({ ...FIXER, arv: 50_000 }).maxOffer,
  },
  {
    id: "fix-no-time", calculator: "fixer-upper", title: "No yearly return without a holding period", inputs: "Same project held 0 months", expected: null,
    working: "A yearly rate over no time has no meaning.", actual: () => analyze({ ...FIXER, months: 0 }).annualizedRoi,
  },
  {
    id: "fix-by-size", calculator: "fixer-upper", title: "Renovation budget from square footage",
    inputs: "1,316 square feet at a contractor's $215 a square foot, plus a 20% contingency", expected: 339_528,
    working: "1,316 x $215 = $282,940; plus 20% ($56,588) = $339,528.",
    actual: () => analyze({ ...FIXER, renovationBudget: estimateBySize(1_316, 215)!.budget, contingencyPct: 20 }).renovation,
  },
  {
    id: "fix-combined", calculator: "fixer-upper", title: "Overrun, delay and a lower value together",
    inputs: "Same cash project: renovation 15% over, 3 months late, worth 10% less", expected: -14_100,
    working: "$41,100 profit - $10,350 overrun - $2,100 holding - $42,750 lower net sale.",
    actual: () => stressTests(FIXER).find((r) => r.key === "combined")!.profit,
  },
  {
    id: "fix-ready", calculator: "fixer-upper", title: "Price that matches a move-in-ready home", inputs: "Same project against a $400,000 finished home with 3% closing", expected: 333_009.71,
    working: "($412,000 - $69,000) / 1.03.", actual: () => compareWithReady(FIXER, 400_000, 3)!.matchingPrice,
  },
  {
    id: "fix-rent-cash", calculator: "fixer-upper", title: "Cash left in a rental after the new loan", inputs: "Same cash project, new loan of 75% of $450,000 with 3% costs", expected: 59_025,
    working: "$386,400 spent - ($337,500 loan - $10,125 costs).",
    actual: () => rentalAnalysis({ ...FIXER, strategy: "rent" }, { ...RENTAL_DEFAULTS, rentMonthly: 3_500 })!.cashLeftIn,
  },
  {
    id: "close-fha", calculator: "closing-costs", title: "FHA upfront insurance added to the loan", inputs: "$380,000 base loan", expected: 386_650,
    working: "$380,000 + 1.75% ($6,650).", source: { label: "HUD Mortgagee Letter 2023-05", url: "https://www.hud.gov/sites/dfiles/OCHCO/documents/2023-05hsgml.pdf" },
    actual: () => closingCosts({ ...cashPurchase, loan: 380_000, loanProgram: "fha" }).loanTotal,
  },
  {
    id: "close-va", calculator: "closing-costs", title: "VA funding fee, first use with under 5% down", inputs: "$400,000 home, $390,000 loan", expected: 8_385,
    working: "2.15% of $390,000.", source: { label: "VA funding fee chart", url: "https://www.va.gov/housing-assistance/home-loans/funding-fee-and-closing-costs/" },
    actual: () => closingCosts({ ...cashPurchase, loan: 390_000, loanProgram: "va" }).financedFee,
  },
  {
    id: "close-interest", calculator: "closing-costs", title: "Interest from closing to the end of the month", inputs: "$380,000 loan at 7.3%, closing March 22", expected: 760,
    working: "$380,000 x 7.3% / 365 = $76 a day, for 10 days.",
    actual: () => closingCosts({ ...cashPurchase, loan: 380_000, ratePct: 7.3, closingDate: "2027-03-22" }).prepaidInterest,
  },
  {
    id: "close-credits", calculator: "closing-costs", title: "Credits and earnest money reduce what you bring", inputs: "$400,000 cash purchase; $10,000 earnest money paid and a $5,000 seller credit", expected: 387_650,
    working: "$400,000 + $2,650 costs - $5,000 credit - $10,000 paid.",
    actual: () => closingCosts({ ...cashPurchase, earnestMoney: 10_000, sellerCredit: 5_000 }).cashToClose,
  },
  {
    id: "close-under-mansion", calculator: "closing-costs", title: "Just under the New York mansion tax", inputs: "$999,999 home", expected: 0,
    working: "The tax starts at $1 million.", source: NY_RETT, actual: tax("ny", 999_999, 0, "mansion"),
  },
  {
    id: "close-mansion", calculator: "closing-costs", title: "At the mansion tax threshold", inputs: "$1,000,000 home", expected: 10_000,
    working: "1% of $1,000,000.", source: NY_RETT, actual: tax("ny", 1_000_000, 0, "mansion"),
  },
  {
    id: "close-mrt-low", calculator: "closing-costs", title: "NYC mortgage recording tax just under $500,000", inputs: "Condo with a $499,999 loan", expected: 10_249.98,
    working: "$499,999 x 2.05%.", source: NYC_MRT, actual: tax("nyc", 700_000, 499_999, "mrt", { propertyType: "condo" }),
  },
  {
    id: "close-mrt-high", calculator: "closing-costs", title: "NYC mortgage recording tax at $500,000", inputs: "Condo with a $500,000 loan", expected: 10_875,
    working: "$500,000 x 2.175%.", source: NYC_MRT, actual: tax("nyc", 700_000, 500_000, "mrt", { propertyType: "condo" }),
  },
  {
    id: "close-mrt-house", calculator: "closing-costs", title: "The lender's part of the mortgage tax on a New York City house", inputs: "One-family house with a $600,000 loan", expected: 11_520,
    working: "$600,000 x (2.175% less the 0.25% the lender must pay) = $11,550, less 0.3% of the first $10,000 ($30).", source: NY_LAW_253,
    actual: tax("nyc", 750_000, 600_000, "mrt", { propertyType: "house" }),
  },
  {
    id: "close-coop", calculator: "closing-costs", title: "No mortgage recording tax on a co-op", inputs: "NYC co-op with an $800,000 loan", expected: 0,
    working: "Mortgages on individual cooperative apartments are not liable for the tax.", source: NYC_MRT, actual: tax("nyc", 1_000_000, 800_000, "mrt", { propertyType: "coop" }),
  },
  {
    id: "close-cash", calculator: "closing-costs", title: "A cash purchase has no loan fees",
    inputs: "$400,000 Texas home, no loan, 0.5% title, $200 recording, $450 inspection", expected: 2_650, working: "$2,000 + $200 + $450. No transfer tax, origination or lender fees.",
    actual: () => closingCosts(cashPurchase).total,
  },
  {
    id: "close-zero-down", calculator: "closing-costs", title: "Nothing down", inputs: "$400,000 home with a $400,000 loan", expected: 0,
    working: "Price less loan.", actual: () => closingCosts({ ...cashPurchase, loan: 400_000 }).downPayment,
  },
  {
    id: "close-nj", calculator: "closing-costs", title: "New Jersey Graduated Percent Fee", inputs: "$2,750,000 home", expected: 68_750,
    working: "The Division of Taxation's own example: 2.5% of the whole price.", source: { label: "New Jersey Division of Taxation: Realty Transfer Fee", url: "https://www.nj.gov/treasury/taxation/realty.shtml" },
    actual: tax("nj", 2_750_000, 0, "nj-percent"),
  },
  {
    id: "close-ne", calculator: "closing-costs", title: "Nebraska documentary stamp tax", inputs: "$256,732 sale", expected: 853.24,
    working: "The Department of Revenue's own example: 257 x $3.32.", source: { label: "Nebraska Revised Statutes 76-901", url: "https://nebraskalegislature.gov/laws/statutes.php?statute=76-901" },
    actual: tax("ne", 256_732, 0, "ne"),
  },
  {
    id: "close-ia", calculator: "closing-costs", title: "Iowa transfer tax", inputs: "$2,600 sale", expected: 4,
    working: "The Department of Revenue's own example: five steps of $500 after the first $500, at 80 cents.", source: { label: "Iowa Code 428A.1", url: "https://www.legis.iowa.gov/docs/code/428A.1.pdf" },
    actual: tax("ia", 2_600, 0, "ia"),
  },
];

/** Mistakes found and fixed, newest first. */
export const CORRECTIONS: readonly { date: string; calculator: string; text: string }[] = [
  { date: "2026-12-05", calculator: "Closing Costs", text: "Entering only a quote for the owner's title policy dropped the estimate for the title search, settlement and lender's policy to nothing, understating costs. That estimate now stays until you enter a quote for it. My Relocation Plan also counted earnest money and fees already paid as cash still needed, which took them out of your savings twice." },
  { date: "2026-12-05", calculator: "Job Offer", text: "When a job's pay was smaller than its yearly health premium, including a full year without pay in the stress test, part or all of the premium was not charged. It is now." },
  { date: "2026-12-05", calculator: "Closing Costs", text: "Buyers of New York houses and townhouses were charged the whole mortgage recording tax. State law makes the lender pay 0.25% of the loan on property with up to six homes, so those estimates were too high by that amount. Condo estimates still count the full rate, because we could not confirm the rule for a single condo unit." },
  { date: "2026-12-05", calculator: "Job Offer, Fixer-Upper, Closing Costs and Moving Cost", text: "A field that starts filled in and was then cleared came back with its starting figure after a reload or in a shared link, which changed the result. Cleared fields now stay cleared." },
  { date: "2026-12-05", calculator: "Job Offer", text: "The months needed to recover moving costs counted retirement savings and stock, which cannot pay a moving bill. It now counts only the extra money you would have to spend. With a vesting schedule, the first-year figure also included employer match that was not yet yours, unlike the years-ahead table; the two now agree." },
  { date: "2026-12-05", calculator: "Closing Costs", text: "Cash purchases and New York co-op purchases were shown property tax collected up front into a lender's escrow. There is no lender escrow without a loan, and a co-op's property tax is paid through its maintenance charge, so neither is added now. Buyers with a loan now also see an estimate for homeowners insurance held in escrow." },
  { date: "2026-12-05", calculator: "Fixer-Upper", text: "In Live in it and Rent it out, the finished value less the total project cost was labelled equity. With a loan or cash in the project those are different figures. It is now labelled value less total cost, and equity (finished value less the loan still owed) is shown separately." },
  { date: "2026-12-04", calculator: "Closing Costs", text: "Buyer estimates for New York outside New York City left out the mortgage recording tax, understating costs by about 1% of the loan or more. It is now included, with a field for your county's rate." },
  { date: "2026-12-04", calculator: "Closing Costs", text: "New York co-op purchases were charged mortgage recording tax. Co-ops can now be selected and are not charged it." },
  { date: "2026-12-04", calculator: "Fixer-Upper", text: "A yearly return was shown for a holding period of zero months. It is no longer shown." },
];
