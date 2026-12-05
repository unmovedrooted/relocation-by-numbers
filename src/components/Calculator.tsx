"use client";

import AssumptionsCard from "./AssumptionsCard";
import ChangeNote from "./ChangeNote";
import { useChangeNote } from "@/lib/useChangeNote";
import { useEffect, useMemo, useRef, useState } from "react";
import { readAddress, writeAddress } from "../lib/heldFigures";
import HeldHint from "./HeldHint";
import ExampleResultsNotice from "./ExampleResultsNotice";
import MobileResultBar from "./MobileResultBar";
import { STATES, type StateCode } from "../lib/states";
import { citiesForState, cityOptionLabel, findCity } from "../lib/cities";
import { isAllowedCompareRoute } from "../lib/compare";
import {
  estimateNetAnnual,
  estimateNetBreakdown,
  type TaxBreakdown,
} from "../lib/wageTax";
import type { FilingStatus } from "../lib/tax";
import { monthlyHousingCost, estimatePmiMonthly } from "../lib/housing";
import { buildMortgageLink } from "../lib/mortgageLink";
import Link from "next/link";
import TaxAssumptionsNote from "./TaxAssumptionsNote";
import { downloadCsv, type CsvRow } from "../lib/csvExport";
import { downloadPdfReport, type PdfRow } from "../lib/pdfExport";
import SavedScenariosPanel from "./SavedScenariosPanel";
import MoveSummary from "./MoveSummary";
import { compareMove, type Item, type OneTimeCosts } from "../lib/relocationMove";
import { setShared } from "../lib/shareParams";

/** Inputs the "enter yours" buttons in the move card can jump to on this page. */
const MOVE_IDS: Record<string, string> = {
  currentHousing: "in-curHousing", targetHousing: "in-rent", movers: "in-movers", travel: "in-travel", setup: "in-setup",
  leaseBreak: "in-leaseBreak", fees: "in-fees", refundableDeposit: "in-deposit",
};

type Mode = "rent" | "buy";

// ─── Verdict ───────────────────────────────────────────────────────────────
type VerdictLevel = "Comfortable" | "Manageable" | "Tight" | "Risky";

interface Verdict {
  level: VerdictLevel;
  barColor: string;
  barWidth: string;
  description: string;
  netWorthNote?: string;
}

function getVerdict(
  housingPct: number,
  trueLeftover: number,
  netToMonthly: number,
  netWorthN: number = 0,
  homePriceN: number = 0,
): Verdict {
  if (!netToMonthly || !Number.isFinite(housingPct)) {
    return {
      level: "Risky",
      barColor: "bg-rose-400",
      barWidth: "w-[20%]",
      description: "Add your salary and housing numbers to see a full assessment.",
    };
  }

  const leftoverPct = netToMonthly > 0 ? trueLeftover / netToMonthly : -1;

  let baseLevel: VerdictLevel;
  if (housingPct <= 28 && leftoverPct >= 0.3 && trueLeftover >= 1500) {
    baseLevel = "Comfortable";
  } else if (housingPct <= 36 && leftoverPct >= 0.15 && trueLeftover >= 800) {
    baseLevel = "Manageable";
  } else if (housingPct <= 45 && leftoverPct >= 0.0 && trueLeftover >= 0) {
    baseLevel = "Tight";
  } else {
    baseLevel = "Risky";
  }

  const LEVELS: VerdictLevel[] = ["Risky", "Tight", "Manageable", "Comfortable"];
  let level = baseLevel;
  let netWorthNote = "";

  if (netWorthN > 0 && homePriceN > 0) {
    const nwRatio = netWorthN / homePriceN;
    const currentIdx = LEVELS.indexOf(baseLevel);
    // Adjusted, more realistic thresholds
  if (nwRatio >= 2.5 && baseLevel !== "Comfortable") {
    level = LEVELS[Math.min(currentIdx + 2, 3)];
    netWorthNote = "Your strong net worth significantly cushions this move.";
  } else if (nwRatio >= 1.5 && baseLevel !== "Comfortable") {
    level = LEVELS[Math.min(currentIdx + 1, 3)];
    netWorthNote = "Your net worth provides meaningful financial cushion.";
  } else if (nwRatio >= 0.75 && baseLevel === "Tight") {
      level = "Manageable";
      netWorthNote = "Your net worth adds a buffer to a tight monthly cash flow.";
    }
  }

  const BASE_DESCRIPTIONS: Record<VerdictLevel, string> = {
    Comfortable: "This move looks financially healthy based on your inputs.",
    Manageable:  "Workable budget, but watch discretionary spending.",
    Tight:       "You'll feel the financial pressure month to month.",
    Risky:       "High likelihood of financial stress, revisit housing cost or salary.",
  };

  const STYLES: Record<VerdictLevel, Pick<Verdict, "barColor" | "barWidth">> = {
    Comfortable: { barColor: "bg-emerald-500", barWidth: "w-[90%]" },
    Manageable:  { barColor: "bg-yellow-400",  barWidth: "w-[68%]" },
    Tight:       { barColor: "bg-orange-400",  barWidth: "w-[44%]" },
    Risky:       { barColor: "bg-rose-500",    barWidth: "w-[22%]" },
  };

  return {
    level,
    ...STYLES[level],
    description: BASE_DESCRIPTIONS[level],
    netWorthNote,
  };
}

// ─── Helpers ────────────────────────────────────────────────────────────────
function money(n: number, digits: number = 0) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function findNeededSalary(
  targetAnnualNet: number,
  state: StateCode,
  filing: FilingStatus,
  k401Pct: number,
  cityId: string
): number {
  if (!Number.isFinite(targetAnnualNet) || targetAnnualNet <= 0) return 0;
  let lo = targetAnnualNet * 0.8;
  let hi = targetAnnualNet * 3.5;
  for (let i = 0; i < 6 && estimateNetAnnual({ grossAnnual: hi, state, filing, k401Pct, cityId }) < targetAnnualNet; i++) hi *= 2;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const net = estimateNetAnnual({ grossAnnual: mid, state, filing, k401Pct, cityId });
    if (net < targetAnnualNet) lo = mid;
    else hi = mid;
  }
  return Math.round((lo + hi) / 2 / 100) * 100;
}

// ─── COL types & utilities ──────────────────────────────────────────────────
type COL = {
  housing: number;
  groceries: number;
  utilities: number;
  transport: number;
  healthcare: number;
};

function hasCOL(value: unknown): value is { col: COL } {
  const x = value as { col?: Partial<Record<keyof COL, unknown>> } | null;
  return (
    !!x &&
    typeof x === "object" &&
    !!x.col &&
    typeof x.col.housing === "number" &&
    typeof x.col.groceries === "number" &&
    typeof x.col.utilities === "number" &&
    typeof x.col.transport === "number" &&
    typeof x.col.healthcare === "number"
  );
}

function colIndex(col: COL) {
  const w = {
    housing: 0.35,
    groceries: 0.15,
    utilities: 0.1,
    transport: 0.15,
    healthcare: 0.1,
  };
  return (
    col.housing * w.housing +
    col.groceries * w.groceries +
    col.utilities * w.utilities +
    col.transport * w.transport +
    col.healthcare * w.healthcare +
    1.0 * 0.15
  );
}

// ─── URL helpers ─────────────────────────────────────────────────────────────
function getQS() { return readAddress(); }

function setQS(params: URLSearchParams) { writeAddress(params); }

// ─── Props ───────────────────────────────────────────────────────────────────
type CalculatorProps = {
  monetization?: "home" | "state" | "compare";
  initialFromState?: StateCode;
  initialToState?: StateCode;
  initialFromCityId?: string;
  initialToCityId?: string;
};

