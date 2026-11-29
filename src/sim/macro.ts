// Responses the core model used to leave out: how firms and workers react to particular taxes, inflation and
// Bank Rate, who gains and loses by household income, how departments actually spend (or fail to spend) money,
// and what the devolved governments do with Barnett consequentials.
//
// Parameters live here and are added to PARAMS. Pure functions, no runtime import from the engine, so the engine
// can call into this file.
import type { Param } from "./params";
import type { Channel, Result } from "./engine";

const OBR24 = { source: "OBR, Economic and fiscal outlook October 2024, box on the economic effect of policy measures: the employer NICs rise (about £25bn a year, just under 2% of payroll) cuts labour supply by about 50,000 average-hours equivalents and adds 0.2% to the CPI level", url: "https://obr.uk/box/the-economic-effect-of-policy-measures-2/" };
const OBR_NIC = { source: "OBR, The impact of the Autumn Statement 2023 NICs cut on labour supply (February 2024): a 2p cut (about £9bn) raises hours by 0.3%, or 94,000 full-time equivalents, by 2028-29", url: "https://obr.uk/docs/dlm_uploads/NICS-Cut-Impact-on-Labour-Supply-Note.pdf" };
const HMRC_CT = { source: "HMRC, Analysis of the dynamic effects of Corporation Tax reductions (2013): cutting the rate from 28% to 20% raises investment by 2.5% to 4.5% and GDP by 0.6% to 0.8% in the long run, recovering 45% to 60% of the static cost", url: "https://www.gov.uk/government/publications/analysis-of-the-dynamic-effects-of-corporation-tax-reductions" };

