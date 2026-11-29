// Sentencing, community sentences and penal labour: a simulation option for the sandbox and the simulator.
//
// What it covers: how long sentences are, by offence group (with a separate setting for fraud and white-collar
// crime); replacing short prison terms with community orders and unpaid work; compulsory work in prison; outdoor
// labour crews; restrained ("chain gang") crews; labour for the whole of a sentence, including whole-life terms; and
// where crews are sent (region and kind of work). It is modelled so the trade-offs are visible, not as an
// endorsement of any option.
//
// How it works, each year:
//   - Prison population by offence group: admissions × time served. Longer or shorter sentences change the
//     population only once people would otherwise have been released, so long sentences take years to bite.
//   - Crime: a small deterrent effect of severity (the research finds certainty matters far more than severity) and
//     an incapacitation effect from more people being held.
//   - Labour: who works, for how many hours, at what productivity, what it is worth, how much paid work it displaces,
//     and what it costs to supervise, move, house and secure. Reoffending responds to work (slightly down) and to
//     harsh, degrading conditions (up).
//   - Legal hurdles: Prison Rules r.49 (restraints never as punishment), the ECHR (Article 3, and Article 4 for
//     work outside the ordinary course of detention), ILO Convention 29 (no hiring prisoners to private firms), the
//     Sentencing Council's guidelines and statutory maxima. Each hurdle can be cleared through the statute book
//     (enacting the template Penal Labour Act, amending the Sentencing Act 2020, or leaving the ECHR), and the model
//     shows the legal, diplomatic and cost consequences of doing so.
// Applies to England and Wales: justice is devolved in Scotland and Northern Ireland.
//
// This file imports nothing at run time from the engine (only types), so the engine can import it without a cycle.
import type { Param } from "./params";

type ParamValues = Record<string, number>;
type Def = { k: JusticeKey; group: string; label: string; unit: string; min: number; max: number; step: number; help?: string; opts?: string[] };

export const SENTENCING = "Sentencing";
export const PENAL = "Penal labour and community sentences";

export type OffenceId = "violence" | "sexual" | "robbery" | "weapons" | "drugs" | "theft" | "fraud" | "other";
export const OFFENCES: { id: OffenceId; k: JusticeKey; label: string; share: number; served: number; serious: boolean; shareKind: "official" | "assumption" }[] = [
  { id: "violence", k: "sentViolent", label: "Violence against the person", share: 0.34, served: 2.6, serious: true, shareKind: "official" },
  { id: "sexual", k: "sentSexual", label: "Sexual offences", share: 0.23, served: 4.5, serious: true, shareKind: "official" },
  { id: "robbery", k: "sentRobbery", label: "Robbery", share: 0.08, served: 2.8, serious: true, shareKind: "assumption" },
  { id: "weapons", k: "sentWeapons", label: "Possession of weapons", share: 0.05, served: 1.0, serious: true, shareKind: "assumption" },
  { id: "drugs", k: "sentDrugs", label: "Drug offences", share: 0.13, served: 2.0, serious: false, shareKind: "official" },
  { id: "theft", k: "sentTheft", label: "Theft, burglary and other acquisitive crime", share: 0.08, served: 0.8, serious: false, shareKind: "assumption" },
  { id: "fraud", k: "sentFraud", label: "Fraud and white-collar crime", share: 0.02, served: 1.3, serious: false, shareKind: "assumption" },
  { id: "other", k: "sentOther", label: "Public order, motoring and other offences", share: 0.07, served: 0.6, serious: false, shareKind: "assumption" },
];

export const WORK = [
  { label: "Roads and highways", value: 1.0, need: "transport" },
  { label: "Flood defences, reservoirs and drainage", value: 0.9, need: "env" },
  { label: "Rail lines and stations upkeep", value: 0.8, need: "transport" },
  { label: "Housing sites: clearance and groundworks", value: 0.9, need: "housing" },
  { label: "Land, forestry and litter clearance", value: 0.6, need: "env" },
] as const;

// Regions of England and Wales, where prisoners and crews can be. Public spending per head on the function each kind
// of work serves (HM Treasury Country and Regional Analysis 2025, 2023-24, as on the map) and population (ONS mid-2024,
// rounded). Lower spending per head is read as more unmet need: crews sent there do more work that would not
// otherwise be paid for, so they displace fewer paid jobs.
export const REGIONS: { code: string; name: string; pop: number; transport: number; env: number; housing: number }[] = [
  { code: "E12000001", name: "North East", pop: 2.7, transport: 541, env: 169, housing: 262 },
  { code: "E12000002", name: "North West", pop: 7.6, transport: 729, env: 451, housing: 202 },
  { code: "E12000003", name: "Yorkshire and The Humber", pop: 5.6, transport: 495, env: 155, housing: 219 },
  { code: "E12000004", name: "East Midlands", pop: 5.0, transport: 368, env: 163, housing: 203 },
  { code: "E12000005", name: "West Midlands", pop: 6.1, transport: 706, env: 136, housing: 231 },
  { code: "E12000006", name: "East of England", pop: 6.4, transport: 599, env: 205, housing: 227 },
  { code: "E12000007", name: "London", pop: 9.0, transport: 1313, env: 210, housing: 575 },
  { code: "E12000008", name: "South East", pop: 9.5, transport: 628, env: 197, housing: 220 },
  { code: "E12000009", name: "South West", pop: 5.8, transport: 429, env: 221, housing: 200 },
  { code: "W92000004", name: "Wales", pop: 3.2, transport: 566, env: 278, housing: 448 },
];
const POP_TOT = REGIONS.reduce((s, r) => s + r.pop, 0);
const avgOf = (f: "transport" | "env" | "housing") => REGIONS.reduce((s, r) => s + r[f] * r.pop, 0) / POP_TOT;

export type JusticeKey = "sentAll" | "sentViolent" | "sentSexual" | "sentRobbery" | "sentWeapons" | "sentDrugs" | "sentTheft" | "sentFraud" | "sentOther"
  | "wholeLife" | "communityShift" | "upwHours" | "plLesser" | "plSerious" | "plPrivate" | "crewWork"
  | "deathPenalty" | "dpAppeals"
  | "plStatute" | "sentStatute" | "dpStatute"; // the last two have no slider: laws set them (Penal Labour Act, Sentencing Act 2020 amendment)
