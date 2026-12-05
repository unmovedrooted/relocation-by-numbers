import type { StateCode } from "./states";

/**
 * Sources and known limits for each calculator, shown on the calculator page and the methodology page.
 * Every link was opened or confirmed during the 2026-10-13 tax refresh unless noted; see STATE-WAGE-RULES-DRAFT.md.
 * Keep the statements here to what the calculators actually do.
 */
export type SourceRef = Readonly<{ label: string; url: string }>;

export const SOURCES_REVIEWED_ON = "2026-10-13";

const RP_2025_32: SourceRef = { label: "IRS Rev. Proc. 2025-32: 2026 tax brackets and standard deduction", url: "https://www.irs.gov/pub/irs-drop/rp-25-32.pdf" };
const PUB_15: SourceRef = { label: "IRS Publication 15 (2026): Social Security wage base and payroll tax rates", url: "https://www.irs.gov/publications/p15" };
const FORM_8959: SourceRef = { label: "IRS Instructions for Form 8959: Additional Medicare Tax thresholds", url: "https://www.irs.gov/instructions/i8959" };
const NOTICE_2025_67: SourceRef = { label: "IRS Notice 2025-67: 2026 401(k), IRA and catch-up limits", url: "https://www.irs.gov/pub/irs-drop/n-25-67.pdf" };
const RP_2025_19: SourceRef = { label: "IRS Rev. Proc. 2025-19: 2026 HSA limits and high-deductible plan limits", url: "https://www.irs.gov/pub/irs-drop/rp-25-19.pdf" };
const PUB_969: SourceRef = { label: "IRS Publication 969: Health Savings Accounts", url: "https://www.irs.gov/publications/p969" };
const PUB_590B: SourceRef = { label: "IRS Publication 590-B: Uniform Lifetime Table and RMD rules", url: "https://www.irs.gov/publications/p590b" };
const IRB_2024_33: SourceRef = { label: "IRS Internal Revenue Bulletin 2024-33: final RMD regulations (start age by birth year)", url: "https://www.irs.gov/irb/2024-33_IRB" };
const CENSUS_ACS: SourceRef = { label: "U.S. Census Bureau, American Community Survey 2020-2024: city rent, home values and property tax defaults", url: "https://www.census.gov/programs-surveys/acs" };
const BEA_RPP: SourceRef = { label: "Bureau of Economic Analysis, Regional Price Parities: housing price levels by metro area and state", url: "https://www.bea.gov/data/prices-inflation/regional-price-parities-state-and-metro-area" };
const CFPB_PMI: SourceRef = { label: "Consumer Financial Protection Bureau: what private mortgage insurance is and when it can be removed", url: "https://www.consumerfinance.gov/ask-cfpb/what-is-private-mortgage-insurance-en-122/" };
const NYC_RPTT: SourceRef = { label: "New York City Department of Finance: Real Property Transfer Tax rates", url: "https://www.nyc.gov/site/finance/property/property-real-property-transfer-tax-rptt.page" };
const AHS_IMPROVEMENT: SourceRef = { label: "U.S. Census Bureau, American Housing Survey 2023: what homeowners reported spending on home improvement projects", url: "https://www.census.gov/programs-surveys/ahs/data/interactive/ahstablecreator.html" };
const NYS_TRANSFER: SourceRef = { label: "New York State Department of Taxation and Finance: real estate transfer tax", url: "https://www.tax.ny.gov/bus/transfer/rptidx.htm" };
const EIA_GAS: SourceRef = { label: "U.S. Energy Information Administration: weekly U.S. regular gasoline price (week of November 30, 2026)", url: "https://www.eia.gov/petroleum/gasdiesel/" };
const CENSUS_GAZETTEER: SourceRef = { label: "U.S. Census Bureau, 2024 Gazetteer files: city coordinates used to estimate distance", url: "https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html" };
const GSA_PERDIEM: SourceRef = { label: "General Services Administration: fiscal 2027 federal per diem rates (Federal Register, September 10, 2026)", url: "https://www.federalregister.gov/documents/2026/09/10/2026-18439/maximum-per-diem-reimbursement-rates-for-the-continental-united-states-conus" };
const PUB_15B: SourceRef = { label: "IRS Publication 15-B (2026): moving expense reimbursements", url: "https://www.irs.gov/publications/p15b" };
const PUB_525: SourceRef = { label: "IRS Publication 525: taxable income, including repayments of amounts taxed in an earlier year", url: "https://www.irs.gov/publications/p525" };
const NY_TRANSFER_TAX: SourceRef = { label: "New York State Department of Taxation and Finance: real estate transfer tax and mansion tax", url: "https://www.tax.ny.gov/bus/transfer/rptidx.htm" };
const NY_TP584_NYC: SourceRef = { label: "New York State form TP-584-NYC-I: New York City supplemental and additional transfer taxes", url: "https://www.tax.ny.gov/pdf/current_forms/property/tp584nyci.pdf" };
const NY_MT15: SourceRef = { label: "New York State form MT-15: mortgage recording tax rates", url: "https://www.tax.ny.gov/pdf/current_forms/mortgage/mt15.pdf" };
const NY_TAX_LAW_253: SourceRef = { label: "New York Tax Law 253: the part of the mortgage recording tax the lender must pay", url: "https://www.nysenate.gov/legislation/laws/TAX/253" };
const NYC_RPTT_PAGE: SourceRef = { label: "New York City Department of Finance: real property transfer tax", url: "https://www.nyc.gov/site/finance/property/property-real-property-transfer-tax-rptt.page" };
const DC_TRANSFER: SourceRef = { label: "D.C. Code 47-903: deed transfer tax", url: "https://code.dccouncil.gov/us/dc/council/code/sections/47-903" };
const DC_RECORD: SourceRef = { label: "D.C. Code 42-1103: deed recordation tax", url: "https://code.dccouncil.gov/us/dc/council/code/sections/42-1103" };
const DC_EXEMPT: SourceRef = { label: "D.C. Code 42-1102: recordation tax exemptions", url: "https://code.dccouncil.gov/us/dc/council/code/sections/42-1102" };
const PHL_TRANSFER: SourceRef = { label: "City of Philadelphia: realty transfer tax", url: "https://www.phila.gov/services/payments-assistance-taxes/taxes/property-and-real-estate-taxes/realty-transfer-tax/" };
const FL_DOC_STAMP: SourceRef = { label: "Florida Department of Revenue: documentary stamp tax", url: "https://floridarevenue.com/taxes/taxesfees/Pages/doc_stamp.aspx" };
const FL_INTANGIBLE: SourceRef = { label: "Florida Department of Revenue: nonrecurring intangible tax", url: "https://floridarevenue.com/taxes/taxesfees/Pages/nonrecurring_intangible_tax.aspx" };
const GA_TRANSFER: SourceRef = { label: "Georgia Department of Revenue: real estate transfer tax", url: "https://dor.georgia.gov/real-estate-transfer-tax" };
const GA_INTANGIBLE: SourceRef = { label: "Georgia Department of Revenue: intangible recording tax", url: "https://dor.georgia.gov/intangible-recording-tax" };
const NV_TRANSFER: SourceRef = { label: "Nevada Department of Taxation: real property transfer tax", url: "https://tax.nv.gov/tax-types/real-property-transfer-tax/" };
const WA_REET: SourceRef = { label: "Washington Department of Revenue: real estate excise tax", url: "https://dor.wa.gov/taxes-rates/other-taxes/real-estate-excise-tax" };
const NC_EXCISE: SourceRef = { label: "North Carolina General Statutes 105-228.30: excise tax on conveyances", url: "https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_105/GS_105-228.30.html" };
const AZ_FEE: SourceRef = { label: "Arizona Revised Statutes 11-1132: real property transfer fee", url: "https://www.azleg.gov/ars/11/01132.htm" };
const TX_CONST: SourceRef = { label: "Texas Constitution, Article VIII, Section 29: no tax on transfers of real property", url: "https://tlc.texas.gov/docs/legref/TxConst.pdf" };
/** Transfer tax sources for the states in src/lib/transferTaxRules.ts, read 2026-12-04. */
const STATE_TRANSFER_SOURCES: SourceRef[] = [
  { label: "Alabama Department of Revenue: recordation taxes", url: "https://www.revenue.alabama.gov/tax-types/recordation-tax/" },
  { label: "Arkansas Department of Finance and Administration: real property transfer tax", url: "https://www.dfa.arkansas.gov/office/taxes/excise-tax-administration/miscellaneous-tax/arkansas-miscellaneous-tax-laws/real-property-transfer/" },
  { label: "California Revenue and Taxation Code 11911: documentary transfer tax", url: "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=RTC&sectionNum=11911." },
  { label: "Colorado Assessors' Reference Library: documentary fee", url: "https://arl.colorado.gov/chapter-3-sales-confirmation-and-stratification" },
  { label: "Connecticut General Statutes chapter 223: real estate conveyance tax", url: "https://cga.ct.gov/current/pub/chap_223.htm" },
  { label: "Delaware Code title 30, chapter 54: realty transfer tax", url: "https://delcode.delaware.gov/title30/c054/sc01/index.html" },
  { label: "Hawaii Revised Statutes 247-2: conveyance tax rates", url: "https://www.capitol.hawaii.gov/hrscurrent/Vol04_Ch0201-0257/HRS0247/HRS_0247-0002.htm" },
  { label: "Hawaii Department of Taxation: conveyance tax instructions (who pays)", url: "https://files.hawaii.gov/tax/forms/2024/p64ains.pdf" },
  { label: "Iowa Code 428A.1: real estate transfer tax", url: "https://www.legis.iowa.gov/docs/code/428A.1.pdf" },
  { label: "Illinois 35 ILCS 200/31-10: state transfer tax", url: "https://www.ilga.gov/Documents/legislation/ilcs/documents/003502000K31-10.htm" },
  { label: "Illinois 55 ILCS 5/5-1031: county transfer tax", url: "https://www.ilga.gov/Documents/legislation/ilcs/documents/005500050K5-1031.htm" },
  { label: "Cook County Clerk: transfer fees", url: "https://www.cookcountyclerkil.gov/recordings/transfer-fees" },
  { label: "City of Chicago: real property transfer tax", url: "https://www.chicago.gov/city/en/depts/fin/supp_info/revenue/tax_list/real_property_transfertax.html" },
  { label: "Kentucky Revised Statutes 142.050: real estate transfer tax", url: "https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=43160" },
  { label: "Louisiana Constitution: bar on new taxes on property transfers", url: "https://legis.la.gov/legis/LawPrint.aspx?d=765125" },
  { label: "Massachusetts General Laws chapter 64D: deeds excise", url: "https://malegislature.gov/Laws/GeneralLaws/PartI/TitleIX/Chapter64D/Section1" },
  { label: "Massachusetts Department of Revenue: tax rates, including deeds", url: "https://www.mass.gov/info-details/massachusetts-tax-rates" },
  { label: "Massachusetts Registers of Deeds: indexing standards, including the Barnstable County rate", url: "https://www.sec.state.ma.us/divisions/registry-of-deeds/download/index-standards.pdf" },
  { label: "Maryland Tax-Property 13-203: state transfer tax", url: "https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gtp&section=13-203&enactments=false" },
  { label: "Maine Revised Statutes 36 section 4641-A: transfer tax", url: "https://legislature.maine.gov/statutes/36/title36sec4641-A.html" },
  { label: "Michigan Compiled Laws 207.525: state transfer tax", url: "https://www.legislature.mi.gov/Laws/MCL?objectName=mcl-207-525" },
  { label: "Michigan Compiled Laws 207.504: county transfer tax", url: "https://www.legislature.mi.gov/Laws/MCL?objectName=mcl-207-504" },
  { label: "Minnesota Statutes 287.21: deed tax", url: "https://www.revisor.mn.gov/statutes/cite/287.21" },
  { label: "Minnesota Statutes 287.035: mortgage registry tax", url: "https://www.revisor.mn.gov/statutes/cite/287.035" },
  { label: "Minnesota Statutes 383B.80: Hennepin County environmental response fund tax", url: "https://www.revisor.mn.gov/statutes/cite/383B.80" },
  { label: "Missouri Constitution, Article X, section 25", url: "https://revisor.mo.gov/main/OneSection.aspx?section=X++++25&bid=32062&constit=y" },
  { label: "Montana Constitution, Article VIII, section 17", url: "https://leg.mt.gov/bills/mca/title_0000/article_0080/part_0010/section_0170/0000-0080-0010-0170.html" },
  { label: "North Dakota Constitution, Article X", url: "https://ndlegis.gov/constit/a10.pdf" },
  { label: "Nebraska Revised Statutes 76-901: documentary stamp tax", url: "https://nebraskalegislature.gov/laws/statutes.php?statute=76-901" },
  { label: "New Hampshire RSA 78-B: tax on transfer of real property", url: "https://www.gc.nh.gov/rsa/html/V/78-B/78-B-mrg.htm" },
  { label: "New Jersey Division of Taxation: Realty Transfer Fee and Graduated Percent Fee", url: "https://www.nj.gov/treasury/taxation/realty.shtml" },
  { label: "Ohio Revised Code 319.54: conveyance fee", url: "https://codes.ohio.gov/ohio-revised-code/section-319.54" },
  { label: "Ohio Revised Code 322.02: county real property transfer tax", url: "https://codes.ohio.gov/ohio-revised-code/section-322.02" },
  { label: "Oklahoma Statutes title 68, section 3201: documentary stamp tax", url: "https://www.oscn.net/applications/oscn/DeliverDocument.asp?CiteID=93207" },
  { label: "Oregon Constitution, Article IX, section 15", url: "https://www.oregonlegislature.gov/bills_laws/lawsstatutes/orcons.html" },
  { label: "Washington County, Oregon: transfer tax", url: "https://washingtoncountyor.gov/at/documents/transfers-gift-devise-or-inheritancepdf/download?inline=" },
  { label: "Pennsylvania Department of Revenue: realty transfer tax", url: "https://www.pa.gov/agencies/revenue/resources/tax-types-and-information/realty-transfer-tax" },
  { label: "City of Pittsburgh: realty transfer tax", url: "https://www.pittsburghpa.gov/City-Government/Finance-Budget/Taxes" },
  { label: "Rhode Island General Laws 44-25-1: conveyance tax", url: "https://webserver.rilegislature.gov/Statutes/TITLE44/44-25/44-25-1.htm" },
  { label: "Rhode Island Division of Taxation advisory 2026-01: 2026 second-tier threshold", url: "https://tax.ri.gov/sites/g/files/xkgbur541/files/2026-01/ADV_2026_01_Conveyance_Tax_adjustment.pdf" },
  { label: "South Carolina Code title 12, chapter 24: deed recording fee", url: "https://www.scstatehouse.gov/code/t12c024.php" },
  { label: "South Dakota Codified Law 43-4-21: transfer fee", url: "https://sdlegislature.gov/Statutes/43-4-21" },
  { label: "Tennessee Department of Revenue: Recordation Tax Manual", url: "https://www.tn.gov/content/dam/tn/revenue/documents/tax_manuals/march-2023/Realty-Transfer-Recordation-Tax.pdf" },
  { label: "Code of Virginia 58.1-801: recordation tax on deeds", url: "https://law.lis.virginia.gov/vacode/title58.1/chapter8/section58.1-801/" },
  { label: "Code of Virginia 58.1-802: grantor tax", url: "https://law.lis.virginia.gov/vacode/title58.1/chapter8/section58.1-802/" },
  { label: "Code of Virginia 58.1-803: tax on deeds of trust", url: "https://law.lis.virginia.gov/vacode/title58.1/chapter8/section58.1-803/" },
  { label: "Code of Virginia 58.1-814: local recordation tax", url: "https://law.lis.virginia.gov/vacode/title58.1/chapter8/section58.1-814/" },
  { label: "Code of Virginia 58.1-802.4: regional congestion relief fee", url: "https://law.lis.virginia.gov/vacode/title58.1/chapter8/section58.1-802.4/" },
  { label: "Code of Virginia 58.1-802.5: regional transportation improvement fee", url: "https://law.lis.virginia.gov/vacode/title58.1/chapter8/section58.1-802.5/" },
  { label: "32 V.S.A. 9602: Vermont property transfer tax", url: "https://legislature.vermont.gov/statutes/section/32/231/09602" },
  { label: "32 V.S.A. 9602a: Vermont clean water surcharge", url: "https://legislature.vermont.gov/statutes/section/32/231/09602a" },
  { label: "Wisconsin Statutes 77.22: real estate transfer fee", url: "https://docs.legis.wisconsin.gov/statutes/statutes/77/ii/22?view=section" },
  { label: "West Virginia Code 11-22-2: excise tax on transfers", url: "https://code.wvlegislature.gov/11-22-2/" },
];
const NYC_MRT_PROFILE: SourceRef = { label: "New York City Department of Finance: Mortgage Recording Tax profile, 2024 (co-op loans and the one- and two-family exclusion)", url: "https://www.nyc.gov/assets/finance/downloads/pdf/reports/reports_mrt/2024-mrt-report.pdf" };
const FHA_UFMIP: SourceRef = { label: "HUD Mortgagee Letter 2023-05, Appendix 1.0: FHA upfront mortgage insurance premium", url: "https://www.hud.gov/sites/dfiles/OCHCO/documents/2023-05hsgml.pdf" };
const CFPB_LOAN_ESTIMATE: SourceRef = { label: "Consumer Financial Protection Bureau: sample Loan Estimate form", url: "https://files.consumerfinance.gov/f/documents/cfpb_buying-a-house_adjustable-rate-loan-estimate.pdf" };
const VA_FUNDING_FEE: SourceRef = { label: "U.S. Department of Veterans Affairs: VA funding fee and closing costs", url: "https://www.va.gov/housing-assistance/home-loans/funding-fee-and-closing-costs/" };
const USDA_GUARANTEE: SourceRef = { label: "USDA Rural Development: Single Family Housing Guaranteed Loan Program overview, January 2026", url: "https://www.rd.usda.gov/media/file/download/usda-rd-sfh-guarantee-loan-program-101-jan-2026.pdf" };
const PUB_936: SourceRef = { label: "IRS Publication 936: Home Mortgage Interest Deduction (not modeled here)", url: "https://www.irs.gov/publications/p936" };
const STATE_SOURCES_LINK: SourceRef = { label: "State income tax rules: the state agency or legislature documents listed by state", url: "/methodology#state-sources" };
const LOCAL_SOURCES_LINK: SourceRef = { label: "Local income taxes modeled and their sources", url: "/methodology#tax-year-and-sources" };

