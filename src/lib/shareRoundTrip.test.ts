// Opens each calculator on a link, lets its effects settle and reads what it then writes back: the same thing a reload does.
// The components run with a small stand-in for React's hooks, so no DOM is needed and nothing below the calculator is rendered.
import { afterEach, describe, expect, it, vi } from "vitest";
import { HELD_KEYS } from "./heldFigures";
import { getCityDefaultsLocal, getCityDefaultsUsd } from "./internationalCityDefaults";

type Slot = Record<string, unknown>;
type Element = { type: unknown; props: Record<string, unknown> };

const react = vi.hoisted(() => {
  class Runtime {
    slots: Slot[] = [];
    index = 0;
    dirty = false;
    pending: (() => void)[] = [];
    tree: unknown;
    constructor(private component: (props: object) => unknown, private props: object) {}
    private slot(create: () => Slot): Slot {
      const at = this.index++;
      return (this.slots[at] ??= create());
    }
    private changed(a: unknown[] | undefined, b: unknown[] | undefined) {
      return !a || !b || a.length !== b.length || a.some((v, i) => !Object.is(v, b[i]));
    }
    useState(initial: unknown) {
      const s = this.slot(() => {
        const made: Slot = { value: typeof initial === "function" ? (initial as () => unknown)() : initial };
        made.set = (next: unknown) => {
          const value = typeof next === "function" ? (next as (v: unknown) => unknown)(made.value) : next;
          if (!Object.is(value, made.value)) {
            made.value = value;
            this.dirty = true;
          }
        };
        return made;
      });
      return [s.value, s.set];
    }
    useRef(initial: unknown) {
      return this.slot(() => ({ current: initial }));
    }
    useMemo(make: () => unknown, deps: unknown[]) {
      const s = this.slot(() => ({}));
      if (this.changed(s.deps as unknown[], deps)) Object.assign(s, { value: make(), deps });
      return s.value;
    }
    useEffect(effect: () => unknown, deps?: unknown[]) {
      const s = this.slot(() => ({}));
      if (!s.ran || this.changed(s.deps as unknown[], deps)) {
        Object.assign(s, { ran: true, deps });
        this.pending.push(() => void effect());
      }
    }
    /** Renders until no effect changes any state. */
    settle() {
      for (let pass = 0; pass < 30; pass++) {
        this.index = 0;
        this.dirty = false;
        this.pending = [];
        react.current = this;
        this.tree = this.component(this.props);
        for (const run of this.pending) run();
        if (!this.dirty) return this;
      }
      throw new Error("the calculator never settled");
    }
  }
  return { Runtime, current: null as unknown as InstanceType<typeof Runtime> };
});

vi.mock("react", async (load) => {
  const actual = await load<Record<string, unknown>>();
  const hooks = {
    useState: (v: unknown) => react.current.useState(v),
    useRef: (v: unknown) => react.current.useRef(v),
    useMemo: (f: () => unknown, d: unknown[]) => react.current.useMemo(f, d),
    useCallback: (f: unknown, d: unknown[]) => react.current.useMemo(() => f, d),
    useEffect: (f: () => unknown, d?: unknown[]) => react.current.useEffect(f, d),
    useLayoutEffect: (f: () => unknown, d?: unknown[]) => react.current.useEffect(f, d),
    useSyncExternalStore: (_: unknown, snapshot: () => unknown) => snapshot(),
    useId: () => "id",
    useContext: () => undefined,
  };
  return { ...actual, ...hooks, default: { ...(actual.default as object), ...hooks } };
});
// The PDF library inspects the browser as it loads, and nothing here exports a file.
vi.mock("./pdfExport", () => ({ downloadPdfReport() {} }));
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push() {}, replace() {} }), useSearchParams: () => new URLSearchParams() }));

