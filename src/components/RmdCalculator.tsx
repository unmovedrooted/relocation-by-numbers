"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { readAddress, writeAddress } from "../lib/heldFigures";
import HeldHint from "./HeldHint";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from "recharts";
import { STATES, type StateCode } from "../lib/states";
import { type FilingStatus } from "../lib/tax";
import { estimatedBirthYear, rmdStartAge } from "../lib/rmdRules";
import { TAX_YEAR } from "../lib/taxYear2026";
import { withdrawalIncomeTax } from "../lib/retirementTax";
import { retireeIncomeTax } from "../lib/retirementStateView";
import { firstRmdChoice } from "../lib/rmdFirstYear";
import { jointLifeDivisor } from "../lib/rmdJointLife";
import { downloadCsv, type CsvRow } from "../lib/csvExport";
import { downloadPdfReport, type PdfRow } from "../lib/pdfExport";
import SavedScenariosPanel from "./SavedScenariosPanel";
import { readShared, setShared } from "../lib/shareParams";

// ─────────────────────────────────────────────────────────────────────────
// IRS Uniform Lifetime Table (2022 update; Pub. 590-B 2025 Appendix B). Distribution
// period (divisor) by age. RMD = prior year-end balance / divisor. Used by
// most account owners; a different table applies only if your sole
// beneficiary is a spouse more than 10 years younger. Verified vs IRS Pub
// 590-B / the Uniform Lifetime Table.
// ─────────────────────────────────────────────────────────────────────────
const UNIFORM_LIFETIME: Record<number, number> = {
  72: 27.4, 73: 26.5, 74: 25.5, 75: 24.6, 76: 23.7, 77: 22.9, 78: 22.0, 79: 21.1, 80: 20.2,
  81: 19.4, 82: 18.5, 83: 17.7, 84: 16.8, 85: 16.0, 86: 15.2, 87: 14.4, 88: 13.7, 89: 12.9, 90: 12.2,
  91: 11.5, 92: 10.8, 93: 10.1, 94: 9.5, 95: 8.9, 96: 8.4, 97: 7.8, 98: 7.3, 99: 6.8, 100: 6.4,
  101: 6.0, 102: 5.6, 103: 5.2, 104: 4.9, 105: 4.6, 106: 4.3, 107: 4.1, 108: 3.9, 109: 3.7, 110: 3.5,
  111: 3.4, 112: 3.3, 113: 3.1, 114: 3.0, 115: 2.9, 116: 2.8, 117: 2.7, 118: 2.5, 119: 2.3, 120: 2.0,
};
// The age RMDs begin depends on birth year (73 for 1951-1959, 75 for 1960 and later); see src/lib/rmdRules.ts.
function divisorForAge(age: number): number | null {
  if (age < 72) return null;
  const a = Math.min(120, Math.round(age));
  return UNIFORM_LIFETIME[a] ?? 2.0;
}

function money(n: number, digits = 0) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: digits, minimumFractionDigits: digits });
}
function getQS() { return readAddress(); }
function setQS(params: URLSearchParams) { writeAddress(params); }

const inputCls =
  "h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 ring-1 ring-slate-200 shadow-inner outline-none transition focus:bg-white focus:ring-4 focus:ring-cyan-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800";
const selectCls =
  "h-11 w-full rounded-xl bg-slate-50 px-3 text-sm text-slate-900 shadow-inner ring-1 ring-slate-200 outline-none transition focus:bg-white focus:ring-4 focus:ring-cyan-500/15 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:focus:bg-slate-800";
const labelHeadCls = "mb-1 text-xs font-medium leading-4 text-slate-600 dark:text-slate-400";