export type JusticeLevers = Record<JusticeKey, number> & { crews?: Record<string, number> };
export const JUSTICE_ZERO: Record<JusticeKey, number> = { sentAll: 0, sentViolent: 0, sentSexual: 0, sentRobbery: 0, sentWeapons: 0, sentDrugs: 0, sentTheft: 0, sentFraud: 0, sentOther: 0,
  wholeLife: 0, communityShift: 0, upwHours: 0, plLesser: 0, plSerious: 0, plPrivate: 0, crewWork: 0, deathPenalty: 0, dpAppeals: 0, plStatute: 0, sentStatute: 0, dpStatute: 0 };

const sentDef = (k: JusticeKey, label: string, help?: string): Def => ({ k, group: SENTENCING, label, unit: "%", min: -50, max: 300, step: 5, help });
export const JUSTICE_LEVERS: Def[] = [
  { k: "sentAll", group: SENTENCING, label: "Sentence lengths, all offences", unit: "%", min: -50, max: 200, step: 5, help: "Change in the average prison term for every offence group. The settings for each group below stack on top of this. Courts follow the Sentencing Council's guidelines, so changes phase in over two years unless the Sentencing Act 2020 is amended to let Parliament set tariffs directly." },
  sentDef("sentViolent", "Violence against the person"),
  sentDef("sentSexual", "Sexual offences"),
  sentDef("sentRobbery", "Robbery"),
  sentDef("sentWeapons", "Possession of weapons"),
  sentDef("sentDrugs", "Drug offences"),
  sentDef("sentTheft", "Theft, burglary and other acquisitive crime"),
  sentDef("sentFraud", "Fraud and white-collar crime", "Fraud, bribery, money laundering, tax evasion and other financial crime. Few people are in prison for it (about 2% of sentenced prisoners), so even large increases add few prisoners. Deterrence may be stronger than for other crime because offenders plan, but the evidence is thin."),
  sentDef("sentOther", "Public order, motoring and other offences"),
  { k: "wholeLife", group: SENTENCING, label: "Whole-life terms", unit: "", min: 0, max: 2, step: 1, opts: ["As now (about 70 people on whole-life orders)", "Whole-life terms for all murders", "Whole life for all serious violent and sexual offences"], help: "Extra years only start when people would otherwise have been released, so whole-life terms for murder add no prisoners within ten years (minimum terms are about 20 years). Article 3 requires a real prospect of review (Vinter v UK, 2013; Hutchinson v UK, 2017)." },
  { k: "deathPenalty", group: SENTENCING, label: "Death penalty", unit: "", min: 0, max: 3, step: 1, opts: ["Abolished (as now, since 1965 for murder and 1998 for all crimes)", "For murder of police or prison officers, and terrorist murder", "For all murder", "For murder, rape, child rape and terrorism"], help: "Needs an Act: repealing the 1965 Act alone does not bring the death penalty back (Interpretation Act 1978 s.16). Courts impose it in only some eligible cases, and appeals take years. Research finds no reliable evidence that it deters murder (US National Research Council, 2012); at least 4% of people sentenced to death in the US are likely innocent (Gross and others, 2014)." },
  { k: "dpAppeals", group: SENTENCING, label: "Death penalty appeals", unit: "", min: 0, max: 1, step: 1, opts: ["Full appeals (about ten years before execution)", "Expedited appeals (about two years)"], help: "Faster appeals bring executions forward and cost less, but catch fewer wrongful convictions." },
  { k: "communityShift", group: PENAL, label: "Short prison terms replaced by community orders with unpaid work", unit: "%", min: 0, max: 100, step: 5, help: "Share of sentences under 12 months given as community orders with unpaid work instead. People on community orders reoffend less than similar people given short prison terms (MoJ, 2019)." },
  { k: "upwHours", group: PENAL, label: "Unpaid work (community service) hours", unit: "%", min: -50, max: 5000, step: 10, help: "Change in the hours of unpaid work ordered and done: about 4.6 million hours a year are credited now, so +100% doubles it. No upper limit in the game. Orders today run from 40 to 300 hours (Sentencing Code Schedule 9); averages much above +150% mean amending that cap, and probation needs supervisors for every extra hour." },
  { k: "plLesser", group: PENAL, label: "Penal labour for lesser offences", unit: "", min: 0, max: 3, step: 1, opts: ["As now: about a third of prisoners work", "Compulsory work inside prison (Prison Rules r.31)", "Outdoor labour crews under supervision", "Restrained (chain gang) outdoor crews"], help: "For prisoners serving time for drugs, theft, fraud and public order offences. Compulsory work and supervised outdoor crews are possible under today's Prison Rules. Restraining prisoners as a punishment is not: rule 49 forbids it, and it engages ECHR Article 3 and UN Mandela Rule 47." },
  { k: "plSerious", group: PENAL, label: "Penal labour for serious offences", unit: "", min: 0, max: 3, step: 1, opts: ["As now: about a third of prisoners work", "Compulsory work inside prison (Prison Rules r.31)", "Secure outdoor labour crews", "Restrained labour for the whole sentence, for life with whole-life terms"], help: "For prisoners serving time for violence, sexual offences, robbery and weapons. Secure crews need more guards per prisoner. Lifelong restrained labour needs an Act of Parliament and, while the UK stays in the ECHR, leads to Article 3 judgments in Strasbourg." },
  { k: "plPrivate", group: PENAL, label: "Who the labour works for", unit: "", min: 0, max: 1, step: 1, opts: ["Public works only", "Also hired out to private firms"], help: "ILO Forced Labour Convention 1930 Article 2(2)(c) allows prison labour only under public control and not hired to private firms (unless prisoners consent on near-market terms). Goods made with convict labour are barred from the US market (Tariff Act 1930 s.307), and may be from the EU's under its forced labour regulation from December 2027." },
  { k: "crewWork", group: PENAL, label: "What outdoor crews mostly do", unit: "", min: 0, max: 4, step: 1, opts: WORK.map((w) => w.label), help: "Value of the work depends on the skills it needs. Choose regions on the UK map or in the justice tab; by default crews work near where prisoners are held." },
];
export const JUSTICE_KEYS = Object.keys(JUSTICE_ZERO) as JusticeKey[];
export const HIDDEN_JUSTICE: JusticeKey[] = ["plStatute", "sentStatute", "dpStatute"];
/** How a law's move of a hidden lever reads. */
export const HIDDEN_LABEL: Record<string, string> = { plStatute: "gives restrained and lifelong penal labour a legal basis (clears the Prison Rules hurdle)", dpStatute: "restores the death penalty for the crimes chosen with the death penalty lever", sentStatute: "Parliament sets sentence tariffs: changes reach courts within a year and are not capped by today's maxima" };

