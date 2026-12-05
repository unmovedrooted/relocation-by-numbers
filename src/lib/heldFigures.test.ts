import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { HANDOFF_KEY, HELD_KEYS, adoptHeld, openWithHeld, readAddress, readHeld, splitAddress, writeAddress } from "./heldFigures";
import { saveScenario } from "./savedScenarios";

/** A browser small enough to follow where each figure goes. */
function browser(address: string) {
  const store = () => {
    const map = new Map<string, string>();
    return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
  };
  const location = { pathname: "", search: "", hash: "", href: "", assign: (url: string) => go(url) };
  const history = {
    state: null as unknown,
    replaceState(state: unknown, _title: string, url: string) { history.state = state; set(url); },
  };
  function set(url: string) {
    const u = new URL(url, "https://example.com");
    Object.assign(location, { pathname: u.pathname, search: u.search, hash: u.hash, href: u.href });
  }
  /** A new navigation: a fresh history entry with no state. */
  function go(url: string) { history.state = null; set(url); }
  go(address);
  vi.stubGlobal("window", { location, history, sessionStorage: store(), localStorage: store() });
  return { location, history, go };
}

afterEach(() => vi.unstubAllGlobals());

describe("splitAddress", () => {
  it("moves held figures out of the query and keeps the rest", () => {
    expect(splitAddress("/hsa-calculator?age=40&balance=61000&state=tx")).toEqual({ url: "/hsa-calculator?age=40&state=tx", held: { balance: "61000" } });
    expect(splitAddress("/?netWorth=900000")).toEqual({ url: "/", held: { netWorth: "900000" } });
  });

  it("lets figures already held win over an older address", () => {
    expect(splitAddress("/x?savings=1&a=2", { savings: "7" }).held).toEqual({ savings: "7" });
  });

  it("leaves an address without them exactly as written", () => {
    const url = "/job-offer-calculator?c_city=austin-tx&x=a%20b#top";
    expect(splitAddress(url)).toEqual({ url, held: {} });
  });
});

describe("a calculator's address", () => {
  let tab: ReturnType<typeof browser>;
  beforeEach(() => { tab = browser("/retirement-calculator"); });

  it("never receives a held figure, and still gives it back after a reload", () => {
    writeAddress(new URLSearchParams({ age: "40", savings: "123456" }));
    expect(tab.location.search).toBe("?age=40");
    expect(readAddress().get("savings")).toBe("123456");
    expect(readAddress().get("age")).toBe("40");
  });

  it("reads an older link that still carries the figure, then rewrites it", () => {
    tab.go("/retirement-calculator?age=40&savings=123456");
    const read = readAddress();
    expect(read.get("savings")).toBe("123456");
    writeAddress(read);
    expect(tab.location.search).toBe("?age=40");
    expect(readHeld()).toEqual({ savings: "123456" });
  });

  it("starts clean on a new visit", () => {
    writeAddress(new URLSearchParams({ savings: "123456" }));
    tab.go("/retirement-calculator");
    expect(readAddress().get("savings")).toBeNull();
  });
});

describe("handing figures to another page", () => {
  it("opens an address without them and delivers them on arrival", () => {
    const tab = browser("/my-scenarios");
    openWithHeld("/hsa-calculator?age=40", { balance: "61000" });
    expect(tab.location.search).toBe("?age=40");
    expect(readAddress().get("balance")).toBe("61000");
    // Reading twice (React runs mount effects twice in development) gives the same answer.
    expect(readAddress().get("balance")).toBe("61000");
    writeAddress(readAddress());
    expect(window.sessionStorage.getItem(HANDOFF_KEY)).toBeNull();
    expect(readHeld()).toEqual({ balance: "61000" });
  });

  it("does not hand figures to a different page", () => {
    const tab = browser("/my-scenarios");
    openWithHeld("/hsa-calculator?age=40", { balance: "61000" });
    tab.go("/rmd-calculator?age=75");
    expect(readHeld()).toEqual({});
  });

  it("keeps a one-time handoff through a reload for a page that never writes its address", () => {
    browser("/retirement-withdrawal-calculator");
    openWithHeld("/complete-retirement-plan", { scenario: "#s=abc" });
    expect(adoptHeld()).toEqual({ scenario: "#s=abc" });
    expect(window.sessionStorage.getItem(HANDOFF_KEY)).toBeNull();
    expect(adoptHeld()).toEqual({ scenario: "#s=abc" });
  });
});

describe("saved scenarios", () => {
  it("store held figures beside the address, not in it", () => {
    browser("/investment-calculator");
    const saved = saveScenario({ label: "Test", url: "/investment-calculator?years=10&initial=55000" });
    expect(saved.url).toBe("/investment-calculator?years=10");
    expect(saved.held).toEqual({ initial: "55000" });
  });
});

describe("calculators", () => {
  const dir = join(__dirname, "../components");
  const writers = [...readdirSync(dir).filter((f) => f.endsWith(".tsx")).map((f) => join(dir, f)), join(__dirname, "europeCalculatorState.ts")]
    .filter((path) => {
      const source = readFileSync(path, "utf8");
      // A file that builds an address and puts a held key into it (plain form fields called set("savings", ...) build none).
      return source.includes("new URLSearchParams") && HELD_KEYS.some((k) => new RegExp(`(\\.set\\(|\\bset\\(|\\bsetShared\\(\\w+, )"${k}",`).test(source));
    })
    .filter((path) => !path.endsWith("europeCalculatorState.ts"));

  it("hand a projected balance to the next calculator beside its address", () => {
    const source = readFileSync(join(dir, "RetirementCalculator.tsx"), "utf8");
    expect(source).toContain("href={splitAddress(withdrawalHref).url}");
    expect(source).toContain("openWithHeld(withdrawalHref)");
    expect(source).not.toContain("href={withdrawalHref}");
  });

  it("that put a held figure in their inputs all write the address through writeAddress", () => {
    expect(writers.length).toBeGreaterThanOrEqual(10);
    for (const path of writers) {
      const source = readFileSync(path, "utf8");
      expect(source, path).toContain("writeAddress(params)");
      expect(source, path).not.toContain("history.replaceState");
    }
  });
});