function browser(address: string) {
  const url = new URL(address, "https://example.test");
  const location = { href: url.href, pathname: url.pathname, search: url.search, hash: "", origin: url.origin, assign() {} };
  const history = {
    state: null as unknown,
    writes: 0,
    replaceState(state: unknown, _title: string, next?: string) {
      this.state = state;
      this.writes++;
      if (next === undefined) return;
      const to = new URL(next, location.href);
      Object.assign(location, { href: to.href, pathname: to.pathname, search: to.search });
    },
  };
  const storage = () => ({ getItem: () => null, setItem() {}, removeItem() {} });
  const nothing = () => {};
  vi.stubGlobal("window", { location, history, sessionStorage: storage(), localStorage: storage(), addEventListener: nothing, removeEventListener: nothing, matchMedia: () => ({ matches: false, addEventListener: nothing, removeEventListener: nothing }), setTimeout: () => 0, clearTimeout: nothing, scrollTo: nothing, innerWidth: 1200 });
  vi.stubGlobal("document", { addEventListener: nothing, removeEventListener: nothing, getElementById: () => null, querySelector: () => null });
  return { location, history };
}

/** Opens a calculator at a query string. Returns what the page address and its history entry then hold. */
async function open(name: string, query: string) {
  const page = browser(`/calculator?${query}`);
  let component = (await import(`../components/${name}.tsx`)).default as (props: object) => unknown;
  let props: object = {};
  // Europe and South America read the address in a wrapper and hand it to the calculator proper.
  if (name === "EuropeRelocationCalculator" || name === "SouthAmericaRelocationCalculator") {
    react.current = new react.Runtime(component, {});
    const inner = component({}) as Element;
    component = inner.type as typeof component;
    props = inner.props;
  }
  const runtime = new react.Runtime(component, props).settle();
  const read = () => {
    const params = new URLSearchParams(page.location.search);
    const held = (page.history.state as { rbnHeld?: Record<string, string> } | null)?.rbnHeld ?? {};
    for (const [key, value] of Object.entries(held)) params.set(key, value);
    return params;
  };
  return { runtime, page, read };
}

function find(node: unknown, match: (e: Element) => boolean): Element | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = find(child, match);
      if (found) return found;
    }
    return undefined;
  }
  const element = node as Element | null;
  if (!element || typeof element !== "object" || !element.props) return undefined;
  return match(element) ? element : find(element.props.children, match);
}

const words = (list: string) => list.split(" ");
const LIVING = "rent deposit firstRent lastRent groceries utilities transport healthcare visa flight shipping tempStay admin furniture emergency";
const REGIONAL = words(`salary retirement adults children savings buyDown buyRate buyTerm ${LIVING}`);

/** [calculator, choices that differ from the starting ones, fields that start filled in and are shown under those choices] */
const CASES: [string, string, string[]][] = [
  ["RothConversionCalculator", "filing=married", words("amount income retRate years return inflation")],
  ["RmdCalculator", "filing=married", words("age balance return")],
  ["HsaCalculator", "filing=married", words("age yourContrib employerContrib balance income return years")],
  ["RetirementCalculator", "filing=married&view=montecarlo&risk=custom", words("age retire savings monthly return inflation vol")],
  ["RetirementWithdrawalCalculator", "filing=married&mode=howLong&view=montecarlo&risk=custom", words("balance withdrawal age return inflation vol")],
  ["RetirementWithdrawalCalculator", "filing=married&mode=howLong&basis=aftertax", words("spend")],
  ["RetirementWithdrawalCalculator", "filing=married&mode=safeAmount&success=0&view=average", words("horizon")],
  ["Retirement401kCalculator", "filing=married&view=montecarlo&risk=custom", words("salary your match cap balance age retire return inflation vol")],
  ["InvestmentCalculator", "real=1&view=montecarlo&risk=custom", words("initial monthly return years inflation vol")],
  ["PaycheckCalculator", "filing=married", words("salary k401")],
  ["PaycheckCalculator", "type=hourly&filing=married", words("rate hours")],
  ["FederalTaxCalculator", "filing=married", words("income")],
  ["RentVsBuyCalculator", "price=123456", words("down rate term ptax hinsm hoa maint closing appr sell taxben rent rentgrow rins inv years")],
  ["RentVsBuyCalculator", "rent=1234", words("price")],
  ["HousingAffordabilityCalculator", "mode=buy", words("income debts down rate term tax insurance hoa")],
  ["CompareCitiesCalculator", "region=us&mode=buy&filing=married", words("income k401 down rate term tax homeIns hoa pmi")],
  ["CompareCitiesCalculator", "region=us&mode=rent&filing=married", words("rentersIns parking")],
  ["CompareCitiesCalculator", "region=europe&intlHousingMode=buy&filing=married", words("intlDown intlRate intlTerm")],
  ["Calculator", "mode=buy&filing=married&typed=rent,home,tax", words("salary k401 homePrice downPct ratePct termYears propertyTaxPct homeInsMonthly hoaMonthly pmiAnnualPct rentMonthly rentersInsMonthly parkingMonthly")],
  ["AsiaRelocationCalculator", "filing=married&housingMode=buy&toCountry=TH&toCityCode=TH-BKK", REGIONAL],
  ["CaribbeanRelocationCalculator", "filing=married&housingMode=buy&toCountry=DO", [...REGIONAL, "carCost"]],
  ["InternationalRelocationCalculator", "filing=married&housingMode=buy&toCountry=PT&toCityCode=PT-LIS", [...REGIONAL, "carCost"]],
  ["EuropeRelocationCalculator", "filing=married&housingMode=buy&toCountry=PT&toCityCode=PT-LIS", [...REGIONAL, "carCost"]],
  ["SouthAmericaRelocationCalculator", "scenarioVersion=2&filing=married&housingMode=buy&toCountry=CO&toCityCode=CO-MDE", [...REGIONAL, "carCost"]],
];

