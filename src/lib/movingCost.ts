/**
 * Moving cost estimator: what a move really costs by method, including the costs people forget.
 *
 * Two kinds of numbers, and the page says which is which:
 *  - Official figures: fuel price (U.S. Energy Information Administration) and the federal standard travel rates (GSA).
 *  - Planning estimates for truck, container and mover prices. No agency publishes these and company quotes vary widely, so they are
 *    starting points only; a visitor's own quote replaces them.
 */

export type HomeSize = "small" | "two" | "three" | "four";
export type Method = "diy" | "container" | "full";

export const HOME_SIZES: readonly { value: HomeSize; label: string }[] = [
  { value: "small", label: "Studio or 1 bedroom" },
  { value: "two", label: "2 bedrooms" },
  { value: "three", label: "3 bedrooms" },
  { value: "four", label: "4 or more bedrooms" },
];

export const METHODS: readonly { value: Method; label: string; short: string }[] = [
  { value: "diy", label: "Rental truck (do it yourself)", short: "Rental truck" },
  { value: "container", label: "Moving container", short: "Container" },
  { value: "full", label: "Full-service movers", short: "Full service" },
];

/** U.S. average regular gasoline, week of November 30, 2026 (EIA, Gasoline and Diesel Fuel Update). */
export const GAS_PRICE = 3.51;
/** GSA FY2027 standard CONUS rates (Federal Register 2026-18439, September 10, 2026). */
export const LODGING_PER_NIGHT = 113;
export const MEALS_PER_PERSON_DAY = 68;

/** Planning estimates, not quotes. */
export const PLANNING = Object.freeze({
  truck: {
    small: { base: 150, perMile: 0.6, mpg: 12, supplies: 100 },
    two: { base: 200, perMile: 0.75, mpg: 10, supplies: 175 },
    three: { base: 250, perMile: 0.9, mpg: 10, supplies: 275 },
    four: { base: 300, perMile: 1.05, mpg: 9, supplies: 375 },
  },
  /** Damage coverage, dolly and pads for a rental truck. */
  truckExtras: 140,
  container: {
    small: { count: 1, base: 600, perMile: 0.9, storage: 150 },
    two: { count: 1, base: 700, perMile: 1.2, storage: 200 },
    three: { count: 2, base: 650, perMile: 1.1, storage: 200 },
    four: { count: 3, base: 650, perMile: 1.1, storage: 200 },
  },
  full: {
    small: { pounds: 3_000, storage: 300 },
    two: { pounds: 5_000, storage: 400 },
    three: { pounds: 8_000, storage: 500 },
    four: { pounds: 11_000, storage: 650 },
  },
  /** Full-service price per pound: a fixed part plus a part that grows with distance. */
  fullPerPound: 0.5,
  fullPerPoundPerMile: 0.0004,
  fullPackingPerPound: 0.25,
  /** Hired packers for a rental truck or container move. */
  packers: { small: 300, two: 500, three: 800, four: 1_100 },
  diyStorage: { small: 100, two: 150, three: 200, four: 260 },
  carShipping: { base: 600, perMile: 0.4 },
  carMpg: 25,
  milesPerTravelDay: 500,
});

export type MovingInputs = {
  miles: number;
  size: HomeSize;
  /** Pay someone to pack (true) or pack yourself and buy supplies (false). */
  packing: boolean;
  storageMonths: number;
  carsShipped: number;
  carsDriven: number;
  /** Days on the road; null estimates them from the distance. */
  travelDays: number | null;
  travelers: number;
  /** Airfare or other tickets for people not driving. */
  airfare: number;
  /** Paid loading help for a rental truck or container. */
  loadingHelp: number;
  /** Months you pay for both the old and the new home. */
  overlapMonths: number;
  oldHousingMonthly: number;
  leaseBreakFee: number;
  /** Cleaning, application, building move fees and other one-time fees you will not get back. */
  otherFees: number;
  /** Security and utility deposits at the new place: cash now, usually returned later. */
  deposits: number;
  /** Yearly pay, used only to value unpaid time off. */
  salary: number;
  unpaidDays: Record<Method, number>;
  /** A company quote for the move itself (truck, container or movers, including their packing and storage). Replaces the estimate. */
  quotes: Record<Method, number | null>;
};