const HOUSING_NOTE =
  "City rent, home-price and property-tax defaults come from the Census Bureau American Community Survey 2020-2024 (tables B25113, B25109, B25058, B25064, B25077 and B25103). City price levels for housing, goods, utilities and other services come from BEA Regional Price Parities 2024. Insurance and closing-cost defaults, and the dollar budgets for groceries, utilities, transportation, healthcare and childcare, are planning assumptions, not government data; the price-level indexes only scale them by city.";
const MOVE_NOTE =
  "The move comparison subtracts what the household keeps now from what it would keep after the move, and splits the change into pay, taxes, housing and other costs. First-year impact is twelve months of that change minus the one-time costs that are spent; a refundable deposit and a down payment count toward cash needed but not toward cost. Ranges move only the figures this site estimated, by 10% for housing, 15% for living costs and 25% for one-time costs. Those spreads, the one-time cost defaults and the living-cost budgets are planning assumptions, not government data.";
const TREASURY_FX: SourceRef = { label: "U.S. Treasury Reporting Rates of Exchange, as of September 30, 2026 (exchange rates)", url: "https://fiscaldata.treasury.gov/datasets/treasury-reporting-rates-exchange/treasury-reporting-rates-of-exchange" };
const FEIE_2026: SourceRef = { label: "IRS Rev. Proc. 2025-32, section 3.39: 2026 foreign earned income exclusion ($132,900)", url: "https://www.irs.gov/pub/irs-drop/rp-25-32.pdf" };
const SSA_AGREEMENTS: SourceRef = { label: "Social Security Administration: U.S. international Social Security agreements (self-employment coverage)", url: "https://www.ssa.gov/international/agreements_overview.html" };
const INTERNATIONAL_SOURCES = [TREASURY_FX, FEIE_2026, RP_2025_32, SSA_AGREEMENTS] as const;
const INTERNATIONAL_NOTE =
  "Exchange rates are the U.S. Treasury's quarterly reporting rates (September 30, 2026), not live market rates. U.S. tax uses the 2026 IRS figures. Tax rules for other countries were refreshed in October 2026 from each country's tax authority or, where its site could not be read, from adviser summaries; each country's rules and caveats are listed in the code, and many are labeled simplified. Rent defaults come from official statistics for the U.S. cities (Census Bureau), London (Office for National Statistics), Lisbon and Porto (Statistics Portugal), Toronto (Statistics Canada), Singapore (Housing and Development Board), Taipei (Ministry of the Interior), Seoul (Korea Real Estate Board) and Hong Kong (Rating and Valuation Department). For about 35 other cities, rent is a market estimate for a one-bedroom apartment in the city centre from Numbeo, Lamudi or Yellowkey (checked October 14, 2026), not an official average. Grocery, utility, transport, healthcare and setup defaults are planning assumptions, not government figures; some carry an official household-spending reference for comparison. Verify all of them locally before a major decision.";
