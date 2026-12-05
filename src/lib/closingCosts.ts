import { governmentCity, governmentState } from "./governmentData";
import { STATES, type StateCode } from "./states";
import { LOCAL_RATES, addTransferTaxes, perUnit } from "./transferTaxRules";

/**
 * Closing costs for a home purchase or sale.
 *
 * Transfer and mortgage recording taxes are filled in only where the rate was read from an official source (verified 2026-12-04;
 * most states are in transferTaxRules.ts);
 * everywhere else the visitor enters it. Every other fee here is a planning estimate, not a published rate.
 */

export type Role = "buyer" | "seller";

/** A location is "" (not chosen), a state code, or one of the extra presets. */
export const EXTRA_PLACES = [
  { value: "nyc", label: "New York City", state: "ny" },
  { value: "phl", label: "Philadelphia", state: "pa" },
  { value: "fl-md", label: "Miami-Dade County, Florida", state: "fl" },
  { value: "nv-clark", label: "Clark County (Las Vegas), Nevada", state: "nv" },
  { value: "nv-washoe", label: "Washoe or Churchill County, Nevada", state: "nv" },
  { value: "il-chicago", label: "Chicago, Illinois", state: "il" },
  { value: "ma-barn", label: "Barnstable County (Cape Cod), Massachusetts", state: "ma" },
  { value: "mn-metro", label: "Hennepin or Ramsey County, Minnesota", state: "mn" },
  { value: "or-wash", label: "Washington County, Oregon", state: "or" },
  { value: "pa-pit", label: "Pittsburgh", state: "pa" },
  { value: "va-nova", label: "Northern Virginia", state: "va" },
  { value: "va-hr", label: "Hampton Roads, Virginia", state: "va" },
] as const;

/** Places whose transfer taxes are filled in. */
export const FILLED_PLACES: readonly string[] = [
  "al", "ar", "az", "ca", "co", "ct", "dc", "de", "fl", "fl-md", "ga", "hi", "ia", "il", "il-chicago", "ky", "la", "ma", "ma-barn", "md", "me", "mi",
  "mn", "mn-metro", "mo", "mt", "nc", "nd", "ne", "nh", "nj", "nv", "nv-clark", "nv-washoe", "ny", "nyc", "oh", "ok", "or", "or-wash", "pa",
  "pa-pit", "phl", "ri", "sc", "sd", "tn", "tx", "va", "va-hr", "va-nova", "vt", "wa", "wi", "wv",
];

export const stateOf = (place: string): StateCode | null => {
  const extra = EXTRA_PLACES.find((p) => p.value === place);
  if (extra) return extra.state as StateCode;
  return STATES.some((s) => s.code === place) ? (place as StateCode) : null;
};

export function placeName(place: string): string | null {
  return EXTRA_PLACES.find((p) => p.value === place)?.label ?? STATES.find((s) => s.code === place)?.name ?? null;
}

export type TaxLine = Readonly<{
  key: string;
  label: string;
  amount: number;
  payer: Role;
  /** True when who pays is a matter of custom or negotiation, so the visitor's share setting applies. */
  negotiable: boolean;
}>;

/** Only New York treats these differently: no mortgage recording tax on a co-op apartment loan. */
export type PropertyType = "house" | "condo" | "coop";

export type TaxContext = {
  place: string;
  propertyType?: PropertyType;
  price: number;
  loan: number;
  closingYear: number;
  /** Miami-Dade charges a surtax on property that is not a single-family home. */
  singleFamily: boolean;
  /** Local tax rate in percent for the places in LOCAL_RATES; left out, their starting figure is used. */
  localPct?: number;
  /** The buyer will live there (Hawaii and Vermont charge more otherwise). Left out means yes. */
  homeowner?: boolean;
};

const nn = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

