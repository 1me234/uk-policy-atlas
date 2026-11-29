// Taxes the core model left out (capital gains, inheritance, stamp duty, business rates, land value and wealth taxes,
// pension tax relief, alcohol and tobacco duties, threshold freezes), the Bank of England (quantitative easing and
// tightening, interest on reserves, the Bank's mandate, and the Treasury setting Bank Rate), and the housing market
// (house prices, rents, land values, home ownership and sales).
//
// Pure functions, no React, and no runtime import from the engine, so the engine can call into this file.
// engine.ts calls:
//   finPre()    after services and people: tax receipts, extra homes, jobs and hours, demand, supply and prices;
//   monetary()  inside the inflation and Bank Rate loop: the Bank's reaction function under each mandate;
//   finPost()   after Bank Rate is known: debt interest on reserves and QE, and the housing market with its fiscal knock-ons.
// Outcomes are written into the service paths as fin_* series (levels in the scenario S, baseline levels in SB), so
// the sandbox's superposition and the scorecard treat them like every other path.
import type { Channel, Event, LeverDef, Score } from "./engine";
import type { Param, ParamValues } from "./params";

export const FIN_TAX = "Taxes on gains, wealth, property and spending";
export const FIN_BANK = "Bank of England and money";
export const FIN_HOUSING = "Housing market and land";
export const FIN_GROUPS = [FIN_TAX, FIN_BANK, FIN_HOUSING];

export type FinLevers = {
  cgtPp: number; ihtPp: number; ihtNrbK: number; thresholdsPct: number; freezeYears: number; pensionRelief: number; pensionNics: number;
  sdltPct: number; sdltSurchargePp: number; bizRatesPct: number; lvtPct: number; lvtReplace: number; wealthPct: number; wealthThreshold: number;
  alcoholPct: number; tobaccoPct: number;
  qeBn: number; reservesUnpaidPct: number; bankMandate: number; bankRateDirect: number; bankRateSetPp: number;
  rentControl: number; ftbSubsidy: number; landEuvK: number;
};
export const FIN_ZERO: FinLevers = {
  cgtPp: 0, ihtPp: 0, ihtNrbK: 0, thresholdsPct: 0, freezeYears: 0, pensionRelief: 0, pensionNics: 0,
  sdltPct: 0, sdltSurchargePp: 0, bizRatesPct: 0, lvtPct: 0, lvtReplace: 0, wealthPct: 0, wealthThreshold: 0, alcoholPct: 0, tobaccoPct: 0,
  qeBn: 0, reservesUnpaidPct: 0, bankMandate: 0, bankRateDirect: 0, bankRateSetPp: 0, rentControl: 0, ftbSubsidy: 0, landEuvK: 0,
};

const MANDATES = ["2% CPI inflation target (current)", "3% inflation target", "4% inflation target", "Nominal GDP level target", "Dual mandate: inflation and maximum employment", "Price-level target (a 2% path, so misses are made up)"];
const THRESHOLDS_M = [2, 1, 0.5, 5, 10];
export const FIN_LEVERS: LeverDef[] = [
  { k: "cgtPp", group: FIN_TAX, label: "Capital gains tax rates (18% and 24% today)", unit: "pp", min: -24, max: 76, step: 1, help: "Added to both main rates. HMRC's ready reckoner shows the yield peaking early: people hold assets longer or time their sales, so a 10-point rise loses money. Cuts cost less than the static sum because more gains are realised." },
  { k: "ihtPp", group: FIN_TAX, label: "Inheritance tax rate (40% today)", unit: "pp", min: -40, max: 60, step: 1, help: "−40 abolishes inheritance tax. Big rises are partly avoided through gifts, trusts and reliefs." },
  { k: "ihtNrbK", group: FIN_TAX, label: "Inheritance tax nil-rate band (£325,000 today)", unit: "£k", min: -325, max: 5000, step: 25, help: "Change in the tax-free amount per person. Raising it takes estates out of tax; the cost follows HMRC's ready reckoner and tails off as fewer estates are left to pay." },
  { k: "thresholdsPct", group: FIN_TAX, label: "All income tax allowances and thresholds", unit: "%", min: -50, max: 100, step: 1, help: "Moves the personal allowance and the higher-rate threshold together, from the year the policy starts. Negative values are a stealth rise: more people pay, and more pay the higher rate." },
  { k: "freezeYears", group: FIN_TAX, label: "Income tax threshold freeze: years added after April 2031", unit: "years", min: -5, max: 10, step: 1, help: "Thresholds are frozen until April 2031 under current plans, then rise with prices. Each extra year of freeze pulls about 2% more income into tax (fiscal drag). Negative values unfreeze them earlier." },
  { k: "pensionRelief", group: FIN_TAX, label: "Income tax relief on pension contributions", unit: "", min: 0, max: 4, step: 1, opts: ["At each saver's marginal rate (current)", "Flat 30% for everyone", "Flat 25% for everyone", "Basic rate (20%) only", "No relief on contributions (pensions taxed like ISAs)"], help: "Relief costs about £50bn a year in income tax, two-thirds of it to higher and additional-rate taxpayers. Restricting it raises money mainly from higher earners; some is lost as savers switch to salary sacrifice and other routes. Without relief, pension income later on would be tax-free, which costs money only decades from now." },
  { k: "pensionNics", group: FIN_TAX, label: "National Insurance on employer pension contributions", unit: "", min: 0, max: 1, step: 1, opts: ["None (current, with the planned £2,000 salary sacrifice cap from 2029)", "Charge employer NICs on all employer contributions"], help: "Works like a rise in employer NICs: most of it ends up in lower pay over time, and some jobs go." },
  { k: "sdltPct", group: FIN_TAX, label: "Stamp duty on homes: all rates", unit: "%", min: -100, max: 300, step: 5, help: "Proportional change in every residential rate. −100 abolishes stamp duty on homes. Higher rates mean fewer sales and people moving less; part of a cut goes into higher prices." },
  { k: "sdltSurchargePp", group: FIN_TAX, label: "Stamp duty surcharge on second homes and buy-to-let (5pp today)", unit: "pp", min: -5, max: 20, step: 1, help: "HMRC's ready reckoner shows a rise losing money, as landlords and second-home buyers stop buying. Fewer landlords means fewer homes to rent and slightly higher rents, and more homes for owner-occupiers." },
  { k: "bizRatesPct", group: FIN_TAX, label: "Business rates", unit: "%", min: -100, max: 200, step: 5, help: "Change in all business rates bills (about £34bn across the UK). Firms pay at first; within about three years most of a change falls on landlords through lower or higher rents." },
  { k: "lvtPct", group: FIN_TAX, label: "Land value tax (% of land value a year)", unit: "%", min: 0, max: 10, step: 0.1, help: "A yearly tax on the value of land, not buildings, with farmland and public land exempt. Land values fall at once by the taxed share of the land's yield, so today's owners bear it. It cannot be passed on in rents, and idle land is brought into use." },
  { k: "lvtReplace", group: FIN_TAX, label: "What the land value tax replaces", unit: "", min: 0, max: 3, step: 1, opts: ["Nothing: on top of existing taxes", "Business rates", "Business rates and council tax", "Business rates, council tax and stamp duty on homes"], help: "Councils keep the same money as a grant when council tax or business rates go. Only applies when the land value tax rate is above zero." },
  { k: "wealthPct", group: FIN_TAX, label: "Annual wealth tax", unit: "%", min: 0, max: 10, step: 0.1, help: "A yearly tax on each person's net wealth above the threshold, including homes and pensions. The taxable base shrinks as people move abroad, move assets or under-value them; the elasticity is a parameter." },
  { k: "wealthThreshold", group: FIN_TAX, label: "Wealth tax threshold", unit: "", min: 0, max: 4, step: 1, opts: ["Wealth above £2m a person", "Above £1m", "Above £500,000", "Above £5m", "Above £10m"] },
  { k: "alcoholPct", group: FIN_TAX, label: "Alcohol duties", unit: "%", min: -100, max: 300, step: 5, help: "Change in all alcohol duty rates. Drinkers cut back as prices rise, so the yield per point falls; drinking, hospital admissions and deaths fall too." },
  { k: "tobaccoPct", group: FIN_TAX, label: "Tobacco duties", unit: "%", min: -100, max: 300, step: 5, help: "HMRC's ready reckoner shows a rise raising very little: smokers quit, cut down or switch to smuggled and cross-border tobacco. Fewer people smoke over time." },
  { k: "qeBn", group: FIN_BANK, label: "Quantitative easing (+) or faster tightening (−)", unit: "£bn/yr", min: -200, max: 500, step: 10, help: "Gilts the Bank buys (+) or sells (−) each year on top of its current plan to shrink holdings by about £70bn a year. Buying lowers gilt yields and supports demand and asset prices; the public sector then pays Bank Rate on the reserves created instead of the gilt yield. The MPC still sets Bank Rate, so it leans against the extra demand." },
  { k: "reservesUnpaidPct", group: FIN_BANK, label: "Share of banks' reserves paid no interest", unit: "%", min: 0, max: 100, step: 5, help: "Today the Bank pays Bank Rate on all reserves, most of them created by QE, and the Treasury covers the cost. A tiered system (as in the euro area and Japan) pays nothing on part of them. It saves debt interest, but works as a tax on banks: some is lost in bank profits taxes, some is passed to borrowers, and at high shares the Bank's control of market rates weakens." },
  { k: "bankMandate", group: FIN_BANK, label: "Bank of England mandate", unit: "", min: 0, max: 5, step: 1, opts: MANDATES, help: "Set by the Chancellor's annual remit letter and the Bank of England Act 1998. A higher target means higher inflation and interest rates, faster erosion of the debt, and a higher inflation risk premium on gilts." },
  { k: "bankRateDirect", group: FIN_BANK, label: "Who sets Bank Rate", unit: "", min: 0, max: 1, step: 1, opts: ["The independent MPC (current)", "The Treasury (end of operational independence)"], help: "The Treasury can direct the Bank in extreme circumstances (section 19 of the Bank of England Act 1998), or Parliament can end independence. Markets then expect higher inflation and demand a premium on gilts." },
  { k: "bankRateSetPp", group: FIN_BANK, label: "Bank Rate set by the Treasury, vs the baseline path", unit: "pp", min: -6, max: 15, step: 0.25, help: "Only used when the Treasury sets Bank Rate. The baseline path is about 3.5%." },
  { k: "rentControl", group: FIN_HOUSING, label: "Rent control (private rents)", unit: "", min: 0, max: 3, step: 1, opts: ["None (current)", "Rises for sitting tenants capped at CPI", "Two-year rent freeze, then a CPI cap", "Cap on all rents at CPI, including new lets"], help: "Tenants pay less, but some landlords sell up, so fewer homes are let and new lets cost more. The bigger and longer the cap, the bigger both effects." },
  { k: "ftbSubsidy", group: FIN_HOUSING, label: "Equity loans for first-time buyers (like Help to Buy)", unit: "£bn/yr", min: 0, max: 20, step: 0.5, help: "Loans count towards net debt but only expected losses count as borrowing. Much of the support ends up in higher prices where supply is tight." },
  { k: "landEuvK", group: FIN_HOUSING, label: "Homes on land bought at existing-use value", unit: "k/yr", min: 0, max: 300, step: 5, help: "Development corporations buy land at its value without planning permission (as the new towns did before 1959), put in roads and services, and sell serviced plots, keeping the uplift. Homes come three years later; some would have been built anyway." },
];

