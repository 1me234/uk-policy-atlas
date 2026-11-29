// Spending in detail: every big budget broken into the subsections it is actually spent on, each with a baseline
// and the specific outcomes it drives. Money targeted at one subsection moves only that subsection's outcomes:
// £1bn for children's speech and language therapy shortens children's community waits, it does not shorten the
// hospital waiting list. A change to a whole-area lever (say "NHS England budget") is spread across that area's
// day-to-day subsections in proportion to what each spends today, so it moves every outcome a little.
//
// Baselines are £bn a year in 2026-27 prices. Where an official table gives the split it is used (PESA 2025,
// MoD Defence Equipment Plan 2023 tables and Departmental Resources 2025, DHSC and NHS England statements, DfE
// and DWP outturn). Where it does not, the split is a stated assumption, and every figure can be checked against
// its note. Effects are per £1bn a year of real-terms change and are mostly assumptions, stated so they can be
// challenged.
//
// Effects come in three shapes:
//   level  the outcome moves with spending in that year (more officers while the money lasts);
//   flow   each year's spending works down (or adds to) a stock, so effects accumulate (backlogs, waiting lists);
//   build  capital spending builds something that arrives after a lag and stays (ships, beds, flood defences).
// "eq:" targets feed outcomes the main model already has (the hospital waiting list, delayed discharges, teachers,
// police officers, child and pensioner poverty, prisoners, temporary accommodation, council reserves, high-needs
// deficits, labour supply, NHS productivity and diplomatic friction). They count only money targeted at a
// subsection, because the whole-area levers already drive those outcomes through the main model.
import type { ParamKind } from "./params";

export type Cls = "res" | "cap" | "wel"; // day-to-day, capital, welfare (sets the fiscal multiplier)
export type Mode = "level" | "flow" | "build";
export type Fx = { m: string; per: number; lag?: number; ramp?: number; mode?: Mode; norm?: boolean };
export type Sub = { id: string; area: string; label: string; base: number; cls: Cls; kind: ParamKind; source?: string; url?: string; note?: string; fx: Fx[]; residual?: boolean; max?: number };
export type SubArea = { id: string; label: string; total: number; lever?: string; pct?: boolean; spread?: "res" | "wel" | "all" | "none"; cls?: Partial<Record<Cls, number>>; barnett: number; note?: string; source?: string };
export type Metric = { id: string; group: string; label: string; unit: string; base: number; higher: boolean | null; kind: ParamKind; source?: string; url?: string; note?: string; drift?: number; min?: number; max?: number; dp?: number };

const PESA = { source: "HM Treasury, PESA 2025, Tables 1.16 and 1.17 (spending plans 2026-27)", url: "https://www.gov.uk/government/statistics/public-expenditure-statistical-analyses-2025" };
const EP23 = { source: "MoD, Defence Equipment Plan 2023 to 2033, supplementary data tables, Table 8 (planned spending by operating centre, 2026-27)", url: "https://www.gov.uk/government/publications/the-defence-equipment-plan-2023" };
const MODRES = { source: "MoD, Departmental resources 2025, Table 3 (spending by commodity block, 2024-25)", url: "https://www.gov.uk/government/statistics/defence-departmental-resources-2025" };
const A = "assumption" as const, O = "official" as const, R = "research" as const;

export const AREAS: SubArea[] = [
  { id: "nhs", label: "NHS England (day-to-day)", total: 204.9, lever: "nhs", spread: "res", barnett: 1, source: "HM Treasury, PESA 2025, Table G.1: NHS England resource DEL 2026-27, £204.9bn" },
  { id: "nhscap", label: "NHS buildings, equipment and IT (capital)", total: 14.0, spread: "none", barnett: 1, ...PESA },
  { id: "defence", label: "Defence", total: 65.5, lever: "defence", spread: "all", barnett: 0, source: "PESA 2025: MoD resource £39.6bn plus capital £25.9bn in 2026-27" },
  { id: "schools", label: "Schools (core budget)", total: 65.3, lever: "schools", spread: "res", barnett: 1, source: "DfE, core schools budget 2025-26" },
  { id: "schcap", label: "School buildings and places (capital)", total: 8.25, spread: "none", barnett: 1, ...PESA },
  { id: "skills", label: "Colleges, skills and universities", total: 13.5, spread: "none", barnett: 1, note: "No whole-area lever: change these directly." },
  { id: "home", label: "Policing and the Home Office", total: 20.9, lever: "dHO", pct: true, spread: "res", barnett: 0.4, ...PESA },
  { id: "justice", label: "Prisons, courts and probation", total: 12.6, lever: "dMoJ", pct: true, spread: "res", barnett: 0.6, ...PESA },
  { id: "transport", label: "Transport", total: 25.1, lever: "dDfT", pct: true, spread: "res", cls: { res: 8.1, cap: 17.0 }, barnett: 0.7, source: "PESA 2025: DfT resource £8.1bn and capital £17.0bn excluding HS2 (HS2 is under Major projects)" },
  { id: "councils", label: "Councils and social care (England)", total: 69.0, lever: "councils", spread: "none", barnett: 1, source: "MHCLG, core spending power 2025-26 (about £69bn)", note: "The council core grant lever only eases council budgets (it fills existing gaps). Target the money below to buy specific services." },
  { id: "welfare", label: "Welfare in detail", total: 58.6, lever: "welfare", spread: "wel", barnett: 0, note: "The Universal Credit, state pension and health benefit levers stay as they are; these are the other benefits. A change to 'Other welfare' is spread across them." },
  { id: "fcdo", label: "Foreign affairs and aid", total: 6.6, lever: "dFCDO", pct: true, spread: "res", barnett: 0, ...PESA },
  { id: "energy", label: "Energy and net zero", total: 8.3, lever: "dDESNZ", pct: true, spread: "res", cls: { res: 2.0 }, barnett: 0.1, source: "PESA 2025: DESNZ resource £2.0bn and capital £8.0bn excluding Sizewell C (a major project)" },
  { id: "science", label: "Science, research and digital", total: 15.9, lever: "dDSIT", pct: true, spread: "res", barnett: 0, source: "PESA 2025: DSIT resource £0.8bn and capital £15.1bn" },
  { id: "environment", label: "Environment, farming and floods", total: 6.2, lever: "dDEFRA", pct: true, spread: "res", cls: { res: 4.8 }, barnett: 0.9, ...PESA },
  { id: "culture", label: "Culture, media and sport", total: 1.6, lever: "dDCMS", pct: true, spread: "res", barnett: 0.7, ...PESA },
];

// Shorthand for effects
const lv = (m: string, per: number, ramp = 1, lag = 0): Fx => ({ m, per, ramp, lag });
const fl = (m: string, per: number, ramp = 1, lag = 0): Fx => ({ m, per, ramp, lag, mode: "flow" });
const bd = (m: string, per: number, lag = 0): Fx => ({ m, per, lag, mode: "build" });
const nhsEq = (w: number, ramp = 1, lag = 0): Fx => ({ m: "eq:nhs", per: w, ramp, lag, norm: true });
// Healthy life-years bought per £1bn a year, from a cost per QALY in £k (marginal NHS spending buys a QALY for
// roughly £10k to £15k: Martin, Lomas, Claxton and others, 2021; public health for about £4k).
const qaly = (costK: number, ramp = 1, lag = 0): Fx => lv("qaly", 1e6 / costK / 1000, ramp, lag);