// ---------- Parameters ----------
const OMSQ = { source: "Ministry of Justice, Offender management statistics quarterly, July to September 2025: of prisoners serving immediate custodial sentences, 34% violence against the person, 23% sexual offences, 13% drug offences", url: "https://www.gov.uk/government/statistics/offender-management-statistics-quarterly-july-to-september-2025/offender-management-statistics-quarterly-july-to-september-2025" };
const CJS = { source: "Ministry of Justice, Criminal justice statistics quarterly, June 2026: average custodial sentence length 20.5 months (indictable offences 22.8; Crown Court 33.9); 86,700 immediate custodial sentences a year", url: "https://www.gov.uk/government/statistics/criminal-justice-statistics-quarterly-june-2026/criminal-justice-statistics-quarterly-june-2026-html" };
const G1 = "Sentencing and penal labour";
const p = (id: string, label: string, value: number, unit: string, kind: Param["kind"], extra: Partial<Param> = {}): Param => ({ id, group: G1, label, value, unit, kind, step: extra.step ?? (value >= 10 ? 1 : value >= 1 ? 0.1 : 0.01), ...extra });
export const JUSTICE_PARAMS: Param[] = [
  p("jl_sentenced_share", "Share of prisoners who are sentenced (not on remand)", 0.8, "×", "official", { source: "Ministry of Justice, Offender management statistics quarterly, 2025: about 16,600 of 88,000 prisoners on remand", url: OMSQ.url }),
  ...OFFENCES.map((o) => p(`jl_share_${o.id}`, `Share of sentenced prisoners: ${o.label.toLowerCase()}`, o.share, "×", o.shareKind, o.shareKind === "official" ? OMSQ : { note: "Approximate, from the offence tables accompanying the offender management statistics; the eight shares add to one." })),
  ...OFFENCES.map((o) => p(`jl_served_${o.id}`, `Years served on average: ${o.label.toLowerCase()}`, o.served, "years", "assumption", { note: `Derived from average custodial sentence lengths by offence group and release at 40% to 50% of the term. ${CJS.source}.`, url: CJS.url })),
  p("jl_guideline_years", "Years for courts to apply new sentence levels through guidelines", 2, "years", "assumption", { note: "Sentencing Council consultation and the time for guideline changes to feed through; one year if Parliament sets tariffs directly.", step: 1 }),
  p("jl_cap_pct", "Largest rise in average sentences possible within statutory maxima", 100, "%", "assumption", { note: "Average sentences sit well below most maximum penalties (theft 7 years, fraud 10 years). Larger rises need new maxima in an Act.", step: 5 }),
  p("jl_short_pop", "Prisoners serving sentences under 12 months", 6, "k", "assumption", { note: "Around this level after magistrates' powers rose to 12 months; see the offender management statistics.", url: OMSQ.url, step: 0.5 }),
  p("jl_short_adm", "Sentences under 12 months a year", 35, "k", "assumption", { note: CJS.source, url: CJS.url, step: 1 }),
  p("jl_co_reoff", "Fall in proven reoffending: community order instead of a short prison term", 4, "pp", "research", { source: "Eaton and Mews (2019), The impact of short custodial sentences, community orders and suspended sentence orders on reoffending, Ministry of Justice", url: "https://www.gov.uk/government/publications/the-impact-of-short-custodial-sentences-community-orders-and-suspended-sentence-orders-on-reoffending", step: 0.5 }),
  p("jl_co_cost", "Cost of a community order with unpaid work", 4.5, "£k", "assumption", { step: 0.5 }),
  p("upw_hours_base", "Unpaid work hours credited a year", 4.6, "m hours", "official", { source: "Ministry of Justice, Unpaid work management information to June 2026: 1,152,150 hours credited in the quarter", url: "https://www.gov.uk/government/publications/unpaid-work-management-information-update-to-june-2026/unpaid-work-management-information-summary" }),
  p("upw_value", "Value of an hour of unpaid work", 12.71, "£", "assumption", { note: "Valued at the National Living Wage from April 2026. Much community payback is work that would not otherwise be paid for (graffiti, litter, charity sites)." }),
  p("upw_cost_hr", "Supervision cost of an extra hour of unpaid work", 9, "£", "assumption"),
  p("jl_deter", "Fall in crime from 10% longer sentences (deterrence)", 0.5, "%", "research", { source: "Nagin (2013), Deterrence in the twenty-first century, Crime and Justice 42: the certainty of being caught deters; severity adds little at the margin", url: "https://doi.org/10.1086/670398", step: 0.1 }),
  p("jl_deter_fraud", "Fall in fraud from 10% longer sentences", 1.5, "%", "assumption", { note: "White-collar offenders may respond more to severity because they plan; the evidence is thin.", step: 0.1 }),
  p("jl_incap", "Offences prevented by holding one more person for a year", 3, "offences", "assumption", { note: "Estimates range widely; people at the margin of prison commit fewer offences than the average prisoner, and the effect falls as the prison population grows." }),
  p("jl_crime_total", "Police recorded crime a year (excluding fraud)", 6.6, "m", "official", { source: "ONS, Crime in England and Wales, year ending June 2025 (approximate)", url: "https://www.ons.gov.uk/peoplepopulationandcommunity/crimeandjustice/bulletins/crimeinenglandandwales/previousReleases" }),
  p("jl_releases", "Releases from determinate sentences a year", 60, "k", "assumption", { note: "About 15,000 a quarter in the offender management statistics.", url: OMSQ.url, step: 1 }),
  p("jl_reoff_custody", "Prison years per extra reoffender", 0.35, "years", "assumption", { note: "About a third of proven reoffences lead to custody, typically for about a year." }),
  p("jl_long_share", "Share of violent and sexual admissions with sentences of four years or more", 0.25, "×", "assumption"),
  p("jl_long_served", "Years such prisoners serve now", 5, "years", "assumption"),
  p("jl_murder_tariff", "Typical minimum term for murder", 20, "years", "assumption", { note: "Schedule 21 to the Sentencing Act 2020 sets starting points of 15, 25 and 30 years and whole life." }),
  p("dp_murders", "Murder convictions a year", 400, "", "assumption", { note: "Roughly, from ONS Homicide in England and Wales and Ministry of Justice sentencing data.", url: "https://www.ons.gov.uk/peoplepopulationandcommunity/crimeandjustice/articles/homicideinenglandandwales/latest", step: 10 }),
  p("dp_narrow", "Convictions a year for murder of police or prison officers or terrorist murder", 6, "", "assumption", { step: 1 }),
  p("dp_wide", "Convictions a year for rape, child rape and terrorist offences (option 3)", 3000, "", "assumption", { note: "CPS figures put rape convictions at roughly 2,500 to 3,000 a year.", step: 50 }),
  p("dp_impose", "Share of eligible murder cases given a death sentence", 0.25, "×", "assumption", { note: "Where it is available, juries and judges choose it in a minority of eligible cases." }),
  p("dp_impose_wide", "Share of eligible non-murder cases given a death sentence", 0.05, "×", "assumption"),
  p("dp_exec_share", "Share of death sentences carried out after appeals", 0.6, "×", "assumption", { note: "The rest are overturned or commuted. In the US, far fewer are carried out." }),
  p("dp_lag_full", "Years from sentence to execution, full appeals", 10, "years", "assumption", { note: "In the US the average is about 20 years.", step: 1 }),
  p("dp_lag_fast", "Years from sentence to execution, expedited appeals", 2, "years", "assumption", { step: 1 }),
  p("dp_case_cost", "Extra cost of a capital case (trial and appeals)", 1.2, "£m", "assumption", { note: "US state studies find capital cases cost about $1 million to $3 million more than seeking life imprisonment." }),
  p("dp_row_cost", "Extra cost a year of holding someone on death row", 60, "£k", "assumption"),
  p("dp_error", "Share of people sentenced to death who are innocent", 0.04, "×", "research", { source: "Gross, O'Brien, Hu and Kennedy (2014), Rate of false conviction of criminal defendants who are sentenced to death, PNAS 111(20): at least 4.1%", url: "https://doi.org/10.1073/pnas.1306417111" }),
  p("dp_error_fast", "Share of innocent people that expedited appeals fail to catch, against full appeals", 2, "×", "assumption", { step: 0.1 }),
  p("dp_deter", "Murders prevented per execution", 0, "", "research", { source: "National Research Council (2012), Deterrence and the Death Penalty: studies to date are not informative about whether it raises or lowers homicide. Set above zero to test the claim.", url: "https://doi.org/10.17226/13363", step: 0.5 }),
  p("pl_work_now", "Share of sentenced prisoners in work today", 0.35, "×", "assumption", { note: "HM Inspectorate of Prisons reports most prisoners spend long periods locked in cells with little work." , url: "https://www.justiceinspectorates.gov.uk/hmiprisons/" }),
  p("pl_work_comp", "Share working when work is compulsory", 0.8, "×", "assumption", { note: "Limited by workshop places, health and segregation." }),
  p("pl_elig_lesser", "Lesser-offence prisoners safe to send out on crews", 0.6, "×", "assumption"),
  p("pl_elig_lesser_chain", "…with restraints", 0.85, "×", "assumption"),
  p("pl_elig_serious", "Serious-offence prisoners safe to send out on secure crews", 0.3, "×", "assumption"),
  p("pl_elig_serious_chain", "…with restraints", 0.7, "×", "assumption"),
  p("pl_crew_hours", "Hours a crew member works a year", 1400, "hours", "assumption", { step: 50 }),
  p("pl_inside_hours", "Hours a prisoner works inside a year", 900, "hours", "assumption", { step: 50 }),
  p("pl_wage_equiv", "Cost of a paid labourer an hour, to the employer", 19, "£", "assumption"),
  p("pl_crew_prod", "Crew output as a share of a paid labourer's", 0.35, "×", "research", { source: "Forced labour is far less productive than free labour: Gregory and Lazarev (eds., 2003), The Economics of Forced Labor: The Soviet Gulag, Hoover Institution Press. Crews also turn over fast and lack skills; the value here is an assumption.", url: "https://www.hoover.org/research/economics-forced-labor-soviet-gulag" }),
  p("pl_chain_prod", "Productivity of restrained crews against unrestrained", 0.6, "×", "assumption", { note: "Restraints limit movement and the tasks that can be done safely." }),
  p("pl_inside_value", "Value of an hour of work inside prison", 3, "£", "assumption"),
  p("pl_displace", "Share of crew work that replaces paid work (average need)", 0.5, "×", "assumption", { note: "Scaled by region: lower where public spending per head on that kind of work is lower. Hiring out to firms displaces nearly all of it." }),
  p("pl_job_value", "Output of a displaced paid job", 40, "£k", "assumption"),
  p("pl_reabsorb", "Share of displaced workers who find other work", 0.6, "×", "assumption"),
  p("pl_ratio", "Crew members per supervising officer", 6, "", "assumption", { step: 1 }),
  p("pl_ratio_serious", "Secure crew members per officer", 4, "", "assumption", { step: 1 }),
  p("pl_officer_cost", "Cost of a supervising officer", 50, "£k", "assumption", { note: "Band 3 prison officer pay plus on-costs and overtime." }),
  p("pl_kit", "Transport, tools and equipment per crew member a year", 5, "£k", "assumption"),
  p("pl_secure", "Extra security per secure crew member a year", 8, "£k", "assumption", { note: "Secure vehicles, perimeter, tracking." }),
  p("pl_camp", "Camps and travel per crew member sent away from home region", 12, "£k", "assumption"),
  p("pl_workshop", "Workshop running cost per extra prisoner working inside", 3, "£k", "assumption"),
  p("pl_pay", "Prisoner pay a year", 0.6, "£k", "assumption", { note: "About £12 a week, typical of prison wages under PSI 2011-06." }),
  p("pl_work_reoff", "Fall in reoffending among those who work", 1, "pp", "research", { source: "Ministry of Justice Justice Data Lab analyses of prison employment and industries programmes find small reductions", url: "https://www.gov.uk/government/collections/justice-data-lab-pilot-statistics" }),
  p("pl_harsh_reoff", "Rise in reoffending among those in restrained labour", 2, "pp", "research", { source: "Chen and Shapiro (2007), Do harsher prison conditions reduce recidivism? American Law and Economics Review 9(1): harsher conditions do not reduce reoffending and may raise it", url: "https://doi.org/10.1093/aler/ahm006" }),
  p("pl_escape", "Escapes or absconds per 1,000 crew members a year", 15, "", "assumption", { note: "Unrestrained lesser-offence crews; a third of this for secure or restrained crews." }),
  p("pl_hire_rate", "Share of the value firms pay for hired prison labour", 0.6, "×", "assumption"),
  p("pl_private_share", "Share of crews hired out when allowed", 0.5, "×", "assumption"),
  p("pl_comp", "Strasbourg just satisfaction per restrained prisoner a year", 2, "£k", "assumption", { note: "After judgments, while the UK stays in the Convention." }),
  p("pl_legal_cost", "Litigation costs a year for each hurdle in dispute", 20, "£m", "assumption"),
];

