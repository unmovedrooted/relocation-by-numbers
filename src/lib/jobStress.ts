import { evaluateOffer, typicalRent, type Job, type OfferInputs } from "./jobOffer";

/**
 * "Is the new job still worth it?": the same comparison with things going worse for the offer. The sizes are the visitor's to set;
 * the starting figures are round numbers for trying the idea, not forecasts.
 */

export type StressSettings = Readonly<{
  /** Cut to the offer's expected bonus, percent. */
  bonusCutPct: number;
  /** Rise in the new home's monthly cost, percent. */
  housingRisePct: number;
  /** Fall in the offer's stock, percent. */
  stockFallPct: number;
  /** Months without pay in the first year if the new job stops; 0 leaves the test out. */
  monthsWithoutPay: number;
}>;

export const DEFAULT_STRESS: StressSettings = { bonusCutPct: 50, housingRisePct: 10, stockFallPct: 25, monthsWithoutPay: 0 };

const within = (v: number, max: number) => (Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0);

export type StressRow = Readonly<{
  key: "expected" | "bonus" | "housing" | "stock" | "combined" | "health" | "gap";
  label: string;
  /** Offer minus current for a year. */
  yearly: number;
  /** Offer minus current in money to spend each month. */
  monthly: number;
  firstYear: number;
}>;

const cutBonus = (job: Job, pct: number): Job => ({ ...job, bonusPayoutPct: (job.bonusPayoutPct ?? 100) * (1 - within(pct, 100) / 100) });
const raiseHousing = (job: Job, pct: number): Job => ({ ...job, housingMonthly: (job.housingMonthly ?? typicalRent(job.state, job.cityId)) * (1 + within(pct, 500) / 100) });
const cutStock = (job: Job, pct: number): Job => {
  const keep = 1 - within(pct, 100) / 100;
  return { ...job, stockAnnual: (job.stockAnnual ?? 0) * keep, stockSchedule: job.stockSchedule?.map((v) => v * keep) };
};

export const hasBonus = (job: Job) => job.bonus > 0 && (job.bonusPayoutPct ?? 100) > 0;
export const hasStock = (job: Job) => (job.stockAnnual ?? 0) > 0 || (job.stockSchedule?.some((v) => v > 0) ?? false);
/** A bad health year can only be compared when both plans' maximums are known. */
export const canTestHealth = (i: OfferInputs) => i.current.outOfPocketMax !== undefined && i.offer.outOfPocketMax !== undefined;

export function stressTest(i: OfferInputs, s: StressSettings): StressRow[] {
  const row = (key: StressRow["key"], label: string, inputs: OfferInputs): StressRow => {
    const r = evaluateOffer(inputs);
    return { key, label, yearly: r.yearlyDifference, monthly: r.spendableDifference / 12, firstYear: r.firstYearDifference };
  };
  const withOffer = (offer: Job): OfferInputs => ({ ...i, offer });
  const bonus = within(s.bonusCutPct, 100);
  const housing = within(s.housingRisePct, 500);
  const stock = within(s.stockFallPct, 100);
  const rows = [row("expected", "As entered", i)];
  const parts: ((job: Job) => Job)[] = [];
  if (hasBonus(i.offer) && bonus > 0) {
    parts.push((j) => cutBonus(j, bonus));
    rows.push(row("bonus", `New bonus ${bonus}% lower`, withOffer(cutBonus(i.offer, bonus))));
  }
  if (housing > 0) {
    parts.push((j) => raiseHousing(j, housing));
    rows.push(row("housing", `New housing ${housing}% higher`, withOffer(raiseHousing(i.offer, housing))));
  }
  if (hasStock(i.offer) && stock > 0) {
    parts.push((j) => cutStock(j, stock));
    rows.push(row("stock", `New company stock ${stock}% lower`, withOffer(cutStock(i.offer, stock))));
  }
  if (parts.length > 1) rows.push(row("combined", "All of the above together", withOffer(parts.reduce((job, f) => f(job), i.offer))));
  if (canTestHealth(i)) {
    rows.push(row("health", "A bad health year under either plan", { ...i, current: { ...i.current, medicalAnnual: i.current.outOfPocketMax }, offer: { ...i.offer, medicalAnnual: i.offer.outOfPocketMax } }));
  }
  const gap = within(Math.round(s.monthsWithoutPay), 12);
  if (gap > 0) {
    // Salary, bonus and stock for the months worked only; living costs and premiums carry on, and unemployment benefits are not counted.
    const worked = (12 - gap) / 12;
    const offer: Job = { ...cutStock(i.offer, (gap / 12) * 100), salary: i.offer.salary * worked, bonus: i.offer.bonus * worked };
    rows.push(row("gap", `${gap} ${gap === 1 ? "month" : "months"} without the new pay`, withOffer(offer)));
  }
  return rows;
}
