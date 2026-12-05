/**
 * Transfer and mortgage recording taxes for the states added on 2026-12-04, each read from the statute or the taxing agency's own page
 * (links in src/lib/calculatorSources.ts). New York, DC, Philadelphia, Florida, Georgia, Nevada, Washington, North Carolina, Arizona
 * and Texas are in closingCosts.ts.
 *
 * `fixed` lines are paid by the party the law names. `shared` lines are those where the law names no single payer, or lets the parties
 * agree otherwise in a way that is routinely used: the visitor sets their share, starting from `startingBuyerShare`.
 */

export type RuleContext = {
  price: number;
  loan: number;
  /** Local rate in percent of the price, for the places that have a local field. */
  localPct: number;
  /** The buyer will live there and claim the homeowner or principal residence treatment. */
  homeowner: boolean;
};

export type AddTax = (key: string, label: string, amount: number, payer: "buyer" | "seller", shared?: boolean) => void;

/** Taxes charged "per $X or fraction thereof". */
export const perUnit = (amount: number, unit: number, rate: number) => (amount > 0 ? Math.ceil(amount / unit - 1e-9) * rate : 0);
const over = (amount: number, floor: number) => Math.max(0, amount - floor);

export type LocalRate = Readonly<{ label: string; defaultPct: number; tip: string }>;

/** Places where part of the tax depends on the county or town. The starting figure is replaced by the visitor's own. */
export const LOCAL_RATES: Readonly<Record<string, LocalRate>> = {
  wa: { label: "Local real estate excise tax (%)", defaultPct: 0, tip: "Cities and counties can add their own real estate excise tax. Ask your escrow company for the local rate." },
  ca: { label: "City transfer tax, on top of the county tax (%)", defaultPct: 0, tip: "Some cities add their own tax, and a few large cities charge far more than the county. Ask your escrow company." },
  ct: { label: "Extra town conveyance tax (%)", defaultPct: 0, tip: "Some Connecticut towns may add up to 0.25% on top of the standard town tax." },
  de: { label: "County or town transfer tax (%)", defaultPct: 1.5, tip: "Local tax can be up to 1.5%. Where the full 1.5% applies, the state rate is 2.5%; otherwise the calculator uses the 3% state rate." },
  il: { label: "County and city transfer taxes (%)", defaultPct: 0.05, tip: "Counties may charge 25 cents per $500, which is 0.05%. Cities can add much more. Ask your title company." },
  md: { label: "County transfer and recordation taxes (%)", defaultPct: 0, tip: "Maryland counties add their own transfer and recordation taxes, often larger than the state tax. Enter your county's combined rate." },
  ny: { label: "Your county's total mortgage recording tax rate (%)", defaultPct: 1.05, tip: "The total from New York form MT-15: for example 1.05% in Nassau or Suffolk, 1.30% in Westchester or Rockland, and 0.75% to 1.25% in many upstate counties. On a house, the 0.25 points the lender must pay are taken off." },
  oh: { label: "County transfer tax (%)", defaultPct: 0.3, tip: "Counties may charge up to 0.3% on top of the required fee. Enter your county's rate." },
  pa: { label: "Local realty transfer tax (%)", defaultPct: 1, tip: "Municipalities and school districts add their own tax, and some charge more than 1%. Ask your settlement agent." },
  wv: { label: "County excise tax (%)", defaultPct: 0.11, tip: "The county tax starts at 55 cents per $500 (0.11%) and a county may raise it to as much as 0.33%." },
};

/** The buyer's starting share of shared taxes, percent; places not listed start with the seller paying. */
export const STARTING_BUYER_SHARE: Readonly<Record<string, number>> = { ar: 50, az: 50, de: 50, md: 50, pa: 50, "pa-pit": 50, phl: 50, vt: 100 };
export const startingBuyerShare = (place: string) => STARTING_BUYER_SHARE[place] ?? 0;

/** Places with no state transfer tax, and what a visitor should know about that. */
export const NO_TAX_NOTES: Readonly<Record<string, string>> = {
  tx: "Texas: the state constitution bars a tax on transferring real estate, so none is added.",
  la: "Louisiana: the state constitution bars new taxes on property transfers. A few older local charges, such as in New Orleans, are not added.",
  mo: "Missouri: the state constitution bars new taxes on property transfers, so none is added.",
  mt: "Montana: the state constitution bars a tax on the sale or transfer of real property, so none is added.",
  nd: "North Dakota: the state constitution bars transfer and mortgage taxes on real property, so none is added.",
  or: "Oregon: the state constitution bars transfer taxes, apart from ones already in force at the end of 2009. Choose Washington County if the home is there.",
};

