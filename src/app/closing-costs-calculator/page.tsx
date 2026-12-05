import type { Metadata } from "next";
import Script from "next/script";
import Link from "next/link";
import ClosingCostsCalculator from "@/components/ClosingCostsCalculator";
import CalculatorSources from "@/components/CalculatorSources";
import WorkedExampleCard from "@/components/WorkedExampleCard";
import { closingExample } from "@/lib/workedExamples";

const SITE_URL = "https://www.relocationbynumbers.com";
const PAGE_PATH = "/closing-costs-calculator";
const CANONICAL = `${SITE_URL}${PAGE_PATH}`;
const TITLE = "Closing Costs Calculator by State, Buyer and Seller";
const DESCRIPTION =
  "Free closing costs calculator for buyers and sellers. See the cash you need to buy or keep when you sell: transfer and recording taxes, the New York mansion tax, title insurance, lender fees and the total as a share of the price.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: ["closing costs calculator", "closing costs by state", "seller closing costs", "NYC closing costs calculator", "real estate transfer tax calculator"],
  alternates: { canonical: CANONICAL },
  openGraph: { type: "website", url: CANONICAL, siteName: "Relocation by Numbers", title: TITLE, description: DESCRIPTION, locale: "en_US" },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION, site: "@relocationbynumbers" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" } },
};

const FAQ_ITEMS = [
  { q: "How much are closing costs when buying a home?", a: "It depends mostly on the location and the loan. Lender fees, title insurance and recording fees apply almost everywhere, and some places add transfer or mortgage taxes that can be larger than all the fees together. Property tax and insurance collected in advance come on top." },
  { q: "What is cash to close?", a: "The money you still have to bring on closing day: your down payment, closing costs and prepaid items, plus or minus tax adjustments, less the earnest money you already paid and any seller or lender credits." },
  { q: "What does a seller pay at closing?", a: "Usually the real estate commission, any transfer tax the seller owes by law or custom, title and settlement fees, and sometimes an attorney. The mortgage payoff is not a closing cost, but it comes out of the sale price before you receive the rest." },
  { q: "How much should I have left after closing?", a: "There is no single rule. The calculator shows what your savings would cover after cash to close, moving and first repairs, in months of essential expenses, using under 3, 3 to 6 and 6 or more as a planning guide. Job stability, other debts and the age of the home all matter, and a lender may require reserves of its own." },
  { q: "How do I compare this with my Loan Estimate?", a: "Copy total closing costs, taxes and government fees, prepaids and initial escrow, and estimated cash to close into the check below the results. To compare two lenders, add the amount each form shows as paid in 5 years, for the same loan type, amount and rate lock." },
  { q: "Who pays the New York mansion tax?", a: "The buyer. New York State charges 1% on homes bought for $1 million or more, and New York City purchases of $2 million or more carry a further supplemental tax at graduated rates." },
  { q: "Why are transfer taxes blank for some states?", a: "A rate is filled in only after it has been checked against an official source. For other states, enter the rate your title company or closing agent quotes. Counties and cities can add their own." },
  { q: "Are these the figures I will see on my closing disclosure?", a: "No. The fees are planning estimates that you can replace. Your lender's Loan Estimate and Closing Disclosure and your title company's quote are the figures to rely on." },
];

