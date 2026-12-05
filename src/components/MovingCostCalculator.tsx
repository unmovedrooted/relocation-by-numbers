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
import { estimatedDrivingMiles } from "../lib/cityDistance";
import StateCityFields, { placeLabel } from "./StateCityFields";
import {
  DEFAULT_MOVING as D,
  GAS_PRICE,
  HOME_SIZES,
  LODGING_PER_NIGHT,
  MEALS_PER_PERSON_DAY,
  METHODS,
  estimateMove,
  estimatedTravelDays,
  relocationLink,
  type HomeSize,
  type Method,
  type MovingInputs,
} from "../lib/movingCost";

function money(n: number) {
  if (!Number.isFinite(n)) return "n/a";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, minimumFractionDigits: 0 });
}
const num = (v: string) => {
  const x = Number(v);
  return v.trim() !== "" && Number.isFinite(x) ? x : 0;
};
const quote = (v: string) => (v.trim() !== "" && Number(v) > 0 ? Number(v) : null);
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

/** The fields that start out filled in, so that clearing one survives a reload or a shared link. */
const STARTING: Record<string, string> = {
  storage: String(D.storageMonths), ship: String(D.carsShipped), drive: String(D.carsDriven), people: String(D.travelers), air: String(D.airfare), help: String(D.loadingHelp),
  overlap: String(D.overlapMonths), housing: String(D.oldHousingMonthly), lease: String(D.leaseBreakFee), fees: String(D.otherFees), deposits: String(D.deposits), salary: String(D.salary),
  offd: String(D.unpaidDays.diy), offc: String(D.unpaidDays.container), offf: String(D.unpaidDays.full),
};