// ---------- Paths ----------
export const JUSTICE_PATH_KEYS = ["jlPopDelta", "jlCrimePct", "jlCrimePrevented", "jlCommunity", "jlUpwHours", "jlUpwValue",
  "plInside", "plCrew", "plCrewRestrained", "plHours", "plValue", "plCrewValue", "plAdditional", "plSaved", "plDisplacedJobs", "plRevenue",
  "plSupervisors", "plCostRun", "plCostLegal", "jlCostCommunity", "plEscapes", "plSupport", "plBlocked",
  "plStatuteOn", "sentStatuteOn", "plChainsOn", "plLifeOn", "plPrivateOn", "plOutdoorOn", "wholeLifeOn", "sentAvgPct", "sentFraudPct", "dpOn", "dpStatuteOn", "dpSentenced", "dpExecuted", "dpRow", "dpWrongful", "dpCost"] as const;
export type JusticePaths = Record<(typeof JUSTICE_PATH_KEYS)[number], number[]>;
export const emptyJusticePaths = (): JusticePaths => Object.fromEntries(JUSTICE_PATH_KEYS.map((k) => [k, [] as number[]])) as unknown as JusticePaths;

const ramp = (since: number, years: number) => (since < 0 ? 0 : Math.min(1, (since + 1) / Math.max(1, years)));
const opt = (v: number) => Math.round(v);