export const NYC_SUPPLEMENTAL = [
  { from: 2_000_000, rate: 0.0025 }, { from: 3_000_000, rate: 0.005 }, { from: 5_000_000, rate: 0.0125 }, { from: 10_000_000, rate: 0.0225 },
  { from: 15_000_000, rate: 0.025 }, { from: 20_000_000, rate: 0.0275 }, { from: 25_000_000, rate: 0.029 },
] as const;

/** Washington's graduated state excise tax is applied to each slice of the price. Thresholds step up for sales from January 1, 2027. */
export function washingtonReet(price: number, closingYear: number): number {
  const [a, b, c] = closingYear >= 2027 ? [551_000, 1_551_000, 3_051_000] : [525_000, 1_525_000, 3_025_000];
  const p = nn(price);
  const slice = (lo: number, hi: number) => Math.max(0, Math.min(p, hi) - lo);
  return slice(0, a) * 0.011 + slice(a, b) * 0.0128 + slice(b, c) * 0.0275 + slice(c, Number.POSITIVE_INFINITY) * 0.03;
}

export function transferTaxes(ctx: TaxContext): TaxLine[] {
  const price = nn(ctx.price);
  const loan = nn(ctx.loan);
  const out: TaxLine[] = [];
  const localPct = ctx.localPct ?? LOCAL_RATES[ctx.place]?.defaultPct ?? 0;
  const add = (key: string, label: string, amount: number, payer: Role, negotiable = false) => { if (amount > 0) out.push({ key, label, amount, payer, negotiable }); };

  switch (ctx.place) {
    case "ny":
    case "nyc": {
      const nyc = ctx.place === "nyc";
      add("nys", "New York State transfer tax (0.4%)", perUnit(price, 500, 2), "seller");
      if (nyc && price >= 3_000_000) add("nys-add", "State additional tax on NYC homes of $3 million or more (0.25%)", perUnit(price, 500, 1.25), "seller");
      if (nyc) add("rptt", `New York City transfer tax (${price <= 500_000 ? "1%" : "1.425%"})`, price * (price <= 500_000 ? 0.01 : 0.01425), "seller");
      if (price >= 1_000_000) add("mansion", "Mansion tax (1% on homes of $1 million or more)", price * 0.01, "buyer");
      if (nyc) {
        const band = [...NYC_SUPPLEMENTAL].reverse().find((b) => price >= b.from);
        if (band) add("supplemental", `NYC supplemental tax (${(band.rate * 100).toFixed(2)}%)`, price * band.rate, "buyer");
      }
      // Loans on individual co-op apartments do not incur mortgage recording tax (NYC Department of Finance).
      if (loan > 0 && ctx.propertyType !== "coop") {
        if (nyc) {
          // One- and two-family houses: the first $10,000 is not subject to the 0.3% transit portion.
          const exclusion = ctx.propertyType === "house" ? Math.min(loan, 10_000) * 0.003 : 0;
          add("mrt", `NYC mortgage recording tax (${loan < 500_000 ? "2.05%" : "2.175%"} of the loan)`, loan * (loan < 500_000 ? 0.0205 : 0.02175) - exclusion, "buyer");
        } else add("mrt", `New York mortgage recording tax (${nn(localPct)}% of the loan)`, (loan * nn(localPct)) / 100, "buyer");
      }
      break;
    }
    case "dc": {
      const rate = price < 400_000 ? 0.011 : 0.0145;
      const label = price < 400_000 ? "1.1%" : "1.45%";
      add("dc-transfer", `DC deed transfer tax (${label})`, price * rate, "seller");
      add("dc-record", `DC deed recordation tax (${label})`, price * rate, "buyer");
      break;
    }
    case "phl":
      add("phl", "Philadelphia and Pennsylvania realty transfer tax (4.578%)", price * 0.04578, "seller", true);
      break;
    case "fl":
    case "fl-md": {
      const miami = ctx.place === "fl-md";
      add("fl-deed", `Documentary stamp tax on the deed (${miami ? "60" : "70"} cents per $100)`, perUnit(price, 100, miami ? 0.6 : 0.7), "seller", true);
      if (miami && !ctx.singleFamily) add("fl-surtax", "Miami-Dade surtax (45 cents per $100)", perUnit(price, 100, 0.45), "seller", true);
      add("fl-mortgage", "Documentary stamp tax on the mortgage (35 cents per $100)", perUnit(loan, 100, 0.35), "buyer");
      add("fl-intangible", "Intangible tax on the mortgage (0.2%)", loan * 0.002, "buyer");
      break;
    }
    case "ga":
      add("ga-transfer", "Georgia real estate transfer tax (about 0.1%)", price > 0 ? 1 + perUnit(price - 1_000, 100, 0.1) : 0, "seller", true);
      add("ga-intangible", "Georgia intangibles tax on the loan ($1.50 per $500, up to $25,000)", Math.min(25_000, perUnit(loan, 500, 1.5)), "buyer");
      break;
    case "nv":
    case "nv-clark":
    case "nv-washoe": {
      const rate = ctx.place === "nv-clark" ? 2.55 : ctx.place === "nv-washoe" ? 2.05 : 1.95;
      add("nv", `Nevada real property transfer tax ($${rate.toFixed(2)} per $500)`, perUnit(price, 500, rate), "seller", true);
      break;
    }
    case "wa":
      add("wa-state", "Washington real estate excise tax (graduated state rate)", washingtonReet(price, ctx.closingYear), "seller", true);
      add("wa-local", `Local real estate excise tax (${nn(localPct)}%)`, (price * nn(localPct)) / 100, "seller", true);
      break;
    case "nc":
      add("nc", "North Carolina excise tax on the deed ($1 per $500)", perUnit(price, 500, 1), "seller");
      break;
    case "az":
      add("az", "Arizona real property transfer fee ($2)", price > 0 ? 2 : 0, "buyer", true);
      break;
    default:
      // The other filled states. "tx" has no real estate transfer tax; places not filled in are entered by the visitor.
      addTransferTaxes(ctx.place, { price, loan, localPct, homeowner: ctx.homeowner ?? true }, add);
  }
  return out;
}