export const HOMEOWNER_QUESTIONS: Readonly<Record<string, string>> = {
  hi: "The buyer will qualify for the county homeowner exemption (otherwise Hawaii's higher rates apply to a house or condo)",
  vt: "The buyer will use it as their main home (otherwise the 3.4% rate for other homes applies)",
};

/** New Jersey's Realty Transfer Fee per $500, by slice of the price. The schedule depends on whether the total is over $350,000. */
const NJ_UP_TO_350K = [[150_000, 2.0], [200_000, 3.35], [350_000, 3.9]] as const;
const NJ_OVER_350K = [[150_000, 2.9], [200_000, 4.25], [550_000, 4.8], [850_000, 5.3], [1_000_000, 5.8], [Number.POSITIVE_INFINITY, 6.05]] as const;

export function newJerseyTransferFee(price: number): number {
  const bands = price > 350_000 ? NJ_OVER_350K : NJ_UP_TO_350K;
  let floor = 0;
  let fee = 0;
  for (const [ceiling, rate] of bands) {
    fee += perUnit(Math.min(price, ceiling) - floor, 500, rate);
    floor = ceiling;
  }
  return fee;
}

/** The supplemental Graduated Percent Fee: one rate on the whole price, set by the total. */
export function newJerseyGraduatedRate(price: number): number {
  if (price <= 1_000_000) return 0;
  if (price <= 2_000_000) return 0.01;
  if (price <= 2_500_000) return 0.02;
  if (price <= 3_000_000) return 0.025;
  return price <= 3_500_000 ? 0.03 : 0.035;
}

/** Hawaii applies one rate to the whole price, chosen by the price tier; the second column is for buyers without a homeowner exemption. */
const HAWAII_TIERS = [[600_000, 0.1, 0.15], [1_000_000, 0.2, 0.25], [2_000_000, 0.3, 0.4], [4_000_000, 0.5, 0.6], [6_000_000, 0.7, 0.85], [10_000_000, 0.9, 1.1], [Number.POSITIVE_INFINITY, 1.0, 1.25]] as const;

export function hawaiiConveyanceTax(price: number, homeowner: boolean): number {
  if (price <= 0) return 0;
  const tier = HAWAII_TIERS.find(([ceiling]) => price < ceiling)!;
  return Math.max(1, (price / 100) * tier[homeowner ? 1 : 2]);
}

/** Rhode Island's higher tier starts above this for homes in 2026. The Division of Taxation indexes it each year. */
export const RI_TIER_TWO_FROM = 824_000;

