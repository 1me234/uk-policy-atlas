// Work, study and family visas: a route-by-route model of who comes, who works, in which sector, what they pay
// and what they cost, and how that feeds the rest of the UK system model.
//
// Pure functions, no React. engine.ts calls visaPaths() inside its services-and-people step (once for the scenario and
// once for the baseline) and visaChannels() / visaSupply() / visaScores() in its money, economy and scorecard steps.
// Every path is a difference from the baseline in thousands of people (or £bn, or %), so the baseline run is all zeros.
//
// Baseline flows are Home Office entry clearance grants in the year ending September 2026. Levers change grants to new
// applicants only, from the year the policy starts; people already here keep their visas. The stock of extra (or
// missing) residents builds up as those cohorts arrive and leave at route-specific rates.
import type { LeverDef } from "./engine";
import type { Param, ParamValues } from "./params";

export const VISA_GROUP = "Work, study and family visas";

export type VisaLevers = {
  visaSalary: number; visaRqf: number; visaCare: number; visaWorkDeps: number; visaNhsRecruit: number;
  visaStudents: number; visaGraduate: number; visaLevy: number; visaFamilyIncome: number; visaSeasonal: number; visaIHS: number;
};
export const VISA_ZERO: VisaLevers = { visaSalary: 0, visaRqf: 0, visaCare: 0, visaWorkDeps: 0, visaNhsRecruit: 0, visaStudents: 0, visaGraduate: 0, visaLevy: 0, visaFamilyIncome: 0, visaSeasonal: 0, visaIHS: 0 };

export const VISA_LEVERS: LeverDef[] = [
  { k: "visaSalary", group: VISA_GROUP, label: "Skilled Worker salary threshold", unit: "£k", min: -15, max: 30, step: 1, help: "Change from today's general threshold of £41,700 (since July 2025). Higher thresholds cut lower-paid Skilled Worker visas; lower ones let more in. Health and education roles on national pay scales are not affected." },
  { k: "visaRqf", group: VISA_GROUP, label: "Skill level for Skilled Worker visas", unit: "", min: 0, max: 1, step: 1, opts: ["Degree level, RQF 6 (current, since July 2025)", "Back to RQF 3 (2020 to 2025 rules)"], help: "Since July 2025 only graduate-level jobs qualify, apart from a temporary shortage list. Going back to RQF 3 reopens chefs, trades, technicians and care supervisors." },
  { k: "visaCare", group: VISA_GROUP, label: "Overseas care workers", unit: "", min: 0, max: 2, step: 1, opts: ["Closed to new overseas recruits (current, since July 2025)", "Reopen, without dependants (2024 rules)", "Reopen, with dependants (2022 to 2023 rules)"], help: "Care workers can no longer be recruited from abroad; those already here can switch sponsor until 2028." },
  { k: "visaWorkDeps", group: VISA_GROUP, label: "Dependants on work visas", unit: "%", min: -100, max: 50, step: 5, help: "Change in partners and children allowed to join Skilled Worker and Health and Care visa holders. −100 bans dependants. Some workers will not come without their family." },
  { k: "visaNhsRecruit", group: VISA_GROUP, label: "Extra overseas NHS doctors and nurses recruited a year", unit: "k", min: -6, max: 20, step: 0.5, help: "Active international recruitment by the NHS on the Health and Care visa. Negative values mean recruiting fewer than today's roughly 6,700." },
  { k: "visaStudents", group: VISA_GROUP, label: "International students", unit: "%", min: -60, max: 50, step: 5, help: "Change in sponsored study visas through caps, tougher sponsor rules or promotion abroad. About 312,000 were granted to main applicants in the year to September 2026." },
  { k: "visaGraduate", group: VISA_GROUP, label: "Graduate route", unit: "", min: 0, max: 2, step: 1, opts: ["18 months (current from January 2027)", "Back to 2 years", "Abolish"], help: "The right to stay and work after a UK degree. A shorter or no route makes the UK less attractive to students." },
  { k: "visaLevy", group: VISA_GROUP, label: "Extra international student levy", unit: "£k", min: -1, max: 5, step: 0.25, help: "Per student per year, on top of the £925 levy on English universities announced for 2028. Universities pass part of it to students through higher fees." },
  { k: "visaFamilyIncome", group: VISA_GROUP, label: "Family visa minimum income", unit: "£k", min: -11, max: 15, step: 1, help: "Change from £29,000 (since April 2024). £38,700 was the level the previous government planned." },
  { k: "visaSeasonal", group: VISA_GROUP, label: "Seasonal farm worker visas", unit: "k", min: -40, max: 40, step: 1, help: "Change in the seasonal worker quota (about 41,500 granted in the year to September 2026). Visas last up to six months." },
  { k: "visaIHS", group: VISA_GROUP, label: "Immigration health surcharge", unit: "£k", min: -1, max: 2, step: 0.1, help: "Change from £1,035 a year per person (£776 for students and youth mobility). Raises money from everyone on a visa; large rises deter some applicants." },
];