/** Planning estimates for the fees that no agency publishes. All are editable. */
export const FEE_DEFAULTS = Object.freeze({
  originationPct: 0.75,
  lenderFees: 1_500,
  titleBuyerPct: 0.5,
  titleSellerPct: 0.1,
  recording: 200,
  attorney: 0,
  attorneyNy: 2_000,
  inspection: 450,
  insuranceYear: 1_800,
  taxMonths: 3,
  commissionPct: 5,
});

export type ClosingInputs = {
  role: Role;
  place: string;
  propertyType?: PropertyType;
  price: number;
  /** Buyer's new loan; for a seller, the mortgage to pay off. */
  loan: number;
  closingYear: number;
  singleFamily: boolean;
  localPct?: number;
  homeowner?: boolean;
  /** Transfer tax percent entered by the visitor for places that are not filled in. */
  customTransferPct: number;
  /** Your share of a negotiable transfer tax, percent. */
  negotiableSharePct: number;
  originationPct: number;
  lenderFees: number;
  titlePct: number;
  recording: number;
  attorney: number;
  inspection: number;
  /** Property tax months and a year of insurance collected up front from a buyer. */
  taxMonths: number;
  insuranceYear: number;
  commissionPct: number;
  otherFees: number;
};

export type CostLine = Readonly<{ label: string; amount: number; kind: "tax" | "fee" | "prepaid" }>;

export type ClosingResult = Readonly<{
  lines: readonly CostLine[];
  /** Transfer and recording taxes you pay. */
  taxes: number;
  fees: number;
  prepaids: number;
  /** Closing costs: taxes plus fees (prepaids are shown separately). */
  total: number;
  pctOfPrice: number;
  /** Buyer: down payment plus closing costs and prepaids. Seller: price minus costs and the loan payoff. */
  cash: number;
  downPayment: number;
  /** True when this place's transfer taxes are filled in from an official source. */
  filled: boolean;
}>;