export const DEFAULT_MOVING: MovingInputs = {
  miles: 1_000,
  size: "two",
  packing: false,
  storageMonths: 0,
  carsShipped: 0,
  carsDriven: 1,
  travelDays: null,
  travelers: 2,
  airfare: 0,
  loadingHelp: 0,
  overlapMonths: 0.5,
  oldHousingMonthly: 1_800,
  leaseBreakFee: 0,
  otherFees: 250,
  deposits: 1_800,
  salary: 70_000,
  unpaidDays: { diy: 3, container: 2, full: 1 },
  quotes: { diy: null, container: null, full: null },
};

const nn = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

export function estimatedTravelDays(miles: number): number {
  const m = nn(miles);
  return m < 200 ? 0 : Math.ceil(m / PLANNING.milesPerTravelDay);
}

export type MethodCost = Readonly<{
  method: Method;
  /** The move itself: truck and fuel, containers, or movers, with packing and storage. */
  mover: number;
  usedQuote: boolean;
  /** Lodging, meals, fuel for cars you drive and airfare. */
  travel: number;
  cars: number;
  overlap: number;
  fees: number;
  lostPay: number;
  /** Everything the move costs you for good. */
  trueCost: number;
  deposits: number;
  /** Cash you need to have available: the true cost without lost pay, plus refundable deposits. */
  cashNeeded: number;
  lines: readonly { label: string; amount: number }[];
}>;

function moverCost(i: MovingInputs, method: Method): { total: number; lines: { label: string; amount: number }[] } {
  const miles = nn(i.miles);
  const storage = nn(i.storageMonths);
  const lines: { label: string; amount: number }[] = [];
  const add = (label: string, amount: number) => { if (amount > 0) lines.push({ label, amount }); };

  if (method === "diy") {
    const t = PLANNING.truck[i.size];
    add("Truck rental", t.base + t.perMile * miles);
    add("Truck fuel", (miles / t.mpg) * GAS_PRICE);
    add("Coverage, dolly and pads", PLANNING.truckExtras);
    add(i.packing ? "Hired packers" : "Packing supplies", i.packing ? PLANNING.packers[i.size] : t.supplies);
    add("Loading help", nn(i.loadingHelp));
    add("Storage", storage * PLANNING.diyStorage[i.size]);
  } else if (method === "container") {
    const c = PLANNING.container[i.size];
    add(`Container delivery and transport (${c.count})`, c.count * (c.base + c.perMile * miles));
    add(i.packing ? "Hired packers" : "Packing supplies", i.packing ? PLANNING.packers[i.size] : PLANNING.truck[i.size].supplies);
    add("Loading help", nn(i.loadingHelp));
    add("Container storage", storage * c.count * c.storage);
  } else {
    const f = PLANNING.full[i.size];
    add("Movers", f.pounds * (PLANNING.fullPerPound + PLANNING.fullPerPoundPerMile * miles));
    add(i.packing ? "Packing service" : "Packing supplies", i.packing ? f.pounds * PLANNING.fullPackingPerPound : PLANNING.truck[i.size].supplies);
    add("Storage with the mover", storage * f.storage);
  }
  return { total: lines.reduce((s, l) => s + l.amount, 0), lines };
}

