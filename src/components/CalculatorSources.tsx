import Link from "next/link";
import FeedbackBox from "./FeedbackBox";
import { CALCULATOR_INFO, SOURCES_REVIEWED_ON, type CalculatorInfo, type SourceRef } from "../lib/calculatorSources";
import { taxRulesVerifiedLabel, TAX_YEAR } from "../lib/taxRuleNotes";

/** Calculators with published worked test cases on /accuracy. */
const TESTED_PATHS = ["/job-offer-calculator", "/fixer-upper-calculator", "/closing-costs-calculator"];

/** Above this many sources the list starts closed. */
const LONG_LIST = 15;

function reviewedLabel(date: string = SOURCES_REVIEWED_ON): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

function SourceLink({ source, linkClass }: { source: SourceRef; linkClass: string }) {
  if (source.url.startsWith("/")) return <Link href={source.url} className={linkClass}>{source.label}</Link>;
  return <a href={source.url} target="_blank" rel="noopener noreferrer" className={linkClass}>{source.label}</a>;
}

/**
 * Tax year, review date, sources and known exclusions for one calculator, from src/lib/calculatorSources.ts.
 * Render it near the end of a calculator page. `tone="dark"` is for pages with a fixed dark background.
 */
export default function CalculatorSources({ path, tone = "light", info: given, feedbackPath }: { path: string; tone?: "light" | "dark"; info?: CalculatorInfo; feedbackPath?: string }) {
  const info = given ?? CALCULATOR_INFO[path];
  if (!info) return null;
  const box = tone === "dark"
    ? "border-white/10 bg-white/5 text-slate-300"
    : "border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400";
  const heading = tone === "dark" ? "text-white" : "text-slate-900 dark:text-slate-100";
  const linkClass = "underline underline-offset-2 hover:opacity-80";
  const sourceList = (
    <ul className="mt-1 list-disc space-y-1 pl-5">
      {info.sources.map((source, index) => (
        <li key={`${source.url}-${index}`}><SourceLink source={source} linkClass={linkClass} /></li>
      ))}
    </ul>
  );
  return (
    <>
    <section aria-label={`Sources and limits for the ${info.name}`} className={`mx-auto my-6 w-full max-w-5xl rounded-2xl border p-5 text-xs leading-5 sm:text-sm sm:leading-6 ${box}`}>
      <h2 className={`text-sm font-semibold sm:text-base ${heading}`}>Sources and limits</h2>
      <p className="mt-1">
        {info.taxDriven
          ? <>Tax figures come from IRS and state government publications ({TAX_YEAR} rules, checked {taxRulesVerifiedLabel()}). </>
          : null}
        Written and maintained by Relocation By Numbers. Sources and limits reviewed {reviewedLabel(info.reviewedOn)}. Found a mistake? Tell us in the feedback box below.{" "}
        <Link href="/methodology" className={linkClass}>Full methodology</Link>
        {TESTED_PATHS.includes(path) && <>{" "}· <Link href="/accuracy" className={linkClass}>Test cases and corrections</Link></>}
      </p>

      {info.sources.length > 0 && (info.sources.length > LONG_LIST ? (
        // A long list stays one tap away, so it does not bury the notes and limits below it.
        <details className="mt-3">
          <summary className={`cursor-pointer py-0.5 font-medium ${heading}`}>Sources ({info.sources.length})</summary>
          {sourceList}
        </details>
      ) : (
        <>
          <h3 className={`mt-3 font-medium ${heading}`}>Sources</h3>
          {sourceList}
        </>
      ))}

      {info.notes && info.notes.length > 0 && (
        <div className="mt-3 space-y-1">
          {info.notes.map((note) => <p key={note}>{note}</p>)}
        </div>
      )}

      <h3 className={`mt-3 font-medium ${heading}`}>Not included</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {info.exclusions.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </section>
    <FeedbackBox path={feedbackPath ?? path} name={info.name} tone={tone} />
    </>
  );
}