const HO = { kind: "official" as const, source: "Home Office, Immigration system statistics, year ending September 2026 (entry clearance visas detailed dataset)", url: "https://www.gov.uk/government/statistical-data-sets/immigration-system-statistics-data-tables" };
const G = "Visas";
export const VISA_PARAMS: Param[] = [
  // Baseline flows (thousands of grants a year)
  { id: "v_sw_main", group: G, label: "Skilled Worker visas to main applicants a year", value: 25.0, unit: "k", ...HO, step: 0.5 },
  { id: "v_sw_dep", group: G, label: "Skilled Worker dependants per main applicant", value: 1.26, unit: "×", ...HO, note: "31,475 dependants and 25,046 main applicants.", step: 0.05 },
  { id: "v_hc_main", group: G, label: "Health and Care visas to main applicants a year (now mostly doctors and nurses)", value: 6.7, unit: "k", ...HO, step: 0.1 },
  { id: "v_hc_dep", group: G, label: "Dependants per new Health and Care worker", value: 1.2, unit: "×", kind: "assumption", note: "The published ratio (24,048 dependants to 6,725 workers) includes families joining care workers who arrived before 2024; this is for new arrivals.", step: 0.05 },
  { id: "v_stu_main", group: G, label: "Sponsored study visas to main applicants a year", value: 312, unit: "k", ...HO, step: 1 },
  { id: "v_stu_dep", group: G, label: "Student dependants a year", value: 13.5, unit: "k", ...HO, note: "Only postgraduate research students can bring family since January 2024.", step: 0.5 },
  { id: "v_fam_main", group: G, label: "Family visas (partners and children) a year", value: 46.2, unit: "k", ...HO, note: "40,759 partners and 5,482 children.", step: 0.5 },
  { id: "v_sea_main", group: G, label: "Seasonal worker visas a year", value: 41.5, unit: "k", kind: "official", source: "Home Office, sponsored work visas by occupation and industry, year ending September 2026", url: HO.url, step: 0.5 },
  { id: "v_care_nodeps", group: G, label: "Care workers a year if the route reopens without dependants", value: 20, unit: "k", kind: "assumption", note: "In 2024, with dependants banned, 27,000 Health and Care visas went to main applicants, most of them care workers.", step: 1 },
  { id: "v_care_deps", group: G, label: "Care workers a year if the route reopens with dependants", value: 60, unit: "k", kind: "assumption", note: "In 2023, 146,000 Health and Care visas went to main applicants (about two-thirds in care) with 202,000 dependants.", step: 1 },
  { id: "v_care_dep", group: G, label: "Dependants per care worker when dependants are allowed", value: 1.4, unit: "×", kind: "official", note: "2023: 202,334 dependants to 145,823 main applicants.", source: HO.source, url: HO.url, step: 0.05 },
  { id: "v_rqf3_main", group: G, label: "Extra Skilled Worker main applicants a year under RQF 3 rules", value: 18, unit: "k", kind: "assumption", note: "Skilled Worker grants to main applicants fell from 57,900 in 2024 to 25,000 in the year to September 2026, partly from the July 2025 skill and salary rises.", step: 1 },
  // Salary distribution of Skilled Worker grants
  { id: "v_sw_median", group: G, label: "Median salary of Skilled Worker main applicants", value: 48, unit: "£k", kind: "assumption", note: "Not published since 2023. The Migration Advisory Committee's 2024 annual report put median salaries for main applicants in the high £30ks before the 2024 and 2025 threshold rises.", step: 1 },
  { id: "v_sw_sigma", group: G, label: "Spread of Skilled Worker salaries (log standard deviation)", value: 0.35, unit: "", kind: "assumption", step: 0.05 },
  { id: "v_sw_gain_per_k", group: G, label: "Extra Skilled Worker applicants per £1k cut in the threshold", value: 0.04, unit: "× flow", kind: "assumption", step: 0.01 },
  { id: "v_dep_deter", group: G, label: "Main applicants lost when all dependants are banned", value: 0.15, unit: "×", kind: "assumption", note: "Some workers will not come without their family; the effect scales with the size of the cut.", step: 0.05 },
  // Study
  { id: "v_course", group: G, label: "Average time a student spends in the UK", value: 1.3, unit: "years", kind: "assumption", note: "Most international students take one-year master's courses; undergraduates stay three years.", step: 0.1 },
  { id: "v_grad_takeup", group: G, label: "Share of students who stay on the Graduate route", value: 0.35, unit: "×", kind: "assumption", note: "The Migration Advisory Committee's 2024 Graduate route review found high take-up among master's graduates.", step: 0.05 },
  { id: "v_grad_pull", group: G, label: "Change in students from a 2-year Graduate route (vs 18 months)", value: 0.04, unit: "×", kind: "assumption", step: 0.01 },
  { id: "v_grad_abol", group: G, label: "Fall in students if the Graduate route is abolished", value: 0.12, unit: "×", kind: "assumption", note: "Surveys of applicants rank post-study work highly; the UK lost share to Australia and Canada after it ended the post-study work visa in 2012.", step: 0.01 },
  { id: "v_levy_elast", group: G, label: "Fall in students per £1k of extra levy", value: 0.03, unit: "×", kind: "assumption", note: "About 6% of a typical £17k fee; international students' price elasticity is often put near −0.5.", step: 0.005 },
  { id: "v_levy_share", group: G, label: "Share of international students at English universities (levy base)", value: 0.82, unit: "×", kind: "assumption", step: 0.01 },
  { id: "v_stu_stock", group: G, label: "International students in the UK now", value: 430, unit: "k", kind: "assumption", note: "HESA counts about 730,000 international students across a year; about 430,000 are on study visas at any time after recent falls.", step: 10 },
  { id: "v_stu_living", group: G, label: "Living spending per international student", value: 14, unit: "£k a year", kind: "assumption", step: 0.5 },
  { id: "v_export_mult", group: G, label: "GDP per £1 of education exports (fees and living spending)", value: 0.6, unit: "×", kind: "assumption", note: "Below 1 because part of the spending goes on imports.", step: 0.05 },
  // Family, seasonal
  { id: "v_fam_per_k", group: G, label: "Fall in family visas per £1k on the minimum income", value: 0.025, unit: "×", kind: "assumption", note: "The Migration Advisory Committee's 2025 review estimated that a large share of British sponsors earn below £38,700.", step: 0.005 },
  // Stay and work
  { id: "v_exit_work", group: G, label: "Share of extra work-visa residents who leave each year", value: 0.1, unit: "×", kind: "assumption", step: 0.01 },
  { id: "v_exit_fam", group: G, label: "Share of extra family-visa residents who leave each year", value: 0.03, unit: "×", kind: "assumption", step: 0.01 },
  { id: "v_dep_child", group: G, label: "Share of dependants who are children", value: 0.45, unit: "×", kind: "assumption", step: 0.05 },
  { id: "v_dep_emp", group: G, label: "Adult dependants in work", value: 0.6, unit: "×", kind: "assumption", step: 0.05 },
  { id: "v_fam_emp", group: G, label: "Partners on family visas in work", value: 0.55, unit: "×", kind: "assumption", step: 0.05 },
  { id: "v_stu_emp", group: G, label: "Students' work, in full-time equivalents per student", value: 0.15, unit: "×", kind: "assumption", note: "Students may work 20 hours a week in term time; many work less.", step: 0.05 },
  { id: "v_grad_emp", group: G, label: "Graduate route holders in work", value: 0.75, unit: "×", kind: "assumption", step: 0.05 },
  { id: "v_displace", group: G, label: "Share of jobs that would otherwise go to people already here", value: 0.1, unit: "×", kind: "research", source: "Migration Advisory Committee, EEA migration in the UK (2018): little or no effect on the overall employment of UK-born workers, small negative effects for lower-paid workers", url: "https://www.gov.uk/government/publications/migration-advisory-committee-mac-report-eea-migration", step: 0.05 },
  // Earnings (£k a year)
  { id: "v_w_sw", group: G, label: "Average pay: Skilled Worker", value: 55, unit: "£k", kind: "assumption", step: 1 },
  { id: "v_w_rqf3", group: G, label: "Average pay: RQF 3 to 5 Skilled Worker jobs", value: 33, unit: "£k", kind: "assumption", step: 1 },
  { id: "v_w_hc", group: G, label: "Average pay: NHS doctors and nurses on visas", value: 45, unit: "£k", kind: "assumption", note: "Band 5 nurses start at about £31k; resident doctors and consultants earn far more.", step: 1 },
  { id: "v_w_care", group: G, label: "Average pay: care workers", value: 25.5, unit: "£k", kind: "assumption", note: "The care worker going rate was £12.82 an hour from July 2025.", step: 0.5 },
  { id: "v_w_dep", group: G, label: "Average pay: working dependants and family partners", value: 26, unit: "£k", kind: "assumption", step: 1 },
  { id: "v_w_stu", group: G, label: "Average pay: students (per full-time equivalent)", value: 24, unit: "£k", kind: "assumption", step: 1 },
  { id: "v_w_grad", group: G, label: "Average pay: Graduate route", value: 28, unit: "£k", kind: "assumption", step: 1 },
  { id: "v_w_sea", group: G, label: "Average pay: seasonal workers (per full-time year)", value: 25, unit: "£k", kind: "assumption", step: 1 },
  { id: "v_output_per_wage", group: G, label: "Output per £1 of pay", value: 1.8, unit: "×", kind: "assumption", note: "Across the economy GDP is about 2.3 times employee pay; extra workers using the existing capital stock add less.", step: 0.1 },
  // Fiscal
  { id: "v_spend_share", group: G, label: "Share of take-home pay spent in the UK", value: 0.7, unit: "×", kind: "assumption", note: "The rest is saved or sent home as remittances.", step: 0.05 },
  { id: "v_indirect", group: G, label: "VAT and duties per £1 of spending", value: 0.14, unit: "×", kind: "assumption", step: 0.01 },
  { id: "v_fee", group: G, label: "Average visa application fee per arrival", value: 0.9, unit: "£k", kind: "assumption", note: "Skilled Worker £769 to £1,751, Student £524, Partner £1,938 (2026 fees).", step: 0.05 },
  { id: "v_ihs", group: G, label: "Immigration health surcharge per person a year (blended)", value: 0.95, unit: "£k", kind: "official", source: "GOV.UK, Immigration health surcharge: £1,035 a year, £776 for students, children and youth mobility", url: "https://www.gov.uk/healthcare-immigration-application/how-much-pay", step: 0.05 },
  { id: "v_ihs_payers", group: G, label: "People paying the health surcharge now", value: 1800, unit: "k", kind: "assumption", note: "Everyone on a work, study or family visa, before settlement.", step: 50 },
  { id: "v_ihs_deter", group: G, label: "Fall in applications per £1k rise in the health surcharge", value: 0.03, unit: "×", kind: "assumption", step: 0.01 },
  { id: "v_isc", group: G, label: "Immigration Skills Charge per sponsored worker (whole visa)", value: 4, unit: "£k", kind: "official", source: "GOV.UK, Immigration Skills Charge: £1,320 a year for large sponsors from December 2025, usually paid for three years", url: "https://www.gov.uk/uk-visa-sponsorship-employers/immigration-skills-charge", step: 0.25 },
  { id: "v_cost_adult", group: G, label: "Public service cost per adult on a visa", value: 4.5, unit: "£k a year", kind: "assumption", note: "Young adults use less health care than average; most visa holders cannot claim benefits until settled.", step: 0.5 },
  { id: "v_cost_child", group: G, label: "Public service cost per child dependant", value: 10, unit: "£k a year", kind: "assumption", note: "Schools funding is about £7,700 per pupil in 2026-27, plus health care.", step: 0.5 },
  { id: "v_cost_student", group: G, label: "Public service cost per international student", value: 2, unit: "£k a year", kind: "assumption", step: 0.5 },
  { id: "v_recruit_cost", group: G, label: "NHS cost of recruiting a clinician from abroad", value: 12, unit: "£k", kind: "assumption", note: "Agency fees, relocation, exams and induction.", step: 1 },
  // Sectors
  { id: "v_care_vac", group: G, label: "Adult social care vacancies now (England)", value: 111, unit: "k", kind: "official", source: "Skills for Care, The state of the adult social care sector and workforce in England, 2025: 111,000 vacancies, a 7.0% vacancy rate", url: "https://www.skillsforcare.org.uk/Adult-Social-Care-Workforce-Data/Workforce-intelligence/publications/national-information/The-state-of-the-adult-social-care-sector-and-workforce-in-England.aspx", step: 1 },
  { id: "v_care_vac_growth", group: G, label: "Rise in care vacancies a year with recruitment closed", value: 4, unit: "k", kind: "assumption", note: "Demand grows about 2% a year while the main source of new recruits since 2022 has been cut off.", step: 0.5 },
  { id: "v_beds_per_care", group: G, label: "Hospital beds freed per 1,000 extra care workers", value: 40, unit: "beds", kind: "assumption", note: "A care worker provides about 1,500 hours a year; a patient waiting for a home care package needs 10 to 20 hours a week.", step: 5 },
  { id: "v_dd_care_share", group: G, label: "Most of today's delayed discharges that more care workers could clear", value: 0.5, unit: "×", kind: "assumption", note: "Many delays are waiting for assessments, equipment or care home places, not care staff.", step: 0.05 },
  { id: "v_nhs_clinical", group: G, label: "NHS England doctors, nurses and midwives (FTE)", value: 540, unit: "k", kind: "official", source: "NHS England, NHS workforce statistics, 2026 (approximate)", url: "https://digital.nhs.uk/data-and-information/publications/statistical/nhs-workforce-statistics", step: 5 },
  { id: "v_nhs_elast", group: G, label: "Rise in treatments per 1% more doctors and nurses", value: 0.6, unit: "%", kind: "assumption", step: 0.05 },
  { id: "v_uni_fees", group: G, label: "International student fee income now", value: 12, unit: "£bn a year", kind: "official", source: "Office for Students, Financial sustainability of higher education providers in England, 2025", url: "https://www.officeforstudents.org.uk/publications/financial-sustainability-of-higher-education-providers-in-england-2025/", step: 0.5 },
  { id: "v_uni_deficit", group: G, label: "Universities forecasting a deficit now", value: 43, unit: "%", kind: "official", source: "Office for Students, Financial sustainability of higher education providers in England, 2025: 43% forecast a deficit for 2025-26", url: "https://www.officeforstudents.org.uk/publications/financial-sustainability-of-higher-education-providers-in-england-2025/", step: 1 },
  { id: "v_uni_per_bn", group: G, label: "Rise in the share of universities in deficit per £1bn of fee income lost", value: 6, unit: "pp", kind: "assumption", step: 0.5 },
  { id: "v_hp_elast", group: G, label: "House price and rent rise per 1% more people", value: 1, unit: "%", kind: "research", source: "Migration Advisory Committee, EEA migration in the UK (2018), citing Sá (2015): about 1% higher house prices per 1% rise in population nationally (local effects can be negative)", url: "https://www.gov.uk/government/publications/migration-advisory-committee-mac-report-eea-migration", step: 0.1 },
  { id: "v_uk_pop", group: G, label: "UK population", value: 69.5, unit: "m", kind: "official", source: "ONS, Mid-2025 population estimates", url: "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates", step: 0.1 },
];