/** HMRC ready reckoner lines this module reads (added to the baseline's ready reckoner map). */
export const FIN_TRR: Record<string, string> = {
  cgtH1: "Increase higher Capital Gains Tax rate by 1 percentage point", cgtH5: "Increase higher Capital Gains Tax rate by 5 percentage points", cgtH10: "Increase higher Capital Gains Tax rate by 10 percentage points",
  cgtL1: "Increase lower Capital Gains Tax rate by 1 percentage point", cgtL5: "Increase lower Capital Gains Tax rate by 5 percentage points", cgtL10: "Increase lower Capital Gains Tax rate by 10 percentage points",
  ihtRate: "Increase standard rate for estates left on death by 1 percentage point", ihtNrb: "Increase Nil Rate Band by £5,000 (cost)",
  allowUp10: "Increase all main allowances, starting and basic rate limits by 10% (cost)", allowDown10: "Decrease all main allowances, starting and basic rate limits by 10% (yield)",
  surchUp: "Increase Higher Rates of Duty on Additional Dwellings by 1 percentage point (Yield)", surchDown: "Decrease Higher Rates of Duty on Additional Dwellings by 1 percentage point (Cost)",
  beer: "Beer and cider duties", wine: "Wine and other fermented product duties", spirits: "Spirits duties", tobacco: "Tobacco Duties",
};

/** OBR receipts for the taxes this module changes, £bn nominal, extended past the forecast with nominal GDP. */
const RECEIPT_LINES: Record<string, string> = {
  cgt: "Capital gains tax", iht: "Inheritance tax", sdlt: "Stamp duty land tax (includes Scottish LBTT and ATED)", alcohol: "Alcohol duties", tobacco: "Tobacco duties", ctax: "Council tax",
};
const FALLBACK: Record<string, number> = { cgt: 25.6, iht: 9.1, sdlt: 16.5, alcohol: 12.8, tobacco: 7.4, ctax: 54 };
export function finTaxBase(fiscal: any, years: string[], gdp: number[]): Record<string, number[]> {
  const r = fiscal?.receipts_bn, out: Record<string, number[]> = {};
  for (const [k, label] of Object.entries(RECEIPT_LINES)) {
    const s: number[] | undefined = r?.series?.[label];
    const v = years.map((y) => { const i = r?.years?.indexOf(y) ?? -1; return i >= 0 && s?.[i] != null ? s[i] : NaN; });
    if (isNaN(v[0])) v[0] = FALLBACK[k];
    for (let t = 1; t < v.length; t++) if (isNaN(v[t])) v[t] = (v[t - 1] / gdp[t - 1]) * gdp[t];
    out[k] = v;
  }
  return out;
}

const OBR_REC = { source: "OBR, Economic and fiscal outlook November 2025, receipts by tax (supplementary tables)", url: "https://obr.uk/efo/economic-and-fiscal-outlook-november-2025/" };
const HMRC_TRR = { source: "HMRC, Direct effects of illustrative tax changes (June 2025)", url: "https://www.gov.uk/government/statistics/direct-effects-of-illustrative-tax-changes" };
const WTC = { source: "Advani, Chamberlain and Summers, A wealth tax for the UK, Wealth Tax Commission final report (2020): a one-off 5% tax on wealth above £500,000 raises £260bn after avoidance and valuation, about £80bn above £2m", url: "https://www.wealthandpolicy.com/wp/WealthTaxFinalReport.pdf" };
const BOE_QE = { source: "Bank of England, Quantitative tightening: the story so far (Quarterly Bulletin 2023 Q2) and the Asset Purchase Facility quarterly reports", url: "https://www.bankofengland.co.uk/quarterly-bulletin/2023/2023-q2/quantitative-tightening-the-story-so-far" };
const ONS_HPI = { source: "ONS, UK House Price Index and Price Index of Private Rents (monthly, 2025)", url: "https://www.ons.gov.uk/economy/inflationandpriceindices/bulletins/housepriceindex/latest" };
const ONS_NBS = { source: "ONS, National balance sheet 2025: land is roughly half of UK net worth", url: "https://www.ons.gov.uk/economy/nationalaccounts/uksectoraccounts/bulletins/nationalbalancesheet/latest" };

