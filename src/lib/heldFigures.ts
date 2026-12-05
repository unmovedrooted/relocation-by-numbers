/**
 * Money the visitor holds (savings, account balances, net worth) stays out of the page address, which web servers, browser
 * history and advertising scripts can record, and which travels with a shared link. The figures are kept with this tab's
 * history entry instead, so a reload or Back keeps them. A saved scenario stores them in this browser and hands them to the
 * calculator when it is reopened. Older links that still carry them are read, then the address is rewritten without them.
 */
export const HELD_KEYS: readonly string[] = ["savings", "balance", "initial", "netWorth"];

export type Held = Record<string, string>;

const STATE_KEY = "rbnHeld";
export const HANDOFF_KEY = "rbn:handoff";

export function parseHeld(raw: unknown): Held {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === "string"));
}

/** Moves any held figures out of an address's query. Figures already in `held` win over ones in the address. */
export function splitAddress(url: string, held: Held = {}): { url: string; held: Held } {
  const hashAt = url.indexOf("#");
  const hash = hashAt < 0 ? "" : url.slice(hashAt);
  const bare = hashAt < 0 ? url : url.slice(0, hashAt);
  const queryAt = bare.indexOf("?");
  if (queryAt < 0) return { url, held };
  const params = new URLSearchParams(bare.slice(queryAt + 1));
  const found: Held = {};
  for (const key of HELD_KEYS) {
    const value = params.get(key);
    if (value === null) continue;
    found[key] = value;
    params.delete(key);
  }
  if (Object.keys(found).length === 0) return { url, held };
  const query = params.toString();
  return { url: `${bare.slice(0, queryAt)}${query ? `?${query}` : ""}${hash}`, held: { ...found, ...held } };
}

function waitingHandoff(): Held | null {
  try {
    const raw = window.sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { url?: unknown; held?: unknown };
    return parsed.url === window.location.pathname + window.location.search ? parseHeld(parsed.held) : null;
  } catch {
    return null;
  }
}

function clearHandoff(): void {
  try {
    window.sessionStorage.removeItem(HANDOFF_KEY);
  } catch {
    // Storage unavailable: there is nothing waiting to clear.
  }
}

/** The held figures for the page now open. Reading changes nothing. */
export function readHeld(): Held {
  if (typeof window === "undefined") return {};
  return waitingHandoff() ?? parseHeld((window.history.state as Record<string, unknown> | null)?.[STATE_KEY]);
}

/** The page's inputs: the address, plus the held figures that are not in it. */
export function readAddress(): URLSearchParams {
  if (typeof window === "undefined") return new URLSearchParams();
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(readHeld())) params.set(key, value);
  return params;
}

/** Writes the inputs back: held figures go with the history entry, everything else into the address. */
export function writeAddress(params: URLSearchParams): void {
  if (typeof window === "undefined") return;
  const query = params.toString();
  const split = splitAddress(`${window.location.pathname}${query ? `?${query}` : ""}`);
  // A fresh object (not the current state), so Next.js sees the new address.
  window.history.replaceState(Object.keys(split.held).length ? { [STATE_KEY]: split.held } : null, "", split.url);
  clearHandoff();
}

/** For a page that reads handed-over figures once and never writes its address: keeps them with this history entry. */
export function adoptHeld(): Held {
  if (typeof window === "undefined") return {};
  const held = readHeld();
  if (Object.keys(held).length) {
    window.history.replaceState({ ...(window.history.state as object | null), [STATE_KEY]: held }, "", window.location.href);
    clearHandoff();
  }
  return held;
}

/** Opens a calculator and hands it figures that must not be in its address. */
export function openWithHeld(url: string, held: Held = {}): void {
  const split = splitAddress(url, held);
  if (Object.keys(split.held).length) {
    try {
      window.sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(split));
    } catch {
      // Storage unavailable: the page opens with its sample figure instead.
    }
  }
  window.location.assign(split.url);
}