const S = (area: string, id: string, label: string, base: number, cls: Cls, kind: ParamKind, fx: Fx[], extra: Partial<Sub> = {}): Sub => ({ id, area, label, base, cls, kind, fx, ...extra });

export const SUBS: Sub[] = [
  // ---------- NHS England, day-to-day ----------
  S("nhs", "nhs_elective", "Planned hospital care: operations, outpatients, tests", 28, "res", A, [nhsEq(3), lv("cancer62", 0.8), lv("diag6", -1.5), qaly(15)], { note: "The part of hospital budgets that does elective work: about 14% of NHS England spending on the King's Fund and Nuffield Trust shares. This is what shortens the 18-week waiting list." }),
  S("nhs", "nhs_emergency", "Urgent and emergency hospital care: A&E and emergency admissions", 0, "res", A, [nhsEq(0.5), lv("ae4h", 0.9), lv("amb2", -0.8), qaly(15)], { residual: true, note: "What is left of NHS England's budget after the other lines: emergency, acute medical and general hospital running costs." }),
  S("nhs", "nhs_maternity", "Maternity and newborn care", 4, "res", A, [lv("maternity", -5, 3), qaly(12)]),
  S("nhs", "nhs_spec", "Specialised services: cancer, transplants, rare diseases, specialist drugs", 28, "res", R, [nhsEq(1), lv("cancer62", 0.5), qaly(30)], { source: "NHS England, specialised commissioning budget (about £26bn in 2024-25), grown with NHS England's budget" }),
  S("nhs", "nhs_mh", "Mental health services", 16.3, "res", O, [fl("mhWait", -0.1, 2), lv("ae4h", 0.2), lv("eq:labourK", 8, 3, 1), qaly(12)], { source: "DHSC written statement HCWS562 (27 March 2025): £15.6bn forecast for 2025-26, grown with NHS England's budget", url: "https://questions-statements.parliament.uk/written-statements/detail/2025-03-27/hcws562", note: "Excludes prescribing, continuing care and training, as in the Mental Health Investment Standard." }),
  S("nhs", "nhs_gp", "General practice (GP surgeries)", 14, "res", R, [lv("gpAppts", 1.6, 2), lv("ae4h", 0.2), nhsEq(0.3), qaly(12)], { source: "NHS England primary medical care allocations and the Additional Roles scheme, about £13bn to £14bn" }),
  S("nhs", "nhs_rx", "Prescribing in primary care (medicines from GPs)", 11, "res", R, [qaly(20)], { source: "NHSBSA, Prescription cost analysis England 2024-25 (about £10.5bn to £11bn)", note: "Buys medicines NICE has approved; it adds health but not appointments." }),
  S("nhs", "nhs_hospdrugs", "Hospital medicines (outside specialised services)", 6, "res", A, [qaly(25)]),
  S("nhs", "nhs_commAdult", "Community nursing, intermediate care and virtual wards", 9, "res", A, [fl("commAdult", -35, 2), lv("eq:beds", 800, 2), lv("ae4h", 0.4), nhsEq(0.3), qaly(13)], { note: "Community health services cost about £14bn to £15bn in all; this split between adults and children is an assumption." }),
  S("nhs", "nhs_commChild", "Children's community health: paediatrics, speech and language therapy, children's therapies", 3, "res", A, [fl("commChild", -40, 3), qaly(13)], { note: "Children's speech and language therapy is here. It shortens children's community waits but does not touch the hospital waiting list. The workforce is small, so extra money takes about three years to work fully. £1bn a year clears about 40,000 children's waits a year once it does." }),
  S("nhs", "nhs_commTherapy", "Adult therapies: physiotherapy, occupational therapy, speech therapy, rehabilitation", 2.5, "res", A, [fl("commAdult", -25, 2), lv("eq:beds", 300, 2), lv("eq:labourK", 5, 2), qaly(13)]),
  S("nhs", "nhs_dental", "NHS dentistry", 3.3, "res", O, [lv("dental", 2.2, 3), qaly(30)], { source: "NHS England, dental contract budget (about £3.1bn to £3.3bn)", note: "Dentists' willingness to do NHS work limits how fast money turns into patients seen." }),
  S("nhs", "nhs_pharmacy", "Community pharmacy (including Pharmacy First)", 3.1, "res", O, [lv("gpAppts", 0.6), nhsEq(0.1), qaly(15)], { source: "DHSC and Community Pharmacy England: £3.073bn contractual framework for 2025-26" }),
  S("nhs", "nhs_eye", "NHS sight tests and glasses vouchers", 0.7, "res", A, [qaly(30)]),
  S("nhs", "nhs_amb", "Ambulance services and NHS 111", 4.3, "res", R, [lv("amb2", -6, 2), lv("ae4h", 0.2), qaly(15)], { note: "Ambulance trusts' income was about £3.6bn in 2023-24; NHS 111 adds the rest." }),
  S("nhs", "nhs_chc", "Continuing healthcare and funded nursing care", 6.5, "res", R, [lv("eq:beds", 700), lv("ae4h", 0.2), qaly(20)], { note: "NHS-funded care for people with complex needs, often in care homes. More of it gets people out of hospital beds." }),
  S("nhs", "nhs_train", "Training: medical school places, nurses, apprenticeships", 5.5, "res", R, [lv("staff", 12, 3, 3), nhsEq(0.8, 3, 3), qaly(15, 3, 3)], { source: "NHS England workforce, training and education budget (formerly Health Education England, about £5bn to £6bn)", note: "Takes three years or more before trainees join the workforce." }),
  S("nhs", "nhs_pay", "Staff pay above the planned award (£1bn is about 1% on NHS pay)", 0, "res", A, [lv("staff", 8, 3), nhsEq(1, 2), qaly(20)], { note: "Better pay keeps staff and averts strikes; the effect builds as fewer people leave. Nothing in today's plans, so a whole-NHS increase does not go here.", max: 15 }),
  S("nhs", "nhs_central", "Digital, data and central NHS programmes", 2.5, "res", A, [lv("eq:prod", 0.05), nhsEq(0.1), qaly(40)]),

  // ---------- NHS capital ----------
  S("nhscap", "cap_maint", "Hospital maintenance and repairs", 3.5, "cap", A, [fl("backlog", -0.9)], { note: "Each £1bn clears about £0.9bn of backlog (some work goes on new defects)." }),
  S("nhscap", "cap_newhosp", "New hospitals and wards", 2.5, "cap", A, [bd("beds", 1.2, 4), bd("eq:bedsNew", 600, 4)], { note: "About £0.8m a bed including the building; beds open four years after the money. Half the new beds are assumed to go to planned operations." }),
  S("nhscap", "cap_diag", "Scanners, community diagnostic centres and equipment", 1.5, "cap", A, [bd("diag6", -1.5, 1), bd("cancer62", 0.8, 1), lv("eq:nhs", 1, 2, 1)]),
  S("nhscap", "cap_digital", "Digital: electronic patient records, NHS App, IT", 2, "cap", A, [lv("eq:prod", 0.15, 2, 1)], { note: "Each £1bn a year adds 0.15pp a year to NHS productivity growth after a year. The NHS's IT record is mixed; change the figure if you think it is too generous." }),
  S("nhscap", "cap_other", "Other health capital: GP and community buildings, research, public health", 0, "cap", A, [bd("gpAppts", 0.1, 2)], { residual: true }),

  // ---------- Defence ----------
  S("defence", "def_army", "Army: soldiers' pay, allowances and training", 7.3, "res", O, [lv("army", 11, 4), lv("armyReady", 2, 2)], { ...MODRES, note: "Service personnel cost £13.2bn in 2024-25; split between the services by headcount (an assumption). Recruiting is slow, so extra money takes four years to show in full." }),
  S("defence", "def_navy", "Royal Navy and Royal Marines: pay, allowances and training", 3.0, "res", O, [lv("navy", 10, 4), lv("navyReady", 3, 2)], { ...MODRES }),
  S("defence", "def_raf", "RAF: pay, allowances and training", 2.9, "res", O, [lv("raf", 10, 4), lv("rafReady", 3, 2)], { ...MODRES }),
  S("defence", "def_retain", "Keeping people: forces pay above the award, housing and childcare", 0, "res", A, [lv("army", 3, 2), lv("navy", 1.5, 2), lv("raf", 1.5, 2)], { note: "Fewer people leave. Nothing in today's plans, so a whole-defence increase does not go here.", max: 10 }),
  S("defence", "def_civ", "MoD civil servants", 2.7, "res", O, [fl("epGap", -0.2)], { ...MODRES, note: "Better procurement staffing is assumed to trim cost overruns a little." }),
  S("defence", "def_estate", "Defence estate and service family housing", 5.7, "res", O, [fl("sfa", -3), lv("army", 0.5, 2), lv("navy", 0.3, 2), lv("raf", 0.3, 2)], { ...MODRES }),
  S("defence", "def_munitions", "Munitions, stores and stockpiles", 1.7, "res", O, [fl("stock", 1.5), lv("armyReady", 2), lv("navyReady", 1), lv("rafReady", 1)], { ...MODRES }),
  S("defence", "def_nuc", "Nuclear deterrent: Dreadnought and Astute submarines, warheads, AWE", 6.8, "cap", O, [lv("casd", -0.8), fl("epGap", -0.5)], { ...EP23 }),
  S("defence", "def_ships", "Warships: Type 26 and Type 31 frigates, support ships", 2.8, "cap", O, [bd("frig", 0.8, 5), lv("navyReady", 4, 2), fl("epGap", -0.5)], { ...EP23, note: "A frigate costs about £1bn to £1.2bn and takes five years or more to build. UK yards cap the fleet at about 30 within ten years." }),
  S("defence", "def_combat", "Combat air: F-35, Typhoon, GCAP (Tempest)", 1.7, "cap", O, [bd("jets", 7, 3), lv("rafReady", 5, 2), fl("epGap", -0.5)], { ...EP23 }),
  S("defence", "def_airsup", "Air support: transport, tankers, surveillance aircraft", 1.6, "cap", O, [lv("rafReady", 4, 2), fl("epGap", -0.5)], { ...EP23 }),
  S("defence", "def_heli", "Helicopters", 1.3, "cap", O, [lv("armyReady", 3, 2), lv("navyReady", 1, 2), fl("epGap", -0.5)], { ...EP23 }),
  S("defence", "def_land", "Land equipment: Challenger 3 tanks, Boxer, Ajax, artillery", 2.3, "cap", O, [lv("armyReady", 6, 3), fl("epGap", -0.5)], { ...EP23 }),
  S("defence", "def_weapons", "Complex weapons: missiles and air defence", 1.4, "cap", O, [fl("stock", 1), lv("armyReady", 2, 2), lv("navyReady", 2, 2), lv("rafReady", 2, 2)], { ...EP23 }),
  S("defence", "def_digital", "Digital, satellites, cyber, surveillance and battlefield communications", 3.6, "cap", O, [lv("armyReady", 1.5, 2), lv("navyReady", 1.5, 2), lv("rafReady", 1.5, 2)], { ...EP23, note: "Defence Digital (£2.85bn) and Integrated Battlespace (£0.77bn) operating centres." }),
  S("defence", "def_unalloc", "Equipment not yet allocated (central reserve and other)", 5.0, "cap", O, [fl("epGap", -1)], { ...EP23, note: "The 'Other' operating centre (£2.2bn) and head office funding (£2.7bn). Money here closes the plan's funding gap." }),
  S("defence", "def_rd", "Defence research and development", 3.2, "cap", O, [lv("armyReady", 1, 3, 3), lv("navyReady", 1, 3, 3), lv("rafReady", 1, 3, 3)], { ...MODRES }),
  S("defence", "def_ukraine", "Military aid to Ukraine", 3.0, "res", O, [lv("eq:diplo", -0.3)], { source: "UK government commitment of £3bn a year; MoD spent £2.9bn on Ukraine and counter-Russia operations in 2024-25 (Departmental resources 2025, Table 6)", url: "https://www.gov.uk/government/statistics/defence-departmental-resources-2025" }),
  S("defence", "def_other", "Operations, equipment support and other running costs", 0, "res", A, [lv("armyReady", 0.5), lv("navyReady", 0.5), lv("rafReady", 0.5)], { residual: true }),

  // ---------- Schools ----------
  S("schools", "sch_teachers", "Classroom teachers", 30.4, "res", A, [lv("eq:teachersK", 13), lv("att8", 0.25, 3, 1), lv("gap", -0.01, 3, 1)], { note: "468,000 teachers at about £65k each with on-costs. Each extra £1bn buys about 13,000 teachers." }),
  S("schools", "sch_support", "Teaching assistants and support staff", 13, "res", A, [lv("att8", 0.06, 2)]),
  S("schools", "sch_pp", "Pupil premium and disadvantage funding", 3.0, "res", O, [lv("gap", -0.05, 3, 1), lv("att8", 0.15, 3, 1)], { source: "DfE, pupil premium allocations 2025-26 (about £3bn)" }),
  S("schools", "sch_fsm", "Free school meals and breakfast clubs", 1.6, "res", A, [lv("eq:childPovM", -0.1), lv("att8", 0.03)], { note: "DfE says extending free meals to every family on Universal Credit (about £1bn a year) lifts about 100,000 children out of poverty." }),
  S("schools", "sch_pastoral", "Mental health teams, counselling and speech and language support in schools", 0.6, "res", A, [lv("att8", 0.05, 2), lv("gap", -0.02, 2), fl("mhWait", -0.02, 2), fl("commChild", -8, 2)]),
  S("schools", "sch_other", "Buildings, energy, IT and other school running costs", 0, "res", A, [lv("att8", 0.02)], { residual: true }),
  // School capital
  S("schcap", "sc_rebuild", "School rebuilding and repairs (including RAAC)", 3.5, "cap", A, [fl("schBacklog", -0.9)]),
  S("schcap", "sc_send", "New special school and SEND places", 1.0, "cap", A, [bd("sendPlaces", 12, 2), bd("eq:dsg", 0.35, 2)], { note: "About £80k a place. Each place in a state special school instead of an independent one saves councils about £30k a year." }),
  S("schcap", "sc_basic", "New mainstream school places", 1.2, "cap", A, [bd("placesMain", 25, 2)]),
  S("schcap", "sc_other", "Other education capital (colleges, T levels, other)", 0, "cap", A, [bd("neet", -3, 2)], { residual: true }),
  // Skills and universities
  S("skills", "fe_1619", "16 to 19 education: colleges and sixth forms", 8.0, "res", R, [lv("neet", -15, 2), lv("eq:labourK", 3, 2, 2)], { source: "DfE, 16 to 19 funding allocations 2025-26 (about £8bn)" }),
  S("skills", "fe_adult", "Adult skills and apprenticeships", 4.1, "res", R, [lv("neet", -20, 2), lv("eq:labourK", 12, 2, 1)], { source: "DfE apprenticeship budget (£2.7bn) and adult skills fund (£1.4bn)" }),
  S("skills", "he_teach", "University teaching grant (Office for Students)", 1.4, "res", O, [lv("uniDeficit", -8)], { source: "Office for Students, recurrent grant 2025-26 (about £1.4bn)" }),

  // ---------- Policing and the Home Office ----------
  S("home", "ho_nbh", "Neighbourhood police officers and PCSOs", 3.2, "res", A, [lv("eq:policeK", 13, 2), lv("crime", -1.2, 2)], { note: "About £70k an officer with kit and training." }),
  S("home", "ho_inv", "Detectives and criminal investigation", 3.6, "res", A, [lv("eq:policeK", 11, 3), lv("charge", 0.6, 3), lv("crime", -0.6, 3)], { note: "Forces are short of detectives; training them takes two to three years." }),
  S("home", "ho_staff", "Police staff, 999 control rooms and custody", 3.0, "res", A, [lv("call999", 5), lv("charge", 0.2)]),
  S("home", "ho_tech", "Police technology, forensics and national systems", 1.0, "res", A, [lv("charge", 0.8, 2, 1)]),
  S("home", "ho_ct", "Counter-terrorism policing", 1.2, "res", O, [lv("ctCap", 10)], { source: "Home Office, counter-terrorism policing grant (about £1.2bn)" }),
  S("home", "ho_vrp", "Violence reduction units and youth programmes", 0.15, "res", A, [lv("crime", -3, 3, 1)]),
  S("home", "ho_border", "Border Force and immigration enforcement", 1.5, "res", A, [], { note: "Use the Asylum and borders levers to change returns and detention; money here only adds to the budget." }),
  S("home", "ho_asylum", "Asylum support and casework", 4.5, "res", A, [], { note: "Modelled in detail by the Asylum and borders levers, which set these costs. Money added here buys nothing extra." }),
  S("home", "ho_other", "Passports, Home Office headquarters and other", 0, "res", A, [], { residual: true }),

  // ---------- Justice ----------
  S("justice", "mj_prisons", "Prison staffing, safety and education", 5.2, "res", A, [lv("assaults", -45, 2), lv("reoff", -0.4, 3, 1)]),
  S("justice", "mj_probation", "Probation and community sentences", 1.6, "res", A, [lv("reoff", -1.2, 3, 1), lv("eq:prisonK", -1.5, 3)], { note: "Better supervision cuts reoffending and recalls to prison." }),
  S("justice", "mj_courts", "Courts and tribunals: judges' sitting days and staff", 2.4, "res", A, [fl("crown", -10)], { note: "£0.1bn buys roughly 10,000 more Crown Court sitting days." }),
  S("justice", "mj_legalaid", "Legal aid", 2.4, "res", O, [fl("crown", -3)], { source: "MoJ, Legal aid statistics 2024-25 (about £2.4bn)" }),
  S("justice", "mj_youth", "Youth justice", 0.35, "res", A, [lv("reoff", -0.3, 3, 1), lv("eq:prisonK", -0.3, 3)]),
  S("justice", "mj_other", "Victims' services, MoJ headquarters and other", 0, "res", A, [], { residual: true }),

  // ---------- Transport ----------
  S("transport", "tr_railops", "Rail services: train operator subsidy", 3.5, "res", A, [lv("ontime", 0.4)]),
  S("transport", "tr_bus", "Buses: service grants and fare caps", 1.6, "res", A, [lv("busMiles", 6)]),
  S("transport", "tr_otherres", "Maritime, aviation, DVLA and other running costs", 0, "res", A, [], { residual: true }),
  S("transport", "tr_nr", "Network Rail: track and signal renewals and upgrades", 7.5, "cap", A, [lv("ontime", 0.6, 3, 1)]),
  S("transport", "tr_nh", "Motorways and major A-roads (National Highways)", 4.5, "cap", A, [bd("roadsDelay", -0.4, 2)]),
  S("transport", "tr_local", "Local road maintenance and potholes", 1.6, "cap", O, [fl("potholes", -0.9)], { source: "DfT, local highways maintenance funding 2025-26 (£1.6bn)" }),
  S("transport", "tr_ltc", "City region transport: trams, metro and local rail", 2.0, "cap", A, [lv("busMiles", 2)]),
  S("transport", "tr_active", "Walking and cycling", 0.3, "cap", A, [lv("inactive", -0.5, 2)]),
  S("transport", "tr_ev", "Electric vehicle charging and grants", 0.6, "cap", A, [bd("emis", -0.3, 1)]),
  S("transport", "tr_othercap", "Other transport capital", 0, "cap", A, [], { residual: true }),

  // ---------- Councils and social care ----------
  S("councils", "la_homecare", "Adult social care: home care and reablement", 9, "res", A, [lv("eq:beds", 1000, 2), fl("careWait", -25, 2), lv("eq:laRelief", 0.3)]),
  S("councils", "la_carehomes", "Adult social care: care homes and nursing homes", 13, "res", A, [lv("eq:beds", 600), lv("eq:laRelief", 0.6)]),
  S("councils", "la_carepay", "Care workers' pay (Fair Pay Agreement)", 0, "res", A, [lv("careVac", -20, 2), lv("eq:beds", 200, 2)], { note: "Nothing in today's plans for this.", max: 8 }),
  S("councils", "la_csc", "Children's social care: placements and children in care", 9, "res", A, [lv("eq:laRelief", 0.7)], { note: "Placement costs are the biggest pressure on councils; money here mostly covers them." }),
  S("councils", "la_early", "Early help, family hubs and Sure Start", 1.5, "res", A, [lv("cic", -2.5, 3, 2), lv("eq:childPovM", -0.01)]),
  S("councils", "la_homeless", "Homelessness prevention and rough sleeping", 1.0, "res", A, [lv("eq:taK", 8), lv("rough", -1.0)]),
  S("councils", "la_ph", "Public health grant: smoking, drugs, sexual health, health visitors", 3.9, "res", O, [qaly(4, 4, 1), lv("eq:labourK", 4, 3, 2)], { source: "DHSC, public health grant 2025-26 (£3.86bn)" }),
  S("councils", "la_fire", "Fire and rescue services", 2.6, "res", A, [lv("fireResp", -0.5)]),
  S("councils", "la_culture", "Libraries, museums, parks and leisure", 2.0, "res", A, [lv("libraries", 250), lv("inactive", -0.3)]),
  S("councils", "la_sendtrans", "Home-to-school transport for SEND pupils", 1.8, "res", A, [lv("eq:laRelief", 1)]),
  S("councils", "la_other", "Waste, planning, environmental health and other services", 0, "res", A, [lv("eq:laRelief", 0.8)], { residual: true }),

  // ---------- Welfare in detail ----------
  S("welfare", "wb_childben", "Child Benefit", 13.5, "wel", O, [lv("eq:childPovM", -0.02)], { source: "DWP and HMRC benefit expenditure (about £13.5bn)", note: "Paid to most families, so poorly targeted at poverty." }),
  S("welfare", "wb_twochild", "Lift the two-child limit (removing it in full costs about £3bn)", 0, "wel", R, [lv("eq:childPovM", -0.15)], { source: "IFS and the government's child poverty strategy: removing the limit costs about £3bn and lifts about 450,000 children out of poverty", max: 3.5 }),
  S("welfare", "wb_hb", "Housing support: housing benefit and local housing allowance", 31, "wel", O, [lv("eq:childPovM", -0.04), lv("eq:taK", 6)], { source: "DWP benefit expenditure tables (housing support about £31bn)" }),
  S("welfare", "wb_carers", "Carer's Allowance", 4.6, "wel", O, [lv("eq:childPovM", -0.01)], { source: "DWP benefit expenditure tables" }),
  S("welfare", "wb_pc", "Pension Credit", 6.5, "wel", O, [lv("eq:penPovM", -0.06)], { source: "DWP benefit expenditure tables", note: "Means-tested, so about four times as effective against pensioner poverty as a flat pension rise." }),
  S("welfare", "wb_wfp", "Winter Fuel Payment", 1.5, "wel", A, [lv("eq:penPovM", -0.01), lv("fuelPov", -0.02)]),
  S("welfare", "wb_employ", "Employment support: work coaches, Access to Work, Connect to Work", 1.5, "res", A, [lv("eq:labourK", 25, 2)]),

  // ---------- Foreign affairs and aid ----------
  S("fcdo", "fc_hum", "Humanitarian aid (Sudan, Gaza, Ukraine and other crises)", 1.0, "res", A, [lv("lives", 6), lv("oda", 0.034)]),
  S("fcdo", "fc_health", "Global health: vaccines (Gavi), the Global Fund, polio", 0.8, "res", A, [lv("lives", 25), lv("oda", 0.034)]),
  S("fcdo", "fc_multi", "World Bank, UN and other multilateral funding", 1.5, "res", A, [lv("lives", 4), lv("oda", 0.034)]),
  S("fcdo", "fc_bilat", "Bilateral development programmes", 1.15, "res", A, [lv("lives", 3), lv("oda", 0.034)]),
  S("fcdo", "fc_dip", "Embassies, consulates and diplomats", 1.5, "res", A, [lv("eq:diplo", -0.2), lv("softp", 5)]),
  S("fcdo", "fc_bbc", "BBC World Service and British Council", 0.55, "res", A, [lv("softp", 8)]),
  S("fcdo", "fc_other", "FCDO running costs and other", 0, "res", A, [], { residual: true }),

  // ---------- Energy and net zero ----------
  S("energy", "en_warm", "Warm Homes Plan: insulation, heat pumps, solar", 2.6, "cap", O, [bd("fuelPov", -0.03), bd("emis", -0.35)], { source: "DESNZ, Warm Homes Plan: £13.2bn over the parliament" }),
  S("energy", "en_gbe", "Great British Energy: community and public-building renewables", 1.7, "cap", O, [bd("emis", -0.8, 2)], { source: "DESNZ: £8.3bn for Great British Energy over the parliament" }),
  S("energy", "en_ccus", "Carbon capture and hydrogen", 1.2, "cap", O, [bd("emis", -0.6, 4)], { source: "DESNZ: £21.7bn over 25 years for carbon capture" }),
  S("energy", "en_nuc", "Small modular reactors (Sizewell C is under Major projects)", 0.8, "cap", A, [bd("emis", -0.5, 7)]),
  S("energy", "en_bills", "Help with energy bills (Warm Home Discount and other support)", 0.4, "res", A, [lv("fuelPov", -0.1)]),
  S("energy", "en_other", "Nuclear decommissioning, running costs and other", 0, "res", A, [], { residual: true }),

  // ---------- Science, research and digital ----------
  S("science", "sci_ukri", "Research councils and Innovate UK (UKRI)", 9.5, "cap", A, [lv("rdPrivate", 1, 3, 2)]),
  S("science", "sci_horizon", "Horizon Europe and international science", 1.6, "cap", A, [lv("rdPrivate", 0.5, 2, 1)]),
  S("science", "sci_ai", "AI compute and research infrastructure", 0.5, "cap", A, [lv("rdPrivate", 0.8, 2, 1)]),
  S("science", "sci_gigabit", "Gigabit broadband and mobile coverage", 0.5, "cap", A, [bd("gigabit", 4)]),
  S("science", "sci_other", "Met Office, running costs and other science", 0, "cap", A, [lv("rdPrivate", 0.3, 2, 1)], { residual: true }),

  // ---------- Environment, farming and floods ----------
  S("environment", "df_farm", "Farming schemes: Sustainable Farming Incentive, Countryside Stewardship", 2.4, "res", A, [lv("farms", 6, 2)]),
  S("environment", "df_flood", "Flood and coastal defences", 1.4, "cap", A, [bd("flood", 38, 1)], { note: "The Environment Agency's £5.2bn programme for 2021-27 aimed to protect about 200,000 homes: about 38,000 a £1bn." }),
  S("environment", "df_water", "Environment Agency, Natural England and water regulation", 1.0, "res", A, [lv("sewage", -10)]),
  S("environment", "df_other", "Food, rural affairs and other", 0, "res", A, [], { residual: true }),

  // ---------- Culture, media and sport ----------
  S("culture", "cm_arts", "Arts Council, museums and galleries", 0.9, "res", A, [lv("museum", 5)]),
  S("culture", "cm_sport", "Sport and grassroots facilities", 0.35, "res", A, [lv("inactive", -1, 2)]),
  S("culture", "cm_heritage", "Heritage and historic buildings", 0.2, "res", A, [lv("museum", 2)]),
  S("culture", "cm_other", "Media, gambling regulation and other", 0, "res", A, [], { residual: true }),
];