const TG = "Taxes on gains, wealth and property", DG = "Duties and health", BG = "Bank of England", HG = "Housing market";
export const FIN_PARAMS: Param[] = [
  // Taxes on gains, wealth and property
  { id: "cgt_avg_rate", group: TG, label: "Average capital gains tax rate paid today", value: 22, unit: "%", kind: "assumption", note: "Most gains are taxed at the higher 24% rate; some at 18% and the 14% Business Asset Disposal Relief rate.", step: 1 },
  { id: "cgt_cut_w", group: TG, label: "Cost of a small capital gains tax cut, as a share of its static cost", value: 0.35, unit: "×", kind: "assumption", note: "HMRC's ready reckoner shows a 1-point rise raising almost nothing, because people delay selling; a cut releases gains. The share rises to 1 at abolition.", ...HMRC_TRR, step: 0.05, min: 0, max: 1 },
  { id: "iht_avoid", group: TG, label: "Inheritance tax rate rise at which avoidance eats all extra yield per point", value: 150, unit: "pp", kind: "assumption", note: "The extra yield per point falls in a straight line, as estates use gifts, trusts and reliefs more.", step: 10 },
  { id: "sdlt_res_share", group: TG, label: "Share of stamp duty land tax paid on homes", value: 0.7, unit: "×", kind: "official", source: "HMRC, Annual Stamp Tax Statistics 2024-25 (approximate)", url: "https://www.gov.uk/government/statistics/uk-stamp-tax-statistics", step: 0.05, min: 0, max: 1 },
  { id: "sdlt_e", group: TG, label: "Stamp duty behaviour: lost yield per unit of proportional rate rise", value: 0.4, unit: "×", kind: "assumption", note: "Fewer sales, cheaper homes bought and bunching under thresholds. HMRC's ready reckoner implies about 0.5 for the main bands and more for the top ones; the yield peaks when rates are about 75% higher.", ...HMRC_TRR, step: 0.05, min: 0 },
  { id: "sdlt_eff", group: TG, label: "Stamp duty on homes as a share of what buyers pay", value: 3.5, unit: "%", kind: "assumption", note: "About £12bn on roughly £330bn of residential sales a year (1.1m sales at about £290,000).", step: 0.1 },
  { id: "sdlt_tx", group: TG, label: "Extra home sales per 1pp lower effective stamp duty", value: 4, unit: "%", kind: "research", source: "Best and Kleven (2018), Housing market responses to transaction taxes: evidence from notches and stimulus in the UK, Review of Economic Studies", url: "https://doi.org/10.1093/restud/rdx032", step: 0.5 },
  { id: "sdlt_cap", group: TG, label: "Share of a stamp duty change that ends up in house prices", value: 0.5, unit: "×", kind: "research", source: "Besley, Meads and Surico (2014), The incidence of transaction taxes: evidence from a stamp duty holiday, Journal of Public Economics: sellers captured about 60% of the 2008-09 holiday", url: "https://doi.org/10.1016/j.jpubeco.2014.07.005", step: 0.05, min: 0, max: 1 },
  { id: "biz_rates", group: TG, label: "Business rates receipts (UK)", value: 34, unit: "£bn", kind: "official", ...OBR_REC, note: "National non-domestic rates in England plus the devolved nations, 2026-27 (approximate).", step: 0.5 },
  { id: "br_behav", group: TG, label: "Share of a business rates rise lost to avoidance and empty property", value: 0.1, unit: "×", kind: "assumption", step: 0.05, min: 0, max: 1 },
  { id: "br_rent_pass", group: TG, label: "Share of a business rates change that ends up in rents (after three years)", value: 0.75, unit: "×", kind: "research", source: "Bond, Denny, Hall and McCrae (1996), Who pays business rates? Fiscal Studies; confirmed for small business rate relief by the IFS (2019)", url: "https://ifs.org.uk/publications/who-pays-business-rates", step: 0.05, min: 0, max: 1 },
  { id: "br_jobs", group: TG, label: "Jobs lost per £1bn of business rates that firms bear", value: 2, unit: "k", kind: "assumption", note: "Set equal to employer NICs per £ of cost to firms.", step: 0.1 },
  { id: "land_value", group: TG, label: "Value of UK land", value: 6000, unit: "£bn", kind: "official", ...ONS_NBS, note: "Approximate, 2026. About three-quarters is under homes.", step: 100 },
  { id: "land_yield", group: TG, label: "Rental yield on land (and discount rate on property taxes)", value: 4, unit: "%", kind: "assumption", note: "A land value tax at rate τ cuts land values by τ/(yield + τ): a 1% tax cuts them by a fifth.", step: 0.25 },
  { id: "lvt_exempt", group: TG, label: "Share of land value exempt from land value tax", value: 0.15, unit: "×", kind: "assumption", note: "Farmland, forestry and public land.", step: 0.05, min: 0, max: 1 },
  { id: "lvt_collect", group: TG, label: "Share of land value tax collected", value: 0.95, unit: "×", kind: "assumption", step: 0.01, min: 0, max: 1 },
  { id: "land_share", group: TG, label: "Land's share of the price of a home", value: 0.6, unit: "×", kind: "assumption", note: "Higher in London and the South East, lower in the North. ONS estimates put land at roughly 55% to 70% of residential property value.", ...ONS_NBS, step: 0.05, min: 0, max: 1 },
  { id: "dwellings_value", group: TG, label: "Value of UK homes", value: 9000, unit: "£bn", kind: "assumption", note: "Savills and ONS estimates are £8.5tn to £9.5tn.", step: 100 },
  { id: "lvt_homes", group: TG, label: "Extra homes a year per 1% land value tax, from idle land brought into use", value: 5, unit: "k", kind: "assumption", step: 1 },
  { id: "lvt_br_gdp", group: TG, label: "Long-run GDP gain from replacing business rates with land value tax", value: 0.2, unit: "%", kind: "assumption", note: "Business rates tax buildings and plant as well as land; the Mirrlees Review argued for taxing land alone. Builds up over five years.", url: "https://ifs.org.uk/publications/mirrlees-review", step: 0.05 },
  { id: "wt_base", group: TG, label: "Taxable wealth above £500,000 a person", value: 5200, unit: "£bn", kind: "research", ...WTC, note: "£260bn ÷ 5%. Smaller above higher thresholds: about £1.6tn above £2m.", step: 100 },
  { id: "wt_alpha", group: TG, label: "How fast taxable wealth thins out above a higher threshold (Pareto exponent)", value: 0.85, unit: "", kind: "research", ...WTC, note: "Fitted to the Commission's £500,000 and £2m bases.", step: 0.05 },
  { id: "wt_elast", group: TG, label: "Fall in taxable wealth per 1pp of annual wealth tax", value: 12, unit: "%", kind: "research", source: "Advani and Tarrant (2021), Behavioural responses to a wealth tax, Fiscal Studies: estimates range from about 7% to over 30% per point", url: "https://doi.org/10.1111/1475-5890.12285", note: "Builds up over five years: emigration, moving assets, under-valuing and spending down.", step: 1 },
  { id: "wt_collect", group: TG, label: "Share of a wealth tax collected", value: 0.9, unit: "×", kind: "assumption", step: 0.05, min: 0, max: 1 },
  { id: "wt_gdp", group: TG, label: "Long-run fall in GDP per 1pp of annual wealth tax", value: 0.1, unit: "%", kind: "assumption", note: "Less saving and investment by the wealthy and some entrepreneurs leaving. Builds up over five years.", step: 0.05 },
  { id: "pr_flat30", group: TG, label: "Yield of flat 30% pension relief", value: 1, unit: "£bn", kind: "assumption", note: "Close to revenue-neutral: basic-rate savers gain, higher-rate savers lose (Pensions Policy Institute and IFS work on flat-rate relief).", url: "https://ifs.org.uk/publications/tax-treatment-pensions", step: 0.5 },
  { id: "pr_flat25", group: TG, label: "Yield of flat 25% pension relief", value: 5, unit: "£bn", kind: "assumption", step: 0.5 },
  { id: "pr_basic", group: TG, label: "Yield of basic-rate-only pension relief", value: 13, unit: "£bn", kind: "assumption", note: "Higher and additional-rate relief is roughly a third of the £50bn gross income tax relief (HMRC, Private pension statistics).", url: "https://www.gov.uk/government/statistics/private-pension-statistics-commentary", step: 0.5 },
  { id: "pr_none", group: TG, label: "Yield of ending relief on contributions", value: 40, unit: "£bn", kind: "assumption", note: "Gross relief net of the income tax that would later fall on pensions already in payment as relief is withdrawn.", step: 1 },
  { id: "pr_behav", group: TG, label: "Share of pension relief savings lost to behaviour", value: 0.25, unit: "×", kind: "assumption", note: "Salary sacrifice, employer contributions and timing.", step: 0.05, min: 0, max: 1 },
  { id: "pn_yield", group: TG, label: "Employer NICs on employer pension contributions, yield", value: 17, unit: "£bn", kind: "official", source: "HMRC, Estimated cost of tax reliefs: NICs relief on employer pension contributions (about £24bn gross, less the planned salary sacrifice cap and behaviour)", url: "https://www.gov.uk/government/statistics/main-tax-expenditures-and-structural-reliefs", step: 0.5 },
  { id: "m_wealth", group: TG, label: "Demand multiplier on taxes on wealth, land and gains", value: 0.1, unit: "×", kind: "assumption", note: "Wealthy households and landowners cut spending little when taxed.", step: 0.05 },
  // Duties and health
  { id: "alc_delta", group: DG, label: "Alcohol duty as a share of the retail price", value: 0.25, unit: "×", kind: "assumption", note: "Higher for spirits and supermarket drinks, lower in pubs. With the elasticity, reproduces HMRC's yield of about £0.11bn per 1%.", ...HMRC_TRR, step: 0.05, min: 0, max: 0.95 },
  { id: "alc_eps", group: DG, label: "Price elasticity of alcohol demand", value: 0.55, unit: "", kind: "research", source: "Meng and others (2014), Estimating own and cross price elasticities of alcohol demand in the UK, Sheffield Alcohol Research Group for HMRC", url: "https://www.gov.uk/government/publications/estimating-the-own-and-cross-price-elasticities-of-alcohol-demand-in-the-uk", step: 0.05 },
  { id: "tob_delta", group: DG, label: "Tobacco duty as a share of the retail price", value: 0.65, unit: "×", kind: "assumption", note: "Specific and ad valorem duty on cigarettes is about two-thirds of the price; less for hand-rolling tobacco.", step: 0.05, min: 0, max: 0.95 },
  { id: "tob_eps", group: DG, label: "Price elasticity of legal tobacco sales", value: 1.33, unit: "", kind: "assumption", note: "Includes smokers switching to smuggled and cross-border tobacco. Chosen to reproduce HMRC's yield of about £0.01bn per 1%.", ...HMRC_TRR, step: 0.05 },
  { id: "tob_part", group: DG, label: "Fall in smoking prevalence per 1% higher price", value: 0.3, unit: "%", kind: "research", source: "Gallet and List (2003), Cigarette demand: a meta-analysis of elasticities, Health Economics: participation elasticities of about −0.3 to −0.5", url: "https://doi.org/10.1002/hec.765", step: 0.05 },
  { id: "smoke_base", group: DG, label: "Adults who smoke (UK)", value: 11.9, unit: "%", kind: "official", source: "ONS, Adult smoking habits in the UK: 2023", url: "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandlifeexpectancies/bulletins/adultsmokinghabitsingreatbritain/2023", step: 0.1 },
  { id: "alc_deaths", group: DG, label: "Alcohol-specific deaths a year (UK)", value: 10473, unit: "", kind: "official", source: "ONS, Alcohol-specific deaths in the UK: registered in 2023", url: "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/causesofdeath/bulletins/alcoholrelateddeathsintheunitedkingdom/registeredin2023", step: 100 },
  { id: "alc_nhs", group: DG, label: "Cost of alcohol to the NHS", value: 3.5, unit: "£bn", kind: "official", source: "Public Health England, The public health burden of alcohol (2016), uprated", url: "https://www.gov.uk/government/publications/the-public-health-burden-of-alcohol-evidence-review", step: 0.1 },
  { id: "tob_nhs", group: DG, label: "Cost of smoking to the NHS and social care", value: 3, unit: "£bn", kind: "research", source: "ASH, The economic and social costs of smoking (2024 estimates, approximate)", url: "https://ash.org.uk/resources/view/ash-ready-reckoner", step: 0.1 },
  { id: "cpi_alc", group: DG, label: "Alcohol's weight in the CPI basket", value: 0.02, unit: "×", kind: "official", source: "ONS, Consumer price inflation basket and weights 2025", url: "https://www.ons.gov.uk/economy/inflationandpriceindices/articles/ukconsumerpriceinflationbasketofgoodsandservices/2025", step: 0.005 },
  { id: "cpi_tob", group: DG, label: "Tobacco's weight in the CPI basket", value: 0.016, unit: "×", kind: "official", source: "ONS, Consumer price inflation basket and weights 2025", url: "https://www.ons.gov.uk/economy/inflationandpriceindices/articles/ukconsumerpriceinflationbasketofgoodsandservices/2025", step: 0.005 },
  // Bank of England
  { id: "br_base", group: BG, label: "Bank Rate in the baseline", value: 3.5, unit: "%", kind: "assumption", note: "Roughly the path markets expect from 2026. The model works in changes from this.", url: "https://www.bankofengland.co.uk/monetary-policy-report/2025/november-2025", step: 0.25 },
  { id: "cpi_base", group: BG, label: "CPI inflation in the baseline", value: 2, unit: "%", kind: "assumption", note: "The OBR expects inflation back near the 2% target from 2027.", step: 0.1 },
  { id: "gilt_base", group: BG, label: "10-year gilt yield in the baseline", value: 4.5, unit: "%", kind: "assumption", step: 0.1 },
  { id: "apf_base", group: BG, label: "Gilts held by the Bank (Asset Purchase Facility), 2026", value: 490, unit: "£bn", kind: "official", ...BOE_QE, note: "At face value, falling under the current plan.", step: 10 },
  { id: "qt_plan", group: BG, label: "Planned fall in the Bank's gilt holdings a year (QT)", value: 70, unit: "£bn", kind: "official", source: "Bank of England, Monetary Policy Committee decision on the gilt stock reduction, September 2025", url: "https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes/2025/september-2025", step: 5 },
  { id: "res_base", group: BG, label: "Banks' reserves at the Bank of England, 2026", value: 600, unit: "£bn", kind: "official", ...BOE_QE, note: "Reserves fall roughly one-for-one with QT, towards a floor banks need.", step: 10 },
  { id: "res_floor", group: BG, label: "Lowest level of reserves banks need", value: 345, unit: "£bn", kind: "official", source: "Bank of England, the preferred minimum range of reserves (PMRR), 2024 estimate", url: "https://www.bankofengland.co.uk/speech/2024/may/andrew-hauser-speech-at-the-bank-of-england-markets-forum", step: 5 },
  { id: "qe_gilt", group: BG, label: "Fall in gilt yields per £100bn of QE", value: 0.1, unit: "pp", kind: "research", ...BOE_QE, note: "Early QE moved yields by about 0.5pp per £100bn; the Bank estimates QT has added only about 0.1pp to 0.25pp in total.", step: 0.01 },
  { id: "qe_gdp", group: BG, label: "Rise in demand per £100bn of QE", value: 0.15, unit: "% of GDP", kind: "assumption", note: "The Bank estimated £200bn of QE in 2009-10 raised GDP by 1.5% to 2%; later rounds and sales by much less.", url: "https://www.bankofengland.co.uk/quarterly-bulletin/2011/q3/the-united-kingdoms-quantitative-easing-policy-design-operation-and-impact", step: 0.05 },
  { id: "qe_house", group: BG, label: "Rise in house prices per £100bn of QE", value: 1, unit: "%", kind: "assumption", note: "Through lower long-term rates and higher asset prices.", step: 0.25 },
  { id: "tier_tax", group: BG, label: "Share of the reserves saving lost in bank profits taxes", value: 0.25, unit: "×", kind: "assumption", note: "Corporation tax and the bank surcharge on the interest banks no longer earn.", step: 0.05, min: 0, max: 1 },
  { id: "tier_pass", group: BG, label: "Share of unpaid reserves interest banks pass to borrowers", value: 0.5, unit: "×", kind: "assumption", note: "Through wider lending margins.", step: 0.05, min: 0, max: 1 },
  { id: "loans_stock", group: BG, label: "Bank lending to households and firms", value: 2700, unit: "£bn", kind: "official", source: "Bank of England, Money and credit (2025, approximate)", url: "https://www.bankofengland.co.uk/statistics/money-and-credit", step: 50 },
  { id: "mand_prem3", group: BG, label: "Gilt inflation risk premium with a 3% target", value: 0.3, unit: "pp", kind: "assumption", step: 0.05 },
  { id: "mand_prem4", group: BG, label: "Gilt inflation risk premium with a 4% target", value: 0.6, unit: "pp", kind: "assumption", step: 0.05 },
  { id: "dual_y", group: BG, label: "Bank Rate response to the output gap under a dual mandate", value: 1, unit: "×", kind: "research", source: "Taylor (1999), the 'balanced' rule with a coefficient of 1 on the output gap, close to the Federal Reserve's practice", url: "https://www.nber.org/books-and-chapters/monetary-policy-rules/historical-analysis-monetary-policy-rules", step: 0.1 },
  { id: "pl_coef", group: BG, label: "Bank Rate response to the price-level gap under a price-level target", value: 0.5, unit: "×", kind: "assumption", step: 0.1 },
  { id: "dir_infl", group: BG, label: "Extra inflation expected when the Treasury sets Bank Rate", value: 0.75, unit: "pp", kind: "research", source: "Studies of central bank independence find higher average inflation without it (for example Alesina and Summers, 1993); the 1997 grant of independence cut UK inflation expectations by about 0.5pp", url: "https://doi.org/10.2307/2077833", note: "Builds up over three years.", step: 0.05 },
  { id: "dir_adapt", group: BG, label: "Share of last year's excess inflation built into expectations when the Treasury sets Bank Rate", value: 0.5, unit: "×", kind: "assumption", note: "An accelerationist Phillips curve: holding rates below what the economy needs makes inflation rise year after year, as in the 1970s.", step: 0.05, min: 0, max: 1 },
  { id: "dir_prem", group: BG, label: "Gilt risk premium when the Treasury sets Bank Rate", value: 0.75, unit: "pp", kind: "assumption", note: "The September 2022 mini-budget added roughly 1pp to long gilt yields for a few weeks.", step: 0.05 },
  // Housing market
  { id: "hp_base", group: HG, label: "Average UK house price, 2026", value: 272, unit: "£k", kind: "official", ...ONS_HPI, step: 1 },
  { id: "hp_growth", group: HG, label: "Baseline house price growth a year", value: 2.5, unit: "%", kind: "assumption", note: "Close to the OBR's forecast.", url: "https://obr.uk/efo/economic-and-fiscal-outlook-november-2025/", step: 0.1 },
  { id: "rent_base", group: HG, label: "Average private rent (UK), 2026", value: 1370, unit: "£/month", kind: "official", ...ONS_HPI, step: 10 },
  { id: "rent_growth", group: HG, label: "Baseline rent growth a year", value: 3, unit: "%", kind: "assumption", step: 0.1 },
  { id: "pe_base", group: HG, label: "House price to earnings ratio (England)", value: 7.7, unit: "×", kind: "official", source: "ONS, Housing affordability in England and Wales: 2024", url: "https://www.ons.gov.uk/peoplepopulationandcommunity/housing/bulletins/housingaffordabilityinenglandandwales/2024", step: 0.1 },
  { id: "own_base", group: HG, label: "Households owning their home", value: 65, unit: "%", kind: "official", source: "MHCLG, English Housing Survey 2023-24", url: "https://www.gov.uk/government/collections/english-housing-survey", step: 0.5 },
  { id: "prs_base", group: HG, label: "Households renting privately", value: 19, unit: "%", kind: "official", source: "MHCLG, English Housing Survey 2023-24", url: "https://www.gov.uk/government/collections/english-housing-survey", step: 0.5 },
  { id: "tx_base", group: HG, label: "Home sales a year (UK)", value: 1100, unit: "k", kind: "official", source: "HMRC, UK monthly property transactions (2025)", url: "https://www.gov.uk/government/statistics/monthly-property-transactions-completed-in-the-uk-with-value-40000-or-above", step: 10 },
  { id: "mort_rate", group: HG, label: "Average new mortgage rate in the baseline", value: 4.5, unit: "%", kind: "official", source: "Bank of England, effective interest rates on new mortgages (2025, approximate)", url: "https://www.bankofengland.co.uk/statistics/effective-interest-rates", step: 0.1 },
  { id: "hp_rate", group: HG, label: "Fall in house prices per 1pp higher mortgage rates", value: 6, unit: "%", kind: "research", source: "Bank of England staff estimates and the 2022-23 experience: roughly 5% to 10% per point, over about two years", url: "https://www.bankofengland.co.uk/working-paper/2023/house-prices-and-interest-rates", step: 0.5 },
  { id: "hp_income", group: HG, label: "Rise in house prices per 1% higher real incomes", value: 1.5, unit: "%", kind: "research", source: "Meen and others, the affordability model used by MHCLG: income elasticity of about 1.5 to 2", url: "https://www.gov.uk/government/publications/affordability-targets-implications-for-housing-supply", step: 0.1 },
  { id: "rent_elast", group: HG, label: "Fall in rents per 1% more homes", value: 1, unit: "%", kind: "assumption", note: "Rents respond less than prices: they are a flow, not a capitalised value.", step: 0.1 },
  { id: "rent_income", group: HG, label: "Rise in rents per 1% higher real incomes", value: 0.8, unit: "%", kind: "assumption", step: 0.1 },
  { id: "rent_rate", group: HG, label: "Rise in rents per 1pp higher mortgage rates", value: 1, unit: "%", kind: "assumption", note: "Landlords with mortgages pass on part of their costs, or sell.", step: 0.25 },
  { id: "hh_size", group: HG, label: "People per household", value: 2.35, unit: "", kind: "official", source: "ONS, Families and households in the UK: 2024", url: "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/families/bulletins/familiesandhouseholds/2024", step: 0.05 },
  { id: "uk_dwellings", group: HG, label: "UK dwelling stock", value: 30400, unit: "k", kind: "official", source: "MHCLG, Dwelling stock estimates (UK)", url: "https://www.gov.uk/government/statistical-data-sets/live-tables-on-dwelling-stock-including-vacants", step: 50 },
  { id: "surch_rent", group: HG, label: "Rise in rents per 1pp on the second-homes surcharge", value: 0.3, unit: "%", kind: "assumption", step: 0.05 },
  { id: "surch_price", group: HG, label: "Fall in house prices per 1pp on the second-homes surcharge", value: 0.2, unit: "%", kind: "assumption", step: 0.05 },
  { id: "rc_exit", group: HG, label: "Private rented homes sold off each year under a CPI cap for sitting tenants", value: 0.4, unit: "%", kind: "research", source: "Kholodilin (2024), Rent control effects through the lens of empirical research: an almost complete review, Journal of Housing Economics; Diamond, McQuade and Qian (2019) found San Francisco's controls cut rental supply by 15%", url: "https://doi.org/10.1016/j.jhe.2024.101983", note: "Doubled for a freeze and multiplied by four for a cap on all rents.", step: 0.1 },
  { id: "rc_gap", group: HG, label: "How far a CPI cap holds sitting tenants' rents below market each year", value: 1, unit: "pp", kind: "assumption", note: "Market rents grow about 1pp faster than CPI. The gap resets when tenants move, on average every four years, unless new lets are capped too.", step: 0.25 },
  { id: "ftb_price", group: HG, label: "Rise in house prices per £1bn a year of first-time buyer loans", value: 0.4, unit: "%", kind: "research", source: "Carozzi, Hilber and Yu (2024), On the economic impacts of mortgage credit expansion policies: evidence from Help to Buy, Journal of Urban Economics", url: "https://doi.org/10.1016/j.jue.2023.103611", step: 0.05 },
  { id: "ftb_loss", group: HG, label: "Share of equity loans expected to be lost", value: 0.1, unit: "×", kind: "official", source: "NAO, Help to Buy: Equity Loan scheme – progress review (2019)", url: "https://www.nao.org.uk/reports/help-to-buy-equity-loan-scheme-progress-review/", step: 0.05, min: 0, max: 1 },
  { id: "euv_cost", group: HG, label: "Land and infrastructure cost per home on land bought at existing-use value", value: 60, unit: "£k", kind: "assumption", note: "Farmland is about £25,000 an acre against several hundred thousand with permission; roads, schools and utilities make up most of the cost.", step: 5 },
  { id: "euv_recover", group: HG, label: "Plot sale proceeds per home, three years later", value: 75, unit: "£k", kind: "assumption", step: 5 },
  { id: "euv_add", group: HG, label: "Share of those homes that would not otherwise be built", value: 0.7, unit: "×", kind: "assumption", step: 0.05, min: 0, max: 1 },
  { id: "hb_prs", group: HG, label: "Housing support for private renters (housing benefit and UC housing element)", value: 13, unit: "£bn", kind: "official", source: "DWP, Benefit expenditure and caseload tables 2025 (private rented sector share, approximate)", url: "https://www.gov.uk/government/publications/benefit-expenditure-and-caseload-tables-2025", step: 0.5 },
  { id: "hb_pass", group: HG, label: "Share of a rent change that housing support follows", value: 0.5, unit: "×", kind: "assumption", note: "Local Housing Allowance is reset only from time to time.", step: 0.05, min: 0, max: 1 },
  { id: "prs_rents", group: HG, label: "Rent paid by private tenants a year", value: 85, unit: "£bn", kind: "assumption", note: "About 5.2m households at £1,370 a month.", step: 1 },
];