export default function MovingCostCalculator() {
  const hasMounted = useRef(false);

  const [fromCity, setFromCity] = useState("");
  const [toCity, setToCity] = useState("");
  // Blank means "use the estimate for the two cities", or the example distance when they are not both chosen.
  const [miles, setMiles] = useState("");
  const [size, setSize] = useState<HomeSize>(D.size);
  const [packing, setPacking] = useState(D.packing);
  const [storage, setStorage] = useState(String(D.storageMonths));
  const [carsShipped, setCarsShipped] = useState(String(D.carsShipped));
  const [carsDriven, setCarsDriven] = useState(String(D.carsDriven));
  const [days, setDays] = useState("");
  const [travelers, setTravelers] = useState(String(D.travelers));
  const [airfare, setAirfare] = useState(String(D.airfare));
  const [help, setHelp] = useState(String(D.loadingHelp));
  const [overlap, setOverlap] = useState(String(D.overlapMonths));
  const [housing, setHousing] = useState(String(D.oldHousingMonthly));
  const [leaseBreak, setLeaseBreak] = useState(String(D.leaseBreakFee));
  const [fees, setFees] = useState(String(D.otherFees));
  const [deposits, setDeposits] = useState(String(D.deposits));
  const [salary, setSalary] = useState(String(D.salary));
  const [offDiy, setOffDiy] = useState(String(D.unpaidDays.diy));
  const [offContainer, setOffContainer] = useState(String(D.unpaidDays.container));
  const [offFull, setOffFull] = useState(String(D.unpaidDays.full));
  const [quoteDiy, setQuoteDiy] = useState("");
  const [quoteContainer, setQuoteContainer] = useState("");
  const [quoteFull, setQuoteFull] = useState("");
  const [picked, setPicked] = useState<Method | "">("");

  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "shared" | "error">("idle");

  const FIELDS: [string, string, (v: string) => void][] = [
    ["miles", miles, setMiles], ["storage", storage, setStorage], ["ship", carsShipped, setCarsShipped], ["drive", carsDriven, setCarsDriven],
    ["days", days, setDays], ["people", travelers, setTravelers], ["air", airfare, setAirfare], ["help", help, setHelp],
    ["overlap", overlap, setOverlap], ["housing", housing, setHousing], ["lease", leaseBreak, setLeaseBreak], ["fees", fees, setFees],
    ["deposits", deposits, setDeposits], ["salary", salary, setSalary], ["offd", offDiy, setOffDiy], ["offc", offContainer, setOffContainer],
    ["offf", offFull, setOffFull], ["qd", quoteDiy, setQuoteDiy], ["qc", quoteContainer, setQuoteContainer], ["qf", quoteFull, setQuoteFull],
  ];
  const fieldKey = FIELDS.map(([, v]) => v).join("|");

  // ── QS HYDRATION ──
  useEffect(() => {
    const qs = getQS();
    for (const [key, , setter] of FIELDS) {
      const v = qs.get(key);
      if (v !== null) setter(v);
    }
    const f = qs.get("fromCity");
    if (f && findCity(f)) setFromCity(f);
    const t = qs.get("toCity");
    if (t && findCity(t)) setToCity(t);
    const s = qs.get("size");
    if (HOME_SIZES.some((h) => h.value === s)) setSize(s as HomeSize);
    const p = qs.get("pack");
    if (p === "0" || p === "1") setPacking(p === "1");
    const m = qs.get("method");
    if (METHODS.some((x) => x.value === m)) setPicked(m as Method);
  // Hydration runs once, on arrival.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── QS SYNC ──
  useEffect(() => {
    if (!hasMounted.current) { hasMounted.current = true; return; }
    const qs = new URLSearchParams();
    if (fromCity) qs.set("fromCity", fromCity);
    if (toCity) qs.set("toCity", toCity);
    qs.set("size", size);
    qs.set("pack", packing ? "1" : "0");
    for (const [key, val] of FIELDS) setShared(qs, key, val, STARTING[key]);
    if (picked) qs.set("method", picked);
    setQS(qs);
  // FIELDS is rebuilt each render; fieldKey changes exactly when one of its values does.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromCity, toCity, size, packing, picked, fieldKey]);

  const autoMiles = estimatedDrivingMiles(fromCity, toCity);
  const needsMiles = miles.trim() === "" && fromCity !== "" && toCity !== "" && autoMiles === null;
  const milesUsed = miles.trim() !== "" ? num(miles) : needsMiles ? 0 : autoMiles ?? D.miles;
  // A distance typed for the old route should not silently carry over to a new one we can estimate.
  const choosePlace = (end: "from" | "to") => (cityId: string) => {
    (end === "from" ? setFromCity : setToCity)(cityId);
    if (estimatedDrivingMiles(end === "from" ? cityId : fromCity, end === "to" ? cityId : toCity) !== null) setMiles("");
  };

  const input: MovingInputs = {
    miles: milesUsed, size, packing, storageMonths: num(storage), carsShipped: num(carsShipped), carsDriven: num(carsDriven),
    travelDays: days.trim() === "" ? null : num(days), travelers: num(travelers), airfare: num(airfare), loadingHelp: num(help),
    overlapMonths: num(overlap), oldHousingMonthly: num(housing), leaseBreakFee: num(leaseBreak), otherFees: num(fees), deposits: num(deposits),
    salary: num(salary), unpaidDays: { diy: num(offDiy), container: num(offContainer), full: num(offFull) },
    quotes: { diy: quote(quoteDiy), container: quote(quoteContainer), full: quote(quoteFull) },
  };
  const inputKey = JSON.stringify(input);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const result = useMemo(() => estimateMove(input), [inputKey]);

  const inputsReady = input.miles > 0;
  const shown = result.methods.find((m) => m.method === picked) ?? result.cheapest;
  const info = (m: Method) => METHODS.find((x) => x.value === m)!;
  const spread = result.priciest.trueCost - result.cheapest.trueCost;
  const route = fromCity && toCity ? `${placeLabel(fromCity)} to ${placeLabel(toCity)}` : `a ${Math.round(input.miles).toLocaleString("en-US")} mile move`;
  const answer = `For ${route}, the cheapest option is the ${info(result.cheapest.method).short.toLowerCase()} at about ${money(result.cheapest.trueCost)} true cost, ${money(spread)} less than the most expensive option.`;
  const handoff = relocationLink(input, shown, {
    fromState: findCity(fromCity)?.state, fromCity: fromCity || undefined, toState: findCity(toCity)?.state, toCity: toCity || undefined,
  });

  const { note: changeNote, dismiss: dismissChangeNote } = useChangeNote(
    {
      miles: { label: "distance", value: String(milesUsed) }, size: { label: "home size", value: size }, pack: { label: "packing", value: packing ? "paid" : "yourself" },
      storage: { label: "storage months", value: storage }, ship: { label: "cars shipped", value: carsShipped }, drive: { label: "cars driven", value: carsDriven },
      days: { label: "travel days", value: days || "estimated" }, people: { label: "travelers", value: travelers }, overlap: { label: "overlap months", value: overlap },
      housing: { label: "old housing cost", value: housing }, deposits: { label: "deposits", value: deposits }, salary: { label: "salary", value: salary },
    },
    [{ label: "the cheapest option", value: inputsReady ? result.cheapest.trueCost : null, format: (n) => money(n) }],
  );

  const exportRows: CsvRow[] = [
    { Metric: "Route", Value: route },
    { Metric: "Home size", Value: HOME_SIZES.find((h) => h.value === size)?.label ?? size },
    ...result.methods.flatMap((m) => [
      { Metric: `${info(m.method).label}: true cost`, Value: money(m.trueCost) },
      { Metric: `${info(m.method).label}: cash needed`, Value: money(m.cashNeeded) },
    ]),
    { Metric: "Cheapest", Value: info(result.cheapest.method).label },
    ...shown.lines.map((l) => ({ Metric: `${info(shown.method).short}: ${l.label}`, Value: money(l.amount) })),
  ];
  const handleExportCsv = () => downloadCsv("moving-cost", exportRows);
  const handleExportPdf = () =>
    downloadPdfReport({
      filename: "moving-cost",
      title: "Moving Cost Estimate",
      subtitle: answer,
      rows: exportRows as PdfRow[],
      footerNote: "Planning estimate, not a quote. relocationbynumbers.com",
    });
  const getCurrentScenario = () => ({
    label: `Moving cost: ${route}`,
    url: typeof window !== "undefined" ? window.location.pathname + window.location.search : "/moving-cost-calculator",
    subtitle: `${info(result.cheapest.method).short} ${money(result.cheapest.trueCost)}`,
    source: "Moving Cost",
  });

  const field = (label: string, value: string, setter: (v: string) => void, opts?: { tip?: string; placeholder?: string }) => (
    <label className="flex flex-col justify-end text-sm">
      <div className={labelHeadCls}>{label}{opts?.tip ? <InfoTip text={opts.tip} /> : null}</div>
      <input className={inputCls} type="number" inputMode="decimal" min="0" step="any" value={value} onChange={(e) => setter(e.target.value)} placeholder={opts?.placeholder ?? " "} />
    </label>
  );
  return (
    <div className="text-slate-900 dark:text-slate-100">
      <MobileResultBar targetId="moving-results" summary={inputsReady ? `${info(result.cheapest.method).short}: ${money(result.cheapest.trueCost)} true cost` : null} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* INPUTS */}
        <div className="space-y-3">
          <div className={cardCls}>
            <div className={cardHead}>Your move</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <StateCityFields stateText="Moving from: state" cityText="Moving from: city" cityId={fromCity} onChange={choosePlace("from")} optional labelCls={labelHeadCls} selectCls={inputCls} />
              <StateCityFields stateText="Moving to: state" cityText="Moving to: city" cityId={toCity} onChange={choosePlace("to")} optional labelCls={labelHeadCls} selectCls={inputCls} />
              <div>
                {field("Driving distance (miles)", miles, setMiles, { placeholder: needsMiles ? "Enter the miles" : autoMiles !== null ? `${autoMiles} (estimated)` : `${D.miles} (example)`, tip: "Between two listed cities this is estimated from the straight-line distance plus 20%. Type the figure from a map app to replace it." })}
                {needsMiles && <p className="mt-1 text-xs leading-5 text-amber-700 dark:text-amber-300">We can&apos;t estimate this route, so enter the driving distance.</p>}
                {miles.trim() !== "" && autoMiles !== null && num(miles) !== autoMiles && <button type="button" onClick={() => setMiles("")} className="mt-1 text-xs font-medium text-slate-600 underline underline-offset-4 hover:no-underline dark:text-slate-300">Use the estimate ({autoMiles.toLocaleString("en-US")} miles)</button>}
              </div>
              <label className="text-sm">
                <div className={labelHeadCls}>Home size</div>
                <select className={inputCls} value={size} onChange={(e) => setSize(e.target.value as HomeSize)}>
                  {HOME_SIZES.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
                </select>
              </label>
              {field("Storage (months)", storage, setStorage, { tip: "Months your things sit in storage between the two homes. Leave at 0 if you go straight in." })}
              {field("Paid loading help ($)", help, setHelp, { tip: "People you hire to load or unload a rental truck or container." })}
            </div>
            <label className="mt-3 flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input type="checkbox" className="mt-1" checked={packing} onChange={(e) => setPacking(e.target.checked)} />
              <span>Pay someone to pack for us (otherwise you buy supplies and pack yourself)</span>
            </label>
          </div>

          <div className={cardCls}>
            <div className={cardHead}>Getting there</div>
            <div className="grid gap-3 sm:grid-cols-2">
              {field("People traveling", travelers, setTravelers)}
              {field("Days on the road", days, setDays, { placeholder: `${estimatedTravelDays(milesUsed)} (estimated)`, tip: "Leave blank to estimate about one day per 500 miles. Moves under 200 miles need no travel days." })}
              {field("Cars you drive", carsDriven, setCarsDriven, { tip: "Fuel is counted for each car you drive to the new place, apart from a rental truck." })}
              {field("Cars you ship", carsShipped, setCarsShipped)}
              {field("Airfare or tickets ($)", airfare, setAirfare)}
            </div>
          </div>

          <div className={cardCls}>
            <div className={cardHead}>Costs people forget</div>
            <div className="grid gap-3 sm:grid-cols-2">
              {field("Months paying for two homes", overlap, setOverlap, { tip: "Overlapping rent or mortgage: for example 0.5 for two weeks." })}
              {field("Current housing cost ($/month)", housing, setHousing)}
              {field("Lease break fee ($)", leaseBreak, setLeaseBreak)}
              {field("Other one-time fees ($)", fees, setFees, { tip: "Cleaning, application fees, building move fees, utility setup and similar money you will not get back." })}
              {field("Deposits at the new place ($)", deposits, setDeposits, { tip: "Security and utility deposits. You need the cash now but usually get it back, so it counts toward cash needed and not the true cost." })}
              {field("Your yearly pay ($)", salary, setSalary, { tip: "Used only to value unpaid days off. Enter 0 if your time off is paid." })}
              {field("Unpaid days off, rental truck", offDiy, setOffDiy)}
              {field("Unpaid days off, container", offContainer, setOffContainer)}
              {field("Unpaid days off, movers", offFull, setOffFull)}
            </div>
          </div>

          <div className={cardCls}>
            <div className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">Have a quote? (optional)</div>
            <p className="mb-3 text-xs leading-5 text-slate-500 dark:text-slate-400">A real quote replaces this page&apos;s estimate for that method, including its packing and storage.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {field("Rental truck quote ($)", quoteDiy, setQuoteDiy)}
              {field("Container quote ($)", quoteContainer, setQuoteContainer)}
              {field("Movers quote ($)", quoteFull, setQuoteFull)}
            </div>
          </div>
        </div>

        {/* RESULTS */}
        <div id="moving-results" className="scroll-mt-4 space-y-3">
          <ChangeNote note={changeNote} onDismiss={dismissChangeNote} />
          {!inputsReady ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">Enter the driving distance to compare the three ways to move.</div>
          ) : (
            <>
              <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100" aria-live="polite">
                <p className="text-base font-bold leading-snug">{answer}</p>
              </div>

              <div className={cardCls}>
                <div className={cardHead}>Three ways to move, side by side</div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[22rem] text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-500 dark:text-slate-400">
                        <th scope="col" className="py-1.5 pr-2 font-medium">Method</th>
                        <th scope="col" className="py-1.5 pr-2 text-right font-medium">The move itself</th>
                        <th scope="col" className="py-1.5 pr-2 text-right font-medium">True cost</th>
                        <th scope="col" className="py-1.5 text-right font-medium">Cash needed</th>
                      </tr>
                    </thead>
                    <tbody className="text-slate-700 dark:text-slate-300">
                      {result.methods.map((m) => (
                        <tr key={m.method} className={`border-t border-slate-100 dark:border-slate-800 ${m.method === shown.method ? "bg-slate-100 dark:bg-slate-800" : ""}`}>
                          <th scope="row" className="py-2 pr-2 text-left font-medium">
                            <button type="button" onClick={() => setPicked(m.method)} aria-pressed={m.method === shown.method} className="py-0.5 text-left font-semibold underline underline-offset-4 hover:no-underline">{info(m.method).short}</button>
                            {m.method === result.cheapest.method && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">Cheapest</span>}
                            {m.usedQuote && <span className="block text-[11px] text-slate-500 dark:text-slate-400">your quote</span>}
                          </th>
                          <td className="py-2 pr-2 text-right">{money(m.mover)}</td>
                          <td className="py-2 pr-2 text-right font-semibold text-slate-900 dark:text-slate-100">{money(m.trueCost)}</td>
                          <td className="py-2 text-right">{money(m.cashNeeded)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  True cost is what the move takes from you for good, including unpaid time off and paying for two homes. Cash needed leaves out lost pay and adds your refundable deposits. Choose a method to see its breakdown.
                </p>
              </div>

              <div className={cardCls}>
                <div className={cardHead}>{info(shown.method).label}: where the money goes</div>
                <div className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {shown.lines.map((l) => (
                    <div key={l.label} className="flex justify-between gap-3"><span>{l.label}</span><span className="font-semibold text-slate-900 dark:text-slate-100">{money(l.amount)}</span></div>
                  ))}
                  <div className="mt-2 flex justify-between gap-3 border-t border-slate-200 pt-2 dark:border-slate-800"><span className="font-semibold text-slate-900 dark:text-slate-100">True cost of moving</span><span className="font-bold text-slate-900 dark:text-slate-100">{money(shown.trueCost)}</span></div>
                  {shown.deposits > 0 && <div className="flex justify-between gap-3"><span>Refundable deposits</span><span className="font-semibold text-slate-900 dark:text-slate-100">{money(shown.deposits)}</span></div>}
                  <div className="flex justify-between gap-3"><span>Cash to have ready</span><span className="font-semibold text-slate-900 dark:text-slate-100">{money(shown.cashNeeded)}</span></div>
                </div>
              </div>

              <div data-next-step className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4 text-sm text-slate-700 dark:border-violet-900/60 dark:bg-violet-950/20 dark:text-slate-300">
                <p><span className="font-semibold text-slate-900 dark:text-white">Next: is the move worth it?</span> Send these one-time costs into the U.S. relocation calculator to see take-home pay, living costs and how long the move takes to pay back.</p>
                <Link href={handoff} className="mt-3 inline-flex items-center rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-700">
                  Use these costs in the relocation calculator →
                </Link>
              </div>

              <AddToPlan entry={() => ({
                key: "move", headline: answer, cashNeeded: shown.cashNeeded, movingCost: shown.trueCost, fromCity: fromCity || undefined, toCity: toCity || undefined,
                figures: [
                  { label: "Route", value: route },
                  { label: "Method", value: info(shown.method).label },
                  { label: "True cost", value: money(shown.trueCost) },
                  { label: "Cash needed", value: money(shown.cashNeeded) },
                ],
              })} />

              <AssumptionsCard
                replaceHint="Truck, container and mover prices are planning estimates. Get two or three quotes and enter them above."
                items={[
                  { label: "Truck, container and mover prices", value: "Site estimates by home size and distance", source: "planning", note: "No agency publishes these; quotes vary widely." },
                  { label: "Gasoline", value: `$${GAS_PRICE.toFixed(2)} a gallon`, source: "planning", note: "U.S. average, week of November 30, 2026 (EIA)." },
                  { label: "Lodging and meals", value: `${money(LODGING_PER_NIGHT)} a room, ${money(MEALS_PER_PERSON_DAY)} a person a day`, source: "planning", note: "Federal standard travel rates for fiscal 2027 (GSA)." },
                  { label: "Driving distance", value: `${Math.round(input.miles).toLocaleString("en-US")} miles`, source: miles.trim() !== "" ? "yours" : autoMiles !== null ? "planning" : "sample", note: miles.trim() === "" && autoMiles !== null ? "Straight line between the two cities' Census coordinates, plus 20%. Check a map." : undefined },
                  { label: "Current housing cost", value: money(num(housing)), source: sourceFor(housing, String(D.oldHousingMonthly), "sample") },
                  { label: "Deposits at the new place", value: money(num(deposits)), source: sourceFor(deposits, String(D.deposits), "sample") },
                  { label: "Yearly pay", value: money(num(salary)), source: sourceFor(salary, String(D.salary), "sample") },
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
                <div className="mt-1 text-sm text-slate-700 dark:text-slate-300">Copy your inputs and send them to whoever is moving with you.</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const nav = window.navigator as unknown as { share?: (d: { title?: string; text?: string; url?: string }) => Promise<void>; clipboard: { writeText: (t: string) => Promise<void> } };
                      if (typeof nav.share === "function") { await nav.share({ title: "Moving Cost Estimate", text: answer, url: window.location.href }); setShareStatus("shared"); }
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
