import { MetadataRoute } from "next";
import { findCity } from "@/lib/cities";
import { STATES } from "@/lib/states";
import { GUIDE_STATES } from "@/lib/retirementStateGuide";
import {
  ALLOWED_FIRE_CITY_PAGES,
  ALLOWED_CITY_DETAIL_PAGES,
  ALLOWED_COMPARE_ROUTES,
  COMPARE_ORIGIN_HUBS,
  ALLOWED_STATE_CODES,
} from "@/lib/seo-allowlists";

const CONTENT_UPDATED_ON = "2026-10-17";
const LEGAL_UPDATED_ON = "2026-10-16";
const RETIREMENT_GUIDE_UPDATED_ON = "2026-11-09";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://www.relocationbynumbers.com";
  // The date the page content last changed, not the build time: a lastmod that changes on every deploy teaches search engines to ignore it.
  // Update CONTENT_UPDATED_ON when calculator, city or comparison content changes, and LEGAL_UPDATED_ON when the policy pages change.
  const now = new Date(CONTENT_UPDATED_ON);
  const legalUpdated = new Date(LEGAL_UPDATED_ON);

  const corePages = [
    { url: baseUrl, priority: 1.0, changeFrequency: "weekly" as const },
    { url: `${baseUrl}/explore`, priority: 0.9, changeFrequency: "weekly" as const },
    { url: `${baseUrl}/compare`, priority: 0.8, changeFrequency: "weekly" as const },
    { url: `${baseUrl}/about`, priority: 0.5, changeFrequency: "monthly" as const },
    { url: `${baseUrl}/disclaimer`, priority: 0.4, changeFrequency: "yearly" as const },
    { url: `${baseUrl}/privacy`, priority: 0.4, changeFrequency: "yearly" as const },
    { url: `${baseUrl}/terms`, priority: 0.4, changeFrequency: "yearly" as const },
    { url: `${baseUrl}/methodology`, priority: 0.5, changeFrequency: "monthly" as const },
    { url: `${baseUrl}/accuracy`, priority: 0.5, changeFrequency: "monthly" as const },
  ].map((page) => ({
    ...page,
    lastModified: /\/(disclaimer|privacy|terms)$/.test(page.url) ? legalUpdated : now,
  }));

  const calculatorPages = [
    "/mortgage-calculator",
    "/paycheck-calculator",
    "/income-tax-calculator",
    "/rent-vs-buy-calculator",
    "/fixer-upper-calculator",
    "/closing-costs-calculator",
    "/job-offer-calculator",
    "/moving-cost-calculator",
    "/housing-affordability-calculator",
    "/compare-cities",
    "/retirement-state-tax",
    "/one-income-relocation-calculator",
    "/fire-calculator",
    "/fire-number-calculator",
    "/coast-fire-calculator",
    "/barista-fire-calculator",
    "/lean-fire-calculator",
    "/chubby-fire-calculator",
    "/fat-fire-calculator",
    "/retirement-calculator",
    "/401k-calculator",
    "/retirement-withdrawal-calculator",
    "/rmd-calculator",
    "/roth-conversion-calculator",
    "/hsa-calculator",
    "/investment-calculator",
    "/how-much-do-i-need-to-retire",
    "/savings-rate-for-fire",
    "/complete-retirement-plan",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    priority: 0.9,
    changeFrequency: "monthly" as const,
  }));

  const internationalCalculatorPages = [
    "/international-relocation",
    "/europe-relocation-calculator",
    "/asia-relocation-calculator",
    "/caribbean-relocation-calculator",
    "/south-america-relocation-calculator",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    priority: 0.9,
    changeFrequency: "monthly" as const,
  }));

  const salaryPages = [
    "/fire-with-50k-salary",
    "/fire-with-60k-salary",
    "/fire-with-70k-salary",
    "/fire-with-80k-salary",
    "/fire-with-90k-salary",
    "/fire-with-100k-salary",
    "/fire-with-120k-salary",
    "/fire-with-150k-salary",
    "/fire-with-200k-salary",
    "/fire-with-220k-salary",
    "/fire-with-250k-salary",
    "/fire-with-300k-salary",
    "/fire-with-320k-salary",
    "/fire-with-350k-salary",
    "/fire-with-400k-salary",
    "/fire-with-420k-salary",
    "/fire-with-450k-salary",
    "/fire-with-500k-salary",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    priority: 0.7,
    changeFrequency: "monthly" as const,
  }));

  const rankingHubPages = [
    "/best-cities-for-fire",
    "/best-states-for-fire",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    priority: 0.8,
    changeFrequency: "monthly" as const,
  }));

  const compareRoutes = ALLOWED_COMPARE_ROUTES.map(({ from, to }) => ({
    url: `${baseUrl}/compare/${from}/${to}`,
    lastModified: now,
    priority: 0.7,
    changeFrequency: "monthly" as const,
  }));

  const compareHubs = COMPARE_ORIGIN_HUBS.map((from) => ({
    url: `${baseUrl}/compare/${from}`,
    lastModified: now,
    priority: 0.7,
    changeFrequency: "monthly" as const,
  }));

  const fireCities = ALLOWED_FIRE_CITY_PAGES
    .map((cityId) => findCity(cityId))
    .filter((city): city is NonNullable<typeof city> => Boolean(city));

  const detailCities = ALLOWED_CITY_DETAIL_PAGES
    .map((cityId) => findCity(cityId))
    .filter((city): city is NonNullable<typeof city> => Boolean(city));

  const costOfLivingPages = detailCities.map((city) => ({
    url: `${baseUrl}/cost-of-living/${city.id}`,
    lastModified: now,
    priority: 0.7,
    changeFrequency: "monthly" as const,
  }));

  const bestCitiesFirePages = fireCities.map((city) => ({
    url: `${baseUrl}/best-cities-for-fire/${city.id}`,
    lastModified: now,
    priority: 0.6,
    changeFrequency: "monthly" as const,
  }));

  const bestStatesFirePages = STATES
    .filter((state) => ALLOWED_STATE_CODES.includes(state.code))
    .map((state) => ({
      url: `${baseUrl}/best-states-for-fire/${state.name.toLowerCase().replace(/\s+/g, "-")}`,
      lastModified: now,
      priority: 0.6,
      changeFrequency: "monthly" as const,
    }));


  const moveToPages = STATES
    .filter((state) => ALLOWED_STATE_CODES.includes(state.code))
    .map((state) => ({
      url: `${baseUrl}/move-to/${state.code}`,
      lastModified: now,
      priority: 0.6,
      changeFrequency: "monthly" as const,
    }));

  const retirementStateGuidePages = GUIDE_STATES.map((state) => ({
    url: `${baseUrl}/retirement-state-tax/${state.slug}`,
    lastModified: new Date(RETIREMENT_GUIDE_UPDATED_ON),
    priority: 0.6,
    changeFrequency: "monthly" as const,
  }));

  const salaryNeededPages = detailCities.map((city) => ({
    url: `${baseUrl}/salary-needed-in/${city.id}`,
    lastModified: now,
    priority: 0.6,
    changeFrequency: "monthly" as const,
  }));

  return [
    ...corePages,
    ...calculatorPages,
    ...internationalCalculatorPages,
    ...salaryPages,
    ...rankingHubPages,
    ...compareHubs,
    ...compareRoutes,
    ...costOfLivingPages,
    ...bestCitiesFirePages,
    ...bestStatesFirePages,
    ...moveToPages,
    ...salaryNeededPages,
    ...retirementStateGuidePages,
  ];
}