// ---------- Routes ----------
export type Route = "sw" | "rqf3" | "hc" | "care" | "workDep" | "stu" | "stuDep" | "grad" | "fam" | "sea";
export const ROUTES: { id: Route; label: string; sector: string }[] = [
  { id: "sw", label: "Skilled Worker (graduate-level jobs)", sector: "Professional, IT, finance and engineering" },
  { id: "rqf3", label: "Skilled Worker (RQF 3 to 5 jobs)", sector: "Trades, hospitality and technicians" },
  { id: "hc", label: "NHS doctors and nurses", sector: "NHS" },
  { id: "care", label: "Care workers", sector: "Adult social care" },
  { id: "workDep", label: "Dependants of workers", sector: "Mixed" },
  { id: "stu", label: "Students", sector: "Universities" },
  { id: "stuDep", label: "Dependants of students", sector: "Mixed" },
  { id: "grad", label: "Graduate route", sector: "Mixed" },
  { id: "fam", label: "Family (partners and children)", sector: "Mixed" },
  { id: "sea", label: "Seasonal farm workers", sector: "Agriculture" },
];
const RIDS = ROUTES.map((r) => r.id);

/** Every visa path is a flat number array on the engine's Paths, so campaign superposition can add them. */
export type VisaPaths = {
  [K in `visaRes_${Route}` | `visaWork_${Route}` | `visaIn_${Route}`]: number[];
} & {
  visaResidents: number[]; visaChildren: number[]; visaStudents: number[]; visaWorkers: number[]; visaWorkersNet: number[]; visaWageBn: number[];
  visaArrivals: number[]; visaNetMig: number[]; visaCare: number[]; visaNhs: number[]; visaHosp: number[]; visaCareBeds: number[]; visaNhsPct: number[];
  visaCareVac: number[]; visaUniFees: number[]; visaUniDeficit: number[]; visaPop: number[]; visaHpElast: number[];
  visaTaxBn: number[]; visaIndirectBn: number[]; visaFeesBn: number[]; visaLevyBn: number[]; visaServicesBn: number[]; visaRecruitBn: number[]; visaExportsBn: number[]; visaOutputBn: number[];
};