export function addTransferTaxes(place: string, c: RuleContext, add: AddTax): void {
  const { price, loan } = c;
  const local = Number.isFinite(c.localPct) && c.localPct > 0 ? c.localPct : 0;
  const localAmount = (price * local) / 100;

  switch (place) {
    case "al":
      add("al-deed", "Alabama deed tax (50 cents per $500)", perUnit(price, 500, 0.5), "seller", true);
      add("al-mortgage", "Alabama mortgage recording tax (15 cents per $100 of the loan)", perUnit(loan, 100, 0.15), "buyer");
      break;
    case "ar":
      add("ar", "Arkansas real property transfer tax ($3.30 per $1,000)", price > 100 ? (price / 1_000) * 3.3 : 0, "seller", true);
      break;
    case "ca":
      add("ca-county", "California county documentary transfer tax (55 cents per $500)", price > 100 ? perUnit(price, 500, 0.55) : 0, "seller", true);
      add("ca-city", `City transfer tax (${local}%)`, localAmount, "seller", true);
      break;
    case "co":
      add("co", "Colorado documentary fee (1 cent per $100)", price > 500 ? (price / 100) * 0.01 : 0, "seller", true);
      break;
    case "ct": {
      add("ct-state", "Connecticut state conveyance tax (0.75% to 2.25%, by slice)", Math.min(price, 800_000) * 0.0075 + Math.min(over(price, 800_000), 1_700_000) * 0.0125 + over(price, 2_500_000) * 0.0225, "seller");
      add("ct-town", "Connecticut town conveyance tax (0.25%)", price * 0.0025, "seller");
      add("ct-extra", `Extra town conveyance tax (${local}%)`, localAmount, "seller");
      break;
    }
    case "de":
      add("de-state", `Delaware state realty transfer tax (${local >= 1.5 ? "2.5" : "3"}%)`, price >= 100 ? price * (local >= 1.5 ? 0.025 : 0.03) : 0, "seller", true);
      add("de-local", `County or town transfer tax (${local}%)`, localAmount, "seller", true);
      break;
    case "hi":
      add("hi", "Hawaii conveyance tax (one rate on the whole price, by tier)", hawaiiConveyanceTax(price, c.homeowner), "seller");
      break;
    case "ia":
      add("ia", "Iowa real estate transfer tax (80 cents per $500 after the first $500)", perUnit(price - 500, 500, 0.8), "seller");
      break;
    case "il":
      add("il-state", "Illinois state transfer tax (50 cents per $500)", perUnit(price, 500, 0.5), "seller", true);
      add("il-local", `County and city transfer taxes (${local}%)`, localAmount, "seller", true);
      break;
    case "il-chicago":
      add("il-state", "Illinois state transfer tax (50 cents per $500)", perUnit(price, 500, 0.5), "seller", true);
      add("il-cook", "Cook County transfer tax (25 cents per $500)", perUnit(price, 500, 0.25), "seller");
      add("chi-city", "Chicago transfer tax, city portion ($3.75 per $500)", price >= 500 ? perUnit(price, 500, 3.75) : 0, "buyer");
      add("chi-cta", "Chicago transfer tax, CTA portion ($1.50 per $500)", price >= 500 ? perUnit(price, 500, 1.5) : 0, "seller");
      break;
    case "ky":
      add("ky", "Kentucky transfer tax (50 cents per $500)", perUnit(price, 500, 0.5), "seller");
      break;
    case "ma":
    case "ma-barn": {
      const rate = place === "ma-barn" ? 3.24 : 2.28;
      add("ma", `Massachusetts deeds excise ($${rate.toFixed(2)} per $500)`, price > 100 ? perUnit(price, 500, rate) : 0, "seller", true);
      break;
    }
    case "md":
      add("md-state", "Maryland state transfer tax (0.5%)", price * 0.005, "seller", true);
      add("md-county", `County transfer and recordation taxes (${local}%)`, localAmount, "seller", true);
      break;
    case "me": {
      const tax = perUnit(price, 500, 2.2) + perUnit(price - 1_000_000, 500, 3.8);
      const label = `Maine transfer tax, your half${price > 1_000_000 ? " (including the extra tax over $1 million)" : ""}`;
      add("me-seller", label, tax / 2, "seller");
      add("me-buyer", label, tax / 2, "buyer");
      break;
    }
    case "mi":
      add("mi-state", "Michigan state transfer tax ($3.75 per $500)", perUnit(price, 500, 3.75), "seller");
      add("mi-county", "Michigan county transfer tax (55 cents per $500)", perUnit(price, 500, 0.55), "seller");
      break;
    case "mn":
    case "mn-metro": {
      const metro = place === "mn-metro";
      add("mn-deed", "Minnesota deed tax (0.33%)", price > 3_000 ? price * 0.0033 : price > 0 ? 1.65 : 0, "seller", true);
      add("mn-mortgage", "Minnesota mortgage registry tax (0.23% of the loan)", loan * 0.0023, "buyer");
      if (metro) {
        add("mn-erf-deed", "Hennepin or Ramsey environmental tax on the deed (0.01%)", price * 0.0001, "seller", true);
        add("mn-erf-mortgage", "Hennepin or Ramsey environmental tax on the mortgage (0.01%)", loan * 0.0001, "buyer");
      }
      break;
    }
    case "ne":
      add("ne", "Nebraska documentary stamp tax ($3.32 per $1,000)", perUnit(price, 1_000, 3.32), "seller");
      break;
    case "nh": {
      const each = price <= 0 ? 0 : price <= 4_000 ? 20 : Math.round(perUnit(price, 100, 0.75));
      const label = "New Hampshire transfer tax (75 cents per $100, charged to each side)";
      add("nh-seller", label, each, "seller");
      add("nh-buyer", label, each, "buyer");
      break;
    }
    case "nj":
      add("nj", "New Jersey Realty Transfer Fee (graduated by slice)", newJerseyTransferFee(price), "seller");
      add("nj-percent", `New Jersey Graduated Percent Fee (${newJerseyGraduatedRate(price) * 100}% of the whole price)`, price * newJerseyGraduatedRate(price), "seller");
      break;
    case "oh":
      add("oh-fee", "Ohio conveyance fee (10 cents per $100)", price > 0 ? Math.max(1, perUnit(price, 100, 0.1)) : 0, "seller", true);
      add("oh-county", `County transfer tax (${local}%)`, localAmount, "seller");
      break;
    case "ok":
      add("ok", "Oklahoma documentary stamp tax (75 cents per $500)", price > 100 ? perUnit(price, 500, 0.75) : 0, "seller", true);
      break;
    case "or-wash":
      add("or-wash", "Washington County transfer tax ($1 per $1,000)", price / 1_000, "seller", true);
      break;
    case "pa":
      add("pa-state", "Pennsylvania realty transfer tax (1%)", price * 0.01, "seller", true);
      add("pa-local", `Local realty transfer tax (${local}%)`, localAmount, "seller", true);
      break;
    case "pa-pit":
      add("pa-pit", "Pittsburgh, school district and Pennsylvania transfer taxes (4%)", price * 0.04, "seller", true);
      break;
    case "ri":
      add("ri", "Rhode Island conveyance tax ($3.75 per $500)", price > 100 ? perUnit(price, 500, 3.75) : 0, "seller");
      add("ri-two", `Rhode Island second tier on the price over $${RI_TIER_TWO_FROM.toLocaleString("en-US")}`, perUnit(price - RI_TIER_TWO_FROM, 500, 3.75), "seller");
      break;
    case "sc":
      add("sc", "South Carolina deed recording fee ($1.85 per $500)", price > 100 ? perUnit(price, 500, 1.85) : 0, "seller");
      break;
    case "sd":
      add("sd", "South Dakota transfer fee (50 cents per $500)", perUnit(price, 500, 0.5), "seller");
      break;
    case "tn":
      add("tn-transfer", "Tennessee realty transfer tax (37 cents per $100)", (price / 100) * 0.37, "buyer");
      add("tn-mortgage", "Tennessee tax on the loan (11.5 cents per $100 after the first $2,000)", (over(loan, 2_000) / 100) * 0.115, "buyer");
      break;
    case "va":
    case "va-nova":
    case "va-hr": {
      add("va-grantee", "Virginia recordation tax on the deed (25 cents per $100)", perUnit(price, 100, 0.25), "buyer");
      add("va-grantee-local", "Local recordation tax on the deed (one third of the state tax)", perUnit(price, 100, 0.25) / 3, "buyer");
      add("va-trust", "Virginia recordation tax on the loan (25 cents per $100)", perUnit(loan, 100, 0.25), "buyer");
      add("va-trust-local", "Local recordation tax on the loan (one third of the state tax)", perUnit(loan, 100, 0.25) / 3, "buyer");
      add("va-grantor", "Virginia grantor tax (50 cents per $500)", price > 100 ? perUnit(price, 500, 0.5) : 0, "seller");
      if (place === "va-nova") add("va-nova", "Northern Virginia regional congestion relief fee (10 cents per $100)", price >= 100 ? perUnit(price, 100, 0.1) : 0, "seller");
      if (place === "va-hr") add("va-hr", "Hampton Roads regional transportation fee (6 cents per $100)", price >= 100 ? perUnit(price, 100, 0.06) : 0, "seller");
      break;
    }
    case "vt": {
      const first = Math.min(price, 200_000);
      const transfer = c.homeowner ? first * 0.005 + over(price, 200_000) * 0.0125 : price * 0.034;
      add("vt", c.homeowner ? "Vermont property transfer tax (0.5% on the first $200,000, then 1.25%)" : "Vermont property transfer tax, not a main home (3.4%)", price > 0 ? Math.max(1, transfer) : 0, "buyer", true);
      add("vt-water", "Vermont clean water surcharge (0.22%)", (c.homeowner ? over(price, 200_000) : price) * 0.0022, "buyer", true);
      break;
    }
    case "wi":
      add("wi", "Wisconsin transfer fee (30 cents per $100)", perUnit(price, 100, 0.3), "seller");
      break;
    case "wv":
      add("wv-state", "West Virginia state excise tax ($1.10 per $500)", perUnit(price, 500, 1.1), "seller");
      add("wv-county", `County excise tax (${local}%)`, localAmount, "seller");
      add("wv-fee", "West Virginia transfer fee ($20)", price > 0 ? 20 : 0, "seller");
      break;
    default:
      break; // No state transfer tax, or not filled in.
  }
}
