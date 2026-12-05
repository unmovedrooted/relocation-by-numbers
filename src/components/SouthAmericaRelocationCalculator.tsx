"use client";

import ChangeNote from "./ChangeNote";
import { SHORT_RUNWAY_MONTHS } from "@/lib/moveVerdict";
import { useChangeNote } from "@/lib/useChangeNote";
import MobileResultBar from "./MobileResultBar";
import ExampleResultsNotice from "./ExampleResultsNotice";
import InternationalAnswer from "./InternationalAnswer";
import { useEffect, useMemo, useState, useSyncExternalStore, useCallback } from "react";
import { readAddress, writeAddress } from "../lib/heldFigures";
import HeldHint from "./HeldHint";
import { usWageEffectiveRate } from "@/lib/usCityTax";
import CalculatorImmediateNumberField from "./calculator-form/CalculatorImmediateNumberField";
import CalculatorSelect from "./calculator-form/CalculatorSelect";
import SavedScenariosPanel from "./SavedScenariosPanel";
import FireAbroadLink from "./FireAbroadLink";
import UsTaxQuestion from "./UsTaxQuestion";
import { US_SELF_EMPLOYED_KEY, US_TAX_STATUS_KEY } from "@/lib/internationalTaxes";
import { downloadPdfReport, type PdfRow } from "@/lib/pdfExport";
import {
  INTERNATIONAL_COUNTRIES,
  getCountryByCode,
} from "@/lib/internationalCountries";
import {
  citiesForCountry,
  getInternationalCityByCode,
} from "@/lib/internationalCities";
import { getCityDefaultsByCode } from "@/lib/internationalCityDefaults";
import { estimateInternationalTax } from "@/lib/internationalTaxes";
import { getCityCostMultipliers } from "@/lib/internationalCityCosts";
import { USD_TO_LOCAL, COUNTRY_CURRENCY } from "@/lib/internationalFx";
import { calculateSouthAmericaCarCost } from "@/lib/southAmericaCarCost";
import { createSouthAmericaInitialState, SOUTH_AMERICA_DEFAULT_STATE } from "@/lib/southAmericaCalculatorState";
import { setShared } from "@/lib/shareParams";
import {
  applySouthAmericaScenarioVersion,
  getSouthAmericaFieldInputUnit,
  southAmericaInputToUsd,
  type SouthAmericaDestinationCostField,
  type SouthAmericaScenarioContract,
} from "@/lib/southAmericaCurrencyContract";
import AdSlot from "./AdSlot";
import { estimateMortgageMonthly } from "@/lib/mortgage";
import { estimateHomePriceFromRent, DEFAULT_TAX_INSURANCE_PCT } from "@/lib/compareEngines/homePrice";

// ---------------------------------------------------------------------------
// SOUTH AMERICA CONFIG
// ---------------------------------------------------------------------------

const SOUTH_AMERICA_COUNTRY_CODES = new Set([
  "CO", "BR", "AR", "CL", "PE", "EC", "UY", "PY", "BO", "GY","SR", "VE",
]);

const SOUTH_AMERICA_VISA_CONTEXT: Record<string, {
  program: string;
  notes: string;
  estimatedFee: number;
  icon: string;
  highlight?: string;
  warning?: string;
}> = {
  CO: {
    icon: "🇨🇴",
    program: "Digital Nomad Visa / Pensionado / Migrant Visa",
    highlight: "Digital Nomad Visa, 3 monthly minimum wages",
    notes: "Colombia's Digital Nomad Visa (V) is one of the most accessible in the world, remote workers qualify with income of at least three Colombian monthly minimum wages (SMMLV), which is about COP 5.25 million a month in 2026 (SMMLV COP 1,750,905); the dollar equivalent moves with the exchange rate. The pensioner category uses the same three-minimum-wage rule. Check the current amounts on the Cancillería site before applying. Migrant Visa (M) leads to permanent residency after 5 years of continuous stay. Medellín and Bogotá are the continent's top expat hubs. Cost of living is very low by North American and European standards.",
    estimatedFee: 160,
  },
  BR: {
    icon: "🇧🇷",
    program: "Digital Nomad Visa / Retirement Visa / VITEM V",
    highlight: "Digital Nomad Visa",
    notes: "Brazil's Digital Nomad Visa requires $1,500/mo income and is valid for 1 year, renewable for another year. Retirement Visa (Aposentado) needs $2,000/mo pension income. VITEM V is a temporary work visa for those with a job offer. Brazil is the continent's largest economy, São Paulo is a global city, while smaller cities like Florianópolis and Curitiba offer excellent quality of life at lower costs.",
    estimatedFee: 180,
  },
  AR: {
    icon: "🇦🇷",
    program: "Rentista Visa / Pensionado / Digital Nomad (Nómade Digital)",
    highlight: "Rentista Visa",
    warning: "Argentina's parallel exchange rate means your USD purchasing power is often significantly higher than official rates suggest. Verify current rates before planning.",
    notes: "Argentina's Rentista Visa requires proof of regular income (~$800/mo). Pensionado Visa for retirees. Argentina launched a Digital Nomad Visa (Nómade Digital) in 2022. High inflation and periodic economic instability are key considerations, many expats hold USD savings and convert as needed. Buenos Aires remains one of the most culturally rich cities in the Americas at a fraction of Western costs.",
    estimatedFee: 180,
  },
  CL: {
    icon: "🇨🇱",
    program: "Temporary Residence / Digital Nomad Visa",
    highlight: "Digital Nomad Visa",
    notes: "Chile is one of the more stable and developed economies in South America. Santiago offers a high quality of life, though at a higher cost than many other regional destinations. Remote-work and temporary residence pathways may be available depending on citizenship, income, and current immigration rules, so verify requirements directly before planning around them.",
    estimatedFee: 180,
  },
  PE: {
    icon: "🇵🇪",
    program: "Temporary Residence / Rentista Visa",
    highlight: "Rentista Visa",
    notes: "Peru's Rentista Visa is available for those with $1,000+/mo in passive income. Temporary Residence can be obtained with a job offer or business registration. No dedicated digital nomad visa yet, many remote workers use tourist visa extensions (183 days). Lima has a growing expat scene and world-class cuisine. Cusco and Arequipa are popular alternatives with lower costs and high quality of life.",
    estimatedFee: 150,
  },
  EC: {
  icon: "🇪🇨",
  program: "Temporary Residence / Pensioner Visa / Rentista",
  highlight: "Pensioner visa option",
  notes: "Ecuador is popular with retirees and remote workers because of its lower living costs and established expat communities in Quito, Cuenca, and Manta. Pensioner and rentista-style residency paths are common planning routes. Ecuador is dollarized, no currency conversion complexity. Healthcare and rent can be materially lower than in many North American cities.",
  estimatedFee: 150,
},
UY: {
  icon: "🇺🇾",
  program: "Temporary Residence / Residency by Income",
  highlight: "Stable residency path",
  notes: "Uruguay is one of the most stable and institutionally predictable countries in South America. Montevideo is the main expat hub, with Punta del Este attracting retirees and higher-budget movers. Costs are often higher than elsewhere in the region, but governance, infrastructure, and quality of life are major draws.",
  estimatedFee: 180,
},
PY: {
  icon: "🇵🇾",
  program: "Temporary Residence / Permanent Residency Path",
  highlight: "Territorial tax system, low tax burden",
  notes: "Paraguay is often considered by budget-conscious movers because housing and day-to-day costs can be relatively low. Asunción is the main relocation hub. Paraguay's territorial tax system may mean foreign-source income is treated differently from locally-earned income, but tax treatment depends on your specific situation and residency status. Verify with a local advisor before treating this as a planning assumption.",
  estimatedFee: 140,
},
BO: {
  icon: "🇧🇴",
  program: "Temporary Residence / Work or Income-Based Residency",
  highlight: "Lower-cost destination",
  notes: "Bolivia can offer some of the lowest living costs in South America, especially outside premium neighborhoods in La Paz and Santa Cruz. Administrative processes can be slower and less standardized than in neighboring countries, so budget extra time and cash buffer for setup.",
  estimatedFee: 140,
},
GY: {
  icon: "🇬🇾",
  program: "Temporary Stay / Work Permit / Residency",
  highlight: "English-speaking destination",
  notes: "Guyana stands out as the only English-speaking country in South America. Georgetown is the main destination for expats and business relocations. Costs can be less predictable than expected, especially for imported goods and expat-oriented housing, so use a conservative budget buffer.",
  estimatedFee: 170,
},
SR: {
  icon: "🇸🇷",
  program: "Temporary Residence / Work or Family-Based Residency",
  highlight: "Smaller, emerging expat market",
  notes: "Suriname is a smaller relocation market with more limited mainstream expat data than larger South American countries. Paramaribo is the key planning city. Treat all cost and tax estimates as simplified planning figures and verify locally before committing.",
  estimatedFee: 160,
},
VE: {
  icon: "🇻🇪",
  program: "Temporary Residence / Work or Family-Based Residency",
  highlight: "Use with extra caution, simplified estimates only",
  warning: "Exchange rate volatility, inflation, and policy changes can make all planning estimates stale very quickly. Verify every assumption independently before making any decisions.",
  notes: "Venezuela is included for geographic completeness. All cost, tax, and currency figures here are simplified planning estimates and should be treated as directional only. FX controls, rapid inflation, and policy changes mean assumptions can become stale quickly. Verify every figure independently before using this for any planning decision.",
  estimatedFee: 150,
},
};