function InfoTip({ text }: { text: string }) {
  return (
    <span className="group relative ml-1 inline-flex align-middle">
      <span role="button" tabIndex={0} onClick={(e) => e.preventDefault()} aria-label="More info" className="relative cursor-help before:absolute before:-inset-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 bg-white text-[10px] font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700">i</span>
      <span className="pointer-events-none absolute top-full left-0 z-50 mt-2 hidden max-w-[calc(100vw-2rem)] w-72 rounded-xl bg-slate-900 px-3 py-2 text-xs leading-5 text-white shadow-xl group-hover:block group-focus-within:block">{text}</span>
    </span>
  );
}
type RmdRow = { age: number; startBalance: number; divisor: number; rmd: number; tax: number };
function RmdTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: RmdRow }> }) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <div className="font-semibold text-slate-900 dark:text-white">Age {d.age}</div>
      <div className="text-slate-700 dark:text-slate-300">RMD: {money(d.rmd)}</div>
      <div className="text-slate-500 dark:text-slate-400">Divisor {d.divisor} · balance {money(d.startBalance)}</div>
    </div>
  );
}

// What each field holds before the visitor or a link changes it.
const STARTING = {
  age: "73", balance: "500000", return: "5",
};

export default function RmdCalculator() {
  const hasMounted = useRef(false);

  const [age, setAge] = useState(STARTING.age);
  const [birthYear, setBirthYear] = useState("");
  const [balance, setBalance] = useState(STARTING.balance);
  const [expectedReturnPct, setExpectedReturnPct] = useState(STARTING.return);
  const [filing, setFiling] = useState<FilingStatus>("single");
  const [state, setState] = useState<StateCode>("fl");
  const [otherIncome, setOtherIncome] = useState("");
  // A spouse who is the sole beneficiary of the account and more than 10 years younger uses IRS Table II instead of the Uniform Lifetime Table.
  const [spouseSole, setSpouseSole] = useState(false);
  const [spouseAge, setSpouseAge] = useState("");
  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "shared" | "error">("idle");

  const nz = (v: string) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };

  useEffect(() => {
    const qs = getQS();
    readShared(qs, [["age", setAge], ["balance", setBalance], ["return", setExpectedReturnPct]]);
    const vBy = qs.get("by"); if (vBy) setBirthYear(vBy);
    const vF = qs.get("filing") as FilingStatus | null; if (vF === "single" || vF === "married") setFiling(vF);
    const vS = qs.get("state"); if (vS) setState(vS as StateCode);
    const vO = qs.get("other"); if (vO) setOtherIncome(vO);
    const vSp = qs.get("spouse"); if (vSp) { setSpouseSole(true); setSpouseAge(vSp); }
  }, []);

  useEffect(() => {
    if (!hasMounted.current) { hasMounted.current = true; return; }
    const qs = new URLSearchParams();
    setShared(qs, "age", age, STARTING.age);
    if (birthYear) qs.set("by", birthYear);
    setShared(qs, "balance", balance, STARTING.balance);
    setShared(qs, "return", expectedReturnPct, STARTING.return);
    qs.set("filing", filing);
    qs.set("state", state);
    if (otherIncome) qs.set("other", otherIncome);
    if (spouseSole && spouseAge) qs.set("spouse", spouseAge);
    setQS(qs);
  }, [age, birthYear, balance, expectedReturnPct, filing, state, otherIncome, spouseSole, spouseAge]);

  const results = useMemo(() => {
    const ageN = Math.round(nz(age));
    const bal0 = Math.max(0, nz(balance));
    const r = nz(expectedReturnPct) / 100;
    const birthYearN = Math.round(nz(birthYear));
    const birthYearUsed = birthYearN >= 1900 && birthYearN <= TAX_YEAR ? birthYearN : estimatedBirthYear(ageN, TAX_YEAR);
    const startRmdAge = rmdStartAge(birthYearUsed);
    const required = ageN >= startRmdAge;
    // IRS Table II applies when a spouse who is more than 10 years younger is the sole beneficiary; the spouse ages one year with you.
    const spouseAgeN = Math.round(nz(spouseAge));
    const jointRequested = spouseSole && spouseAgeN > 0;
    const jointApplies = jointRequested && jointLifeDivisor(Math.max(ageN, startRmdAge), spouseAgeN + Math.max(0, startRmdAge - ageN)) !== null;
    const divisorFor = (a: number): number | null => {
      if (jointApplies) {
        const joint = jointLifeDivisor(a, spouseAgeN + (a - ageN));
        if (joint !== null) return joint;
      }
      return divisorForAge(a);
    };
    // Tax the RMD adds on top of any other taxable income (pension, taxable Social Security, interest), in today's dollars.
    const other = Math.max(0, nz(otherIncome));
    const simpleTaxOn = (rmd: number) => other > 0
      ? Math.max(0, withdrawalIncomeTax(other + rmd, state, filing, "traditional").total - withdrawalIncomeTax(other, state, filing, "traditional").total)
      : withdrawalIncomeTax(rmd, state, filing, "traditional").total;
    // Age-aware estimate from the planner's household engine: the extra standard deduction at 65 or older, the temporary senior deduction and
    // the state's retirement-income rules. The whole RMD belongs to one owner. Falls back to the simple estimate if the state module cannot run.
    let simpleTaxUsed = false;
    const taxOn = (rmd: number, atAge: number) => {
      const profile = { filing, age: atAge, socialSecurity: 0, pension: 0, withdrawals: rmd };
      const withRmd = retireeIncomeTax(state, profile, other, true);
      const without = other > 0 ? retireeIncomeTax(state, { ...profile, withdrawals: 0 }, other, true) : { total: 0 };
      if (!withRmd || !without) { simpleTaxUsed = true; return simpleTaxOn(rmd); }
      return Math.max(0, withRmd.total - without.total);
    };

    // This-year RMD (if required now).
    let thisYearRmd = 0;
    let thisYearDivisor: number | null = null;
    let thisYearTax = 0;
    if (required) {
      thisYearDivisor = divisorFor(ageN);
      if (thisYearDivisor) {
        thisYearRmd = bal0 / thisYearDivisor;
        thisYearTax = taxOn(thisYearRmd, ageN);
      }
    }

    // Projection from the later of current age or RMD age, forward to 95.
    const startAge = Math.max(ageN, startRmdAge);
    let bal = bal0;
    // If not yet at the RMD age, grow the balance up to it first (no withdrawals).
    if (ageN < startRmdAge) {
      for (let a = ageN; a < startRmdAge; a++) bal *= 1 + r;
    }
    const schedule: RmdRow[] = [];
    for (let a = startAge; a <= 95 && bal > 1; a++) {
      const div = divisorFor(a) ?? 2.0;
      const rmd = bal / div;
      const tax = taxOn(rmd, a);
      schedule.push({ age: a, startBalance: bal, divisor: div, rmd, tax });
      bal = (bal - rmd) * (1 + r);
    }

    const firstRmd = ageN < startRmdAge ? schedule[0] : null;
    // The take-it-or-delay choice exists only for the first RMD, so it is shown until that year has passed.
    const firstChoice = ageN <= startRmdAge && schedule.length >= 2
      ? firstRmdChoice({ startBalance: schedule[0].startBalance, firstAge: schedule[0].age, divisorFirst: schedule[0].divisor, divisorSecond: schedule[1].divisor, returnRate: r, taxOn })
      : null;
    return { ageN, bal0, required, thisYearRmd, thisYearDivisor, thisYearTax, schedule, firstRmd, startAge, startRmdAge, birthYearUsed, simpleTaxUsed, firstChoice, jointRequested, jointApplies };
  }, [age, birthYear, balance, expectedReturnPct, filing, state, otherIncome, spouseSole, spouseAge]);

  const inputsReady = results.bal0 > 0 && results.ageN > 0;
  const stateName = STATES.find((s) => s.code === state)?.name ?? state;
  const rmdPct = results.thisYearDivisor ? (100 / results.thisYearDivisor) : 0;

  const exportRows = useMemo<CsvRow[]>(() => {
    const rows: CsvRow[] = [
      { Metric: "Your age", Value: results.ageN },
      { Metric: "Prior year-end balance", Value: money(results.bal0) },
      { Metric: "State", Value: stateName },
    ];
    if (results.required && results.thisYearDivisor) {
      rows.push(
        { Metric: results.jointApplies ? "Joint life (Table II) divisor" : "Uniform Lifetime divisor", Value: results.thisYearDivisor },
        { Metric: "This year's RMD", Value: money(results.thisYearRmd) },
        { Metric: "RMD as % of balance", Value: `${rmdPct.toFixed(2)}%` },
        { Metric: "Est. income tax on the RMD", Value: money(results.thisYearTax) },
        { Metric: "After-tax RMD", Value: money(results.thisYearRmd - results.thisYearTax) },
      );
    } else if (results.firstRmd) {
      rows.push(
        { Metric: "RMDs begin at age", Value: results.startRmdAge },
        { Metric: `Est. first RMD (at ${results.startRmdAge})`, Value: money(results.firstRmd.rmd) },
      );
    }
    for (const row of results.schedule.slice(0, 12)) {
      rows.push({ Metric: `RMD at age ${row.age}`, Value: `${money(row.rmd)} (÷${row.divisor})` });
    }
    return rows;
  }, [results, stateName, rmdPct]);

  const handleExportCsv = () => downloadCsv("rmd-schedule", exportRows);
  const handleExportPdf = () => downloadPdfReport({ filename: "rmd-schedule", title: "Required Minimum Distribution Schedule", subtitle: results.required ? `This year's RMD: ${money(results.thisYearRmd)}` : `RMDs begin at age ${results.startRmdAge}`, rows: exportRows as PdfRow[], footerNote: "Uniform Lifetime Table estimates. Not tax advice. relocationbynumbers.com" });
  const getCurrentScenario = () => ({ label: "RMD", url: typeof window !== "undefined" ? window.location.pathname + window.location.search : "/", subtitle: results.required ? `${money(results.thisYearRmd, 0)} this year` : `starts at ${results.startRmdAge}`, source: "RMD" });

  return (
    <div className="text-slate-900 dark:text-slate-100">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* INPUTS */}
        <div className="space-y-3">
          <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
            <div className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">Your account</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm"><div className={labelHeadCls}>Your age</div><input className={inputCls} type="number" min="1" value={age} onChange={(e) => setAge(e.target.value)} placeholder=" " /></label>
              <label className="text-sm"><div className={labelHeadCls}>Birth year (optional)<InfoTip text="RMDs begin at 73 if you were born 1951 to 1959 and at 75 if you were born in 1960 or later. Leave blank to estimate your birth year from your age; someone aged 66 could be born in either 1959 or 1960." /></div><input className={inputCls} type="number" min="1900" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} placeholder={String(estimatedBirthYear(Math.round(nz(age)), TAX_YEAR))} /></label>
              <label className="text-sm"><div className={labelHeadCls}>Prior year-end balance<InfoTip text="Your traditional (pre-tax) IRA / 401(k) balance as of December 31 last year. Roth IRAs, and, from 2024, Roth 401(k)s, have no RMDs." /></div><input className={inputCls} type="number" min="0" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder=" " /><HeldHint /></label>
              <label className="text-sm"><div className={labelHeadCls}>Expected annual return (%)<InfoTip text="Used to project future balances and RMDs. RMDs are recalculated each year from that year's balance and divisor." /></div><input className={inputCls} type="number" step="0.1" value={expectedReturnPct} onChange={(e) => setExpectedReturnPct(e.target.value)} placeholder=" " /></label>
            <label className="flex items-start gap-2 text-sm sm:col-span-2">
                <input type="checkbox" className="mt-1" checked={spouseSole} onChange={(e) => setSpouseSole(e.target.checked)} />
                <span>My spouse is the only beneficiary of this account and is more than 10 years younger than me</span>
              </label>
              {spouseSole && (
                <label className="text-sm">
                  <div className={labelHeadCls}>Spouse&apos;s age<InfoTip text="Your spouse's age this year. The IRS joint life table (Table II) gives a longer distribution period, so a smaller RMD, when the spouse is more than 10 years younger and the only beneficiary for the whole year." /></div>
                  <input className={inputCls} type="number" value={spouseAge} onChange={(e) => setSpouseAge(e.target.value)} placeholder="e.g. 60" />
                </label>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
            <div className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">Tax estimate</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm"><div className={labelHeadCls}>Filing status</div><select className={selectCls} value={filing} onChange={(e) => setFiling(e.target.value as FilingStatus)}><option value="single">Single</option><option value="married">Married (joint)</option></select></label>
              <label className="text-sm"><div className={labelHeadCls}>State</div><select className={selectCls} value={state} onChange={(e) => setState(e.target.value as StateCode)}>{STATES.map((s) => (<option key={s.code} value={s.code}>{s.name}</option>))}</select></label>
              <label className="text-sm sm:col-span-2"><div className={labelHeadCls}>Other taxable income per year (optional)<InfoTip text="Pension, the taxable part of Social Security, interest and similar income. Adding it taxes the RMD at the higher rate it would actually face. In today's dollars; it is held flat in the schedule." /></div><input className={inputCls} type="number" min="0" value={otherIncome} onChange={(e) => setOtherIncome(e.target.value)} placeholder="0" /></label>
            </div>
            <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              RMDs are taxed as ordinary income (federal + state, no FICA). {nz(otherIncome) > 0 ? "The tax shown is the extra tax the RMD adds on top of your other income." : "Without other income entered, this treats the RMD as your only income; if you have other income, your rate may be higher."}
            </div>
          </div>
        </div>

        {/* RESULTS */}
        <div className="space-y-3">
          {!inputsReady ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">Enter your age and account balance to see your RMD.</div>
          ) : (
            <>
              {results.required && results.thisYearDivisor ? (
                <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-5 text-cyan-800 shadow-[0_10px_30px_rgba(15,23,42,0.06)] dark:border-cyan-900/60 dark:bg-cyan-950/20 dark:text-cyan-300">
                  <div className="text-xs font-semibold uppercase tracking-[0.14em] opacity-80">This year&apos;s required minimum distribution</div>
                  <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">{money(results.thisYearRmd)}</div>
                  <p className="mt-2 text-sm leading-5 opacity-90">
                    {money(results.bal0)} ÷ {results.thisYearDivisor} (age {results.ageN} divisor) = {rmdPct.toFixed(2)}% of your balance. After an estimated {money(results.thisYearTax)} in income tax, you keep about <span className="font-semibold">{money(results.thisYearRmd - results.thisYearTax)}</span>.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-amber-800 shadow-[0_10px_30px_rgba(15,23,42,0.06)] dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-300">
                  <div className="text-xs font-semibold uppercase tracking-[0.14em] opacity-80">No RMD required yet</div>
                  <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">RMDs begin at age {results.startRmdAge}</div>
                  <p className="mt-2 text-sm leading-5 opacity-90">
                    In {results.startRmdAge - results.ageN} year{results.startRmdAge - results.ageN === 1 ? "" : "s"}. At {(nz(expectedReturnPct)).toFixed(1)}% growth, your first RMD is projected at about <span className="font-semibold">{money(results.firstRmd?.rmd ?? 0)}</span>.
                  </p>
                </div>
              )}

              {results.jointRequested && (
                <div role="status" className={`rounded-2xl border p-4 text-sm ${results.jointApplies ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-200" : "border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200"}`}>
                  {results.jointApplies
                    ? "These RMDs use IRS Table II (joint life expectancy) because your spouse is the sole beneficiary and more than 10 years younger. It gives a longer period than the Uniform Lifetime Table, so each RMD is smaller. Your spouse must be the only beneficiary of the account for the whole year; naming anyone else, or a divorce, ends it."
                    : "The Uniform Lifetime Table is used. Table II applies only when your spouse is at least 11 years younger than you by age (a gap of exactly 10 years can still qualify by birth date, which this calculator cannot tell from ages), and the ages must fall inside the IRS table."}
                </div>
              )}

              {results.firstChoice && (
                <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
                  <div className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">Your first RMD: take it at {results.firstChoice.firstAge}, or delay to April 1?</div>
                  <p className="mb-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
                    You may take the first RMD in the year you turn {results.firstChoice.firstAge}, or wait until April 1 of the next year. Waiting puts two RMDs in one tax year, because the second is still due that December.
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[26rem] border-collapse text-sm">
                      <thead>
                        <tr className="text-left text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          <th scope="col" className="py-2 pr-3 font-semibold"><span className="sr-only">Item</span></th>
                          <th scope="col" className="py-2 pr-3 font-semibold">Take it at {results.firstChoice.firstAge}</th>
                          <th scope="col" className="py-2 font-semibold">Delay to April 1</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                        <tr><td className="py-2 pr-3">RMDs in the year you turn {results.firstChoice.firstAge}</td><td className="py-2 pr-3">{money(results.firstChoice.takeInFirstYear.year1Rmd)}</td><td className="py-2">{money(0)}</td></tr>
                        <tr><td className="py-2 pr-3">Tax that year</td><td className="py-2 pr-3">{money(results.firstChoice.takeInFirstYear.year1Tax)}</td><td className="py-2">{money(0)}</td></tr>
                        <tr><td className="py-2 pr-3">RMDs in the next year</td><td className="py-2 pr-3">{money(results.firstChoice.takeInFirstYear.year2Rmd)}</td><td className="py-2">{money(results.firstChoice.delayToApril.year2Rmd)} (two RMDs)</td></tr>
                        <tr><td className="py-2 pr-3">Tax that year</td><td className="py-2 pr-3">{money(results.firstChoice.takeInFirstYear.year2Tax)}</td><td className="py-2">{money(results.firstChoice.delayToApril.year2Tax)}</td></tr>
                        <tr className="font-semibold text-slate-900 dark:text-white"><td className="py-2 pr-3">Tax over the two years</td><td className="py-2 pr-3">{money(results.firstChoice.takeInFirstYear.totalTax)}</td><td className="py-2">{money(results.firstChoice.delayToApril.totalTax)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-700 dark:text-slate-300">
                    {Math.abs(results.firstChoice.extraTaxFromDelay) < 1
                      ? "On these inputs the estimated tax is the same either way."
                      : results.firstChoice.extraTaxFromDelay > 0
                        ? <>On these inputs, delaying costs about <span className="font-semibold">{money(results.firstChoice.extraTaxFromDelay)}</span> more in income tax over the two years.</>
                        : <>On these inputs, delaying saves about <span className="font-semibold">{money(-results.firstChoice.extraTaxFromDelay)}</span> in income tax over the two years.</>}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                    Uses the same tax estimate, other income and growth rate as above, with the same other income in both years. A delayed first RMD is still in the account at year end, so the second RMD is slightly larger. Not included: the effect of the
                    extra income on Medicare premiums (IRMAA) and on how much of your Social Security is taxed, either of which can make doubling up cost more. Estimates only, not tax advice.
                  </p>
                </div>
              )}

              <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
                <div className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">Projected RMDs by age</div>
                <div className="mb-2 text-xs text-slate-500 dark:text-slate-400">Each year&apos;s RMD from the balance and {results.jointApplies ? "IRS Table II (joint life) divisor" : "Uniform Lifetime divisor"}.</div>
                <div className="h-[200px] w-full">
                  <ResponsiveContainer initialDimension={{ width: 480, height: 280 }} width="100%" height="100%">
                    <BarChart data={results.schedule} margin={{ top: 10, right: 8, left: 8, bottom: 0 }}>
                      <XAxis dataKey="age" tick={{ fontSize: 11 }} stroke="currentColor" />
                      <YAxis tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`} tick={{ fontSize: 11 }} width={48} stroke="currentColor" />
                      <Tooltip content={<RmdTooltip />} />
                      <Bar dataKey="rmd" radius={[4, 4, 0, 0]} isAnimationActive>
                        {results.schedule.map((d) => (<Cell key={d.age} fill="#0e7490" />))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-slate-800">
                <div className="mb-2 grid grid-cols-[2rem_1fr_1.4fr_1.2fr] gap-2 pr-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <span>Age</span>
                  <span className="text-right">Divisor</span>
                  <span className="text-right">RMD</span>
                  <span className="text-right">Est. tax</span>
                </div>
                <div className="max-h-56 space-y-1 overflow-y-auto pr-2 text-sm">
                  {results.schedule.slice(0, 20).map((row) => (
                    <div key={row.age} className="grid grid-cols-[2rem_1fr_1.4fr_1.2fr] gap-2 tabular-nums">
                      <span className="text-slate-700 dark:text-slate-300">{row.age}</span>
                      <span className="text-right text-slate-500 dark:text-slate-400">{row.divisor}</span>
                      <span className="text-right font-semibold text-slate-900 dark:text-slate-100">{money(row.rmd)}</span>
                      <span className="text-right text-slate-500 dark:text-slate-400">{money(row.tax)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                RMDs from traditional IRAs and 401(k)s must begin by April 1 of the year after the year you reach age {results.startRmdAge} (then by December 31 each year after). The starting age is 73 if you were born 1951 to 1959 and 75 if you were born in 1960 or later; the age shown here uses your birth year, or an estimate from your age if you leave it blank. Missing one triggers a 25% penalty (10% if corrected promptly). This uses the Uniform Lifetime Table unless you tick the spouse box above, in which case it uses IRS Table II (joint life). Roth IRAs have no lifetime RMDs. {results.simpleTaxUsed ? "The tax shown uses the standard deduction for a filer under 65; the extra deduction at 65+ and the temporary senior deduction are not applied, so it may be overstated." : `The tax shown uses the ${TAX_YEAR} standard deduction with the extra amount for age 65 or older, the temporary senior deduction (through 2028, reduced at higher incomes) and your state's rules for IRA withdrawals at your age; a joint return assumes both spouses are the same age.`} If you are still working, your current employer&apos;s 401(k) may let you delay its RMDs until you retire, if the plan allows it and you do not own more than 5% of the business; IRAs do not get that exception. Estimates only, not tax advice.
              </div>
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
                <div className="mt-1 text-sm text-slate-700 dark:text-slate-300">Copy your current inputs and send them to a partner, advisor, or future self. Your balance is left out of the link.</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={async () => {
                  try {
                    const shareUrl = new URL(window.location.href);
                    const shareText = results.required ? `My RMD this year: ${money(results.thisYearRmd, 0)}.` : `My RMDs begin at age ${results.startRmdAge}.`;
                    const nav = window.navigator as unknown as { share?: (d: { title?: string; text?: string; url?: string }) => Promise<void>; clipboard: { writeText: (t: string) => Promise<void> } };
                    if (typeof nav.share === "function") { await nav.share({ title: "My RMD", text: shareText, url: shareUrl.toString() }); setShareStatus("shared"); }
                    else { await nav.clipboard.writeText(shareUrl.toString()); setShareStatus("copied"); }
                    window.setTimeout(() => setShareStatus("idle"), 2500);
                  } catch { try { await window.navigator.clipboard.writeText(window.location.href); setShareStatus("copied"); } catch { setShareStatus("error"); } window.setTimeout(() => setShareStatus("idle"), 2500); }
                }} className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
                  {shareStatus === "copied" ? "Link copied!" : shareStatus === "shared" ? "Shared!" : shareStatus === "error" ? "Share failed" : "Share scenario"}
                </button>
                <button type="button" onClick={handleExportCsv} className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Export CSV</button>
                <button type="button" onClick={handleExportPdf} className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Export PDF</button>
              </div>
            </div>
          </div>
          <SavedScenariosPanel getCurrentScenario={getCurrentScenario} />
        </div>
      )}
    </div>
  );
}