// ---------- helpers ----------
type Ch = Channel;
const ramp = (since: number, years: number) => (since < 0 ? 0 : Math.min(1, (since + 1) / years));
const zeros = (n: number) => Array(n).fill(0);
/** Piecewise-linear interpolation through points, extended beyond the last one with the last slope. */
const pw = (pts: [number, number][], x: number) => {
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0] || i === pts.length - 1) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
  return 0;
};
/** Duty yield change for a proportional rate change p, with duty a share d of the price and price elasticity e. */
const duty = (base: number, p: number, d: number, e: number) => base * ((1 + p) * Math.pow(Math.max(0.01, 1 + d * p), -e) - 1);

export type FinCtx = {
  L: FinLevers & { start: number }; P: ParamValues; n: number; on: (t: number) => number; since: (t: number) => number;
  priceIdx: (t: number) => number; trr: (k: string, t: number) => number; gdp: number[]; tax: Record<string, number[]>;
};
/** Ids of this module's spending lines the engine must not treat as departmental spending in the demand multiplier. */
export const FIN_NO_IMPULSE = new Set<string>(["fin:ftbLoss", "fin:euv", "fin:lha", "fin:health"]);
export const FIN_CAPITAL = ["fin:euv"];

export type FinPre = {
  receipts: Ch[]; spend: Ch[]; demand: number[]; supply: Ch[]; priceLevel: number[]; psndFlow: number[]; labourK: number[]; homesK: number[];
  // carried to finPost
  sdltP: number[]; sdltCapPct: number[]; sdltTxPct: number[]; lvtCapPct: number[]; ctCapPct: number[]; lvtLandPct: number[];
};