export const MACRO_PARAMS: Param[] = [
  // Firms and workers
  { id: "firms_on", group: "Firms and workers", label: "Model firms' and workers' responses to particular taxes (1 = yes)", value: 1, unit: "", kind: "assumption", min: 0, max: 1, step: 1 },
  { id: "er_jobs_per_bn", group: "Firms and workers", label: "Full-time-equivalent jobs lost per £1bn raised from employer NICs", value: 2, unit: "k", kind: "official", ...OBR24, note: "50,000 for about £25bn. Applied symmetrically: a cut creates jobs.", step: 0.1 },
  { id: "er_sme_share", group: "Firms and workers", label: "Share of an employer NICs change paid by small firms (under 50 staff)", value: 0.3, unit: "×", kind: "assumption", note: "Small firms employ about half of private-sector workers (DBT business population estimates), but the Employment Allowance (£10,500 from 2025) takes many of the smallest out of employer NICs.", url: "https://www.gov.uk/government/statistics/business-population-estimates-2024", step: 0.05, min: 0, max: 1 },
  { id: "er_sme_sens", group: "Firms and workers", label: "How much more small firms cut jobs per £ of cost than large firms", value: 1.5, unit: "×", kind: "assumption", note: "Small firms have thinner margins and less room to pass costs into prices; large firms adjust more through wages. The total still matches the OBR figure.", step: 0.1 },
  { id: "er_wage_pass", group: "Firms and workers", label: "Share of an employer NICs rise passed to workers in lower wages", value: 0.76, unit: "×", kind: "assumption", note: "The OBR's October 2024 forecast was widely reported as assuming about three-quarters reaches wages by the end of the forecast; most studies find most of a payroll tax falls on workers in the long run. The rest falls on profits and prices.", step: 0.05, min: 0, max: 1 },
  { id: "ls_per_bn", group: "Firms and workers", label: "Full-time-equivalent labour supply per £1bn of tax on earnings", value: 10, unit: "k", kind: "official", ...OBR_NIC, note: "94,000 for about £9bn. Applied to employee NICs and the personal allowance in full, the basic rate at 0.7 (pensioners pay it too), the higher rate at 0.5 and the additional rate at 0.3 (the ready reckoner already counts top earners' taxable income response).", step: 0.5 },
  { id: "ct_gdp", group: "Firms and workers", label: "Long-run fall in GDP per 1pp on corporation tax", value: 0.08, unit: "%", kind: "official", ...HMRC_CT, note: "0.64% for 8pp in HMRC's model without the FDI adjustment.", step: 0.01 },
  { id: "ct_inv", group: "Firms and workers", label: "Long-run fall in business investment per 1pp on corporation tax", value: 0.31, unit: "%", kind: "official", ...HMRC_CT, note: "2.5% for 8pp.", step: 0.01 },
  { id: "fdi_on", group: "Firms and workers", label: "Include foreign direct investment moving in or out with the tax rate (1 = yes)", value: 1, unit: "", kind: "official", ...HMRC_CT, note: "HMRC's FDI adjustment adds 2pp to investment and 0.17% to GDP for an 8pp cut. Cross-country studies (de Mooij and Ederveen, 2003) find FDI falls about 3% per point of tax.", min: 0, max: 1, step: 1 },
  { id: "ct_years", group: "Firms and workers", label: "Years for investment to adjust to a corporation tax change (time constant)", value: 6, unit: "years", kind: "assumption", note: "HMRC reports a 20-year steady state; most of the capital stock adjustment comes in the first decade. Two-thirds of the effect arrives after this many years.", step: 1, min: 1 },
  { id: "biz_inv", group: "Firms and workers", label: "Business investment", value: 9.5, unit: "% of GDP", kind: "official", source: "ONS, Business investment, 2025 (approximate)", url: "https://www.ons.gov.uk/economy/grossdomesticproductgdp/bulletins/businessinvestment/latest", step: 0.1 },
  // Prices and interest rates
  { id: "prices_on", group: "Prices and interest rates", label: "Model inflation and Bank Rate responding to policy (1 = yes)", value: 1, unit: "", kind: "assumption", min: 0, max: 1, step: 1 },
  { id: "cpi_vat", group: "Prices and interest rates", label: "Rise in the price level per 1pp on VAT", value: 0.35, unit: "pp", kind: "assumption", note: "About half of household spending is standard-rated, and pass-through is incomplete. The January 2011 rise from 17.5% to 20% was judged to have added roughly 0.75 to 1 point to CPI inflation.", step: 0.05 },
  { id: "cpi_fuel", group: "Prices and interest rates", label: "Rise in the price level per 1% on fuel duty", value: 0.015, unit: "pp", kind: "assumption", note: "Road fuel is about 3% of the CPI basket and duty about half the pump price.", step: 0.005 },
  { id: "cpi_er", group: "Prices and interest rates", label: "Rise in the price level per £1bn of employer NICs", value: 0.008, unit: "pp", kind: "official", ...OBR24, note: "0.2% for about £25bn.", step: 0.001 },
  { id: "pc_slope", group: "Prices and interest rates", label: "Extra inflation per 1% of GDP of excess demand", value: 0.25, unit: "pp", kind: "assumption", note: "The slope of the Phillips curve. Bank of England and academic estimates for the UK are small, roughly 0.1 to 0.4.", step: 0.05 },
  { id: "taylor_pi", group: "Prices and interest rates", label: "Bank Rate response to inflation", value: 1.5, unit: "×", kind: "research", source: "Taylor (1993), Discretion versus policy rules in practice: 1.5 on inflation and 0.5 on the output gap", url: "https://doi.org/10.1016/0167-2231(93)90009-L", step: 0.1 },
  { id: "taylor_y", group: "Prices and interest rates", label: "Bank Rate response to the output gap", value: 0.5, unit: "×", kind: "research", source: "Taylor (1993), Discretion versus policy rules in practice", url: "https://doi.org/10.1016/0167-2231(93)90009-L", step: 0.1 },
  { id: "look_through", group: "Prices and interest rates", label: "Share of a one-off tax-driven price rise the MPC looks through", value: 0.75, unit: "×", kind: "assumption", note: "The MPC usually sets policy against second-round effects, not the first-round jump in prices from a tax change.", step: 0.05, min: 0, max: 1 },
  { id: "mp_gdp", group: "Prices and interest rates", label: "Fall in demand the next year per 1pp on Bank Rate", value: 0.6, unit: "% of GDP", kind: "assumption", note: "Bank of England estimates of monetary transmission put the peak effect of a sustained 1pp rise at roughly 0.5% to 1% of GDP after one to two years.", url: "https://www.bankofengland.co.uk/monetary-policy/how-monetary-policy-works", step: 0.05 },
  { id: "br_liab", group: "Prices and interest rates", label: "Share of public debt paying Bank Rate straight away", value: 0.18, unit: "×", kind: "assumption", note: "Reserves created by quantitative easing (shrinking with quantitative tightening) and Treasury bills, against net debt of about £2.9tn.", url: "https://obr.uk/box/the-sensitivity-and-volatility-of-debt-interest-spending/", step: 0.01 },
  { id: "gilt_pass", group: "Prices and interest rates", label: "Rise in gilt yields per 1pp on Bank Rate", value: 0.5, unit: "pp", kind: "assumption", note: "A persistent change in Bank Rate moves the yield curve, less at long maturities. Applied to debt as it reprices.", step: 0.05 },
  { id: "il_share", group: "Prices and interest rates", label: "Share of public debt that is index-linked", value: 0.2, unit: "×", kind: "assumption", note: "Index-linked gilts are about a quarter of the gilt stock (UK Debt Management Office), and gilts most of net debt. Each 1pp of inflation adds that share of debt times 1% to interest.", url: "https://www.dmo.gov.uk/data/gilt-market/", step: 0.01 },
  { id: "rec_price", group: "Prices and interest rates", label: "Rise in receipts per 1% rise in prices from demand", value: 1, unit: "×", kind: "assumption", note: "Tax bases rise with nominal spending and incomes. Applied only to demand-driven inflation, since a tax-driven price rise does not raise the pre-tax base.", step: 0.1 },
  { id: "mort_debt", group: "Prices and interest rates", label: "Outstanding mortgage debt", value: 1650, unit: "£bn", kind: "official", source: "Bank of England, Mortgage lending statistics, 2025 (approximate)", url: "https://www.bankofengland.co.uk/statistics/mortgage-lending-statistics", step: 10 },
  { id: "deposits", group: "Prices and interest rates", label: "Household deposits", value: 1900, unit: "£bn", kind: "official", source: "Bank of England, Money and credit, 2025 (approximate)", url: "https://www.bankofengland.co.uk/statistics/money-and-credit", step: 10 },
  // Departments
  { id: "delivery_on", group: "How departments spend", label: "Model underspends and cuts that don't stick (1 = yes)", value: 1, unit: "", kind: "assumption", min: 0, max: 1, step: 1 },
  { id: "under_y1", group: "How departments spend", label: "Share of extra day-to-day money not spent in its first year", value: 0.08, unit: "×", kind: "assumption", note: "Departments underspend their final budgets by 1% to 2% on average (HM Treasury, Public Expenditure Statistical Analyses), more where money arrives mid-year and must be recruited for.", url: "https://www.gov.uk/government/collections/public-expenditure-statistical-analyses-pesa", step: 0.01, min: 0, max: 1 },
  { id: "under_later", group: "How departments spend", label: "Share not spent in later years", value: 0.02, unit: "×", kind: "assumption", step: 0.01, min: 0, max: 1 },
  { id: "cap_under_y1", group: "How departments spend", label: "Share of extra capital money not spent in its first year", value: 0.2, unit: "×", kind: "assumption", note: "Capital budgets underspend more: projects need planning, procurement and contractors. Underspends of 5% to 10% of capital DEL are common in PESA outturn, higher for new programmes.", step: 0.01, min: 0, max: 1 },
  { id: "cap_under_later", group: "How departments spend", label: "Share of extra capital money not spent in later years", value: 0.07, unit: "×", kind: "assumption", step: 0.01, min: 0, max: 1 },
  { id: "cut_stick", group: "How departments spend", label: "Share of a planned cut that sticks", value: 0.8, unit: "×", kind: "assumption", note: "Cash limits are usually met, but unrealistic cuts come back as mid-period top-ups (Institute for Government, Performance Tracker). Services see only the cut that sticks.", url: "https://www.instituteforgovernment.org.uk/publication/performance-tracker-2025", step: 0.05, min: 0, max: 1 },
  // Devolved governments
  { id: "dev_now", group: "Devolved governments", label: "Share of Barnett money spent in the year it arrives", value: 0.9, unit: "×", kind: "assumption", note: "The rest is carried into the next year through budget exchange and the Scotland Reserve, which have limits.", step: 0.05, min: 0, max: 1 },
  { id: "dev_health", group: "Devolved governments", label: "Share of devolved spending choices going to health", value: 0.45, unit: "×", kind: "assumption", note: "Health is roughly 40% to 50% of the Scottish, Welsh and Northern Ireland day-to-day budgets. Barnett money is unhypothecated: the devolved governments decide.", step: 0.05, min: 0, max: 1 },
  { id: "dev_follow", group: "Devolved governments", label: "Share spent on the same thing England spent it on", value: 0.6, unit: "×", kind: "assumption", note: "Devolved governments often match English health and schools money, but not always.", step: 0.05, min: 0, max: 1 },
];