function convertLocalToUsd(amountLocal: number, countryCode: string): number {
  const rate = USD_TO_LOCAL[countryCode] ?? 1;
  return rate > 0 ? amountLocal / rate : amountLocal;
}

function convertUsdToLocal(amountUsd: number, countryCode: string): number {
  const rate = USD_TO_LOCAL[countryCode] ?? 1;
  return amountUsd * rate;
}

const COUNTRY_TO_CURRENCY = COUNTRY_CURRENCY;

type Mode = "working" | "retired";
type FilingStatus = "single" | "married";
type SalaryType = "remote" | "local" | "freelance";
type FurnishedType = "furnished" | "unfurnished";
type YesNo = "yes" | "no";
type CurrencyDisplay = "USD" | "CURRENT" | "DESTINATION";
type HousingMode = "rent" | "buy";

function money(n: number, digits: number = 0, currency: string = "USD") {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
}

function setQS(params: URLSearchParams) { writeAddress(params); }

// FIX 3: Updated thresholds for housing + living costs combined
// With no income there is no cost-to-income ratio to rate: show that, not the comfortable band a zero ratio would give.
const NO_INCOME_BAND = { band: "—", label: "Enter your income", note: "Add your income to see how comfortable these costs are." };

function getReadinessBand(ratio: number) {
  if (ratio <= 0.60) return { band: "A", label: "Comfortable", note: "Total essential costs look healthy relative to your estimated net income." };
  if (ratio <= 0.75) return { band: "B", label: "Manageable", note: "Doable, but keep an eye on recurring costs and setup cash." };
  if (ratio <= 0.90) return { band: "C", label: "Tight", note: "Possible, but the margin for error is thinner." };
  return { band: "D", label: "Stretched", note: "Essential costs are taking up a very large share of the budget." };
}

function getSalaryTypeMultiplier(salaryType: SalaryType) {
  if (salaryType === "local") return 0.9;
  if (salaryType === "freelance") return 0.82;
  return 1;
}

const inputCls = "h-11 w-full rounded-xl bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 ring-1 ring-slate-200 dark:ring-slate-800 shadow-inner outline-none transition focus:bg-white focus:dark:bg-slate-900 focus:ring-4 focus:ring-amber-500/15 focus:dark:ring-amber-500/15";
const selectCls = "h-11 w-full rounded-xl bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 shadow-inner ring-1 ring-slate-200 dark:ring-slate-800 outline-none transition focus:bg-white focus:dark:bg-slate-900 focus:ring-4 focus:ring-amber-500/15 focus:dark:ring-amber-500/15";
const labelHeadCls = "mb-1 text-xs font-medium leading-4 text-slate-600 dark:text-slate-400";

