import type { Metadata } from "next";
import Link from "next/link";
import { CORRECTIONS, VALIDATED_ON, VALIDATION_CASES, type ValidationCase } from "@/lib/validationCases";
import { TAX_YEAR } from "@/lib/taxYear2026";

const CANONICAL = "https://www.relocationbynumbers.com/accuracy";
const TITLE = "How We Test Our Calculators";
const DESCRIPTION = "Worked test cases for the job offer, fixer-upper and closing costs calculators: inputs, the expected figure, what the calculator returns, known limits and a record of corrections.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: CANONICAL },
  openGraph: { type: "website", url: CANONICAL, siteName: "Relocation by Numbers", title: TITLE, description: DESCRIPTION, locale: "en_US" },
};

const GROUPS: { id: ValidationCase["calculator"]; name: string; href: string; limits: string }[] = [
  { id: "job-offer", name: "Job Offer Relocation Calculator", href: "/job-offer-calculator", limits: "Share price changes, a partner's effect on your tax bracket, working in one state while living in another and part-year moves are not modeled." },
  { id: "fixer-upper", name: "Fixer-Upper Calculator", href: "/fixer-upper-calculator", limits: "Renovation cost, rent and finished value are your figures. Loan interest assumes the whole loan is drawn from the first day. Income tax is not modeled." },
  { id: "closing-costs", name: "Closing Costs Calculator", href: "/closing-costs-calculator", limits: "Lender, title and similar fees are planning estimates. Exemptions are not applied, and tax prorations and credits are the figures you enter." },
];

const show = (v: number | null) => (v === null ? "No answer" : `${v < 0 ? "-" : ""}$${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 2 })}`);
const matches = (c: ValidationCase, actual: number | null) => (c.expected === null ? actual === null : actual !== null && Math.abs(actual - c.expected) < 0.05);
const longDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export default function Page() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-white text-slate-900 dark:from-slate-950 dark:to-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">{TITLE}</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-base">
            Each case below has an expected figure worked out by hand or taken from a government agency&apos;s own example. The &ldquo;calculator&rdquo; figure is produced by the same code the calculator runs, and these cases are also part of our automated tests. Tax year {TAX_YEAR}. Cases last checked {longDate(VALIDATED_ON)}.
          </p>
          <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
            Further automated cross-checks simulate loan payments month by month, plug solved offer prices and break-even salaries back in, add every total up again from its lines, and feed the calculators many generated and nonsensical inputs. They were written by the same team that built the calculators.
          </p>
          <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
            Passing these tests shows the arithmetic does what we say it does. It does not mean every rule or situation is covered, and no CPA or attorney has reviewed the calculators. <Link href="/methodology" className="underline underline-offset-4 hover:no-underline">See the methodology and sources</Link>.
          </p>
        </header>

        {GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`${group.id}-heading`} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
            <h2 id={`${group.id}-heading`} className="text-lg font-semibold text-slate-900 dark:text-white"><Link href={group.href} className="hover:underline">{group.name}</Link></h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Known limits: {group.limits}</p>
            <ul className="mt-4 space-y-3">
              {VALIDATION_CASES.filter((c) => c.calculator === group.id).map((c) => {
                const actual = c.actual();
                const ok = matches(c, actual);
                return (
                  <li key={c.id} className="rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-800">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="font-semibold text-slate-900 dark:text-white">{c.title}</h3>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ok ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200"}`}>{ok ? "Matches" : "Does not match"}</span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">{c.inputs}</p>
                    <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                      <div><dt className="inline text-slate-500 dark:text-slate-400">Expected: </dt><dd className="inline font-semibold">{show(c.expected)}</dd></div>
                      <div><dt className="inline text-slate-500 dark:text-slate-400">Calculator: </dt><dd className="inline font-semibold">{show(actual)}</dd></div>
                    </dl>
                    <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                      {c.working}
                      {c.source && <> Source: <a href={c.source.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{c.source.label}</a>.</>}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <section aria-labelledby="corrections-heading" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
          <h2 id="corrections-heading" className="text-lg font-semibold text-slate-900 dark:text-white">Corrections</h2>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            {CORRECTIONS.map((c) => <li key={c.text}><strong className="font-semibold text-slate-900 dark:text-white">{longDate(c.date)}, {c.calculator}.</strong> {c.text}</li>)}
          </ul>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Found a mistake? Use the feedback box at the bottom of any calculator.</p>
        </section>
      </div>
    </main>
  );
}