/** Regional shares of crews: the player's choice, or where prisoners are (population) by default. */
export function crewShares(crews?: Record<string, number>): Record<string, number> {
  const w = REGIONS.map((r) => Math.max(0, crews?.[r.code] ?? 0)), tot = w.reduce((a, b) => a + b, 0);
  return Object.fromEntries(REGIONS.map((r, i) => [r.code, tot > 0 ? w[i] / tot : r.pop / POP_TOT]));
}
/** Where crews go, in words: the regions with the largest shares. */
export const crewText = (crews?: Record<string, number>) => { if (!crews) return "near where prisoners are held"; const sh = crewShares(crews);
  return REGIONS.filter((r) => sh[r.code] >= 0.005).sort((a, b) => sh[b.code] - sh[a.code]).map((r) => `${r.name} ${Math.round(sh[r.code] * 100)}%`).join(", ") || "nowhere"; };
/** Need for a kind of work in a region: national average spending per head over the region's (above 1 = more need). */
export const needOf = (code: string, work: number) => { const r = REGIONS.find((x) => x.code === code); const f = WORK[work]?.need ?? "transport"; return r ? avgOf(f) / r[f] : 1; };

export type JState = { reoff: number[]; dp: number[]; dpExecCum: number; dpWrongCum: number };
export const newJState = (): JState => ({ reoff: [], dp: [], dpExecCum: 0, dpWrongCum: 0 });

/**
 * One year of the justice model. `a` is 1 once the policy is on, `s` years since it started (−1 before);
 * `pop` is the prison population before these levers; `echr` is the ECHR option in force (3 = left).
 * Returns the change in the prison population and labour supply, and additions to the legal and diplomatic indices.
 */