const INTERNATIONAL_EXCLUSIONS = [
  "Planning estimates only; visa, residency and tax-treaty effects are not modeled in full.",
  "U.S. tax owed while living abroad (for citizens and green-card holders) is added only when you answer Yes to the U.S. tax question: 2026 federal brackets, the foreign earned income exclusion for wages and a credit for foreign tax. Freelancers also get U.S. self-employment tax unless the country has a Social Security agreement with the U.S. (31 countries, per the SSA). U.S. state tax, income tax treaties and the Foreign Tax Credit's category limits are not modeled.",
];

const US_TAX_EXCLUSIONS = [
  "Wages only: no self-employment, investment, capital-gain or other non-wage income.",
  "Standard deduction only; no itemized deductions, tax credits (dependents, education, earned income and others) or alternative minimum tax.",
  "Single and married-filing-jointly only; no head of household or married filing separately.",
  "Employers may pay some or all of a state paid-leave program's employee share; the calculators assume the largest employee share the law allows.",
  "Local income taxes cover a resident who works in the same city; commuter taxes and credits for tax paid to another city are not included.",
];

export type CalculatorInfo = Readonly<{
  /** Date the sources and limits of this entry were reviewed, when it differs from SOURCES_REVIEWED_ON. */
  reviewedOn?: string;
  name: string;
  /** True when the calculator's results depend on the U.S. tax rules refreshed for the tax year. */
  taxDriven: boolean;
  sources: readonly SourceRef[];
  /** Plain statements shown beside the sources. */
  notes?: readonly string[];
  exclusions: readonly string[];
}>;


