import type { Metadata } from "next";
import Script from "next/script";
import Link from "next/link";
import FixerUpperCalculator from "@/components/FixerUpperCalculator";
import CalculatorSources from "@/components/CalculatorSources";
import WorkedExampleCard from "@/components/WorkedExampleCard";
import { fixerExample } from "@/lib/workedExamples";

const SITE_URL = "https://www.relocationbynumbers.com";
const PAGE_PATH = "/fixer-upper-calculator";
const CANONICAL = `${SITE_URL}${PAGE_PATH}`;
const TITLE = "Fixer Upper Calculator, Renovation Cost Calculator and Max Offer";
const DESCRIPTION =
  "Free fixer upper calculator and renovation cost calculator for a home anywhere in the U.S. See the all-in cost, your profit or the value you add, the break-even price and the most you should offer.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "fixer upper calculator",
    "renovation cost calculator",
    "house flip calculator",
    "maximum offer calculator",
    "70 percent rule calculator",
    "after repair value calculator",
  ],
  alternates: { canonical: CANONICAL },
  openGraph: { type: "website", url: CANONICAL, siteName: "Relocation by Numbers", title: TITLE, description: DESCRIPTION, locale: "en_US" },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION, site: "@relocationbynumbers" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" } },
};

const FAQ_ITEMS = [
  {
    q: "How much should I offer on a fixer upper?",
    a: "Start from what the home will be worth after the work, subtract the costs of selling it, divide by one plus your target profit, then subtract closing costs, renovation with a contingency, holding costs and financing. This calculator does that algebra for you, including costs that grow with the price.",
  },
  {
    q: "What is the 70% rule?",
    a: "It is a rule of thumb used by house flippers: pay no more than 70% of the after-repair value, minus the renovation cost. It is quick but rough, because it ignores your actual closing, holding, financing and selling costs. Use it as a sanity check next to the full calculation.",
  },
  {
    q: "How do I estimate the renovation cost?",
    a: "Choose By square foot, enter the living area and a price per square foot from a contractor who has seen the home, then add work that price does not cover, such as a basement, garage, structural repairs or permits. Picking the condition suggests a contingency. You can also open a table of what homeowners reported spending on common projects in the 2023 American Housing Survey, nationally and for some states and metro areas. Those figures include small jobs and are not quotes. The site does not publish local construction prices.",
  },
  {
    q: "How big should my renovation contingency be?",
    a: "15% of the budget is a common planning figure, and many people use more for older homes, structural work or properties they could not inspect. The right number depends on the home, so get an inspection and contractor bids before you rely on any of them.",
  },
  {
    q: "What costs do people forget on a fixer upper?",
    a: "Holding costs while the work runs, such as property tax, insurance and utilities; loan points and interest; a buyer's premium at auction; permits and design; and the cost of selling, including broker fees and transfer taxes. Delays add to every monthly cost.",
  },
  {
    q: "Can I use this if I plan to live in the house?",
    a: "Yes. Choose Live in it. The calculator leaves out selling costs, shows how the finished value compares with the total cost and the equity you would hold when the work is done, counts rent you pay elsewhere in the meantime and compares the total with buying a comparable move-in-ready home.",
  },
  {
    q: "Can I use it for a rental?",
    a: "Choose Rent it out and enter the expected rent. You see operating income, the payment on a new long-term loan, monthly cash flow, the cash left in the property and the rent needed to break even. Income tax and price changes are not included.",
  },
];

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Fixer-Upper Calculator",
  url: CANONICAL,
  description: DESCRIPTION,
  applicationCategory: "FinanceApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "All-in cost including closing, renovation, contingency, holding and financing",
    "Break-even purchase price and maximum offer for a target profit",
    "Works for any U.S. location, with typical property tax by state",
    "New York City transfer taxes filled in",
    "Sensitivity table across purchase price and renovation overruns",
    "Downside scenarios and the cash needed to finish, with a reserve",
    "Comparison with buying a move-in-ready home",
    "Rental cash flow and break-even rent",
    "PDF and CSV export, shareable links",
  ],
  author: { "@type": "Organization", name: "Relocation by Numbers", url: SITE_URL },
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Calculators", item: `${SITE_URL}/explore` },
    { "@type": "ListItem", position: 3, name: "Fixer-Upper Calculator", item: CANONICAL },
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
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">Fixer-Upper Calculator</h1>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">
              If you buy a house that needs work, what will it really cost, and what is the most you should pay? Add the price, the renovation
              and the months it takes to see your all-in cost, break-even price and maximum offer.
            </p>
            <p className="mx-auto mt-2 max-w-xl text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
              Works for a house anywhere in the U.S. No account or sign-up required. The math runs in your browser; the project figures are kept in the page address so you can share a scenario. The cash you have is not.
            </p>
            <div className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              <Link href="/methodology" className="font-medium text-slate-700 underline underline-offset-4 hover:no-underline dark:text-slate-300">See methodology</Link>
              <span className="mx-2" aria-hidden="true">·</span>
              Planning estimates only. Results depend on your inputs and assumptions.
            </div>
          </div>
        </header>

        <section className="mx-auto max-w-5xl space-y-10 px-4 pb-12 sm:px-6">
          <FixerUpperCalculator />

          <WorkedExampleCard example={fixerExample()} />

          <section aria-labelledby="how-heading" className="rounded-2xl bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.10)] ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <h2 id="how-heading" className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white sm:text-xl">How it works</h2>
                <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300 sm:text-base">
                  <p>
                    The calculator adds everything it takes to get from the purchase to a finished home: the price, your closing costs, any
                    auction premium, the renovation with a contingency, the monthly costs of holding the property while the work runs, and the
                    points and interest on a loan.
                  </p>
                  <p>
                    It then compares that total with the after-repair value. If you sell, broker fees and transfer taxes come out first. Because
                    some costs grow with the price you pay, the break-even price and maximum offer are solved exactly rather than estimated.
                  </p>
                  <p>
                    The same math is then run with overruns, delays, a lower finished value and, with a loan, a higher rate, to show the cash
                    you would need and what you stand to lose.
                  </p>
                </div>

                <blockquote className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  <p className="font-semibold text-slate-900 dark:text-white">The fixer-upper formulas</p>
                  <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">All-in cost</strong> = purchase price + closing costs + auction premium + renovation × (1 + contingency) + holding costs + financing costs</p>
                  <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Holding costs</strong> = months × (property tax + insurance + utilities + any rent you pay elsewhere while the work runs)</p>
                  <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Profit</strong> = after-repair value − selling costs − all-in cost</p>
                  <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Maximum offer</strong> = (after-repair value − selling costs) ÷ (1 + target profit) − closing costs − renovation with contingency − holding costs − financing costs</p>
                  <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Break-even price</strong> = the maximum offer with a target profit of 0</p>
                  <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Value less total cost</strong> (if you keep it) = after-repair value − all-in cost</p>
                  <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Your equity</strong> = after-repair value − loan still owed</p>
                  <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Peak cash</strong> (financed renovation) = the largest running total, month by month, of what you pay out less the draws the lender has paid back</p>
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    When closing costs, a premium or loan costs scale with the price, they are moved into the divisor, so the answer stays exact. If you
                    live in the home or rent it out there are no selling costs.
                  </p>
                </blockquote>
              </div>
              <div className="rounded-2xl border border-cyan-200/70 bg-cyan-50 p-5 dark:border-cyan-900/60 dark:bg-cyan-950/30">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Good to know</h3>
                <div className="mt-4 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                  <p>Target profit is measured as a share of total project cost, and the annualized return spreads it over your holding period.</p>
                  <p>The after-repair value drives everything. Check it against recent sales of similar renovated homes, not asking prices.</p>
                  <p>Months matter: a longer job adds holding costs and interest, and lowers the annualized return.</p>
                  <p>Income tax on a profit, including short-term capital gains, is not included.</p>
                </div>
                <div className="mt-5 space-y-2">
                  {["No account or sign-up required", "Exact break-even and maximum offer", "Shareable, exportable results"].map((t) => (
                    <div key={t} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400"><span className="mt-0.5 flex-shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true">✓</span><span>{t}</span></div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section aria-labelledby="disclaimer-heading" role="note" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
            <h2 id="disclaimer-heading" className="font-semibold">Before you make an offer</h2>
            <p className="mt-2">
              These are planning estimates only, not financial, legal or construction advice. Get contractor bids and a professional inspection
              before you commit. Foreclosure and auction purchases are often sold as-is, sometimes with no inspection, and may carry liens, back
              taxes or occupants; have an attorney check the title.
            </p>
          </section>

          <section aria-labelledby="faq-heading">
            <h2 id="faq-heading" className="mb-5 text-lg font-semibold tracking-tight text-slate-900 dark:text-white sm:text-xl">Frequently asked questions</h2>
            <div className="space-y-3">
              {FAQ_ITEMS.map(({ q, a }) => (
                <details key={q} className="group rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold text-slate-900 dark:text-white">
                    {q}
                    <span className="flex-shrink-0 text-slate-500 transition-transform group-open:rotate-45 dark:text-slate-400 select-none">+</span>
                  </summary>
                  <div className="border-t border-slate-100 px-5 pb-4 pt-3 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">{a}</div>
                </details>
              ))}
            </div>
          </section>

          <section aria-labelledby="crosssell-heading" className="rounded-2xl border border-cyan-200/60 bg-cyan-50 p-5 dark:border-cyan-900/40 dark:bg-cyan-950/20">
            <h2 id="crosssell-heading" className="text-sm font-semibold text-slate-900 dark:text-white">Keep planning your purchase</h2>
            <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">Check the monthly payment, or compare owning with renting.</p>
            <nav aria-label="Related calculators" className="mt-3 flex flex-wrap gap-3">
              {[
                { label: "Mortgage Calculator", href: "/mortgage-calculator" },
                { label: "Rent vs. Buy", href: "/rent-vs-buy-calculator" },
                { label: "Housing Affordability", href: "/housing-affordability-calculator" },
                { label: "Compare Cities", href: "/compare-cities" },
              ].map(({ label, href }, i) => (
                <Link key={href} href={href} className={`inline-flex items-center rounded-xl px-4 py-2 text-sm font-semibold transition ${i === 0 ? "bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"}`}>{label}</Link>
              ))}
            </nav>
          </section>
        </section>

        <CalculatorSources path="/fixer-upper-calculator" />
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