function InfoTip({ text, align = "left" }: { text: string; align?: "left" | "right" | "center" }) {
  const positionClass = align === "right" ? "right-0" : align === "center" ? "left-1/2 -translate-x-1/2" : "left-0";
  return (
    <span className="group relative ml-1 inline-flex align-middle">
      <span role="button" tabIndex={0} onClick={(e) => e.preventDefault()} aria-label="More info" className="relative cursor-help before:absolute before:-inset-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-bold text-slate-700 dark:text-slate-300 shadow-sm transition hover:bg-slate-50 hover:dark:bg-slate-950">
        i
      </span>
      <span className={`pointer-events-none absolute top-full z-50 mt-2 hidden max-w-[calc(100vw-2rem)] w-72 rounded-xl bg-slate-900 px-3 py-2 text-xs leading-5 text-white shadow-xl group-hover:block group-focus-within:block ${positionClass}`}>
        {text}
      </span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// VISA CONTEXT CARD, South America-specific
// ---------------------------------------------------------------------------
function VisaContextCard({ countryCode }: { countryCode: string }) {
  const ctx = SOUTH_AMERICA_VISA_CONTEXT[countryCode];
  if (!ctx) return null;

  return (
    <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex-shrink-0 text-xl">{ctx.icon}</div>
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300">
            Visa &amp; Permit Context
          </div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{ctx.program}</div>
          <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-300">{ctx.notes}</p>

          {ctx.warning && (
            <div className="mt-3 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-100 dark:bg-amber-900/40 px-3 py-2 text-xs leading-5 text-amber-800 dark:text-amber-200">
              ⚠️ {ctx.warning}
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-3">
            {ctx.highlight && (
              <span className="inline-flex items-center rounded-full bg-amber-100 dark:bg-amber-900/40 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 ring-1 ring-amber-200 dark:ring-amber-800">
                {ctx.highlight}
              </span>
            )}
            <span className="inline-flex items-center rounded-full bg-white dark:bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 ring-1 ring-slate-200 dark:ring-slate-800">
              Est. permit fee: {money(ctx.estimatedFee, 0, "USD")}
            </span>
          </div>

          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Visa requirements vary by citizenship and change frequently. Always verify with official government sources and an immigration attorney.
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// MAIN COMPONENT
// ---------------------------------------------------------------------------
function subscribeToClientReady() {
  return () => {};
}

function getClientHydrationSnapshot() {
  return `client:${readAddress().toString()}`;
}

function getServerHydrationSnapshot() {
  return "server";
}

function SouthAmericaRelocationCalculatorContent({ initialSearch, urlReady }: { initialSearch: string; urlReady: boolean }) {
  const initial = useMemo(() => createSouthAmericaInitialState(
    new URLSearchParams(initialSearch),
    (countryCode) => SOUTH_AMERICA_COUNTRY_CODES.has(countryCode),
    (countryCode) => citiesForCountry(countryCode)[0]?.code ?? "",
    (cityCode, countryCode) => citiesForCountry(countryCode).some((city) => city.code === cityCode),
  ), [initialSearch]);
  const [scenarioContract] = useState<SouthAmericaScenarioContract>(initial.scenarioContract);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "shared" | "error">("idle");

  const [mode, setMode] = useState<Mode>(initial.mode);
  const [usTaxStatus, setUsTaxStatus] = useState("");
  const [usSelfEmployed, setUsSelfEmployed] = useState("");
  const [salary, setSalary] = useState<string>(initial.salary);
  const [retirementIncome, setRetirementIncome] = useState<string>(initial.retirementIncome);
  const [filing, setFiling] = useState<FilingStatus>(initial.filing);

  // Default: from US NYC, to Medellín
  const [fromCountry, setFromCountry] = useState<string>(initial.fromCountry);
  const [toCountry, setToCountry] = useState<string>(initial.toCountry);
  const [fromCityCode, setFromCityCode] = useState<string>(initial.fromCityCode);
  const [toCityCode, setToCityCode] = useState<string>(initial.toCityCode);

  const [currencyDisplay, setCurrencyDisplay] = useState<CurrencyDisplay>(initial.currencyDisplay);
  const [salaryType, setSalaryType] = useState<SalaryType>(initial.salaryType);
  const [adults, setAdults] = useState<string>(initial.adults);
  const [children, setChildren] = useState<string>(initial.children);

  const [destinationRent, setDestinationRent] = useState<string>(initial.destinationRent);
  const [depositRequired, setDepositRequired] = useState<string>(initial.depositRequired);
  const [firstMonthRent, setFirstMonthRent] = useState<string>(initial.firstMonthRent);
  const [lastMonthRent, setLastMonthRent] = useState<string>(initial.lastMonthRent);
  const [furnished, setFurnished] = useState<FurnishedType>(initial.furnished);
  const [utilitiesIncluded, setUtilitiesIncluded] = useState<YesNo>(initial.utilitiesIncluded);

  const [groceries, setGroceries] = useState<string>(initial.groceries);
  const [utilities, setUtilities] = useState<string>(initial.utilities);
  const [transportation, setTransportation] = useState<string>(initial.transportation);
  const [healthcare, setHealthcare] = useState<string>(initial.healthcare);

  const [visaCost, setVisaCost] = useState<string>(initial.visaCost);
  const [flightCost, setFlightCost] = useState<string>(initial.flightCost);
  const [shippingCost, setShippingCost] = useState<string>(initial.shippingCost);
  const [temporaryStay, setTemporaryStay] = useState<string>(initial.temporaryStay);
  const [adminFees, setAdminFees] = useState<string>(initial.adminFees);
  const [furnitureSetup, setFurnitureSetup] = useState<string>(initial.furnitureSetup);
  const [emergencyCashBuffer, setEmergencyCashBuffer] = useState<string>(initial.emergencyCashBuffer);
  const [currentSavings, setCurrentSavings] = useState<string>(initial.currentSavings);
  const [needCar, setNeedCar] = useState<YesNo>(initial.needCar);
  const [carCostMonthly, setCarCostMonthly] = useState<string>(initial.carCostMonthly);

  const [housingMode, setHousingMode] = useState<HousingMode>(() => {
    const v = new URLSearchParams(initialSearch).get("housingMode");
    return v === "buy" ? "buy" : "rent";
  });
  const [buyDownPct, setBuyDownPct] = useState<string>(() => new URLSearchParams(initialSearch).get("buyDown") ?? "20");
  const [buyRatePct, setBuyRatePct] = useState<string>(() => new URLSearchParams(initialSearch).get("buyRate") ?? "7");
  const [buyTermYears, setBuyTermYears] = useState<string>(() => new URLSearchParams(initialSearch).get("buyTerm") ?? "30");

  // Costs, income, savings and counts are never negative: a negative entry is treated as zero, not as money back.
  const nz = (v: string) => { const x = Number(v); return Number.isFinite(x) ? Math.max(0, x) : 0; };

  const allCountriesSorted = useMemo(() =>
    [...INTERNATIONAL_COUNTRIES].sort((a, b) => a.name.localeCompare(b.name)), []
  );

  const southAmericaCountriesSorted = useMemo(() =>
    [...INTERNATIONAL_COUNTRIES]
      .filter(c => SOUTH_AMERICA_COUNTRY_CODES.has(c.code))
      .sort((a, b) => a.name.localeCompare(b.name)),
    []
  );

  const fromCities = useMemo(() =>
    [...citiesForCountry(fromCountry)].sort((a, b) =>
      a.name.trim().localeCompare(b.name.trim(), undefined, { sensitivity: "base" })
    ), [fromCountry]
  );

  const toCities = useMemo(() =>
    [...citiesForCountry(toCountry)].sort((a, b) =>
      a.name.trim().localeCompare(b.name.trim(), undefined, { sensitivity: "base" })
    ), [toCountry]
  );

  const originCurrency = COUNTRY_TO_CURRENCY[fromCountry] ?? "USD";
  const destinationCurrency = COUNTRY_TO_CURRENCY[toCountry] ?? "USD";
  const destinationInputCurrency = scenarioContract.destinationInputUnit === "usd" ? "USD" : destinationCurrency;
  const destinationFieldCurrency = (field: SouthAmericaDestinationCostField) =>
    getSouthAmericaFieldInputUnit(scenarioContract, field) === "usd" ? "USD" : destinationCurrency;

  const displayAmount = useCallback((amountUsd: number, digits: number = 0) => {
    if (currencyDisplay === "CURRENT") return money(convertUsdToLocal(amountUsd, fromCountry), digits, COUNTRY_TO_CURRENCY[fromCountry] ?? "USD");
    if (currencyDisplay === "DESTINATION") return money(convertUsdToLocal(amountUsd, toCountry), digits, COUNTRY_TO_CURRENCY[toCountry] ?? "USD");
    return money(amountUsd, digits, "USD");
  }, [currencyDisplay, fromCountry, toCountry]);

  const fromCityLabel = getInternationalCityByCode(fromCityCode)?.name ?? "Current city";
  const toCityLabel = getInternationalCityByCode(toCityCode)?.name ?? "Target city";

  const currentCityDefaults = useMemo(() => getCityDefaultsByCode(fromCityCode), [fromCityCode]);
  const targetCityDefaults = useMemo(() => getCityDefaultsByCode(toCityCode), [toCityCode]);
  const fromCityMultipliers = useMemo(() => getCityCostMultipliers(fromCityCode), [fromCityCode]);
  const toCityMultipliers = useMemo(() => getCityCostMultipliers(toCityCode), [toCityCode]);

  function applyCityDefaults(cityCode: string) {
    const d = getCityDefaultsByCode(cityCode);
    if (!d) return;
    setDestinationRent(String(d.monthlyDefaults.rent));
    setDepositRequired(String(d.monthlyDefaults.rent * d.housing.depositMonths));
    setFirstMonthRent(String(d.monthlyDefaults.rent));
    setLastMonthRent(String(d.housing.lastMonthRentDefault));
    setUtilitiesIncluded(d.housing.utilitiesIncludedDefault);
    setGroceries(String(d.monthlyDefaults.groceries));
    setUtilities(String(d.monthlyDefaults.utilities));
    setTransportation(String(d.monthlyDefaults.transport));
    setHealthcare(String(d.monthlyDefaults.healthcare));
    setVisaCost(String(d.startupCosts.visa));
    setFlightCost(String(d.startupCosts.flight));
    setShippingCost(String(d.startupCosts.shipping));
    setTemporaryStay(String(d.startupCosts.temporaryStay));
    setAdminFees(String(d.startupCosts.adminFees));
    setFurnitureSetup(String(d.housing.furnishedSetupCost));
    setEmergencyCashBuffer(String(d.startupCosts.emergencyBuffer));
  }

  function changeFromCountry(countryCode: string) {
    setFromCountry(countryCode);
    setFromCityCode(citiesForCountry(countryCode)[0]?.code ?? "");
  }

  function changeToCountry(countryCode: string) {
    const cityCode = citiesForCountry(countryCode)[0]?.code ?? "";
    setToCountry(countryCode);
    setToCityCode(cityCode);
    applyCityDefaults(cityCode);
  }

  function changeToCity(cityCode: string) {
    setToCityCode(cityCode);
    applyCityDefaults(cityCode);
  }

  useEffect(() => {
    if (!urlReady) return;
    const qs = new URLSearchParams();
    applySouthAmericaScenarioVersion(qs, scenarioContract);
    qs.set("mode", mode); qs.set("filing", filing);
    qs.set("fromCountry", fromCountry); qs.set("toCountry", toCountry);
    if (fromCityCode) qs.set("fromCityCode", fromCityCode);
    if (toCityCode) qs.set("toCityCode", toCityCode);
    setShared(qs, "salary", salary, SOUTH_AMERICA_DEFAULT_STATE.salary);
    setShared(qs, "retirement", retirementIncome, SOUTH_AMERICA_DEFAULT_STATE.retirementIncome);
    qs.set("currency", currencyDisplay); qs.set("salaryType", salaryType);
    setShared(qs, "adults", adults, SOUTH_AMERICA_DEFAULT_STATE.adults); setShared(qs, "children", children, SOUTH_AMERICA_DEFAULT_STATE.children);
    setShared(qs, "rent", destinationRent, SOUTH_AMERICA_DEFAULT_STATE.destinationRent);
    setShared(qs, "deposit", depositRequired, SOUTH_AMERICA_DEFAULT_STATE.depositRequired);
    setShared(qs, "firstRent", firstMonthRent, SOUTH_AMERICA_DEFAULT_STATE.firstMonthRent);
    setShared(qs, "lastRent", lastMonthRent, SOUTH_AMERICA_DEFAULT_STATE.lastMonthRent);
    qs.set("furnished", furnished); qs.set("utilIncl", utilitiesIncluded);
    setShared(qs, "groceries", groceries, SOUTH_AMERICA_DEFAULT_STATE.groceries); setShared(qs, "utilities", utilities, SOUTH_AMERICA_DEFAULT_STATE.utilities);
    setShared(qs, "transport", transportation, SOUTH_AMERICA_DEFAULT_STATE.transportation); setShared(qs, "healthcare", healthcare, SOUTH_AMERICA_DEFAULT_STATE.healthcare);
    setShared(qs, "visa", visaCost, SOUTH_AMERICA_DEFAULT_STATE.visaCost); setShared(qs, "flight", flightCost, SOUTH_AMERICA_DEFAULT_STATE.flightCost);
    setShared(qs, "shipping", shippingCost, SOUTH_AMERICA_DEFAULT_STATE.shippingCost); setShared(qs, "tempStay", temporaryStay, SOUTH_AMERICA_DEFAULT_STATE.temporaryStay);
    setShared(qs, "admin", adminFees, SOUTH_AMERICA_DEFAULT_STATE.adminFees); setShared(qs, "furniture", furnitureSetup, SOUTH_AMERICA_DEFAULT_STATE.furnitureSetup);
    setShared(qs, "emergency", emergencyCashBuffer, SOUTH_AMERICA_DEFAULT_STATE.emergencyCashBuffer);
    setShared(qs, "savings", currentSavings, SOUTH_AMERICA_DEFAULT_STATE.currentSavings);
    qs.set("car", needCar);
    setShared(qs, "carCost", carCostMonthly, SOUTH_AMERICA_DEFAULT_STATE.carCostMonthly);
    qs.set("housingMode", housingMode);
    if (housingMode === "buy") {
      qs.set("buyDown", buyDownPct);
      qs.set("buyRate", buyRatePct);
      qs.set("buyTerm", buyTermYears);
    }
    setQS(qs);
  }, [
    mode, filing, fromCountry, toCountry, fromCityCode, toCityCode,
    salary, retirementIncome, currencyDisplay, salaryType, adults, children,
    destinationRent, depositRequired, firstMonthRent, lastMonthRent, furnished,
    utilitiesIncluded, groceries, utilities, transportation, healthcare, visaCost,
    flightCost, shippingCost, temporaryStay, adminFees, furnitureSetup,
    emergencyCashBuffer, currentSavings, needCar, carCostMonthly,
    urlReady, scenarioContract, housingMode, buyDownPct, buyRatePct, buyTermYears,
  ]);

  const targetProfile = getCountryByCode(toCountry);

  const results = useMemo(() => {
    const baseAnnualIncome = mode === "retired" ? nz(retirementIncome) : nz(salary);
    const salaryReady = baseAnnualIncome > 0;
    const salaryTypeMultiplier = mode === "retired" ? 1 : getSalaryTypeMultiplier(salaryType);
    const annualIncomeLocalOrigin = baseAnnualIncome * salaryTypeMultiplier;
   const annualIncome = convertLocalToUsd(annualIncomeLocalOrigin, fromCountry);

const destToUsd = (v: number) => convertLocalToUsd(v, toCountry);
const destinationInputToUsd = (v: number, field: SouthAmericaDestinationCostField) =>
  southAmericaInputToUsd(v, getSouthAmericaFieldInputUnit(scenarioContract, field), destToUsd);
const originToUsd = (v: number) => convertLocalToUsd(v, fromCountry);

const grossMonthly = annualIncome / 12;

    const annualIncomeForFromTax = convertUsdToLocal(annualIncome, fromCountry);
    const annualIncomeForToTax = convertUsdToLocal(annualIncome, toCountry);

    const currentTaxEstimate = estimateInternationalTax({ countryCode: fromCountry, annualIncome: annualIncomeForFromTax, filing, isRetired: mode === "retired" });
    // Remote workers and employees of a local employer are taxed differently; the other regional calculators pass this too.
    const incomeScenario = mode === "retired" ? "retired" : salaryType === "remote" ? "remote" : "local";
    const targetTaxEstimate = estimateInternationalTax({ countryCode: toCountry, annualIncome: annualIncomeForToTax, filing, isRetired: mode === "retired", incomeScenario, answers: { [US_TAX_STATUS_KEY]: usTaxStatus, [US_SELF_EMPLOYED_KEY]: usSelfEmployed } });

    // Wages earned in a listed U.S. city use the main calculator's engine (federal, state, local and payroll tax), not federal only.
    const usCurrentRate = fromCountry === "US" && mode !== "retired" ? usWageEffectiveRate(fromCityCode, annualIncomeForFromTax, filing) : null;
    const currentTaxRate = usCurrentRate ?? currentTaxEstimate.effectiveRate;
    const targetTaxRate = targetTaxEstimate.effectiveRate;
    const netMonthlyFrom = grossMonthly * (1 - currentTaxRate);
    const netMonthlyTo = grossMonthly * (1 - targetTaxRate);
    const monthlyIncomeDiff = netMonthlyTo - netMonthlyFrom;

    const adultCount = Math.max(1, Math.floor(nz(adults)));
    const childCount = Math.max(0, Math.floor(nz(children)));
  const familyGroceries =
  destinationInputToUsd(nz(groceries), "groceries") *
  (1 + (adultCount - 1) * 0.55 + childCount * 0.35);

const familyTransportation =
  destinationInputToUsd(nz(transportation), "transport") *
  (1 + (adultCount - 1) * 0.35 + childCount * 0.15);

const healthcareAdj =
  destinationInputToUsd(nz(healthcare), "healthcare") *
  (1 + (adultCount - 1) * 0.7 + childCount * 0.5);

const familyUtilities =
  destinationInputToUsd(nz(utilities), "utilities") *
  (1 + (adultCount - 1) * 0.25 + childCount * 0.15);

// Destination inputs are already destination-city figures (they start from that city’s defaults), so the destination city’s
// multipliers are not applied again; they only scale the origin estimate below.
const groceriesAdj = familyGroceries;
const transportationAdj = familyTransportation;
const utilitiesAdj = familyUtilities;
const rentTo = destinationInputToUsd(nz(destinationRent), "rent");

const estimatedHomePrice = estimateHomePriceFromRent(rentTo);
const buyMonthlyPI = housingMode === "buy"
  ? estimateMortgageMonthly(estimatedHomePrice, {
      downPct: Math.min(100, nz(buyDownPct)) / 100,
      rate: nz(buyRatePct) / 100,
      years: nz(buyTermYears),
      taxAndInsurancePct: DEFAULT_TAX_INSURANCE_PCT,
    }) ?? 0
  : 0;
const housingLine = housingMode === "buy" ? buyMonthlyPI : rentTo;
const downPaymentUsd = housingMode === "buy" ? estimatedHomePrice * (Math.min(100, nz(buyDownPct)) / 100) : 0;

const cityRatio = (fromValue: number, toValue: number) => (toValue > 0 ? fromValue / toValue : 1);
const groceriesFrom = familyGroceries * cityRatio(fromCityMultipliers.groceries, toCityMultipliers.groceries);
const transportationFrom = familyTransportation * cityRatio(fromCityMultipliers.transit, toCityMultipliers.transit);
const utilitiesFrom = familyUtilities * cityRatio(fromCityMultipliers.utilities, toCityMultipliers.utilities);

    const carCost = calculateSouthAmericaCarCost(
      needCar,
      carCostMonthly,
      getSouthAmericaFieldInputUnit(scenarioContract, "carCost"),
      destToUsd,
    );
    const housingUtilities = utilitiesIncluded === "yes" ? 0 : utilitiesAdj;
    const housingTotal = housingLine + housingUtilities + carCost;
    const livingCosts = groceriesAdj + transportationAdj + healthcareAdj;
    const monthlyFlexibility = netMonthlyTo - housingTotal - livingCosts;

    // FIX 2: Use housing + living costs combined for readiness score
    const totalPctOfNet = netMonthlyTo > 0
      ? (housingTotal + livingCosts) / netMonthlyTo
      : 0;
    // FIX 3: getReadinessBand now uses the updated combined-cost thresholds
    const comfort = salaryReady ? getReadinessBand(totalPctOfNet) : NO_INCOME_BAND;

    const furnitureAdj = furnished === "furnished" ? 0 : nz(furnitureSetup);
    const rentUpfront =
  destinationInputToUsd(nz(depositRequired), "deposit") +
  destinationInputToUsd(nz(firstMonthRent), "firstRent") +
  destinationInputToUsd(nz(lastMonthRent), "lastRent");
    const housingUpfront = housingMode === "buy" ? downPaymentUsd : rentUpfront;
    const upfrontCashNeeded =
  housingUpfront +
  destinationInputToUsd(nz(visaCost), "visa") +
  destinationInputToUsd(nz(flightCost), "flight") +
  destinationInputToUsd(nz(shippingCost), "shipping") +
  destinationInputToUsd(nz(temporaryStay), "tempStay") +
  destinationInputToUsd(nz(adminFees), "admin") +
  destinationInputToUsd(furnitureAdj, "furniture") +
  destinationInputToUsd(nz(emergencyCashBuffer), "emergency");

    const totalMonthlyOutflow = housingTotal + livingCosts;
    // FIX 5: Convert savings from origin currency to USD before dividing
    // Savings left once the upfront costs are paid (negative when they fall short).
    const cashAfterUpfront = originToUsd(nz(currentSavings)) - upfrontCashNeeded;
    const cushionMonths = totalMonthlyOutflow > 0 ? Math.max(0, cashAfterUpfront + destinationInputToUsd(nz(emergencyCashBuffer), "emergency")) / totalMonthlyOutflow : 0;
    const monthsCovered = totalMonthlyOutflow > 0
  ? Math.max(0, originToUsd(nz(currentSavings)) - upfrontCashNeeded) / totalMonthlyOutflow
  : 0;

    const currentProfile = getCountryByCode(fromCountry);
    const fromIndex = currentCityDefaults?.costIndex ?? currentProfile?.monthlyCostIndexSingle ?? 1;
    const toIndex = targetCityDefaults?.costIndex ?? targetProfile?.monthlyCostIndexSingle ?? 1;
    const comparableSalary = fromIndex > 0 ? annualIncome * (toIndex / fromIndex) : annualIncome;
    const relativeDifference = fromIndex > 0 ? (toIndex - fromIndex) / fromIndex : 0;

    const recommendation =
  !salaryReady
    ? "Add income to see your move recommendation."
    : monthlyFlexibility >= 1500
      ? "Financially strong move based on your current inputs."
      : monthlyFlexibility >= 500
        ? "Viable move, but keep a close eye on recurring costs."
        : monthlyFlexibility >= 0
          ? "Tight move, small surprises could create pressure."
          : "High-risk move, estimated expenses exceed income.";

    const overallRecommendation = salaryReady && cashAfterUpfront < 0
      ? monthlyFlexibility < 0
        ? "Monthly budget and upfront funding both fall short: estimated expenses exceed income, and savings are below the one-time move costs."
        : `${monthlyFlexibility >= 500 ? "Monthly budget works" : "Monthly budget is tight"}, but upfront funding is needed: your savings are below the one-time move costs.`
      : salaryReady && monthlyFlexibility >= 500 && cushionMonths < SHORT_RUNWAY_MONTHS
        ? `Monthly budget works; cash runway is short. After upfront costs, your savings including the reserved emergency fund cover about ${cushionMonths.toFixed(1)} months of costs. Build a larger cushion before committing.`
        : recommendation;

    return {
      salaryReady, annualIncome, grossMonthly, currentTaxRate, targetTaxRate,
      currentTaxLabel: currentTaxEstimate.label, currentTaxNote: currentTaxEstimate.note,
      targetTaxLabel: targetTaxEstimate.label, targetTaxNote: targetTaxEstimate.note,
      netMonthlyFrom, netMonthlyTo, monthlyIncomeDiff,
      groceriesFrom, transportationFrom, utilitiesFrom,
      groceriesAdj, transportationAdj, healthcareAdj, utilitiesAdj,
      housingTotal, rentTo, housingMode, estimatedHomePrice, buyMonthlyPI, downPaymentUsd, housingUtilities, carCost, livingCosts,
      monthlyFlexibility,
      // FIX 2: Return totalPctOfNet instead of housing-only pct
      pct: totalPctOfNet * 100,
      comfort,
      upfrontCashNeeded,
monthsCovered,
cashAfterUpfront,
      targetMissingFactor: targetTaxEstimate.missingFactor ?? "",
comparableSalary,
relativeDifference,
recommendation: overallRecommendation,
    };
  }, [fromCityCode,
    mode, usTaxStatus, usSelfEmployed, salary, retirementIncome, salaryType, filing, fromCountry, toCountry,
    fromCityMultipliers, toCityMultipliers, currentCityDefaults, targetCityDefaults,
    adults, children, needCar, carCostMonthly, furnished, utilitiesIncluded, utilities, destinationRent,
    groceries, transportation, healthcare, depositRequired, firstMonthRent, lastMonthRent,
    visaCost, flightCost, shippingCost, temporaryStay, adminFees, furnitureSetup,
    emergencyCashBuffer, currentSavings, targetProfile, scenarioContract,
    housingMode, buyDownPct, buyRatePct, buyTermYears,
  ]);

  const adultsNum = Math.max(1, Number(adults) || 1);
  const childrenNum = Math.max(0, Number(children) || 0);

  // ---------------------------------------------------------------------------
  // PDF EXPORT
  // ---------------------------------------------------------------------------
  const pdfRows = useMemo<PdfRow[]>(() => {
    const housingPct = results.netMonthlyTo > 0 ? (results.housingTotal / results.netMonthlyTo) * 100 : 0;
    const rows: PdfRow[] = [
      { Metric: "From", Value: `${fromCityLabel}, ${getCountryByCode(fromCountry)?.name ?? fromCountry}` },
      { Metric: "To", Value: `${toCityLabel}, ${getCountryByCode(toCountry)?.name ?? toCountry}` },
      { Metric: "Mode", Value: mode === "retired" ? "Retired" : "Working" },
      { Metric: mode === "retired" ? "Gross annual retirement income" : "Gross annual salary", Value: displayAmount(results.annualIncome) },
      { Metric: "Net monthly income (current)", Value: displayAmount(results.netMonthlyFrom) },
      { Metric: "Net monthly income (target)", Value: displayAmount(results.netMonthlyTo) },
      { Metric: "Effective tax rate (current)", Value: `${(results.currentTaxRate * 100).toFixed(1)}%` },
      { Metric: "Effective tax rate (target)", Value: `${(results.targetTaxRate * 100).toFixed(1)}% (${results.targetTaxLabel})` },
      { Metric: "Housing mode", Value: results.housingMode === "buy" ? "Buying" : "Renting" },
      ...(results.housingMode === "buy" ? [{ Metric: "Estimated home price", Value: displayAmount(results.estimatedHomePrice) }] : []),
      { Metric: "Monthly housing cost (target)", Value: displayAmount(results.housingTotal) },
      { Metric: "Housing as % of net income", Value: `${housingPct.toFixed(1)}%` },
      { Metric: "Total monthly expenses as % of net income", Value: `${results.pct.toFixed(1)}%` },
      { Metric: "Monthly flexibility after expenses", Value: displayAmount(results.monthlyFlexibility) },
      { Metric: "Comfort score", Value: `${results.comfort.band} · ${results.comfort.label}` },
      { Metric: "Upfront cash needed", Value: displayAmount(results.upfrontCashNeeded) },
      { Metric: "Additional runway (beyond upfront costs and reserve)", Value: `${results.monthsCovered.toFixed(1)} months` },
      { Metric: "Cost-of-living-adjusted comparable income", Value: displayAmount(results.comparableSalary) },
      { Metric: `${toCityLabel} vs ${fromCityLabel} cost difference`, Value: `${Math.abs(results.relativeDifference * 100).toFixed(1)}% ${results.relativeDifference >= 0 ? "more" : "less"} expensive` },
    ];
    return rows;
  }, [fromCityLabel, toCityLabel, fromCountry, toCountry, mode, results, displayAmount]);

  const handleExportPdf = () => {
    const filenameCity = (toCityLabel || "scenario").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    downloadPdfReport({
      filename: `south-america-relocation-scenario-${filenameCity}`,
      title: `${fromCityLabel} → ${toCityLabel}`,
      subtitle: `${results.comfort.label}${results.salaryReady ? ` · ${displayAmount(results.monthlyFlexibility, 0)}/mo flexibility` : ""}`,
      rows: pdfRows,
      footerNote: "Estimates only, based on public cost-of-living and tax data. Not financial or tax advice. relocationbynumbers.com",
    });
  };

  function resetInputsKeepContext() {
    const cityDefaults = getCityDefaultsByCode(toCityCode);
    const countryDefaults = getCountryByCode(toCountry);
    setSalary(""); setRetirementIncome("");
    if (cityDefaults) {
      const d = cityDefaults;
      setDestinationRent(String(d.monthlyDefaults.rent));
      setDepositRequired(String(d.monthlyDefaults.rent * d.housing.depositMonths));
      setFirstMonthRent(String(d.monthlyDefaults.rent));
      setLastMonthRent(String(d.housing.lastMonthRentDefault));
      setUtilitiesIncluded(d.housing.utilitiesIncludedDefault);
      setGroceries(String(d.monthlyDefaults.groceries));
      setUtilities(String(d.monthlyDefaults.utilities));
      setTransportation(String(d.monthlyDefaults.transport));
      setHealthcare(String(d.monthlyDefaults.healthcare));
      setVisaCost(String(d.startupCosts.visa));
      setFlightCost(String(d.startupCosts.flight));
      setShippingCost(String(d.startupCosts.shipping));
      setTemporaryStay(String(d.startupCosts.temporaryStay));
      setAdminFees(String(d.startupCosts.adminFees));
      setFurnitureSetup(String(d.housing.furnishedSetupCost));
      setEmergencyCashBuffer(String(d.startupCosts.emergencyBuffer));
    } else if (countryDefaults) {
      const fallbackRent = adultsNum >= 2 || childrenNum > 0 ? countryDefaults.defaultRentFamily : countryDefaults.defaultRentSingle;
      setDestinationRent(String(fallbackRent));
      setDepositRequired(String(fallbackRent * (countryDefaults.startupCosts.depositMonths ?? 1)));
      setFirstMonthRent(String(fallbackRent));
      setLastMonthRent("0"); setUtilitiesIncluded("no");
      setGroceries(""); setUtilities(""); setTransportation("");
      setHealthcare(String(adultsNum >= 2 || childrenNum > 0 ? countryDefaults.healthcareMonthlyFamily : countryDefaults.healthcareMonthlySingle));
      setVisaCost(String(countryDefaults.startupCosts.visa));
      setFlightCost(String(countryDefaults.startupCosts.flight));
      setShippingCost(""); setTemporaryStay(String(countryDefaults.startupCosts.temporaryHousing));
      setAdminFees(""); setFurnitureSetup(String(countryDefaults.startupCosts.setup));
      setEmergencyCashBuffer("");
    } else {
      setDestinationRent(""); setDepositRequired(""); setFirstMonthRent(""); setLastMonthRent("");
      setGroceries(""); setUtilities(""); setTransportation(""); setHealthcare("");
      setVisaCost(""); setFlightCost(""); setShippingCost(""); setTemporaryStay("");
      setAdminFees(""); setFurnitureSetup(""); setEmergencyCashBuffer("");
    }
    setCurrentSavings("");
  }

  // Living costs and moving expenses start as estimates; the form shows them on request so the first screen stays short.
  const [showDetails, setShowDetails] = useState(false);
  const { note: changeNote, dismiss: dismissChangeNote } = useChangeNote(
    {
      salary: { label: "salary", value: salary },
      from: { label: "current city", value: fromCityLabel },
      to: { label: "destination", value: toCityLabel },
      rent: { label: "destination rent", value: destinationRent },
      groceries: { label: "groceries", value: groceries },
      transport: { label: "transportation", value: transportation },
      healthcare: { label: "healthcare", value: healthcare },
      visa: { label: "visa cost", value: visaCost },
      flight: { label: "flight cost", value: flightCost },
      buffer: { label: "emergency buffer", value: emergencyCashBuffer },
      savings: { label: "savings", value: currentSavings },
    },
    [
      { label: "monthly leftover", value: results.salaryReady ? results.monthlyFlexibility : null, format: (n) => displayAmount(n, 0) },
      { label: "upfront cash", value: results.salaryReady ? results.upfrontCashNeeded : null, format: (n) => displayAmount(n, 0) },
      { label: "cash after upfront costs", value: results.salaryReady ? results.cashAfterUpfront : null, format: (n) => `${n < 0 ? "-" : ""}${displayAmount(Math.abs(n), 0)}` },
      { label: "additional runway", value: results.salaryReady && Number.isFinite(results.monthsCovered) ? results.monthsCovered : null, format: (n) => `${n.toFixed(1)} months` },
    ],
  );

  return (
    <div className="text-slate-900 dark:text-slate-100">
      <MobileResultBar targetId="intl-results" summary={results.salaryReady ? `${displayAmount(results.monthlyFlexibility, 0)} left each month · ${displayAmount(results.upfrontCashNeeded, 0)} upfront` : null} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-semibold" />
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 p-1 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800/70">
            <button type="button" onClick={() => setMode("working")} className={`rounded-lg px-3 py-1 text-sm ${mode === "working" ? "bg-emerald-600 text-white" : "text-slate-700 dark:text-slate-300"}`}>Working</button>
            <button type="button" onClick={() => setMode("retired")} className={`rounded-lg px-3 py-1 text-sm ${mode === "retired" ? "bg-emerald-600 text-white" : "text-slate-700 dark:text-slate-300"}`}>Retired</button>
          </div>
          <button type="button" onClick={resetInputsKeepContext} className="rounded-lg px-3 py-1 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 hover:dark:bg-slate-900/40" title="Clear all fields">Reset</button>
        </div>
      </div>

      {urlReady && scenarioContract.kind === "unsupported" ? (
        <aside aria-label="Unsupported scenario version information" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          Scenario version “{scenarioContract.requestedVersion}” is not supported. To avoid silently changing these values, destination costs are being interpreted with the legacy {destinationCurrency} rules; the flight estimate remains USD.
        </aside>
      ) : null}

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* LEFT, INPUTS */}
        <div className="space-y-3">

          <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:ring-slate-800/60">
            <div className="mb-3 text-sm font-semibold">Income &amp; Location</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <CalculatorImmediateNumberField id="south-america-income" label={<>{mode === "retired" ? "Gross annual retirement income" : "Gross annual salary"} <span className="text-slate-400 dark:text-slate-500">({originCurrency})</span></>} className={inputCls} value={mode === "retired" ? retirementIncome : salary} onChange={(value) => mode === "retired" ? setRetirementIncome(value) : setSalary(value)} placeholder=" " />

              <CalculatorSelect id="south-america-filing" label="Filing status" className={selectCls} value={filing} onChange={(e) => setFiling(e.target.value as FilingStatus)}>
                  <option value="single">Single</option>
                  <option value="married">Married (joint)</option>
              </CalculatorSelect>

              <CalculatorSelect id="south-america-from-country" label="Current country" className={selectCls} value={fromCountry} onChange={(e) => changeFromCountry(e.target.value)}>
                  {allCountriesSorted.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
              </CalculatorSelect>

              <CalculatorSelect id="south-america-to-country" label="Target country" info={<InfoTip align="right" text="Filtered to South American destinations. Use the Caribbean or International calculator for other regions." />} className={selectCls} value={toCountry} onChange={(e) => changeToCountry(e.target.value)}>
                  {southAmericaCountriesSorted.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
              </CalculatorSelect>

              <CalculatorSelect id="south-america-from-city" label="Current city" className={selectCls} value={fromCityCode} onChange={(e) => setFromCityCode(e.target.value)}>
                  {fromCities.map(city => <option key={city.code} value={city.code}>{city.name}</option>)}
              </CalculatorSelect>

              <CalculatorSelect id="south-america-to-city" label="Target city" className={selectCls} value={toCityCode} onChange={(e) => changeToCity(e.target.value)}>
                  {toCities.map(city => <option key={city.code} value={city.code}>{city.name}</option>)}
              </CalculatorSelect>

              <CalculatorSelect id="south-america-currency" label="Currency display" info={<InfoTip align="right" text="Choose how amounts appear. View in USD, your current country's currency, or your South American destination currency." />} className={selectCls} value={currencyDisplay} onChange={(e) => setCurrencyDisplay(e.target.value as CurrencyDisplay)}>
                  <option value="USD">US Dollar (USD)</option>
                  <option value="CURRENT">Current currency ({COUNTRY_TO_CURRENCY[fromCountry] ?? "USD"})</option>
                  <option value="DESTINATION">Destination currency ({COUNTRY_TO_CURRENCY[toCountry] ?? "USD"})</option>
              </CalculatorSelect>

              <div className="text-sm">
                <div className={labelHeadCls}>
                  Income impact
                  <InfoTip align="right" text="Shows how your estimated monthly take-home pay changes between your current location and your South American destination after taxes." />
                </div>
                <div className="flex h-11 w-full items-center justify-between rounded-xl border border-slate-300 dark:border-slate-700 px-3">
                  {results.salaryReady ? (
                    <>
                      <span className={`font-semibold ${results.monthlyIncomeDiff > 0 ? "text-emerald-600 dark:text-emerald-400" : results.monthlyIncomeDiff < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-slate-100"}`}>
                        {results.monthlyIncomeDiff > 0 ? "+" : ""}{displayAmount(results.monthlyIncomeDiff, 0)}
                      </span>
                      <span className="whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                        {results.monthlyIncomeDiff > 0 ? "Higher" : results.monthlyIncomeDiff < 0 ? "Lower" : "Same"}
                      </span>
                    </>
                  ) : <span className="text-slate-400 dark:text-slate-500">—</span>}
                </div>
              </div>

              <CalculatorSelect id="south-america-salary-type" label="Salary type" className={selectCls} value={salaryType} onChange={(e) => setSalaryType(e.target.value as SalaryType)}>
                  <option value="remote">Keeping current remote salary</option>
                  <option value="local">Local salary in destination</option>
                  <option value="freelance">Freelance / self-employed</option>
              </CalculatorSelect>

              <div><CalculatorImmediateNumberField id="south-america-savings" label={`Current savings available (${originCurrency})`} className={inputCls} value={currentSavings} onChange={setCurrentSavings} placeholder=" " /><HeldHint /></div>

              <CalculatorImmediateNumberField id="south-america-adults" label="Number of adults" className={inputCls} value={adults} onChange={setAdults} placeholder=" " />

              <CalculatorImmediateNumberField id="south-america-children" label="Number of children" className={inputCls} value={children} onChange={setChildren} placeholder=" " />
            </div>
          </div>

          <UsTaxQuestion countryCode={toCountry} countryName={getCountryByCode(toCountry)?.name ?? toCountry} value={usTaxStatus} onChange={setUsTaxStatus} selfEmployed={usSelfEmployed} onSelfEmployedChange={setUsSelfEmployed} selectClassName={selectCls} />

          <VisaContextCard countryCode={toCountry} />

          {/* Housing */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:ring-slate-800/60">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-semibold">Housing</div>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button type="button" onClick={() => setHousingMode("rent")} className={`rounded-lg px-3 py-1 text-sm ${housingMode === "rent" ? "bg-emerald-600 text-white shadow-sm" : "text-slate-600 dark:text-slate-400"}`}>Rent</button>
                <button type="button" onClick={() => setHousingMode("buy")} className={`rounded-lg px-3 py-1 text-sm ${housingMode === "buy" ? "bg-emerald-600 text-white shadow-sm" : "text-slate-600 dark:text-slate-400"}`}>Buy</button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <CalculatorImmediateNumberField id="south-america-rent" label={`Rent in destination (${destinationInputCurrency}/month)`} wrapperClassName="sm:col-span-2" className={inputCls} value={destinationRent} onChange={setDestinationRent} placeholder=" " />
              {housingMode === "buy" ? (
                <>
                  <div className="text-sm sm:col-span-2">
                    <div className="mb-1 flex items-center text-xs font-medium leading-4 text-slate-600 dark:text-slate-400">Estimated home price</div>
                    <div className={`${inputCls} flex items-center opacity-70`}>{displayAmount(results.estimatedHomePrice ?? 0)}</div>
                  </div>
                  <CalculatorImmediateNumberField id="south-america-buy-down-pct" label="Down payment (%)" className={inputCls} value={buyDownPct} onChange={setBuyDownPct} placeholder=" " />
                  <CalculatorImmediateNumberField id="south-america-buy-rate-pct" label="Interest rate (%)" className={inputCls} step="0.1" value={buyRatePct} onChange={setBuyRatePct} placeholder=" " />
                  <CalculatorSelect id="south-america-buy-term-years" label="Loan term (years)" wrapperClassName="sm:col-span-2" className={selectCls} value={buyTermYears} onChange={(e) => setBuyTermYears(e.target.value)}>
                    <option value="15">15 years</option>
                    <option value="20">20 years</option>
                    <option value="30">30 years</option>
                  </CalculatorSelect>
                </>
              ) : (
                <>
                  <CalculatorImmediateNumberField id="south-america-deposit" label={`Deposit required (${destinationInputCurrency})`} className={inputCls} value={depositRequired} onChange={setDepositRequired} placeholder=" " />
                  <CalculatorImmediateNumberField id="south-america-first-rent" label={`First month rent (${destinationInputCurrency})`} className={inputCls} value={firstMonthRent} onChange={setFirstMonthRent} placeholder=" " />
                  <CalculatorImmediateNumberField id="south-america-last-rent" label={`Last month rent (${destinationInputCurrency}, if applicable)`} className={inputCls} value={lastMonthRent} onChange={setLastMonthRent} placeholder=" " />
                </>
              )}
              <CalculatorSelect id="south-america-furnished" label="Furnished or unfurnished" className={selectCls} value={furnished} onChange={(e) => setFurnished(e.target.value as FurnishedType)}>
                  <option value="unfurnished">Unfurnished</option>
                  <option value="furnished">Furnished</option>
              </CalculatorSelect>
              <CalculatorSelect id="south-america-utilities-included" label="Utilities included?" wrapperClassName="sm:col-span-2" className={selectCls} value={utilitiesIncluded} onChange={(e) => setUtilitiesIncluded(e.target.value as YesNo)}>
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
              </CalculatorSelect>
            </div>
            {housingMode === "buy" && (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                No destination here has a verified home-price dataset, so the price above is estimated from the rent
                figure (16x annual rent, a standard rule of thumb), treat it as a rough planning figure, not a real
                listing price.
              </p>
            )}
          </div>

          {!showDetails && (
            <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Living costs and moving expenses</div>
              <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                Using estimates for {toCityLabel} unless you changed them: everyday costs of about {displayAmount(results.livingCosts, 0)} a month, and about{" "}
                {displayAmount(results.upfrontCashNeeded, 0)} of upfront cash (deposits, visa, flights, setup and a cash buffer).
              </p>
              <button type="button" onClick={() => setShowDetails(true)} className="mt-2 text-xs font-semibold text-emerald-700 underline underline-offset-4 hover:no-underline dark:text-emerald-300">
                Show and edit living costs and moving expenses
              </button>
            </div>
          )}
          {showDetails && (
            <>
          {/* FIX 1: Living costs are now editable inputs */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:ring-slate-800/60">
            <div className="mb-3 text-sm font-semibold">
              Estimated Living Costs
              <InfoTip text="Base estimates for a single adult in the destination city. Adjusted automatically for family size. Edit to match your actual expectations." />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <CalculatorImmediateNumberField id="south-america-groceries" label={`Groceries (${destinationInputCurrency}/month, base single adult)`} info={<InfoTip text="Adjusted for family size." />} className={inputCls} value={groceries} onChange={setGroceries} placeholder=" " helpText={<>Adjusted: {displayAmount(results.groceriesAdj, 0)}</>} />
              <CalculatorImmediateNumberField id="south-america-utilities" label={`Utilities (${destinationInputCurrency}/month, base single adult)`} info={<InfoTip text="Only counted if utilities are not included in your rent." />} className={inputCls} value={utilities} onChange={setUtilities} placeholder=" " helpText={<>Adjusted: {displayAmount(results.utilitiesAdj, 0)}</>} />
              <CalculatorImmediateNumberField id="south-america-transportation" label={`Transportation (${destinationInputCurrency}/month, base single adult)`} info={<InfoTip text="Adjusted for family size and destination city transit costs." />} className={inputCls} value={transportation} onChange={setTransportation} placeholder=" " helpText={<>Adjusted: {displayAmount(results.transportationAdj, 0)}</>} />
              <CalculatorImmediateNumberField id="south-america-healthcare" label={`Healthcare (${destinationInputCurrency}/month, base single adult)`} info={<InfoTip text="Adjusted for family size. Covers insurance and out-of-pocket estimates." />} className={inputCls} value={healthcare} onChange={setHealthcare} placeholder=" " helpText={<>Adjusted: {displayAmount(results.healthcareAdj, 0)}</>} />
            </div>
            <div className="mt-3">
              <CalculatorSelect id="south-america-need-car" label="Need a car?" className={selectCls} value={needCar} onChange={(e) => setNeedCar(e.target.value as YesNo)}>
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
              </CalculatorSelect>
              {needCar === "yes" ? (
                <CalculatorImmediateNumberField id="south-america-car-cost-monthly" label={`Monthly car estimate (${destinationInputCurrency}/month)`} wrapperClassName="mt-3" className={inputCls} min={0} value={carCostMonthly} onChange={setCarCostMonthly} placeholder=" " />
              ) : null}
            </div>
            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">Base values auto-populate from city defaults. Adjusted totals reflect family size.</div>
          </div>

          {/* One-Time Moving Costs */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:ring-slate-800/60">
            <div className="mb-3 text-sm font-semibold">One-Time Moving Costs</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <CalculatorImmediateNumberField id="south-america-visa" label={`Visa / permit estimate (${destinationFieldCurrency("visa")})`} className={inputCls} value={visaCost} onChange={setVisaCost} placeholder=" " />
              <CalculatorImmediateNumberField id="south-america-flight" label={`One-way flight estimate (${destinationFieldCurrency("flight")})`} className={inputCls} value={flightCost} onChange={setFlightCost} placeholder=" " />
              <CalculatorImmediateNumberField id="south-america-shipping" label={`Shipping / baggage estimate (${destinationFieldCurrency("shipping")})`} className={inputCls} value={shippingCost} onChange={setShippingCost} placeholder=" " />
              <CalculatorImmediateNumberField id="south-america-temporary-stay" label={`Temporary housing estimate (${destinationFieldCurrency("tempStay")})`} className={inputCls} value={temporaryStay} onChange={setTemporaryStay} placeholder=" " />
              <CalculatorImmediateNumberField id="south-america-admin" label={`Setup / admin estimate (${destinationFieldCurrency("admin")})`} className={inputCls} value={adminFees} onChange={setAdminFees} placeholder=" " />
              <CalculatorImmediateNumberField id="south-america-furniture" label={`Furniture / setup estimate (${destinationFieldCurrency("furniture")})`} className={inputCls} value={furnitureSetup} onChange={setFurnitureSetup} placeholder=" " />
              <CalculatorImmediateNumberField id="south-america-emergency" label={`Recommended cash buffer (${destinationFieldCurrency("emergency")})`} wrapperClassName="sm:col-span-2" className={inputCls} value={emergencyCashBuffer} onChange={setEmergencyCashBuffer} placeholder=" " />
            </div>
            <div className="mt-4 w-full text-xs text-slate-500 dark:text-slate-400">Planning estimates only.</div>
          </div>
            </>
          )}
        </div>

        {/* RIGHT, RESULTS */}
        <div className="space-y-3">

          <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:ring-slate-800/60">
            <div id="intl-results" className="mb-2 scroll-mt-4 text-sm font-semibold">Results</div>
            <ChangeNote note={changeNote} onDismiss={dismissChangeNote} />
            <ExampleResultsNotice className="mb-3" />
            <InternationalAnswer toCityLabel={toCityLabel} salaryReady={results.salaryReady} monthlyFlexibility={results.monthlyFlexibility} upfrontCashNeeded={results.upfrontCashNeeded} monthsCovered={results.monthsCovered} cashAfterUpfront={results.cashAfterUpfront} comfortLabel={results.comfort.label} displayAmount={displayAmount} taxMissingFactor={results.targetMissingFactor} />
            <div className="mb-3 text-xs text-slate-500 dark:text-slate-400">Assumptions updated: October 2026 · Planning estimates only</div>
            <div className="mb-2 space-y-1 text-sm text-slate-600 dark:text-slate-400">
              <div>Current city: <span className="font-semibold">{fromCityLabel}</span></div>
              <div>Target city: <span className="font-semibold">{toCityLabel}</span></div>
            </div>
            <div className="grid min-w-0 gap-2 text-sm [overflow-wrap:anywhere]">
              <div>Net monthly (current): <span className="font-semibold">{displayAmount(results.netMonthlyFrom)}</span></div>
              <div>Net monthly (target): <span className="font-semibold">{displayAmount(results.netMonthlyTo)}</span></div>

              {results.salaryReady && (
                <>
                  <div className="mt-2">Gross monthly: <span className="font-semibold">{displayAmount(results.grossMonthly, 2)}</span></div>
                  <div>Est. taxes (current): <span className="font-semibold">{displayAmount(results.grossMonthly * results.currentTaxRate, 2)}</span> <span className="text-xs text-slate-500 dark:text-slate-400">({(results.currentTaxRate * 100).toFixed(1)}%)</span></div>
                  <div>Est. taxes (target): <span className="font-semibold">{displayAmount(results.grossMonthly * results.targetTaxRate, 2)}</span> <span className="text-xs text-slate-500 dark:text-slate-400">({(results.targetTaxRate * 100).toFixed(1)}%)</span></div>

                  <div className="mt-3 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="inline-flex items-center rounded-full bg-white dark:bg-slate-900 px-2.5 py-1 font-semibold tracking-wide text-amber-700 dark:text-amber-300 ring-1 ring-amber-200 dark:ring-amber-800">Tax model status</span>
                      <InfoTip text="Describes how complete the tax estimate is for this South American destination." />
                    </div>
                    <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">{results.targetTaxLabel}</div>
                    <div className="mt-1 text-sm leading-6 text-slate-700 dark:text-slate-300">{results.targetTaxNote}</div>
                  </div>
                </>
              )}

              <div className="mt-2 font-semibold">Monthly housing</div>
              <div className="grid gap-1 text-sm">
                <div>Rent: <span className="font-semibold">{displayAmount(results.rentTo, 2)}</span></div>
                {results.housingUtilities > 0 && <div>Utilities gap: <span className="font-semibold">{displayAmount(results.housingUtilities, 2)}</span></div>}
                {results.carCost > 0 && <div>Car: <span className="font-semibold">{displayAmount(results.carCost, 2)}</span></div>}
                <div className="pt-1">Total housing: <span className="font-bold">{displayAmount(results.housingTotal, 2)}</span></div>
              </div>
              <div className="mt-2 font-semibold">Monthly living costs</div>
              <div>Total: <span className="font-bold">{displayAmount(results.livingCosts, 2)}</span></div>
              <div className="mt-2">Upfront cash needed: <span className="font-semibold">{displayAmount(results.upfrontCashNeeded)}</span></div>
              <div>Additional months covered beyond upfront costs and reserve: <span className="font-semibold">{Number.isFinite(results.monthsCovered) ? results.monthsCovered.toFixed(1) : "—"}</span></div>
              <div className="mt-2">Essential costs % of net (target): <span className="font-semibold">{Number.isFinite(results.pct) ? `${results.pct.toFixed(1)}%` : "—"}</span></div>
            </div>
            <div className="mt-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs text-slate-500 dark:text-slate-400 space-y-1">
              <div>Results are estimates only. No information entered is stored or shared.</div>
              <div>Tax estimates, rent, immigration costs, and retirement treatment vary by destination and personal circumstances.</div>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Tip: Your URL updates as you type, copy the page link to share this scenario.</div>
          </div>

          {/* Monthly Flexibility, amber accent */}
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300">Monthly Flexibility</div>
                <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100 [overflow-wrap:anywhere]">{results.salaryReady ? displayAmount(results.monthlyFlexibility, 2) : "—"}</div>
              </div>
              <div className="rounded-full bg-white dark:bg-slate-900 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 ring-1 ring-amber-200 dark:ring-amber-800">
                After housing + core living costs
              </div>
            </div>
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-900 ring-1 ring-amber-100 dark:ring-amber-800">
              <div className={`h-full rounded-full ${
                !results.salaryReady ? "w-[0%] bg-slate-300 dark:bg-slate-800"
                : results.monthlyFlexibility >= 3000 ? "w-[92%] bg-emerald-500 dark:bg-emerald-600"
                : results.monthlyFlexibility >= 2000 ? "w-[76%] bg-emerald-400 dark:bg-emerald-700"
                : results.monthlyFlexibility >= 1000 ? "w-[58%] bg-amber-400 dark:bg-amber-700"
                : results.monthlyFlexibility >= 500 ? "w-[40%] bg-orange-400 dark:bg-orange-700"
                : "w-[24%] bg-rose-400 dark:bg-rose-700"
              }`} />
            </div>
       <div className="mt-3 text-sm text-slate-700 dark:text-slate-300">
  {!results.salaryReady ? "Add salary and housing inputs to estimate how much room you have left each month." : `This is what you may have left each month in ${toCityLabel} after housing costs and core living expenses.`}
</div>

{results.salaryReady && (
  <div className="mt-3 rounded-xl bg-white dark:bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-200 ring-1 ring-amber-200 dark:ring-amber-800">
    {results.recommendation}
  </div>
)}

<div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
  Higher flexibility gives you more room for saving, investing, travel, and unexpected expenses.
</div>
</div>
          {/* Comparable Salary */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:ring-slate-800/60">
            <div className="text-xs font-semibold tracking-widest text-slate-500 dark:text-slate-400">COMPARABLE SALARY</div>
            <div className="mt-2 text-3xl font-bold [overflow-wrap:anywhere]">{displayAmount(results.comparableSalary)}</div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {toCityLabel} is roughly <span className="font-semibold">{Math.abs(Math.round(results.relativeDifference * 100))}%</span>{" "}
              {results.relativeDifference >= 0 ? "more" : "less"} expensive than {fromCityLabel}.
            </p>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Based on housing, transportation, healthcare, and essential cost weighting.</div>
          </div>

          {/* Comfort Score, amber accent */}
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300">
                  {mode === "retired" ? "Retirement Readiness Score" : "Comfort Score™"}
                </div>
                <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{results.comfort.band} · {results.comfort.label}</div>
              </div>
              <div className="rounded-full bg-white dark:bg-slate-900 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 ring-1 ring-amber-200 dark:ring-amber-800">Housing + essentials</div>
            </div>
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-900 ring-1 ring-amber-100 dark:ring-amber-800">
              <div className={`h-full rounded-full ${
                results.comfort.band === "—" ? "w-0"
                : results.comfort.band === "A" ? "w-[92%] bg-emerald-500 dark:bg-emerald-600"
                : results.comfort.band === "B" ? "w-[78%] bg-emerald-400 dark:bg-emerald-700"
                : results.comfort.band === "C" ? "w-[60%] bg-amber-400 dark:bg-amber-700"
                : "w-[42%] bg-orange-400 dark:bg-orange-700"
              }`} />
            </div>
            <div className="mt-3 text-sm text-slate-700 dark:text-slate-300">{results.comfort.note}</div>
            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">Based on housing + essential living costs as a share of your estimated net monthly income.</div>
          </div>

          {/* Share */}
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 shadow-[0_10px_30px_rgba(15,23,42,0.08)]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300">Share this scenario</div>
                <div className="mt-1 text-sm text-slate-700 dark:text-slate-300">Copy your current comparison link and send it to a partner, friend, or future self. Your current savings are left out of the link.</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const shareUrl = new URL(window.location.href);
                    const shareText = `My South America relocation scenario: ${fromCityLabel} → ${toCityLabel}. Monthly flexibility ${displayAmount(results.monthlyFlexibility, 0)} after housing and core living costs.`;
                    const canNativeShare = typeof navigator !== "undefined" && "share" in navigator;
                    if (canNativeShare) {
                      await (navigator as Navigator & { share: (data: { title?: string; text?: string; url?: string }) => Promise<void> }).share({ title: "My South America Relocation Scenario", text: shareText, url: shareUrl.toString() });
                      setShareStatus("shared");
                    } else {
                      await navigator.clipboard.writeText(shareUrl.toString());
                      setShareStatus("copied");
                    }
                    window.setTimeout(() => setShareStatus("idle"), 2500);
                  } catch {
                    try { await navigator.clipboard.writeText(window.location.href); setShareStatus("copied"); }
                    catch { setShareStatus("error"); }
                    window.setTimeout(() => setShareStatus("idle"), 2500);
                  }
                }}
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {shareStatus === "copied" ? "Link copied!" : shareStatus === "shared" ? "Shared!" : shareStatus === "error" ? "Share failed" : "Share scenario"}
              </button>
              <button type="button" onClick={handleExportPdf}
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
                Export PDF
              </button>
              </div>
            </div>
          </div>

          <FireAbroadLink monthlySpendingUsd={results.housingTotal + results.livingCosts} destination={toCityLabel} />
          <SavedScenariosPanel getCurrentScenario={() => ({
            label: `${fromCityLabel} → ${toCityLabel}`,
            url: typeof window !== "undefined" ? window.location.pathname + window.location.search : "/",
            subtitle: `${results.comfort.label} · ${displayAmount(results.monthlyFlexibility, 0)}/mo flexibility`,
            source: "South America",
          })} />

          {process.env.NEXT_PUBLIC_ADSENSE_SLOT_TOP ? (
  <AdSlot
    slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_TOP}
    className="my-8 min-w-0 max-w-full overflow-x-clip"
  />
) : null}
      </div>
      </div>
    </div>
  );
}

export default function SouthAmericaRelocationCalculator() {
  const hydrationSnapshot = useSyncExternalStore(
    subscribeToClientReady,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot,
  );
  const urlReady = hydrationSnapshot !== "server";
  const initialSearch = urlReady ? hydrationSnapshot.slice("client:".length) : "";

  return (
    <SouthAmericaRelocationCalculatorContent
      key={urlReady ? "url-ready" : "server"}
      initialSearch={urlReady ? initialSearch : ""}
      urlReady={urlReady}
    />
  );
}