/** All FIRE calculators run on the same engine (FireCalculator), including its state tax model. */
const FIRE_INFO = (name: string): CalculatorInfo => ({
  name,
  taxDriven: true,
  sources: [RP_2025_32, PUB_15, STATE_SOURCES_LINK, PAYROLL_PROGRAMS_LINK],
  notes: ["Savings, returns, inflation, spending and withdrawal rate are your assumptions."],
  exclusions: [
    "Taxes use a simplified state-specific model, not a filing-ready return.",
    ...US_TAX_EXCLUSIONS.slice(0, 3),
    "Planning estimates, not guarantees; taxes, assumptions and future spending can change the result.",
  ],
});

const PAYROLL_PROGRAMS_LINK: SourceRef = { label: "Employee-paid state payroll programs included, with rates and sources", url: "/methodology#state-payroll" };
const TAXES = [RP_2025_32, PUB_15, FORM_8959, STATE_SOURCES_LINK, LOCAL_SOURCES_LINK, PAYROLL_PROGRAMS_LINK];

/** Sources and limits for template pages (state guides, rankings, salary pages, comparison hubs). */
export const GUIDE_INFO: Readonly<Record<"move" | "fireSalary" | "fireRanking" | "compare", CalculatorInfo>> = Object.freeze({
  move: {
    name: "Moving-to-state guide", taxDriven: true, sources: TAXES, notes: [HOUSING_NOTE],
    exclusions: [...US_TAX_EXCLUSIONS, "State-level averages hide large differences between cities and neighborhoods."],
  },
  fireSalary: FIRE_INFO("FIRE on this salary"),
  fireRanking: {
    name: "FIRE rankings", taxDriven: true, sources: TAXES, notes: [HOUSING_NOTE, "Rankings use the same tax engine and Census and BEA figures as the state and city pages."],
    exclusions: [...US_TAX_EXCLUSIONS.slice(0, 3), "A ranking depends on the salary, spending and filing status it assumes; your own numbers can reorder it."],
  },
  compare: {
    name: "City comparisons", taxDriven: true, sources: TAXES, notes: [HOUSING_NOTE],
    exclusions: [...US_TAX_EXCLUSIONS, "Neighborhood-level rent and home prices can differ widely from a city median."],
  },
});