export const METRICS: Metric[] = [
  // Health
  { id: "ae4h", group: "Health", label: "A&E patients seen within 4 hours", unit: "%", base: 75, higher: true, kind: O, source: "NHS England, A&E attendances and emergency admissions, 2025-26", max: 98, dp: 1 },
  { id: "amb2", group: "Health", label: "Ambulance response to heart attacks and strokes (category 2)", unit: "min", base: 32, higher: false, kind: O, source: "NHS England, Ambulance quality indicators, 2025-26 average (about 30 to 35 minutes)", min: 15, dp: 1 },
  { id: "cancer62", group: "Health", label: "Cancer treatment within 62 days of urgent referral", unit: "%", base: 69, higher: true, kind: O, source: "NHS England, Cancer waiting times, 2025-26", max: 95, dp: 1 },
  { id: "diag6", group: "Health", label: "Waiting over six weeks for a diagnostic test", unit: "%", base: 20, higher: false, kind: O, source: "NHS England, DM01 diagnostics waiting times, 2025-26 (about 18% to 22%)", min: 1, dp: 1 },
  { id: "gpAppts", group: "Health", label: "GP practice appointments a month", unit: "m", base: 30.5, higher: true, kind: O, source: "NHS England, Appointments in general practice, 2025", dp: 1 },
  { id: "commAdult", group: "Health", label: "Adults waiting for community health services", unit: "k", base: 780, higher: false, kind: R, source: "NHS England, Community health services waiting lists (just over 1 million in total in 2025; the split is approximate)", drift: 25, min: 150 },
  { id: "commChild", group: "Health", label: "Children waiting for community health services (incl. speech and language therapy)", unit: "k", base: 330, higher: false, kind: R, source: "NHS England, Community health services waiting lists, 2025 (approximate)", drift: 15, min: 40 },
  { id: "mhWait", group: "Health", label: "People waiting for mental health treatment", unit: "m", base: 1.6, higher: false, kind: R, source: "Royal College of Psychiatrists estimate, 2025", drift: 0.03, min: 0.3, dp: 2 },
  { id: "dental", group: "Health", label: "Adults seen by an NHS dentist in the last two years", unit: "m", base: 18.4, higher: true, kind: O, source: "NHS England, NHS dental statistics 2024-25 (about 40% of adults)", max: 38, dp: 1 },
  { id: "maternity", group: "Health", label: "Maternity services rated inadequate or requiring improvement", unit: "%", base: 65, higher: false, kind: O, source: "Care Quality Commission, national review of maternity services, 2024", min: 5 },
  { id: "beds", group: "Health", label: "General and acute hospital beds", unit: "k", base: 102, higher: true, kind: O, source: "NHS England, Bed availability and occupancy (KH03), 2025", dp: 1 },
  { id: "backlog", group: "Health", label: "NHS maintenance backlog", unit: "£bn", base: 13.8, higher: false, kind: O, source: "NHS Digital, Estates returns information collection (ERIC) 2023-24", drift: 1, min: 0, dp: 1 },
  { id: "staff", group: "Health", label: "NHS staff (full-time equivalent)", unit: "k", base: 1380, higher: true, kind: O, source: "NHS England, NHS workforce statistics, 2025" },
  { id: "qaly", group: "Health", label: "Healthy life-years gained a year", unit: "k vs baseline", base: 0, higher: true, kind: R, source: "Cost per QALY at the margin: about £10k to £15k for NHS spending (Martin, Lomas, Claxton and others, 2021), about £4k for public health", note: "A common yardstick across health spending, so money spent anywhere in health can be compared." },
  // Defence
  { id: "army", group: "Defence", label: "Regular Army", unit: "k", base: 73, higher: true, kind: R, source: "MoD, Quarterly service personnel statistics, 2025 (approximate)", drift: -0.5, dp: 1 },
  { id: "navy", group: "Defence", label: "Royal Navy and Royal Marines", unit: "k", base: 31.5, higher: true, kind: R, source: "MoD, Quarterly service personnel statistics, 2025 (approximate)", drift: -0.2, dp: 1 },
  { id: "raf", group: "Defence", label: "Royal Air Force", unit: "k", base: 31, higher: true, kind: R, source: "MoD, Quarterly service personnel statistics, 2025 (approximate)", drift: -0.2, dp: 1 },
  { id: "armyReady", group: "Defence", label: "Army readiness (index, 100 = today)", unit: "", base: 100, higher: true, kind: A, note: "An illustrative index of how much of the Army could deploy and fight, with equipment, people and stocks." },
  { id: "navyReady", group: "Defence", label: "Navy readiness (index, 100 = today)", unit: "", base: 100, higher: true, kind: A },
  { id: "rafReady", group: "Defence", label: "RAF readiness (index, 100 = today)", unit: "", base: 100, higher: true, kind: A },
  { id: "frig", group: "Defence", label: "Frigates and destroyers in service", unit: "", base: 14, max: 30, higher: true, kind: O, source: "Royal Navy fleet: 6 Type 45 destroyers and 8 Type 23 frigates (Type 26 and Type 31 replace the Type 23s)", dp: 1 },
  { id: "jets", group: "Defence", label: "Combat jets (Typhoon and F-35)", unit: "", base: 150, max: 300, higher: true, kind: R, source: "MoD and RAF fleet figures, 2025 (approximate)" },
  { id: "stock", group: "Defence", label: "Munitions stocks (weeks of high-intensity fighting)", unit: "", base: 2, higher: true, kind: R, source: "Commons Defence Committee and RUSI assessments since 2022 (no official figure)", min: 0, dp: 1 },
  { id: "casd", group: "Defence", label: "Risk to the continuous at-sea deterrent (0 to 10)", unit: "", base: 4, higher: false, kind: A, note: "Ageing Vanguard boats and Dreadnought delays. Cutting the nuclear budget raises it.", min: 0, max: 10, dp: 1 },
  { id: "epGap", group: "Defence", label: "Equipment Plan funding gap (£bn over ten years)", unit: "£bn", base: 16.9, higher: false, kind: O, source: "MoD, Equipment Plan 2023-33: forecast cost £305.5bn against a budget of £288.6bn", min: 0, dp: 1 },
  { id: "sfa", group: "Defence", label: "Service family homes in poor condition", unit: "%", base: 35, higher: false, kind: A, note: "No exact official figure; the Kerslake commission and NAO found large numbers in poor condition.", min: 0 },
  // Schools and skills
  { id: "att8", group: "Schools", label: "Average Attainment 8 score at GCSE", unit: "", base: 45.9, higher: true, kind: O, source: "DfE, Key stage 4 performance 2024-25", dp: 1 },
  { id: "gap", group: "Schools", label: "Disadvantage gap index at GCSE", unit: "", base: 3.9, higher: false, kind: O, source: "DfE, Key stage 4 performance 2024-25 (gap index)", min: 2, dp: 2 },
  { id: "schBacklog", group: "Schools", label: "Cost to bring school buildings up to standard", unit: "£bn", base: 11.4, higher: false, kind: R, source: "NAO (2023), Condition of school buildings, from DfE's condition data collection", drift: 0.8, min: 0, dp: 1 },
  { id: "sendPlaces", group: "Schools", label: "Extra state special school places", unit: "k", base: 0, higher: true, kind: A, dp: 1 },
  { id: "placesMain", group: "Schools", label: "Extra mainstream school places", unit: "k", base: 0, higher: true, kind: A },
  { id: "neet", group: "Schools", label: "Young people (16 to 24) not in education, employment or training", unit: "k", base: 950, higher: false, kind: O, source: "ONS, Young people not in education, employment or training, 2025", min: 400 },
  { id: "uniDeficit", group: "Schools", label: "Universities forecasting a deficit", unit: "%", base: 45, higher: false, kind: R, source: "Office for Students, Financial sustainability of higher education, 2025", min: 0, max: 100 },
  // Policing and justice
  { id: "charge", group: "Policing", label: "Crimes leading to a charge or summons", unit: "%", base: 7.3, higher: true, kind: O, source: "Home Office, Crime outcomes in England and Wales 2024-25", dp: 1 },
  { id: "crime", group: "Policing", label: "Crime (index, 100 = today)", unit: "", base: 100, higher: false, kind: A, dp: 1 },
  { id: "call999", group: "Policing", label: "999 calls answered within 10 seconds", unit: "%", base: 71, higher: true, kind: R, source: "Home Office, 999 call answering data, 2024-25 (approximate)", max: 98 },
  { id: "ctCap", group: "Policing", label: "Counter-terrorism capacity (index, 100 = today)", unit: "", base: 100, higher: true, kind: A },
  { id: "crown", group: "Justice", label: "Crown Court case backlog", unit: "k", base: 78, higher: false, kind: O, source: "MoJ, Criminal court statistics, 2025", drift: 3, min: 20, dp: 1 },
  { id: "reoff", group: "Justice", label: "Proven reoffending rate (adults)", unit: "%", base: 26, higher: false, kind: O, source: "MoJ, Proven reoffending statistics (approximate)", min: 10, dp: 1 },
  { id: "assaults", group: "Justice", label: "Assaults in prison per 1,000 prisoners", unit: "", base: 340, higher: false, kind: O, source: "MoJ, Safety in custody statistics, 2025 (approximate)", min: 50 },
  // Transport
  { id: "ontime", group: "Transport", label: "Trains arriving on time", unit: "%", base: 68, higher: true, kind: O, source: "ORR, Passenger rail performance 2024-25", max: 95, dp: 1 },
  { id: "busMiles", group: "Transport", label: "Local bus services (index, 100 = today)", unit: "", base: 100, higher: true, kind: R, source: "DfT, Bus statistics: bus mileage has fallen about 1% a year", drift: -1, dp: 1 },
  { id: "roadsDelay", group: "Transport", label: "Average delay on motorways and A-roads (seconds per vehicle-mile)", unit: "", base: 9.5, higher: false, kind: A, min: 3, dp: 1 },
  { id: "potholes", group: "Transport", label: "Local road repair backlog", unit: "£bn", base: 16.8, higher: false, kind: R, source: "Asphalt Industry Alliance, ALARM survey 2025", drift: 0.7, min: 0, dp: 1 },
  // Councils and care
  { id: "careWait", group: "Councils and care", label: "People waiting for a social care assessment or service", unit: "k", base: 400, higher: false, kind: R, source: "ADASS spring survey 2025 (approximate)", drift: 5, min: 50 },
  { id: "careVac", group: "Councils and care", label: "Social care vacancies", unit: "k", base: 111, higher: false, kind: O, source: "Skills for Care, State of the adult social care workforce 2025", min: 20 },
  { id: "cic", group: "Councils and care", label: "Children in care (England)", unit: "k", base: 83.6, higher: false, kind: O, source: "DfE, Children looked after in England, March 2024", drift: 1, dp: 1 },
  { id: "rough", group: "Councils and care", label: "People sleeping rough on a single night", unit: "k", base: 4.7, higher: false, kind: O, source: "MHCLG, Rough sleeping snapshot, autumn 2024", min: 0.5, dp: 1 },
  { id: "fireResp", group: "Councils and care", label: "Fire and rescue response to house fires", unit: "min", base: 9.3, higher: false, kind: R, source: "Home Office, Fire and rescue response times, 2024-25 (approximate)", min: 6, dp: 1 },
  { id: "libraries", group: "Councils and care", label: "Public libraries open", unit: "", base: 2900, higher: true, kind: R, source: "CILIP and DCMS counts (approximate)", drift: -40 },
  // Poverty and work: these come from the main model (child and pensioner poverty, employment)
  { id: "fuelPov", group: "Energy and environment", label: "Households in fuel poverty (England)", unit: "m", base: 3.2, higher: false, kind: O, source: "DESNZ, Annual fuel poverty statistics 2025", min: 0.5, dp: 2 },
  { id: "emis", group: "Energy and environment", label: "UK greenhouse gas emissions", unit: "Mt a year", base: 370, higher: false, kind: O, source: "DESNZ, Provisional UK greenhouse gas emissions 2024; the baseline falls about 8Mt a year (an assumption)", drift: -8 },
  { id: "farms", group: "Energy and environment", label: "Farms in environmental land schemes", unit: "k", base: 37, higher: true, kind: R, source: "Defra, Sustainable Farming Incentive statistics, 2025 (approximate)", dp: 1 },
  { id: "flood", group: "Energy and environment", label: "Extra homes better protected from flooding", unit: "k", base: 0, higher: true, kind: A },
  { id: "sewage", group: "Energy and environment", label: "Serious water pollution incidents a year", unit: "", base: 75, higher: false, kind: O, source: "Environment Agency, Water and sewerage company performance 2024", min: 10 },
  { id: "gigabit", group: "Science and culture", label: "Premises with gigabit broadband", unit: "%", base: 87, higher: true, kind: R, source: "Ofcom Connected Nations and ThinkBroadband, 2025", max: 99, dp: 1 },
  { id: "rdPrivate", group: "Science and culture", label: "Private R&D drawn in by public research spending", unit: "£bn vs baseline", base: 0, higher: true, kind: R, source: "Frontier Economics for BEIS (2014): each £1 of public R&D draws in about £1.40 of private R&D over time", dp: 1 },
  { id: "museum", group: "Science and culture", label: "Visits to national museums and galleries", unit: "m a year", base: 47, higher: true, kind: R, source: "DCMS, Sponsored museums performance indicators 2024-25 (approximate)", dp: 1 },
  { id: "inactive", group: "Science and culture", label: "Adults physically inactive (England)", unit: "%", base: 25.7, higher: false, kind: O, source: "Sport England, Active Lives adult survey 2023-24", min: 10, dp: 1 },
  // Foreign affairs
  { id: "oda", group: "Foreign affairs", label: "Aid as a share of national income", unit: "%", base: 0.3, higher: null, kind: O, source: "UK government: aid falls to 0.3% of gross national income from 2027", dp: 2 },
  { id: "lives", group: "Foreign affairs", label: "Lives saved abroad a year by UK aid", unit: "k vs baseline", base: 0, higher: true, kind: A, note: "Rough: vaccines and global health save the most lives per pound; programme effects vary widely." },
  { id: "softp", group: "Foreign affairs", label: "UK soft power and influence (index, 100 = today)", unit: "", base: 100, higher: true, kind: A },
];

