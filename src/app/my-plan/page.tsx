import type { Metadata } from "next";
import Link from "next/link";
import RelocationPlanView from "@/components/RelocationPlanView";

export const metadata: Metadata = {
  title: "My Relocation Plan",
  description: "Your saved job offer, moving, home buying and fixer-upper results in one place.",
  // The page holds only what is in a visitor's own browser, so there is nothing for a search engine to list.
  robots: { index: false, follow: true },
};

export default function Page() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-white text-slate-900 dark:from-slate-950 dark:to-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">My Relocation Plan</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            Add a result from the job offer, moving cost, closing costs or fixer-upper calculator to see the cash and monthly change together. The plan is stored in this browser only; it is not sent to us and will not appear on another device.
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Planning estimates only. <Link href="/accuracy" className="underline underline-offset-4">How we test the calculators</Link>.</p>
        </header>
        <RelocationPlanView />
      </div>
    </main>
  );
}