export function justiceStep(X: JusticeLevers, P: ParamValues, a: number, s: number, pop: number, echr: number, st: JState, out: JusticePaths) {
  const v = (k: JusticeKey) => a * (X[k] ?? 0);
  const sentStat = v("sentStatute") > 0.5 ? 1 : 0, plStat = v("plStatute") > 0.5 ? 1 : 0;
  const courts = ramp(s, sentStat ? 1 : P.jl_guideline_years);
  const k = s + 1; // years of the new regime by the end of this year
  const sentenced = pop * P.jl_sentenced_share;

  // ---- Sentence lengths by offence group ----
  let dPop = 0, avg = 0, deterPct = 0;
  const cap = sentStat ? Infinity : P.jl_cap_pct / 100;
  for (const o of OFFENCES) {
    const m = Math.min(cap, (1 + v("sentAll") / 100) * (1 + v(o.k) / 100) - 1) * courts;
    const D = P[`jl_served_${o.id}`], share = P[`jl_share_${o.id}`], adm = (sentenced * share) / D;
    if (a && k > 0) dPop += adm * (Math.min(k, D * (1 + m)) - Math.min(k, D));
    avg += share * m;
    deterPct += (o.id === "fraud" ? P.jl_deter_fraud * share : P.jl_deter * share) * m * 10;
  }
  // Whole-life terms: extra years start when people would otherwise be released
  const wl = opt(v("wholeLife"));
  const D = (id: OffenceId) => P[`jl_served_${id}`], admOf = (id: OffenceId) => (sentenced * P[`jl_share_${id}`]) / D(id);
  if (wl === 2 && k > 0) dPop += (admOf("violence") + admOf("sexual")) * P.jl_long_share * Math.max(0, k - P.jl_long_served);
  if (wl >= 1 && k > 0) dPop += 0.55 * Math.max(0, k - P.jl_murder_tariff); // about 550 murder sentences a year (thousands)

  // ---- Death penalty ----
  const dp = opt(v("deathPenalty")), dpStat = v("dpStatute") > 0.5 ? 1 : 0, fast = opt(v("dpAppeals"));
  const inConv = echr < 3;
  const sentencedDeath = dp && dpStat && a && s >= 1 ? (dp === 1 ? P.dp_narrow * P.dp_impose : dp === 2 ? P.dp_murders * P.dp_impose : P.dp_murders * P.dp_impose + P.dp_wide * P.dp_impose_wide) / 1000 : 0; // thousands a year, from a year after the Act
  st.dp.push(sentencedDeath);
  const lag = fast ? P.dp_lag_fast : P.dp_lag_full;
  const ruleBlock = inConv ? 0.9 : 0; // Strasbourg Rule 39 measures stop most executions while the UK is in the Convention
  const executed = st.dp.length > lag ? st.dp[st.dp.length - 1 - lag] * P.dp_exec_share * (1 - ruleBlock) : 0;
  st.dpExecCum += executed;
  const row = st.dp.reduce((x, y) => x + y, 0) - st.dpExecCum / Math.max(0.01, P.dp_exec_share) * 1; // awaiting execution or appeal (thousands)
  const wrongful = executed * P.dp_error * (fast ? P.dp_error_fast : 1) * 0.5; // half of the innocent are caught on appeal under full appeals
  st.dpWrongCum += wrongful;
  dPop -= st.dpExecCum; // executed prisoners would otherwise have been serving life

  // ---- Community orders instead of short prison terms; unpaid work ----
  const shift = v("communityShift") / 100 * ramp(s, 1);
  dPop -= shift * P.jl_short_pop;
  const community = shift * P.jl_short_adm;
  const upwHours = P.upw_hours_base * (1 + v("upwHours") / 100) + community * 0.12; // ~120 hours an order (millions)

  // ---- Penal labour ----
  const les = opt(v("plLesser")), ser = opt(v("plSerious")), priv = opt(v("plPrivate")), work = opt(X.crewWork ?? 0);
  const lesserShare = OFFENCES.filter((o) => !o.serious).reduce((x, o) => x + P[`jl_share_${o.id}`], 0);
  const sentencedNow = sentenced + dPop;
  const lesserPop = sentencedNow * lesserShare, seriousPop = sentencedNow * (1 - lesserShare);
  // Restraint as punishment needs an Act (Prison Rules r.49 forbids it); without one, courts quash most of it
  const chainBlock = plStat ? 0 : 0.85;
  const staff = ramp(s, 2); // officers to recruit and train
  const split = (o: number, pool: number, elig: number, eligChain: number) => {
    const crewShare = o === 2 ? elig : o === 3 ? eligChain * (1 - chainBlock) : 0;
    const crew = pool * crewShare * staff;
    const insideShare = o === 0 ? P.pl_work_now : P.pl_work_comp;
    const inside = (pool - crew) * insideShare;
    return { crew, inside, restrained: o === 3 ? crew : 0 };
  };
  const L1 = split(les, lesserPop, P.pl_elig_lesser, P.pl_elig_lesser_chain), S1 = split(ser, seriousPop, P.pl_elig_serious, P.pl_elig_serious_chain);
  const crew = L1.crew + S1.crew, inside = L1.inside + S1.inside, restrained = L1.restrained + S1.restrained;
  const hours = (crew * P.pl_crew_hours + inside * P.pl_inside_hours) / 1000; // millions of hours
  const prodCrew = P.pl_crew_prod * (WORK[work]?.value ?? 1);
  const crewValue = ((crew - restrained) + restrained * P.pl_chain_prod) * P.pl_crew_hours * P.pl_wage_equiv * prodCrew / 1e6; // £bn (k × hours × £)
  const insideValue = inside * P.pl_inside_hours * P.pl_inside_value / 1e6;
  // Displacement depends on where crews go: work in places with less spending per head is more often additional
  const sh = crewShares(X.crews);
  const needW = REGIONS.reduce((x, r) => x + sh[r.code] * Math.min(2, needOf(r.code, work)), 0);
  const privShare = priv ? P.pl_private_share : 0;
  const dispPublic = Math.max(0.1, Math.min(0.95, P.pl_displace / Math.max(0.5, needW)));
  const disp = (1 - privShare) * dispPublic + privShare * 0.9;
  const value = crewValue + insideValue;
  const displaced = crewValue * disp; // £bn of paid work replaced
  const saved = crewValue * (1 - privShare) * dispPublic; // public works the state no longer buys
  const revenue = crewValue * privShare * P.pl_hire_rate;
  const displacedJobs = (displaced * 1e6) / P.pl_job_value / 1000; // thousands
  // Moving crews away from where prisoners are held: camps and travel
  const away = REGIONS.reduce((x, r) => x + Math.max(0, sh[r.code] - r.pop / POP_TOT), 0);
  const secure = S1.crew;
  const supervisors = (L1.crew / (P.pl_ratio * (les === 3 ? 1.5 : 1)) + S1.crew / (P.pl_ratio_serious * (ser === 3 ? 1.5 : 1)));
  const extraInside = Math.max(0, inside - (sentencedNow - crew) * P.pl_work_now);
  const run = (supervisors * P.pl_officer_cost + crew * P.pl_kit + secure * P.pl_secure + crew * away * P.pl_camp + extraInside * P.pl_workshop + (crew + extraInside) * P.pl_pay) / 1000; // £bn

  // ---- Legal hurdles in dispute ----
  const outdoor = les >= 2 || ser >= 2 ? 1 : 0, chains = restrained > 0 || les === 3 || ser === 3 ? 1 : 0, life = ser === 3 ? 1 : 0;
  const inEchr = echr < 3;
  let disputes = 0;
  if (chains && !plStat) disputes++;
  if (chains && inEchr) disputes++;
  if (life && !plStat) disputes++;
  if (priv) disputes++;
  if (avg * 100 > P.jl_cap_pct * 0.9 && !sentStat) disputes++;
  if (dp && (!dpStat || inConv)) disputes++;
  const comp = inEchr && s >= 3 ? restrained * P.pl_comp / 1000 : 0; // Strasbourg judgments take about three years
  const legal = disputes * P.pl_legal_cost / 1000 + comp;

  // ---- Reoffending (feeds the prison population two years on) ----
  const releases = P.jl_releases * a;
  const workShare = sentencedNow > 0 ? (crew + inside) / sentencedNow - P.pl_work_now : 0;
  const reoffPp = -workShare * P.pl_work_reoff + (restrained / Math.max(1, sentencedNow)) * P.pl_harsh_reoff - (community > 0 ? (community / Math.max(1, releases)) * P.jl_co_reoff : 0);
  st.reoff.push(releases * reoffPp / 100); // thousands of extra reoffenders this year
  const lagged = st.reoff.length >= 3 ? st.reoff[st.reoff.length - 3] : 0;
  dPop += lagged * P.jl_reoff_custody * 2; // custody years accumulate over about two years

  // ---- Crime ----
  const prevented = dPop * P.jl_incap + executed * P.dp_deter; // thousands of offences
  const crimePct = -deterPct - (prevented / (P.jl_crime_total * 1000)) * 100;

  // ---- Public reaction (0 to 100, 50 = no change): a game mechanic, not polling ----
  const support = Math.max(0, Math.min(100, 50 + Math.max(-10, Math.min(12, avg * 25)) + (les >= 1 || ser >= 1 ? 8 : 0) + (outdoor ? 4 : 0) - (chains ? 6 : 0) - (life ? 4 : 0) - (priv ? 8 : 0) - shift * 5 + (v("sentFraud") > 0 ? 3 : 0) + Math.min(4, v("upwHours") / 25) + (dp ? [0, 3, 1, -2][dp] : 0)));

  const push = (key: keyof JusticePaths, x: number) => out[key].push(x);
  push("jlPopDelta", dPop); push("jlCrimePct", crimePct); push("jlCrimePrevented", prevented); push("jlCommunity", community);
  push("jlUpwHours", upwHours); push("jlUpwValue", upwHours * P.upw_value / 1000);
  push("plInside", inside); push("plCrew", crew); push("plCrewRestrained", restrained); push("plHours", hours); push("plValue", value); push("plCrewValue", crewValue);
  push("plAdditional", value - displaced); push("plSaved", saved); push("plDisplacedJobs", displacedJobs); push("plRevenue", revenue);
  push("plSupervisors", supervisors); push("plCostRun", run); push("plCostLegal", legal);
  push("jlCostCommunity", (community * P.jl_co_cost + Math.max(0, upwHours - P.upw_hours_base) * P.upw_cost_hr) / 1000);
  push("plEscapes", (L1.crew - L1.restrained + (S1.crew + restrained) / 3) * P.pl_escape);
  push("plSupport", support); push("plBlocked", disputes);
  push("plStatuteOn", plStat); push("sentStatuteOn", sentStat); push("plChainsOn", chains); push("plLifeOn", life); push("plPrivateOn", priv); push("plOutdoorOn", outdoor);
  push("dpOn", dp); push("dpStatuteOn", dpStat); push("dpSentenced", sentencedDeath * 1000); push("dpExecuted", st.dpExecCum * 1000); push("dpRow", Math.max(0, row) * 1000);
  push("dpWrongful", st.dpWrongCum * 1000); push("dpCost", (sentencedDeath * 1000 * P.dp_case_cost + Math.max(0, row) * P.dp_row_cost) / 1000);
  push("wholeLifeOn", wl); push("sentAvgPct", avg * 100); push("sentFraudPct", Math.min(cap, (1 + v("sentAll") / 100) * (1 + v("sentFraud") / 100) - 1) * courts * 100);

  const risk = (chains ? (plStat ? 1 : 2.5) + (inEchr ? 1.5 : 0.5) : 0) + (life ? (inEchr ? 1.5 : 0.5) : 0) + (priv ? 1 : 0) + (wl === 2 && inEchr ? 0.5 : 0) + (avg * 100 > P.jl_cap_pct * 0.9 && !sentStat ? 1 : 0) + (dp ? (inConv ? 3 : 1) : 0);
  const diplo = (chains ? (inEchr ? 2 : 1.5) : 0) + (life ? 1 : 0) + (priv ? 1.5 : 0) + (dp ? (dp === 3 ? 3.5 : 2.5) : 0);
  return { dPop, dLabour: -displacedJobs * (1 - P.pl_reabsorb), risk, diplo };
}