export const CALCULATOR_INFO: Readonly<Record<string, CalculatorInfo>> = Object.freeze({
  "/": { name: "US Relocation & Take-Home Calculator", taxDriven: true, sources: TAXES, notes: [HOUSING_NOTE, MOVE_NOTE],
    exclusions: [...US_TAX_EXCLUSIONS, "Moving costs not entered default to planning averages, and the date the lease or home sale closes is not modeled."] },
  "/one-income-relocation-calculator": { name: "One vs Two Income Relocation", taxDriven: true, sources: TAXES, notes: [HOUSING_NOTE, MOVE_NOTE],
    exclusions: [...US_TAX_EXCLUSIONS, "Taxes follow the state and city you move to; working in a different state or city from where you live is not modeled."] },
  "/retirement-state-tax": { name: "Retirement Tax by State", taxDriven: true, sources: [RP_2025_32, PUB_590B, STATE_SOURCES_LINK],
    notes: ["Each state's tax comes from its own 2026 rules, read from the state documents listed by state. \"Adds\" is the state tax the household would not owe without that income, so it includes effects such as a pension deduction reduced by Social Security received."],
    exclusions: [
      "Resident state income tax only; local income taxes, property and sales taxes are not included.",
      "Standard deduction and one pension from a private employer; no itemized deductions, credits, investment income or capital gains.",
      "Withdrawals are modeled as traditional IRA withdrawals taken after age 59½; a few states treat employer plans differently.",
      "Both spouses are assumed to be the same age, with Social Security and withdrawals split equally.",
    ] },
  "/paycheck-calculator": { name: "Paycheck Calculator", taxDriven: true, sources: TAXES,
    exclusions: [...US_TAX_EXCLUSIONS, "Health-premium and HSA pre-tax deductions, additional withholding and bonus withholding rules are not modeled; this estimates the tax owed for the year, not employer withholding."] },
  "/income-tax-calculator": { name: "Income Tax Calculator", taxDriven: true, sources: [RP_2025_32, STATE_SOURCES_LINK],
    exclusions: ["Federal income tax only (state is an optional add-on); no Social Security or Medicare tax.", "No credits, qualified business income deduction, alternative minimum tax or capital-gain rates.", US_TAX_EXCLUSIONS[2], US_TAX_EXCLUSIONS[4]] },
  "/401k-calculator": { name: "401(k) Calculator", taxDriven: true, sources: [NOTICE_2025_67, RP_2025_32, PUB_15, STATE_SOURCES_LINK],
    exclusions: ["The rule that requires higher earners' catch-up contributions to be Roth is not modeled.", "Plan-specific limits, vesting and compensation caps are not modeled.", "Investment returns are assumptions, and the Monte Carlo range is illustrative, not a forecast.", ...US_TAX_EXCLUSIONS.slice(0, 2)] },
  "/hsa-calculator": { name: "HSA Calculator", taxDriven: true, sources: [RP_2025_19, PUB_969, RP_2025_32, PUB_15, STATE_SOURCES_LINK],
    exclusions: ["Eligibility (qualifying high-deductible coverage, Medicare enrollment, partial-year coverage) is not checked.", "California and New Jersey are modeled as not following the federal HSA exemption; other state details are not modeled.", ...US_TAX_EXCLUSIONS.slice(0, 2)] },
  "/rmd-calculator": { name: "RMD Calculator", taxDriven: true, sources: [IRB_2024_33, PUB_590B, RP_2025_32, STATE_SOURCES_LINK],
    exclusions: ["Uses the Uniform Lifetime Table, or IRS Table II (joint life) when you say your spouse is the only beneficiary and more than 10 years younger and enter their age; a gap of exactly 10 years can qualify by birth date, which the calculator cannot tell from ages, and inherited accounts use different tables.", "The still-working exception for employer plans is not modeled.", "The tax estimate covers the distribution plus any other taxable income you enter, with the age-65 standard deduction amount and the temporary senior deduction; credits, itemized deductions and local income taxes are not included, and a joint return assumes both spouses are the same age.", "Returns are an assumption, not a forecast."] },
  "/roth-conversion-calculator": { name: "Roth Conversion Calculator", taxDriven: true, sources: [RP_2025_32, STATE_SOURCES_LINK],
    exclusions: ["The converted balance is treated as fully pre-tax (no after-tax basis or pro-rata blending) and uses one assumed retirement tax rate.", "Taxes stack the conversion on top of the other income you enter, with the standard deduction; Social Security, Medicare surcharges and benefit phase-outs are not modeled.", "Returns are an assumption, not a forecast."] },
  "/retirement-withdrawal-calculator": { name: "Retirement Withdrawal", taxDriven: true, sources: [RP_2025_32, STATE_SOURCES_LINK],
    exclusions: ["Taxes treat withdrawals as your only ordinary income; Social Security and other income are not included.", "From age 60 the estimate uses the standard deduction with the extra amount at 65 or older, the temporary senior deduction and the state's rules for retirement withdrawals, held at your starting age; a joint return assumes both spouses are the same age.", "Payroll tax does not apply to distributions.", "The average-return view does not model market volatility; the optional Monte Carlo view is illustrative."] },
  "/retirement-calculator": { name: "Retirement Calculator", taxDriven: true, sources: [RP_2025_32, STATE_SOURCES_LINK],
    notes: ["Projects balances from the inputs you enter in today's dollars. The income-tax estimate uses the federal and state rules listed here; the projection itself uses no external data."],
    exclusions: ["The Average view uses a fixed return and does not model market volatility; the Range of outcomes view simulates variable returns to illustrate sequence-of-returns risk.", "The income picture taxes your withdrawals, Social Security and pension together as one household (a joint return assumes both spouses are the same age), and treats Social Security as starting at your retirement age.", "Healthcare costs, required minimum distributions, credits and local income taxes are not included."] },
  ...Object.fromEntries(([
    ["/fire-calculator", "FIRE Calculator"],
    ["/fire-number-calculator", "FIRE Number Calculator"],
    ["/lean-fire-calculator", "Lean FIRE Calculator"],
    ["/barista-fire-calculator", "Barista FIRE Calculator"],
    ["/coast-fire-calculator", "Coast FIRE Calculator"],
    ["/chubby-fire-calculator", "Chubby FIRE Calculator"],
    ["/fat-fire-calculator", "Fat FIRE Calculator"],
    ["/savings-rate-for-fire", "Savings Rate for FIRE"],
  ] as const).map(([path, name]) => [path, FIRE_INFO(name)] as const)),
  "/investment-calculator": { name: "Investment Calculator", taxDriven: false, sources: [], notes: ["Projects growth from the inputs you enter; no external data source is used."], exclusions: ["A projection, not investment advice; it does not include taxes on gains."] },
  "/mortgage-calculator": { name: "Mortgage Calculator", taxDriven: false, sources: [CENSUS_ACS, BEA_RPP, CFPB_PMI], notes: [HOUSING_NOTE],
    exclusions: ["Does not include moving costs, currency conversion fees or cash reserve requirements.", "Property tax, insurance and closing costs are estimates unless you enter your own."] },
  "/fixer-upper-calculator": { name: "Fixer-Upper Calculator", taxDriven: false, reviewedOn: "2026-12-05", sources: [CENSUS_ACS, AHS_IMPROVEMENT, NYC_RPTT, NYS_TRANSFER],
    notes: ["Works for a home anywhere in the U.S.; every cost can be your own figure. Choosing a place offers the Census Bureau median property tax rate for that state (or New York City). Transfer taxes are filled in only for New York City, on one- to three-family homes and individual condos or co-ops; elsewhere you enter your local rate."],
    exclusions: ["Income tax on a sale profit or on rent, including capital gains and depreciation, is not included.", "Rental vacancy, management, maintenance and new-loan figures, the downside scenarios and the suggested reserve are planning assumptions.", "Buyer-paid mansion taxes and lender fees other than points are not modeled. Interest is figured on the full loan for the whole holding period.", "The peak cash view assumes a deposit followed by equal contractor payments, draws paid back after the delay you set and carrying costs spread evenly; inspection holdbacks and lender draw fees are not modeled.", "Transfer taxes outside New York City are not filled in; other property types in New York City use different rates. Typical property tax is a median, not your bill, and a sale or renovation often raises the assessment.", "It cannot judge the condition of a home, the accuracy of a renovation estimate or the after-repair value.", "The survey spending figures are what owners reported for projects of every size, not prices or quotes, and never fill in your budget. No local construction prices are provided: a per-square-foot price is yours, and the contingency suggested for each condition is a planning assumption."] },
  "/moving-cost-calculator": { name: "Moving Cost Calculator", taxDriven: false, reviewedOn: "2026-12-04", sources: [EIA_GAS, GSA_PERDIEM, PUB_15B, CENSUS_GAZETTEER],
    notes: ["Truck, container and mover prices are planning estimates set by this site from home size and distance; no agency publishes them. Fuel and travel rates come from the sources above."],
    exclusions: ["It is not a quote: company prices change with date, season, route and what you own.", "The distance between listed cities is estimated as the straight line plus 20%, not a route; moves involving Alaska, Hawaii or unlisted places need your own figure. Tolls, parking permits, stairs or long-carry fees and insurance beyond basic coverage are not included.", "Only moves within the United States are modeled."] },
  "/job-offer-calculator": { name: "Job Offer Relocation Calculator", taxDriven: true, reviewedOn: "2026-12-04", sources: [RP_2025_32, PUB_15, PUB_15B, PUB_525, CENSUS_ACS, BEA_RPP, STATE_SOURCES_LINK],
    notes: ["Taxes are the estimated annual liability where you would live, from the same engine as the paycheck calculator. City rent and price levels come from the Census Bureau and the Bureau of Economic Analysis.", "Stress test sizes are starting figures for trying cases, not forecasts of bonuses, rents or share prices."],
    exclusions: ["Stock is valued at the figures you enter; future share prices, options and the tax on later sales are not modeled. The stress test only lowers it by your percentage. Pensions count only as a yearly value you supply.", "The months-without-pay case counts pay for the months worked, keeps costs and premiums unchanged, and leaves out unemployment benefits, severance and any bonus repayment.", "A partner's pay enters only as a change in take-home pay, and its effect on your tax bracket is not modeled.", "The years ahead use this year's tax rules in today's money, with no investment growth, and assume you stay in the job.", "Pre-tax health premiums are treated as pre-tax for all taxes; a few states treat some benefits differently. HSA contributions you make yourself are not modeled.", "Any deduction or credit for repaying a bonus in a later year is not counted.", "A year lived in two states is not modeled: each job is taxed for a full year in its own state."] },
  "/closing-costs-calculator": { name: "Closing Costs Calculator", taxDriven: true, reviewedOn: "2026-12-05", sources: [NY_TRANSFER_TAX, NY_TP584_NYC, NY_MT15, NY_TAX_LAW_253, NYC_MRT_PROFILE, NYC_RPTT_PAGE, DC_TRANSFER, DC_RECORD, DC_EXEMPT, PHL_TRANSFER, FL_DOC_STAMP, FL_INTANGIBLE, GA_TRANSFER, GA_INTANGIBLE, NV_TRANSFER, WA_REET, NC_EXCISE, AZ_FEE, TX_CONST, ...STATE_TRANSFER_SOURCES, FHA_UFMIP, VA_FUNDING_FEE, USDA_GUARANTEE, CFPB_LOAN_ESTIMATE, CENSUS_ACS],
    notes: ["Transfer and mortgage taxes are filled in for 42 states and Washington, D.C. Property tax paid in advance uses the Census Bureau median rate.", "Lender, title, attorney, inspection, insurance, insurance escrow, recording and commission figures are planning estimates, not published rates.", "The savings-left month bands are a planning guide, and the 25% range on fees and prepaid items is an illustration, not a measured spread."],
    exclusions: ["Transfer taxes for Alaska, Idaho, Indiana, Kansas, Mississippi, New Mexico, Utah and Wyoming are entered by you. Many county and city add-ons are not filled in; where there is a local field, its starting figure is only a placeholder.", "Exemptions and reduced rates, such as first-time buyer, senior or family-transfer relief, are not applied.", "Not included: Oklahoma's mortgage tax, the island land bank fees in Massachusetts, older local charges in Louisiana such as in New Orleans, and flat recording surcharges.", "Rhode Island's higher tier uses the 2026 threshold, also for later closings. Alabama's deed tax is figured on the full price, without any credit for a mortgage already taxed. Virginia is figured on the price, and its local one-third tax is assumed to apply.", "Who pays a tax can differ by custom or contract. Part of the New York City mortgage recording tax may be paid by the lender; ask yours.", "Whether your closing needs an attorney is not determined. The attorney figure is yours to set.", "Monthly mortgage insurance, loan limits, program eligibility and limits on seller credits are not checked. Tax adjustments, HOA and co-op charges, builder fees and credits are the figures you enter; they are not calculated. For new construction, impact and connection fees, the later tax reassessment, construction loans and the New York gross-up when a buyer pays the seller's transfer tax are not calculated. Commercial property is not modeled.", "Outside New York, co-op share sales are shown under the real estate tax rules, which may not match.", "Interest at closing counts the closing day through the end of that month on a 365-day year; your lender may count differently. The USDA fee is the January 2026 figure and should be confirmed.", "New York mortgage recording tax outside the city starts at the lowest commuter-county rate; enter your county's, and ask whether your lender pays part."] },
  "/rent-vs-buy-calculator": { name: "Rent vs. Buy Calculator", taxDriven: false, sources: [CENSUS_ACS, BEA_RPP, CFPB_PMI, PUB_936], notes: [HOUSING_NOTE],
    exclusions: ["Does not model income-tax effects (mortgage-interest or SALT deductions, investment taxes), PMI or moving costs.", "Results are highly sensitive to the appreciation and investment-return assumptions."] },
  "/housing-affordability-calculator": { name: "Housing Affordability", taxDriven: false, sources: [CENSUS_ACS, BEA_RPP, CFPB_PMI], notes: [HOUSING_NOTE],
    exclusions: ["A planning guideline, not lending advice; PMI is estimated automatically when the down payment is below 20%."] },
  "/compare-cities": { name: "Compare Cities Side by Side", taxDriven: false, sources: INTERNATIONAL_SOURCES, notes: [INTERNATIONAL_NOTE],
    exclusions: ["U.S. tax owed while living abroad is added only if you tick the U.S. citizen or green-card box; it covers federal income tax only, not self-employment, Social Security or state tax.", "Housing and living costs use each destination's typical values and tax uses a simplified estimate; use the matching regional calculator for a country-specific breakdown.", "Tax assumes remote or foreign-sourced income where applicable."] },
  "/international-relocation": { name: "International Relocation", taxDriven: false, sources: INTERNATIONAL_SOURCES, notes: [INTERNATIONAL_NOTE], exclusions: INTERNATIONAL_EXCLUSIONS },
  "/europe-relocation-calculator": { name: "Europe Relocation", taxDriven: false, sources: INTERNATIONAL_SOURCES, notes: [INTERNATIONAL_NOTE], exclusions: INTERNATIONAL_EXCLUSIONS },
  "/asia-relocation-calculator": { name: "Asia Relocation", taxDriven: false, sources: INTERNATIONAL_SOURCES, notes: [INTERNATIONAL_NOTE], exclusions: INTERNATIONAL_EXCLUSIONS },
  "/caribbean-relocation-calculator": { name: "Caribbean Relocation", taxDriven: false, sources: INTERNATIONAL_SOURCES, notes: [INTERNATIONAL_NOTE], exclusions: INTERNATIONAL_EXCLUSIONS },
  "/south-america-relocation-calculator": { name: "South America Relocation", taxDriven: false, sources: INTERNATIONAL_SOURCES, notes: [INTERNATIONAL_NOTE], exclusions: INTERNATIONAL_EXCLUSIONS },
});

