"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import AssumptionsCard, { sourceFor } from "./AssumptionsCard";
import ChangeNote from "./ChangeNote";
import { useChangeNote } from "@/lib/useChangeNote";
import MobileResultBar from "./MobileResultBar";
import SavedScenariosPanel from "./SavedScenariosPanel";
import AddToPlan from "./AddToPlan";
import Disclosure from "./Disclosure";
import ResetButton from "./ResetButton";
import { downloadCsv, type CsvRow } from "../lib/csvExport";
import { setShared } from "../lib/shareParams";
import { downloadPdfReport, type PdfRow } from "../lib/pdfExport";
import { buildMortgageLink } from "../lib/mortgageLink";
import { BLANK_DEAL, CashToClose, DealCard, type DealFields } from "./ClosingExtras";
import { BLANK_READY, DownPaymentTable, LoanEstimateCheck, ReadinessCard, monthsText, readinessOf, type ReadyFields } from "./ClosingReadiness";
import { STATES } from "../lib/states";
import { HOMEOWNER_QUESTIONS, LOCAL_RATES, NO_TAX_NOTES, startingBuyerShare } from "../lib/transferTaxRules";
import InfoTip from "./calculator-form/InfoTip";
import {
  EXTRA_PLACES,
  FEE_DEFAULTS as F,
  FILLED_PLACES,
  closingCosts,
  placeName,
  propertyTaxPct,
  stateOf,
  transferTaxes,
  type ClosingInputs,
  type CostLine,
  type PropertyType,
  type Role,
} from "../lib/closingCosts";

function money(n: number) {
  if (!Number.isFinite(n)) return "n/a";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, minimumFractionDigits: 0 });
}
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
  "h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-cyan-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800";
const labelHeadCls = "mb-1 text-xs font-medium leading-4 text-slate-600 dark:text-slate-400";
const cardCls = "rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800";
const cardHead = "mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100";
const smallButton =
  "inline-flex items-center justify-center rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800";

const PLACE_OPTIONS = [
  ...STATES.map((s) => ({ value: s.code as string, label: s.name, state: s.code as string })),
  ...EXTRA_PLACES.map((p) => ({ value: p.value as string, label: p.label as string, state: p.state as string })),
].sort((a, b) => {
  const byState = (STATES.find((s) => s.code === a.state)?.name ?? "").localeCompare(STATES.find((s) => s.code === b.state)?.name ?? "");
  return byState !== 0 ? byState : Number(a.value !== a.state) - Number(b.value !== b.state);
});

