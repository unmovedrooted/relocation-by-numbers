import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Learn how Relocation by Numbers handles calculator inputs, shared URLs, analytics, advertising, and optional AI-generated FIRE reports.",
  alternates: {
    canonical: "https://www.relocationbynumbers.com/privacy",
  },
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <header className="max-w-3xl">
        <h1 className="mb-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-4xl">
          Privacy Policy
        </h1>

        <p className="text-base leading-7 text-slate-700 dark:text-slate-300">
          Relocation By Numbers respects your privacy. This page explains what
          information may be collected when you use the site, what is not stored,
          and how calculator inputs are generally handled.
        </p>
      </header>

      <section className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Calculator inputs
        </h2>

        <div className="mt-4 space-y-4 text-base leading-7 text-slate-700 dark:text-slate-300">
          <p>
            The calculator tools on Relocation By Numbers are designed primarily
            to run in your browser. In general, calculator inputs are used to
            generate planning estimates on the page and are not stored as personal
            financial records on our servers.
          </p>

          <p>
            This means information you enter into calculators such as income,
            expenses, housing costs, savings assumptions, and relocation scenarios
            is typically processed locally in your browser session for calculation
            and display purposes.
          </p>

          <p>
            Relocation By Numbers does not intentionally collect or store sensitive
            personal financial profiles through normal calculator use.
          </p>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          AI-generated FIRE reports
        </h2>

        <div className="mt-4 space-y-4 text-base leading-7 text-slate-700 dark:text-slate-300">
          <p>
            <strong>The AI-generated FIRE report is not currently offered, so no calculator values are sent to an AI provider.</strong>{" "}
            The rest of this section describes what would happen if the feature is turned on again.
          </p>
          <p>
            The optional personalized FIRE report is different from the calculators
            that run only in your browser. The report is generated only after you
            select the generate button.
          </p>
          <p>
            At that time, the site sends the financial assumptions needed to produce
            the report to our AI provider. These may include age, state, filing status,
            income, spending, savings rate, projected FIRE age, withdrawal assumptions,
            return and inflation assumptions, yearly contributions, the calculator
            you used (standard, Lean, Coast or Barista FIRE) with its settings such as
            the Coast age or expected part-time income, and balances by account type. The information is used to create the report
            you requested.
          </p>
          <p>
            Do not use the report feature if you do not want those selected values
            transmitted to the AI provider. Avoid entering names, account numbers,
            addresses, or other identifying information; the report does not require them.
            The provider handles transmitted data under its own terms and data practices.
          </p>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Feedback box
        </h2>

        <div className="mt-4 space-y-4 text-base leading-7 text-slate-700 dark:text-slate-300">
          <p>
            Calculator pages have a short &ldquo;Was this helpful? What&apos;s missing?&rdquo; box. If you send it, we
            receive the page it was sent from, your yes or no answer, and any message you type. We do not ask for your
            email address and we do not send your calculator inputs. Please do not put names, account numbers or other
            personal details in the message. We use feedback to decide what to fix or add.
          </p>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Analytics and usage data
        </h2>

        <div className="mt-4 space-y-4 text-base leading-7 text-slate-700 dark:text-slate-300">
          <p>
            Like most websites, Relocation By Numbers may use analytics tools to
            understand general site traffic and improve the user experience. This
            can include information such as page views, device type, browser type,
            approximate location, referring pages, and general on-site behavior.
          </p>

          <p>
            This type of data is generally used in aggregate to understand how the
            site is performing and which tools or pages are most useful. It is not
            intended to build detailed personal financial profiles from calculator use.
          </p>

          <p>
            To see where visitors get stuck, the site counts a few anonymous events on calculator pages: that a visitor started, made a first edit,
            saw a result after editing, or followed a &ldquo;where to go next&rdquo; link. Each event records only the page it happened on. It never
            includes what you typed, the numbers or cities you chose, or the address with its query string, and nothing is sent if your browser
            is set to Do Not Track.
          </p>

          <p>
            Calculators keep many of your inputs, such as income and home prices, in the page address so you can share a scenario. Savings,
            account balances and net worth are kept out of it, as are the monthly expense and Loan Estimate figures in the Closing Costs
            Calculator and the cash you have in the Fixer-Upper Calculator. An older link or bookmark that still carries a savings figure is
            read once, then the address is rewritten without it. The Complete Retirement Plan is different: its Share and Save buttons write
            the whole scenario, balances included, into the part of the link after the # sign.
            Before the site gives a page address to Google Analytics, it keeps only the page path and any campaign tags. This does not change
            what advertising providers or other third parties may read under their own policies.
          </p>

          <p>
            Calculations run in your browser, and nothing is saved to an account. The page address is different: when you open, reload or
            follow a link that carries your inputs, your browser requests that address from our web host, which may record it in its
            server logs. Your browser history also keeps it.
          </p>

          <p>
            If you add results to My Relocation Plan, save a scenario or keep a job offer to compare, they are stored in this browser&apos;s own
            storage until you remove them or clear your browser data. A saved scenario includes its savings and balance figures. While a tab
            is open, the browser also keeps those figures with the page in its history, so reloading or going back does not lose them.
          </p>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Cookies and similar technologies
        </h2>

        <div className="mt-4 space-y-4 text-base leading-7 text-slate-700 dark:text-slate-300">
          <p>
            The site may use cookies or similar technologies for analytics,
            site functionality, performance measurement, and advertising support.
          </p>

          <p>
            Cookies may help remember settings, understand traffic patterns,
            measure page performance, and support third-party services used on
            the site.
          </p>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Advertising and third-party services
        </h2>

        <div className="mt-4 space-y-4 text-base leading-7 text-slate-700 dark:text-slate-300">
          <p>
            Relocation By Numbers may display advertisements and may use third-party
            services for analytics, advertising, or site functionality. These third
            parties may use cookies or similar technologies subject to their own
            privacy policies and data practices.
          </p>

          <p>
            If ads are shown on the site, advertising providers may collect limited
            technical or usage data needed to deliver, measure, or personalize ads
            in accordance with their own policies and applicable platform settings.
          </p>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Shared links and URLs
        </h2>

        <div className="mt-4 space-y-4 text-base leading-7 text-slate-700 dark:text-slate-300">
          <p>
            Some tools on the site may support shareable links or URL-based scenarios.
            When that happens, values used to recreate a scenario may appear in the URL.
          </p>

          <p>
            You should avoid sharing links that contain private financial assumptions
            unless you are comfortable with that information being visible to whoever
            receives the link.
          </p>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Data security and limitations
        </h2>

        <div className="mt-4 space-y-4 text-base leading-7 text-slate-700 dark:text-slate-300">
          <p>
            Reasonable efforts are made to keep the site secure, but no website or
            online service can guarantee absolute security.
          </p>

          <p>
            Because calculators are intended for planning use, you should avoid entering
            highly sensitive personal information that is not necessary for scenario testing.
          </p>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Changes to this policy
        </h2>

        <p className="mt-4 text-base leading-7 text-slate-700 dark:text-slate-300">
          This privacy policy may be updated from time to time as the site, tools,
          analytics, or advertising setup evolves.
        </p>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-6">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Related pages
        </h2>

        <p className="mt-4 text-base leading-7 text-slate-700 dark:text-slate-300">
          You may also want to review the{" "}
          <Link
            href="/disclaimer"
            className="font-medium text-slate-900 dark:text-slate-100 underline underline-offset-4 hover:no-underline"
          >
            disclaimer
          </Link>{" "}
          and{" "}
          <Link
            href="/methodology"
            className="font-medium text-slate-900 dark:text-slate-100 underline underline-offset-4 hover:no-underline"
          >
            methodology
          </Link>{" "}
          pages.
        </p>
      </section>
    </main>
  );
}
