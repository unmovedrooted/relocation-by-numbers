import { SHORTLIST_STORAGE_KEY } from "./jobShortlist";
import { SCENARIOS_STORAGE_KEY } from "./savedScenarios";

/**
 * "My Relocation Plan": the latest result a visitor chose to keep from each decision calculator, and what they add up to.
 *
 * Everything is kept in the visitor's own browser. Each calculator contributes a short summary and a few numbers; nothing is
 * recalculated here, so a summary is only as current as the day it was added.
 */
export const PLAN_STORAGE_KEY = "rbn-relocation-plan-v1";

/** Everything the site keeps in a visitor's browser: this plan, kept job offers and saved scenarios. */
export const SAVED_DATA_KEYS: readonly string[] = [PLAN_STORAGE_KEY, SHORTLIST_STORAGE_KEY, SCENARIOS_STORAGE_KEY];

export const PLAN_KEYS = ["job", "move", "closing", "fixer"] as const;
export type PlanKey = (typeof PLAN_KEYS)[number];

export const PLAN_SECTIONS: Record<PlanKey, { name: string; path: string }> = {
  job: { name: "Job offer", path: "/job-offer-calculator" },
  move: { name: "The move", path: "/moving-cost-calculator" },
  closing: { name: "Buying a home", path: "/closing-costs-calculator" },
  fixer: { name: "Fixer-upper", path: "/fixer-upper-calculator" },
};

export type PlanEntry = {
  key: PlanKey;
  headline: string;
  figures: { label: string; value: string }[];
  /** Cash this step takes up front. */
  cashNeeded?: number;
  /** One-time money this step brings in, after tax. */
  cashIn?: number;
  /** Change in money to spend each month. */
  monthlyChange?: number;
  /** The move: what it costs, without refundable deposits. The job offer: the moving cost it assumed. */
  movingCost?: number;
  /** Where things are, so the next calculator can start from them. */
  fromCity?: string;
  toCity?: string;
  salary?: number;
  /** Path and query that reopens the calculator with these inputs. */
  url: string;
  savedOn: string;
};

export type Plan = Partial<Record<PlanKey, PlanEntry>>;

const finite = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const cityId = (v: unknown) => (typeof v === "string" && /^[a-z0-9-]{2,60}$/.test(v) ? v : undefined);

/** Reads a stored plan defensively: anything that does not look like an entry is dropped. */
export function parsePlan(raw: string | null): Plan {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== "object") return {};
  const out: Plan = {};
  for (const key of PLAN_KEYS) {
    const e = (data as Record<string, unknown>)[key] as Record<string, unknown> | undefined;
    if (!e || typeof e !== "object") continue;
    const url = text(e.url, 4_000);
    // Only a path on this site, for the matching calculator, may be reopened.
    if (url !== PLAN_SECTIONS[key].path && !url.startsWith(`${PLAN_SECTIONS[key].path}?`)) continue;
    const figures = Array.isArray(e.figures)
      ? e.figures.slice(0, 8).map((f) => ({ label: text((f as { label?: unknown })?.label, 80), value: text((f as { value?: unknown })?.value, 80) })).filter((f) => f.label)
      : [];
    out[key] = {
      key, url, figures, headline: text(e.headline, 400), savedOn: text(e.savedOn, 10),
      cashNeeded: finite(e.cashNeeded), cashIn: finite(e.cashIn), monthlyChange: finite(e.monthlyChange), movingCost: finite(e.movingCost),
      fromCity: cityId(e.fromCity), toCity: cityId(e.toCity), salary: finite(e.salary),
    };
  }
  return out;
}

export type PlanTotals = Readonly<{
  /** Moving cash plus the home purchase or the fixer-upper. */
  cashNeeded: number;
  cashIn: number;
  /** Cash needed less one-time money; negative when the money coming in is larger. */
  netCash: number;
  monthlyChange: number | null;
  /** Which home plan the total uses; null when neither is saved. */
  home: "closing" | "fixer" | null;
  /** True when both a purchase and a fixer-upper are saved, so only one is counted. */
  twoHomes: boolean;
  parts: { label: string; amount: number }[];
}>;

export function planTotals(plan: Plan): PlanTotals {
  const home = plan.closing?.cashNeeded !== undefined ? "closing" : plan.fixer?.cashNeeded !== undefined ? "fixer" : null;
  const parts: { label: string; amount: number }[] = [];
  if (plan.move?.cashNeeded !== undefined) parts.push({ label: "Cash for the move", amount: plan.move.cashNeeded });
  if (home) parts.push({ label: home === "closing" ? "Cash still to bring for the home" : "Cash for the fixer-upper, with its project reserve", amount: plan[home]!.cashNeeded! });
  const cashNeeded = parts.reduce((s, p) => s + p.amount, 0);
  const cashIn = plan.job?.cashIn ?? 0;
  if (cashIn > 0) parts.push({ label: "Signing bonus and relocation money, after tax", amount: -cashIn });
  return { cashNeeded, cashIn, netCash: cashNeeded - cashIn, monthlyChange: plan.job?.monthlyChange ?? null, home, twoHomes: plan.closing?.cashNeeded !== undefined && plan.fixer?.cashNeeded !== undefined, parts };
}

const CITY_PLACES: Record<string, string> = { "nyc-ny": "nyc", "philadelphia-pa": "phl", "pittsburgh-pa": "pa-pit", "chicago-il": "il-chicago" };
const stateOfCity = (id: string) => /-([a-z]{2})$/.exec(id)?.[1] ?? "";

const moveCost = (plan: Plan) => plan.move?.movingCost ?? plan.move?.cashNeeded;

export type MovingMismatch = Readonly<{ assumed: number; estimate: number; url: string }>;

/** The job offer was worked out with a different moving cost from the saved move estimate; null when they agree or either is missing. */
export function movingMismatch(plan: Plan): MovingMismatch | null {
  const assumed = plan.job?.movingCost;
  const estimate = moveCost(plan);
  if (assumed === undefined || estimate === undefined || Math.abs(assumed - estimate) < 100) return null;
  const [path, query = ""] = plan.job!.url.split("?");
  const qs = new URLSearchParams(query);
  qs.set("moving", String(Math.round(estimate)));
  return { assumed, estimate, url: `${path}?${qs}` };
}

/** Links that start the next calculator from what the plan already knows. */
export function nextStepLink(key: PlanKey, plan: Plan): string {
  const known = plan.job ?? plan.move;
  const from = known?.fromCity;
  const to = known?.toCity;
  const qs = new URLSearchParams();
  if (key === "move") {
    if (from) qs.set("fromCity", from);
    if (to) qs.set("toCity", to);
    if (plan.job?.salary) qs.set("salary", String(Math.round(plan.job.salary)));
  } else if (key === "job") {
    if (from) qs.set("c_city", from);
    if (to) qs.set("o_city", to);
    const moving = moveCost(plan);
    if (moving !== undefined) qs.set("moving", String(Math.round(moving)));
  } else if (to) {
    if (key === "closing") {
      qs.set("role", "buyer");
      qs.set("place", CITY_PLACES[to] ?? stateOfCity(to));
    } else qs.set("loc", to === "nyc-ny" ? "nyc" : stateOfCity(to));
  }
  const query = qs.toString();
  return query ? `${PLAN_SECTIONS[key].path}?${query}` : PLAN_SECTIONS[key].path;
}