// ---------- Money channels (differences between scenario and baseline paths, £bn in today's prices) ----------
type Ch = { id: string; label: string; v: number[] };
export function justiceSpend(S: JusticePaths, SB: JusticePaths, price: (t: number) => number, P: ParamValues): Ch[] {
  const d = (k: keyof JusticePaths, f = 1) => S[k].map((x, t) => (x - SB[k][t]) * f * price(t));
  return [
    { id: "plRun", label: "Penal labour: supervision, transport, security, camps, workshops and prisoner pay", v: d("plCostRun") },
    { id: "plLegal", label: "Penal labour and sentencing: litigation and Strasbourg awards", v: d("plCostLegal") },
    { id: "plSaved", label: "Public works done by penal labour instead of paid contractors", v: d("plSaved", -1) },
    { id: "dpCost", label: "Death penalty: capital trials, appeals and death row", v: d("dpCost") },
    { id: "jlCommunity", label: "Community orders and unpaid work supervision", v: d("jlCostCommunity") },
    { id: "plDisplaced", label: "Benefits for workers displaced by penal labour", v: S.plDisplacedJobs.map((x, t) => (x - SB.plDisplacedJobs[t]) * (1 - P.pl_reabsorb) * P.inactive_benefit / 1000 * price(t)) },
  ];
}
export const justiceReceipts = (S: JusticePaths, SB: JusticePaths, price: (t: number) => number): Ch[] =>
  [{ id: "plHire", label: "Fees from firms hiring prison labour", v: S.plRevenue.map((x, t) => (x - SB.plRevenue[t]) * price(t)) }];

