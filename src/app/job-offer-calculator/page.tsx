import type { Metadata } from "next";
import Script from "next/script";
import Link from "next/link";
import JobOfferCalculator from "@/components/JobOfferCalculator";
import CalculatorSources from "@/components/CalculatorSources";
import WorkedExampleCard from "@/components/WorkedExampleCard";
import { jobExample } from "@/lib/workedExamples";

const SITE_URL = "https://www.relocationbynumbers.com";
const PAGE_PATH = "/job-offer-calculator";
const CANONICAL = `${SITE_URL}${PAGE_PATH}`;
const TITLE = "Job Offer Relocation Calculator, Is the Move Worth It?";
const DESCRIPTION =
  "Free job offer relocation calculator. Compare your job with an out-of-state offer after taxes, health premiums, 401(k) match and cost of living, see the relocation package after tax, the raise you need and the clawback risk.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: ["job offer relocation calculator", "compare job offers in different states", "relocation package after tax", "signing bonus clawback", "salary needed to relocate"],
  alternates: { canonical: CANONICAL },
  openGraph: { type: "website", url: CANONICAL, siteName: "Relocation by Numbers", title: TITLE, description: DESCRIPTION, locale: "en_US" },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION, site: "@relocationbynumbers" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" } },
};

const FAQ_ITEMS = [
  { q: "Is an out-of-state job offer worth moving for?", a: "Compare whole packages, not salaries: take-home pay after federal, state and local taxes, health premiums, retirement match, and what housing and everything else cost in each place. Then add the one-time money and subtract what the move costs you." },
  { q: "Why are there two break-even salaries?", a: "One salary makes the offer worth the same in total, counting retirement money and stock. The other leaves you the same money to spend. An offer with a richer retirement match can beat your job in total and still leave less each month." },
  { q: "Is a relocation package taxable?", a: "For most employees, yes: moving reimbursements are treated as pay. The main exceptions are Armed Forces members moving on a permanent change of station and, more recently, certain intelligence community employees. Some employers add extra pay to cover the tax, called a gross-up." },
  { q: "What is a signing bonus clawback?", a: "An agreement to pay back a signing bonus or relocation money if you leave before a set date. Some require all of it, others a share for the months left. You often repay the amount before tax, which is more than you actually received." },
  { q: "How much of a raise do I need to relocate?", a: "Enough that the new job is worth at least as much each year after taxes, premiums and living costs. The calculator solves for that salary, which can be higher or lower than your current pay depending on where you are going." },
  { q: "Is the new job still worth it if things go worse?", a: "The stress test repeats the comparison with a smaller bonus, dearer housing and lower company stock, one at a time and together, plus a bad health year or months without pay if you enter them. You set the sizes. It shows which of those would put the offer behind your job now." },
  { q: "Can I compare three or more offers?", a: "Yes. Keep the offer on screen, change the offer card to the next one, and each is compared with your job now. Up to four kept offers stay in your browser." },
  { q: "What does this calculator leave out?", a: "Changes in share price, investment growth, working in one state while living in another, part-year moves, and how the work and the place suit you. Stock, other employer retirement money, medical and commuting costs and a change in a partner's pay can be entered as optional details." },
];

const faqSchema = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ_ITEMS.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
const webAppSchema = {
  "@context": "https://schema.org", "@type": "WebApplication", name: "Job Offer Relocation Calculator", url: CANONICAL, description: DESCRIPTION,
  applicationCategory: "FinanceApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: ["Two whole offers compared after taxes and cost of living", "Spendable money kept apart from retirement savings and stock", "One, three, five and ten year view", "Relocation package and signing bonus after tax", "Raise needed to break even", "Clawback repayment if you leave early", "Stress test and side-by-side offers", "PDF and CSV export, shareable links"],
  author: { "@type": "Organization", name: "Relocation by Numbers", url: SITE_URL },
};
const breadcrumbSchema = {
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Calculators", item: `${SITE_URL}/explore` },
    { "@type": "ListItem", position: 3, name: "Job Offer Relocation Calculator", item: CANONICAL },
  ],
};