/** Taxes, extra homes, jobs, demand, supply and prices. Mutates S (scenario paths) to add homes and labour. */
export function finPre(c: FinCtx, S: any, SB: any): FinPre {
  const { L, P, n, on, since, priceIdx, trr, gdp } = c;
  const idx = [...Array(n).keys()];
  const tax = (k: string, t: number) => c.tax[k]?.[t] ?? FALLBACK[k] * (gdp[t] / gdp[0]);
  const g = (t: number) => gdp[t] / gdp[0]; // nominal growth since 2026-27
  const R = (id: string, label: string, f: (t: number) => number): Ch => ({ id, label, v: idx.map((t) => (on(t) ? f(t) : 0)) });
  const opt = (v: number, t: number) => (on(t) ? Math.round(v) : 0);
  const lvtOn = L.lvtPct > 0, rep = lvtOn ? Math.round(L.lvtReplace) : 0;

  // Capital gains tax: HMRC's ready reckoner for rises (higher + lower rate together), a convex cost for cuts
  const cgt = (t: number) => {
    const x = L.cgtPp, base = tax("cgt", t);
    if (x >= 0) return Math.max(-base, pw([[0, 0], [1, trr("cgtH1", t) + trr("cgtL1", t)], [5, trr("cgtH5", t) + trr("cgtL5", t)], [10, trr("cgtH10", t) + trr("cgtL10", t)]], x));
    const s = Math.min(1, -x / P.cgt_avg_rate);
    return -base * s * (P.cgt_cut_w + (1 - P.cgt_cut_w) * s);
  };
  // Inheritance tax: rate in proportion (matches HMRC's line), nil-rate band decaying at HMRC's rate per £5,000
  const iht = (t: number) => {
    const base = tax("iht", t), x = L.ihtPp;
    const rateF = Math.max(0, 1 + (x / 40) * (x > 0 ? Math.max(0.2, 1 - x / P.iht_avoid) : 1));
    const k = base > 0 ? trr("ihtNrb", t) / base : 0;
    const nrbF = Math.min(3, Math.exp((-k * L.ihtNrbK) / 5));
    return base * (rateF * nrbF - 1);
  };
  // Thresholds: a % change from the policy start, plus a longer (or shorter) freeze after April 2031
  const FREEZE_END = 5; // first year thresholds rise with prices under current plans: 2031-32
  const thrPct = idx.map((t) => {
    if (!on(t)) return 0;
    let p = L.thresholdsPct; const f = Math.round(L.freezeYears);
    for (let u = Math.max(L.start, 0); u <= t; u++) {
      if (u >= FREEZE_END && u < FREEZE_END + f) p -= P.cpi_base;
      if (u >= FREEZE_END + f && u < FREEZE_END) p += P.cpi_base;
    }
    return p;
  });
  const thr = (t: number) => (thrPct[t] >= 0 ? (-thrPct[t] / 10) * trr("allowUp10", t) : (-thrPct[t] / 10) * trr("allowDown10", t));
  // Pension relief and NICs on employer contributions
  const PR = [0, P.pr_flat30, P.pr_flat25, P.pr_basic, P.pr_none];
  const pension = (t: number) => PR[opt(L.pensionRelief, t)] * (1 - P.pr_behav) * g(t) * ramp(since(t), 2);
  const pNics = (t: number) => opt(L.pensionNics, t) * P.pn_yield * g(t);
  // Stamp duty on homes: proportional rate change with a Laffer-shaped yield; abolished if the land tax replaces it
  const sdltP = idx.map((t) => (on(t) ? (rep === 3 ? -1 : Math.max(-1, L.sdltPct / 100)) : 0));
  const sdlt = (t: number) => { const b = tax("sdlt", t) * P.sdlt_res_share, p = sdltP[t]; return Math.max(-b, b * ((1 + p) * (1 - P.sdlt_e * p) - 1)); };
  const surch = (t: number) => (L.sdltSurchargePp >= 0 ? L.sdltSurchargePp * trr("surchUp", t) : L.sdltSurchargePp * trr("surchDown", t));
  // Business rates (replaced by the land tax if chosen)
  const brP = (t: number) => (on(t) ? (rep >= 1 ? -1 : Math.max(-1, L.bizRatesPct / 100)) : 0);
  const biz = (t: number) => { const p = brP(t); return P.biz_rates * g(t) * p * (p > 0 ? 1 - P.br_behav : 1); };
  // Land value tax: land values fall to yield/(yield + tax) of their old level the moment it is announced
  const r = P.land_yield / 100, tau = lvtOn ? L.lvtPct / 100 : 0, capF = r / (r + tau);
  const lvt = (t: number) => tau * P.land_value * g(t) * (1 - P.lvt_exempt) * capF * P.lvt_collect * (since(t) === 0 ? 0.5 : 1);
  const ctRep = (t: number) => (rep >= 2 ? -tax("ctax", t) : 0);
  // Wealth tax on a Pareto tail fitted to the Wealth Tax Commission's bases
  const thrM = THRESHOLDS_M[Math.round(L.wealthThreshold)] ?? 2;
  const wBase0 = P.wt_base * Math.pow(thrM / 0.5, -P.wt_alpha);
  const wShrink = (t: number) => Math.exp((-P.wt_elast / 100) * L.wealthPct * ramp(since(t), 5));
  const wealth = (t: number) => (L.wealthPct / 100) * wBase0 * g(t) * wShrink(t) * P.wt_collect * (since(t) === 0 ? 0.5 : 1);
  // Duties: yield, prices and consumption from the duty's share of the price and the price elasticity
  const aP = Math.max(-1, L.alcoholPct / 100), tP = Math.max(-1, L.tobaccoPct / 100);
  const alcohol = (t: number) => duty(tax("alcohol", t), aP, P.alc_delta, P.alc_eps);
  const tobacco = (t: number) => duty(tax("tobacco", t), tP, P.tob_delta, P.tob_eps);
  const alcCons = Math.pow(Math.max(0.01, 1 + P.alc_delta * aP), -P.alc_eps) - 1; // proportional change in drinking
  const tobPrice = P.tob_delta * tP * 100; // % change in the price of tobacco

  const receipts: Ch[] = [
    R("fin:cgt", "Capital gains tax", cgt),
    R("fin:iht", "Inheritance tax", iht),
    R("fin:thr", "Income tax thresholds and the freeze", thr),
    R("fin:pension", "Pension tax relief", pension),
    R("fin:pnics", "Employer NICs on pension contributions", pNics),
    R("fin:sdlt", "Stamp duty on homes", sdlt),
    R("fin:surch", "Stamp duty surcharge on second homes and buy-to-let", surch),
    R("fin:biz", rep >= 1 ? "Business rates (replaced by land value tax)" : "Business rates", biz),
    R("fin:lvt", "Land value tax", lvt),
    R("fin:ctrep", "Council tax (replaced by land value tax)", ctRep),
    R("fin:wealth", "Wealth tax", wealth),
    R("fin:alcohol", "Alcohol duties", alcohol),
    R("fin:tobacco", "Tobacco duties", tobacco),
  ].filter((ch) => ch.v.some((x) => Math.abs(x) > 1e-9));

  // Spending: health costs of drinking and smoking, equity loan losses, development corporations
  const smokeChg = idx.map((t) => on(t) * (-P.tob_part * tobPrice) / 100 * ramp(since(t), 3)); // proportional change in prevalence
  const ftb = (t: number) => L.ftbSubsidy * priceIdx(t);
  const euvHomes = (t: number) => (on(t) ? L.landEuvK : 0);
  const spend: Ch[] = [
    R("fin:health", "NHS and care costs of drinking and smoking", (t) => (P.alc_nhs * alcCons * ramp(since(t), 2) + P.tob_nhs * smokeChg[t]) * g(t)),
    R("fin:ftbLoss", "Equity loans for first-time buyers: expected losses", (t) => ftb(t) * P.ftb_loss),
    { id: "fin:euv", label: "Development corporations: land and infrastructure, less plot sales", v: idx.map((t) => (euvHomes(t) * P.euv_cost - (t >= 3 ? euvHomes(t - 3) * P.euv_recover : 0)) / 1000 * priceIdx(t)) },
  ].filter((ch) => ch.id === "fin:euv" || ch.v.some((x) => Math.abs(x) > 1e-9)); // the engine looks capital lines up by id
  const psndFlow = idx.map((t) => on(t) * ftb(t) * (1 - P.ftb_loss)); // loans add to debt but not to borrowing

  // Jobs and hours (thousands): business rates firms still bear, employer NICs on pensions, thresholds as a tax on earnings
  const firms = P.firms_on ?? 0;
  const labourK = idx.map((t) => {
    if (!on(t)) return 0;
    const bizFirms = (biz(t) / priceIdx(t)) * (1 - P.br_rent_pass * ramp(since(t), 3));
    const pn = pNics(t) / priceIdx(t);
    return -firms * (P.br_jobs * bizFirms * ramp(since(t), 2) + P.er_jobs_per_bn * pn * ramp(since(t), 2) + 0.6 * P.ls_per_bn * (thr(t) / priceIdx(t)) * ramp(since(t), 3));
  });
  // Extra homes (thousands a year): idle land under a land value tax, and land bought at existing-use value
  const homesK = idx.map((t) => on(t) * (P.lvt_homes * (lvtOn ? L.lvtPct : 0) * ramp(since(t), 3)) + (t >= 3 ? euvHomes(t - 3) * P.euv_add : 0));
  let cum = 0;
  for (const t of idx) {
    cum += homesK[t];
    S.labour[t] += labourK[t];
    S.homes[t] += homesK[t]; S.homesExtraCum[t] += cum; S.homesPrivateExtra[t] += homesK[t];
  }

  // Demand (% of GDP): taxes on wealth and land barely touch spending; duties act like VAT; payroll and earnings taxes like income tax
  const m = (v: number, t: number) => (v / gdp[t]) * 100;
  const demand = idx.map((t) => !on(t) ? 0 : -P.m_wealth * m(cgt(t) + iht(t) + lvt(t) + wealth(t) + ctRep(t) * 0 + surch(t), t)
    - P.m_income * m(thr(t) + pension(t) + pNics(t) + ctRep(t), t) - P.m_vat * m(alcohol(t) + tobacco(t), t) - P.m_corp * m(biz(t), t) - 0.2 * m(sdlt(t), t)
    + 0.3 * m(ftb(t) * 0.3, t)); // a little of the equity loan money is new housing demand
  const supply: Ch[] = [{ id: "fin:supply", label: "Land and wealth taxes (investment, land use and the wealthy leaving)", v: idx.map((t) => on(t) * (-P.wt_gdp * L.wealthPct * ramp(since(t), 5) + (rep >= 1 ? P.lvt_br_gdp * ramp(since(t), 5) : 0))) }];
  // Price level (pp): duties pass into shop prices
  const priceLevel = idx.map((t) => on(t) * (P.cpi_alc * P.alc_delta * aP + P.cpi_tob * tobPrice / 100) * 100);

  // Housing capitalisation from taxes, carried to the housing market
  const sdltCapPct = sdltP.map((p) => -P.sdlt_cap * p * P.sdlt_eff);
  const sdltTxPct = sdltP.map((p) => Math.max(-60, -P.sdlt_tx * p * P.sdlt_eff));
  const lvtLandPct = idx.map((t) => (on(t) && lvtOn ? -(1 - capF) * 100 : 0));
  const lvtCapPct = lvtLandPct.map((x) => x * P.land_share);
  const ctRate = tax("ctax", 0) / P.dwellings_value;
  const ctCapPct = idx.map((t) => (on(t) && rep >= 2 ? (ctRate / (r + ctRate)) * 100 : 0));

  // Health outcomes (levels)
  S.fin_smokers = idx.map((t) => P.smoke_base * (1 + smokeChg[t])); SB.fin_smokers = idx.map(() => P.smoke_base);
  S.fin_alcDeaths = idx.map((t) => P.alc_deaths * (1 + on(t) * alcCons * ramp(since(t), 3))); SB.fin_alcDeaths = idx.map(() => P.alc_deaths);
  S.fin_wealthGone = idx.map((t) => (on(t) ? wBase0 * g(t) * (1 - wShrink(t)) : 0)); SB.fin_wealthGone = zeros(n);
  return { receipts, spend, demand, supply, priceLevel, psndFlow, labourK, homesK, sdltP, sdltCapPct, sdltTxPct, lvtCapPct, ctCapPct, lvtLandPct };
}

