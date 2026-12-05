import data from "../data/ahsHomeImprovement2023.json";
import { STATES } from "./states";

/**
 * What homeowners reported spending on home improvement projects, from the American Housing Survey 2023 (U.S. Census Bureau and HUD),
 * table "Home Improvement Costs", owner-occupied units. These are surveyed past spending, not prices or quotes: they cover projects of
 * every size, including do-it-yourself work, in the two years before the survey.
 */

export const AHS_SOURCE = {
  label: "U.S. Census Bureau, American Housing Survey 2023, Home Improvement Costs",
  url: "https://www.census.gov/programs-surveys/ahs/data/interactive/ahstablecreator.html",
  retrieved: data.retrieved,
} as const;

/** The survey's project types shown here, with the wording used on the page. */
export const AHS_PROJECTS = [
  { key: "kitchen", label: "Kitchen remodel" },
  { key: "bath", label: "Bathroom remodel" },
  { key: "roofing", label: "Roofing" },
  { key: "siding", label: "Siding" },
  { key: "windows", label: "Windows or doors" },
  { key: "hvac", label: "Heating and cooling" },
  { key: "flooring", label: "Flooring, paneling or ceiling tiles" },
  { key: "electrical", label: "Electrical wiring or panels" },
  { key: "pipes", label: "Water pipes" },
  { key: "insulation", label: "Insulation" },
  { key: "garage", label: "Attached garage or carport" },
  { key: "landscaping", label: "Landscaping or sprinklers" },
] as const;

export type AhsProject = (typeof AHS_PROJECTS)[number]["key"];

/** [median, mean] dollars; null where the Census Bureau withheld the figure. */
type Pair = readonly [number | null, number | null];

const AREAS = data.areas as unknown as Record<string, Record<AhsProject, Pair>>;

/** National first, then the states, then the metropolitan areas, each in alphabetical order. */
export const AHS_AREAS: readonly string[] = (() => {
  const names = Object.keys(AREAS).filter((n) => n !== "National");
  const isState = (n: string) => STATES.some((s) => s.name === n);
  return ["National", ...names.filter(isState).sort(), ...names.filter((n) => !isState(n)).sort()];
})();

/** The survey area that best matches a chosen location: the state if it is published, otherwise the nation. */
export function areaFor(location: string): string {
  if (location === "nyc") return AREAS["New York City"] ? "New York City" : "National";
  const name = STATES.find((s) => s.code === location)?.name;
  return name && AREAS[name] ? name : "National";
}

export type SpendingRow = Readonly<{ key: AhsProject; label: string; median: number | null; mean: number | null }>;

/** Rows with at least one published figure for the area. */
export function spendingIn(area: string): SpendingRow[] {
  const rows = AREAS[area] ?? AREAS.National;
  return AHS_PROJECTS.map(({ key, label }) => ({ key, label, median: rows[key]?.[0] ?? null, mean: rows[key]?.[1] ?? null })).filter((r) => r.median !== null || r.mean !== null);
}