afterEach(() => vi.unstubAllGlobals());

describe("reopening a calculator from its own address", () => {
  it.each(CASES)("%s keeps cleared fields cleared (%s)", { timeout: 30_000 }, async (name, choices, keys) => {
    const { read, page } = await open(name, `${choices}&${keys.map((k) => `${k}=`).join("&")}`);
    expect(page.history.writes).toBeGreaterThan(0);
    const written = read();
    expect(Object.fromEntries(keys.map((k) => [k, written.get(k)]))).toEqual(Object.fromEntries(keys.map((k) => [k, ""])));
    const address = new URLSearchParams(page.location.search);
    expect(HELD_KEYS.filter((k) => address.has(k))).toEqual([]);
  });
});

describe("a link's own relocation figures", () => {
  const figures = words(LIVING);
  const link = (choices: string, keys: string[]) => `${choices}&${keys.map((k, i) => `${k}=${4000 + i}`).join("&")}`;
  const expected = (keys: string[]) => Object.fromEntries(keys.map((k, i) => [k, String(4000 + i)]));
  const picked = (params: URLSearchParams, keys: string[]) => Object.fromEntries(keys.map((k) => [k, params.get(k)]));

  it.each([
    ["AsiaRelocationCalculator", "toCountry=JP&toCityCode=JP-TYO"],
    ["AsiaRelocationCalculator", "toCountry=JP"],
    ["CaribbeanRelocationCalculator", "toCountry=DO"],
    ["CaribbeanRelocationCalculator", "toCountry=JM&filing=married"],
    ["InternationalRelocationCalculator", "toCountry=PT&toCityCode=PT-LIS"],
    ["InternationalRelocationCalculator", "toCountry=ES"],
  ])("%s is not replaced by the destination's estimates (%s)", { timeout: 30_000 }, async (name, choices) => {
    const { read } = await open(name, link(choices, figures));
    expect(picked(read(), figures)).toEqual(expected(figures));
  });

  it("keeps the answers a Caribbean link carries when it also changes country", async () => {
    const answers = JSON.stringify({ usTaxStatus: "no" });
    const { read } = await open("CaribbeanRelocationCalculator", `toCountry=JM&mode=retired&answers=${encodeURIComponent(answers)}`);
    expect(read().get("answers")).toBe(answers);
  });

  const choose = (runtime: InstanceType<typeof react.Runtime>, from: string, to: string) => {
    const select = find(runtime.tree, (e) => e.type === "select" && e.props.value === from)!;
    (select.props.onChange as (e: unknown) => void)({ target: { value: to } });
    runtime.settle();
  };

  it("still loads Asia estimates when another country and city are chosen afterwards", { timeout: 30_000 }, async () => {
    const { runtime, read } = await open("AsiaRelocationCalculator", link("toCountry=TH&toCityCode=TH-BKK", figures));
    choose(runtime, "TH", "JP");
    if (read().get("toCityCode") !== "JP-TYO") choose(runtime, read().get("toCityCode")!, "JP-TYO");
    expect(read().get("rent")).toBe(String(getCityDefaultsUsd("JP-TYO")!.monthlyDefaults.rent));
  });

  it("loads Asia estimates again on returning from a city that has none", { timeout: 30_000 }, async () => {
    const { runtime, read } = await open("AsiaRelocationCalculator", link("toCountry=TH&toCityCode=TH-BKK", figures));
    expect(getCityDefaultsUsd("TH-CNX")).toBeNull();
    choose(runtime, "TH-BKK", "TH-CNX");
    expect(picked(read(), figures)).toEqual(expected(figures));
    choose(runtime, "TH-CNX", "TH-BKK");
    expect(read().get("rent")).toBe(String(getCityDefaultsUsd("TH-BKK")!.monthlyDefaults.rent));
  });

  it("still loads International estimates when another city is chosen afterwards", { timeout: 30_000 }, async () => {
    const { runtime, read } = await open("InternationalRelocationCalculator", link("toCountry=PT&toCityCode=PT-LIS", figures));
    choose(runtime, "PT-LIS", "PT-OPO");
    expect(read().get("rent")).toBe(String(getCityDefaultsLocal("PT-OPO")!.monthlyDefaults.rent));
  });
});