// ---------- Who pays and who gains: households by income decile and by type ----------
// Shares of each tax or spending line falling on each decile of households ranked by equivalised disposable income.
// Rounded from ONS, Effects of taxes and benefits on UK household income (financial year ending 2023) and IFS
// distributional analysis. They describe the first-round (cash) incidence only.
export const DIST_SOURCE = { name: "ONS, Effects of taxes and benefits on UK household income, FYE 2023 (shares rounded and approximate)", url: "https://www.ons.gov.uk/peoplepopulationandcommunity/personalandhouseholdfinances/incomeandwealth/bulletins/theeffectsoftaxesandbenefitsonhouseholdincome/latest" };
export const HOUSEHOLDS_M = 28.6; // ONS, Families and households 2024
export const DECILE_INCOME = [13, 20.5, 25.5, 30, 35, 40.5, 47, 54.5, 66, 111]; // £k mean disposable income per household (approximate)
export const TYPES = ["Pensioners", "Working age with children", "Working age without children"];
export const TYPE_HH = [0.28, 0.28, 0.44];
type Vec = { dec: number[]; type: number[] };
const V: Record<string, Vec> = {
  basic: { dec: [0.5, 1.5, 3, 5, 7, 9, 11, 14, 18, 31], type: [20, 35, 45] },
  higher: { dec: [0, 0, 0, 0.5, 1, 2, 4, 9, 20, 63.5], type: [15, 40, 45] },
  add: { dec: [0, 0, 0, 0, 0, 0, 0, 0, 2, 98], type: [15, 40, 45] },
  pa: { dec: [2, 4, 7, 9, 10, 11, 12, 13, 14, 18], type: [25, 32, 43] },
  wages: { dec: [0.5, 1.5, 3, 5, 7.5, 9.5, 12, 14.5, 18, 28.5], type: [2, 43, 55] },
  spend: { dec: [5, 6, 7, 8, 9, 10, 11, 12, 14, 18], type: [22, 33, 45] }, // VAT and other consumption taxes
  capital: { dec: [1, 1.5, 2, 3, 4, 5, 7, 9, 15, 52.5], type: [30, 30, 40] }, // profits, dividends and pension funds
  fuel: { dec: [4, 6, 8, 9, 10, 11, 12, 12.5, 13, 14.5], type: [20, 38, 42] },
  ctax: { dec: [6, 7, 8, 9, 9.5, 10, 11, 11.5, 12.5, 15.5], type: [30, 28, 42] },
  uc: { dec: [30, 25, 17, 11, 7, 4.5, 2.5, 1.5, 1, 0.5], type: [3, 60, 37] },
  pension: { dec: [8, 14, 15, 13, 11, 10, 9, 8, 7, 5], type: [100, 0, 0] },
  health: { dec: [22, 22, 17, 12, 9, 7, 5, 3, 2, 1], type: [10, 30, 60] },
  welfare: { dec: [20, 20, 15, 12, 10, 8, 6, 4, 3, 2], type: [20, 55, 25] },
  childcare: { dec: [5, 7, 9, 11, 12, 13, 13, 12, 10, 8], type: [0, 100, 0] },
  services: { dec: [12, 11.5, 11, 10.5, 10, 10, 9.5, 9, 8.5, 8], type: [32, 40, 28] }, // NHS, schools, care and local services in kind
  schools: { dec: [12, 12, 11.5, 11, 10.5, 10, 9.5, 9, 7.5, 7], type: [0, 100, 0] },
  care: { dec: [16, 15, 13, 11, 10, 9, 8, 7, 6, 5], type: [75, 5, 20] },
  mortgage: { dec: [1, 2, 4, 7, 9, 11, 13, 15, 17, 21], type: [8, 52, 40] },
  savings: { dec: [3, 4, 5, 6, 7, 8, 10, 12, 15, 30], type: [45, 20, 35] },
  // Taxes, rents and housing (finance.ts); approximate, from HMRC CGT and IHT statistics, the Wealth and Assets Survey and the English Housing Survey
  gains: { dec: [0.5, 0.5, 0.5, 1, 1, 1.5, 2, 3.5, 7, 82.5], type: [35, 20, 45] },
  wealth: { dec: [1, 1, 1.5, 2, 2.5, 3, 4, 6, 12, 67], type: [45, 20, 35] },
  estates: { dec: [2, 3, 4, 5, 7, 8, 10, 12, 16, 33], type: [30, 30, 40] }, // heirs
  property: { dec: [5, 6, 7, 8, 9, 10, 11, 12, 13, 19], type: [40, 25, 35] }, // land and home owners
  buyers: { dec: [1, 2, 4, 6, 8, 10, 12, 15, 18, 24], type: [5, 50, 45] }, // people buying homes
  alcohol: { dec: [6, 7, 8, 9, 10, 10.5, 11, 12, 12.5, 14], type: [25, 30, 45] },
  tobacco: { dec: [14, 13, 12, 11, 10, 10, 9, 8, 7, 6], type: [20, 35, 45] },
  pensionRel: { dec: [0.5, 1, 2, 3, 5, 7, 10, 14, 20, 37.5], type: [5, 45, 50] },
  renters: { dec: [20, 17, 14, 12, 10, 8, 7, 5, 4, 3], type: [10, 40, 50] },
};
// How each channel maps to households. Receipts: households pay; spending: households receive (cash or in kind).
// [vector, weight]; several entries split a channel (for example employer NICs between wages, prices and profits).
type Map = [string, number][];
const RECEIPTS: Record<string, (P: Record<string, number>) => Map> = {
  income: () => [["basic", 1]], incomeHigher: () => [["higher", 1]], incomeAdd: () => [["add", 1]], pa: () => [["pa", 1]],
  nics: () => [["wages", 1]], nicsEr: (P) => [["wages", P.er_wage_pass], ["spend", (1 - P.er_wage_pass) / 2], ["capital", (1 - P.er_wage_pass) / 2]],
  vat: () => [["spend", 1]], corp: () => [["capital", 0.6], ["wages", 0.4]], fuel: () => [["fuel", 1]], ctax: () => [["ctax", 1]],
  "fin:cgt": () => [["gains", 1]], "fin:iht": () => [["estates", 1]], "fin:ihtHomes": () => [["estates", 1]], "fin:thr": () => [["pa", 0.6], ["higher", 0.4]],
  "fin:pension": () => [["pensionRel", 1]], "fin:pnics": (P) => [["wages", P.er_wage_pass], ["spend", (1 - P.er_wage_pass) / 2], ["capital", (1 - P.er_wage_pass) / 2]],
  "fin:sdlt": () => [["buyers", 1]], "fin:sdltMarket": () => [["buyers", 1]], "fin:surch": () => [["capital", 1]], "fin:biz": (P) => [["capital", P.br_rent_pass], ["spend", 1 - P.br_rent_pass]],
  "fin:lvt": () => [["property", 1]], "fin:ctrep": () => [["ctax", 1]], "fin:wealth": () => [["wealth", 1]], "fin:alcohol": () => [["alcohol", 1]], "fin:tobacco": () => [["tobacco", 1]],
};
const SPEND: Record<string, Map> = {
  nhs: [["services", 1]], socialCare: [["care", 1]], schools: [["schools", 1]], highNeeds: [["schools", 1]], teacherPay: [["schools", 1]], earlyYears: [["childcare", 1]],
  "fin:lha": [["uc", 1]], "fin:health": [["services", 1]],
  councils: [["services", 1]], welfare: [["welfare", 1]], uc: [["uc", 1]], pension: [["pension", 1]], healthBen: [["health", 1]], inactive: [["health", 1]], hb: [["uc", 1]],
  dHO: [["services", 1]], dMoJ: [["services", 1]], dDfT: [["services", 1]], dDCMS: [["services", 1]], dDWP: [["services", 1]], delivery: [["services", 1]],
};
/** Not allocated to households: public goods, the state's own costs, transfers to people outside resident households, and macro feedbacks. */
export const UNALLOCATED_NOTE = "Not given to households: defence, investment, debt interest, aid, civil service pay, asylum and migration costs, visa holders' taxes, and the economy-wide effects of growth and inflation on receipts.";