// ---------- Events and scorecard ----------
type Ev = { t: number; tone: "good" | "bad" | "info"; area: string; text: string };
export function justiceEvents(S: JusticePaths, SB: JusticePaths, years: string[], echr: number[]): Ev[] {
  const ev: Ev[] = [], n = years.length;
  const first = (f: (t: number) => boolean) => [...Array(n).keys()].find(f) ?? -1;
  const tChain = first((t) => S.plChainsOn[t] - SB.plChainsOn[t] > 0.5);
  if (tChain >= 0) {
    const stat = S.plStatuteOn[tChain] > 0.5, inE = Math.round(echr[tChain]) < 3;
    if (!stat) ev.push({ t: tChain, tone: "bad", area: "Justice", text: "Restrained crews are challenged by judicial review. Prison Rules 1999 rule 49 allows restraints only for safe custody, never as a punishment, and the Prison Act 1952 gives no power to change that by rules alone. Courts quash most of the scheme. An Act of Parliament (the Penal Labour Act template) would give it a legal basis." });
    else ev.push({ t: tChain, tone: "info", area: "Justice", text: `Restrained crews start under the Penal Labour Act. ${inE ? "Because it is an Act, UK courts can only declare it incompatible with Article 3 (Human Rights Act s.4); the scheme continues." : "With the UK outside the ECHR, domestic courts can only read the Act narrowly."}` });
    if (inE) ev.push({ t: Math.min(n - 1, tChain + 3), tone: "bad", area: "Law", text: "The European Court of Human Rights finds that restraining prisoners at work in public is degrading treatment under Article 3. The UK must pay just satisfaction and the Committee of Ministers supervises compliance, as it did for over a decade on prisoner voting (Hirst v UK)." });
    ev.push({ t: tChain, tone: "bad", area: "Diplomacy", text: "The UN Committee Against Torture and the Council of Europe's anti-torture committee (CPT) criticise the scheme. UN Mandela Rule 47 prohibits chains and irons, and Rule 97 says prison labour must not be afflictive." });
  }
  const tLife = first((t) => S.plLifeOn[t] - SB.plLifeOn[t] > 0.5);
  if (tLife >= 0) ev.push({ t: tLife, tone: "bad", area: "Law", text: `Lifelong restrained labour ${S.plStatuteOn[tLife] > 0.5 ? "begins under the Penal Labour Act" : "has no legal basis and is struck down: it needs an Act"}. Whole-life terms are compatible with Article 3 only with a real prospect of review (Vinter v UK, 2013; Hutchinson v UK, 2017); combined with hard labour, a challenge is near certain while the UK stays in the Convention.` });
  const tPriv = first((t) => S.plPrivateOn[t] - SB.plPrivateOn[t] > 0.5);
  if (tPriv >= 0) {
    ev.push({ t: tPriv, tone: "bad", area: "Trade", text: "Hiring prisoners out to firms breaches ILO Convention 29, Article 2(2)(c), unless they consent and work on near-market terms. The ILO's Committee of Experts opens a case. Exporters using the labour lose access to the US market (Tariff Act 1930 s.307) and may lose the EU's under its forced labour regulation from December 2027." });
    ev.push({ t: Math.min(n - 1, tPriv + 1), tone: "info", area: "Law", text: "The UK can denounce ILO Convention 29 only in the year after each ten-year period since it came into force: the next window opens on 1 May 2032. Its 2014 Protocol, which the UK ratified in 2016, adds duties on supply chains." });
  }
  const tOut = first((t) => S.plOutdoorOn[t] - SB.plOutdoorOn[t] > 0.5);
  if (tOut >= 0) {
    ev.push({ t: tOut, tone: "info", area: "Justice", text: `Outdoor labour crews start: about ${Math.round(S.plCrew[Math.min(n - 1, tOut + 1)] * 1000).toLocaleString()} prisoners at work by the second year, with ${Math.round(S.plSupervisors[Math.min(n - 1, tOut + 1)] * 1000).toLocaleString()} officers supervising. Work in the ordinary course of detention is allowed by ECHR Article 4(3)(a) (Stummer v Austria, 2011).` });
    const esc = S.plEscapes[Math.min(n - 1, tOut + 1)];
    if (esc >= 20) ev.push({ t: Math.min(n - 1, tOut + 1), tone: "bad", area: "Justice", text: `About ${Math.round(esc)} prisoners abscond from crews a year. Each case is national news; ministers come under pressure to tighten eligibility.` });
  }
  const tDp = first((t) => S.dpOn[t] - SB.dpOn[t] > 0.5);
  if (tDp >= 0) {
    if (S.dpStatuteOn[tDp] < 0.5) ev.push({ t: tDp, tone: "info", area: "Justice", text: "The death penalty cannot be imposed without an Act: the Murder (Abolition of Death Penalty) Act 1965 and the Crime and Disorder Act 1998 s.36 abolished it, and repealing them does not revive it. Pass the Capital Punishment Act template." });
    else {
      ev.push({ t: tDp, tone: "bad", area: "Diplomacy", text: `The UK restores the death penalty. ${Math.round(echr[tDp]) < 3 ? "Inside the ECHR this breaches Protocols 6 and 13, which allow no exceptions; Strasbourg's Rule 39 measures halt executions." : "Outside the ECHR, Protocols 6 and 13 no longer bind it, but the Second Optional Protocol to the ICCPR (ratified 1999) has no withdrawal clause, and the UN Human Rights Committee holds it cannot be denounced."} Every Council of Europe state has abolished it; continued membership would be in doubt.` });
      ev.push({ t: tDp, tone: "bad", area: "Security", text: "EU states and most others refuse to extradite suspects facing a possible death sentence without assurances (EU Charter Article 19(2); Soering v UK, 1989). Cross-border cases, including terrorism, become harder to bring to trial." });
      const tE = first((t) => S.dpExecuted[t] - SB.dpExecuted[t] >= 1);
      if (tE >= 0) ev.push({ t: tE, tone: "info", area: "Justice", text: "The first execution in Britain since 1964. Each one is followed by appeals for clemency, protests and foreign condemnation. Past wrongful executions (Timothy Evans, Derek Bentley) were part of why Parliament abolished it." });
      else ev.push({ t: Math.min(n - 1, tDp + 1), tone: "info", area: "Justice", text: "Death sentences are passed, but with full appeals nobody is executed for years; people wait on death row at extra cost." });
    }
  }
  const tWl = first((t) => S.wholeLifeOn[t] - SB.wholeLifeOn[t] > 0.5);
  if (tWl >= 0) ev.push({ t: tWl, tone: "info", area: "Justice", text: "Whole-life terms widen. They add no prisoners within ten years, because the extra years start after current minimum terms end, but they commit future governments to thousands more places and the cost of caring for old prisoners." });
  const tFraud = first((t) => S.sentFraudPct[t] - SB.sentFraudPct[t] >= 50);
  if (tFraud >= 0) ev.push({ t: tFraud, tone: "info", area: "Justice", text: "Fraud and white-collar sentences rise sharply. Few fraudsters are prosecuted (fraud is about 40% of all crime but under 1% of police resources go to it), so the chance of being caught limits the deterrent effect." });
  const tStat = first((t) => S.sentStatuteOn[t] - SB.sentStatuteOn[t] > 0.5);
  if (tStat >= 0) ev.push({ t: tStat, tone: "info", area: "Law", text: "Parliament sets sentence levels directly. The Sentencing Council's guidelines no longer bind courts on those offences, so changes take effect within a year, but sentencing becomes more political and less consistent between courts." });
  const dJobs = S.plDisplacedJobs.map((x, t) => x - SB.plDisplacedJobs[t]), tJ = dJobs.findIndex((x) => x >= 5);
  if (tJ >= 0) ev.push({ t: tJ, tone: "bad", area: "Economy", text: `Penal labour replaces about ${Math.round(dJobs[tJ])}k paid jobs, mainly labourers and groundworkers. Construction unions and contractors object.` });
  return ev;
}

type Sc = { area: string; label: string; unit: string; base: number; scen: number; higherIsBetter: boolean | null };
export const justiceScores = (S: JusticePaths, SB: JusticePaths, T: number): Sc[] => [
  { area: "Justice", label: "Crime vs baseline (sentencing and penal labour)", unit: "% vs baseline", base: 0, scen: S.jlCrimePct[T] - SB.jlCrimePct[T], higherIsBetter: false },
  { area: "Justice", label: "Prisoners in work (inside and on crews)", unit: "k", base: SB.plInside[T] + SB.plCrew[T], scen: S.plInside[T] + S.plCrew[T], higherIsBetter: null },
  { area: "Justice", label: "Value of prison and community labour a year", unit: "£bn", base: SB.plValue[T] + SB.jlUpwValue[T], scen: S.plValue[T] + S.jlUpwValue[T], higherIsBetter: true },
  { area: "Justice", label: "Paid jobs displaced by penal labour", unit: "k", base: SB.plDisplacedJobs[T], scen: S.plDisplacedJobs[T], higherIsBetter: false },
  { area: "Justice", label: "Executions (cumulative)", unit: "", base: SB.dpExecuted[T], scen: S.dpExecuted[T], higherIsBetter: null },
  { area: "Justice", label: "Innocent people executed (expected, cumulative)", unit: "", base: SB.dpWrongful[T], scen: S.dpWrongful[T], higherIsBetter: false },
];
