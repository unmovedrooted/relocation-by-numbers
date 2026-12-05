import { analyze, type FixerInputs } from "./fixerUpper";

/**
 * Builds a renovation budget from a home's size and a price per square foot that the visitor gets from a contractor.
 *
 * The site publishes no construction prices: they vary too much by place and job, and no source for local rates has been verified.
 * The condition only describes the scope and suggests a contingency, which is a planning assumption the visitor can change.
 */
export const CONDITIONS = [
  { value: "cosmetic", label: "Cosmetic updates", scope: "Paint, flooring, fixtures and hardware. The layout and the plumbing, wiring and heating stay.", contingencyPct: 10 },
  { value: "moderate", label: "Moderate renovation", scope: "Kitchen and bathrooms updated, with some repairs to plumbing, wiring or heating.", contingencyPct: 15 },
  { value: "major", label: "Major renovation", scope: "Much of the interior replaced, including parts of the plumbing, wiring or heating.", contingencyPct: 20 },
  { value: "gut", label: "Full gut renovation", scope: "Down to the studs: new systems, insulation, drywall, kitchen and bathrooms.", contingencyPct: 25 },
] as const;

export type Condition = (typeof CONDITIONS)[number]["value"];

/** Work that a price per square foot of living space usually does not cover, unless the contractor says it does. */
export const EXTRA_ITEMS = [
  { key: "basement", label: "Basement" },
  { key: "garage", label: "Garage and outbuildings" },
  { key: "structural", label: "Structural, roof and foundation" },
  { key: "exterior", label: "Exterior and landscaping" },
  { key: "permits", label: "Design, permits and fees" },
  { key: "other", label: "Anything else" },
] as const;

export type ExtraKey = (typeof EXTRA_ITEMS)[number]["key"];

const nn = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

export type SizeEstimate = Readonly<{ living: number; extras: number; budget: number }>;

/** The budget before contingency, or null until both the size and the price per square foot are known. */
export function estimateBySize(squareFeet: number, ratePerSquareFoot: number, extras: readonly number[] = []): SizeEstimate | null {
  const size = nn(squareFeet);
  const rate = nn(ratePerSquareFoot);
  if (size === 0 || rate === 0) return null;
  const living = size * rate;
  const added = extras.reduce((sum, v) => sum + nn(v), 0);
  return { living, extras: added, budget: living + added };
}

/** The overrun applied in the hardest case, on top of the budget and its contingency. */
export const SEVERE_OVERRUN_PCT = 30;

export type Outcome = Readonly<{ key: "clean" | "planned" | "severe"; label: string; assumption: string; renovation: number; profit: number; maxOffer: number | null }>;

/** The same project with no surprises, with the contingency used up, and with a large overrun beyond it. These are illustrations, not probabilities. */
export function renovationOutcomes(i: FixerInputs): readonly Outcome[] {
  const make = (key: Outcome["key"], label: string, assumption: string, inputs: FixerInputs, overrun: number): Outcome => {
    const r = analyze(inputs, overrun);
    return { key, label, assumption, renovation: r.renovation, profit: r.profit, maxOffer: r.maxOffer };
  };
  return [
    make("clean", "No surprises", "Spends the budget with none of the contingency", { ...i, contingencyPct: 0 }, 0),
    make("planned", "Planning estimate", `Uses the whole ${nn(i.contingencyPct)}% contingency`, i, 0),
    make("severe", "Large overrun", `${SEVERE_OVERRUN_PCT}% more than the planning estimate, paid in cash`, i, SEVERE_OVERRUN_PCT),
  ];
}
