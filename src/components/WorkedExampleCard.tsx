import Link from "next/link";
import type { WorkedExample } from "@/lib/workedExamples";

/** One example on a calculator page, with a link that opens the calculator on the same figures. */
export default function WorkedExampleCard({ example }: { example: WorkedExample }) {
  return (
    <section aria-labelledby="example-heading" className="rounded-2xl bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.10)] ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
      <h2 id="example-heading" className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white sm:text-xl">Worked example</h2>
      <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white sm:text-base">{example.title}</p>
      <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{example.situation}</p>
      <dl className="mt-3 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
        {example.figures.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 border-t border-slate-100 pt-1.5 dark:border-slate-800">
            <dt>{label}</dt>
            <dd className="whitespace-nowrap font-semibold text-slate-900 dark:text-white">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">{example.note}</p>
      <Link href={example.href} prefetch={false} className="mt-3 inline-flex items-center rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Open this example →</Link>
    </section>
  );
}