export default function Page() {
  return (
    <>
      <Script id="sd-webapp" type="application/ld+json" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <Script id="sd-faq" type="application/ld+json" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <Script id="sd-breadcrumb" type="application/ld+json" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />

      <main className="min-h-screen bg-gradient-to-b from-slate-50 to-white text-slate-900 dark:from-slate-950 dark:to-slate-900 dark:text-slate-100">
        <header className="py-5 text-center">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">Job Offer Relocation Calculator</h1>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">Is this out-of-state offer actually worth moving for? Compare both packages after taxes and cost of living, then see the break-even raise and the risk of leaving early.</p>
            <p className="mx-auto mt-2 max-w-xl text-xs text-slate-500 dark:text-slate-400 sm:text-sm">No account or sign-up required. The math runs in your browser; your numbers are kept in the page address so you can share a scenario.</p>
            <div className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              <Link href="/methodology" className="font-medium text-slate-700 underline underline-offset-4 hover:no-underline dark:text-slate-300">See methodology</Link>
              <span className="mx-2" aria-hidden="true">·</span>
              Planning estimates only.
            </div>
          </div>
        </header>

        <section className="mx-auto max-w-5xl space-y-10 px-4 pb-12 sm:px-6">
          <JobOfferCalculator />

          <WorkedExampleCard example={jobExample()} />

          <section aria-labelledby="how-heading" className="rounded-2xl bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.10)] ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
            <h2 id="how-heading" className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white sm:text-xl">How it works</h2>
            <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300 sm:text-base">
              <p>Each job is taxed where you would live, with the same tax engine as the site&apos;s paycheck calculator. Health premiums come out before tax, and your 401(k) contribution and the employer match count toward the value of the job.</p>
              <p>Choose a state and then a city, or elsewhere in the state. Housing starts from the Census median rent for that place, and your other spending is scaled by the two places&apos; price levels. Replace either with your own figures.</p>
              <p>A stress test shows the same comparison with the offer&apos;s bonus, housing and stock turned against you, and you can keep several offers to see them side by side. Stock that vests unevenly can be entered year by year.</p>
            </div>
            <blockquote className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-white">The job offer formulas</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Money to spend</strong> = take-home pay − housing, other spending, medical and commuting costs</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Yearly value</strong> = money to spend + your 401(k) contribution + employer retirement and HSA money + stock after tax</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">First year</strong> = the first year&apos;s difference in yearly value + signing bonus and relocation after tax − your moving cost, anything you give up by leaving and any new match not yet yours</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Months to earn back the move</strong> = moving cost and money given up, less the one-time money ÷ the extra money you would have to spend each month, at this year&apos;s figures</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Break-even salaries</strong> = the offer salary at which the yearly values are equal, and the one at which the money to spend is equal</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Uneven stock</strong> = the four-year average in the yearly value, and each year&apos;s own amount in the first year and the years ahead</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Stock after year four</strong> = with a yearly schedule, the typical-year figure, which counts as nothing if left blank. Without a schedule, the typical-year figure in every year</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Lower stock in the stress test</strong> = every year&apos;s stock reduced by the same share, with the tax on it figured again</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Prorated clawback</strong> = amount covered × months remaining ÷ clawback period</p>
            </blockquote>
          </section>

          <section aria-labelledby="disclaimer-heading" role="note" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
            <h2 id="disclaimer-heading" className="font-semibold">Before you accept</h2>
            <p className="mt-2">These are planning estimates, not tax, legal or financial advice. Read the offer letter and any repayment agreement carefully, and confirm the tax treatment with a CPA or enrolled agent.</p>
          </section>

          <section aria-labelledby="faq-heading">
            <h2 id="faq-heading" className="mb-5 text-lg font-semibold tracking-tight text-slate-900 dark:text-white sm:text-xl">Frequently asked questions</h2>
            <div className="space-y-3">
              {FAQ_ITEMS.map(({ q, a }) => (
                <details key={q} className="group rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold text-slate-900 dark:text-white">{q}<span className="flex-shrink-0 text-slate-500 transition-transform group-open:rotate-45 dark:text-slate-400 select-none">+</span></summary>
                  <div className="border-t border-slate-100 px-5 pb-4 pt-3 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">{a}</div>
                </details>
              ))}
            </div>
          </section>

          <section aria-labelledby="crosssell-heading" className="rounded-2xl border border-cyan-200/60 bg-cyan-50 p-5 dark:border-cyan-900/40 dark:bg-cyan-950/20">
            <h2 id="crosssell-heading" className="text-sm font-semibold text-slate-900 dark:text-white">Keep planning your move</h2>
            <nav aria-label="Related calculators" className="mt-3 flex flex-wrap gap-3">
              {[
                { label: "Moving Cost", href: "/moving-cost-calculator" },
                { label: "Relocation Calculator", href: "/" },
                { label: "Compare Cities", href: "/compare-cities" },
                { label: "Paycheck Calculator", href: "/paycheck-calculator" },
              ].map(({ label, href }, i) => (
                <Link key={href} href={href} className={`inline-flex items-center rounded-xl px-4 py-2 text-sm font-semibold transition ${i === 0 ? "bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"}`}>{label}</Link>
              ))}
            </nav>
          </section>
        </section>

        <CalculatorSources path="/job-offer-calculator" />
        <footer className="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500 dark:text-slate-400">
              <Link href="/about" className="transition hover:text-slate-900 dark:hover:text-white">About</Link>
              <span aria-hidden="true">•</span>
              <Link href="/disclaimer" className="transition hover:text-slate-900 dark:hover:text-white">Disclaimer</Link>
              <span aria-hidden="true">•</span>
              <Link href="/privacy" className="transition hover:text-slate-900 dark:hover:text-white">Privacy</Link>
              <span aria-hidden="true">•</span>
              <Link href="/terms" className="transition hover:text-slate-900 dark:hover:text-white">Terms</Link>
              <span aria-hidden="true">•</span>
              <Link href="/methodology" className="transition hover:text-slate-900 dark:hover:text-white">Methodology</Link>
            </div>
          </div>
        </footer>
      </main>
    </>
  );
}
