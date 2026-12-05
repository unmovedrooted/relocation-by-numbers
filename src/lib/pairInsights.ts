import type { PairReport } from "./pairReport";

const usd = (n: number) => `$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
const lessMore = (n: number) => (n < 0 ? "less" : "more");

/**
 * A few plain sentences about this particular move, written from the computed report: which tax line drives the gap, what rent does to it,
 * whether the direction holds across salaries, how owning compares with renting in each city, and where price level and rent disagree.
 * Every sentence depends on the pair's own numbers, so two pages never read alike.
 */
export function pairInsights(r: PairReport): string[] {
  const out: string[] = [];
  const { from: f, to: t } = r.taxAtHeadline;
  const h = r.headline;
  const salary = usd(h.salary);

  // 1. Which tax line differs most.
  const lines: Array<[string, number]> = [
    ["federal income tax", t.federal - f.federal],
    ["Social Security and Medicare", t.fica - f.fica],
    ["state income tax", t.state - f.state],
    ["city income tax", t.local - f.local],
    ["state payroll programs", t.statePayroll - f.statePayroll],
  ];
  const [label, delta] = [...lines].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  if (Math.abs(delta) >= 100) {
    const noStateTaxPlace = f.state === 0 && t.state > 0 ? r.fromName : t.state === 0 && f.state > 0 ? r.toName : null;
    out.push(
      `On ${salary}, the biggest difference in tax is ${label}: ${usd(delta)} a year ${lessMore(delta)} in ${r.toName} than in ${r.fromName}.` +
        (noStateTaxPlace ? ` There is no state income tax on wages in ${noStateTaxPlace}.` : "")
    );
  } else {
    out.push(`On ${salary}, income and payroll tax are almost the same in ${r.fromName} and ${r.toName}, so the move is decided by prices and housing, not by tax.`);
  }

  // 2. What rent does to the take-home change.
  const [rentFrom, rentTo] = r.budget.rentYear;
  if (rentFrom !== null && rentTo !== null) {
    const rentChange = rentTo - rentFrom;
    const kept = h.takeHomeChange - rentChange;
    // Say which side wins only when pay and rent pull in opposite directions.
    const why =
      h.takeHomeChange > 0 && rentChange > 0
        ? kept >= 0 ? ", because the gain in pay is larger than the extra rent." : ", because the extra rent more than erases the gain in pay."
        : h.takeHomeChange < 0 && rentChange < 0
          ? kept >= 0 ? ", because the lower rent more than makes up for the lower pay." : ", because the lower rent only partly makes up for the lower pay."
          : ".";
    out.push(
      `Take-home pay is ${usd(h.takeHomeChange)} ${h.takeHomeChange >= 0 ? "higher" : "lower"} in ${r.toName}, and the typical rent is ${usd(rentChange)} a year ${rentChange >= 0 ? "higher" : "lower"}` +
        `, so after taxes and rent you keep about ${usd(kept)} a year ${kept >= 0 ? "more" : "less"} there` +
        why
    );
  }

  // 3. Whether the direction holds across salaries.
  const rows = r.salaryRows;
  const first = rows[0];
  const last = rows[rows.length - 1];
  const allUp = rows.every((x) => x.change >= 0);
  const allDown = rows.every((x) => x.change < 0);
  if (allUp || allDown) {
    out.push(
      `Take-home pay is ${allUp ? "higher" : "lower"} in ${r.toName} at every salary in the table: ${usd(first.change)} ${allUp ? "more" : "less"} at ${usd(first.salary)} and ${usd(last.change)} ${allUp ? "more" : "less"} at ${usd(last.salary)}.`
    );
  } else {
    const flip = rows.find((x, i) => i > 0 && x.change >= 0 !== rows[i - 1].change >= 0);
    out.push(
      `The direction changes with income: take-home is ${usd(first.change)} ${first.change >= 0 ? "higher" : "lower"} in ${r.toName} at ${usd(first.salary)} but ${usd(last.change)} ${last.change >= 0 ? "higher" : "lower"} at ${usd(last.salary)}` +
        (flip ? `, and the sign flips by ${usd(flip.salary)}.` : ".")
    );
  }
  if (first.equal !== null && last.equal !== null) {
    out.push(`To match ${usd(last.salary)} in ${r.fromName} you would need about ${usd(last.equal)} in ${r.toName}; to match ${usd(first.salary)}, about ${usd(first.equal)}.`);
  }

  // 4. Owning compared with renting in each city.
  const [ownFrom, ownTo] = r.buy.monthlyOwnCost;
  const [rentMoFrom, rentMoTo] = r.cost.rent;
  if (ownFrom !== null && ownTo !== null && rentMoFrom && rentMoTo) {
    const ratioFrom = ownFrom / rentMoFrom;
    const ratioTo = ownTo / rentMoTo;
    const compared = ratioTo.toFixed(1) === ratioFrom.toFixed(1) ? "about the same in both" : `relatively ${ratioTo < ratioFrom ? "cheaper" : "more expensive"} in ${r.toName}`;
    out.push(
      `Owning the typical home costs ${ratioTo.toFixed(1)} times the typical rent in ${r.toName}, against ${ratioFrom.toFixed(1)} times in ${r.fromName}, so measured against rent, buying is ${compared}.`
    );
  }

  // 5. Where overall prices and rent disagree.
  const [pFrom, pTo] = r.cost.priceLevel;
  if (pFrom !== null && pTo !== null && rentMoFrom && rentMoTo) {
    const pricesLower = pTo < pFrom;
    const rentLower = rentMoTo < rentMoFrom;
    if (pricesLower !== rentLower && Math.abs(pTo - pFrom) >= 1) {
      out.push(`Overall prices are ${pricesLower ? "lower" : "higher"} in ${r.toName}, but typical rent is ${rentLower ? "lower" : "higher"}, so housing does not follow the overall price level for this move.`);
    }
  }

  // 6. Property tax on a typical home.
  const [rateFrom, rateTo] = r.cost.propertyTaxRatePct;
  const [valFrom, valTo] = r.cost.homeValue;
  if (rateFrom !== null && rateTo !== null && valFrom && valTo) {
    const taxFrom = (valFrom * rateFrom) / 100;
    const taxTo = (valTo * rateTo) / 100;
    out.push(`Property tax on a typical home is about ${usd(taxTo)} a year in ${r.toName} (${rateTo.toFixed(2)}% of ${usd(valTo)}) and ${usd(taxFrom)} in ${r.fromName} (${rateFrom.toFixed(2)}% of ${usd(valFrom)}).`);
  }

  return out;
}
