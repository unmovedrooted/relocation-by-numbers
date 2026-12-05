/**
 * Offers a visitor keeps to compare against the same current job. Only the form's text is stored, in the visitor's own browser;
 * everything is worked out again from what is on screen, so a changed salary now changes every row.
 */
export const SHORTLIST_STORAGE_KEY = "rbn-job-offers-v1";
export const SHORTLIST_LIMIT = 4;

export type KeptOffer = Readonly<{
  id: string;
  /** The offer card's fields. */
  job: Record<string, string>;
  /** Everything else that belongs to this offer rather than to the visitor. */
  terms: Record<string, string>;
}>;

const texts = (v: unknown): Record<string, string> | null => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  return Object.fromEntries(Object.entries(v).slice(0, 40).filter((e): e is [string, string] => typeof e[1] === "string").map(([k, x]) => [k.slice(0, 20), x.slice(0, 40)]));
};

/** Reads the stored list defensively: anything that does not look like a kept offer is dropped. */
export function parseShortlist(raw: string | null): KeptOffer[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: KeptOffer[] = [];
  for (const entry of data) {
    const job = texts((entry as { job?: unknown })?.job);
    const terms = texts((entry as { terms?: unknown })?.terms);
    const id = (entry as { id?: unknown })?.id;
    if (job && terms && typeof id === "string") out.push({ id: id.slice(0, 40), job, terms });
    if (out.length === SHORTLIST_LIMIT) break;
  }
  return out;
}

export const sameOffer = (a: Pick<KeptOffer, "job" | "terms">, b: Pick<KeptOffer, "job" | "terms">) => {
  const flat = (o: Pick<KeptOffer, "job" | "terms">) => JSON.stringify([o.job, o.terms].map((r) => Object.entries(r).filter(([, v]) => v !== "").sort(([x], [y]) => x.localeCompare(y))));
  return flat(a) === flat(b);
};