// ---------- The Bank of England ----------
export type Monetary = { pi: number[]; y: number[]; look: number[]; level: number[]; trend: number[]; premium: number[]; direct: (number | null)[]; qeStock: number[]; qeGilt: number[]; qeDemand: number[] };
/** The Bank's reaction function and the effects of QE, year by year. pr = prices_on (0 switches the monetary block off). */
export function monetary(L: FinLevers, P: ParamValues, n: number, on: (t: number) => number, since: (t: number) => number, pr: number): Monetary {
  const idx = [...Array(n).keys()];
  const mand = (t: number) => (on(t) ? Math.round(L.bankMandate) : 0);
  const dir = (t: number) => on(t) && Math.round(L.bankRateDirect) === 1;
  const TREND = [0, 1, 2, 0.3, 0.2, 0], PREM = [0, P.mand_prem3, P.mand_prem4, 0.15, 0.2, 0];
  let stock = 0;
  const qeStock = idx.map((t) => (stock += on(t) * L.qeBn));
  return {
    pi: idx.map((t) => (mand(t) === 3 ? 1 : P.taylor_pi)),
    y: idx.map((t) => (mand(t) === 3 ? 1 : mand(t) === 4 ? P.dual_y : P.taylor_y)),
    look: idx.map((t) => (mand(t) === 3 ? 0.5 : P.look_through)), // a nominal GDP target looks through less of a price jump, since it counts real output too
    level: idx.map((t) => (mand(t) === 5 ? P.pl_coef : 0)),
    trend: idx.map((t) => pr * (TREND[mand(t)] * ramp(since(t), 2) + (dir(t) ? P.dir_infl * ramp(since(t), 3) : 0))),
    premium: idx.map((t) => pr * (PREM[mand(t)] * ramp(since(t), 2) + (dir(t) ? P.dir_prem : 0))),
    direct: idx.map((t) => (dir(t) ? L.bankRateSetPp : null)),
    qeStock,
    qeGilt: qeStock.map((s) => -P.qe_gilt * s / 100),
    qeDemand: qeStock.map((s) => P.qe_gdp * s / 100),
  };
}