/**
 * The state documents behind each state's income tax rules, as read for the 2026 refresh.
 * No-income-tax states link to the agency or constitutional page that confirms it.
 */
export const STATE_TAX_SOURCES: Readonly<Record<StateCode, readonly SourceRef[]>> = Object.freeze({
  al: [{ label: "Alabama Department of Revenue, 2025 Form 40 booklet", url: "https://www.revenue.alabama.gov/wp-content/uploads/2026/01/25f40bk.pdf" }],
  ak: [{ label: "Alaska Department of Revenue, Tax Division", url: "https://tax.alaska.gov/programs/programs/index.aspx?10001" }],
  az: [{ label: "Arizona Revised Statutes 43-1041 (standard deduction)", url: "https://www.azleg.gov/ars/43/01041.htm" }],
  ar: [{ label: "Arkansas HB 1001 (2026 first extraordinary session)", url: "https://arkleg.state.ar.us/Home/FTPDocument?path=%2FBills%2F2026S1%2FPublic%2FHB1001.pdf" }],
  ca: [{ label: "California Franchise Tax Board, 2025 Form 540 booklet", url: "https://www.ftb.ca.gov/forms/2025/2025-540-booklet.pdf" }],
  co: [{ label: "Colorado Department of Revenue, individual income tax guide", url: "https://tax.colorado.gov/individual-income-tax-guide" }],
  ct: [{ label: "Connecticut DRS, IP 2026(7)", url: "https://portal.ct.gov/-/media/drs/publications/pubsip/2026/ip-2026-7.pdf" }],
  dc: [{ label: "DC Office of Tax and Revenue, 2026 D-40ES booklet", url: "https://otr.cfo.dc.gov/sites/default/files/dc/sites/otr/publication/attachments/2026_D40ES_Book_wLinks04012026.pdf" }],
  de: [{ label: "Delaware Division of Revenue, personal income tax FAQs", url: "https://revenue.delaware.gov/frequently-asked-questions/personal-income-tax-faqs/" }],
  fl: [{ label: "Florida Constitution, Article VII, section 5", url: "https://leg.state.fl.us/Statutes/index.cfm?Mode=Constitution&Submenu=3" }],
  ga: [{ label: "Georgia HB 463 (2026)", url: "https://gov.georgia.gov/document/2026-signed-legislation/hb-463/download" }],
  hi: [{ label: "Hawaii Act 46 (2024), HB 2404 CD1", url: "https://data.capitol.hawaii.gov/sessions/session2024/bills/HB2404_CD1_.HTM" }],
  id: [{ label: "Idaho State Tax Commission, withholding computation", url: "https://tax.idaho.gov/taxes/income-tax/withholding/computing/" }],
  il: [{ label: "Illinois Department of Revenue, Informational Bulletin FY 2026-15", url: "https://tax.illinois.gov/research/publications/bulletins/fy-2026-15.html" }],
  in: [{ label: "Indiana DOR, income tax rates", url: "https://www.in.gov/dor/resources/tax-rates-and-reports/rates-fees-and-penalties/" }, { label: "Indiana DOR, Departmental Notice 1 (county rates)", url: "https://www.in.gov/dor/files/dn01.pdf" }],
  ia: [{ label: "Iowa Department of Revenue, 2026 individual income tax rate", url: "https://revenue.iowa.gov/press-release/2025-10-21/idr-announces-2026-individual-income-tax-and-interest-rates" }],
  ks: [{ label: "Kansas Department of Revenue, 2025 individual income tax booklet", url: "https://www.ksrevenue.gov/pdf/ip25.pdf" }],
  ky: [{ label: "Kentucky Department of Revenue, 2026 withholding formula", url: "https://revenue.ky.gov/Forms/2026%20Withholding%20Formula.pdf" }],
  la: [{ label: "Louisiana Department of Revenue, 2026 withholding tables", url: "https://dam.ldr.la.gov/taxforms/1306-1-26.pdf" }],
  me: [{ label: "Maine Revenue Services, 2026 income tax rate schedule", url: "https://www.maine.gov/revenue/sites/maine.gov.revenue/files/2026-05/ind_tax_rate_sched_2026_rev.pdf" }],
  md: [{ label: "Comptroller of Maryland, 2026 state and local withholding information", url: "https://www.marylandcomptroller.gov/content/dam/mdcomp/md/state-payroll/memos/2026/2026-maryland-state-and-local-withholding-information.pdf" }],
  ma: [{ label: "Massachusetts DOR, tax rates", url: "https://www.mass.gov/info-details/tax-rates" }, { label: "Massachusetts DOR, personal income tax exemptions", url: "https://www.mass.gov/info-details/personal-income-tax-exemptions" }],
  mi: [{ label: "Michigan Department of Treasury, 2026 withholding guide", url: "https://www.michigan.gov/taxes/-/media/Project/Websites/taxes/Forms/SUW/TY2026/446_Withholding-Guide_2026.pdf" }],
  mn: [{ label: "Minnesota Department of Revenue, 2026 brackets and standard deduction", url: "https://www.revenue.state.mn.us/press-release/2025-12-16/minnesota-income-tax-brackets-standard-deduction-and-dependent-exemption" }],
  ms: [{ label: "Mississippi HB 1 (2025)", url: "https://billstatus.ls.state.ms.us/documents/2025/pdf/HB/0001-0099/HB0001SG.pdf" }],
  mo: [{ label: "Missouri Department of Revenue, 2026 withholding formula", url: "https://dor.mo.gov/forms/Withholding%20Formula_2026.pdf" }],
  mt: [{ label: "Montana Department of Revenue, HB 337", url: "https://revenue.mt.gov/news/recent-news/HB-337" }],
  ne: [{ label: "Nebraska Department of Revenue, 2026 estimated income tax form", url: "https://revenue.nebraska.gov/sites/default/files/doc/tax-forms/2025/f_1040N-ES.pdf" }],
  nv: [{ label: "Nevada Department of Taxation, income tax in Nevada", url: "https://tax.nv.gov/about-nevada-department-of-taxation/income-tax-in-nevada" }],
  nh: [{ label: "New Hampshire Department of Revenue Administration, interest and dividends tax repeal", url: "https://www.revenue.nh.gov/news-and-media/repeal-nh-interest-and-dividends-tax-now-effect" }],
  nj: [{ label: "New Jersey Division of Taxation, tax rate schedules", url: "https://www.nj.gov/treasury/taxation/pdf/current/njtaxratesch.pdf" }],
  nm: [{ label: "New Mexico HB 252 (2024)", url: "https://nmlegis.gov/sessions/24%20Regular/bills/house/HB0252.PDF" }],
  ny: [{ label: "New York State Department of Taxation and Finance, NYS-50-T-NYS (1/26)", url: "https://www.tax.ny.gov/pdf/publications/withholding/nys50_t_nys.pdf" }, { label: "New York IT-201 instructions (tax computation worksheets)", url: "https://www.tax.ny.gov/pdf/current_forms/it/it201i.pdf" }],
  nc: [{ label: "North Carolina Department of Revenue, tax rate schedules", url: "https://www.ncdor.gov/taxes-forms/individual-income-tax/tax-rate-schedules" }],
  nd: [{ label: "North Dakota Office of State Tax Commissioner, 2026 Form ND-1ES", url: "https://www.tax.nd.gov/sites/www/files/documents/forms/software-developer/individual-income-forms/28709-form-nd-1es-2026%20final.pdf" }],
  oh: [{ label: "Ohio Revised Code 5747.02", url: "https://codes.ohio.gov/ohio-revised-code/section-5747.02" }, { label: "Ohio Revised Code 5747.025 (personal exemptions)", url: "https://codes.ohio.gov/ohio-revised-code/section-5747.025" }],
  ok: [{ label: "Oklahoma HB 2764 (enrolled)", url: "https://www.oklegislature.gov/cf_pdf/2025-26%20ENR/hB/HB2764%20ENR.PDF" }],
  or: [{ label: "Oregon Department of Revenue, 2026 withholding tax formulas", url: "https://www.oregon.gov/dor/forms/FormsPubs/withholding-tax-formulas_206-436_2026.pdf" }],
  pa: [{ label: "Pennsylvania Department of Revenue, 2025 PA-40", url: "https://www.pa.gov/content/dam/copapwp-pagov/en/revenue/documents/formsandpublications/formsforindividuals/pit/documents/2025/2025_pa-40.pdf" }],
  ri: [{ label: "Rhode Island Division of Taxation, ADV 2025-22 (tax year 2026 amounts)", url: "https://tax.ri.gov/sites/g/files/xkgbur541/files/2025-11/ADV_2025_22_Inflation_Adjustments.pdf" }],
  sc: [{ label: "South Carolina DOR, Information Letter 26-20", url: "https://dor.sc.gov/sites/dor/files/policies/IL26-20.pdf" }],
  sd: [{ label: "South Dakota Department of Revenue", url: "https://dor.sd.gov/individuals/taxes/" }],
  tn: [{ label: "Tennessee Department of Revenue, Hall income tax repeal", url: "https://www.tn.gov/revenue/taxes/hall-income-tax.html" }],
  tx: [{ label: "Texas Constitution, Article VIII, section 24-a", url: "https://tcss.legis.texas.gov/resources/CN/htm/CN.8.htm" }],
  ut: [{ label: "Utah Code 59-10-104", url: "https://le.utah.gov/xcode/Title59/Chapter10/59-10-S104.html" }],
  vt: [{ label: "Vermont Department of Taxes, 2026 withholding guide GB-1210", url: "https://tax.vermont.gov/sites/tax/files/documents/GB-1210-2026.pdf" }],
  va: [{ label: "Virginia Tax, 2025 Form 760 instructions", url: "https://www.tax.virginia.gov/sites/default/files/vatax-pdf/2025-760-instructions.pdf" }, { label: "Virginia Tax, 2026 legislative summary", url: "https://www.tax.virginia.gov/sites/default/files/inline-files/2026-legislative-summary.pdf" }],
  wa: [{ label: "Washington Senate final bill report, ESSB 6346 (tax begins with 2028 income)", url: "https://lawfilesext.leg.wa.gov/biennium/2025-26/Pdf/Bill%20Reports/Senate/6346-S.E%20SBR%20FBR%2026.pdf" }],
  wv: [{ label: "West Virginia State Tax Department, 2026 income tax rate cut", url: "https://tax.wv.gov/Individuals/Pages/PersonalIncomeTaxReductionBill.aspx" }],
  wi: [{ label: "Wisconsin Department of Revenue, 2026 Form 1-ES instructions", url: "https://www.revenue.wi.gov/TaxForms2026/2026-Form1-ES-Inst.pdf" }],
  wy: [{ label: "Wyoming Department of Revenue", url: "https://revenue.wyo.gov/" }],
});