describe("the Asia note about a city without estimates", () => {
  type Runtime = InstanceType<typeof react.Runtime>;
  const note = (runtime: Runtime) => find(runtime.tree, (e) => String(e.props.children).startsWith("There are no estimates"))?.props.children as string | undefined;
  const choose = (runtime: Runtime, from: string, to: string) => {
    const select = find(runtime.tree, (e) => e.type === "select" && e.props.value === from)!;
    (select.props.onChange as (e: unknown) => void)({ target: { value: to } });
    runtime.settle();
  };
  const asia = async (query: string) => (await open("AsiaRelocationCalculator", query)).runtime;

  it("names the city the figures came from, and goes away with a city that has estimates", { timeout: 30_000 }, async () => {
    const runtime = await asia("toCountry=TH&toCityCode=TH-BKK");
    expect(note(runtime)).toBeUndefined();
    choose(runtime, "TH-BKK", "TH-CNX");
    expect(note(runtime)).toContain("no estimates for Chiang Mai");
    expect(note(runtime)).toContain("still the estimates for Bangkok");
    choose(runtime, "TH-CNX", "TH-BKK");
    expect(note(runtime)).toBeUndefined();
  });

  it("still names it after a change to a country where no city has estimates", { timeout: 30_000 }, async () => {
    const runtime = await asia("toCountry=TH&toCityCode=TH-BKK");
    choose(runtime, "TH", "AU");
    expect(note(runtime)).toContain("no estimates for Adelaide");
    expect(note(runtime)).toContain("still the estimates for Bangkok");
  });

  it.each([
    ["a link opens on such a city", "toCountry=TH&toCityCode=TH-CNX", undefined],
    ["a link's own figures were in the form", "toCountry=TH&toCityCode=TH-BKK&rent=4321", "TH-BKK"],
  ])("credits no city when %s", { timeout: 30_000 }, async (_case, query, from) => {
    const runtime = await asia(query);
    if (from) choose(runtime, from, "TH-CNX");
    expect(note(runtime)).toContain("aren't specific to it");
  });

  it("credits no city after Reset fills in country-wide figures", { timeout: 30_000 }, async () => {
    const runtime = await asia("toCountry=TH&toCityCode=TH-BKK");
    choose(runtime, "TH-BKK", "TH-CNX");
    const reset = find(runtime.tree, (e) => e.type === "button" && e.props.title === "Clear all fields")!;
    (reset.props.onClick as () => void)();
    runtime.settle();
    expect(note(runtime)).toContain("aren't specific to it");
  });
});