const phi = (z: number) => { // standard normal CDF (Abramowitz and Stegun 7.1.26)
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), e = Math.exp(-(z * z) / 2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * e;
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
};
/** Share of current Skilled Worker grants (all paid at least £41.7k) that a threshold £x k higher would exclude. */
export const thresholdLoss = (x: number, median: number, sigma: number) => {
  if (x <= 0) return 0;
  const F = (w: number) => phi(Math.log(w / median) / sigma), f0 = F(41.7);
  return Math.min(1, (F(41.7 + x) - f0) / (1 - f0));
};

/** Income tax and NICs (employee and employer) on one salary, £k a year, 2026-27 rates (frozen thresholds). */
export function taxOnPay(w: number) {
  const pa = 12.57, brl = 50.27, add = 125.14;
  const it = 0.2 * Math.max(0, Math.min(w, brl) - pa) + 0.4 * Math.max(0, Math.min(w, add) - brl) + 0.45 * Math.max(0, w - add);
  const ee = 0.08 * Math.max(0, Math.min(w, brl) - pa) + 0.02 * Math.max(0, w - brl);
  const er = 0.15 * Math.max(0, w - 5);
  return { it, ee, er, total: it + ee + er, takeHome: w - it - ee };
}

/** Route-by-route flows and stocks, thousands of people, as differences from the baseline. */
export function visaPaths(X: VisaLevers, P: ParamValues, a: (t: number) => number, s: (t: number) => number, n: number): VisaPaths {
  const out: any = {};
  for (const r of RIDS) { out[`visaRes_${r}`] = []; out[`visaWork_${r}`] = []; out[`visaIn_${r}`] = []; }
  for (const k of ["visaResidents", "visaChildren", "visaStudents", "visaWorkers", "visaWorkersNet", "visaWageBn", "visaArrivals", "visaNetMig", "visaCare", "visaNhs", "visaHosp", "visaCareBeds", "visaNhsPct", "visaCareVac", "visaUniFees", "visaUniDeficit", "visaPop", "visaHpElast",
    "visaTaxBn", "visaIndirectBn", "visaFeesBn", "visaLevyBn", "visaServicesBn", "visaRecruitBn", "visaExportsBn", "visaOutputBn"]) out[k] = [];
  const stock: Record<Route, number> = Object.fromEntries(RIDS.map((r) => [r, 0])) as any;
  const stuIn: number[] = [], gradIn: number[] = [], seaIn: number[] = [];
  const W: Record<Route, number> = { sw: P.v_w_sw, rqf3: P.v_w_rqf3, hc: P.v_w_hc, care: P.v_w_care, workDep: P.v_w_dep, stu: P.v_w_stu, stuDep: P.v_w_dep, grad: P.v_w_grad, fam: P.v_w_dep, sea: P.v_w_sea };
  let prevRes = 0;
  for (let t = 0; t < n; t++) {
    const on = a(t);
    const v = (k: keyof VisaLevers) => on * X[k];
    const opt = (k: keyof VisaLevers) => Math.round(on * X[k]);
    // Deterrence from the health surcharge applies to every route
    const ihsF = Math.max(0.5, 1 - P.v_ihs_deter * Math.max(0, v("visaIHS")));
    const dm = Math.max(0, 1 + v("visaWorkDeps") / 100), depDeter = 1 - P.v_dep_deter * Math.max(0, 1 - dm);
    // Work routes: main applicants (thousands a year)
    const sal = v("visaSalary");
    const swF = sal > 0 ? 1 - thresholdLoss(sal, P.v_sw_median, P.v_sw_sigma) : 1 + P.v_sw_gain_per_k * -sal;
    const sw1 = P.v_sw_main * swF * depDeter * ihsF, rqf = opt("visaRqf") === 1 ? P.v_rqf3_main * (sal > 0 ? 1 - Math.min(1, sal / 15) : 1) * depDeter * ihsF : 0; // RQF 3 to 5 jobs pay less: a threshold £15k higher shuts them all out
    const hc1 = Math.max(0, P.v_hc_main + v("visaNhsRecruit")) * depDeter * ihsF;
    const careOpt = opt("visaCare"), care = careOpt === 1 ? P.v_care_nodeps * ihsF : careOpt === 2 ? P.v_care_deps * depDeter * ihsF : 0;
    const inflow: Record<Route, number> = {
      sw: sw1 - P.v_sw_main, rqf3: rqf, hc: hc1 - P.v_hc_main, care,
      workDep: (sw1 + rqf) * P.v_sw_dep * dm + hc1 * P.v_hc_dep * dm + (careOpt === 2 ? care * P.v_care_dep * dm : 0) - (P.v_sw_main * P.v_sw_dep + P.v_hc_main * P.v_hc_dep),
      stu: 0, stuDep: 0, grad: 0, fam: 0, sea: 0,
    };
    // Study: students respond to caps, the levy and the Graduate route
    const g = opt("visaGraduate");
    const stuF = Math.max(0, (1 + v("visaStudents") / 100) * (1 - P.v_levy_elast * v("visaLevy")) * (g === 1 ? 1 + P.v_grad_pull : g === 2 ? 1 - P.v_grad_abol : 1) * ihsF);
    inflow.stu = P.v_stu_main * (stuF - 1); inflow.stuDep = P.v_stu_dep * (stuF - 1);
    stuIn.push(inflow.stu);
    // Graduates: a share of last year's students stay on to work, for 18 months (or 2 years)
    const take = g === 2 ? 0 : P.v_grad_takeup * (g === 1 ? 1.1 : 1);
    gradIn.push((P.v_stu_main + (t ? stuIn[t - 1] : 0)) * (on ? take : P.v_grad_takeup));
    inflow.grad = gradIn[t] - P.v_stu_main * P.v_grad_takeup;
    // Family and seasonal
    inflow.fam = P.v_fam_main * (Math.max(0.1, 1 - P.v_fam_per_k * v("visaFamilyIncome")) * ihsF - 1) * (on ? 1 : 0);
    inflow.sea = v("visaSeasonal"); seaIn.push(inflow.sea);
    // Stocks
    const ex: Record<Route, number> = { sw: P.v_exit_work, rqf3: P.v_exit_work, hc: P.v_exit_work * 0.8, care: P.v_exit_work, workDep: P.v_exit_work, stu: 1, stuDep: 1, grad: 1, fam: P.v_exit_fam, sea: 1 };
    for (const r of ["sw", "rqf3", "hc", "care", "workDep", "fam"] as Route[]) stock[r] = stock[r] * (1 - ex[r]) + inflow[r] * 0.75; // a quarter of a year's arrivals land after the census point
    stock.stu = 0.5 * stuIn[t] + (t ? (P.v_course - 0.5) * stuIn[t - 1] : 0);
    stock.stuDep = stock.stu * (P.v_stu_dep / P.v_stu_main);
    // Time on the route: half the arrival year, then up to a year, then whatever is left of a two-year visa
    const K = (dur: number) => [0.5, Math.min(1, dur - 0.5), Math.max(0, dur - 1.5)];
    const baseGrad = P.v_stu_main * P.v_grad_takeup, kS = K(on && g === 1 ? 2 : 1.5), kB = K(1.5);
    stock.grad = [0, 1, 2].reduce((x, k) => x + kS[k] * (gradIn[t - k] ?? baseGrad) - kB[k] * baseGrad, 0);
    stock.sea = 0.5 * seaIn[t];
    // Work
    const wk: Record<Route, number> = {
      sw: stock.sw, rqf3: stock.rqf3, hc: stock.hc, care: stock.care,
      workDep: stock.workDep * (1 - P.v_dep_child) * P.v_dep_emp, stu: stock.stu * P.v_stu_emp, stuDep: stock.stuDep * (1 - P.v_dep_child) * P.v_dep_emp,
      grad: stock.grad * P.v_grad_emp, fam: stock.fam * 0.88 * P.v_fam_emp, sea: stock.sea, // seasonal stock is in person-years of work
    };
    const children = (stock.workDep + stock.stuDep) * P.v_dep_child + stock.fam * 0.12;
    const res = RIDS.reduce((x, r) => x + stock[r], 0);
    let workers = 0, wage = 0, tax = 0, indirect = 0;
    for (const r of RIDS) {
      out[`visaRes_${r}`].push(stock[r]); out[`visaWork_${r}`].push(wk[r]); out[`visaIn_${r}`].push(inflow[r]);
      workers += wk[r];
      const T = taxOnPay(W[r]);
      wage += wk[r] * W[r] / 1000; tax += wk[r] * T.total / 1000; indirect += wk[r] * T.takeHome * P.v_spend_share * P.v_indirect / 1000;
    }
    const keep = 1 - P.v_displace;
    indirect += stock.stu * P.v_stu_living * P.v_indirect / 1000;
    const arrivals = RIDS.reduce((x, r) => x + inflow[r], 0);
    const sponsored = inflow.sw + inflow.rqf3 + inflow.hc + inflow.care;
    const ihsPayers = P.v_ihs_payers + res - stock.sea;
    out.visaResidents.push(res); out.visaChildren.push(children); out.visaStudents.push(stock.stu);
    out.visaWorkers.push(workers); out.visaWorkersNet.push(workers * keep); out.visaWageBn.push(wage * keep);
    out.visaArrivals.push(arrivals); out.visaNetMig.push(res - stock.sea - (prevRes)); prevRes = res - stock.sea;
    out.visaCare.push(stock.care + wk.workDep * 0.15); out.visaNhs.push(stock.hc); out.visaHosp.push(stock.rqf3 * 0.3 + wk.stu * 0.35 + wk.grad * 0.2 + (wk.workDep + wk.fam) * 0.12);
    // Extra care workers free hospital beds only while there are vacancies to fill; fewer care workers always cost beds
    const careW = stock.care + wk.workDep * 0.15, vacNow = P.v_care_vac + P.v_care_vac_growth * (t + 1);
    out.visaCareBeds.push(Math.min(Math.min(careW, vacNow) * P.v_beds_per_care, P.dd_base * P.v_dd_care_share));
    out.visaCareVac.push(Math.max(0, P.v_care_vac + P.v_care_vac_growth * (t + 1) - (stock.care + wk.workDep * 0.15)));
    const dFees = stock.stu * P.intl_fee / 1000;
    out.visaUniFees.push(P.v_uni_fees + dFees);
    out.visaUniDeficit.push(Math.min(100, Math.max(0, P.v_uni_deficit - dFees * P.v_uni_per_bn)));
    out.visaPop.push(P.v_uk_pop * 1000); out.visaHpElast.push(P.v_hp_elast);
    out.visaNhsPct.push((stock.hc / P.v_nhs_clinical) * 100 * P.v_nhs_elast);
    out.visaTaxBn.push(tax * keep); out.visaIndirectBn.push(indirect * keep);
    out.visaFeesBn.push((Math.max(0, arrivals - inflow.grad) * P.v_fee + sponsored * P.v_isc + (res - stock.sea) * P.v_ihs + v("visaIHS") * ihsPayers) / 1000);
    out.visaLevyBn.push((v("visaLevy") * (P.v_stu_stock + stock.stu) * P.v_levy_share) / 1000);
    const adults = res - children - stock.stu - stock.sea;
    out.visaServicesBn.push((adults * P.v_cost_adult + children * P.v_cost_child + stock.stu * P.v_cost_student + stock.sea * P.v_cost_adult * 0.5) / 1000);
    out.visaRecruitBn.push((Math.max(0, v("visaNhsRecruit")) * P.v_recruit_cost) / 1000);
    out.visaExportsBn.push(stock.stu * (P.intl_fee + P.v_stu_living) / 1000);
    out.visaOutputBn.push(wage * keep * P.v_output_per_wage);
  }
  return out as VisaPaths;
}