/** Local income tax sources, shown with the state list. */
export const LOCAL_TAX_SOURCES: readonly SourceRef[] = Object.freeze([
  { label: "Philadelphia Department of Revenue, Wage Tax rates", url: "https://www.phila.gov/services/payments-assistance-taxes/taxes/business-taxes/business-taxes-by-type/wage-tax-employers/" },
  { label: "City of Pittsburgh, taxes", url: "https://www.pittsburghpa.gov/City-Government/Finance-Budget/Taxes" },
  { label: "City of Columbus Income Tax Division", url: "https://www.columbus.gov/Government/City-Auditor/Income-Tax-Division" },
  { label: "Cleveland Central Collection Agency, tax rates", url: "http://ccatax.ci.cleveland.oh.us/?p=effective" },
  { label: "City of Cincinnati, income tax FAQ", url: "https://www.cincinnati-oh.gov/finance/frequently-asked-questions/" },
  { label: "Ohio Revised Code 718.01 (municipal income tax base)", url: "https://codes.ohio.gov/ohio-revised-code/section-718.01" },
  { label: "Michigan Department of Treasury, 2026 City of Detroit withholding guide", url: "https://www.michigan.gov/taxes/-/media/Project/Websites/taxes/Forms/City-Withholding/TY2026/5469_ty2026.pdf" },
  { label: "Kansas City, Missouri, tax FAQs (earnings tax)", url: "https://www.kcmo.gov/city-hall/departments/finance/tax-home/tax-faqs" },
  { label: "City of St. Louis Collector of Revenue, taxable and non-taxable items", url: "https://www.stlouis-mo.gov/government/departments/collector/earnings-tax/taxable-items.cfm" },
  { label: "Comptroller of Maryland, county income tax rates (2026 withholding information)", url: "https://www.marylandcomptroller.gov/content/dam/mdcomp/md/state-payroll/memos/2026/2026-maryland-state-and-local-withholding-information.pdf" },
  { label: "Indiana DOR, Departmental Notice 1 (county rates)", url: "https://www.in.gov/dor/files/dn01.pdf" },
  { label: "New York State Department of Taxation and Finance, NYC resident tax (IT-201 instructions)", url: "https://www.tax.ny.gov/pdf/current_forms/it/it201i.pdf" },
]);
