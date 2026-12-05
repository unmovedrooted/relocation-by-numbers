/**
 * Upper limits for typed or shared figures. Anything beyond them is a mistake, and left alone it turns totals into "Infinity"
 * or breaks a tax calculation. No real home, wage or fee comes near them.
 */
export const LIMITS = Object.freeze({ amount: 1_000_000_000_000, pct: 1_000, ratePct: 100, months: 600, years: 100 });

/** The value, held at `max` in either direction. A missing value stays missing. */
export function capped<T extends number | undefined>(v: T, max: number): T {
  return (v === undefined ? v : Math.max(-max, Math.min(max, v as number))) as T;
}