// ---------- After Bank Rate: debt interest on reserves and QE; the housing market ----------
export type FinPostCtx = FinCtx & { F: FinPre; M: Monetary; bankRatePp: number[]; giltPp: number[]; cpiPp: number[]; priceLevelPct: number[]; gdpPct: number[] };
export type FinPost = { interest: number[]; receipts: Ch[]; spend: Ch[] };
export function finPost(c: FinPostCtx, S: any, SB: any): FinPost {
  const { L, P, n, on, since, priceIdx, gdp, F, M, bankRatePp, giltPp, cpiPp, priceLevelPct, gdpPct } = c;
  const idx = [...Array(n).keys()];
  const g = (t: number) => gdp[t] / gdp[0];
  const tax = (k: string, t: number) => c.tax[k]?.[t] ?? FALLBACK[k] * g(t);

  // Interest: reserves paid nothing, and the carry on extra QE (Bank Rate on reserves against the gilt yield)
  const brLevel = idx.map((t) => P.br_base + bankRatePp[t]);
  const apfBase = idx.map((t) => Math.max(0, P.apf_base - P.qt_plan * t));
  const resBase = idx.map((t) => Math.max(P.res_floor, P.res_base - P.qt_plan * t));
  const reserves = idx.map((t) => Math.max(0, resBase[t] + M.qeStock[t]));
  const unpaid = (t: number) => on(t) * (L.reservesUnpaidPct / 100) * reserves[t] * Math.max(0, brLevel[t]) / 100;
  const tierSave = idx.map((t) => unpaid(t) * (1 - P.tier_tax));
  const qeCarry = idx.map((t) => (M.qeStock[t] * (brLevel[t] - (P.gilt_base + giltPp[t]))) / 100);
  const interest = idx.map((t) => qeCarry[t] - tierSave[t]);
  // Banks pass part of the lost interest to borrowers as wider margins (pp on loan rates)
  const tierSpread = idx.map((t) => (unpaid(t) * P.tier_pass / P.loans_stock) * 100);

  // Mortgage rates follow Bank Rate and gilt (swap) yields
  const mr = idx.map((t) => 0.5 * bankRatePp[t] + 0.5 * giltPp[t] + tierSpread[t]);
  // House prices, real % vs baseline, by driver
  const ukStock = P.uk_dwellings;
  const hp = { supply: [] as number[], rates: [] as number[], income: [] as number[], pop: [] as number[], tax: [] as number[], qe: [] as number[], ftb: [] as number[], rent: [] as number[] };
  const rent = { pct: [] as number[], supply: [] as number[] };
  const rc = (t: number) => (on(t) ? Math.round(L.rentControl) : 0);
  let rates = 0, prsCum = 0, rcPaid = 0;
  const prs: number[] = [], txPct: number[] = [], own: number[] = [], hpTotal: number[] = [];
  for (const t of idx) {
    const homes = S.homesExtraCum[t] - SB.homesExtraCum[t];
    const people = (S.residents[t] - SB.residents[t]) / P.hh_size; // thousands of households
    hp.supply.push(-P.price_elast * (homes / P.dwelling_stock) * 100);
    rates += 0.5 * (-P.hp_rate * mr[t] - rates); // prices adjust to mortgage rates over about two years
    hp.rates.push(rates);
    hp.income.push(P.hp_income * gdpPct[t]);
    hp.pop.push(P.price_elast * (people / ukStock) * 100);
    hp.tax.push(F.sdltCapPct[t] + F.lvtCapPct[t] + F.ctCapPct[t] - on(t) * P.surch_price * L.sdltSurchargePp);
    hp.qe.push(P.qe_house * M.qeStock[t] / 100);
    hp.ftb.push(on(t) * P.ftb_price * L.ftbSubsidy);
    // Rent control: sitting tenants' rents fall behind the market; landlords sell up
    const o = rc(t), s = since(t);
    const exit = [0, 1, 2, 4][o] * P.rc_exit; // % of private rented homes sold a year
    prsCum += exit;
    if (o === 1) rcPaid = -Math.min(s + 1, 4) * P.rc_gap * 0.75;
    else if (o === 2) rcPaid = -(Math.min(s + 1, 2) * (P.rent_growth) + Math.max(0, Math.min(s - 1, 4)) * P.rc_gap) * 0.75;
    else if (o === 3) rcPaid = -(s + 1) * (P.rent_growth - P.cpi_base + P.rc_gap);
    else rcPaid = 0;
    hp.rent.push(-0.5 * Math.min(prsCum, 30) * 0.19); // buy-to-let values fall as landlords sell; small across all homes
    const total = hp.supply[t] + hp.rates[t] + hp.income[t] + hp.pop[t] + hp.tax[t] + hp.qe[t] + hp.ftb[t] + hp.rent[t];
    hpTotal.push(Math.max(-90, total));
    // Rents: supply and households, incomes, landlords' costs, the surcharge; controls
    const market = -P.rent_elast * (homes / P.dwelling_stock) * 100 + P.rent_elast * (people / ukStock) * 100 + P.rent_income * gdpPct[t]
      + P.rent_rate * mr[t] + on(t) * P.surch_rent * L.sdltSurchargePp + 0.5 * prsCum; // fewer homes to let: new lets cost more
    rent.supply.push(market);
    rent.pct.push(Math.max(-90, market + rcPaid));
    prs.push(P.prs_base * (1 - prsCum / 100) - on(t) * 0.05 * L.sdltSurchargePp);
    // Sales: stamp duty, mortgage rates, and landlords selling up
    txPct.push(Math.max(-80, F.sdltTxPct[t] - 5 * mr[t] + 0.5 * exit));
    // Home ownership: cheaper homes and landlords selling to owner-occupiers; equity loans add a few buyers
    own.push(P.own_base + (P.prs_base - prs[t]) * 0.7 - 0.05 * Math.min(0, hpTotal[t]) * 0 - 0.05 * hpTotal[t] * ramp(since(t), 5) + on(t) * 0.02 * L.ftbSubsidy * Math.max(0, since(t) + 1));
  }
  const nominal = (t: number) => 1 + priceLevelPct[t] / 100;
  const hpGrow = (t: number) => Math.pow(1 + P.hp_growth / 100, t), rentGrow = (t: number) => Math.pow(1 + P.rent_growth / 100, t);
  const annuity = (price: number, rate: number) => { const i = Math.max(0.0001, rate / 100 / 12), N = 300; return (price * 0.75 * i) / (1 - Math.pow(1 + i, -N)); };
  // Levels: scenario in S, baseline in SB
  S.fin_hpPct = hpTotal; SB.fin_hpPct = zeros(n);
  for (const [k, v] of Object.entries(hp)) { S[`fin_hp_${k}`] = v; SB[`fin_hp_${k}`] = zeros(n); }
  S.fin_rentPct = rent.pct; SB.fin_rentPct = zeros(n);
  S.fin_house = idx.map((t) => P.hp_base * hpGrow(t) * (1 + hpTotal[t] / 100) * nominal(t)); SB.fin_house = idx.map((t) => P.hp_base * hpGrow(t));
  S.fin_rent = idx.map((t) => P.rent_base * rentGrow(t) * (1 + rent.pct[t] / 100) * nominal(t)); SB.fin_rent = idx.map((t) => P.rent_base * rentGrow(t));
  S.fin_pe = idx.map((t) => P.pe_base * (1 + hpTotal[t] / 100) / (1 + gdpPct[t] / 100)); SB.fin_pe = idx.map(() => P.pe_base);
  S.fin_own = own; SB.fin_own = idx.map(() => P.own_base);
  S.fin_prs = prs; SB.fin_prs = idx.map(() => P.prs_base);
  S.fin_tx = txPct.map((x) => P.tx_base * (1 + x / 100)); SB.fin_tx = idx.map(() => P.tx_base);
  S.fin_mortgage = idx.map((t) => annuity(S.fin_house[t] * 1000, P.mort_rate + mr[t])); SB.fin_mortgage = idx.map((t) => annuity(SB.fin_house[t] * 1000, P.mort_rate));
  const landPct = idx.map((t) => (hpTotal[t] - F.lvtCapPct[t] - F.ctCapPct[t]) / P.land_share + F.lvtLandPct[t]);
  S.fin_land = idx.map((t) => P.land_value * g(t) * Math.max(0.05, 1 + landPct[t] / 100) * nominal(t)); SB.fin_land = idx.map((t) => P.land_value * g(t));
  S.fin_br = brLevel; SB.fin_br = idx.map(() => P.br_base);
  S.fin_cpi = idx.map((t) => P.cpi_base + cpiPp[t]); SB.fin_cpi = idx.map(() => P.cpi_base);
  S.fin_gilt = idx.map((t) => P.gilt_base + giltPp[t]); SB.fin_gilt = idx.map(() => P.gilt_base);
  S.fin_apf = idx.map((t) => Math.max(0, apfBase[t] + M.qeStock[t])); SB.fin_apf = apfBase;
  S.fin_reserves = reserves; SB.fin_reserves = resBase;
  S.fin_tierSave = tierSave; SB.fin_tierSave = zeros(n);
  S.fin_qeCarry = qeCarry; SB.fin_qeCarry = zeros(n);
  S.fin_mr = mr; SB.fin_mr = zeros(n);
  let tl = 0; S.fin_trendLevel = M.trend.map((x) => (tl += x)); SB.fin_trendLevel = zeros(n); // price level from a higher target, matched by wages
  S.fin_rentBn = idx.map((t) => P.prs_rents * g(t) * rent.pct[t] / 100); SB.fin_rentBn = zeros(n);
  S.housePricePct = hpTotal; // the whole market, not just new supply, for the scorecard and the system map

  // Fiscal knock-ons of the housing market
  const nonSdltHp = (t: number) => hpTotal[t] - F.sdltCapPct[t];
  const receipts: Ch[] = [
    { id: "fin:sdltMarket", label: "Stamp duty from house prices and sales", v: idx.map((t) => tax("sdlt", t) * (1 + F.sdltP[t]) * (nonSdltHp(t) + (txPct[t] - F.sdltTxPct[t])) / 100) },
    { id: "fin:ihtHomes", label: "Inheritance tax from house prices", v: idx.map((t) => tax("iht", t) * 0.35 * hpTotal[t] / 100) },
  ].filter((ch) => ch.v.some((x) => Math.abs(x) > 1e-9));
  const spend: Ch[] = [
    { id: "fin:lha", label: "Housing support for private renters (rents)", v: idx.map((t) => P.hb_prs * g(t) * P.hb_pass * rent.pct[t] / 100) },
  ].filter((ch) => ch.v.some((x) => Math.abs(x) > 1e-9));
  void priceIdx; void cpiPp;
  return { interest, receipts, spend };
}