/** Census median property tax rate for the place, percent a year; null without one. */
export function propertyTaxPct(place: string): number | null {
  if (place === "nyc") return governmentCity("nyc-ny")?.census?.propertyTaxRatePct ?? null;
  const city = ({ phl: "philadelphia-pa", "pa-pit": "pittsburgh-pa", "il-chicago": "chicago-il" } as Record<string, string>)[place];
  const cityRate = city ? governmentCity(city)?.census?.propertyTaxRatePct : undefined;
  if (cityRate !== undefined && cityRate !== null) return cityRate;
  const state = stateOf(place);
  return state ? governmentState(state)?.census?.propertyTaxRatePct ?? null : null;
}

export function closingCosts(i: ClosingInputs): ClosingResult {
  const price = nn(i.price);
  const loan = nn(i.loan);
  const buying = i.role === "buyer";
  const filled = FILLED_PLACES.includes(i.place);
  const share = Math.min(100, nn(i.negotiableSharePct)) / 100;
  const lines: CostLine[] = [];
  const add = (label: string, amount: number, kind: CostLine["kind"]) => { if (amount > 0.004) lines.push({ label, amount, kind }); };

  // A seller's loan is being paid off, not recorded, so it triggers no new mortgage tax.
  for (const t of transferTaxes({ place: i.place, propertyType: i.propertyType, price, loan: buying ? loan : 0, closingYear: i.closingYear, singleFamily: i.singleFamily, localPct: i.localPct, homeowner: i.homeowner })) {
    if (t.negotiable) add(`${t.label}, your share ${Math.round(share * 100)}%`, t.amount * share, "tax");
    else if (t.payer === i.role) add(t.label, t.amount, "tax");
  }
  if (!filled) add("Transfer taxes (your rate)", (price * nn(i.customTransferPct)) / 100, "tax");

  if (buying) {
    if (loan > 0) {
      add("Loan origination", (loan * nn(i.originationPct)) / 100, "fee");
      add("Underwriting, appraisal and credit fees", nn(i.lenderFees), "fee");
    }
    add("Title insurance and settlement", (price * nn(i.titlePct)) / 100, "fee");
    add("Recording fees", nn(i.recording), "fee");
    add("Attorney", nn(i.attorney), "fee");
    add("Inspection", nn(i.inspection), "fee");
    add("Other fees", nn(i.otherFees), "fee");
    const rate = propertyTaxPct(i.place);
    if (rate !== null) add(`Property tax collected up front (${nn(i.taxMonths)} months)`, ((price * rate) / 100 / 12) * nn(i.taxMonths), "prepaid");
    add("First year of homeowners insurance", nn(i.insuranceYear), "prepaid");
  } else {
    add("Real estate commission", (price * nn(i.commissionPct)) / 100, "fee");
    add("Title and settlement", (price * nn(i.titlePct)) / 100, "fee");
    add("Recording and payoff fees", nn(i.recording), "fee");
    add("Attorney", nn(i.attorney), "fee");
    add("Other fees", nn(i.otherFees), "fee");
  }

  const sum = (kind: CostLine["kind"]) => lines.filter((l) => l.kind === kind).reduce((s, l) => s + l.amount, 0);
  const taxes = sum("tax");
  const fees = sum("fee");
  const prepaids = sum("prepaid");
  const total = taxes + fees;
  const downPayment = buying ? Math.max(0, price - loan) : 0;
  return {
    lines, taxes, fees, prepaids, total, downPayment, filled,
    pctOfPrice: price > 0 ? total / price : 0,
    cash: buying ? downPayment + total + prepaids : price - total - loan,
  };
}
