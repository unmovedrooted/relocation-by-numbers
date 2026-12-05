import type { Metadata } from "next";
import Script from "next/script";
import Link from "next/link";
import MovingCostCalculator from "@/components/MovingCostCalculator";
import CalculatorSources from "@/components/CalculatorSources";

const SITE_URL = "https://www.relocationbynumbers.com";
const PAGE_PATH = "/moving-cost-calculator";
const CANONICAL = `${SITE_URL}${PAGE_PATH}`;
const TITLE = "Moving Cost Calculator, Truck vs. Container vs. Movers";
const DESCRIPTION =
  "Free moving cost calculator. Compare a rental truck, a moving container and full-service movers side by side, and see the true cost of moving, including travel, double rent, deposits and time off work.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: ["moving cost calculator", "moving cost estimator", "cost to move out of state", "rental truck vs movers", "moving container cost", "long distance moving cost"],
  alternates: { canonical: CANONICAL },
  openGraph: { type: "website", url: CANONICAL, siteName: "Relocation by Numbers", title: TITLE, description: DESCRIPTION, locale: "en_US" },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION, site: "@relocationbynumbers" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" } },
};

const FAQ_ITEMS = [
  { q: "What does it cost to move from one city to another?", a: "It depends mostly on distance, how much you own and who does the work. This calculator estimates a rental truck, a moving container and full-service movers for your distance and home size, then adds travel, car costs, overlapping housing, fees and unpaid time off." },
  { q: "Is it cheaper to rent a truck or hire movers?", a: "A rental truck is usually the cheapest on paper and takes the most of your time. Containers often land in between. Compare the true cost, which counts unpaid days off and paid help, not only the price of the truck." },
  { q: "What moving costs do people forget?", a: "Paying for two homes at once, lease break fees, deposits at the new place, meals and lodging on the road, fuel for the truck and your own cars, storage, car shipping and unpaid time off." },
  { q: "How accurate are these estimates?", a: "Truck, container and mover prices are planning estimates set by this site, because no agency publishes them and company prices vary widely by date and route. Get two or three quotes and enter them; they replace the estimates." },
  { q: "Are moving expenses tax deductible?", a: "For most people, no. Federal law suspended the deduction and the tax-free treatment of employer moving reimbursements for most workers, with exceptions for members of the Armed Forces on a permanent change of station and, more recently, certain intelligence community employees." },
];

const faqSchema = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ_ITEMS.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
const webAppSchema = {
  "@context": "https://schema.org", "@type": "WebApplication", name: "Moving Cost Calculator", url: CANONICAL, description: DESCRIPTION,
  applicationCategory: "FinanceApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: ["Rental truck, container and full-service movers side by side", "True cost of moving including travel, overlapping housing and unpaid time off", "Enter your own quotes", "Sends the costs into the relocation calculator", "PDF and CSV export, shareable links"],
  author: { "@type": "Organization", name: "Relocation by Numbers", url: SITE_URL },
};
const breadcrumbSchema = {
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Calculators", item: `${SITE_URL}/explore` },
    { "@type": "ListItem", position: 3, name: "Moving Cost Calculator", item: CANONICAL },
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
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">Moving Cost Calculator</h1>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">
              What will it actually cost to move from one city to another? Compare a rental truck, a container and full-service movers, with the costs people forget.
            </p>
            <p className="mx-auto mt-2 max-w-xl text-xs text-slate-500 dark:text-slate-400 sm:text-sm">No account or sign-up required. Prices are planning estimates until you enter your own quotes.</p>
            <div className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              <Link href="/methodology" className="font-medium text-slate-700 underline underline-offset-4 hover:no-underline dark:text-slate-300">See methodology</Link>
              <span className="mx-2" aria-hidden="true">·</span>
              Planning estimates only, not a quote.
            </div>
          </div>
        </header>

        <section className="mx-auto max-w-5xl space-y-10 px-4 pb-12 sm:px-6">
          <MovingCostCalculator />

          <section aria-labelledby="how-heading" className="rounded-2xl bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.10)] ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
            <h2 id="how-heading" className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white sm:text-xl">How it works</h2>
            <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300 sm:text-base">
              <p>Pick two listed cities and the driving distance is estimated for you from their Census coordinates; replace it with the figure from a map. For each method the calculator estimates the move itself from your distance and home size. It then adds the same personal costs to all three: lodging and meals on the road, fuel for cars you drive, car shipping, months of paying for two homes, fees you will not get back and unpaid days off.</p>
              <p>Refundable deposits are kept out of the true cost and added to the cash you need to have ready.</p>
            </div>
            <blockquote className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-white">The moving cost formulas</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">True cost</strong> = the move itself + travel + car shipping + paying for two homes + fees + unpaid time off</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Cash to have ready</strong> = true cost − unpaid time off + refundable deposits</p>
              <p className="mt-3"><strong className="font-semibold text-slate-900 dark:text-white">Unpaid time off</strong> = yearly pay ÷ 260 working days × unpaid days</p>
            </blockquote>
          </section>

          <section aria-labelledby="disclaimer-heading" role="note" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
            <h2 id="disclaimer-heading" className="font-semibold">Before you book</h2>
            <p className="mt-2">These are planning estimates, not quotes. Get written estimates from more than one company, ask whether each is binding, and check an interstate mover&apos;s registration with the U.S. Department of Transportation before paying a deposit.</p>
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
                { label: "Relocation Calculator", href: "/" },
                { label: "Compare Cities", href: "/compare-cities" },
                { label: "Rent vs. Buy", href: "/rent-vs-buy-calculator" },
                { label: "Housing Affordability", href: "/housing-affordability-calculator" },
              ].map(({ label, href }, i) => (
                <Link key={href} href={href} className={`inline-flex items-center rounded-xl px-4 py-2 text-sm font-semibold transition ${i === 0 ? "bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"}`}>{label}</Link>
              ))}
            </nav>
          </section>
        </section>

        <CalculatorSources path="/moving-cost-calculator" />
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