type TaxStatus = "verified" | "local" | "none" | "yours" | "unknown";
const TAX_STATUS: Record<TaxStatus, { label: string; cls: string }> = {
  verified: { label: "from official sources", cls: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" },
  local: { label: "state part from official sources, check the local rate", cls: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200" },
  none: { label: "no state transfer tax, per official sources", cls: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" },
  yours: { label: "your rate, not checked by us", cls: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200" },
  unknown: { label: "not included, rate unknown", cls: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" },
};
/** What the visitor should believe about the transfer tax line for a place. */
function taxStatusFor(place: string, custom: string): TaxStatus {
  if (!FILLED_PLACES.includes(place)) return custom.trim() === "" ? "unknown" : "yours";
  if (place in NO_TAX_NOTES) return "none";
  return place in LOCAL_RATES ? "local" : "verified";
}

const DEAL_TEXT: [string, "points" | "rate" | "date" | "hoa" | "proration" | "earnest" | "paid" | "sellerCredit" | "lenderCredit"][] = [["pts", "points"], ["irate", "rate"], ["cdate", "date"], ["hoa", "hoa"], ["pro", "proration"], ["earnest", "earnest"], ["paid", "paid"], ["scred", "sellerCredit"], ["lcred", "lenderCredit"]];

const DEFAULTS = { role: "buyer" as Role, place: "", price: "400000", loanBuyer: "320000", loanSeller: "200000" };
/** The fields that start out filled in, so that clearing one survives a reload or a shared link. */
const STARTING: Record<string, string> = {
  price: DEFAULTS.price, loan: DEFAULTS.loanBuyer, payoff: DEFAULTS.loanSeller, orig: String(F.originationPct), lender: String(F.lenderFees), recording: String(F.recording),
  inspection: String(F.inspection), taxm: String(F.taxMonths), ins: String(F.insuranceYear), insm: String(F.insuranceMonths), comm: String(F.commissionPct), other: "0",
};

const TYPE_LABELS: Record<PropertyType, string> = { house: "Single-family house", townhouse: "Townhouse you own with its land", condo: "Condo", coop: "Co-op apartment" };
/** Charges particular to a kind of home that no estimate here fills in. */
const TYPE_PROMPTS: Partial<Record<PropertyType, string>> = {
  townhouse: "If there is a homeowners association, ask about its transfer and capital contribution fees. If the townhouse is legally a condo, choose Condo.",
  condo: "Ask the association about questionnaire, transfer, capital contribution and move-in fees, and any special assessment.",
  coop: "Ask the building about application and board package fees, move-in deposits, any flip tax and who pays it, and the lien search.",
};

export default function ClosingCostsCalculator() {
  const hasMounted = useRef(false);
  const [role, setRole] = useState<Role>(DEFAULTS.role);
  const [place, setPlace] = useState(DEFAULTS.place);
  const [price, setPrice] = useState(DEFAULTS.price);
  const [loan, setLoan] = useState(DEFAULTS.loanBuyer);
  const [payoff, setPayoff] = useState(DEFAULTS.loanSeller);
  const [year, setYear] = useState(() => String(Math.max(2026, new Date().getFullYear())));
  const [singleFamily, setSingleFamily] = useState(true);
  // Blank means the starting figure for the place.
  const [local, setLocal] = useState("");
  const [homeowner, setHomeowner] = useState(true);
  const [propertyType, setPropertyType] = useState<PropertyType>("house");
  const [newBuild, setNewBuild] = useState(false);
  const [shiftTaxes, setShiftTaxes] = useState(false);
  const [builderFees, setBuilderFees] = useState("");
  const [titleLender, setTitleLender] = useState("");
  const [titleOwner, setTitleOwner] = useState("");
  const [insuranceMonths, setInsuranceMonths] = useState(String(F.insuranceMonths));
  // Savings and spending are deliberately not part of the address.
  const [cushion, setCushion] = useState<ReadyFields>(BLANK_READY);
  const [deal, setDeal] = useState<DealFields>(BLANK_DEAL);
  const setDealField = <K extends keyof DealFields>(key: K, value: DealFields[K]) => setDeal((d) => ({ ...d, [key]: value }));
  // Blank means the visitor has not told us the rate; typing 0 says there is none.
  const [custom, setCustom] = useState("");
  const [share, setShare] = useState("");
  const [origination, setOrigination] = useState(String(F.originationPct));
  const [lenderFees, setLenderFees] = useState(String(F.lenderFees));
  const [title, setTitle] = useState("");
  const [recording, setRecording] = useState(String(F.recording));
  const [attorney, setAttorney] = useState("");
  const [inspection, setInspection] = useState(String(F.inspection));
  const [taxMonths, setTaxMonths] = useState(String(F.taxMonths));
  const [insurance, setInsurance] = useState(String(F.insuranceYear));
  const [commission, setCommission] = useState(String(F.commissionPct));
  const [otherFees, setOtherFees] = useState("0");
  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "shared" | "error">("idle");

  const FIELDS: [string, string, (v: string) => void][] = [
    ["price", price, setPrice], ["loan", loan, setLoan], ["payoff", payoff, setPayoff], ["year", year, setYear], ["local", local, setLocal],
    ["xfer", custom, setCustom], ["share", share, setShare], ["orig", origination, setOrigination], ["lender", lenderFees, setLenderFees],
    ["title", title, setTitle], ["recording", recording, setRecording], ["attorney", attorney, setAttorney], ["inspection", inspection, setInspection],
    ["taxm", taxMonths, setTaxMonths], ["ins", insurance, setInsurance], ["comm", commission, setCommission], ["other", otherFees, setOtherFees],
    ["insm", insuranceMonths, setInsuranceMonths], ["bfee", builderFees, setBuilderFees], ["tlq", titleLender, setTitleLender], ["toq", titleOwner, setTitleOwner],
  ];
  const fieldKey = FIELDS.map(([, v]) => v).join("|");

  // ── QS HYDRATION ──
  useEffect(() => {
    const qs = getQS();
    for (const [key, , setter] of FIELDS) {
      const v = qs.get(key);
      if (v !== null) setter(v);
    }
    // Older links carried "custom=0" before anyone had typed a rate, so only a real rate is taken from them.
    const old = qs.get("custom"); if (old !== null && Number(old) > 0) setCustom(old);
    const r = qs.get("role"); if (r === "buyer" || r === "seller") setRole(r);
    const p = qs.get("place"); if (p && placeName(p)) setPlace(p);
    const sf = qs.get("sf"); if (sf === "0" || sf === "1") setSingleFamily(sf === "1");
    const home = qs.get("home"); if (home === "0" || home === "1") setHomeowner(home === "1");
    const type = qs.get("type"); if (type === "house" || type === "townhouse" || type === "condo" || type === "coop") setPropertyType(type);
    if (qs.get("new") === "1") setNewBuild(true);
    if (qs.get("shift") === "1") setShiftTaxes(true);
    const patch: Partial<DealFields> = {};
    for (const [key, field] of DEAL_TEXT) { const v = qs.get(key); if (v !== null) patch[field] = v; }
    const prog = qs.get("prog"); if (prog === "fha" || prog === "va" || prog === "usda") patch.program = prog;
    if (qs.get("vafirst") === "0") patch.vaFirst = false;
    if (qs.get("vaex") === "1") patch.vaExempt = true;
    if (qs.get("finfee") === "0") patch.financeFee = false;
    if (Object.keys(patch).length) setDeal((d) => ({ ...d, ...patch }));
  // Hydration runs once, on arrival.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── QS SYNC ──
  useEffect(() => {
    if (!hasMounted.current) { hasMounted.current = true; return; }
    const qs = new URLSearchParams();
    qs.set("role", role);
    if (place) qs.set("place", place);
    qs.set("sf", singleFamily ? "1" : "0");
    if (!homeowner) qs.set("home", "0");
    if (propertyType !== "house") qs.set("type", propertyType);
    if (newBuild) qs.set("new", "1");
    if (shiftTaxes) qs.set("shift", "1");
    for (const [key, field] of DEAL_TEXT) if (deal[field] !== "") qs.set(key, deal[field]);
    if (deal.program !== "conventional") qs.set("prog", deal.program);
    if (!deal.vaFirst) qs.set("vafirst", "0");
    if (deal.vaExempt) qs.set("vaex", "1");
    if (!deal.financeFee) qs.set("finfee", "0");
    for (const [key, val] of FIELDS) setShared(qs, key, val, key === "year" ? val : STARTING[key]);
    setQS(qs);
  // FIELDS is rebuilt each render; fieldKey changes exactly when one of its values does.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, place, singleFamily, homeowner, propertyType, newBuild, shiftTaxes, deal, fieldKey]);

  const buying = role === "buyer";
  const isNy = place === "ny" || place === "nyc";
  const coop = propertyType === "coop";
  const shifted = buying && newBuild && shiftTaxes;
  const titleQuoted = buying && (titleLender !== "" || titleOwner !== "");
  // A co-op sale transfers shares rather than the building, so no title insurance is assumed for one.
  const titleDefault = coop ? 0 : buying ? F.titleBuyerPct : F.titleSellerPct;
  const attorneyDefault = isNy ? F.attorneyNy : F.attorney;
  // Where the law names no single payer, each place has a starting split that the visitor can change.
  const defaultShare = (side: Role) => (side === "buyer" ? startingBuyerShare(place) : 100 - startingBuyerShare(place));
  const localRate = LOCAL_RATES[place];
  const localPct = local === "" ? undefined : num(local);

  // The visitor's own side uses what they typed; the other side of the deal uses the starting estimates.
  const build = (side: Role): ClosingInputs => {
    const mine = side === role;
    const myShare = share === "" ? defaultShare(role) : num(share);
    return {
      role: side, place, price: num(price),
      loan: !mine && side === "buyer" ? num(price) * 0.8 : side === "buyer" ? num(loan) : num(payoff),
      closingYear: num(year), singleFamily, localPct, homeowner, propertyType, sellerTaxesToBuyer: shifted,
      insuranceMonths: num(insuranceMonths),
      ...(mine && side === "buyer" ? { builderFees: newBuild ? num(builderFees) : 0, titleLender: titleLender === "" ? undefined : num(titleLender), titleOwner: titleOwner === "" ? undefined : num(titleOwner) } : {}),
      customTransferPct: mine ? num(custom) : 0,
      negotiableSharePct: mine ? myShare : 100 - myShare,
      originationPct: num(origination), lenderFees: num(lenderFees),
      titlePct: mine && title !== "" ? num(title) : coop ? 0 : side === "buyer" ? F.titleBuyerPct : F.titleSellerPct,
      recording: num(recording), attorney: mine && attorney !== "" ? num(attorney) : attorneyDefault,
      inspection: num(inspection), taxMonths: num(taxMonths), insuranceYear: num(insurance), commissionPct: num(commission),
      otherFees: mine ? num(otherFees) : 0,
      // The loan, timing and credit details belong to the visitor's own side.
      ...(mine
        ? {
            loanProgram: deal.program, vaFirstUse: deal.vaFirst, vaExempt: deal.vaExempt, financeUpfrontFee: deal.financeFee, pointsPct: num(deal.points),
            ratePct: num(deal.rate), closingDate: deal.date, hoaFees: num(deal.hoa), proration: num(deal.proration), earnestMoney: num(deal.earnest),
            paidBeforeClosing: num(deal.paid), sellerCredit: num(deal.sellerCredit), lenderCredit: num(deal.lenderCredit),
          }
        : {}),
    };
  };
  const input = build(role);
  const inputKey = JSON.stringify([input, build(buying ? "seller" : "buyer")]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const result = useMemo(() => closingCosts(input), [inputKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const otherSide = useMemo(() => closingCosts(build(buying ? "seller" : "buyer")), [inputKey]);

  const ready = input.price > 0 && place !== "";
  const name = placeName(place) ?? "your state";
  const filled = FILLED_PLACES.includes(place);
  const taxStatus = taxStatusFor(place, custom);
  const missingTax = taxStatus === "unknown";
  const placeTaxes = transferTaxes({ place, price: input.price, loan: input.loan, closingYear: input.closingYear, singleFamily, localPct, homeowner });
  const negotiable = !shifted && placeTaxes.some((t) => t.negotiable);
  const sellerSideTax = placeTaxes.some((t) => t.payer === "seller" || t.negotiable);
  const left = buying ? readinessOf(result.cashToClose, cushion) : null;
  const feesChanged = titleQuoted || title !== "" || attorney !== "" || otherFees !== "0" || origination !== String(F.originationPct) || lenderFees !== String(F.lenderFees)
    || recording !== String(F.recording) || inspection !== String(F.inspection) || taxMonths !== String(F.taxMonths) || insurance !== String(F.insuranceYear)
    || insuranceMonths !== String(F.insuranceMonths) || commission !== String(F.commissionPct);
  const costShare = `${money(result.total)} in closing costs (${(result.pctOfPrice * 100).toFixed(1)}% of the price)${missingTax ? ", not counting transfer taxes," : ""}`;
  const answer = buying
    ? `Buying a ${money(input.price)} home in ${name}, you would bring about ${money(result.cashToClose)} to closing: ${money(result.downPayment)} down, ${costShare} and ${money(result.prepaids)} paid in advance${result.sellerCredit + result.lenderCredit + result.earnestMoney + result.paidEarly > 0 ? ", less credits and money already paid" : ""}.`
    : result.cash >= 0
      ? `Selling a ${money(input.price)} home in ${name}, you keep about ${money(result.cash)} after ${costShare} and paying off ${money(num(payoff))}.`
      : `Selling a ${money(input.price)} home in ${name} would not cover everything: with ${costShare} and a ${money(num(payoff))} payoff, you would bring about ${money(-result.cash)} to closing.`;

  const { note: changeNote, dismiss: dismissChangeNote } = useChangeNote(
    {
      role: { label: "side", value: role }, place: { label: "location", value: place }, price: { label: "price", value: price }, loan: { label: "loan", value: loan }, payoff: { label: "payoff", value: payoff },
      custom: { label: "transfer tax rate", value: custom }, share: { label: "your tax share", value: share || "default" }, comm: { label: "commission", value: commission },
      title: { label: "title insurance", value: title || "default" }, attorney: { label: "attorney", value: attorney || "default" },
      type: { label: "type of home", value: propertyType }, shift: { label: "who pays the seller's taxes", value: shifted ? "you" : "as usual" },
      paid: { label: "fees already paid", value: deal.paid }, quotes: { label: "title quotes", value: `${titleLender}/${titleOwner}` }, builder: { label: "builder fees", value: newBuild ? builderFees : "" },
    },
    [{ label: "closing costs", value: ready ? result.total : null, format: (n) => money(n) }],
  );

  const exportRows: CsvRow[] = [
    { Metric: "Side", Value: buying ? "Buyer" : "Seller" }, { Metric: "Location", Value: name }, { Metric: "Price", Value: money(input.price) }, { Metric: "Type of home", Value: TYPE_LABELS[propertyType] },
    { Metric: "Transfer taxes", Value: TAX_STATUS[taxStatus].label },
    ...result.lines.map((l) => ({ Metric: l.label, Value: money(l.amount) })),
    { Metric: "Closing costs", Value: money(result.total) }, { Metric: "Share of price", Value: `${(result.pctOfPrice * 100).toFixed(2)}%` },
    ...(buying ? [{ Metric: "Seller credit", Value: money(result.sellerCredit) }, { Metric: "Lender credit", Value: money(result.lenderCredit) }, { Metric: "Earnest money already paid", Value: money(result.earnestMoney) }, { Metric: "Fees already paid before closing", Value: money(result.paidEarly) }, { Metric: "Still to bring to closing", Value: money(result.cashToClose) }] : []),
    { Metric: buying ? "All cash the purchase takes" : "Cash you keep", Value: money(result.cash) },
    ...(left ? [
      { Metric: "Savings you can use", Value: money(num(cushion.savings)) },
      { Metric: "Moving costs", Value: cushion.moving === "" ? "not entered" : money(num(cushion.moving)) },
      { Metric: "Repairs and furnishing", Value: cushion.setup === "" ? "not entered" : money(num(cushion.setup)) },
      { Metric: "Left after closing and moving in", Value: money(left.remaining) },
      { Metric: "Months of essential expenses left", Value: left.months === null ? "not entered" : monthsText(left.months) },
    ] : []),
  ];
  const handleExportCsv = () => downloadCsv("closing-costs", exportRows);
  const handleExportPdf = () => downloadPdfReport({ filename: "closing-costs", title: "Closing Costs Estimate", subtitle: answer, rows: exportRows as PdfRow[], footerNote: "Planning estimate, not a closing disclosure. relocationbynumbers.com" });
  const getCurrentScenario = () => ({
    label: `Closing costs: ${buying ? "buy" : "sell"} ${money(input.price)} in ${name}`,
    url: typeof window !== "undefined" ? window.location.pathname + window.location.search : "/closing-costs-calculator",
    subtitle: `${money(result.total)} closing costs`,
    source: "Closing Costs",
  });

  const field = (label: string, value: string, setter: (v: string) => void, opts?: { tip?: string; placeholder?: string }) => (
    <label className="flex flex-col justify-end text-sm">
      <div className={labelHeadCls}>{label}{opts?.tip ? <InfoTip text={opts.tip} /> : null}</div>
      <input className={inputCls} aria-label={label} type="number" inputMode="decimal" min="0" step="any" value={value} onChange={(e) => setter(e.target.value)} placeholder={opts?.placeholder ?? " "} />
    </label>
  );

  const group = (kind: CostLine["kind"], heading: string) => {
    const lines = result.lines.filter((l) => l.kind === kind);
    if (lines.length === 0) return null;
    return (
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{heading}</div>
        <div className="space-y-1.5">
          {lines.map((l) => <div key={l.label} className="flex justify-between gap-3"><span>{l.label}</span><span className="font-semibold text-slate-900 dark:text-slate-100">{money(l.amount)}</span></div>)}
        </div>
      </div>
    );
  };

  const mortgageHref = buildMortgageLink({ state: stateOf(place) ?? undefined, homePrice: input.price, downPct: input.price > 0 ? (result.downPayment / input.price) * 100 : undefined, propertyTaxPct: propertyTaxPct(place) ?? undefined, place: placeName(place) ?? undefined, from: "closing" });
  const fixerHref = `/fixer-upper-calculator?price=${Math.round(input.price)}&cm=usd&closing=${Math.round(result.total)}&loc=${place === "nyc" ? "nyc" : stateOf(place) ?? ""}`;

  return (
    <div className="text-slate-900 dark:text-slate-100">
      <MobileResultBar targetId="closing-results" summary={ready ? buying ? `Cash to close ${money(result.cashToClose)}${missingTax ? " + taxes" : ""}` : `Closing costs ${money(result.total)}${missingTax ? " + taxes" : ""}` : null} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* INPUTS */}
        <div className="space-y-3">
          <div className={cardCls}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Your deal</div>
              <div role="group" aria-label="Buyer or seller" className="inline-flex shrink-0 gap-1 whitespace-nowrap rounded-xl bg-slate-100 p-1 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
                {(["buyer", "seller"] as const).map((r) => (
                  <button key={r} type="button" aria-pressed={role === r} onClick={() => { if (r === role) return; setRole(r); setShare(""); setTitle(""); setCustom(""); }} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${role === r ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white" : "text-slate-600 dark:text-slate-300"}`}>{r === "buyer" ? "I'm buying" : "I'm selling"}</button>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm sm:col-span-2">
                <div className={labelHeadCls}>Where is the home?<InfoTip text="Works for any state. Transfer taxes are filled in where they have been checked against an official source; elsewhere you enter your rate. Some counties and cities have their own entry." /></div>
                <select className={inputCls} aria-label="Where is the home?" value={place} onChange={(e) => { setPlace(e.target.value); setShare(""); setAttorney(""); setCustom(""); setLocal(""); setHomeowner(true); setPropertyType("house"); }}>
                  <option value="">Choose a state or city</option>
                  {PLACE_OPTIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </label>
              <label className="text-sm sm:col-span-2">
                <div className={labelHeadCls}>Type of home<InfoTip text="A co-op is a purchase of shares, so no title insurance or tax escrow is assumed. In New York the type also changes the mortgage recording tax." /></div>
                <select className={inputCls} aria-label="Type of home" value={propertyType} onChange={(e) => { setPropertyType(e.target.value as PropertyType); setTitle(""); }}>
                  {(Object.keys(TYPE_LABELS) as PropertyType[]).map((t) => <option key={t} value={t}>{isNy && t === "house" ? "One- or two-family house" : TYPE_LABELS[t]}</option>)}
                </select>
              </label>
              {TYPE_PROMPTS[propertyType] && <p className="text-xs leading-5 text-slate-500 sm:col-span-2 dark:text-slate-400">{TYPE_PROMPTS[propertyType]} Enter charges to you under &quot;HOA, condo or co-op fees&quot;.</p>}
              {buying && isNy && propertyType === "condo" && num(loan) > 0 && <p className="text-xs leading-5 text-slate-500 sm:col-span-2 dark:text-slate-400">On houses of up to six homes, New York makes the lender pay 0.25% of the loan in mortgage recording tax. We could not confirm that for a condo from an official source, so the full rate is counted. Ask your closing attorney.</p>}
              {coop && place !== "" && !isNy && <p className="text-xs leading-5 text-amber-700 sm:col-span-2 dark:text-amber-300">Transfer and recording taxes here follow the rules for real estate. A co-op share sale can be taxed differently; confirm with the closing attorney.</p>}
              {field(buying ? "Purchase price ($)" : "Sale price ($)", price, setPrice)}
              {buying ? field("Loan amount ($)", loan, setLoan, { tip: "Enter 0 if you are paying cash. Mortgage taxes in some places are charged on this." }) : field("Mortgage to pay off ($)", payoff, setPayoff)}
              {buying && num(loan) > num(price) && <p className="text-xs text-amber-700 sm:col-span-2 dark:text-amber-300">The loan is larger than the price. Check both figures.</p>}
              {place === "wa" && (
                <>
                  <label className="text-sm">
                    <div className={labelHeadCls}>Year of closing<InfoTip text="Washington raises its excise tax price thresholds for sales from January 1, 2027." /></div>
                    <select className={inputCls} aria-label="Year of closing" value={year} onChange={(e) => setYear(e.target.value)}><option value="2026">2026</option><option value="2027">2027 or later</option></select>
                  </label>
                </>
              )}
              {localRate && field(localRate.label, local, setLocal, { placeholder: `${localRate.defaultPct}`, tip: localRate.tip })}
              {HOMEOWNER_QUESTIONS[place] && (
                <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2 dark:text-slate-300">
                  <input type="checkbox" className="mt-1" checked={homeowner} onChange={(e) => setHomeowner(e.target.checked)} />
                  <span>{HOMEOWNER_QUESTIONS[place]}</span>
                </label>
              )}
              {place === "fl-md" && (
                <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2 dark:text-slate-300">
                  <input type="checkbox" className="mt-1" checked={singleFamily} onChange={(e) => setSingleFamily(e.target.checked)} />
                  <span>It is a single-family home (other property pays the county surtax)</span>
                </label>
              )}
              {buying && (
                <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2 dark:text-slate-300">
                  <input type="checkbox" className="mt-1" checked={newBuild} onChange={(e) => setNewBuild(e.target.checked)} />
                  <span>It is newly built, bought from the builder or developer</span>
                </label>
              )}
              {buying && newBuild && (
                <>
                  <div className="sm:col-span-2">{field("Builder or developer fees you pay ($)", builderFees, setBuilderFees, { placeholder: "0", tip: "From your contract: for example the builder's legal fee, utility connection or impact fees, and a warranty fee." })}</div>
                  {sellerSideTax && (
                    <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2 dark:text-slate-300">
                      <input type="checkbox" className="mt-1" checked={shiftTaxes} onChange={(e) => setShiftTaxes(e.target.checked)} />
                      <span>My contract has me pay the seller&apos;s transfer taxes</span>
                    </label>
                  )}
                  <p className="text-xs leading-5 text-slate-500 sm:col-span-2 dark:text-slate-400">Check the contract: a builder can pass on costs a seller would usually pay. The property tax rate is a median for existing homes, and the bill can rise once the finished home is assessed.{isNy && shiftTaxes ? " When a New York buyer pays the seller's transfer tax, the taxable price can rise slightly; that is not included." : ""}</p>
                </>
              )}
              {place !== "" && !filled && field(`Transfer tax you pay in ${name} (%)`, custom, setCustom, { placeholder: "Not entered yet", tip: "State, county and city transfer taxes you pay, as a percent of the price. Ask your title company. Type 0 only if you know there is none." })}
              {negotiable && field("Your share of the negotiable transfer tax (%)", share, setShare, { placeholder: `${defaultShare(role)}`, tip: "Who pays this tax is often set by local custom or the contract. Change this to match yours." })}
            </div>
            {place !== "" && (
              <p className={`mt-3 text-xs leading-5 ${filled ? "text-slate-500 dark:text-slate-400" : "text-amber-700 dark:text-amber-300"}`}>
                {NO_TAX_NOTES[place] ?? (filled ? `Transfer taxes for ${name} are filled in from official sources.${localRate ? " Check the local rate above." : ""}` : `Transfer taxes for ${name} are not filled in yet; enter your rate above.`)}
              </p>
            )}
          </div>

          <Disclosure className={cardCls} startOpen={feesChanged} summaryClassName="cursor-pointer py-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100" summary="Fees (planning estimates, replace with your quotes)">
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {buying ? (
                <>
                  {field("Loan origination (% of loan)", origination, setOrigination)}
                  {field("Underwriting, appraisal and credit ($)", lenderFees, setLenderFees)}
                </>
              ) : field("Real estate commission (%)", commission, setCommission, { tip: "Commissions are negotiable. Enter 0 if you are not using an agent." })}
              {(!buying || titleLender === "") && field(!buying ? "Title and settlement (% of price)" : titleQuoted ? "Title search, settlement and lender's policy (% of price)" : "Title insurance and settlement (% of price)", title, setTitle, { placeholder: `${titleDefault}` })}
              {field("Recording fees ($)", recording, setRecording)}
              {field("Attorney ($)", attorney, setAttorney, { placeholder: `${attorneyDefault}`, tip: "In some places an attorney commonly handles closings. Enter 0 if you will not use one." })}
              {buying && field("Inspection ($)", inspection, setInspection)}
              {buying && field("Property tax collected up front (months)", taxMonths, setTaxMonths, { tip: "Lenders often collect a few months into escrow. Uses the Census median tax rate for the place." })}
              {buying && field("First year of homeowners insurance ($)", insurance, setInsurance)}
              {buying && !coop && field("Insurance held in escrow (months)", insuranceMonths, setInsuranceMonths, { tip: "Lenders that run an escrow account usually collect a few months on top of the first year. Section G of your Loan Estimate shows yours." })}
              {field("Other fees ($)", otherFees, setOtherFees)}
            </div>
            {buying && (
              <Disclosure className="mt-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800" startOpen={titleQuoted} summary="Have a title quote?">
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {field("Title search, settlement and lender's policy ($)", titleLender, setTitleLender, { placeholder: "From your quote" })}
                  {field("Owner's title policy, optional ($)", titleOwner, setTitleOwner, { placeholder: "From your quote", tip: "Protects you, not the lender. A Loan Estimate marks it optional." })}
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">A quote for the search, settlement and lender&apos;s policy replaces the percentage estimate.</p>
                {titleQuoted && titleLender === "" && <p className="mt-1 text-xs font-medium leading-5 text-amber-700 dark:text-amber-300">With only the owner&apos;s policy quoted, the search, settlement and lender&apos;s policy are still estimated at {input.titlePct}% of the price. That rate was meant to cover all title work, so the total may run high until you add their quote.</p>}
                {titleQuoted && titleOwner === "" && <p className="mt-1 text-xs font-medium leading-5 text-amber-700 dark:text-amber-300">The owner&apos;s policy is not counted. Enter its price, or 0 if you are not buying one.</p>}
              </Disclosure>
            )}
          </Disclosure>

          <DealCard buying={buying} deal={deal} set={setDealField} field={field} labelCls={labelHeadCls} inputCls={inputCls} price={num(price)} loan={num(loan)} />
        </div>

        {/* RESULTS */}
        <div id="closing-results" className="scroll-mt-4 space-y-3">
          <ChangeNote note={changeNote} onDismiss={dismissChangeNote} />
          {!ready ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">Choose where the home is and enter a price to see the closing costs.</div>
          ) : (
            <>
              <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100" aria-live="polite">
                <p className="text-base font-bold leading-snug">{answer}</p>
                {missingTax && <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">Incomplete: transfer taxes for {name} are not included. Enter your rate, or type 0 if you know there is none.</p>}
              </div>

              {buying && <CashToClose result={result} hasLoan={num(loan) > 0} />}

              {buying && <ReadinessCard cashToClose={result.cashToClose} fields={cushion} set={(k, v) => setCushion((m) => ({ ...m, [k]: v }))} missingTax={missingTax} />}

              <div className={cardCls}>
                <div className={cardHead}>Itemized {buying ? "buyer" : "seller"} costs</div>
                <p className={`mb-3 inline-block rounded-full px-3 py-1 text-xs font-semibold ${TAX_STATUS[taxStatus].cls}`}>Transfer taxes: {TAX_STATUS[taxStatus].label}</p>
                <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300">
                  {group("tax", "Transfer and recording taxes")}
                  {group("fee", "Fees")}
                  <div className="flex justify-between gap-3 border-t border-slate-200 pt-2 dark:border-slate-800"><span className="font-semibold text-slate-900 dark:text-slate-100">Closing costs ({(result.pctOfPrice * 100).toFixed(2)}% of price){missingTax ? ", without transfer taxes" : ""}</span><span className="font-bold text-slate-900 dark:text-slate-100">{money(result.total)}</span></div>
                  {group("prepaid", "Paid in advance")}
                  {!buying && <div className="flex justify-between gap-3"><span>Mortgage payoff</span><span className="font-semibold text-slate-900 dark:text-slate-100">{money(num(payoff))}</span></div>}
                  {!buying && result.sellerCredit > 0 && <div className="flex justify-between gap-3"><span>Credit to the buyer</span><span className="font-semibold text-slate-900 dark:text-slate-100">{money(result.sellerCredit)}</span></div>}
                  {!buying && result.proration !== 0 && <div className="flex justify-between gap-3"><span>Tax and fee adjustment</span><span className="font-semibold text-slate-900 dark:text-slate-100">{money(result.proration)}</span></div>}
                  {!buying && <div className="flex justify-between gap-3 border-t border-slate-200 pt-2 dark:border-slate-800"><span className="font-semibold text-slate-900 dark:text-slate-100">Cash you keep</span><span className="font-bold text-slate-900 dark:text-slate-100">{money(result.cash)}</span></div>}
                </div>
                {filled && <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">The {buying ? "seller" : "buyer"} on this deal would pay roughly {money(otherSide.total)} in closing costs, using the starting estimates{buying ? "" : " and a 20% down payment"}.</p>}
              </div>

              {buying && <DownPaymentTable input={input} savings={cushion.savings} />}
              {buying && <LoanEstimateCheck result={result} />}

              <div data-next-step className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4 text-sm text-slate-700 dark:border-violet-900/60 dark:bg-violet-950/20 dark:text-slate-300">
                <p className="font-semibold text-slate-900 dark:text-white">Next</p>
                <div className="mt-2 flex flex-wrap gap-3">
                  <Link href={buying ? mortgageHref : "/moving-cost-calculator"} className="inline-flex items-center rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-700">{buying ? "Check the monthly payment" : "Price your move"} →</Link>
                  <Link href={buying ? fixerHref : "/rent-vs-buy-calculator"} className="inline-flex items-center rounded-xl border border-violet-300 px-4 py-2.5 text-sm font-semibold text-violet-800 transition hover:bg-violet-100 dark:border-violet-800 dark:text-violet-200 dark:hover:bg-violet-950">{buying ? "Buying a fixer-upper?" : "Rent or buy next?"} →</Link>
                </div>
              </div>

              {buying && (
                <AddToPlan entry={() => ({
                  // Money already paid has left your savings, so the plan counts only what is still to be brought.
                  key: "closing", headline: answer, cashNeeded: Math.max(0, result.cashToClose),
                  figures: [
                    { label: "Location", value: name },
                    { label: "Price", value: money(input.price) },
                    { label: "Closing costs", value: `${money(result.total)}${missingTax ? ", without transfer taxes" : ""}` },
                    { label: "All cash the purchase takes", value: money(result.cash) },
                    ...(result.earnestMoney + result.paidEarly > 0 ? [{ label: "Still to bring to closing", value: money(result.cashToClose) }] : []),
                    ...(left ? [{ label: "Savings left after closing and moving in", value: money(left.remaining) }] : []),
                  ],
                })} />
              )}

              <AssumptionsCard
                replaceHint="Your lender's Loan Estimate and your title company's quote will firm these up."
                items={[
                  { label: "Price", value: money(input.price), source: sourceFor(price, DEFAULTS.price, "sample") },
                  { label: buying ? "Loan" : "Payoff", value: money(buying ? num(loan) : num(payoff)), source: sourceFor(buying ? loan : payoff, buying ? DEFAULTS.loanBuyer : DEFAULTS.loanSeller, "sample") },
                  titleQuoted ? { label: "Title insurance and settlement", value: titleLender === "" ? `${money(num(titleOwner))} owner's quote, plus ${input.titlePct}% of price for the rest` : money(num(titleLender) + num(titleOwner)), source: titleLender === "" && title === "" ? "planning" as const : "yours" as const } : { label: "Title insurance and settlement", value: `${input.titlePct}% of price`, source: title === "" ? "planning" as const : "yours" as const },
                  ...(buying && !coop && num(loan) > 0 ? [{ label: "Escrow collected at closing", value: `${taxMonths || 0} months of tax, ${insuranceMonths || 0} of insurance`, source: sourceFor(insuranceMonths, String(F.insuranceMonths), "planning") }] : []),
                  { label: "Attorney", value: money(input.attorney), source: attorney === "" ? "planning" : "yours" },
                  ...(buying ? [{ label: "Property tax rate", value: `${propertyTaxPct(place)?.toFixed(2) ?? "n/a"}% a year`, source: "city" as const, note: "Census median." }] : [{ label: "Commission", value: `${commission}%`, source: sourceFor(commission, String(F.commissionPct), "planning") }]),
                ]}
              />
            </>
          )}
        </div>
      </div>

      {ready && (
        <div className="mt-4 space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Share this scenario</div>
                <div className="mt-1 text-sm text-slate-700 dark:text-slate-300">Send your estimate to a partner or your agent.</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const nav = window.navigator as unknown as { share?: (d: { title?: string; text?: string; url?: string }) => Promise<void>; clipboard: { writeText: (t: string) => Promise<void> } };
                      if (typeof nav.share === "function") { await nav.share({ title: "Closing costs", text: answer, url: window.location.href }); setShareStatus("shared"); }
                      else { await nav.clipboard.writeText(window.location.href); setShareStatus("copied"); }
                    } catch {
                      try { await window.navigator.clipboard.writeText(window.location.href); setShareStatus("copied"); } catch { setShareStatus("error"); }
                    }
                    window.setTimeout(() => setShareStatus("idle"), 2500);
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