export type DistRow = { label: string; gain: number; pct?: number; hh: number };
/** Gains (+) and losses (−) in £ a year per household, by decile and by household type, in year t, against R0. */
export function distribution(R1: Result, R0: Result, t: number, P: Record<string, number>) {
  const dec = Array(10).fill(0), typ = [0, 0, 0];
  const unalloc: { label: string; v: number }[] = [];
  const diff = (a: Channel[], b: Channel[], id: string) => (a.find((c) => c.id === id)?.v[t] ?? 0) - (b.find((c) => c.id === id)?.v[t] ?? 0);
  const put = (m: Map, bn: number) => { for (const [k, w] of m) { const v = V[k]; v.dec.forEach((s, i) => (dec[i] += (bn * w * s) / 100)); v.type.forEach((s, i) => (typ[i] += (bn * w * s) / 100)); } };
  const ids = (a: Channel[], b: Channel[]) => [...new Set([...a, ...b].map((c) => c.id))];
  for (const id of ids(R1.dReceipts, R0.dReceipts)) { const v = diff(R1.dReceipts, R0.dReceipts, id); if (Math.abs(v) < 1e-6) continue; const f = RECEIPTS[id]; if (f) put(f(P), -v); else unalloc.push({ label: R1.dReceipts.find((c) => c.id === id)?.label ?? id, v: -v }); }
  for (const id of ids(R1.dSpend, R0.dSpend)) { const v = diff(R1.dSpend, R0.dSpend, id); if (Math.abs(v) < 1e-6) continue; const m = SPEND[id]; if (m) put(m, v); else unalloc.push({ label: R1.dSpend.find((c) => c.id === id)?.label ?? id, v }); }
  // Bank Rate: borrowers pay more, savers earn more (not a fiscal flow)
  const dm = (R1.mortgageBn?.[t] ?? 0) - (R0.mortgageBn?.[t] ?? 0), ds = (R1.savingsBn?.[t] ?? 0) - (R0.savingsBn?.[t] ?? 0);
  if (dm) put([["mortgage", 1]], -dm);
  if (ds) put([["savings", 1]], ds);
  // Private rents: tenants pay more (or less), landlords receive it (not a fiscal flow)
  const dr = (R1.S as any).fin_rentBn?.[t] - ((R0.S as any).fin_rentBn?.[t] ?? 0) || 0;
  if (dr) { put([["renters", 1]], -dr); put([["capital", 1]], dr * 0.9); }
  // Prices: a higher price level cuts the real value of everyone's income
  // (inflation from a higher target or lost credibility is matched by pay and benefits over time, so it is left out)
  const trendLvl = ((R1.S as any).fin_trendLevel?.[t] ?? 0) - ((R0.S as any).fin_trendLevel?.[t] ?? 0);
  const dp = ((R1.priceLevelPct?.[t] ?? 0) - (R0.priceLevelPct?.[t] ?? 0) - trendLvl) / 100;
  const perHh = (bn: number, share: number) => (bn * 1e9) / (HOUSEHOLDS_M * 1e6 * share) ;
  const decRows: DistRow[] = dec.map((bn, i) => { const g = perHh(bn, 0.1) - dp * DECILE_INCOME[i] * 1000; return { label: `${i + 1}${i === 0 ? " (poorest)" : i === 9 ? " (richest)" : ""}`, gain: g, pct: (g / (DECILE_INCOME[i] * 1000)) * 100, hh: HOUSEHOLDS_M / 10 }; });
  const avgInc = DECILE_INCOME.reduce((a, b) => a + b, 0) / 10;
  const typeRows: DistRow[] = typ.map((bn, i) => ({ label: TYPES[i], gain: perHh(bn, TYPE_HH[i]) - dp * avgInc * 1000, hh: HOUSEHOLDS_M * TYPE_HH[i] }));
  return { dec: decRows, types: typeRows, unalloc: unalloc.filter((u) => Math.abs(u.v) >= 0.05).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)), mortgage: dm, savings: ds, pricePct: dp * 100 };
}