export const METRIC = Object.fromEntries(METRICS.map((m) => [m.id, m])) as Record<string, Metric>;
export const AREA = Object.fromEntries(AREAS.map((a) => [a.id, a])) as Record<string, SubArea>;

// Residual subsections take what is left of their area's total, or of their class's total where one is given.
for (const a of AREAS) {
  const subs = SUBS.filter((s) => s.area === a.id);
  for (const r of subs.filter((s) => s.residual)) {
    const pool = a.cls?.[r.cls] != null ? subs.filter((s) => s.cls === r.cls) : subs;
    const total = a.cls?.[r.cls] ?? a.total;
    r.base = Math.max(0, +(total - pool.filter((s) => s !== r).reduce((x, s) => x + s.base, 0)).toFixed(2));
  }
}
export const SUB = Object.fromEntries(SUBS.map((s) => [s.id, s])) as Record<string, Sub>;
export const subsOf = (area: string) => SUBS.filter((s) => s.area === area);
export const subMax = (s: Sub) => s.max ?? Math.max(5, Math.ceil(s.base));
export const subStep = (s: Sub) => (subMax(s) <= 5 ? 0.05 : subMax(s) <= 20 ? 0.1 : 0.5);

// Subsections that a whole-area lever is spread across, and their shares.
const spreadSubs = (a: SubArea) => subsOf(a.id).filter((s) => a.spread === "all" || (a.spread === "res" && s.cls === "res") || (a.spread === "wel" && s.cls === "wel"));
const SHARES: Record<string, Record<string, number>> = {};
for (const a of AREAS) { const ss = spreadSubs(a), tot = ss.reduce((x, s) => x + s.base, 0); SHARES[a.id] = Object.fromEntries(ss.map((s) => [s.id, tot ? s.base / tot : 0])); }
// Normalise weights toward the main model's NHS waiting-list response, so that spreading £1bn across NHS England
// pro rata has the same effect as the "NHS England budget" lever does today.
const NORM: Record<string, number> = {};
for (const a of AREAS) {
  const sh = SHARES[a.id]; const by: Record<string, number> = {};
  for (const s of subsOf(a.id)) for (const f of s.fx) if (f.norm) by[f.m] = (by[f.m] ?? 0) + (sh[s.id] ?? 0) * f.per;
  for (const [m, v] of Object.entries(by)) if (v > 0) NORM[`${a.id}|${m}`] = 1 / v;
}
export const effPer = (s: Sub, f: Fx) => f.norm ? f.per * (NORM[`${s.area}|${f.m}`] ?? 1) : f.per;