type Ch = { id: string; label: string; v: number[] };
/** Receipts and spending channels (£bn, + = more receipts or more spending). Ids start with "visa" so the distribution model treats them as falling on visa holders. */
export function visaChannels(V: VisaPaths, priceIdx: (t: number) => number): { receipts: Ch[]; spend: Ch[] } {
  const m = (a: number[]) => a.map((x, t) => x * priceIdx(t));
  return {
    receipts: [
      { id: "visaTax", label: "Income tax and NICs paid by visa holders (and their employers)", v: m(V.visaTaxBn) },
      { id: "visaIndirect", label: "VAT and duties on visa holders' spending", v: m(V.visaIndirectBn) },
      { id: "visaFees", label: "Visa fees, health surcharge and Immigration Skills Charge", v: m(V.visaFeesBn) },
      { id: "visaLevy", label: "International student levy (extra)", v: m(V.visaLevyBn) },
    ],
    spend: [
      { id: "visaServices", label: "Public services for visa holders and their children (NHS, schools, councils)", v: m(V.visaServicesBn) },
      { id: "visaRecruit", label: "NHS international recruitment", v: m(V.visaRecruitBn) },
    ],
  };
}

/** Supply: output of visa workers, % of GDP. Taxes on it are counted explicitly, so the engine leaves it out of the automatic stabiliser. */
export const visaSupply = (V: VisaPaths, gdp: number[], priceIdx: (t: number) => number) => V.visaOutputBn.map((x, t) => (x * priceIdx(t) / gdp[t]) * 100);
/** Demand: education exports (international students' fees and living spending), % of GDP. */
export const visaDemand = (V: VisaPaths, gdp: number[], priceIdx: (t: number) => number, P: ParamValues) => V.visaExportsBn.map((x, t) => (x * P.v_export_mult * priceIdx(t) / gdp[t]) * 100);

