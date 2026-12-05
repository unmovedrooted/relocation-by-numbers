import { governmentCity, governmentState } from "./governmentData";
import { STATES, type StateCode } from "./states";

/**
 * Where the property is, for the Fixer-Upper Calculator. `location` is "" (not chosen), "nyc", or a state code.
 * The only thing filled in for every location is a typical property tax, from the Census Bureau figures the site already uses.
 */
export function locationName(location: string): string | null {
  if (location === "nyc") return "New York City";
  return STATES.find((s) => s.code === location)?.name ?? null;
}

/** Median effective property tax rate (percent of home value a year), or null when the location is not chosen or has no figure. */
export function typicalPropertyTaxPct(location: string): number | null {
  if (location === "nyc") return governmentCity("nyc-ny")?.census?.propertyTaxRatePct ?? null;
  if (!STATES.some((s) => s.code === location)) return null;
  return governmentState(location as StateCode)?.census?.propertyTaxRatePct ?? null;
}

/** The typical monthly property tax on a home bought at `price`, rounded to whole dollars. */
export function typicalPropertyTaxMonthly(location: string, price: number): number | null {
  const rate = typicalPropertyTaxPct(location);
  if (rate === null || !Number.isFinite(price) || price <= 0) return null;
  return Math.round((price * rate) / 100 / 12);
}
