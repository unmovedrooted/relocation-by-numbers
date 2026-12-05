"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import AssumptionsCard, { sourceFor } from "./AssumptionsCard";
import ChangeNote from "./ChangeNote";
import { useChangeNote } from "@/lib/useChangeNote";
import MobileResultBar from "./MobileResultBar";
import SavedScenariosPanel from "./SavedScenariosPanel";
import AddToPlan from "./AddToPlan";
import ResetButton from "./ResetButton";
import { downloadCsv, type CsvRow } from "../lib/csvExport";
import { setShared } from "../lib/shareParams";
import { downloadPdfReport, type PdfRow } from "../lib/pdfExport";
import { findCity } from "../lib/cities";
import StateCityFields, { placeLabel } from "./StateCityFields";
import { ADVANCED_KEYS, AdvancedSection, BLANK_ADVANCED, Headline, NotInTotals, YearsAhead, advancedJob, paybackText, type AdvancedFields } from "./JobOfferExtras";
import { DEFAULT_STRESS_FIELDS, OfferShortlist, StressTest, signedMoney, stressSettings, type StressFields } from "./JobStress";
import { stressTest } from "../lib/jobStress";
import { SHORTLIST_LIMIT, SHORTLIST_STORAGE_KEY, parseShortlist, sameOffer, type KeptOffer } from "../lib/jobShortlist";
import type { FilingStatus } from "../lib/tax";
import { TAX_YEAR } from "../lib/taxYear2026";
import { DEFAULT_OFFER as D, evaluateOffer, scaledOtherSpending, typicalRent, type Job, type OfferInputs } from "../lib/jobOffer";

function money(n: number | null) {
  if (n === null || !Number.isFinite(n)) return "n/a";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, minimumFractionDigits: 0 });
}
const signed = (n: number) => `${n >= 0 ? "+" : "-"}${money(Math.abs(n))}`;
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

function InfoTip({ text }: { text: string }) {
  return (
    <span className="group relative ml-1 inline-flex align-middle">
      <span role="button" tabIndex={0} onClick={(e) => e.preventDefault()} aria-label="More info" className="relative cursor-help before:absolute before:-inset-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 bg-white text-[10px] font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700">i</span>
      <span className="pointer-events-none absolute top-full left-0 z-50 mt-2 hidden max-w-[calc(100vw-2rem)] w-64 rounded-xl bg-slate-900 px-3 py-2 text-xs leading-5 text-white shadow-xl group-hover:block group-focus-within:block">{text}</span>
    </span>
  );
}

type JobFields = { city: string; salary: string; bonus: string; contrib: string; rate: string; cap: string; premium: string; housing: string } & AdvancedFields;
const fieldsFor = (j: Job): JobFields => ({ city: j.cityId, salary: String(j.salary), bonus: String(j.bonus), contrib: String(j.contribPct), rate: String(j.matchRatePct), cap: String(j.matchCapPct), premium: String(j.premiumMonthly), housing: "", ...BLANK_ADVANCED });
const toJob = (f: JobFields, fallback: Job): Job => {
  const city = findCity(f.city);
  return {
    state: city?.state ?? fallback.state, cityId: city?.id ?? fallback.cityId, salary: num(f.salary), bonus: num(f.bonus), contribPct: num(f.contrib),
    matchRatePct: num(f.rate), matchCapPct: num(f.cap), premiumMonthly: num(f.premium), housingMonthly: f.housing.trim() === "" ? null : num(f.housing),
    ...advancedJob(f),
  };
};
const JOB_KEYS: (keyof JobFields)[] = ["city", "salary", "bonus", "contrib", "rate", "cap", "premium", "housing", ...ADVANCED_KEYS];
const STRESS_QS: [string, keyof StressFields][] = [["sb", "bonus"], ["sh", "housing"], ["ss", "stock"], ["sm", "gap"]];
/** The fields that start out filled in, so that clearing one survives a reload or a shared link. */
const STARTING: Record<string, string> = {
  other: String(D.otherMonthly), signing: String(D.signingBonus), reloc: String(D.relocationPackage), moving: String(D.movingCost), claw: String(D.clawbackMonths), leave: String(D.leaveAfterMonths),
};