type Score = { area: string; label: string; unit: string; base: number; scen: number; higherIsBetter: boolean | null };
type Ev = { t: number; tone: "good" | "bad" | "info"; area: string; text: string };
/** Scorecard rows and events for the visa system, at year T. S and SB are the engine's scenario and baseline paths;
 * residents is the change in all residents from every migration lever, for GDP per person. */
export function visaAssess(S: VisaPaths, SB: VisaPaths, T: number, gdpPct: number[], residents: number[]): { scores: Score[]; events: Ev[] } {
  const d = (k: keyof VisaPaths, t = T) => (S[k] as number[])[t] - (SB[k] as number[])[t];
  const n = S.visaResidents.length, idx = [...Array(n).keys()];
  const pop = S.visaPop[T] || 69500;
  const scores: Score[] = [
    { area: "Migration", label: "Residents on work, study and family visas", unit: "k vs baseline", base: 0, scen: d("visaResidents"), higherIsBetter: null },
    { area: "Migration", label: "Net migration from visa changes", unit: "k a year", base: 0, scen: d("visaNetMig"), higherIsBetter: null },
    { area: "Migration", label: "Workers on visas", unit: "k vs baseline", base: 0, scen: d("visaWorkers"), higherIsBetter: null },
    { area: "Economy", label: "GDP per person", unit: "% vs baseline", base: 0, scen: gdpPct[T] - (residents[T] / pop) * 100, higherIsBetter: true },
    { area: "Social care", label: "Adult social care vacancies", unit: "k", base: SB.visaCareVac[T], scen: S.visaCareVac[T], higherIsBetter: false },
    { area: "Health", label: "Overseas doctors and nurses (extra)", unit: "k", base: 0, scen: d("visaNhs"), higherIsBetter: true },
    { area: "Universities", label: "International student fee income", unit: "£bn", base: SB.visaUniFees[T], scen: S.visaUniFees[T], higherIsBetter: true },
    { area: "Universities", label: "Universities forecasting a deficit", unit: "%", base: SB.visaUniDeficit[T], scen: S.visaUniDeficit[T], higherIsBetter: false },
    { area: "Agriculture", label: "Seasonal farm workers (extra)", unit: "k", base: 0, scen: d("visaIn_sea"), higherIsBetter: null },
    { area: "Hospitality", label: "Hospitality workers on visas (extra)", unit: "k", base: 0, scen: d("visaHosp"), higherIsBetter: null },
    { area: "Housing", label: "Rents and house prices from population change", unit: "% vs baseline", base: 0, scen: (residents[T] / pop) * 100 * (S.visaHpElast?.[T] ?? 1), higherIsBetter: null },
  ];
  const events: Ev[] = [];
  const first = (f: (t: number) => boolean) => idx.find(f);
  const tC = first((t) => S.visaCareVac[t] > 150 && SB.visaCareVac[t] <= 150);
  if (tC != null) events.push({ t: tC, tone: "bad", area: "Social care", text: "Adult social care vacancies pass 150,000: providers hand back council contracts and hospital discharges slow." });
  const tU = first((t) => S.visaUniFees[t] - SB.visaUniFees[t] < -1);
  if (tU != null) events.push({ t: tU, tone: "bad", area: "Universities", text: "Universities lose more than £1bn a year of international fee income. Expect course closures and redundancies, and some providers needing rescue or merger." });
  const tN = first((t) => d("visaNhs", t) <= -3);
  if (tN != null) events.push({ t: tN, tone: "bad", area: "Health", text: "Fewer overseas doctors and nurses: rota gaps grow and agency spending rises unless domestic training expands to match (3 years for a nurse, 10 or more for a consultant)." });
  const tS = first((t) => d("visaIn_sea", t) <= -10);
  if (tS != null) events.push({ t: tS, tone: "bad", area: "Agriculture", text: "Farms cannot recruit enough pickers: crops go unharvested, as in 2021 and 2022, and some growers move production abroad." });
  const tR = first((t) => d("visaCare", t) >= 20);
  if (tR != null) events.push({ t: tR, tone: "good", area: "Social care", text: "Overseas care workers arrive again and vacancies fall. Expect renewed scrutiny of sponsors exploiting workers, which led the Home Office to revoke hundreds of care sponsor licences from 2023 to 2025." });
  const tM = first((t) => d("visaNetMig", t) <= -100);
  if (tM != null) events.push({ t: tM, tone: "info", area: "Migration", text: `Visa changes cut net migration by more than 100,000 a year. With net migration already down to about 77,000 in the year to June 2026, total net migration could turn negative.` });
  return { scores, events };
}