// ---------- Barnett money: what the devolved governments do with it ----------
export const NATIONS: [string, number][] = [["Scotland", 9.6 / 18.3], ["Wales", 5.4 / 18.3], ["Northern Ireland", 3.3 / 18.3]];
/** Split of the Barnett consequential in year t (spent this year, carried forward, by purpose). */
export function devolvedUse(R1: Result, R0: Result, t: number, P: Record<string, number>) {
  const ch = (R: Result) => R.dSpend.find((c) => c.id === "barnett")?.v ?? [];
  const gross = (R: Result) => R.barnettGross?.[t] ?? ch(R)[t] ?? 0;
  const g = gross(R1) - gross(R0), spent = (ch(R1)[t] ?? 0) - (ch(R0)[t] ?? 0);
  const follow = spent * P.dev_follow, own = spent - follow;
  return { gross: g, spent, carried: g - spent, follow, ownHealth: own * P.dev_health, ownOther: own * (1 - P.dev_health),
    nations: NATIONS.map(([name, s]) => ({ name, gross: g * s, spent: spent * s })) };
}

// ---------- How departments actually spend ----------
/** Levers in £bn (or % of a departmental budget) whose cash departments must spend; capital ones underspend more. */
export const DELIVERY_BN = ["nhs", "socialCare", "schools", "highNeeds", "earlyYears", "defence", "otherDept"] as const;
export const DELIVERY_CAP = ["capital", "housebuilding", "prisonCapital"] as const;
/** Cash actually spent in a year for a planned change v (since = years since the policy started). */
export const delivered = (v: number, since: number, P: Record<string, number>, capital = false) =>
  !P.delivery_on || since < 0 ? v : v >= 0 ? v * (1 - (since === 0 ? (capital ? P.cap_under_y1 : P.under_y1) : capital ? P.cap_under_later : P.under_later)) : v * P.cut_stick;