export default function JobOfferCalculator() {
  const hasMounted = useRef(false);
  const [current, setCurrent] = useState<JobFields>(() => fieldsFor(D.current));
  const [offer, setOffer] = useState<JobFields>(() => fieldsFor(D.offer));
  const [filing, setFiling] = useState<FilingStatus>(D.filing);
  const [other, setOther] = useState(String(D.otherMonthly));
  const [otherNew, setOtherNew] = useState("");
  const [signing, setSigning] = useState(String(D.signingBonus));
  const [reloc, setReloc] = useState(String(D.relocationPackage));
  const [relocTax, setRelocTax] = useState<OfferInputs["relocationTax"]>(D.relocationTax);
  const [moving, setMoving] = useState(String(D.movingCost));
  const [clawMonths, setClawMonths] = useState(String(D.clawbackMonths));
  const [clawType, setClawType] = useState<OfferInputs["clawbackType"]>(D.clawbackType);
  const [clawReloc, setClawReloc] = useState(D.clawbackIncludesRelocation);
  const [leave, setLeave] = useState(String(D.leaveAfterMonths));
  const [partner, setPartner] = useState("");
  const [forfeit, setForfeit] = useState("");
  const [housingRise, setHousingRise] = useState("");
  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "shared" | "error">("idle");
  const [stress, setStress] = useState<StressFields>(DEFAULT_STRESS_FIELDS);
  const [kept, setKept] = useState<KeptOffer[]>([]);

  // ── QS HYDRATION ──
  useEffect(() => {
    const qs = getQS();
    const readJob = (prefix: string, setter: (fn: (f: JobFields) => JobFields) => void) => {
      const patch: Partial<JobFields> = {};
      for (const k of JOB_KEYS) {
        const v = qs.get(`${prefix}${k}`);
        if (v !== null && (k !== "city" || findCity(v))) patch[k] = v;
      }
      if (Object.keys(patch).length) setter((f) => ({ ...f, ...patch }));
    };
    readJob("c_", setCurrent);
    readJob("o_", setOffer);
    const set = (k: string, fn: (v: string) => void) => { const v = qs.get(k); if (v !== null) fn(v); };
    set("other", setOther); set("othernew", setOtherNew); set("signing", setSigning); set("reloc", setReloc); set("moving", setMoving);
    set("claw", setClawMonths); set("leave", setLeave);
    set("partner", setPartner); set("forfeit", setForfeit); set("hrise", setHousingRise);
    const f = qs.get("filing"); if (f === "single" || f === "married") setFiling(f);
    const t = qs.get("reloctax"); if (t === "taxable" || t === "taxFree" || t === "grossedUp") setRelocTax(t);
    const ct = qs.get("clawtype"); if (ct === "prorated" || ct === "full") setClawType(ct);
    const cr = qs.get("clawreloc"); if (cr === "0" || cr === "1") setClawReloc(cr === "1");
    for (const [k, key] of STRESS_QS) set(k, (v) => setStress((s) => ({ ...s, [key]: v })));
    try {
      // Storage exists only in the browser, so it is read after the page is on screen.
      setKept(parseShortlist(window.localStorage.getItem(SHORTLIST_STORAGE_KEY)));
    } catch {
      // Storage can be blocked; offers can still be compared until the page is closed.
    }
  }, []);

  // ── QS SYNC ──
  useEffect(() => {
    if (!hasMounted.current) { hasMounted.current = true; return; }
    const qs = new URLSearchParams();
    for (const [prefix, job, start] of [["c_", current, fieldsFor(D.current)], ["o_", offer, fieldsFor(D.offer)]] as const) for (const k of JOB_KEYS) setShared(qs, `${prefix}${k}`, job[k], start[k]);
    const entries: [string, string][] = [["filing", filing], ["other", other], ["othernew", otherNew], ["signing", signing], ["reloc", reloc], ["reloctax", relocTax], ["moving", moving], ["claw", clawMonths], ["clawtype", clawType], ["clawreloc", clawReloc ? "1" : "0"], ["leave", leave], ["partner", partner], ["forfeit", forfeit], ["hrise", housingRise]];
    for (const [k, v] of entries) setShared(qs, k, v, STARTING[k]);
    for (const [k, key] of STRESS_QS) if (stress[key] !== DEFAULT_STRESS_FIELDS[key]) qs.set(k, stress[key]);
    setQS(qs);
  }, [current, offer, filing, other, otherNew, signing, reloc, relocTax, moving, clawMonths, clawType, clawReloc, leave, partner, forfeit, housingRise, stress]);

  const input: OfferInputs = {
    filing, current: toJob(current, D.current), offer: toJob(offer, D.offer), otherMonthly: num(other),
    otherMonthlyOffer: otherNew.trim() === "" ? null : num(otherNew), signingBonus: num(signing), relocationPackage: num(reloc), relocationTax: relocTax,
    movingCost: num(moving), clawbackMonths: num(clawMonths), clawbackType: clawType, clawbackIncludesRelocation: clawReloc, leaveAfterMonths: num(leave),
    partnerChangeAnnual: num(partner), forfeitedOnLeaving: num(forfeit), housingRisePct: num(housingRise),
  };
  const inputKey = JSON.stringify(input);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const result = useMemo(() => evaluateOffer(input), [inputKey]);

  const ready = input.current.salary > 0 && input.offer.salary > 0;
  const name = (j: Job) => placeLabel(j.cityId) || j.state.toUpperCase();
  const answer = `Each year the offer is worth about ${money(Math.abs(result.yearlyDifference))} ${result.yearlyDifference >= 0 ? "more" : "less"} than your job now, after taxes, premiums and living costs. In the first year, with the one-time money and moving costs, it comes out ${money(Math.abs(result.firstYearDifference))} ${result.firstYearDifference >= 0 ? "ahead" : "behind"}.`;

  const { note: changeNote, dismiss: dismissChangeNote } = useChangeNote(
    {
      cs: { label: "current salary", value: current.salary }, os: { label: "offer salary", value: offer.salary }, cc: { label: "current city", value: current.city }, oc: { label: "offer city", value: offer.city },
      ch: { label: "current housing", value: current.housing || "typical" }, oh: { label: "new housing", value: offer.housing || "typical" }, other: { label: "other spending", value: other },
      signing: { label: "signing bonus", value: signing }, reloc: { label: "relocation package", value: reloc }, moving: { label: "moving cost", value: moving },
      leave: { label: "months before leaving", value: leave },
      partner: { label: "partner's pay change", value: partner },
      forfeit: { label: "money given up", value: forfeit },
      adv: { label: "pay and benefit details", value: ADVANCED_KEYS.map((k) => `${current[k]}|${offer[k]}`).join(",") },
    },
    [{ label: "the yearly difference", value: ready ? result.yearlyDifference : null, format: (n) => signed(n) }],
  );

  // What belongs to the offer on screen, as opposed to the visitor and the job they hold now.
  const onScreen = { job: offer as Record<string, string>, terms: { othernew: otherNew, signing, reloc, reloctax: relocTax, moving, claw: clawMonths, clawtype: clawType, clawreloc: clawReloc ? "1" : "0", partner } };
  const keptInputs = (k: KeptOffer): OfferInputs => {
    const t = k.terms;
    return {
      ...input, offer: toJob({ ...fieldsFor(D.offer), ...k.job } as JobFields, D.offer),
      otherMonthlyOffer: (t.othernew ?? "").trim() === "" ? null : num(t.othernew), signingBonus: num(t.signing ?? ""), relocationPackage: num(t.reloc ?? ""),
      relocationTax: t.reloctax === "taxFree" || t.reloctax === "grossedUp" ? t.reloctax : "taxable", movingCost: num(t.moving ?? ""),
      clawbackMonths: num(t.claw ?? ""), clawbackType: t.clawtype === "full" ? "full" : "prorated", clawbackIncludesRelocation: t.clawreloc !== "0", partnerChangeAnnual: num(t.partner ?? ""),
    };
  };
  const offerName = (j: Job) => `${name(j)}, ${money(j.salary)}`;
  const alreadyKept = kept.some((k) => sameOffer(k, onScreen));
  const shortlist = [
    ...(alreadyKept ? [] : [{ id: null, name: offerName(input.offer), result }]),
    ...kept.map((k) => { const i = keptInputs(k); const shown = sameOffer(k, onScreen); return { id: k.id, name: `${offerName(i.offer)}${shown ? " (on screen)" : ""}`, result: shown ? result : evaluateOffer(i) }; }),
  ];
  const saveKept = (next: KeptOffer[]) => {
    setKept(next);
    try { window.localStorage.setItem(SHORTLIST_STORAGE_KEY, JSON.stringify(next)); } catch { /* blocked storage: kept until the page is closed */ }
  };
  const newKept = (): KeptOffer => ({ id: `${Date.now().toString(36)}-${kept.length}`, ...onScreen });
  const openKept = (id: string) => {
    const k = kept.find((x) => x.id === id);
    if (!k) return;
    // The offer being replaced is kept first, so opening another never loses it.
    if (!alreadyKept && kept.length < SHORTLIST_LIMIT) saveKept([...kept, newKept()]);
    const t = k.terms;
    setOffer({ ...fieldsFor(D.offer), ...k.job } as JobFields);
    setOtherNew(t.othernew ?? ""); setSigning(t.signing ?? ""); setReloc(t.reloc ?? ""); setMoving(t.moving ?? ""); setClawMonths(t.claw ?? ""); setPartner(t.partner ?? "");
    setRelocTax(t.reloctax === "taxFree" || t.reloctax === "grossedUp" ? t.reloctax : "taxable"); setClawType(t.clawtype === "full" ? "full" : "prorated"); setClawReloc(t.clawreloc !== "0");
  };

  // A partner's lost or gained pay belongs to the move, so the table counts it on the offer side.
  const partnerChange = num(partner);
  const rows: [string, number, number][] = [
    ["Salary", result.current.salary, result.offer.salary],
    ["Expected bonus", result.current.bonus, result.offer.bonus],
    ["Health premiums", -result.current.premiums, -result.offer.premiums],
    ["Taxes (federal, payroll, state, local)", -result.current.taxes, -result.offer.taxes],
    ...(result.current.contribution || result.offer.contribution ? [["401(k) taken out of pay", -result.current.contribution, -result.offer.contribution] as [string, number, number]] : []),
    ["Take-home pay", result.current.takeHome, result.offer.takeHome],
    ["Housing", -result.current.housing, -result.offer.housing],
    ["Other spending", -result.current.other, -result.offer.other],
    ...(result.current.medical || result.offer.medical ? [["Out-of-pocket medical", -result.current.medical, -result.offer.medical] as [string, number, number]] : []),
    ...(result.current.commute || result.offer.commute ? [["Commuting", -result.current.commute, -result.offer.commute] as [string, number, number]] : []),
    ...(partnerChange ? [["Partner's pay change", 0, partnerChange] as [string, number, number]] : []),
    ["Money left to spend", result.current.leftOver, result.offer.leftOver + partnerChange],
    ["Your 401(k) contribution", result.current.contribution, result.offer.contribution],
    ["Employer 401(k) match", result.current.match, result.offer.match],
    ...(result.current.employerSavings || result.offer.employerSavings ? [["Other employer savings", result.current.employerSavings, result.offer.employerSavings] as [string, number, number]] : []),
    ...(result.current.stock || result.offer.stock ? [["Stock after tax", result.current.stock, result.offer.stock] as [string, number, number]] : []),
    ["Yearly value of the job", result.current.annualValue, result.offer.annualValue + partnerChange],
  ];

  const exportRows: CsvRow[] = [
    { Metric: "Current job", Value: name(input.current) }, { Metric: "Offer", Value: name(input.offer) },
    ...rows.map(([label, a, b]) => ({ Metric: label, Value: `${money(a)} now, ${money(b)} offer` })),
    { Metric: "Signing bonus after tax", Value: money(result.oneTimes.signing) },
    { Metric: "Relocation package after tax", Value: money(result.oneTimes.relocation) },
    { Metric: "Moving cost", Value: money(result.movingCost) },
    { Metric: "First-year difference", Value: signed(result.firstYearDifference) },
    { Metric: "Moving payback", Value: paybackText(result) },
    { Metric: "Break-even offer salary, same total", Value: money(result.breakEvenSalary) },
    { Metric: "Break-even offer salary, same spending money", Value: money(result.spendableBreakEven) },
    { Metric: "Difference in money to spend, a year", Value: signed(result.spendableDifference) },
    { Metric: "Difference in retirement and health savings, a year", Value: signed(result.savingsDifference) },
    ...result.horizons.map((h) => ({ Metric: `Ahead after ${h.years} years (total, to spend)`, Value: `${signed(h.total)}, ${signed(h.spendable)}` })),
    { Metric: `Repayment if you leave after ${input.leaveAfterMonths} months`, Value: money(result.clawback.repay) },
    ...(ready ? stressTest(input, stressSettings(stress)).slice(1).map((r) => ({ Metric: `Stress test: ${r.label} (total a year, first year)`, Value: `${signedMoney(r.yearly)}, ${signedMoney(r.firstYear)}` })) : []),
  ];
  const handleExportCsv = () => downloadCsv("job-offer", exportRows);
  const handleExportPdf = () => downloadPdfReport({ filename: "job-offer", title: "Job Offer Relocation Comparison", subtitle: answer, rows: exportRows as PdfRow[], footerNote: "Planning estimate, not tax or financial advice. relocationbynumbers.com" });
  const getCurrentScenario = () => ({
    label: `Job offer: ${name(input.current)} to ${name(input.offer)}`,
    url: typeof window !== "undefined" ? window.location.pathname + window.location.search : "/job-offer-calculator",
    subtitle: `${signed(result.yearlyDifference)} a year`,
    source: "Job Offer",
  });

  const field = (label: string, value: string, setter: (v: string) => void, opts?: { tip?: string; placeholder?: string }) => (
    <label className="flex flex-col justify-end text-sm">
      <div className={labelHeadCls}>{label}{opts?.tip ? <InfoTip text={opts.tip} /> : null}</div>
      <input className={inputCls} type="number" inputMode="decimal" min="0" step="any" value={value} onChange={(e) => setter(e.target.value)} placeholder={opts?.placeholder ?? " "} />
    </label>
  );

  const jobCard = (title: string, f: JobFields, setter: (fn: (p: JobFields) => JobFields) => void, job: Job) => {
    const set = (k: keyof JobFields) => (v: string) => setter((p) => ({ ...p, [k]: v }));
    return (
      <div className={cardCls}>
        <div className={cardHead}>{title}</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <StateCityFields cityId={job.cityId} onChange={set("city")} labelCls={labelHeadCls} selectCls={inputCls} />
          {field("Salary ($/year)", f.salary, set("salary"))}
          {field("Annual bonus ($)", f.bonus, set("bonus"), { tip: "The bonus you can realistically expect, not the maximum." })}
          {field("Your 401(k) contribution (%)", f.contrib, set("contrib"))}
          {field("Employer match (% of yours)", f.rate, set("rate"), { tip: "For '50% of the first 6%', enter 50 here and 6 in the next box. For 'dollar for dollar up to 4%', enter 100 and 4." })}
          {field("Match applies up to (% of salary)", f.cap, set("cap"))}
          {field("Your health premium ($/month)", f.premium, set("premium"), { tip: "Your share, assumed to come out of pay before tax." })}
          {field("Rent or mortgage ($/month)", f.housing, set("housing"), { placeholder: `${typicalRent(job.state, job.cityId)} (typical rent)`, tip: "Leave blank to use the Census median rent for the city, or for the state if you chose elsewhere." })}
        </div>
        <AdvancedSection fields={f} onChange={(key, value) => set(key)(value)} field={field} labelCls={labelHeadCls} inputCls={inputCls} isOffer={title === "The offer"} />
      </div>
    );
  };

  return (
    <div className="text-slate-900 dark:text-slate-100">
      <MobileResultBar targetId="offer-results" summary={ready ? `Spend ${signed(result.spendableDifference / 12)}/mo, total ${signed(result.yearlyDifference)}/yr` : null} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* INPUTS */}
        <div className="space-y-3">
          {jobCard("Your job now", current, setCurrent, input.current)}
          {jobCard("The offer", offer, setOffer, input.offer)}
          <div className={cardCls}>
            <div className={cardHead}>You and your spending</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">
                <div className={labelHeadCls}>Tax filing status</div>
                <select className={inputCls} value={filing} onChange={(e) => setFiling(e.target.value as FilingStatus)}>
                  <option value="single">Single</option>
                  <option value="married">Married filing jointly</option>
                </select>
              </label>
              {field("Other spending now ($/month)", other, setOther, { tip: "Everything except housing: food, transport, childcare and the rest. Leave out any commuting or medical cost you enter under Advanced for either job." })}
              {field("Other spending after the move ($/month)", otherNew, setOtherNew, { placeholder: `${Math.round(scaledOtherSpending(input))} (scaled by prices)`, tip: "Leave blank to scale your current figure by the two places' price levels." })}
              <label className="text-sm">
                <div className={labelHeadCls}>Change in partner&apos;s take-home pay ($/year)<InfoTip text="Negative if the move costs your partner income, positive if they gain. Enter the after-tax change." /></div>
                <input className={inputCls} type="number" inputMode="numeric" step="any" value={partner} onChange={(e) => setPartner(e.target.value)} placeholder="0" />
              </label>
              {field("Rent rising above inflation (%/year)", housingRise, setHousingRise, { placeholder: "0", tip: "Used for the years ahead." })}
            </div>
            {[current.commute, offer.commute, current.medical, offer.medical].some((v) => num(v) > 0) && <p className="mt-3 text-xs font-medium leading-5 text-amber-700 dark:text-amber-300">Commuting and medical costs entered under Advanced are counted on their own. Take them out of &quot;Other spending&quot; so they are not counted twice.</p>}
          </div>
          <div className={cardCls}>
            <div className={cardHead}>One-time money and the fine print</div>
            <div className="grid gap-3 sm:grid-cols-2">
              {field("Signing bonus ($)", signing, setSigning)}
              {field("Relocation package ($)", reloc, setReloc, { tip: "Cash or reimbursement the new employer pays toward the move." })}
              <label className="text-sm sm:col-span-2">
                <div className={labelHeadCls}>How is the relocation package taxed?</div>
                <select className={inputCls} value={relocTax} onChange={(e) => setRelocTax(e.target.value as OfferInputs["relocationTax"])}>
                  <option value="taxable">Taxable as pay (most employees)</option>
                  <option value="grossedUp">The employer covers the tax (grossed up)</option>
                  <option value="taxFree">Tax-free: Armed Forces PCS or intelligence community move</option>
                </select>
              </label>
              {field("Your total moving cost ($)", moving, setMoving, { tip: "Everything the move costs you before any help from the employer. The moving cost calculator can estimate it." })}
              {field("Clawback period (months)", clawMonths, setClawMonths, { tip: "How long you must stay before you keep the money. Enter 0 if there is none." })}
              <label className="text-sm">
                <div className={labelHeadCls}>If you leave early you repay</div>
                <select className={inputCls} value={clawType} onChange={(e) => setClawType(e.target.value as OfferInputs["clawbackType"])}>
                  <option value="prorated">A share for the months left</option>
                  <option value="full">All of it</option>
                </select>
              </label>
              {field("What if you leave after (months)", leave, setLeave)}
              {field("Money you give up by leaving now ($)", forfeit, setForfeit, { placeholder: "0", tip: "Unvested 401(k) match, stock or a bonus you would lose by resigning." })}
            </div>
            <label className="mt-3 flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input type="checkbox" className="mt-1" checked={clawReloc} onChange={(e) => setClawReloc(e.target.checked)} />
              <span>The clawback also covers the relocation package</span>
            </label>
          </div>
        </div>

        {/* RESULTS */}
        <div id="offer-results" className="scroll-mt-4 space-y-3">
          <ChangeNote note={changeNote} onDismiss={dismissChangeNote} />
          {!ready ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">Enter both salaries to compare the offers.</div>
          ) : (
            <>
              <Headline result={result} offerSalary={input.offer.salary} />
              <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">{answer}</p>
              <StressTest input={input} result={result} fields={stress} set={(k, v) => setStress((s) => ({ ...s, [k]: v }))} />
              <YearsAhead horizons={result.horizons} offer={input.offer} />
              <OfferShortlist
                rows={shortlist}
                alreadyKept={alreadyKept}
                full={kept.length >= SHORTLIST_LIMIT}
                onKeep={() => saveKept([...kept, newKept()])}
                onRemove={(id) => saveKept(kept.filter((k) => k.id !== id))}
                onOpen={openKept}
              />

              <div className={cardCls}>
                <div className={cardHead}>Side by side, each year</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-500 dark:text-slate-400">
                        <th scope="col" className="py-1.5 pr-2 font-medium"><span className="sr-only">Item</span></th>
                        <th scope="col" className="py-1.5 pr-2 text-right font-medium">Now</th>
                        <th scope="col" className="py-1.5 pr-2 text-right font-medium">Offer</th>
                        <th scope="col" className="py-1.5 text-right font-medium">Change</th>
                      </tr>
                    </thead>
                    <tbody className="text-slate-700 dark:text-slate-300">
                      {rows.map(([label, a, b]) => {
                        const strong = label === "Take-home pay" || label === "Yearly value of the job";
                        return (
                          <tr key={label} className={`border-t border-slate-100 dark:border-slate-800 ${strong ? "font-semibold text-slate-900 dark:text-slate-100" : ""}`}>
                            <th scope="row" className="py-1.5 pr-1 text-left font-medium">{label}</th>
                            <td className="whitespace-nowrap py-1.5 pr-1 text-right sm:pr-2">{money(a + 0)}</td>
                            <td className="whitespace-nowrap py-1.5 pr-1 text-right sm:pr-2">{money(b + 0)}</td>
                            <td className={`whitespace-nowrap py-1.5 text-right ${b - a > 0.5 ? "text-emerald-700 dark:text-emerald-300" : b - a < -0.5 ? "text-rose-700 dark:text-rose-300" : ""}`}>{Math.abs(b - a) < 0.5 ? money(0) : signed(b - a)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">Yearly value is the money left to spend, plus retirement and health savings and stock after tax. {TAX_YEAR} tax rules; annual liability, not paycheck withholding.</p>
              </div>

              <div className={cardCls}>
                <div className={cardHead}>The first year</div>
                <div className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {([
                    ["Signing bonus after tax", money(result.oneTimes.signing)],
                    [relocTax === "taxable" ? "Relocation package after tax" : "Relocation package you keep", money(result.oneTimes.relocation)],
                    ["Your moving cost", `-${money(result.movingCost)}`],
                    ...(num(forfeit) > 0 ? [["Money you give up by leaving", `-${money(num(forfeit))}`] as const] : []),
                    ["Difference in the first year's pay and costs", signed(result.firstYearDifference - result.oneTimes.total + result.movingCost + num(forfeit) + result.firstYearUnvested)],
                    ...(result.firstYearUnvested > 0.5 ? [["New employer match not yet yours", `-${money(result.firstYearUnvested)}`] as const] : []),
                  ] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><span>{k}</span><span className="font-semibold text-slate-900 dark:text-slate-100">{v}</span></div>)}
                  <div className="mt-2 flex justify-between gap-3 border-t border-slate-200 pt-2 dark:border-slate-800"><span className="font-semibold text-slate-900 dark:text-slate-100">First year compared with staying</span><span className="font-bold text-slate-900 dark:text-slate-100">{signed(result.firstYearDifference)}</span></div>
                </div>
              </div>

              <div className={cardCls}>
                <div className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">If you leave early</div>
                {!result.clawbackSchedule.some((r) => r.repay > 0) ? (
                  <p className="text-sm text-slate-600 dark:text-slate-300">{result.clawbackSchedule.length === 0 ? "No clawback period entered" : "No signing bonus or covered relocation money entered"}, so nothing would have to be repaid.</p>
                ) : (
                  <>
                    <p className="mb-3 text-sm leading-6 text-slate-700 dark:text-slate-300">
                      Leaving after {input.leaveAfterMonths} months, you would repay about <strong>{money(result.clawback.repay)}</strong>. You only kept about {money(result.clawback.youKept)} of that after tax, so {money(result.clawback.outOfPocket)} would come from your own pocket.
                    </p>
                    <table className="w-full text-xs">
                      <thead><tr className="text-left text-slate-500 dark:text-slate-400"><th scope="col" className="py-1.5 pr-2 font-medium">Leave after</th><th scope="col" className="py-1.5 pr-2 text-right font-medium">You repay</th><th scope="col" className="py-1.5 text-right font-medium">Beyond what you kept</th></tr></thead>
                      <tbody className="text-slate-700 dark:text-slate-300">
                        {result.clawbackSchedule.map((r) => <tr key={r.month} className="border-t border-slate-100 dark:border-slate-800"><th scope="row" className="py-1.5 pr-2 text-left font-medium">{r.month} months</th><td className="py-1.5 pr-2 text-right font-semibold">{money(r.repay)}</td><td className="py-1.5 text-right">{money(r.outOfPocket)}</td></tr>)}
                      </tbody>
                    </table>
                    <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
                      Assumes you repay the full amount before tax, which many agreements require. You may be able to deduct a repayment or claim a credit in the year you repay (IRS Publication 525); that is not counted here. Read your agreement and ask a tax professional.
                    </p>
                  </>
                )}
              </div>

              <AddToPlan entry={() => ({
                key: "job", headline: answer, movingCost: result.movingCost, cashIn: result.oneTimes.total, monthlyChange: result.spendableDifference / 12,
                fromCity: input.current.cityId, toCity: input.offer.cityId, salary: input.current.salary,
                figures: [
                  { label: "Offer", value: `${name(input.current)} to ${name(input.offer)}` },
                  { label: "More to spend each month", value: signed(result.spendableDifference / 12) },
                  { label: "Total yearly benefit", value: signed(result.yearlyDifference) },
                  { label: "Break-even offer salary", value: money(result.breakEvenSalary) },
                ],
              })} />

              <NotInTotals current={input.current} offer={input.offer} />

              <div data-next-step className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4 text-sm text-slate-700 dark:border-violet-900/60 dark:bg-violet-950/20 dark:text-slate-300">
                <p><span className="font-semibold text-slate-900 dark:text-white">Next: check the moving cost.</span> Compare a rental truck, a container and movers for this route.</p>
                <Link href={`/moving-cost-calculator?fromCity=${input.current.cityId}&toCity=${input.offer.cityId}&salary=${Math.round(input.current.salary)}`} className="mt-3 inline-flex items-center rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-700">
                  Estimate the move →
                </Link>
              </div>

              <AssumptionsCard
                replaceHint="Use the numbers in your offer letter, your benefits summary and real rents."
                items={[
                  { label: "Current salary", value: money(input.current.salary), source: sourceFor(current.salary, String(D.current.salary), "sample") },
                  { label: "Offer salary", value: money(input.offer.salary), source: sourceFor(offer.salary, String(D.offer.salary), "sample") },
                  { label: "Current housing", value: money(result.current.housing / 12), source: current.housing === "" ? "city" : "yours" },
                  { label: "New housing", value: money(result.offer.housing / 12), source: offer.housing === "" ? "city" : "yours" },
                  { label: "Other spending after the move", value: money(result.offerOtherMonthly), source: otherNew === "" ? "city" : "yours" },
                  { label: "Moving cost", value: money(input.movingCost), source: sourceFor(moving, String(D.movingCost), "sample") },
                  { label: "Signing bonus and relocation", value: `${money(input.signingBonus)} and ${money(input.relocationPackage)}`, source: sourceFor(`${signing}/${reloc}`, `${D.signingBonus}/${D.relocationPackage}`, "sample") },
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
                <div className="mt-1 text-sm text-slate-700 dark:text-slate-300">The link carries your salary and offer details, so share it only with people you trust.</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const nav = window.navigator as unknown as { share?: (d: { title?: string; url?: string }) => Promise<void>; clipboard: { writeText: (t: string) => Promise<void> } };
                      if (typeof nav.share === "function") { await nav.share({ title: "Job offer comparison", url: window.location.href }); setShareStatus("shared"); }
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