// ─── Sub-component: Estimated Living Costs ──────────────────────────────────
function EstimatedLivingCosts({
  hasCOLData,
  estGroceries,
  estUtilities,
  estTransport,
  colGroceries, setColGroceries,
  colUtilities, setColUtilities,
  colTransport, setColTransport,
  colDining,    setColDining,
  colMisc,      setColMisc,
}: {
  hasCOLData: boolean;
  estGroceries: number | null;
  estUtilities: number | null;
  estTransport: number | null;
  colGroceries: string; setColGroceries: (v: string) => void;
  colUtilities: string; setColUtilities: (v: string) => void;
  colTransport: string; setColTransport: (v: string) => void;
  colDining:    string; setColDining:    (v: string) => void;
  colMisc:      string; setColMisc:      (v: string) => void;
}) {
  const fields: Array<{
    label: string;
    value: string;
    setter: (v: string) => void;
    est: number | null;
    defaultEst: number;
  }> = [
    { label: "Groceries",            value: colGroceries, setter: setColGroceries, est: estGroceries, defaultEst: 500 },
    { label: "Utilities",            value: colUtilities, setter: setColUtilities, est: estUtilities, defaultEst: 200 },
    { label: "Transportation",       value: colTransport, setter: setColTransport, est: estTransport, defaultEst: 300 },
    { label: "Dining out",           value: colDining,    setter: setColDining,    est: null,         defaultEst: 300 },
    { label: "Subscriptions & misc", value: colMisc,      setter: setColMisc,      est: null,         defaultEst: 200 },
  ];

  return (
    <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Estimated Living Costs (Target City)</div>
        {hasCOLData && (
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-blue-200 dark:bg-blue-950/30 dark:text-blue-300 dark:ring-blue-800">
            · City-level estimate
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map(({ label, value, setter, est, defaultEst }) => {
          const placeholder = est != null ? `~${Math.round(est)} est.` : `e.g. ${defaultEst}`;
          const showEstBadge = value === "" && est != null;
          return (
            <label key={label} className="text-sm">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                {label}
                {showEstBadge && (
                  <span className="rounded bg-amber-50 px-1 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:ring-amber-800">
                    est.
                  </span>
                )}
              </div>
              <input
                className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800 dark:placeholder:text-slate-500"
                type="number"
                value={value}
                onChange={(e) => setter(e.target.value)}
                placeholder={placeholder}
              />
            </label>
          );
        })}
      </div>

      <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        {hasCOLData
          ? "City estimates pre-filled where available. Edit any field to override."
          : "Enter your expected monthly costs in the target city."}
      </div>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────
/** The city a calculator starts on for a state: the one given, the usual default when the state is the default state, or the state's first listed city. */
function startCityFor(state: StateCode | undefined, defaultState: StateCode, defaultCity: string, given?: string): string {
  if (given) return given;
  if (!state || state === defaultState) return defaultCity;
  const cities = citiesForState(state);
  return (cities.find((c) => !String(c.id).startsWith("other-")) ?? cities[0])?.id ?? "";
}

// What each field holds before the visitor or a link changes it (the home price, property tax and rent start from the target city where known).
const STARTING = {
  salary: "150000", k401: "10", downPct: "20", ratePct: "6.5", termYears: "30", homeInsMonthly: "150", hoaMonthly: "0", pmiAnnualPct: "0", rentersInsMonthly: "20", parkingMonthly: "150", homePrice: "450000", propertyTaxPct: "1.0", rentMonthly: "2200",
};

export default function Calculator({
  initialFromState,
  initialToState,
  initialFromCityId,
  initialToCityId,
}: CalculatorProps) {
  // ── Core state ──────────────────────────────────────────────────────────
  const [mode, setMode] = useState<Mode>("rent");
  const hasMounted = useRef(false);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "shared" | "error">("idle");

  const [salary, setSalary] = useState<string>(STARTING.salary);
  const [filing, setFiling] = useState<FilingStatus>("single");
  const [k401Pct, setK401Pct] = useState<string>(STARTING.k401);

  const [fromState, setFromState] = useState<StateCode>(initialFromState ?? "ny");
  const [toState, setToState] = useState<StateCode>(initialToState ?? "nc");

  // Start in a city of the chosen state (a state page such as /move-to/tx must not start on a North Carolina city).
  const [fromCityId, setFromCityId] = useState<string>(startCityFor(initialFromState, "ny", "nyc-ny", initialFromCityId));
  const [toCityId, setToCityId] = useState<string>(startCityFor(initialToState, "nc", "raleigh-nc", initialToCityId));

  const [fromCityOther, setFromCityOther] = useState("");
  const [toCityOther, setToCityOther] = useState("");

  const [currentHousingMonthly, setCurrentHousingMonthly] = useState<string>("");

  // ── Move details (blank means the site estimates it) ─────────────────────
  const [currentSalary, setCurrentSalary] = useState<string>("");
  const [moversCost, setMoversCost] = useState<string>("");
  const [travelCost, setTravelCost] = useState<string>("");
  const [setupCost, setSetupCost] = useState<string>("");
  const [leaseBreakCost, setLeaseBreakCost] = useState<string>("");
  const [overlapMonths, setOverlapMonths] = useState<string>("");
  const [moveFeesCost, setMoveFeesCost] = useState<string>("");
  const [depositCost, setDepositCost] = useState<string>("");

  // Rent, home price and property tax start from the target city's Census figures until the user types their own.
  type TypedFlags = { rent?: boolean; home?: boolean; tax?: boolean };
  const typedRef = useRef<TypedFlags>({});
  const [typed, setTyped] = useState<TypedFlags>({});
  const markTyped = (k: keyof TypedFlags) => { typedRef.current = { ...typedRef.current, [k]: true }; setTyped(typedRef.current); };
  const clearTyped = () => { typedRef.current = {}; setTyped({}); };

  // ── Buy inputs ──────────────────────────────────────────────────────────
  // Start from the starting target city's Census figures right away, so the first answer already uses the defaults it keeps after loading.
  const startCity = findCity(toCityId);
  const [homePrice, setHomePrice] = useState<string>(startCity?.medianHomePrice ? String(startCity.medianHomePrice) : STARTING.homePrice);
  const [downPct, setDownPct] = useState<string>(STARTING.downPct);
  const [ratePct, setRatePct] = useState<string>(STARTING.ratePct);
  const [termYears, setTermYears] = useState<string>(STARTING.termYears);
  const [propertyTaxPct, setPropertyTaxPct] = useState<string>(startCity?.propertyTaxPct ? String(startCity.propertyTaxPct) : STARTING.propertyTaxPct);
  const [homeInsMonthly, setHomeInsMonthly] = useState<string>(STARTING.homeInsMonthly);
  const [hoaMonthly, setHoaMonthly] = useState<string>(STARTING.hoaMonthly);
  const [pmiAnnualPct, setPmiAnnualPct] = useState<string>(STARTING.pmiAnnualPct);

  // ── Rent inputs ─────────────────────────────────────────────────────────
  const [rentMonthly, setRentMonthly] = useState<string>(startCity?.defaultRent ? String(startCity.defaultRent) : STARTING.rentMonthly);
  const [rentersInsMonthly, setRentersInsMonthly] = useState<string>(STARTING.rentersInsMonthly);
  const [parkingMonthly, setParkingMonthly] = useState<string>(STARTING.parkingMonthly);

  // ── Net worth & COL overrides ────────────────────────────────────────────
  const [netWorth, setNetWorth] = useState<string>("");
  const [colGroceries, setColGroceries] = useState<string>("");
  const [colUtilities, setColUtilities] = useState<string>("");
  const [colTransport, setColTransport] = useState<string>("");
  const [colDining,    setColDining]    = useState<string>("");
  const [colMisc,      setColMisc]      = useState<string>("");

  // ── City dropdowns ───────────────────────────────────────────────────────
  const fromCities = useMemo(() => citiesForState(fromState), [fromState]);
  const toCities = useMemo(() => citiesForState(toState), [toState]);

  useEffect(() => {
    if (!fromCities.length) return;
    const exists = fromCities.some((c) => c.id === fromCityId);
    if (!exists) {
      const firstReal = fromCities.find((c) => !String(c.id).startsWith("other-"));
      setFromCityId(firstReal?.id ?? fromCities[0].id);
    }
  }, [fromCities, fromCityId]);

  useEffect(() => {
    if (!toCities.length) return;
    const exists = toCities.some((c) => c.id === toCityId);
    if (!exists) {
      const firstReal = toCities.find((c) => !String(c.id).startsWith("other-"));
      setToCityId(firstReal?.id ?? toCities[0].id);
    }
  }, [toCities, toCityId]);

  const fromCity = useMemo(() => (fromCityId ? findCity(fromCityId) : null), [fromCityId]);
  const toCity = useMemo(() => (toCityId ? findCity(toCityId) : null), [toCityId]);

  const compareRouteAllowed = useMemo(
    () => isAllowedCompareRoute(fromCityId, toCityId),
    [fromCityId, toCityId]
  );

  const isFromOther = fromCityId.startsWith("other-");
  const isToOther = toCityId.startsWith("other-");

  const hasCOLData = useMemo(
    () => !!(fromCity && toCity && hasCOL(fromCity) && hasCOL(toCity) && !isFromOther && !isToOther),
    [fromCity, toCity, isFromOther, isToOther]
  );

  // ── Numeric helpers ──────────────────────────────────────────────────────
  const n = (v: string) => { const x = Number(v); return Number.isFinite(x) ? x : NaN; };
  const nz = (v: string) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };

  // ── Read QS on mount ─────────────────────────────────────────────────────
  useEffect(() => {
    const qs = getQS();

    const vMode = qs.get("mode");
    if (vMode === "buy" || vMode === "rent") setMode(vMode);

    const vFrom = qs.get("from") as StateCode | null;
    const vTo = qs.get("to") as StateCode | null;
    if (vFrom && STATES.some((s) => s.code === vFrom)) setFromState(vFrom);
    if (vTo && STATES.some((s) => s.code === vTo)) setToState(vTo);

    const vFiling = qs.get("filing") as FilingStatus | null;
    if (vFiling === "single" || vFiling === "married") setFiling(vFiling);

    const vSalary = qs.get("salary");
    if (typeof vSalary === "string") setSalary(vSalary);

    const v401 = qs.get("k401");
    if (typeof v401 === "string") setK401Pct(v401);

    const vFromCity = qs.get("fromCity");
    if (typeof vFromCity === "string" && findCity(vFromCity)) setFromCityId(vFromCity);

    const vToCity = qs.get("toCity");
    if (typeof vToCity === "string" && findCity(vToCity)) setToCityId(vToCity);

    const vFromOther = qs.get("fromOther");
    if (typeof vFromOther === "string") setFromCityOther(vFromOther);

    const vToOther = qs.get("toOther");
    if (typeof vToOther === "string") setToCityOther(vToOther);

    const vCurHousing = qs.get("currentHousing");
    if (typeof vCurHousing === "string") setCurrentHousingMonthly(vCurHousing);

    // Buy
    const hp = qs.get("homePrice"); if (typeof hp === "string") setHomePrice(hp);
    const dp = qs.get("downPct");   if (typeof dp === "string") setDownPct(dp);
    const rp = qs.get("ratePct");   if (typeof rp === "string") setRatePct(rp);
    const ty = qs.get("termYears"); if (typeof ty === "string") setTermYears(ty);
    const pt = qs.get("propertyTaxPct"); if (typeof pt === "string") setPropertyTaxPct(pt);
    const hi = qs.get("homeInsMonthly"); if (typeof hi === "string") setHomeInsMonthly(hi);
    const hoa = qs.get("hoaMonthly");   if (typeof hoa === "string") setHoaMonthly(hoa);
    const pmi = qs.get("pmiAnnualPct"); if (typeof pmi === "string") setPmiAnnualPct(pmi);

    // Rent
    const rm = qs.get("rentMonthly");       if (typeof rm === "string") setRentMonthly(rm);
    const ri = qs.get("rentersInsMonthly"); if (typeof ri === "string") setRentersInsMonthly(ri);
    const park = qs.get("parkingMonthly");  if (typeof park === "string") setParkingMonthly(park);

    // Net worth & COL
    const vNetWorth = qs.get("netWorth");         if (typeof vNetWorth === "string") setNetWorth(vNetWorth);
    const vColGroceries = qs.get("colGroceries"); if (typeof vColGroceries === "string") setColGroceries(vColGroceries);
    const vColUtilities = qs.get("colUtilities"); if (typeof vColUtilities === "string") setColUtilities(vColUtilities);
    const vColTransport = qs.get("colTransport"); if (typeof vColTransport === "string") setColTransport(vColTransport);
    const vColDining = qs.get("colDining");       if (typeof vColDining === "string") setColDining(vColDining);
    const vColMisc = qs.get("colMisc");           if (typeof vColMisc === "string") setColMisc(vColMisc);

    const setIf = (key: string, set: (v: string) => void) => { const v = qs.get(key); if (typeof v === "string") set(v); };
    setIf("curSalary", setCurrentSalary); setIf("movers", setMoversCost); setIf("travel", setTravelCost);
    setIf("setup", setSetupCost); setIf("leaseBreak", setLeaseBreakCost); setIf("overlap", setOverlapMonths);
    setIf("fees", setMoveFeesCost); setIf("deposit", setDepositCost);

    const t = (qs.get("typed") ?? "").split(",");
    // A link without the typed flag was written by hand: treat the rent, home price and property tax it supplies as entered.
    const restored = qs.has("typed")
      ? { rent: t.includes("rent"), home: t.includes("home"), tax: t.includes("tax") }
      : { rent: qs.has("rentMonthly"), home: qs.has("homePrice"), tax: qs.has("propertyTaxPct") };
    typedRef.current = restored;
    setTyped(restored);
  }, []);

  // Start rent, home price and property tax from the target city's Census figures unless the user typed their own.
  useEffect(() => {
    const city = toCityId ? findCity(toCityId) : null;
    if (!city) return;
    const t = typedRef.current;
    if (!t.rent && city.defaultRent) setRentMonthly(String(city.defaultRent));
    if (!t.home && city.medianHomePrice) setHomePrice(String(city.medianHomePrice));
    if (!t.tax && city.propertyTaxPct) setPropertyTaxPct(String(city.propertyTaxPct));
  }, [toCityId]);

  // ── Write QS on change ───────────────────────────────────────────────────
  useEffect(() => {
    if (!hasMounted.current) { hasMounted.current = true; return; }

    const qs = new URLSearchParams();

    qs.set("from", fromState);
    qs.set("to", toState);
    qs.set("filing", filing);
    qs.set("mode", mode);

    setShared(qs, "salary", salary, STARTING.salary);
    setShared(qs, "k401", k401Pct, STARTING.k401);
    if (fromCityId !== "") qs.set("fromCity", fromCityId);
    if (toCityId !== "") qs.set("toCity", toCityId);
    if (fromCityOther !== "") qs.set("fromOther", fromCityOther);
    if (toCityOther !== "") qs.set("toOther", toCityOther);
    if (currentHousingMonthly !== "") qs.set("currentHousing", currentHousingMonthly);

    setShared(qs, "homePrice", homePrice, STARTING.homePrice);
    setShared(qs, "downPct", downPct, STARTING.downPct);
    setShared(qs, "ratePct", ratePct, STARTING.ratePct);
    setShared(qs, "termYears", termYears, STARTING.termYears);
    setShared(qs, "propertyTaxPct", propertyTaxPct, STARTING.propertyTaxPct);
    setShared(qs, "homeInsMonthly", homeInsMonthly, STARTING.homeInsMonthly);
    setShared(qs, "hoaMonthly", hoaMonthly, STARTING.hoaMonthly);
    setShared(qs, "pmiAnnualPct", pmiAnnualPct, STARTING.pmiAnnualPct);

    setShared(qs, "rentMonthly", rentMonthly, STARTING.rentMonthly);
    setShared(qs, "rentersInsMonthly", rentersInsMonthly, STARTING.rentersInsMonthly);
    setShared(qs, "parkingMonthly", parkingMonthly, STARTING.parkingMonthly);

    if (netWorth !== "")     qs.set("netWorth",     netWorth);
    if (colGroceries !== "") qs.set("colGroceries", colGroceries);
    if (colUtilities !== "") qs.set("colUtilities", colUtilities);
    if (colTransport !== "") qs.set("colTransport", colTransport);
    if (colDining !== "")    qs.set("colDining",    colDining);
    if (colMisc !== "")      qs.set("colMisc",      colMisc);

    if (currentSalary !== "")  qs.set("curSalary", currentSalary);
    if (moversCost !== "")     qs.set("movers", moversCost);
    if (travelCost !== "")     qs.set("travel", travelCost);
    if (setupCost !== "")      qs.set("setup", setupCost);
    if (leaseBreakCost !== "") qs.set("leaseBreak", leaseBreakCost);
    if (overlapMonths !== "")  qs.set("overlap", overlapMonths);
    if (moveFeesCost !== "")   qs.set("fees", moveFeesCost);
    if (depositCost !== "")    qs.set("deposit", depositCost);
    const typedKeys = (["rent", "home", "tax"] as const).filter((k) => typed[k]);
    // Always written (even empty) so a link without it is known to be hand-built.
    qs.set("typed", typedKeys.join(","));

    setQS(qs);
  }, [
    currentSalary, moversCost, travelCost, setupCost, leaseBreakCost, overlapMonths, moveFeesCost, depositCost, typed,
    mode, fromState, toState, filing, salary, k401Pct,
    fromCityId, toCityId, fromCityOther, toCityOther, currentHousingMonthly,
    homePrice, downPct, ratePct, termYears, propertyTaxPct,
    homeInsMonthly, hoaMonthly, pmiAnnualPct,
    rentMonthly, rentersInsMonthly, parkingMonthly,
    netWorth, colGroceries, colUtilities, colTransport, colDining, colMisc,
  ]);

  // ── Comparable salary ────────────────────────────────────────────────────
  // The destination home, loan terms, pay and rent, handed to the mortgage calculator so nothing is typed twice.
  const mortgageHref = useMemo(() => buildMortgageLink({
    state: toState,
    homePrice: n(homePrice),
    downPct: n(downPct),
    ratePct: n(ratePct),
    termYears: n(termYears),
    propertyTaxPct: n(propertyTaxPct),
    insuranceMonthly: n(homeInsMonthly),
    hoaMonthly: n(hoaMonthly),
    grossIncome: n(salary),
    monthlyRent: n(rentMonthly),
    place: toCity && !toCity.id.startsWith("other-") ? `${toCity.name}, ${toState.toUpperCase()}` : undefined,
  }), [toState, toCity, homePrice, downPct, ratePct, termYears, propertyTaxPct, homeInsMonthly, hoaMonthly, salary, rentMonthly]);

  const comparable = useMemo(() => {
    if (!fromCity || !toCity) return null;
    if (isFromOther || isToOther) return null;

    const salaryN = n(salary);
    if (!Number.isFinite(salaryN) || salaryN <= 0) return null;

    if (hasCOL(fromCity) && hasCOL(toCity)) {
      const fromIdx = colIndex(fromCity.col);
      const toIdx = colIndex(toCity.col);
      if (!Number.isFinite(fromIdx) || !Number.isFinite(toIdx) || fromIdx <= 0) return null;
      const ratio = toIdx / fromIdx;
      return {
        comparableSalary: Math.round((salaryN * ratio) / 100) * 100,
        pctLessMore: (1 - ratio) * 100,
        fromCityName: fromCity!.name,
        toCityName: toCity!.name,
        method: "col" as const,
      };
    }

    if (typeof fromCity!.defaultRent !== "number") return null;
    if (typeof toCity!.defaultRent !== "number") return null;

    const rentFrom = Math.max(500, fromCity!.defaultRent);
    const rentTo = Math.max(500, toCity!.defaultRent);
    const ratio = 0.55 * (rentTo / rentFrom) + 0.45;
    return {
      comparableSalary: Math.round((salaryN * ratio) / 100) * 100,
      pctLessMore: (1 - ratio) * 100,
      fromCityName: fromCity!.name,
      toCityName: toCity!.name,
      method: "rent" as const,
    };
  }, [fromCity, toCity, salary, isFromOther, isToOther]);

  // ── Estimated Living Costs, TARGET city ─────────────────────────────────
  const estGroceries = useMemo<number | null>(() => {
    if (!hasCOLData) return null;
    return 600 * (toCity!.col!.groceries / fromCity!.col!.groceries);
  }, [hasCOLData, fromCity, toCity]);

  const estUtilities = useMemo<number | null>(() => {
    if (!hasCOLData) return null;
    return 250 * (toCity!.col!.utilities / fromCity!.col!.utilities);
  }, [hasCOLData, fromCity, toCity]);

  const estTransport = useMemo<number | null>(() => {
    if (!hasCOLData) return null;
    return 300 * (toCity!.col!.transport / fromCity!.col!.transport);
  }, [hasCOLData, fromCity, toCity]);

  // ── Effective COL values, user override → city estimate → national default ──
  const effectiveGroceries = useMemo(
    () => colGroceries !== "" ? nz(colGroceries) : (estGroceries ?? 500),
    [colGroceries, estGroceries]
  );
  const effectiveUtilities = useMemo(
    () => colUtilities !== "" ? nz(colUtilities) : (estUtilities ?? 200),
    [colUtilities, estUtilities]
  );
  const effectiveTransport = useMemo(
    () => colTransport !== "" ? nz(colTransport) : (estTransport ?? 300),
    [colTransport, estTransport]
  );
  const effectiveDining = useMemo(() => nz(colDining) || 300, [colDining]);
  const effectiveMisc   = useMemo(() => nz(colMisc)   || 200, [colMisc]);

  // Base (FROM-city) living cost estimates
  const curEstGroceries: number | null = hasCOLData ? 600 : null;
  const curEstUtilities: number | null = hasCOLData ? 250 : null;
  const curEstTransport: number | null = hasCOLData ? 300 : null;

  // ── Core results ─────────────────────────────────────────────────────────
  const results = useMemo(() => {
    const salaryN = n(salary);
    const k401N = nz(k401Pct);
    const salaryReady = Number.isFinite(salaryN) && salaryN > 0;

    const fromBreakdown = salaryReady
      ? estimateNetBreakdown({ grossAnnual: salaryN, state: fromState, filing, k401Pct: k401N, cityId: fromCityId })
      : null;
    const toBreakdown = salaryReady
      ? estimateNetBreakdown({ grossAnnual: salaryN, state: toState, filing, k401Pct: k401N, cityId: toCityId })
      : null;
    const netFromMonthly = fromBreakdown ? fromBreakdown.net / 12 : 0;
    const netToMonthly = toBreakdown ? toBreakdown.net / 12 : 0;

    const monthlyIncomeDiff = salaryReady ? netToMonthly - netFromMonthly : 0;
    const grossMonthly = salaryReady ? salaryN / 12 : 0;

    // Taxes only: money saved to a 401(k) reduces take-home pay but is not a tax.
    const effTaxFromPct = fromBreakdown ? clamp((fromBreakdown.totalTax / salaryN) * 100, 0, 99.9) : 0;
    const effTaxToPct   = toBreakdown ? clamp((toBreakdown.totalTax / salaryN) * 100, 0, 99.9) : 0;

    let buy = { principalInterest: 0, propertyTax: 0, homeInsurance: 0, hoa: 0, totalMonthly: 0, loanAmount: 0 };
    let pmiMonthly = 0;
    let buyTotal = 0;

    const buyReady = homePrice !== "" && downPct !== "" && ratePct !== "" && termYears !== "" && propertyTaxPct !== "";

    if (mode === "buy" && buyReady) {
      buy = monthlyHousingCost({
        homePrice: n(homePrice), downPct: clamp(n(downPct), 0, 100), ratePct: n(ratePct),
        termYears: n(termYears), propertyTaxPct: n(propertyTaxPct),
        homeInsMonthly: nz(homeInsMonthly), hoaMonthly: nz(hoaMonthly),
      });
      // Manual mode: this page asks for the PMI rate, so an entered rate (including 0) is used as given.
      pmiMonthly = estimatePmiMonthly(buy.loanAmount, n(homePrice), clamp(n(downPct), 0, 100), nz(pmiAnnualPct));
      buyTotal = buy.totalMonthly + pmiMonthly;
    }

    const rentTotal = mode === "rent"
      ? nz(rentMonthly) + nz(rentersInsMonthly) + nz(parkingMonthly)
      : 0;

    const activeHousing = mode === "buy" ? buyTotal : rentTotal;
    const pct = netToMonthly > 0 ? (activeHousing / netToMonthly) * 100 : Infinity;

    return {
      salaryReady, buyReady, netFromMonthly, netToMonthly, grossMonthly,
      effTaxFromPct, effTaxToPct, monthlyIncomeDiff,
      buy, pmiMonthly, buyTotal, rentTotal, activeHousing, pct,
    };
  }, [
    mode, salary, filing, k401Pct, fromState, toState, fromCityId, toCityId,
    homePrice, downPct, ratePct, termYears, propertyTaxPct,
    homeInsMonthly, hoaMonthly, pmiAnnualPct,
    rentMonthly, rentersInsMonthly, parkingMonthly,
  ]);

  // ── Derived financials ───────────────────────────────────────────────────
  const targetBreakdown = useMemo<TaxBreakdown | null>(() => {
    const salaryN = n(salary);
    if (!Number.isFinite(salaryN) || salaryN <= 0) return null;
    return estimateNetBreakdown({ grossAnnual: salaryN, state: toState, filing, k401Pct: nz(k401Pct), cityId: toCityId });
  }, [salary, toState, filing, k401Pct, toCityId]);

  const monthlyFlexibility = useMemo(
    () => results.netToMonthly - results.activeHousing,
    [results.netToMonthly, results.activeHousing]
  );

  const targetEssentialNonHousing = useMemo(
    () => effectiveGroceries + effectiveUtilities + effectiveTransport + effectiveDining + effectiveMisc,
    [effectiveGroceries, effectiveUtilities, effectiveTransport, effectiveDining, effectiveMisc]
  );

  const currentEssentialNonHousing =
    (curEstGroceries ?? 500) +
    (curEstUtilities ?? 200) +
    (curEstTransport ?? 300) +
    300 + // dining baseline
    200;  // subscriptions & misc baseline

  const trueMonthlyLeftover = useMemo(() => {
    if (!results.netToMonthly) return 0;
    return results.netToMonthly - results.activeHousing - targetEssentialNonHousing;
  }, [results.netToMonthly, results.activeHousing, targetEssentialNonHousing]);

  const maxSafeHousing = useMemo(
    () => (results.netToMonthly > 0 ? results.netToMonthly * 0.3 : 0),
    [results.netToMonthly]
  );

  const currentHousingEst = useMemo<number | null>(() => {
    if (mode === "rent" && fromCity && typeof fromCity.defaultRent === "number") {
      return fromCity.defaultRent + nz(rentersInsMonthly) + nz(parkingMonthly);
    }
    if (!hasCOLData || !results.activeHousing) return null;
    return results.activeHousing * (fromCity!.col!.housing / toCity!.col!.housing);
  }, [mode, fromCity, rentersInsMonthly, parkingMonthly, hasCOLData, results.activeHousing, toCity]);

  const currentHousingActual = useMemo<number | null>(() => {
    if (currentHousingMonthly !== "") return nz(currentHousingMonthly);
    return currentHousingEst;
  }, [currentHousingMonthly, currentHousingEst]);

  const isCurrentHousingEstimated = currentHousingMonthly === "";

  const currentTrueLeftover = useMemo<number | null>(() => {
    if (!results.netFromMonthly || currentHousingActual === null) return null;
    return results.netFromMonthly - currentHousingActual - currentEssentialNonHousing;
  }, [results.netFromMonthly, currentHousingActual, currentEssentialNonHousing]);

  const flexibilityDelta = useMemo<number | null>(() => {
    if (currentTrueLeftover === null) return null;
    return trueMonthlyLeftover - currentTrueLeftover;
  }, [trueMonthlyLeftover, currentTrueLeftover]);

  const neededSalary = useMemo<number | null>(() => {
    if (!results.salaryReady || currentTrueLeftover === null) return null;
    const k401N = nz(k401Pct);
    const targetAnnualNet =
      (results.activeHousing + targetEssentialNonHousing + Math.max(0, currentTrueLeftover)) * 12;
    if (targetAnnualNet <= 0) return null;
    return findNeededSalary(targetAnnualNet, toState, filing, k401N, toCityId);
  }, [results.salaryReady, results.activeHousing, targetEssentialNonHousing, currentTrueLeftover, toState, filing, k401Pct, toCityId]);

  // ── Before-and-after comparison of the move ──────────────────────────────
  const move = useMemo(() => {
    if (!results.salaryReady || currentHousingActual === null) return null;
    const salaryN = n(salary);
    const currentSalaryN = currentSalary.trim() === "" ? salaryN : nz(currentSalary);
    const entered = (v: string, fallback: number): Item =>
      v.trim() === "" ? { amount: fallback, estimated: fallback > 0 } : { amount: nz(v), estimated: false };
    const buying = mode === "buy" && results.buyReady;
    const homePriceN = nz(homePrice);
    const rentDeposit = mode === "rent" ? nz(rentMonthly) * 2 : 0;
    const oneTime: OneTimeCosts = {
      movers: entered(moversCost, 1500),
      travel: entered(travelCost, 500),
      setup: entered(setupCost, 2000),
      leaseBreak: entered(leaseBreakCost, 0),
      // Closing costs of about 3% of the price when buying; application and broker fees are entered by the user
      fees: entered(moveFeesCost, buying ? homePriceN * 0.03 : 0),
      overlapMonths: nz(overlapMonths),
      refundableDeposit: entered(depositCost, rentDeposit),
      downPayment: buying ? { amount: homePriceN * (clamp(nz(downPct), 0, 100) / 100), estimated: false } : undefined,
    };
    return { ...compareMove({
      filing,
      k401Pct1: nz(k401Pct), k401Pct2: 0,
      currentIncome1: currentSalaryN, currentIncome2: 0,
      offerIncome1: salaryN, offerIncome2: 0,
      currentState: fromState, currentCityId: fromCityId,
      targetState: toState, targetCityId: toCityId,
      currentHousing: { amount: currentHousingActual, estimated: isCurrentHousingEstimated },
      targetHousing: { amount: results.activeHousing, estimated: mode === "buy" ? !typed.home : !typed.rent },
      currentLiving: { amount: currentEssentialNonHousing, estimated: true },
      targetLiving: { amount: targetEssentialNonHousing, estimated: colGroceries === "" || colUtilities === "" || colTransport === "" || colDining === "" || colMisc === "" },
      oneTime,
    }), oneTime, activeHousing: results.activeHousing };
  }, [
    results.salaryReady, results.activeHousing, results.buyReady, currentHousingActual, isCurrentHousingEstimated,
    currentEssentialNonHousing, targetEssentialNonHousing, salary, currentSalary, filing, k401Pct, mode,
    fromState, fromCityId, toState, toCityId, typed, homePrice, downPct, rentMonthly,
    colGroceries, colUtilities, colTransport, colDining, colMisc,
    moversCost, travelCost, setupCost, leaseBreakCost, overlapMonths, moveFeesCost, depositCost,
  ]);

  const verdict = useMemo(
    () => getVerdict(results.pct, trueMonthlyLeftover, results.netToMonthly, nz(netWorth), n(homePrice)),
    [results.pct, trueMonthlyLeftover, results.netToMonthly, netWorth, homePrice]
  );

  const VS_MAP: Record<VerdictLevel, { border: string; bg: string; tag: string; label: string }> = {
    Comfortable: {
      border: "border-emerald-200 dark:border-emerald-900/60",
      bg: "bg-emerald-50/80 dark:bg-emerald-950/30",
      tag: "text-emerald-700 ring-emerald-200 dark:text-emerald-300 dark:ring-emerald-800",
      label: "text-emerald-700 dark:text-emerald-400",
    },
    Manageable: {
      border: "border-yellow-200 dark:border-yellow-900/60",
      bg: "bg-yellow-50/80 dark:bg-yellow-950/20",
      tag: "text-yellow-700 ring-yellow-200 dark:text-yellow-300 dark:ring-yellow-800",
      label: "text-yellow-700 dark:text-yellow-400",
    },
    Tight: {
      border: "border-orange-200 dark:border-orange-900/60",
      bg: "bg-orange-50/80 dark:bg-orange-950/20",
      tag: "text-orange-700 ring-orange-200 dark:text-orange-300 dark:ring-orange-800",
      label: "text-orange-700 dark:text-orange-400",
    },
    Risky: {
      border: "border-rose-200 dark:border-rose-900/60",
      bg: "bg-rose-50/80 dark:bg-rose-950/20",
      tag: "text-rose-700 ring-rose-200 dark:text-rose-300 dark:ring-rose-800",
      label: "text-rose-700 dark:text-rose-400",
    },
  };
  const vs = VS_MAP[verdict.level];

  // ── Reset ────────────────────────────────────────────────────────────────
  function resetInputsKeepContext() {
    setSalary("150000");
    setK401Pct("10");

    const firstFrom = fromCities.find((c) => !String(c.id).startsWith("other-"));
    setFromCityId(firstFrom?.id ?? "");
    setFromCityOther("");

    const firstTo = toCities.find((c) => !String(c.id).startsWith("other-"));
    setToCityId(firstTo?.id ?? "");
    setToCityOther("");

    setCurrentHousingMonthly("");
    setCurrentSalary(""); setMoversCost(""); setTravelCost(""); setSetupCost(""); setLeaseBreakCost("");
    setOverlapMonths(""); setMoveFeesCost(""); setDepositCost("");
    clearTyped();
    setHomePrice("450000");
    setDownPct("20");
    setRatePct("6.5");
    setTermYears("30");
    setPropertyTaxPct("1.0");
    setHomeInsMonthly("150");
    setHoaMonthly("0");
    setPmiAnnualPct("0");
    setRentMonthly("2200");
    setParkingMonthly("150");
    setRentersInsMonthly("20");
    setNetWorth("");
    setColGroceries("");
    setColUtilities("");
    setColTransport("");
    setColDining("");
    setColMisc("");
  }

  // ── Labels ───────────────────────────────────────────────────────────────
  const stateName = useMemo(() => STATES.find((s) => s.code === toState)?.name ?? "", [toState]);

  const currentCityLabel = useMemo(
    () => isFromOther ? fromCityOther || "—" : findCity(fromCityId)?.name || "—",
    [isFromOther, fromCityOther, fromCityId]
  );

  const targetCityLabel = useMemo(
    () => isToOther ? toCityOther || "—" : findCity(toCityId)?.name || stateName || "your target city",
    [isToOther, toCityOther, toCityId, stateName]
  );

  // ── Negotiation range ────────────────────────────────────────────────────
  const negotiationEstimate = useMemo(() => {
    if (!comparable) return null;
    const currentOffer = n(salary);
    if (!Number.isFinite(currentOffer) || currentOffer <= 0) return null;

    const candidates = [comparable.comparableSalary];
    if (neededSalary !== null && Number.isFinite(neededSalary)) candidates.push(neededSalary);
    const target = Math.max(...candidates);
    const suggestedAsk = Math.ceil(target / 1000) * 1000;
    const gapPct = currentOffer > 0 ? ((suggestedAsk - currentOffer) / currentOffer) * 100 : 0;

    return {
      currentOffer,
      suggestedAsk,
      gapPct,
      aheadOfTarget: suggestedAsk <= currentOffer,
      toCityName: comparable.toCityName,
      fromCityName: comparable.fromCityName,
      costDeltaPct: Math.abs(comparable.pctLessMore),
      costDeltaDirection: comparable.pctLessMore >= 0 ? "less" : "more",
    };
  }, [comparable, salary, neededSalary]);

  // ── CSV export ───────────────────────────────────────────────────────────
  const csvExportRows = useMemo<CsvRow[]>(() => {
    const rows: CsvRow[] = [
      { Metric: "From city", Value: currentCityLabel },
      { Metric: "To city", Value: targetCityLabel },
      { Metric: "Housing mode", Value: mode === "buy" ? "Buying" : "Renting" },
      { Metric: "Gross annual salary", Value: money(results.grossMonthly * 12) },
      { Metric: "Net monthly pay (from city)", Value: money(results.netFromMonthly) },
      { Metric: "Net monthly pay (to city)", Value: money(results.netToMonthly) },
      { Metric: "Monthly take-home difference", Value: money(results.monthlyIncomeDiff) },
      { Metric: "Effective tax rate (from city)", Value: `${results.effTaxFromPct.toFixed(1)}%` },
      { Metric: "Effective tax rate (to city)", Value: `${results.effTaxToPct.toFixed(1)}%` },
      { Metric: "Monthly housing cost (to city)", Value: money(results.activeHousing) },
      { Metric: "Housing as % of net income", Value: Number.isFinite(results.pct) ? `${results.pct.toFixed(1)}%` : "—" },
      { Metric: "Monthly flexibility after housing", Value: money(monthlyFlexibility) },
      { Metric: "True monthly leftover (after essentials)", Value: money(trueMonthlyLeftover) },
      { Metric: "Max safe housing budget (30% rule)", Value: money(maxSafeHousing) },
      { Metric: "Verdict", Value: verdict.level },
      { Metric: "Verdict summary", Value: verdict.description },
    ];

    if (neededSalary !== null) {
      rows.push({ Metric: "Salary needed to match current lifestyle", Value: money(neededSalary) });
    }
    if (comparable) {
      rows.push({
        Metric: `Cost-of-living-adjusted comparable salary (${comparable.toCityName})`,
        Value: money(comparable.comparableSalary),
      });
      rows.push({
        Metric: `${comparable.toCityName} vs ${comparable.fromCityName} cost difference`,
        Value: `${Math.abs(comparable.pctLessMore).toFixed(1)}% ${comparable.pctLessMore >= 0 ? "less" : "more"} expensive`,
      });
    }
    if (targetBreakdown) {
      rows.push({ Metric: "Federal tax withheld (to city, annual)", Value: money(targetBreakdown.federal) });
      rows.push({ Metric: "State tax withheld (to city, annual)", Value: money(targetBreakdown.state) });
      rows.push({ Metric: "FICA withheld (to city, annual)", Value: money(targetBreakdown.fica) });
      if (targetBreakdown.local > 0) {
        rows.push({ Metric: "Local tax withheld (to city, annual)", Value: money(targetBreakdown.local) });
      }
      if (targetBreakdown.statePayroll > 0) {
        rows.push({ Metric: "State payroll programs withheld (annual)", Value: money(targetBreakdown.statePayroll) });
      }
    }
    if (negotiationEstimate && !negotiationEstimate.aheadOfTarget) {
      rows.push({ Metric: "Suggested negotiation ask", Value: money(negotiationEstimate.suggestedAsk) });
      rows.push({ Metric: "Ask vs. current offer", Value: `${negotiationEstimate.gapPct.toFixed(1)}% higher` });
    }

    return rows;
  }, [
    currentCityLabel, targetCityLabel, mode, results, monthlyFlexibility,
    trueMonthlyLeftover, maxSafeHousing, verdict, neededSalary, comparable, targetBreakdown,
    negotiationEstimate,
  ]);

  const handleExportCsv = () => {
    const filenameCity = (targetCityLabel || "scenario").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    downloadCsv(`relocation-scenario-${filenameCity}`, csvExportRows);
  };

  const handleExportPdf = () => {
    const filenameCity = (targetCityLabel || "scenario").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    downloadPdfReport({
      filename: `relocation-scenario-${filenameCity}`,
      title: `${currentCityLabel} → ${targetCityLabel}`,
      subtitle: `${verdict.level}${results.salaryReady ? ` · ${money(monthlyFlexibility, 0)}/mo flexibility` : ""}`,
      rows: csvExportRows as PdfRow[],
      footerNote: "Estimates only, based on public cost-of-living and tax data. Not financial or tax advice. relocationbynumbers.com",
    });
  };

  const getCurrentScenario = () => ({
    label: `${currentCityLabel} → ${targetCityLabel}`,
    url: typeof window !== "undefined" ? window.location.pathname + window.location.search : "/",
    subtitle: `${verdict.level}${results.salaryReady ? ` · ${money(monthlyFlexibility, 0)}/mo flexibility` : ""}`,
    source: "US",
  });

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  const { note: changeNote, dismiss: dismissChangeNote } = useChangeNote(
    {
      salary: { label: "offer salary", value: salary },
      currentSalary: { label: "current salary", value: currentSalary || "the same" },
      k401: { label: "401(k) contribution", value: k401Pct },
      filing: { label: "filing status", value: filing },
      from: { label: "current city", value: currentCityLabel },
      to: { label: "target city", value: targetCityLabel },
      mode: { label: "rent or buy", value: mode },
      // Rent and home price the visitor has not typed follow the target city; a city change is reported as the city change, not as an edit.
      rent: { label: "monthly rent", value: typed.rent ? rentMonthly : "the city's default" },
      homePrice: { label: "home price", value: typed.home ? homePrice : "the city's default" },
      down: { label: "down payment %", value: downPct },
      movers: { label: "movers cost", value: moversCost || "default" },
      travel: { label: "travel cost", value: travelCost || "default" },
      setup: { label: "setup cost", value: setupCost || "default" },
      overlap: { label: "overlap months", value: overlapMonths },
    },
    [
      { label: "the monthly change", value: move ? move.expected.monthlyChange : null, format: (n) => `${n >= 0 ? "+" : "-"}${money(Math.abs(n))}` },
      { label: "cash needed upfront", value: move ? move.expected.cashUpfront : null, format: (n) => money(n) },
    ],
  );

  return (
    <div className="text-slate-900 dark:text-slate-100">
      <MobileResultBar
        targetId="move-results"
        summary={move ? `${money(Math.abs(move.expected.monthlyChange))} a month ${move.expected.monthlyChange >= 0 ? "more" : "less"} · ${money(move.expected.cashUpfront)} upfront` : null}
      />
      {/* Mode toggle + Reset */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-semibold" />
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-700">
            <button
              type="button"
              onClick={() => setMode("rent")}
              className={`rounded-lg px-3 py-1 text-sm ${mode === "rent" ? "bg-emerald-600 text-white" : "text-slate-700 dark:text-slate-300"}`}
            >
              Rent
            </button>
            <button
              type="button"
              onClick={() => setMode("buy")}
              className={`rounded-lg px-3 py-1 text-sm ${mode === "buy" ? "bg-emerald-600 text-white" : "text-slate-700 dark:text-slate-300"}`}
            >
              Buy
            </button>
          </div>
          <button
            type="button"
            onClick={resetInputsKeepContext}
            className="rounded-lg px-3 py-1 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Reset to defaults (keeps states)"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* ══════════════════════════ INPUTS ══════════════════════════ */}
        <div className="space-y-3">
          {/* Income & Location */}
          <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
            <div className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">Income & Location</div>
            <div className="grid gap-3 sm:grid-cols-2">

              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Destination salary</div>
                <input
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  type="number" value={salary} onChange={(e) => setSalary(e.target.value)} placeholder=" "
                />
              </label>

              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Current salary (optional)</div>
                <input
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  id="in-curSalary" type="number" value={currentSalary} onChange={(e) => setCurrentSalary(e.target.value)} placeholder="Same as salary"
                />
              </label>

              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Filing status</div>
                <select
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 shadow-inner ring-1 ring-slate-200 outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  value={filing} onChange={(e) => setFiling(e.target.value as FilingStatus)}
                >
                  <option value="single">Single</option>
                  <option value="married">Married (joint)</option>
                </select>
              </label>

              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">401(k) % (est.)</div>
                <input
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 shadow-inner ring-1 ring-slate-200 outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  type="number" value={k401Pct} onChange={(e) => setK401Pct(e.target.value)} placeholder=" "
                />
              </label>

              <div className="text-sm sm:col-span-2">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Income impact</div>
                <div className="flex w-full items-center justify-between rounded-xl border border-slate-300 p-2 dark:border-slate-700">
                  {results.salaryReady ? (
                    <>
                      <span className={`font-semibold ${results.monthlyIncomeDiff > 0 ? "text-emerald-600 dark:text-emerald-400" : results.monthlyIncomeDiff < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-slate-100"}`}>
                        {results.monthlyIncomeDiff > 0 ? "+" : ""}{money(results.monthlyIncomeDiff, 0)}
                      </span>
                      <span className="whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                        {results.monthlyIncomeDiff > 0 ? "Higher" : results.monthlyIncomeDiff < 0 ? "Lower" : "Same"}
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500">—</span>
                  )}
                </div>
              </div>

              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Current state</div>
                <select
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 shadow-inner ring-1 ring-slate-200 outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  value={fromState}
                  onChange={(e) => { const state = e.target.value as StateCode; setFromState(state); setFromCityId(""); setFromCityOther(""); }}
                >
                  {STATES.map((s) => <option key={s.code} value={s.code}>{s.name} ({s.code.toUpperCase()})</option>)}
                </select>
              </label>

              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Current city (optional)</div>
                <select
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  value={fromCityId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setFromCityId(id);
                    if (!id.startsWith("other-")) setFromCityOther("");
                    const city = findCity(id);
                    if (!city) return;
                    if (city.state && city.state !== fromState) setFromState(city.state);
                  }}
                >
                  <option value="">Select city</option>
                  {fromCities.map((c) => (
                    <option key={c.id} value={c.id}>{cityOptionLabel(c)}</option>
                  ))}
                </select>
              </label>

              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Target state</div>
                <select
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  value={toState}
                  onChange={(e) => { const state = e.target.value as StateCode; setToState(state); setToCityId(""); setToCityOther(""); clearTyped(); }}
                >
                  {STATES.map((s) => <option key={s.code} value={s.code}>{s.name} ({s.code.toUpperCase()})</option>)}
                </select>
              </label>

              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Target city (optional)</div>
                <select
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  value={toCityId}
                  onChange={(e) => {
                    const id = e.target.value;
                    clearTyped();
                    setToCityId(id);
                    if (!id.startsWith("other-")) setToCityOther("");
                    const city = findCity(id);
                    if (!city) return;
                    if (city.state && city.state !== toState) setToState(city.state);
                  }}
                >
                  <option value="">Select city</option>
                  {toCities.map((c) => (
                    <option key={c.id} value={c.id}>{cityOptionLabel(c)}</option>
                  ))}
                </select>
              </label>

              {isFromOther && (
                <label className="text-sm sm:col-span-2">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Enter current city</div>
                  <input
                    className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    value={fromCityOther} onChange={(e) => setFromCityOther(e.target.value)} placeholder="Type your city"
                  />
                </label>
              )}

              {isToOther && (
                <label className="text-sm sm:col-span-2">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Enter target city</div>
                  <input
                    className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    value={toCityOther} onChange={(e) => setToCityOther(e.target.value)} placeholder="Type your city"
                  />
                </label>
              )}

              <label className="text-sm sm:col-span-2">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  Current housing cost/mo{" "}
                  <span className="font-normal text-slate-400 dark:text-slate-500">(optional, improves side-by-side comparison)</span>
                </div>
                <input
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  id="in-curHousing" type="number" value={currentHousingMonthly} onChange={(e) => setCurrentHousingMonthly(e.target.value)}
                  placeholder={currentHousingEst != null ? `~${Math.round(currentHousingEst)} estimated` : "e.g. 2500"}
                />
              </label>

              <label className="text-sm sm:col-span-2">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  Net worth{" "}
                  <span className="font-normal text-slate-400 dark:text-slate-500">(optional, adjusts financial verdict)</span>
                </div>
                <input
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  type="number" value={netWorth} onChange={(e) => setNetWorth(e.target.value)} placeholder="e.g. 500000"
                /><HeldHint />
              </label>

              {fromCityId && toCityId && !compareRouteAllowed ? (
                <div className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                  Compare pages are currently available only when at least one selected city is a major city.
                </div>
              ) : null}
            </div>
          </div>

          {/* Buy Inputs */}
          {mode === "buy" && (
            <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
              <div className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">Buy Inputs</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm sm:col-span-2">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Home price</div>
                  <input className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    type="number" value={homePrice} onChange={(e) => { markTyped("home"); setHomePrice(e.target.value); }} placeholder=" " />
                </label>
                <label className="block text-sm">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Down payment %</div>
                  <input className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    type="number" value={downPct} onChange={(e) => setDownPct(e.target.value)} placeholder=" " />
                </label>
                <label className="text-sm">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Interest rate %</div>
                  <input className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    type="number" step="0.01" value={ratePct} onChange={(e) => setRatePct(e.target.value)} placeholder=" " />
                </label>
                <label className="text-sm">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Term (years)</div>
                  <input className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    type="number" value={termYears} onChange={(e) => setTermYears(e.target.value)} placeholder=" " />
                </label>
                <label className="text-sm">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Property tax % (annual)</div>
                  <input className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    type="number" step="0.01" value={propertyTaxPct} onChange={(e) => { markTyped("tax"); setPropertyTaxPct(e.target.value); }} placeholder=" " />
                </label>
                <label className="text-sm">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Home insurance (monthly)</div>
                  <input className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    type="number" value={homeInsMonthly} onChange={(e) => setHomeInsMonthly(e.target.value)} placeholder=" " />
                </label>
                <label className="text-sm">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">HOA (monthly)</div>
                  <input className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    type="number" value={hoaMonthly} onChange={(e) => setHoaMonthly(e.target.value)} placeholder=" " />
                </label>
                <label className="text-sm">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">PMI % (annual, if down &lt; 20%)</div>
                  <input className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    type="number" step="0.01" value={pmiAnnualPct} onChange={(e) => setPmiAnnualPct(e.target.value)} placeholder=" " />
                </label>
              </div>
              <EstimatedLivingCosts
                hasCOLData={hasCOLData}
                estGroceries={estGroceries} estUtilities={estUtilities} estTransport={estTransport}
                colGroceries={colGroceries} setColGroceries={setColGroceries}
                colUtilities={colUtilities} setColUtilities={setColUtilities}
                colTransport={colTransport} setColTransport={setColTransport}
                colDining={colDining}       setColDining={setColDining}
                colMisc={colMisc}           setColMisc={setColMisc}
              />
            </div>
          )}

          {/* Rent Inputs */}
          {mode === "rent" && (
            <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
              <div className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">Rent Inputs</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm sm:col-span-2">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Monthly rent</div>
                  <input className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    id="in-rent" type="number" value={rentMonthly} onChange={(e) => { markTyped("rent"); setRentMonthly(e.target.value); }} placeholder=" " />
                </label>
                <label className="text-sm">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Renter&apos;s insurance (monthly)</div>
                  <input className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    type="number" value={rentersInsMonthly} onChange={(e) => setRentersInsMonthly(e.target.value)} placeholder=" " />
                </label>
                <label className="text-sm">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Parking (monthly)</div>
                  <input className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    type="number" value={parkingMonthly} onChange={(e) => setParkingMonthly(e.target.value)} placeholder=" " />
                </label>
              </div>
              <EstimatedLivingCosts
                hasCOLData={hasCOLData}
                estGroceries={estGroceries} estUtilities={estUtilities} estTransport={estTransport}
                colGroceries={colGroceries} setColGroceries={setColGroceries}
                colUtilities={colUtilities} setColUtilities={setColUtilities}
                colTransport={colTransport} setColTransport={setColTransport}
                colDining={colDining}       setColDining={setColDining}
                colMisc={colMisc}           setColMisc={setColMisc}
              />
            </div>
          )}

          {/* One-time moving costs: a blank field uses the estimate shown in it. */}
          <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Moving costs (optional)</div>
            <p className="mb-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
              Leave a field blank to use the estimate shown in it. These feed cash needed upfront and the time to earn back the cost.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Movers or truck</div>
                <input
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  id="in-movers" type="number" min={0} value={moversCost} onChange={(e) => setMoversCost(e.target.value)} placeholder={"1500"}
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Travel and storage</div>
                <input
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  id="in-travel" type="number" min={0} value={travelCost} onChange={(e) => setTravelCost(e.target.value)} placeholder={"500"}
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Furniture and setup</div>
                <input
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  id="in-setup" type="number" min={0} value={setupCost} onChange={(e) => setSetupCost(e.target.value)} placeholder={"2000"}
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Lease break fee</div>
                <input
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  id="in-leaseBreak" type="number" min={0} value={leaseBreakCost} onChange={(e) => setLeaseBreakCost(e.target.value)} placeholder={"0"}
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Fees not returned (application, broker, closing)</div>
                <input
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  id="in-fees" type="number" min={0} value={moveFeesCost} onChange={(e) => setMoveFeesCost(e.target.value)} placeholder={mode === "buy" ? String(Math.round(nz(homePrice) * 0.03)) : "0"}
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Months paying both homes</div>
                <input
                  className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                  id="in-overlap" type="number" min={0} step={0.5} value={overlapMonths} onChange={(e) => setOverlapMonths(e.target.value)} placeholder={"0"}
                />
              </label>
              {mode === "rent" && (
                <label className="text-sm">
                  <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">Security deposit (refundable)</div>
                  <input
                    className="h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-blue-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800"
                    id="in-deposit" type="number" min={0} value={depositCost} onChange={(e) => setDepositCost(e.target.value)} placeholder={String(Math.round(nz(rentMonthly) * 2))}
                  />
                </label>
              )}
            </div>
          </div>

          {move && (
            <MoveSummary
              move={move}
              fromName={currentCityLabel}
              toName={findCity(toCityId)?.name || stateName}
              hasCurrentIncome={currentSalary.trim() !== ""}
              inputIds={MOVE_IDS}
              buying={mode === "buy"}
            />
          )}
        </div>

        {/* ══════════════════════════ RESULTS ══════════════════════════ */}
        <div id="move-results" className="scroll-mt-4 space-y-3">

          <ChangeNote note={changeNote} onDismiss={dismissChangeNote} />
          <ExampleResultsNotice />

          {/* ── 0. THE ANSWER IN ONE SENTENCE ── */}
          {move && (
            <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] dark:border-violet-900/60 dark:bg-violet-950/20">
              <p className="text-lg font-semibold leading-snug text-slate-900 dark:text-white">
                This move leaves you about {money(Math.abs(move.expected.monthlyChange))} {move.expected.monthlyChange >= 0 ? "more" : "less"} each month.
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-300">
                You will need about {money(move.expected.cashUpfront)} upfront, including refundable deposits.{" "}
                {move.expected.monthsToRecover === null
                  ? "At this monthly change the move does not earn back its one-time costs."
                  : move.expected.monthsToRecover === 0
                    ? "There are no one-time costs to earn back."
                    : move.expected.monthsToRecover > 36
                      ? "Earning back the one-time costs would take over 3 years."
                      : `The one-time costs are earned back in about ${move.expected.monthsToRecover} month${move.expected.monthsToRecover === 1 ? "" : "s"}.`}
              </p>
              {move.estimatedItems.length > 0 && (
                <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {move.estimatedItems.length} of these figures are estimates. Replace them with your own in the fields on the left to firm up the answer.
                </p>
              )}
            </div>
          )}

          {/* ── 1. BOTTOM LINE VERDICT ── */}
          <div className={`rounded-2xl border p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ${vs.border} ${vs.bg}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className={`text-xs font-semibold uppercase tracking-[0.14em] ${vs.label}`}>Bottom Line</div>
                <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">{verdict.level}</div>
              </div>
              <div className={`rounded-full bg-white px-3 py-1 text-xs font-semibold ring-1 dark:bg-slate-800 ${vs.tag}`}>
                Move assessment
              </div>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/70 ring-1 ring-slate-200/50 dark:bg-slate-800/70 dark:ring-slate-700/50">
              <div className={`h-full rounded-full transition-all ${verdict.barColor} ${verdict.barWidth}`} />
            </div>

            <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">{verdict.description}</p>

            {verdict.netWorthNote && (
              <div className="mt-2 rounded-lg bg-white/60 px-3 py-2 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200 dark:bg-slate-800/60 dark:text-emerald-300 dark:ring-emerald-800">
                💼 {verdict.netWorthNote}
              </div>
            )}

            {results.salaryReady && (
              <div className="mt-4 grid gap-2 rounded-xl bg-white/60 p-3 text-sm dark:bg-slate-800/60">
                {Number.isFinite(trueMonthlyLeftover) && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Est. leftover after essentials</span>
                    <span className={`font-semibold ${trueMonthlyLeftover >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                      {money(trueMonthlyLeftover)}
                    </span>
                  </div>
                )}
                {maxSafeHousing > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Aim for housing under</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{money(maxSafeHousing)}/mo</span>
                  </div>
                )}
                {neededSalary != null && neededSalary > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Salary to match current lifestyle<span className="block text-[11px] text-slate-400 dark:text-slate-500">After tax and new-city costs, leaves what you have left over now.</span></span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{money(neededSalary)}</span>
                  </div>
                )}
                {comparable && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-400">COL-equivalent salary<span className="block text-[11px] text-slate-400 dark:text-slate-500">Your salary scaled by how much more or less the new city costs. Ignores taxes.</span></span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{money(comparable.comparableSalary)}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── 1.5 DETAILED MOVE RESULTS ── */}
          {move && (
            <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Detailed move results</div>
              <div className="mb-3 text-xs text-slate-500 dark:text-slate-400">How the monthly change adds up, what the move costs up front, and how far the answer could move if estimated costs are off.</div>

              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Where the monthly change comes from</div>
              <div className="mt-2 grid gap-1.5 text-sm text-slate-700 dark:text-slate-300">
                {([
                  ["Pay after tax, at your current taxes", move.breakdown.salary],
                  ["Tax change from moving", move.breakdown.taxes],
                  ["Housing", move.breakdown.housing],
                  ["Everyday costs", move.breakdown.otherCosts],
                ] as [string, number][]).map(([label, value]) => (
                  <div key={label} className="flex justify-between">
                    <span>{label}</span>
                    <span className={`font-semibold ${value >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>{value >= 0 ? "+" : "-"}{money(Math.abs(value))}</span>
                  </div>
                ))}
                <div className="mt-1 flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
                  <span>Monthly change</span>
                  <span>{move.expected.monthlyChange >= 0 ? "+" : "-"}{money(Math.abs(move.expected.monthlyChange))}</span>
                </div>
              </div>

              <div className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">One-time costs</div>
              <div className="mt-2 grid gap-1.5 text-sm text-slate-700 dark:text-slate-300">
                {([
                  ["Movers or truck", move.oneTime.movers.amount, move.oneTime.movers.estimated],
                  ["Travel and storage", move.oneTime.travel.amount, move.oneTime.travel.estimated],
                  ["Furniture and setup", move.oneTime.setup.amount, move.oneTime.setup.estimated],
                  ["Ending your current lease early", move.oneTime.leaseBreak.amount, move.oneTime.leaseBreak.estimated],
                  [mode === "buy" ? "Closing costs and fees" : "Application and other fees", move.oneTime.fees.amount, move.oneTime.fees.estimated],
                  ...(move.oneTime.overlapMonths > 0 ? [[`Overlapping housing, ${move.oneTime.overlapMonths} month${move.oneTime.overlapMonths === 1 ? "" : "s"}`, move.oneTime.overlapMonths * move.activeHousing, false] as [string, number, boolean]] : []),
                ] as [string, number, boolean][]).map(([label, value, est]) => (
                  <div key={label} className="flex justify-between">
                    <span>{label}{est && <span className="ml-1 text-[11px] text-slate-400 dark:text-slate-500">(estimate)</span>}</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{money(value)}</span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
                  <span>Spent on the move</span>
                  <span>{money(move.expected.spentOneTime)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Refundable deposit{move.oneTime.refundableDeposit.estimated && <span className="ml-1 text-[11px] text-slate-400 dark:text-slate-500">(estimate)</span>}</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{money(move.oneTime.refundableDeposit.amount)}</span>
                </div>
                {move.oneTime.downPayment && (
                  <div className="flex justify-between">
                    <span>Down payment<span className="ml-1 text-[11px] text-slate-400 dark:text-slate-500">(becomes home equity)</span></span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{money(move.oneTime.downPayment.amount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
                  <span>Cash needed upfront</span>
                  <span>{money(move.expected.cashUpfront)}</span>
                </div>
              </div>

              <div className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">If estimated costs are off</div>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[22rem] text-left text-xs">
                  <thead className="text-slate-500 dark:text-slate-400">
                    <tr><th className="py-1.5 font-medium">Case</th><th className="py-1.5 text-right font-medium">Monthly change</th><th className="py-1.5 text-right font-medium">Cash upfront</th><th className="py-1.5 text-right font-medium">Months to earn back</th></tr>
                  </thead>
                  <tbody className="text-slate-700 dark:text-slate-300">
                    {([
                      ["Costs higher than estimated", move.low],
                      ["As estimated", move.expected],
                      ["Costs lower than estimated", move.high],
                    ] as const).map(([label, sc]) => (
                      <tr key={label} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="py-1.5">{label}</td>
                        <td className="py-1.5 text-right font-semibold">{sc.monthlyChange >= 0 ? "+" : "-"}{money(Math.abs(sc.monthlyChange))}</td>
                        <td className="py-1.5 text-right">{money(sc.cashUpfront)}</td>
                        <td className="py-1.5 text-right">{sc.monthsToRecover === null ? "Not earned back" : sc.monthsToRecover === 0 ? "No costs to earn back" : `${sc.monthsToRecover}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">Only figures marked as estimates move between cases; anything you entered stays fixed.</div>
            </div>
          )}

          {/* ── 2. RESULTS DETAIL ── */}
          <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
            <div className="mb-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Results</div>
            <div className="mb-3 text-xs text-slate-500 dark:text-slate-400">
              Planning estimates only
            </div>
            <TaxAssumptionsNote states={[fromState, toState]} omitStates={["ny"]} className="mb-3" />
            <div className="mb-2 space-y-1 text-sm text-slate-600 dark:text-slate-400">
              <div>Current city: <span className="font-semibold text-slate-900 dark:text-slate-100">{currentCityLabel}</span></div>
              <div>Target city: <span className="font-semibold text-slate-900 dark:text-slate-100">{targetCityLabel}</span></div>
            </div>
            <div className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
              <div>Net monthly (current): <span className="font-semibold text-slate-900 dark:text-slate-100">{money(results.netFromMonthly)}</span></div>
              <div>Net monthly (target): <span className="font-semibold text-slate-900 dark:text-slate-100">{money(results.netToMonthly)}</span></div>

              {results.salaryReady && targetBreakdown && (
                <>
                  <div className="mt-2">Gross monthly: <span className="font-semibold text-slate-900 dark:text-slate-100">{money(results.grossMonthly, 2)}</span></div>
                  <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Target city, est. annual taxes
                    </div>
                    <div className="grid gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                      <div className="flex justify-between">
                        <span>Federal income tax</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{money(targetBreakdown.federal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>FICA (SS + Medicare)</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{money(targetBreakdown.fica)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>State income tax</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{money(targetBreakdown.state)}</span>
                      </div>
                      {targetBreakdown.local > 0 && (
                        <div className="flex justify-between">
                          <span>Local income tax</span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">{money(targetBreakdown.local)}</span>
                        </div>
                      )}
                      {targetBreakdown.statePayroll > 0 && (
                        <div className="flex justify-between">
                          <span>State payroll programs (SDI, paid leave)</span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">{money(targetBreakdown.statePayroll)}</span>
                        </div>
                      )}
                      <div className="mt-1 flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
                        <span>Total taxes</span>
                        <span>{money(targetBreakdown.federal + targetBreakdown.fica + targetBreakdown.state + targetBreakdown.local + targetBreakdown.statePayroll)}</span>
                      </div>
                      <div className="flex justify-between text-slate-500 dark:text-slate-400">
                        <span>Effective rate</span>
                        <span>{results.effTaxToPct.toFixed(1)}%</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Current city effective rate: <span className="font-semibold text-slate-900 dark:text-slate-100">{results.effTaxFromPct.toFixed(1)}%</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Includes local city income tax where applicable. PA taxes traditional 401(k) contributions at the state level (most other states exclude them, matching federal treatment), accounted for above.
                  </div>
                </>
              )}

              {mode === "buy" ? (
                <>
                  <div className="mt-2 font-semibold text-slate-900 dark:text-slate-100">Monthly housing (buy)</div>
                  <div className="grid gap-1 text-sm">
                    <div>Principal + Interest: <span className="font-semibold text-slate-900 dark:text-slate-100">{money(results.buy.principalInterest, 2)}</span></div>
                    <div>Property tax: <span className="font-semibold text-slate-900 dark:text-slate-100">{money(results.buy.propertyTax, 2)}</span></div>
                    <div>Home insurance: <span className="font-semibold text-slate-900 dark:text-slate-100">{money(results.buy.homeInsurance, 2)}</span></div>
                    <div>HOA: <span className="font-semibold text-slate-900 dark:text-slate-100">{money(results.buy.hoa, 2)}</span></div>
                    <div>PMI: <span className="font-semibold text-slate-900 dark:text-slate-100">{money(results.pmiMonthly, 2)}</span></div>
                    <div className="pt-2">Total: <span className="font-bold text-slate-900 dark:text-slate-100">{money(results.buyTotal, 2)}</span></div>
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-2 font-semibold text-slate-900 dark:text-slate-100">Monthly housing (rent)</div>
                  <div>Total (rent + renter&apos;s ins + parking): <span className="font-bold text-slate-900 dark:text-slate-100">{money(results.rentTotal, 2)}</span></div>
                </>
              )}

              <div className="mt-2">
                Housing % of net (target):{" "}
                <span className="font-semibold text-slate-900 dark:text-slate-100">{Number.isFinite(results.pct) ? results.pct.toFixed(1) + "%" : "—"}</span>
              </div>

              <div className="mt-4 space-y-1 border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <div>Results are estimates only. No information entered is stored or shared.</div>
                <div>Tax estimates include federal income tax, FICA, state income tax, and supported local city income taxes where applicable.</div>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Tip: Your URL updates as you type, copy the page link to share this scenario.
              </div>
            </div>
          </div>

          {/* ── 3. MONTHLY FLEXIBILITY ── */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] dark:border-amber-900/60 dark:bg-amber-950/20">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400">Monthly Flexibility</div>
                <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                  {results.netToMonthly > 0 ? money(monthlyFlexibility, 2) : "—"}
                </div>
              </div>
              <div className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200 dark:bg-slate-800 dark:text-amber-300 dark:ring-amber-800">
                After housing
              </div>
            </div>
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-amber-100 dark:bg-slate-800/80 dark:ring-amber-900/40">
              <div className={`h-full rounded-full ${
                !results.netToMonthly ? "w-[0%] bg-slate-300"
                : monthlyFlexibility >= 3000 ? "w-[92%] bg-emerald-500"
                : monthlyFlexibility >= 2000 ? "w-[76%] bg-emerald-400"
                : monthlyFlexibility >= 1000 ? "w-[58%] bg-amber-400"
                : monthlyFlexibility >= 500  ? "w-[40%] bg-orange-400"
                : "w-[24%] bg-rose-400"
              }`} />
            </div>
            <div className="mt-3 text-sm text-slate-700 dark:text-slate-300">
              {!results.netToMonthly
                ? "Add salary and housing inputs to estimate how much room you have left each month."
                : `What's left each month in ${targetCityLabel} after housing, before groceries, utilities, and other essentials.`}
            </div>
          </div>

          {/* ── 4. TRUE MONTHLY LEFTOVER ── */}
          {hasCOLData && results.salaryReady && (
            <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] dark:border-violet-900/60 dark:bg-violet-950/20">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-700 dark:text-violet-400">True Monthly Leftover</div>
                  <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">{money(trueMonthlyLeftover, 2)}</div>
                </div>
                <div className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-violet-700 ring-1 ring-violet-200 dark:bg-slate-800 dark:text-violet-300 dark:ring-violet-800">
                  After essentials
                </div>
              </div>
              <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-violet-100 dark:bg-slate-800/80 dark:ring-violet-900/40">
                <div className={`h-full rounded-full ${
                  trueMonthlyLeftover <= 0  ? "w-[4%] bg-rose-400"
                  : trueMonthlyLeftover >= 2000 ? "w-[90%] bg-emerald-500"
                  : trueMonthlyLeftover >= 1000 ? "w-[68%] bg-emerald-400"
                  : trueMonthlyLeftover >= 400  ? "w-[48%] bg-amber-400"
                  : "w-[28%] bg-orange-400"
                }`} />
              </div>
              <div className="mt-3 grid gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                <div className="flex justify-between">
                  <span>Net monthly (target)</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{money(results.netToMonthly, 2)}</span>
                </div>
                {(
                  [
                    ["Housing",                  results.activeHousing],
                    ["Est. groceries",            effectiveGroceries],
                    ["Est. utilities",            effectiveUtilities],
                    ["Est. transportation",       effectiveTransport],
                    ["Est. dining out",           effectiveDining],
                    ["Est. subscriptions & misc", effectiveMisc],
                  ] as [string, number][]
                ).map(([label, val]) => (
                  <div key={label} className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>{label}</span>
                    <span>− {money(val, 2)}</span>
                  </div>
                ))}
                <div className="mt-1 flex justify-between border-t border-violet-200 pt-1.5 font-semibold text-slate-900 dark:border-violet-800 dark:text-slate-100">
                  <span>Leftover</span>
                  <span className={trueMonthlyLeftover >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
                    {money(trueMonthlyLeftover, 2)}
                  </span>
                </div>
              </div>
              <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Essential cost estimates are based on city cost-of-living index data.
              </div>
            </div>
          )}

          {/* ── 5. CURRENT VS TARGET COMPARISON ── */}
          {hasCOLData && results.salaryReady && currentHousingActual != null && (
            <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
              <div className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">Current vs. Target</div>
              {isCurrentHousingEstimated && (
                <div className="mb-3 text-xs text-slate-500 dark:text-slate-400">
                  Current housing is{" "}
                  <span className="font-semibold text-amber-700 dark:text-amber-400">estimated</span>{" "}
                  {mode === "rent" && fromCity && typeof fromCity.defaultRent === "number"
                    ? <>from the typical rent in {fromCity.name} plus your renter&apos;s insurance and parking, not your actual number.</>
                    : <>from your selected target housing cost and the city housing index, not your actual number.</>}{" "}
                  Enter your real amount above for a precise comparison.
                </div>
              )}
              <div className="overflow-x-auto overscroll-x-contain" role="region" aria-label="Current and target cost comparison" tabIndex={0}>
              <table className="w-full min-w-[30rem] text-sm">
                <thead>
                  <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    <th className="pb-2 text-left">Metric</th>
                    <th className="pb-2 text-right">{currentCityLabel}</th>
                    <th className="pb-2 text-right">{targetCityLabel}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-2 text-slate-600 dark:text-slate-400">Net monthly</td>
                    <td className="py-2 text-right font-semibold text-slate-900 dark:text-slate-100">{money(results.netFromMonthly)}</td>
                    <td className="py-2 text-right font-semibold text-slate-900 dark:text-slate-100">{money(results.netToMonthly)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-slate-600 dark:text-slate-400">Housing</td>
                    <td className="py-2 text-right font-semibold text-slate-900 dark:text-slate-100">
                      {money(currentHousingActual)}
                      {isCurrentHousingEstimated && <span className="ml-1 text-xs font-normal text-slate-400 dark:text-slate-500">est.</span>}
                    </td>
                    <td className="py-2 text-right font-semibold text-slate-900 dark:text-slate-100">{money(results.activeHousing)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-slate-600 dark:text-slate-400">Essentials</td>
                    <td className="py-2 text-right font-semibold text-slate-900 dark:text-slate-100">{money(currentEssentialNonHousing)}</td>
                    <td className="py-2 text-right font-semibold text-slate-900 dark:text-slate-100">{money(targetEssentialNonHousing)}</td>
                  </tr>
                  <tr className="font-semibold">
                    <td className="py-2 text-slate-900 dark:text-slate-100">Left after essentials</td>
                    <td className="py-2 text-right">
                      <span className={currentTrueLeftover != null && currentTrueLeftover >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
                        {currentTrueLeftover != null ? money(currentTrueLeftover) : "—"}
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      <span className={trueMonthlyLeftover >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
                        {money(trueMonthlyLeftover)}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
              </div>
              {flexibilityDelta != null && (
                <div className={`mt-3 rounded-xl px-3 py-2 text-sm font-semibold ${flexibilityDelta >= 0 ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300" : "bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-300"}`}>
                  {flexibilityDelta >= 0
                    ? `Your move adds about ${money(Math.abs(flexibilityDelta))}/mo in room.`
                    : `You'd likely lose about ${money(Math.abs(flexibilityDelta))}/mo in flexibility.`}
                </div>
              )}
            </div>
          )}

          {/* ── 6. COMPARABLE SALARY ── */}
          {comparable && (
            <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
              <div className="text-xs font-semibold tracking-widest text-slate-500 dark:text-slate-400">COMPARABLE SALARY</div>
              <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">{money(comparable.comparableSalary)}</div>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {comparable.toCityName} is roughly{" "}
                <span className="font-semibold text-slate-900 dark:text-slate-100">{Math.abs(comparable.pctLessMore).toFixed(0)}%</span>{" "}
                {comparable.pctLessMore >= 0 ? "less" : "more"} expensive than {comparable.fromCityName}.
              </p>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Based on housing, transportation, and essential cost weighting.</div>
              <Link
                href={mortgageHref}
                className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
              >
                See if you can afford to buy in {comparable.toCityName} (your numbers carry over) →
              </Link>
              <button
                type="button"
                className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
                onClick={() => {
                  const salaryN = Math.round(n(salary));
                  const url = salaryN > 0
                    ? `https://www.relocationbynumbers.com/fire-calculator?income=${salaryN}`
                    : "https://www.relocationbynumbers.com/fire-calculator";
                  window.open(url, "_blank", "noopener,noreferrer");
                }}
              >
                See your FIRE number after this move →
              </button>
            </div>
          )}

          {/* ── 6.5 NEGOTIATION RANGE ── */}
          {negotiationEstimate && (
            <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] dark:border-violet-900/60 dark:bg-violet-950/20">
              <div className="text-xs font-semibold tracking-widest text-violet-700 dark:text-violet-400">NEGOTIATION RANGE</div>

              {negotiationEstimate.aheadOfTarget ? (
                <>
                  <div className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                    Your offer already covers the move
                  </div>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    {money(negotiationEstimate.currentOffer)}{" "}
                    is at or above what&apos;s typically needed to match your
                    current budget in {negotiationEstimate.toCityName}, which is{" "}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{negotiationEstimate.costDeltaPct.toFixed(0)}%</span>{" "}
                    {negotiationEstimate.costDeltaDirection} expensive than {negotiationEstimate.fromCityName}. You may have
                    room to negotiate for equity, remote flexibility, or other terms instead of base salary.
                  </p>
                </>
              ) : (
                <>
                  <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">{money(negotiationEstimate.suggestedAsk)}</div>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    Suggested starting ask for a role in {negotiationEstimate.toCityName}, about{" "}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{negotiationEstimate.gapPct.toFixed(0)}% higher</span>{" "}
                    than your current offer of {money(negotiationEstimate.currentOffer)}, based on the cost-of-living
                    difference and what it takes to keep your monthly budget where it is today.
                  </p>
                </>
              )}

              <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                This is a planning estimate, not a guarantee, use it as a starting point for your own research and negotiation.
              </div>
            </div>
          )}

          {/* ── 1.6 ASSUMPTIONS ── */}
          {move && (
            <AssumptionsCard
              replaceHint="City data and planning assumptions are starting estimates. Replace them with a real rent quote, your own bills and moving quotes in the fields on the left to firm up the answer."
              items={[
                { label: "Offer salary", value: money(n(salary)), source: salary === "150000" ? "sample" : "yours" },
                { label: "Current salary", value: currentSalary.trim() === "" ? "Same as offer" : money(nz(currentSalary)), source: currentSalary.trim() === "" ? "planning" : "yours", note: currentSalary.trim() === "" ? "Enter your current salary if it differs" : undefined },
                mode === "buy"
                  ? { label: "Home price", value: money(nz(homePrice)), source: typed.home ? "yours" : "city" }
                  : { label: "Monthly rent in the new city", value: money(nz(rentMonthly)), source: typed.rent ? "yours" : "city" },
                { label: "Groceries", value: `${money(effectiveGroceries)}/mo`, source: colGroceries.trim() === "" ? "city" : "yours", note: colGroceries.trim() === "" ? "National budget scaled by the city's BEA price level" : undefined },
                { label: "Utilities", value: `${money(effectiveUtilities)}/mo`, source: colUtilities.trim() === "" ? "city" : "yours", note: colUtilities.trim() === "" ? "National budget scaled by the city's BEA price level" : undefined },
                { label: "Transportation", value: `${money(effectiveTransport)}/mo`, source: colTransport.trim() === "" ? "city" : "yours", note: colTransport.trim() === "" ? "National budget scaled by the city's BEA price level" : undefined },
                { label: "Dining out", value: `${money(effectiveDining)}/mo`, source: colDining.trim() === "" ? "planning" : "yours" },
                { label: "Subscriptions and misc", value: `${money(effectiveMisc)}/mo`, source: colMisc.trim() === "" ? "planning" : "yours" },
                { label: "Movers or truck", value: money(move.oneTime.movers.amount), source: move.oneTime.movers.estimated ? "planning" : "yours" },
                { label: "Travel and storage", value: money(move.oneTime.travel.amount), source: move.oneTime.travel.estimated ? "planning" : "yours" },
                { label: "Furniture and setup", value: money(move.oneTime.setup.amount), source: move.oneTime.setup.estimated ? "planning" : "yours" },
                { label: "Refundable deposit", value: money(move.oneTime.refundableDeposit.amount), source: move.oneTime.refundableDeposit.estimated ? "planning" : "yours" },
              ]}
            />
          )}

          {/* ── 7. SHARE ── */}
          <div className="rounded-2xl border border-slate-200 bg-white/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Share this scenario</div>
                <div className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                  Copy your current comparison link and send it to a partner, friend, or future self. Your net worth is left out of the link.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const shareUrl = new URL(window.location.href);
                    const shareText = mode === "rent"
                      ? `My relocation scenario: ${currentCityLabel} → ${targetCityLabel}. Monthly flexibility ${money(monthlyFlexibility, 0)} after housing.`
                      : `My relocation scenario: ${currentCityLabel} → ${targetCityLabel}. Comparing take-home pay, housing costs, and affordability with Relocation by Numbers.`;
                    const canNativeShare = typeof navigator !== "undefined" && "share" in navigator;
                    if (canNativeShare) {
                      await (navigator as Navigator & { share: (data: { title?: string; text?: string; url?: string }) => Promise<void> }).share({
                        title: "My Relocation Scenario", text: shareText, url: shareUrl.toString(),
                      });
                      setShareStatus("shared");
                    } else {
                      await navigator.clipboard.writeText(shareUrl.toString());
                      setShareStatus("copied");
                    }
                    window.setTimeout(() => setShareStatus("idle"), 2500);
                  } catch (err) {
                    console.error("Share failed", err);
                    try {
                      await navigator.clipboard.writeText(window.location.href);
                      setShareStatus("copied");
                      window.setTimeout(() => setShareStatus("idle"), 2500);
                    } catch (clipboardErr) {
                      console.error("Clipboard failed", clipboardErr);
                      setShareStatus("error");
                      window.setTimeout(() => setShareStatus("idle"), 2500);
                    }
                  }
                }}
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {shareStatus === "copied" ? "Link copied!" : shareStatus === "shared" ? "Shared!" : shareStatus === "error" ? "Share failed" : "Share scenario"}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Export CSV
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Export PDF
              </button>
              </div>
            </div>
          </div>

          {/* ── 8. SAVED SCENARIOS ── */}
          <SavedScenariosPanel getCurrentScenario={getCurrentScenario} />

        </div>
      </div>
    </div>
  );
}