/** Whole-area lever change in £bn (real), from the lever's units. */
export const areaLeverBn = (a: SubArea, L: Record<string, any>, rdel: Record<string, number>) => !a.lever ? 0 : a.pct ? ((L[a.lever] ?? 0) / 100) * (rdel[a.lever] ?? a.total) : (L[a.lever] ?? 0);
/** How much of a whole-area change lands in each subsection (£bn). */
export const spreadOf = (a: SubArea, bn: number): Record<string, number> => a.spread === "none" ? {} : Object.fromEntries(Object.entries(SHARES[a.id]).map(([id, s]) => [id, bn * s]));

export type SubRun = { m: Record<string, number[]>; eq: Record<string, number[]>; spend: { area: string; cls: Cls; v: number[] }[] };
const lagRamp = (since: number, lag = 0, ramp = 1) => (since < lag ? 0 : Math.min(1, (since - lag + 1) / Math.max(1, ramp)));

/**
 * Effects of targeted subsection money (L.subs) and of whole-area levers spread over subsections, year by year.
 * on(t) is 1 when the policy is in force; since(t) counts years from the start. Spending is real £bn (the engine
 * converts to cash). Metric outputs are changes against the baseline.
 */
export function runSubs(L: Record<string, any>, rdel: Record<string, number>, n: number, on: (t: number) => number, since: (t: number) => number): SubRun {
  const subs: Record<string, number> = L.subs ?? {};
  const m: Record<string, number[]> = {}, eq: Record<string, number[]> = {};
  const z = () => Array(n).fill(0);
  const spendBy: Record<string, number[]> = {};
  for (const a of AREAS) {
    const spread = spreadOf(a, areaLeverBn(a, L, rdel));
    for (const s of subsOf(a.id)) {
      const tg = subs[s.id] ?? 0, sp = spread[s.id] ?? 0;
      if (tg) { const k = `${a.id}|${s.cls}`; const v = (spendBy[k] ??= z()); for (let t = 0; t < n; t++) v[t] += on(t) * tg; }
      if (!tg && !sp) continue;
      for (const f of s.fx) {
        const isEq = f.m.startsWith("eq:");
        const x = isEq ? tg : tg + sp; if (!x) continue;
        const out = isEq ? (eq[f.m] ??= z()) : (m[f.m] ??= z()), per = effPer(s, f);
        let acc = 0;
        for (let t = 0; t < n; t++) {
          const a0 = on(t) * x * per;
          if (f.mode === "flow") { acc += a0 * lagRamp(since(t), f.lag, f.ramp); out[t] += acc; }
          else if (f.mode === "build") { const u = t - (f.lag ?? 0); acc += u >= 0 ? on(u) * x * per : 0; out[t] += acc; }
          else out[t] += a0 * lagRamp(since(t), f.lag, f.ramp);
        }
      }
    }
  }
  const spend = Object.entries(spendBy).map(([k, v]) => { const [area, cls] = k.split("|"); return { area, cls: cls as Cls, v }; });
  return { m, eq, spend };
}
export const ZERO_RUN: SubRun = { m: {}, eq: {}, spend: [] };
export const eqAt = (r: SubRun, k: string, t: number) => r.eq[k]?.[t] ?? 0;