// ---------- Scorecard and events ----------
export function finScores(S: any, SB: any, T: number): Score[] {
  const row = (area: string, label: string, unit: string, k: string, hib: boolean | null, f = 1): Score => ({ area, label, unit, base: (SB[k]?.[T] ?? 0) * f, scen: (S[k]?.[T] ?? 0) * f, higherIsBetter: hib });
  if (!S.fin_house) return [];
  return [
    row("Housing market", "Average house price", "£k", "fin_house", null),
    row("Housing market", "Average private rent", "£/month", "fin_rent", false),
    row("Housing market", "House price to earnings ratio", "×", "fin_pe", false),
    row("Housing market", "Households owning their home", "%", "fin_own", true),
    row("Housing market", "Households renting privately", "%", "fin_prs", null),
    row("Housing market", "Home sales a year", "k", "fin_tx", true),
    row("Housing market", "Monthly mortgage on an average home", "£", "fin_mortgage", false),
    row("Housing market", "Value of UK land", "£bn", "fin_land", null),
    row("Bank of England", "Bank Rate", "%", "fin_br", null),
    row("Bank of England", "CPI inflation", "%", "fin_cpi", null),
    row("Bank of England", "10-year gilt yield", "%", "fin_gilt", false),
    row("Bank of England", "Gilts held by the Bank (QE)", "£bn", "fin_apf", null),
    row("Health", "Adults who smoke", "%", "fin_smokers", false),
    row("Health", "Alcohol-specific deaths a year", "", "fin_alcDeaths", false),
    row("Tax", "Taxable wealth moved abroad or out of reach", "£bn", "fin_wealthGone", false),
  ];
}

export function finEvents(S: any, SB: any, years: string[]): Event[] {
  const ev: Event[] = [];
  if (!S.fin_hpPct) return ev;
  const n = years.length, d = (k: string, t: number) => (S[k]?.[t] ?? 0) - (SB[k]?.[t] ?? 0);
  const first = (f: (t: number) => boolean) => [...Array(n).keys()].find(f);
  const tCrash = first((t) => d("fin_hpPct", t) <= -15);
  if (tCrash != null) ev.push({ t: tCrash, tone: "bad", area: "Housing", text: `House prices are ${Math.abs(d("fin_hpPct", tCrash)).toFixed(0)}% below the baseline in ${years[tCrash]}. Recent buyers with small deposits fall into negative equity and cannot move or remortgage; first-time buyers gain.` });
  const tBoom = first((t) => d("fin_hpPct", t) >= 15);
  if (tBoom != null) ev.push({ t: tBoom, tone: "bad", area: "Housing", text: `House prices are ${d("fin_hpPct", tBoom).toFixed(0)}% above the baseline in ${years[tBoom]}: homeowners gain on paper, and buying gets further out of reach for renters.` });
  const tLand = first((t) => d("fin_land", t) / Math.max(1, SB.fin_land[t]) <= -0.1);
  if (tLand != null) ev.push({ t: tLand, tone: "info", area: "Housing", text: `Land values fall ${Math.abs((d("fin_land", tLand) / SB.fin_land[tLand]) * 100).toFixed(0)}% as the land value tax is capitalised: landowners on the day of the announcement bear it, and later buyers pay less for land and more in tax.` });
  const tRent = first((t) => d("fin_prs", t) <= -1);
  if (tRent != null) ev.push({ t: tRent, tone: "bad", area: "Housing", text: `Landlords sell up: the share of households renting privately falls ${Math.abs(d("fin_prs", tRent)).toFixed(1)} points by ${years[tRent]}. Tenants who stay pay less; people looking for a new let find fewer homes and higher asking rents.` });
  const tInfl = first((t) => d("fin_cpi", t) >= 1);
  if (tInfl != null) ev.push({ t: tInfl, tone: "info", area: "Economy", text: `Inflation runs ${d("fin_cpi", tInfl).toFixed(1)} points above the baseline in ${years[tInfl]}. The real value of the debt falls faster, but benefits, pensions and public sector pay must keep up, and savers lose.` });
  const tGilt = first((t) => d("fin_gilt", t) >= 0.5);
  if (tGilt != null) ev.push({ t: tGilt, tone: "bad", area: "Public finances", text: `Gilt yields rise ${d("fin_gilt", tGilt).toFixed(2)} points above the baseline in ${years[tGilt]}, raising the cost of new borrowing and of debt as it is refinanced.` });
  const tWealth = first((t) => d("fin_wealthGone", t) >= 100);
  if (tWealth != null) ev.push({ t: tWealth, tone: "bad", area: "Tax", text: `About £${d("fin_wealthGone", tWealth).toFixed(0)}bn of taxable wealth has moved abroad, into exempt assets or out of view by ${years[tWealth]}. Norway, Switzerland and Spain keep wealth taxes; most OECD countries that had one have abolished it.` });
  const tSmoke = first((t) => d("fin_smokers", t) <= -1);
  if (tSmoke != null) ev.push({ t: tSmoke, tone: "good", area: "Health", text: `Smoking falls by ${Math.abs(d("fin_smokers", tSmoke)).toFixed(1)} points by ${years[tSmoke]}, though more tobacco is smuggled. Lives saved come mostly after the ten years modelled here.` });
  return ev;
}

export const FIN_PRESETS: { name: string; note: string; levers: Partial<FinLevers> }[] = [
  { name: "Land value tax instead of council tax and business rates", note: "A 3.5% annual land value tax replacing council tax and business rates, which roughly pays for both. Land values fall by about half at once, which landowners bear; homes fall less in price because council tax goes too.", levers: { lvtPct: 3.5, lvtReplace: 2 } },
  { name: "Wealth tax: 1% a year above £2m", note: "An annual 1% tax on each person's wealth above £2m, with the taxable base shrinking as some of it leaves.", levers: { wealthPct: 1, wealthThreshold: 0 } },
  { name: "Tax gains like income", note: "Capital gains tax rates up about 16 points, close to income tax rates. HMRC's ready reckoner says it loses money.", levers: { cgtPp: 16 } },
  { name: "Abolish stamp duty on homes", note: "No stamp duty on residential purchases. More sales, more moving, and somewhat higher prices.", levers: { sdltPct: -100 } },
  { name: "Abolish inheritance tax", note: "Inheritance tax rate cut to zero.", levers: { ihtPp: -40 } },
  { name: "Stop paying interest on most reserves", note: "No interest on 80% of the reserves banks hold at the Bank of England, as some economists and Reform UK have proposed.", levers: { reservesUnpaidPct: 80 } },
  { name: "Raise the inflation target to 3%", note: "The Chancellor's remit moves the target to 3%. Higher inflation and rates, faster erosion of the debt, and a risk premium on gilts.", levers: { bankMandate: 1 } },
  { name: "Treasury cuts Bank Rate by 2 points", note: "The Treasury takes over Bank Rate and sets it 2 points below the baseline.", levers: { bankRateDirect: 1, bankRateSetPp: -2 } },
  { name: "Rent freeze then a cap", note: "Two years of frozen rents for sitting tenants, then rises capped at CPI.", levers: { rentControl: 2 } },
  { name: "New towns on cheap land", note: "50,000 homes a year on land bought at existing-use value by development corporations.", levers: { landEuvK: 50 } },
  { name: "Extend the threshold freeze to 2034", note: "Income tax thresholds stay frozen three more years.", levers: { freezeYears: 3 } },
  { name: "Pension relief at a flat 25%", note: "Everyone gets 25% relief on pension contributions instead of their marginal rate.", levers: { pensionRelief: 2 } },
];