// ---------- Who the extra or missing people are (for the page and the people tab) ----------
// Age and sex profiles by route. Assumptions, calibrated against the ONS non-EU+ immigration totals by age and sex.
export const AGE_BANDS = ["Under 16", "16 - 24", "25 - 34", "35 - 44", "45 - 54", "55+"] as const;
export const ROUTE_PROFILE: Record<Route, { age: number[]; female: number; skill: string }> = {
  sw: { age: [0, 0.04, 0.5, 0.33, 0.1, 0.03], female: 0.3, skill: "Degree level and above" },
  rqf3: { age: [0, 0.08, 0.5, 0.3, 0.1, 0.02], female: 0.3, skill: "A-level to sub-degree (RQF 3 to 5)" },
  hc: { age: [0, 0.03, 0.5, 0.35, 0.1, 0.02], female: 0.65, skill: "Degree level and above" },
  care: { age: [0, 0.1, 0.45, 0.3, 0.12, 0.03], female: 0.75, skill: "Below degree level" },
  workDep: { age: [0.45, 0.04, 0.27, 0.18, 0.05, 0.01], female: 0.55, skill: "Mixed" },
  stu: { age: [0.01, 0.55, 0.37, 0.06, 0.01, 0], female: 0.5, skill: "Studying (degree level)" },
  stuDep: { age: [0.4, 0.04, 0.35, 0.18, 0.03, 0], female: 0.6, skill: "Mixed" },
  grad: { age: [0, 0.3, 0.62, 0.07, 0.01, 0], female: 0.48, skill: "Degree level and above" },
  fam: { age: [0.12, 0.12, 0.45, 0.22, 0.07, 0.02], female: 0.7, skill: "Mixed" },
  sea: { age: [0, 0.35, 0.43, 0.15, 0.06, 0.01], female: 0.35, skill: "Below degree level" },
};
/** Which Home Office visa group's nationality and world-region mix each route takes. */
export const ROUTE_ORIGIN: Record<Route, "worker" | "care" | "study" | "family" | "seasonal"> = { sw: "worker", rqf3: "worker", hc: "care", care: "care", workDep: "worker", stu: "study", stuDep: "study", grad: "study", fam: "family", sea: "seasonal" };