/** Metric paths for the result: scenario (with the run) and baseline, clamped to each metric's range. */
export function metricPaths(r: SubRun, n: number): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const M of METRICS) {
    const d = r.m[M.id];
    out[`o_${M.id}`] = Array.from({ length: n }, (_, t) => { const b = M.base + (M.drift ?? 0) * t, v = b + (d?.[t] ?? 0); return Math.min(M.max ?? Infinity, Math.max(Math.min(M.min ?? -Infinity, b), v)); });
  }
  return out;
}

/** Plain-language list of what a subsection drives. */
export function drives(s: Sub): string[] {
  const EQ: Record<string, string> = { "eq:nhs": "hospital waiting list", "eq:beds": "beds freed from delayed discharge", "eq:bedsNew": "hospital capacity for operations", "eq:prod": "NHS productivity", "eq:teachersK": "teacher numbers", "eq:policeK": "police officers", "eq:childPovM": "child poverty", "eq:penPovM": "pensioner poverty", "eq:prisonK": "prison population", "eq:taK": "temporary accommodation", "eq:laRelief": "council reserves", "eq:dsg": "SEND deficits", "eq:labourK": "people in work", "eq:diplo": "diplomatic standing" };
  const lc = (x: string) => /^[A-Z][a-z]/.test(x) ? x[0].toLowerCase() + x.slice(1) : x;
  return [...new Set(s.fx.map((f) => EQ[f.m] ?? (METRIC[f.m] ? lc(METRIC[f.m].label.replace(/ \(.*\)$/, "")) : f.m)))];
}