describe("the household relocation calculator's shared link", () => {
  const share = async (query: string, edit?: (runtime: InstanceType<typeof react.Runtime>) => void) => {
    let copied = "";
    vi.stubGlobal("navigator", { clipboard: { writeText: async (url: string) => void (copied = url) } });
    const { runtime } = await open("RelocationIncomeCalculator", `income1=100000&${query}`);
    // The share button appears with the results.
    const calculate = find(runtime.tree, (e) => e.type === "button" && String(e.props.children).includes("See if this move works"))!;
    (calculate.props.onClick as () => void)();
    runtime.settle();
    edit?.(runtime);
    const button = find(runtime.tree, (e) => e.type === "button" && (e.props.onClick as { name?: string } | undefined)?.name === "handleSave")!;
    await (button.props.onClick as () => Promise<void>)();
    return new URL(copied).searchParams;
  };

  it("restores every field the sender cleared", async () => {
    const keys = words("k401Pct1 k401Pct2 monthlyRent rentersInsurance homePrice downPct mortgageRate termYears hoa movingTruck securityDeposit furnitureBudget miscMoving leaseBreak overlapMonths moveFees curHousing curLiving");
    const out = await share(`targetState=tx&targetCityId=austin-tx&typed=rent,home,deposit,curHousing,curLiving&${keys.map((k) => `${k}=`).join("&")}`);
    expect(Object.fromEntries(keys.map((k) => [k, out.get(k)]))).toEqual(Object.fromEntries(keys.map((k) => [k, ""])));
  });

  it("keeps the sender's own rent and home price for a city other than the starting one", async () => {
    const out = await share("targetState=tx&targetCityId=austin-tx&typed=rent,home&monthlyRent=4321&homePrice=765000");
    expect([out.get("monthlyRent"), out.get("homePrice")]).toEqual(["4321", "765000"]);
  });

  const COSTS = words("groceries utilities transportation healthcare childcare miscellaneous");
  const sent = `targetState=tx&targetCityId=austin-tx&typed=costs&${COSTS.map((k, i) => `${k}=${700 + i}`).join("&")}`;
  const costsIn = (out: URLSearchParams) => COSTS.map((k) => out.get(k));
  const type = (runtime: InstanceType<typeof react.Runtime>, id: string, value: string) => {
    const input = find(runtime.tree, (e) => e.props.id === id)!;
    (input.props.onChange as (e: unknown) => void)({ target: { value } });
    runtime.settle();
  };

  /** The living costs the form shows. */
  const shown = (runtime: InstanceType<typeof react.Runtime>) => COSTS.map((k) => String(find(runtime.tree, (e) => e.props.id === `in-cost-${k}`)!.props.value));

  it("shows and keeps the sender's own living costs", async () => {
    let screen: string[] = [];
    const out = await share(sent, (runtime) => void (screen = shown(runtime)));
    expect(screen).toEqual(["700", "701", "702", "703", "704", "705"]);
    expect(costsIn(out)).toEqual(["700", "701", "702", "703", "704", "705"]);
    expect(out.get("typed")).toBe("costs");
  });

  it("carries a living cost the sender types, with the rest of the costs on screen", async () => {
    const out = await share("targetState=tx&targetCityId=austin-tx", (runtime) => type(runtime, "in-cost-groceries", "999"));
    expect(out.get("groceries")).toBe("999");
    expect(COSTS.filter((k) => !out.get(k))).toEqual([]);
    let screen: string[] = [];
    await share(out.toString(), (runtime) => void (screen = shown(runtime)));
    expect(screen).toEqual(costsIn(out));
  });

  it("leaves estimated living costs out of the link", async () => {
    expect(costsIn(await share("targetState=tx&targetCityId=austin-tx"))).toEqual(COSTS.map(() => null));
  });

  it("drops a link's living costs once another target city is chosen", async () => {
    const out = await share(sent, (runtime) => {
      const select = find(runtime.tree, (e) => e.type === "select" && e.props.value === "austin-tx")!;
      (select.props.onChange as (e: unknown) => void)({ target: { value: "nyc-ny" } });
      runtime.settle();
      expect(find(runtime.tree, (e) => e.props.id === "in-cost-groceries")!.props.value).not.toBe(700);
    });
    expect(costsIn(out)).toEqual(COSTS.map(() => null));
  });
});
