"use client";

import { useState } from "react";
import { AHS_AREAS, AHS_SOURCE, areaFor, spendingIn } from "../lib/spendingReference";

/** A reference table of what homeowners reported spending, beside the renovation budget. It never changes the visitor's figures. */

const money = (n: number | null) => (n === null ? "n/a" : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, minimumFractionDigits: 0 }));

export default function SpendingReference({ location, labelCls, selectCls }: { location: string; labelCls: string; selectCls: string }) {
  // Follows the property's location until the visitor picks an area of their own.
  const [picked, setPicked] = useState("");
  const area = picked || areaFor(location);
  return (
    <details className="mt-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <summary className="cursor-pointer py-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
        What did homeowners spend on projects like these?
        <span className="ml-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">Past spending, not a contractor estimate</span>
      </summary>
      <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm leading-6 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"><strong className="font-semibold">Do not budget from these figures alone.</strong> They are what owners said they had already spent, on jobs of every size. They are not the price of your job. Use a contractor&apos;s bid for your budget.</p>
      <label className="mt-3 block text-sm">
        <div className={labelCls}>Survey area</div>
        <select className={selectCls} value={area} onChange={(e) => setPicked(e.target.value)}>
          {AHS_AREAS.map((a) => <option key={a} value={a}>{a === "National" ? "United States" : a}</option>)}
        </select>
      </label>
      <table className="mt-2 w-full table-fixed text-xs text-slate-700 dark:text-slate-300">
        <thead>
          <tr className="text-slate-500 dark:text-slate-400">
            <th scope="col" className="w-[50%] py-1.5 pr-1 text-left font-medium">Project</th>
            <th scope="col" className="px-1 py-1.5 text-right font-medium">Median</th>
            <th scope="col" className="py-1.5 pl-1 text-right font-medium">Average</th>
          </tr>
        </thead>
        <tbody>
          {spendingIn(area).map((r) => (
            <tr key={r.key} className="border-t border-slate-100 dark:border-slate-800">
              <th scope="row" className="py-1.5 pr-1 text-left font-medium">{r.label}</th>
              <td className="whitespace-nowrap px-1 py-1.5 text-right font-semibold">{money(r.median)}</td>
              <td className="whitespace-nowrap py-1.5 pl-1 text-right">{money(r.mean)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
        Spending reported for the two years before the 2023 survey. It includes small jobs and work owners did themselves, and is not updated for later prices. A full renovation can cost far more than the median. State and city figures rest on smaller samples; n/a means the figure is not published. Source: <a href={AHS_SOURCE.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{AHS_SOURCE.label}</a>.
      </p>
    </details>
  );
}