export function methodCost(i: MovingInputs, method: Method): MethodCost {
  const quote = i.quotes[method];
  const usedQuote = quote !== null && Number.isFinite(quote) && quote > 0;
  const estimate = moverCost(i, method);
  const loadingHelp = method === "full" ? 0 : nn(i.loadingHelp);
  // A quote covers the company's price; labor you hire separately is added to it.
  const moverLines = usedQuote
    ? [{ label: "Your quote", amount: quote as number }, ...(loadingHelp > 0 ? [{ label: "Loading help", amount: loadingHelp }] : [])]
    : estimate.lines;
  const mover = moverLines.reduce((s, l) => s + l.amount, 0);

  const miles = nn(i.miles);
  const days = i.travelDays === null ? estimatedTravelDays(miles) : Math.round(nn(i.travelDays));
  const people = Math.round(nn(i.travelers));
  const nights = Math.max(0, days - 1);
  const rooms = Math.ceil(people / 2);
  const lodging = nights * rooms * LODGING_PER_NIGHT;
  const meals = days * people * MEALS_PER_PERSON_DAY;
  const carFuel = Math.round(nn(i.carsDriven)) * (miles / PLANNING.carMpg) * GAS_PRICE;
  const airfare = nn(i.airfare);
  const travel = lodging + meals + carFuel + airfare;
  const cars = Math.round(nn(i.carsShipped)) * (PLANNING.carShipping.base + PLANNING.carShipping.perMile * miles);
  const overlap = nn(i.overlapMonths) * nn(i.oldHousingMonthly);
  const fees = nn(i.leaseBreakFee) + nn(i.otherFees);
  const unpaid = nn(i.unpaidDays[method]);
  const lostPay = (nn(i.salary) / 260) * unpaid;
  const trueCost = mover + travel + cars + overlap + fees + lostPay;
  const deposits = nn(i.deposits);

  const lines = [
    ...moverLines,
    { label: `Lodging (${nights} ${nights === 1 ? "night" : "nights"})`, amount: lodging },
    { label: `Meals (${days} ${days === 1 ? "day" : "days"})`, amount: meals },
    { label: "Fuel for cars you drive", amount: carFuel },
    { label: "Airfare and tickets", amount: airfare },
    { label: "Car shipping", amount: cars },
    { label: "Paying for two homes", amount: overlap },
    { label: "Lease break and other fees", amount: fees },
    { label: `Unpaid time off (${unpaid} ${unpaid === 1 ? "day" : "days"})`, amount: lostPay },
  ].filter((l) => l.amount > 0);

  return { method, mover, usedQuote, travel, cars, overlap, fees, lostPay, trueCost, deposits, cashNeeded: trueCost - lostPay + deposits, lines };
}

export type MovingResult = Readonly<{ methods: readonly MethodCost[]; cheapest: MethodCost; priciest: MethodCost }>;

export function estimateMove(i: MovingInputs): MovingResult {
  const methods = METHODS.map((m) => methodCost(i, m.value));
  const sorted = [...methods].sort((a, b) => a.trueCost - b.trueCost);
  return { methods, cheapest: sorted[0], priciest: sorted[sorted.length - 1] };
}

export type RelocationHandoff = {
  fromState?: string;
  fromCity?: string;
  toState?: string;
  toCity?: string;
};

/** A link that opens the U.S. relocation calculator with this method's moving costs already in its one-time cost fields. */
export function relocationLink(i: MovingInputs, cost: MethodCost, places: RelocationHandoff): string {
  const qs = new URLSearchParams();
  const set = (k: string, v: number) => qs.set(k, String(Math.round(v)));
  if (places.fromState) qs.set("from", places.fromState);
  if (places.fromCity) qs.set("fromCity", places.fromCity);
  if (places.toState) qs.set("to", places.toState);
  if (places.toCity) qs.set("toCity", places.toCity);
  set("movers", cost.mover + cost.cars);
  set("travel", cost.travel);
  set("leaseBreak", nn(i.leaseBreakFee));
  set("fees", nn(i.otherFees));
  set("deposit", cost.deposits);
  qs.set("overlap", String(nn(i.overlapMonths)));
  if (nn(i.oldHousingMonthly) > 0) set("currentHousing", nn(i.oldHousingMonthly));
  return `/?${qs.toString()}`;
}