const faqSchema = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ_ITEMS.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
const webAppSchema = {
  "@context": "https://schema.org", "@type": "WebApplication", name: "Closing Costs Calculator", url: CANONICAL, description: DESCRIPTION,
  applicationCategory: "FinanceApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: ["Buyer and seller estimates", "Transfer and mortgage taxes filled in for 42 states and Washington, D.C.", "New York mansion tax and New York City mortgage recording tax", "Editable fees and prepaid items", "Savings left after closing, down payment comparison and Loan Estimate check", "PDF and CSV export, shareable links"],
  author: { "@type": "Organization", name: "Relocation by Numbers", url: SITE_URL },
};
const breadcrumbSchema = {
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Calculators", item: `${SITE_URL}/explore` },
    { "@type": "ListItem", position: 3, name: "Closing Costs Calculator", item: CANONICAL },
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
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">Closing Costs Calculator by State</h1>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">How much cash do you need to buy, and how much do you keep when you sell? See taxes and fees line by line.</p>
            <p className="mx-auto mt-2 max-w-xl text-xs text-slate-500 dark:text-slate-400 sm:text-sm">No account or sign-up required. The math runs in your browser; the deal figures are kept in the page address so you can share a scenario. Savings, spending and Loan Estimate figures are not.</p>
            <div className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              <Link href="/methodology" className="font-medium text-slate-700 underline underline-offset-4 hover:no-underline dark:text-slate-300">See methodology</Link>
              <span className="mx-2" aria-hidden="true">·</span>
              Planning estimates only.
            </div>
          </div>
        </header>

        <section className="mx-auto max-w-5xl space-y-10 px-4 pb-12 sm:px-6">
          <ClosingCostsCalculator />

          <WorkedExampleCard example={closingExample()} />

          <section aria-labelledby="how-heading" className="rounded-2xl bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.10)] ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
            <h2 id="how-heading" className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white sm:text-xl">How it works</h2>
            <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300 sm:text-base">
              <p>Transfer and mortgage taxes are filled in for 42 states and Washington, D.C., with separate entries for places such as New York City, Chicago, Philadelphia, Pittsburgh, Miami-Dade and Northern Virginia. For Alaska, Idaho, Indiana, Kansas, Mississippi, New Mexico, Utah and Wyoming you enter the rate. Where part of a tax depends on the county or town, check the local field.</p>
              <p>Who pays some of these taxes is a matter of custom or contract, so you can change your share. Every fee is a planning estimate to replace with quotes, and property tax paid in advance uses the Census Bureau median rate for the place.</p>
              <p>For buyers, three optional checks follow the estimate: what your savings cover after closing and moving in, the cash needed at other down payments, and how the figures line up with a lender&apos;s Loan Estimate. Title quotes entered separately replace the percentage estimate, and a newly built home can carry builder fees and the seller&apos;s transfer taxes if your contract says so.</p>
            </div>
            <blockquote className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-white">The closing cost formulas</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Closing costs</strong> = transfer and recording taxes + fees</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Cash to close</strong> = down payment + closing costs + prepaids + adjustments − earnest money and fees already paid − seller and lender credits</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Interest at closing</strong> = loan × rate ÷ 365 × days from closing to the end of the month</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Left after closing</strong> = savings − cash to close − moving costs − immediate repairs and furnishing</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Months covered</strong> = left after closing ÷ essential monthly expenses</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Cash from a sale</strong> = sale price − closing costs − mortgage payoff</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Share of price</strong> = closing costs ÷ price</p>
            </blockquote>
          </section>

          <section aria-labelledby="disclaimer-heading" role="note" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
            <h2 id="disclaimer-heading" className="font-semibold">Before you sign</h2>
            <p className="mt-2">These are planning estimates, not a closing disclosure and not tax or legal advice. Exemptions, first-time buyer relief, new-construction contracts, co-ops and commercial property can change the result. Confirm the figures with your lender, title company or real estate attorney.</p>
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
            <h2 id="crosssell-heading" className="text-sm font-semibold text-slate-900 dark:text-white">Keep planning your purchase or sale</h2>
            <nav aria-label="Related calculators" className="mt-3 flex flex-wrap gap-3">
              {[
                { label: "Mortgage Calculator", href: "/mortgage-calculator" },
                { label: "Rent vs. Buy", href: "/rent-vs-buy-calculator" },
                { label: "Fixer-Upper", href: "/fixer-upper-calculator" },
                { label: "Moving Cost", href: "/moving-cost-calculator" },
              ].map(({ label, href }, i) => (
                <Link key={href} href={href} className={`inline-flex items-center rounded-xl px-4 py-2 text-sm font-semibold transition ${i === 0 ? "bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"}`}>{label}</Link>
              ))}
            </nav>
          </section>
        </section>

        <CalculatorSources path="/closing-costs-calculator" />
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
