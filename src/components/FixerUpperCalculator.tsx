"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AssumptionsCard, { sourceFor } from "./AssumptionsCard";
import ChangeNote from "./ChangeNote";
import { useChangeNote } from "@/lib/useChangeNote";
import MobileResultBar from "./MobileResultBar";
import SavedScenariosPanel from "./SavedScenariosPanel";
import AddToPlan from "./AddToPlan";
import ResetButton from "./ResetButton";
import SpendingReference from "./SpendingReference";
import { downloadCsv, type CsvRow } from "../lib/csvExport";
import { setShared } from "../lib/shareParams";
import { downloadPdfReport, type PdfRow } from "../lib/pdfExport";
import { STATES } from "../lib/states";
import { locationName as nameOfLocation, typicalPropertyTaxMonthly, typicalPropertyTaxPct } from "../lib/fixerUpperLocation";
import {
  DEFAULT_INPUTS as D,
  RENOVATION_ITEMS,
  SENSITIVITY_OVERRUNS,
  analyze,
  nycTransferTaxRate,
  sensitivity,
  verdict,
  type ClosingMode,
  type Financing,
  type FixerInputs,
  type RenovationItemKey,
  type Strategy,
} from "../lib/fixerUpper";
import { BLANK_OWN_CASE, CashCard, DrawCard, ReadyCard, RentalCard, StressCard, reserveHint, type DrawFields, type OwnCaseFields } from "./FixerRiskCards";
import { DRAW_DEFAULTS, RENTAL_DEFAULTS as RD, cashPlan, compareWithReady, customStress, drawSchedule, rentalAnalysis, rentalVerdict, stressTests, suggestedReserve } from "../lib/fixerRisk";
import { CONDITIONS, EXTRA_ITEMS, estimateBySize, renovationOutcomes, type Condition, type ExtraKey } from "../lib/renovationEstimate";
import InfoTip from "./calculator-form/InfoTip";

function money(n: number | null, digits = 0) {
  if (n === null || !Number.isFinite(n)) return "n/a";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: digits, minimumFractionDigits: digits });
}
/** A break-even or maximum offer price; null means even a free house would not get there. */
const offerText = (n: number | null) => (n === null ? "No price works" : money(n));
const pct = (n: number | null, digits = 1) =>(n === null || !Number.isFinite(n) ? "n/a" : `${(n * 100).toFixed(digits)}%`);
const num = (v: string) => {
  const x = Number(v);
  return v.trim() !== "" && Number.isFinite(x) ? x : 0;
};
function getQS() {
  if (typeof window === "undefined") return new URLSearchParams();
  return new URLSearchParams(window.location.search);
}
function setQS(params: URLSearchParams) {
  if (typeof window === "undefined") return;
  const qs = params.toString();
  window.history.replaceState(null, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
}

const inputCls =
  "h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-cyan-500/15 disabled:opacity-70 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800";
const labelHeadCls = "mb-1 text-xs font-medium leading-4 text-slate-600 dark:text-slate-400";
const cardCls = "rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800";
const cardHead = "mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100";
const smallButton =
  "inline-flex items-center justify-center rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800";

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 gap-1 whitespace-nowrap rounded-xl bg-slate-100 p-1 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${value === o.value ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white" : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${strong ? "mt-2 border-t border-slate-200 pt-2 dark:border-slate-800" : ""}`}>
      <span className={strong ? "font-semibold text-slate-900 dark:text-slate-100" : ""}>{label}</span>
      <span className="font-semibold text-slate-900 dark:text-slate-100">{value}</span>
    </div>
  );
}

/** The fields that start out filled in, so that clearing one survives a reload or a shared link. */
const STARTING: Record<string, string> = {
  price: String(D.purchasePrice), closing: String(D.closingValue), premium: String(D.premiumPct), reno: String(D.renovationBudget), cont: String(D.contingencyPct),
  months: String(D.months), tax: String(D.taxMonthly), ins: String(D.insuranceMonthly), util: String(D.utilitiesMonthly), arv: String(D.arv), broker: String(D.brokerPct),
  transfer: String(D.customTransferPct), target: String(D.targetProfitPct), ltc: String(D.loanToCostPct), rate: String(D.ratePct), pts: String(D.pointsPct), term: String(D.termYears),
  dep: String(DRAW_DEFAULTS.depositPct), lag: String(DRAW_DEFAULTS.lagMonths), readyc: String(D.closingValue), vac: String(RD.vacancyPct), mgmt: String(RD.managementPct),
  maint: String(RD.maintenancePct), oth: String(RD.otherMonthly), rltv: String(RD.refiLtvPct), rrate: String(RD.refiRatePct), rterm: String(RD.refiTermYears), rcost: String(RD.refiCostPct),
};

const blankItems = () => Object.fromEntries(RENOVATION_ITEMS.map((i) => [i.key, ""])) as Record<RenovationItemKey, string>;
const blankExtras = () => Object.fromEntries(EXTRA_ITEMS.map((i) => [i.key, ""])) as Record<ExtraKey, string>;
type BudgetMethod = "total" | "items" | "size";

