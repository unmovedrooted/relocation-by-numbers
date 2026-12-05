/**
 * The mortgage calculator's "Share link": a tab's inputs travel in the URL fragment as #state=<encoded>.
 * A link can be edited by anyone, so every value is checked again on arrival. Unknown keys and malformed values are dropped,
 * and the field keeps its usual value. Savings, and the amount the visitor can save each month, are never part of a shared link.
 */
import { US_STATE_DEFAULTS } from "./housing";

export const MORTGAGE_TERMS = [10, 15, 20, 25, 30];
export const SCENARIO_COUNT = 4;
export const SCENARIO_NAME_MAX = 100;
export const STRESS_LEVELS = ["none", "low", "moderate", "severe"] as const;

const REFINANCE_NUMBERS = ["curBalance", "curRate", "curMonthsLeft", "newRate", "closingCosts"] as const;

const US_NUMBERS = [
  "homePrice", "downPct", "rate", "closingCostPct", "propertyTaxRate", "insurance", "hoa", "maintenanceRate", "extraMonthly",
  "grossIncome", "otherDebts", "monthlyRent", "appreciation", "rentGrowth", "investReturn", "taxDeductRate",
  "emergencyFundMonths", "movingBudget", "sellingCostPct", "utilities", "renovationCost", "contingencyPct", "stayHousing", "stayOtherSpending",
] as const;

const US_SWITCHES = ["biweekly", "appreciationPMI", "renovationFinanced"] as const;

const INTERNATIONAL_NUMBERS = [
  "homePrice", "downPct", "customRate", "closingCostPct", "annualTaxAmt", "insurance", "extraMonthly",
  "grossIncome", "otherDebts", "monthlyRent", "appreciation", "rentGrowth", "investReturn", "maintenanceRate",
] as const;

type Numbers<K extends readonly string[]> = Record<K[number], string>;
type Switch = "true" | "false";

export type RefinanceShare = { tab: "refinance"; newTerm: string } & Numbers<typeof REFINANCE_NUMBERS>;
export type UsShare = {
  tab: "us"; propertyState: string; term: string; scenarioNames: string[];
  stressLevel: (typeof STRESS_LEVELS)[number]; stayState: string; stayFiling: "single" | "married";
} & Record<(typeof US_SWITCHES)[number], Switch> & Numbers<typeof US_NUMBERS>;
export type InternationalShare = {
  tab: "international"; countryCode: string; residencyStatus: "resident" | "non-resident"; useCustomRate: "true" | "false"; term: string;
} & Numbers<typeof INTERNATIONAL_NUMBERS>;
export type MortgageShare = RefinanceShare | UsShare | InternationalShare;
export type MortgageTab = MortgageShare["tab"];

/** What survived the checks: only the fields the link supplied in a usable form. */
type Restored<T extends MortgageShare> = Partial<Omit<T, "tab">>;

export function encodeShareState(state: MortgageShare): string {
  try { return btoa(encodeURIComponent(JSON.stringify(state))); } catch { return ""; }
}

/** The object carried by a URL fragment, or null when there is none or it cannot be read. */
export function readShareState(hash: string): Record<string, unknown> | null {
  const m = hash.match(/[#?&]state=([^&]+)/);
  if (!m) return null;
  try {
    const value: unknown = JSON.parse(decodeURIComponent(atob(m[1])));
    return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** For an older link that carries savings: the same fragment without them. Null when there is nothing to remove. */
export function hashWithoutSavings(hash: string): string | null {
  const raw = readShareState(hash);
  if (!raw || !("currentSavings" in raw || "monthlySaving" in raw)) return null;
  const rest = { ...raw };
  delete rest.currentSavings;
  delete rest.monthlySaving;
  return `#state=${btoa(encodeURIComponent(JSON.stringify(rest)))}`;
}

export function sharedTab(raw: Record<string, unknown> | null): MortgageTab | null {
  const tab = raw?.tab;
  return tab === "us" || tab === "international" || tab === "refinance" ? tab : null;
}

/** What a number input can hold: empty, or a plain decimal number. Range messages are left to the calculator, as for typed values. */
function isNumberText(v: unknown): v is string {
  if (typeof v !== "string" || v.length > 30) return false;
  return v === "" || (/^-?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(v) && Math.abs(Number(v)) <= 1e12);
}

const isTerm = (v: unknown): v is string => typeof v === "string" && MORTGAGE_TERMS.map(String).includes(v);
const isSwitch = (v: unknown): v is Switch => v === "true" || v === "false";
/** A U.S. state the calculator knows, or empty for none chosen. */
const isState = (v: unknown): v is string => typeof v === "string" && (v === "" || Object.hasOwn(US_STATE_DEFAULTS, v));

function pickNumbers<K extends string>(raw: Record<string, unknown>, keys: readonly K[]): Partial<Record<K, string>> {
  const out: Partial<Record<K, string>> = {};
  for (const key of keys) {
    const v = raw[key];
    if (isNumberText(v)) out[key] = v;
  }
  return out;
}

export function parseRefinanceShare(raw: Record<string, unknown> | null): Restored<RefinanceShare> | null {
  if (!raw || raw.tab !== "refinance") return null;
  const out: Restored<RefinanceShare> = pickNumbers(raw, REFINANCE_NUMBERS);
  if (isTerm(raw.newTerm)) out.newTerm = raw.newTerm;
  return out;
}

export function parseUsShare(raw: Record<string, unknown> | null): Restored<UsShare> | null {
  if (!raw || raw.tab !== "us") return null;
  const out: Restored<UsShare> = pickNumbers(raw, US_NUMBERS);
  if (isState(raw.propertyState)) out.propertyState = raw.propertyState;
  if (isState(raw.stayState)) out.stayState = raw.stayState;
  if (raw.stayFiling === "single" || raw.stayFiling === "married") out.stayFiling = raw.stayFiling;
  const stress = STRESS_LEVELS.find((level) => level === raw.stressLevel);
  if (stress) out.stressLevel = stress;
  for (const key of US_SWITCHES) {
    const v = raw[key];
    if (isSwitch(v)) out[key] = v;
  }
  if (isTerm(raw.term)) out.term = raw.term;
  const names = raw.scenarioNames;
  if (Array.isArray(names) && names.length === SCENARIO_COUNT && names.every((n) => typeof n === "string" && n.length <= SCENARIO_NAME_MAX)) {
    out.scenarioNames = names as string[];
  }
  return out;
}

export function parseInternationalShare(raw: Record<string, unknown> | null, countryCodes: readonly string[]): Restored<InternationalShare> | null {
  if (!raw || raw.tab !== "international") return null;
  const out: Restored<InternationalShare> = pickNumbers(raw, INTERNATIONAL_NUMBERS);
  if (typeof raw.countryCode === "string" && countryCodes.includes(raw.countryCode)) out.countryCode = raw.countryCode;
  if (raw.residencyStatus === "resident" || raw.residencyStatus === "non-resident") out.residencyStatus = raw.residencyStatus;
  if (raw.useCustomRate === "true" || raw.useCustomRate === "false") out.useCustomRate = raw.useCustomRate;
  if (isTerm(raw.term)) out.term = raw.term;
  return out;
}