export default function FixerUpperCalculator() {
  const hasMounted = useRef(false);

  // Purchase
  const [price, setPrice] = useState(String(D.purchasePrice));
  const [closingMode, setClosingMode] = useState<ClosingMode>(D.closingMode);
  const [closing, setClosing] = useState(String(D.closingValue));
  const [premium, setPremium] = useState(String(D.premiumPct));
  // Renovation
  const [renovation, setRenovation] = useState(String(D.renovationBudget));
  const [contingency, setContingency] = useState(String(D.contingencyPct));
  const [itemized, setItemized] = useState(false);
  const [items, setItems] = useState<Record<RenovationItemKey, string>>(blankItems);
  const [bySize, setBySize] = useState(false);
  const [sqft, setSqft] = useState("");
  const [perSqft, setPerSqft] = useState("");
  const [condition, setCondition] = useState<Condition | "">("");
  const [extras, setExtras] = useState<Record<ExtraKey, string>>(blankExtras);
  // Holding
  const [months, setMonths] = useState(String(D.months));
  const [tax, setTax] = useState(String(D.taxMonthly));
  const [insurance, setInsurance] = useState(String(D.insuranceMonthly));
  const [utilities, setUtilities] = useState(String(D.utilitiesMonthly));
  // Financing
  const [financing, setFinancing] = useState<Financing>(D.financing);
  const [ltc, setLtc] = useState(String(D.loanToCostPct));
  const [rate, setRate] = useState(String(D.ratePct));
  const [points, setPoints] = useState(String(D.pointsPct));
  const [interestOnly, setInterestOnly] = useState(D.interestOnly);
  const [term, setTerm] = useState(String(D.termYears));
  const [financeRenovation, setFinanceRenovation] = useState(D.financeRenovation);
  // Exit
  // Starts on living in the home; shared links always carry their own choice.
  const [strategy, setStrategy] = useState<Strategy>("keep");
  const [arv, setArv] = useState(String(D.arv));
  const [broker, setBroker] = useState(String(D.brokerPct));
  const [location, setLocation] = useState("");
  const [transfer, setTransfer] = useState(String(D.customTransferPct));
  const [target, setTarget] = useState(String(D.targetProfitPct));
  // Living in it
  const [temp, setTemp] = useState("");
  const [readyPrice, setReadyPrice] = useState("");
  const [readyClose, setReadyClose] = useState(String(D.closingValue));
  // Renting it out
  const [rent, setRent] = useState("");
  const [vacancy, setVacancy] = useState(String(RD.vacancyPct));
  const [management, setManagement] = useState(String(RD.managementPct));
  const [maintenance, setMaintenance] = useState(String(RD.maintenancePct));
  const [otherCost, setOtherCost] = useState(String(RD.otherMonthly));
  const [refiLtv, setRefiLtv] = useState(String(RD.refiLtvPct));
  const [refiRate, setRefiRate] = useState(String(RD.refiRatePct));
  const [refiTerm, setRefiTerm] = useState(String(RD.refiTermYears));
  const [refiCost, setRefiCost] = useState(String(RD.refiCostPct));
  // Cash on hand
  const [savings, setSavings] = useState("");
  const [reserve, setReserve] = useState("");
  const [ownCase, setOwnCase] = useState<OwnCaseFields>(BLANK_OWN_CASE);
  const [draws, setDraws] = useState<DrawFields>({ deposit: String(DRAW_DEFAULTS.depositPct), lag: String(DRAW_DEFAULTS.lagMonths), work: "" });

  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "shared" | "error">("idle");

  const itemTotal = RENOVATION_ITEMS.reduce((sum, i) => sum + Math.max(0, num(items[i.key])), 0);
  const sizeEstimate = estimateBySize(num(sqft), num(perSqft), EXTRA_ITEMS.map((i) => num(extras[i.key])));
  // An estimate that is not complete is unknown, not zero, so no results are shown for it.
  const needsSize = bySize && sizeEstimate === null;
  const renovationBudget = bySize ? sizeEstimate?.budget ?? 0 : itemized ? itemTotal : num(renovation);
  const method: BudgetMethod = bySize ? "size" : itemized ? "items" : "total";
  const chooseMethod = (m: BudgetMethod) => { setBySize(m === "size"); setItemized(m === "items"); };
  const chosenCondition = CONDITIONS.find((c) => c.value === condition);
  const chooseCondition = (value: Condition | "") => {
    setCondition(value);
    const picked = CONDITIONS.find((c) => c.value === value);
    if (picked) setContingency(String(picked.contingencyPct));
  };

  // ── QS HYDRATION ──
  useEffect(() => {
    const qs = getQS();
    const strings: Record<string, (v: string) => void> = {
      price: setPrice, closing: setClosing, premium: setPremium, reno: setRenovation, cont: setContingency, months: setMonths, tax: setTax,
      ins: setInsurance, util: setUtilities, ltc: setLtc, rate: setRate, pts: setPoints, term: setTerm, arv: setArv, broker: setBroker,
      transfer: setTransfer, target: setTarget, temp: setTemp, ready: setReadyPrice, readyc: setReadyClose, rent: setRent, vac: setVacancy,
      mgmt: setManagement, maint: setMaintenance, oth: setOtherCost, rltv: setRefiLtv, rrate: setRefiRate, rterm: setRefiTerm, rcost: setRefiCost,
      cash: setSavings, resv: setReserve,
      xo: (v) => setOwnCase((c) => ({ ...c, overrun: v })), xm: (v) => setOwnCase((c) => ({ ...c, months: v })),
      xv: (v) => setOwnCase((c) => ({ ...c, value: v })), xr: (v) => setOwnCase((c) => ({ ...c, rate: v })),
      dep: (v) => setDraws((d) => ({ ...d, deposit: v })), lag: (v) => setDraws((d) => ({ ...d, lag: v })), work: (v) => setDraws((d) => ({ ...d, work: v })),
    };
    for (const [k, setter] of Object.entries(strings)) {
      const v = qs.get(k);
      if (v !== null) setter(v);
    }
    const cm = qs.get("cm");
    if (cm === "usd" || cm === "pct") setClosingMode(cm);
    const fin = qs.get("fin");
    if (fin === "cash" || fin === "loan") setFinancing(fin);
    const io = qs.get("io");
    if (io === "0" || io === "1") setInterestOnly(io === "1");
    const fr = qs.get("freno");
    if (fr === "0" || fr === "1") setFinanceRenovation(fr === "1");
    const strat = qs.get("strat");
    if (strat === "sell" || strat === "keep" || strat === "rent") setStrategy(strat);
    const loc = qs.get("loc");
    if (loc !== null && (loc === "" || loc === "nyc" || STATES.some((s) => s.code === loc))) setLocation(loc);
    if (qs.get("size") === "1") {
      setBySize(true);
      setSqft(qs.get("sqft") ?? "");
      setPerSqft(qs.get("psf") ?? "");
      const cond = qs.get("cond");
      if (CONDITIONS.some((c) => c.value === cond)) setCondition(cond as Condition);
      setExtras((prev) => {
        const next = { ...prev };
        for (const i of EXTRA_ITEMS) next[i.key] = qs.get(`x_${i.key}`) ?? "";
        return next;
      });
    }
    if (qs.get("items") === "1") {
      setItemized(true);
      setItems((prev) => {
        const next = { ...prev };
        for (const i of RENOVATION_ITEMS) next[i.key] = qs.get(`i_${i.key}`) ?? "";
        return next;
      });
    }
  }, []);

  // ── QS SYNC ──
  useEffect(() => {
    if (!hasMounted.current) { hasMounted.current = true; return; }
    const qs = new URLSearchParams();
    const entries: [string, string][] = [
      ["price", price], ["cm", closingMode], ["closing", closing], ["premium", premium], ["reno", renovation], ["cont", contingency],
      ["months", months], ["tax", tax], ["ins", insurance], ["util", utilities], ["fin", financing], ["strat", strategy], ["arv", arv],
      ["broker", broker], ["loc", location], ["transfer", transfer], ["target", target],
    ];
    if (financing === "loan") entries.push(["ltc", ltc], ["rate", rate], ["pts", points], ["io", interestOnly ? "1" : "0"], ["term", term], ["freno", financeRenovation ? "1" : "0"]);
    if (itemized) {
      entries.push(["items", "1"]);
      for (const i of RENOVATION_ITEMS) entries.push([`i_${i.key}`, items[i.key]]);
    }
    if (bySize) {
      entries.push(["size", "1"], ["sqft", sqft], ["psf", perSqft], ["cond", condition]);
      for (const i of EXTRA_ITEMS) entries.push([`x_${i.key}`, extras[i.key]]);
    }
    // The cash you have is deliberately left out of the address, so a shared link never carries it. Older links are still read.
    entries.push(["resv", reserve], ["xo", ownCase.overrun], ["xm", ownCase.months], ["xv", ownCase.value], ["xr", ownCase.rate]);
    if (financing === "loan" && financeRenovation) entries.push(["dep", draws.deposit], ["lag", draws.lag], ["work", draws.work]);
    if (strategy === "keep") entries.push(["temp", temp], ["ready", readyPrice], ["readyc", readyClose]);
    if (strategy === "rent") entries.push(["rent", rent], ["vac", vacancy], ["mgmt", management], ["maint", maintenance], ["oth", otherCost], ["rltv", refiLtv], ["rrate", refiRate], ["rterm", refiTerm], ["rcost", refiCost]);
    for (const [key, value] of entries) setShared(qs, key, value, STARTING[key]);
    setQS(qs);
  }, [price, closingMode, closing, premium, renovation, contingency, itemized, items, months, tax, insurance, utilities, financing, ltc, rate, points, interestOnly, term, financeRenovation, strategy, arv, broker, location, transfer, target, bySize, sqft, perSqft, condition, extras, reserve, temp, readyPrice, readyClose, rent, vacancy, management, maintenance, otherCost, refiLtv, refiRate, refiTerm, refiCost, ownCase, draws]);

  const input: FixerInputs = {
    purchasePrice: num(price), closingMode, closingValue: num(closing), premiumPct: num(premium), renovationBudget, contingencyPct: num(contingency),
    months: num(months), taxMonthly: num(tax), insuranceMonthly: num(insurance), utilitiesMonthly: num(utilities), financing,
    loanToCostPct: num(ltc), ratePct: num(rate), pointsPct: num(points), interestOnly, termYears: num(term), financeRenovation,
    tempHousingMonthly: strategy === "keep" ? num(temp) : 0,
    strategy, arv: num(arv), brokerPct: num(broker), transferPreset: location === "nyc" ? "nyc" : "custom", customTransferPct: num(transfer), targetProfitPct: num(target),
  };
  const inputKey = JSON.stringify(input);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const result = useMemo(() => analyze(input), [inputKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const table = useMemo(() => sensitivity(input), [inputKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const outcomes = useMemo(() => renovationOutcomes(input), [inputKey]);
  const renting = strategy === "rent";
  const living = strategy === "keep";
  const rental = renting
    ? rentalAnalysis(input, { rentMonthly: num(rent), vacancyPct: num(vacancy), managementPct: num(management), maintenancePct: num(maintenance), otherMonthly: num(otherCost), refiLtvPct: num(refiLtv), refiRatePct: num(refiRate), refiTermYears: num(refiTerm), refiCostPct: num(refiCost) })
    : null;
  const needsRent = renting && rental === null;
  const answer = rental ? rentalVerdict(rental, result.profit) : verdict(input, result);
  const stress = stressTests(input);
  const suggested = suggestedReserve(input);
  const available = savings.trim() === "" ? null : num(savings);
  const reserveKept = reserve.trim() === "" ? suggested : num(reserve);
  const cash = cashPlan(input, reserveKept, available);
  const own = customStress(input, { overrunPct: num(ownCase.overrun), extraMonths: num(ownCase.months), valueDropPct: num(ownCase.value), ratePoints: num(ownCase.rate) });
  const stressRows = own ? [...stress, own] : stress;
  const schedule = drawSchedule(input, { depositPct: num(draws.deposit), lagMonths: num(draws.lag), workMonths: draws.work.trim() === "" ? null : num(draws.work) });
  // Draws paid back late can call for more cash at once than the project needs by the end.
  const cashToHave = Math.max(cash.plan.total, schedule ? schedule.peak + reserveKept : 0);
  const ready = living ? compareWithReady(input, num(readyPrice), num(readyClose)) : null;

  const inputsReady = input.purchasePrice > 0 && input.arv > 0 && !needsSize && !needsRent;
  const selling = strategy === "sell";
  // Value above cost is not equity: equity is the finished value less any loan still owed.
  const profitLabel = selling ? (result.profit >= 0 ? "Profit" : "Loss") : result.profit >= 0 ? "Value above total cost" : "Cost above value";
  const profitFigure = selling ? "Profit or loss" : "Value less total cost";
  const placeName = nameOfLocation(location);
  const locationName = placeName ?? "your location";
  const typicalTax = typicalPropertyTaxMonthly(location, input.purchasePrice);
  const typicalTaxRate = typicalPropertyTaxPct(location);
  const transferRate = location === "nyc" ? nycTransferTaxRate(input.arv) : Math.max(0, num(transfer)) / 100;

  // Switching between dollars and percent keeps the same closing cost.
  const switchClosingMode = (mode: ClosingMode) => {
    if (mode === closingMode) return;
    const p = num(price);
    const v = num(closing);
    if (p > 0 && closing !== "") setClosing(String(mode === "usd" ? Math.round((p * v) / 100) : Math.round((v / p) * 100000) / 1000));
    setClosingMode(mode);
  };

  const { note: changeNote, dismiss: dismissChangeNote } = useChangeNote(
    {
      price: { label: "purchase price", value: price },
      closing: { label: "closing costs", value: closing },
      premium: { label: "buyer's premium", value: premium },
      reno: { label: "renovation budget", value: String(renovationBudget) },
      cont: { label: "contingency", value: contingency },
      months: { label: "months to complete", value: months },
      tax: { label: "property tax", value: tax },
      ins: { label: "insurance", value: insurance },
      util: { label: "utilities", value: utilities },
      fin: { label: "financing", value: financing },
      ltc: { label: "loan-to-cost", value: ltc },
      rate: { label: "interest rate", value: rate },
      pts: { label: "points", value: points },
      strat: { label: "your plan", value: strategy },
      rent: { label: "rent", value: rent },
      temp: { label: "rent elsewhere", value: temp },
      ready: { label: "finished home price", value: readyPrice },
      savings: { label: "your cash", value: savings },
      arv: { label: "after-repair value", value: arv },
      broker: { label: "broker fee", value: broker },
      loc: { label: "location", value: location },
      transfer: { label: "transfer tax", value: transfer },
      target: { label: "target profit", value: target },
    },
    [{ label: selling ? "profit" : "value less total cost", value: inputsReady ? result.profit : null, format: (n) => money(n) }],
  );

  const exportRows: CsvRow[] = [
    { Metric: "Purchase price", Value: money(input.purchasePrice) },
    { Metric: "Buyer closing costs", Value: money(result.closing) },
    { Metric: "Auction or buyer's premium", Value: money(result.premium) },
    ...(bySize && sizeEstimate ? [{ Metric: "Living area (square feet)", Value: sqft }, { Metric: "Contractor price per square foot", Value: money(num(perSqft), 2) }, { Metric: "Work outside the per-square-foot price", Value: money(sizeEstimate.extras) }] : []),
    { Metric: "Renovation with contingency", Value: money(result.renovation) },
    ...outcomes.map((o) => ({ Metric: `${o.label}: renovation and ${profitFigure.toLowerCase()}`, Value: `Renovation ${money(o.renovation)}, result ${money(o.profit)}` })),
    { Metric: `Holding costs (${input.months} months)`, Value: money(result.holding) },
    { Metric: "Financing costs (points and interest)", Value: money(result.financingCosts) },
    { Metric: "All-in cost", Value: money(result.allInCost) },
    { Metric: "Loan amount", Value: money(result.loanAmount) },
    { Metric: "Cash needed out of pocket", Value: money(result.cashNeeded) },
    { Metric: "After-repair value", Value: money(input.arv) },
    ...(selling
      ? [
          { Metric: "Selling costs", Value: money(result.sale.sellingCosts) },
          { Metric: "Net sale proceeds", Value: money(result.sale.netProceeds) },
          { Metric: "Profit or loss", Value: money(result.profit) },
          { Metric: "Return on total project cost", Value: pct(result.roi) },
          { Metric: "Annualized return", Value: pct(result.annualizedRoi) },
        ]
      : [
          { Metric: "Finished value less total project cost", Value: money(result.profit) },
          { Metric: "Loan still owed when the work is done", Value: money(result.loanPayoff) },
          { Metric: "Your equity (finished value less loan owed)", Value: money(result.equity) },
          { Metric: "All-in cost as a share of after-repair value", Value: pct(result.allInToArv) },
        ]),
    { Metric: "Cash to have, on plan (with reserve)", Value: money(cash.plan.total) },
    { Metric: "Cash to have, combined downside (with reserve)", Value: money(cash.downside.total) },
    ...stressRows.map((r) => ({ Metric: `Scenario: ${r.label}`, Value: `Result ${money(r.profit)}, change ${money(r.changeFromPlan)}` })),
    ...(schedule ? [{ Metric: "Peak cash while the work runs", Value: money(schedule.peak) }] : []),
    ...(ready ? [{ Metric: "Move-in-ready home total", Value: money(ready.readyTotal) }, { Metric: "Fixer-upper total to move in", Value: money(ready.fixerTotal) }] : []),
    ...(rental ? [{ Metric: "Rental cash flow a month", Value: money(rental.monthlyCashFlow) }, { Metric: "Cash left in the property", Value: money(rental.cashLeftIn) }, { Metric: "Break-even rent", Value: money(rental.breakEvenRent) }] : []),
    { Metric: "Break-even purchase price", Value: offerText(result.breakEvenPrice) },
    { Metric: `Maximum offer for a ${input.targetProfitPct}% target`, Value: offerText(result.maxOffer) },
    { Metric: "70% rule of thumb", Value: money(result.seventyPercentRule) },
    { Metric: "Verdict", Value: answer.text },
  ];

  const handleExportCsv = () => downloadCsv("fixer-upper", exportRows);
  const handleExportPdf = () =>
    downloadPdfReport({
      filename: "fixer-upper",
      title: "Fixer-Upper Cost and Offer",
      subtitle: answer.text,
      rows: exportRows as PdfRow[],
      footerNote: "Planning estimate only. Not financial, legal or construction advice. relocationbynumbers.com",
    });

  const getCurrentScenario = () => ({
    label: `Fixer-upper: ${money(input.purchasePrice)} purchase, ${money(input.arv)} after repair`,
    url: typeof window !== "undefined" ? window.location.pathname + window.location.search : "/fixer-upper-calculator",
    subtitle: `All-in ${money(result.allInCost)}, ${profitLabel.toLowerCase()} ${money(result.profit)}`,
    source: "Fixer-Upper",
  });

  const field = (label: string, value: string, setter: (v: string) => void, opts?: { step?: string; tip?: string; placeholder?: string; disabled?: boolean }) => (
    <label className="flex flex-col justify-end text-sm">
      <div className={labelHeadCls}>{label}{opts?.tip ? <InfoTip text={opts.tip} /> : null}</div>
      <input className={inputCls} aria-label={label} type="number" inputMode="decimal" min="0" step={opts?.step ?? "any"} value={value} disabled={opts?.disabled} onChange={(e) => setter(e.target.value)} placeholder={opts?.placeholder ?? " "} />
    </label>
  );

  const toneCls = {
    good: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100",
    caution: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100",
    risk: "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100",
  }[answer.tone];

  return (
    <div className="text-slate-900 dark:text-slate-100">
      <div className="lg:hidden">
        <MobileResultBar targetId="fixer-results" summary={inputsReady ? rental ? `Cash flow ${money(rental.monthlyCashFlow)} a month` : `${profitLabel}: ${money(result.profit)}, ${result.maxOffer === null ? "no price reaches your target" : `max offer ${money(result.maxOffer)}`}` : null} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* INPUTS */}
        <div className="space-y-3">
          <div className={cardCls}>
            <div className={cardHead}>What are you planning to do with this property?</div>
            <Segmented<Strategy> label="Your plan" value={strategy} onChange={setStrategy} options={[{ value: "keep", label: "Live in it" }, { value: "rent", label: "Rent it out" }, { value: "sell", label: "Sell it" }]} />
            <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{living ? "Compare what you put in with the finished value, and with buying a home that needs no work." : renting ? "See the rent it needs, the cash flow after a new loan and how much of your cash stays in." : "See the profit, the most you should offer and your return."}</p>
          </div>

          <div className={cardCls}>
            <div className={cardHead}>Purchase</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm sm:col-span-2">
                <div className={labelHeadCls}>Where is the property?<InfoTip text="Works for a home anywhere in the U.S. Choosing a place offers a typical property tax figure, and fills in transfer taxes where the calculator has them built in (New York City)." /></div>
                <select className={inputCls} aria-label="Where is the property?" value={location} onChange={(e) => setLocation(e.target.value)}>
                  <option value="">Anywhere in the U.S. (choose your state)</option>
                  {STATES.flatMap((s) => [
                    <option key={s.code} value={s.code}>{s.code === "ny" ? "New York (outside New York City)" : s.name}</option>,
                    ...(s.code === "ny" ? [<option key="nyc" value="nyc">New York City</option>] : []),
                  ])}
                </select>
              </label>
              {field("Purchase price ($)", price, setPrice, { tip: "What you expect to pay for the property as it stands." })}
              <div className="text-sm">
                <div className={labelHeadCls}>Buyer closing costs<InfoTip text="Title, attorney, lender and recording fees you pay when you buy, plus any transfer tax the buyer pays where you are. Enter dollars or a percent of the price." /></div>
                <div className="flex items-center gap-2">
                  <input aria-label="Buyer closing costs" className={inputCls} type="number" inputMode="decimal" min="0" step="any" value={closing} onChange={(e) => setClosing(e.target.value)} placeholder=" " />
                  <Segmented label="Closing costs unit" value={closingMode} onChange={switchClosingMode} options={[{ value: "usd", label: "$" }, { value: "pct", label: "%" }]} />
                </div>
              </div>
              {field("Auction or buyer's premium (% of price)", premium, setPremium, { tip: "An extra fee many auctions add on top of the winning bid. Leave at 0 for a normal sale." })}
            </div>
          </div>

          <div className={cardCls}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Renovation</div>
              <Segmented<BudgetMethod> label="How to set the budget" value={method} onChange={chooseMethod} options={[{ value: "total", label: "One total" }, { value: "items", label: "Itemized" }, { value: "size", label: "By square foot" }]} />
            </div>
            {bySize && (
              <div className="mb-3 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  {field("Living area (square feet)", sqft, setSqft, { tip: "Above-ground living space. Add basement and garage work separately below." })}
                  {field("Contractor price per square foot ($)", perSqft, setPerSqft, { tip: "Ask two or three local contractors, or divide a bid by the square feet it covers." })}
                  <label className="text-sm sm:col-span-2">
                    <div className={labelHeadCls}>How much work does it need?</div>
                    <select className={inputCls} value={condition} onChange={(e) => chooseCondition(e.target.value as Condition | "")}>
                      <option value="">Choose the condition</option>
                      {CONDITIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </label>
                </div>
                {chosenCondition && <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">{chosenCondition.scope} Ask contractors to price that scope. The calculator suggests a {chosenCondition.contingencyPct}% contingency for it, which you can change.</p>}
                <div className="grid gap-3 sm:grid-cols-2">
                  {EXTRA_ITEMS.map((i) => (
                    <label key={i.key} className="text-sm">
                      <div className={labelHeadCls}>{i.label} ($)</div>
                      <input className={inputCls} type="number" inputMode="decimal" min="0" step="any" value={extras[i.key]} onChange={(e) => setExtras((prev) => ({ ...prev, [i.key]: e.target.value }))} placeholder="0" />
                    </label>
                  ))}
                </div>
                {sizeEstimate && (
                  <p className="text-sm text-slate-700 dark:text-slate-300">{Number(sqft).toLocaleString("en-US")} sq ft x {money(num(perSqft), 2).replace(/\.00$/, "")} = {money(sizeEstimate.living)}{sizeEstimate.extras > 0 ? `, plus ${money(sizeEstimate.extras)} outside it` : ""}.</p>
                )}
                <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">We do not publish local construction prices: they differ too much by place and job. Use a price from a contractor who has seen the home.</p>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {bySize
                ? field("Renovation budget ($)", sizeEstimate ? String(Math.round(sizeEstimate.budget)) : "", () => {}, { disabled: true, placeholder: "Needs size and price", tip: "Worked out from the figures above." })
                : itemized
                ? field("Renovation budget ($)", String(itemTotal), () => {}, { disabled: true, tip: "The total of the items below." })
                : field("Renovation budget ($)", renovation, setRenovation, { tip: "Your best estimate of the work before any cushion. Contractor bids are far better than a guess." })}
              {field("Contingency (%)", contingency, setContingency, { tip: "A cushion for surprises, added to the budget. 15% is a common planning figure; older or auction homes often need more." })}
            </div>
            {itemized && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {RENOVATION_ITEMS.map((i) => (
                  <label key={i.key} className="text-sm">
                    <div className={labelHeadCls}>{i.label} ($)</div>
                    <input className={inputCls} type="number" inputMode="decimal" min="0" step="any" value={items[i.key]} onChange={(e) => setItems((prev) => ({ ...prev, [i.key]: e.target.value }))} placeholder="0" />
                  </label>
                ))}
              </div>
            )}
            {(itemized || bySize) && renovationBudget > 0 && (
              <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                {money(renovationBudget)} of work plus {money(result.contingency)} contingency: <strong>{money(result.renovation)} renovation budget</strong>.
              </p>
            )}
            <SpendingReference location={location} labelCls={labelHeadCls} selectCls={inputCls} />
          </div>

          <div className={cardCls}>
            <div className={cardHead}>Holding period</div>
            <div className="grid gap-3 sm:grid-cols-2">
              {field("Months to complete", months, setMonths, { tip: "From closing on the purchase until the home is sold or finished. Permits and delays often add months." })}
              <div>
                {field("Property tax ($/month)", tax, setTax)}
                {typicalTax !== null && String(typicalTax) !== tax && (
                  <button type="button" onClick={() => setTax(String(typicalTax))} className="mt-1 text-left text-xs font-medium text-cyan-700 underline underline-offset-4 hover:no-underline dark:text-cyan-300">
                    Use typical for {placeName}: {money(typicalTax)} a month
                  </button>
                )}
                {typicalTaxRate !== null && (
                  <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Median rate in {placeName}: {typicalTaxRate.toFixed(2)}% of value a year (Census Bureau). Your bill may differ.</p>
                )}
              </div>
              {field("Insurance ($/month)", insurance, setInsurance, { tip: "Vacant homes under renovation often need a builder's risk or vacant property policy, which can cost more." })}
              {field("Utilities ($/month)", utilities, setUtilities)}
            </div>
          </div>

          <div className={cardCls}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Financing</div>
              <Segmented<Financing> label="Financing" value={financing} onChange={setFinancing} options={[{ value: "cash", label: "Cash" }, { value: "loan", label: "Loan" }]} />
            </div>
            {financing === "cash" ? (
              <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">Paying cash: there are no points or interest. The opportunity cost of your cash is not counted.</p>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  {field("Loan-to-cost (%)", ltc, setLtc, { tip: "The share of the cost the lender funds: the purchase price, plus the renovation budget with contingency if you finance it." })}
                  {field("Interest rate (% a year)", rate, setRate)}
                  {field("Points (% of loan)", points, setPoints, { tip: "Upfront lender fee. One point is 1% of the loan." })}
                  {!interestOnly && field("Loan term (years)", term, setTerm, { tip: "Used for the monthly payment when the loan is not interest-only." })}
                </div>
                <div className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                  <label className="flex items-start gap-2">
                    <input type="checkbox" className="mt-1" checked={interestOnly} onChange={(e) => setInterestOnly(e.target.checked)} />
                    <span>Interest-only during the holding period</span>
                  </label>
                  <label className="flex items-start gap-2">
                    <input type="checkbox" className="mt-1" checked={financeRenovation} onChange={(e) => setFinanceRenovation(e.target.checked)} />
                    <span>The loan also funds the renovation budget</span>
                  </label>
                </div>
                <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">Interest is figured on the full loan for the whole holding period. Lenders that release renovation money in draws would charge somewhat less.</p>
              </>
            )}
          </div>

          <div className={cardCls}>
            <div className={cardHead}>After the work</div>
            <div className="grid gap-3 sm:grid-cols-2">
              {field("After-repair value ($)", arv, setArv, { tip: "What the home should be worth once the work is done, based on recent sales of similar renovated homes nearby." })}
              {field(selling ? "Target profit (% of project cost)" : "Target cushion (% of project cost)", target, setTarget, { tip: selling ? "The profit you want, as a share of total project cost. It sets the maximum offer." : "How much more than your all-in cost you want the finished home to be worth. It sets the maximum offer." })}
              {selling && (
                <>
                  {field("Broker fee (% of sale)", broker, setBroker)}
                  {location === "nyc" ? (
                    <p className="text-xs leading-5 text-slate-500 sm:col-span-2 dark:text-slate-400">
                      New York City preset: city transfer tax of 1% at $500,000 or less and 1.425% above, plus the state&apos;s 0.4%; the state adds 0.25% on homes sold for $3 million or more. At this value that is {pct(transferRate, 3)}.
                    </p>
                  ) : (
                    <div className="sm:col-span-2">
                      {field(placeName ? `Transfer tax in ${placeName} (% of sale)` : "Transfer tax (% of sale)", transfer, setTransfer, { tip: "The seller's share of state, county and city transfer taxes, as a percent of the sale price." })}
                      <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Some places charge none and others add county or city taxes. Your title company or closing attorney can tell you the rate; leave 0 if there is none.</p>
                    </div>
                  )}
                </>
              )}
            </div>
            {!selling && <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">Keeping the home: no selling costs are counted. Your equity is the finished value less any loan still owed.</p>}
            {living && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {field("Rent elsewhere while work runs ($/month)", temp, setTemp, { placeholder: "0", tip: "What you pay to live somewhere else until the home is ready." })}
                {field("Comparable move-in-ready home price ($)", readyPrice, setReadyPrice, { placeholder: "Optional", tip: "What a similar home that needs no work costs nearby." })}
                {field("Its closing costs (% of price)", readyClose, setReadyClose)}
              </div>
            )}
            {renting && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {field("Expected rent ($/month)", rent, setRent, { placeholder: "Needed", tip: "Use rents for similar finished homes nearby." })}
                {field("Empty months, as a share of rent (%)", vacancy, setVacancy)}
                {field("Property management (% of rent collected)", management, setManagement, { tip: "Enter 0 if you will manage it yourself." })}
                {field("Maintenance set aside (% of rent)", maintenance, setMaintenance)}
                {field("Other owner costs ($/month)", otherCost, setOtherCost, { tip: "Association dues and utilities you pay as landlord. Property tax and insurance come from the holding period figures." })}
                {field("New loan after the work (% of finished value)", refiLtv, setRefiLtv, { tip: "A long-term loan that replaces the renovation loan. Enter 0 for none." })}
                {field("New loan rate (%)", refiRate, setRefiRate)}
                {field("New loan term (years)", refiTerm, setRefiTerm)}
                {field("New loan costs (% of loan)", refiCost, setRefiCost)}
              </div>
            )}
          </div>

          <div className={cardCls}>
            <div className={cardHead}>Your cash</div>
            <div className="grid gap-3 sm:grid-cols-2">
              {field("Cash you have for this ($)", savings, setSavings, { placeholder: "Optional", tip: "Stays on this page: it is not added to the link you share." })}
              {field("Project emergency reserve ($)", reserve, setReserve, { placeholder: reserveHint(suggested), tip: "For surprises beyond the contingency. Leave blank to use six months of carrying costs and loan payments." })}
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-600 dark:text-slate-400"><strong className="font-semibold text-slate-900 dark:text-slate-100">Keep your household emergency fund out of this.</strong> Enter only cash you can put into the project. The project reserve is added on top of the project&apos;s cost, and is not money for your own living expenses.</p>
          </div>
        </div>

        {/* RESULTS */}
        <div id="fixer-results" className="scroll-mt-4 space-y-3">
          <ChangeNote note={changeNote} onDismiss={dismissChangeNote} />
          {!inputsReady ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
              {needsSize ? "Enter the living area and your contractor's price per square foot to see the numbers." : needsRent && input.purchasePrice > 0 && input.arv > 0 ? "Enter the expected monthly rent to see the numbers." : "Enter a purchase price and an after-repair value to see the numbers."}
            </div>
          ) : (
            <>
              <div className={`rounded-2xl border p-4 shadow-[0_10px_30px_rgba(15,23,42,0.06)] ${toneCls}`} aria-live="polite">
                <p className="text-base font-bold leading-snug">{answer.text}</p>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {[
                    ["All-in cost", money(result.allInCost)],
                    rental ? ["Cash flow a month", money(rental.monthlyCashFlow)] : [profitLabel, money(result.profit)],
                    rental ? ["Cash left in", money(Math.max(0, rental.cashLeftIn))] : ["Break-even price", offerText(result.breakEvenPrice)],
                    [`Max offer (${input.targetProfitPct}% target)`, offerText(result.maxOffer)],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs opacity-80">{k}</dt>
                      <dd className="text-lg font-bold">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className={cardCls}>
                <div className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">If the renovation goes differently</div>
                <p className="mb-3 text-xs leading-5 text-slate-500 dark:text-slate-400">Three illustrations at your price, not probabilities.</p>
                <table className="w-full table-fixed text-xs">
                  <thead>
                    <tr className="align-bottom text-slate-900 dark:text-slate-100">
                      <th scope="col" className="w-[22%] py-1.5 pr-1 text-left font-medium"><span className="sr-only">Figure</span></th>
                      {outcomes.map((o) => <th key={o.key} scope="col" className={`px-1 py-1.5 text-right font-semibold ${o.key === "planned" ? "bg-slate-100 dark:bg-slate-800" : ""}`}>{o.label}</th>)}
                    </tr>
                  </thead>
                  <tbody className="text-slate-700 dark:text-slate-300">
                    {([
                      ["Renovation", (o) => money(o.renovation), () => ""],
                      [selling ? "Profit or loss" : "Value less cost", (o) => money(o.profit), (o) => (o.profit >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300")],
                      ["Max offer", (o) => (o.maxOffer === null ? "None" : money(o.maxOffer)), () => ""],
                    ] as [string, (o: (typeof outcomes)[number]) => string, (o: (typeof outcomes)[number]) => string][]).map(([label, value, tone]) => (
                      <tr key={label} className="border-t border-slate-100 dark:border-slate-800">
                        <th scope="row" className="py-1.5 pr-1 text-left font-medium">{label}</th>
                        {outcomes.map((o) => <td key={o.key} className={`px-1 py-1.5 text-right font-semibold ${o.key === "planned" ? "bg-slate-100 dark:bg-slate-800" : ""} ${tone(o)}`}>{value(o)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <ul className="mt-2 space-y-0.5 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {outcomes.map((o) => <li key={o.key}><span className="font-medium">{o.label}:</span> {o.assumption.charAt(0).toLowerCase() + o.assumption.slice(1)}.</li>)}
                </ul>
              </div>

              <CashCard cash={cash} available={available} peakShort={schedule && available !== null ? Math.max(0, schedule.peak + reserveKept - available) : null} />
              {schedule && <DrawCard schedule={schedule} fields={draws} set={(k, v) => setDraws((d) => ({ ...d, [k]: v }))} months={input.months} reserve={reserveKept} available={available} />}
              {living && <ReadyCard comparison={ready} price={input.purchasePrice} finishedValue={input.arv} readyPrice={num(readyPrice)} />}
              {rental && <RentalCard rental={rental} />}

              <div className={cardCls}>
                <div className={cardHead}>What it really costs</div>
                <div className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  <Row label="Purchase price" value={money(input.purchasePrice)} />
                  <Row label="Buyer closing costs" value={money(result.closing)} />
                  {result.premium > 0 && <Row label="Auction or buyer's premium" value={money(result.premium)} />}
                  <Row label={`Renovation (includes ${money(result.contingency)} contingency)`} value={money(result.renovation)} />
                  <Row label={`Property tax, insurance and utilities, ${input.months} months`} value={money(result.holding - result.temporaryHousing)} />
                  {result.temporaryHousing > 0 && <Row label={`Rent elsewhere while work runs, ${input.months} months`} value={money(result.temporaryHousing)} />}
                  {financing === "loan" && <Row label="Loan points" value={money(result.points)} />}
                  {financing === "loan" && <Row label="Interest during the hold" value={money(result.interest)} />}
                  <Row label="All-in cost" value={money(result.allInCost)} strong />
                  {financing === "loan" && <Row label="Loan amount" value={money(result.loanAmount)} />}
                  <Row label="Cash needed out of pocket" value={money(result.cashNeeded)} />
                </div>
              </div>

              <div className={cardCls}>
                <div className={cardHead}>{selling ? "If you sell" : "If you keep it"}</div>
                <div className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  <Row label="After-repair value" value={money(input.arv)} />
                  {selling ? (
                    <>
                      <Row label="Broker fee" value={money(result.sale.brokerFee)} />
                      <Row label={`Transfer tax in ${locationName} (${pct(transferRate, 3)})`} value={money(result.sale.transferTax)} />
                      <Row label="Net sale proceeds" value={money(result.sale.netProceeds)} strong />
                      {financing === "loan" && <Row label="Cash at closing after repaying the loan" value={money(result.sale.netProceeds - result.loanPayoff)} />}
                      <Row label={profitLabel} value={money(result.profit)} />
                      <Row label="Return on total project cost" value={pct(result.roi)} />
                      <Row label={`Annualized return (${input.months} months)`} value={pct(result.annualizedRoi)} />
                      {financing === "loan" && <Row label="Return on your own cash" value={pct(result.cashReturn)} />}
                    </>
                  ) : (
                    <>
                      <Row label="All-in cost" value={money(result.allInCost)} />
                      <Row label="Value less total cost" value={money(result.profit)} strong />
                      <Row label="All-in cost as a share of value" value={pct(result.allInToArv)} />
                      {financing === "loan" && <Row label="Loan still owed when the work is done" value={money(result.loanPayoff)} />}
                      <Row label="Your equity when the work is done" value={money(result.equity)} strong />
                      <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">Equity is the finished value less any loan still owed, and includes the cash you put in. Only the value less total cost is gained by doing the project. Selling later would cost fees that are not taken off here.</p>
                    </>
                  )}
                </div>
              </div>

              <div className={cardCls}>
                <div className={cardHead}>What should you pay?</div>
                <div className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  <Row label="Your price" value={money(input.purchasePrice)} />
                  <Row label="Break-even purchase price" value={offerText(result.breakEvenPrice)} />
                  <Row label={`Maximum offer for a ${input.targetProfitPct}% ${selling ? "profit" : "cushion"}`} value={offerText(result.maxOffer)} />
                  <Row label="70% rule of thumb" value={money(result.seventyPercentRule > 0 ? result.seventyPercentRule : null)} />
                </div>
                <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  The 70% rule is a rule of thumb: 70% of the after-repair value, minus the renovation with contingency. It ignores your actual closing, holding, financing and selling costs, so treat it as a quick comparison, not an answer. &quot;No price works&quot; means the other costs are already too high even if the home were free. &quot;n/a&quot; for the 70% rule means the renovation alone uses up that 70%.
                </p>
              </div>

              <StressCard rows={stressRows} planProfit={result.profit} figure={profitFigure} own={ownCase} setOwn={(k, v) => setOwnCase((c) => ({ ...c, [k]: v }))} hasLoan={financing === "loan"} />

              <div className={cardCls}>
                <div className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">What if the price or the renovation changes?</div>
                <div className="mb-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {profitFigure} by purchase price. Columns add a renovation overrun on top of your budget and contingency, paid in cash.
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full table-fixed text-xs">
                    <thead>
                      <tr className="text-left text-slate-500 dark:text-slate-400">
                        <th scope="col" className="w-[28%] py-1.5 pr-1 font-medium">Purchase price</th>
                        {SENSITIVITY_OVERRUNS.map((o) => <th key={o} scope="col" className="py-1.5 text-right font-medium">{o}% over</th>)}
                      </tr>
                    </thead>
                    <tbody className="text-slate-700 dark:text-slate-300">
                      {table.map((row, index) => (
                        <tr key={index} className={`border-t border-slate-100 dark:border-slate-800 ${row.isCurrent ? "bg-slate-100 font-semibold dark:bg-slate-800" : ""}`}>
                          <th scope="row" className="py-1.5 pr-1 text-left font-medium">{money(row.price)}{row.isCurrent ? <span className="block text-[10px] font-normal">yours</span> : null}</th>
                          {row.cells.map((c) => (
                            <td key={c.overrunPct} className={`py-1.5 text-right font-semibold ${c.profit >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>{money(c.profit)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <AddToPlan entry={() => ({
                key: "fixer", headline: answer.text, cashNeeded: cashToHave, toCity: undefined,
                figures: [
                  { label: "Your plan", value: living ? "Live in it" : renting ? "Rent it out" : "Sell it" },
                  { label: "All-in cost", value: money(result.allInCost) },
                  { label: "Cash to have, with reserve", value: money(cashToHave) },
                  rental ? { label: "Cash flow a month", value: money(rental.monthlyCashFlow) } : { label: profitLabel, value: money(result.profit) },
                ],
              })} />

              <AssumptionsCard
                replaceHint="Replace sample values with contractor bids, a lender's quote and recent comparable sales."
                items={[
                  { label: "Purchase price", value: money(input.purchasePrice), source: sourceFor(price, String(D.purchasePrice), "sample") },
                  { label: "Closing costs", value: closingMode === "pct" ? `${closing}% of price` : money(num(closing)), source: sourceFor(`${closingMode}${closing}`, `${D.closingMode}${D.closingValue}`, "planning") },
                  { label: "Renovation budget", value: money(renovationBudget), source: bySize ? "yours" : sourceFor(String(renovationBudget), String(D.renovationBudget), "sample"), note: bySize ? `${sqft} square feet at your contractor's price.` : undefined },
                  { label: "Contingency", value: `${contingency}%`, source: sourceFor(contingency, String(D.contingencyPct), "planning") },
                  { label: "Months to complete", value: months, source: sourceFor(months, String(D.months), "planning") },
                  { label: "Holding costs a month", value: money(num(tax) + num(insurance) + num(utilities)), source: sourceFor(`${tax}/${insurance}/${utilities}`, `${D.taxMonthly}/${D.insuranceMonthly}/${D.utilitiesMonthly}`, "sample") },
                  { label: "After-repair value", value: money(input.arv), source: sourceFor(arv, String(D.arv), "sample") },
                  ...(selling ? [{ label: "Broker fee", value: `${broker}%`, source: sourceFor(broker, String(D.brokerPct), "planning") }] : []),
                  ...(renting ? [{ label: "Rent", value: `${money(num(rent))} a month`, source: "yours" as const }, { label: "Vacancy, management, maintenance", value: `${vacancy}%, ${management}%, ${maintenance}%`, source: sourceFor(`${vacancy}/${management}/${maintenance}`, `${RD.vacancyPct}/${RD.managementPct}/${RD.maintenancePct}`, "planning") }, { label: "New loan", value: `${refiLtv}% of value at ${refiRate}% for ${refiTerm} years`, source: sourceFor(`${refiLtv}/${refiRate}/${refiTerm}`, `${RD.refiLtvPct}/${RD.refiRatePct}/${RD.refiTermYears}`, "planning") }] : []),
                  { label: selling ? "Target profit" : "Target cushion", value: `${target}%`, source: sourceFor(target, String(D.targetProfitPct), "planning") },
                ]}
              />
            </>
          )}
        </div>
      </div>

      {inputsReady && (
        <div className="mt-4 space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Share this scenario</div>
                <div className="mt-1 text-sm text-slate-700 dark:text-slate-300">Copy your current inputs and send them to a partner, agent, or contractor.</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const shareUrl = new URL(window.location.href);
                      const nav = window.navigator as unknown as { share?: (d: { title?: string; text?: string; url?: string }) => Promise<void>; clipboard: { writeText: (t: string) => Promise<void> } };
                      if (typeof nav.share === "function") { await nav.share({ title: "Fixer-Upper Calculator", text: answer.text, url: shareUrl.toString() }); setShareStatus("shared"); }
                      else { await nav.clipboard.writeText(shareUrl.toString()); setShareStatus("copied"); }
                      window.setTimeout(() => setShareStatus("idle"), 2500);
                    } catch {
                      try { await window.navigator.clipboard.writeText(window.location.href); setShareStatus("copied"); } catch { setShareStatus("error"); }
                      window.setTimeout(() => setShareStatus("idle"), 2500);
                    }
                  }}
                  className={smallButton}
                >
                  {shareStatus === "copied" ? "Link copied!" : shareStatus === "shared" ? "Shared!" : shareStatus === "error" ? "Share failed" : "Share scenario"}
                </button>
                <button type="button" onClick={handleExportCsv} className={smallButton}>Export CSV</button>
                <button type="button" onClick={handleExportPdf} className={smallButton}>Export PDF</button>
                <ResetButton className={smallButton} />
              </div>
            </div>
          </div>
          <SavedScenariosPanel getCurrentScenario={getCurrentScenario} />
        </div>
      )}
    </div>
  );
}
