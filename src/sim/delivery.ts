// Delivery limits: money cannot buy results overnight.
//
// Extra money only turns into treatment, teachers, homes or leaner departments as fast as the people, firms and
// systems that spend it can grow. This file models four limits and the levers that raise them:
//   - NHS: how much extra money the workforce can put to use each year. Doctors take seven years to train
//     (five at medical school, two foundation years) and nurses three, so new training places only help later.
//   - Schools: how many extra teachers can be hired. Initial teacher training takes a year, and about one in
//     eleven teachers leaves each year.
//   - Construction: how much extra building the industry can deliver. Public capital, affordable housing, prisons,
//     major projects and planning reform all compete for the same workers; demand above capacity raises
//     construction prices and delivers less.
//   - Government IT: how deep civil service cuts can go before services fail. Legacy systems need people; IT
//     modernisation lets headcount fall without contractors being hired back.
//
// Money above a limit is still spent (the fiscal cost does not change), but only part of it buys anything; the
// rest goes on agency staff, overtime premiums, supply teachers, higher tender prices and consultants.
//
// Pure functions, no runtime import from the engine, so the engine can call into this file.
import type { Param } from "./params";

const DSIT25 = { source: "DSIT, State of digital government review (January 2025): about 28% of central government systems meet the definition of legacy", url: "https://www.gov.uk/government/publications/state-of-digital-government-review" };
const NHSLTWP = { source: "NHS England, NHS Long Term Workforce Plan (June 2023): medical school places to double to 15,000 and nursing training places to rise to about 38,000 a year by 2031-32", url: "https://www.england.nhs.uk/publication/nhs-long-term-workforce-plan/" };
const ONS_CON = { source: "ONS, Construction output in Great Britain (about £190bn to £210bn a year in 2024) and Construction Industry Training Board workforce outlook (about 2.1m workers)", url: "https://www.ons.gov.uk/businessindustryandtrade/constructionindustry/bulletins/constructionoutputingreatbritain/latest" };
const DFE_SWF = { source: "DfE, School workforce in England (2024): about 9% of qualified teachers leave the state sector each year; initial teacher training recruitment has missed its secondary target in most recent years", url: "https://explore-education-statistics.service.gov.uk/find-statistics/school-workforce-in-england" };

const G = "Delivery limits";
export const DELIVERY_PARAMS: Param[] = [
  { id: "dl_on", group: G, label: "Model delivery limits (1 = yes)", value: 1, unit: "", kind: "assumption", note: "Switch off to see what the money would buy if every service could grow instantly.", min: 0, max: 1, step: 1 },
  // NHS
  { id: "dl_nhs_slack", group: G, label: "Extra NHS money usable straight away", value: 3, unit: "£bn", kind: "assumption", note: "Overtime, waiting-list initiatives and spare independent-sector capacity (the NHS already buys about £12bn a year from independent providers).", step: 0.5 },
  { id: "dl_nhs_grow", group: G, label: "Rise each year in extra NHS money the workforce can use", value: 2, unit: "£bn/yr", kind: "assumption", note: "Recruitment above the baseline plan from returners, international recruitment and retention. NHS staff numbers grew about 3% to 4% a year from 2019 to 2024, already in the baseline.", step: 0.25 },
  { id: "dl_over", group: G, label: "Share of money above a limit that still buys output", value: 0.3, unit: "×", kind: "assumption", note: "The rest goes on agency premiums, overtime rates, pay drift and higher prices from suppliers.", step: 0.05, min: 0, max: 1 },
  { id: "dl_med_years", group: G, label: "Years from medical school entry to a working doctor", value: 5, unit: "years", kind: "official", ...NHSLTWP, note: "Five years of medical school, then two foundation years in which they already work. Full value comes at seven years.", step: 1, min: 1 },
  { id: "dl_med_cost", group: G, label: "Public cost of a medical student a year", value: 46, unit: "£k", kind: "assumption", note: "A commonly cited Department of Health figure is about £230,000 per medical degree including clinical placements, or £46k a year over five years.", step: 1 },
  { id: "dl_med_done", group: G, label: "Share of medical students who become NHS doctors", value: 0.8, unit: "×", kind: "assumption", note: "Medical school completion is above 90%, but some graduates leave for other countries or careers within a few years.", step: 0.05, min: 0, max: 1 },
  { id: "dl_doc_value", group: G, label: "Extra NHS money one more doctor lets the service use", value: 0.4, unit: "£m", kind: "assumption", note: "A doctor's own cost (about £110k with on-costs) plus the nurses, theatre time and support staff whose work they direct.", step: 0.05 },
  { id: "dl_nurse_years", group: G, label: "Years of a nursing degree", value: 3, unit: "years", kind: "official", ...NHSLTWP, step: 1, min: 1 },
  { id: "dl_nurse_cost", group: G, label: "Public cost of a nursing student a year", value: 12, unit: "£k", kind: "assumption", note: "The £5,000 Learning Support Fund grant and the clinical placement tariff. Tuition is paid through student loans, mostly outside spending.", step: 1 },
  { id: "dl_nurse_done", group: G, label: "Share of nursing students who become NHS nurses", value: 0.7, unit: "×", kind: "assumption", note: "Roughly a quarter of nursing students do not complete (Health Education England, RePAIR project), and some graduates do not join the NHS.", step: 0.05, min: 0, max: 1 },
  { id: "dl_nurse_value", group: G, label: "Extra NHS money one more nurse lets the service use", value: 0.12, unit: "£m", kind: "assumption", step: 0.01 },
  // Schools
  { id: "dl_teach_slack", group: G, label: "Extra teachers who can be hired straight away", value: 3, unit: "k", kind: "assumption", note: "Returners, part-timers working more and teachers kept from leaving.", step: 0.5 },
  { id: "dl_teach_grow", group: G, label: "Rise each year in extra teachers who can be hired", value: 1.5, unit: "k/yr", kind: "assumption", ...DFE_SWF, step: 0.25 },
  { id: "dl_tt_cost", group: G, label: "Public cost of a teacher trainee", value: 25, unit: "£k", kind: "assumption", note: "Bursaries (up to about £29k in shortage subjects) and course funding. Postgraduate fees go through student loans.", step: 1 },
  { id: "dl_tt_done", group: G, label: "Share of trainees who qualify and start teaching", value: 0.8, unit: "×", kind: "assumption", step: 0.05, min: 0, max: 1 },
  { id: "dl_teach_leave", group: G, label: "Share of teachers leaving each year", value: 0.09, unit: "×", kind: "official", ...DFE_SWF, step: 0.01, min: 0, max: 1 },
  // Construction
  { id: "dl_con_output", group: G, label: "Construction output a year", value: 200, unit: "£bn", kind: "official", ...ONS_CON, step: 5 },
  { id: "dl_con_slack", group: G, label: "Spare construction capacity", value: 3, unit: "% of output", kind: "assumption", note: "How much extra work the industry can take on at today's prices. Recent surveys report shortages of bricklayers, electricians and site managers.", step: 0.5 },
  { id: "dl_con_grow", group: G, label: "Rise each year in capacity from the market alone", value: 1, unit: "% of output/yr", kind: "assumption", note: "Firms hire and train when work is steady. Faster with a long, predictable pipeline.", step: 0.25 },
  { id: "dl_con_over", group: G, label: "Share of construction money above capacity that still builds", value: 0.4, unit: "×", kind: "assumption", note: "The rest goes into higher tender prices and delays.", step: 0.05, min: 0, max: 1 },
  { id: "dl_con_infl", group: G, label: "Construction price rise per 1% of output demanded above capacity", value: 0.6, unit: "%", kind: "assumption", step: 0.1 },
  { id: "dl_appr_cost", group: G, label: "Cost of training one construction worker", value: 30, unit: "£k", kind: "assumption", note: "Apprenticeship funding, college places and wage support over about two years.", step: 1 },
  { id: "dl_appr_done", group: G, label: "Share of construction trainees who complete and stay in the industry", value: 0.6, unit: "×", kind: "assumption", note: "Construction apprenticeship achievement rates are around 50% to 65% (DfE apprenticeship statistics).", step: 0.05, min: 0, max: 1 },
  { id: "dl_appr_years", group: G, label: "Years to train a construction worker", value: 2, unit: "years", kind: "assumption", step: 1, min: 1 },
  { id: "dl_worker_output", group: G, label: "Output a year of one construction worker", value: 90, unit: "£k", kind: "assumption", note: "Construction output divided by about 2.1m workers.", ...ONS_CON, step: 5 },
  { id: "dl_leave", group: G, label: "Share of trained staff (doctors, nurses, builders) leaving each year", value: 0.04, unit: "×", kind: "assumption", step: 0.01, min: 0, max: 1 },
  // IT and the civil service
  { id: "dl_cs_slack", group: G, label: "Civil service cut possible without new IT", value: 5, unit: "% of headcount", kind: "assumption", note: "Through vacancies, turnover and stopping low-value work. Deeper cuts need systems that do the work.", step: 0.5 },
  { id: "dl_it_pct", group: G, label: "Extra headcount cut each £1bn of IT modernisation allows", value: 1, unit: "pp", kind: "assumption", note: "Replacing legacy systems and automating casework. Benefits arrive over three years and are often late (NAO, Digital transformation in government, 2023).", url: "https://www.nao.org.uk/reports/digital-transformation-in-government-addressing-the-barriers/", step: 0.1 },
  { id: "dl_it_lag", group: G, label: "Years for IT spending to pay off", value: 3, unit: "years", kind: "assumption", step: 1, min: 1 },
  { id: "dl_cs_backfill", group: G, label: "Share of savings from cuts beyond IT capacity spent on contractors", value: 0.5, unit: "×", kind: "assumption", note: "Work still has to be done. Consultancy and contingent labour spending rose after past headcount cuts.", step: 0.05, min: 0, max: 1 },
  { id: "dl_legacy", group: G, label: "Share of central government IT that is legacy", value: 28, unit: "%", kind: "official", ...DSIT25, step: 1 },
  { id: "dl_legacy_drift", group: G, label: "Rise in the legacy share each year without investment", value: 1, unit: "pp/yr", kind: "assumption", step: 0.25 },
  { id: "dl_it_legacy", group: G, label: "Fall in the legacy share per £1bn of IT modernisation", value: 1.5, unit: "pp", kind: "assumption", step: 0.1 },
];

/** Money (or people) above a limit: all of it up to the limit, a share `over` of the rest. Cuts are not limited. */
export const absorb = (v: number, cap: number, over: number) => (v <= cap ? v : Math.max(0, cap) + (v - Math.max(0, cap)) * over);

export type DeliveryLevers = { medPlaces: number; nursePlaces: number; teacherTrainees: number; constructionSkills: number; itModernise: number };
export const DELIVERY_ZERO: DeliveryLevers = { medPlaces: 0, nursePlaces: 0, teacherTrainees: 0, constructionSkills: 0, itModernise: 0 };
export const DELIVERY_GROUP = "Delivery capacity: training and systems";
export const DELIVERY_LEVERS = [
  { k: "medPlaces", group: DELIVERY_GROUP, label: "Extra medical school places a year", unit: "k", min: 0, max: 10, step: 0.5, help: "About 7,500 a year today in England. Graduates start work after five years and are fully productive after seven. Raises how much extra NHS money can be used." },
  { k: "nursePlaces", group: DELIVERY_GROUP, label: "Extra nursing degree places a year", unit: "k", min: 0, max: 20, step: 1, help: "Nurses qualify after three years. Raises how much extra NHS money can be used." },
  { k: "teacherTrainees", group: DELIVERY_GROUP, label: "Extra teacher trainees a year", unit: "k", min: 0, max: 15, step: 0.5, help: "Trainees start teaching a year later. They raise how many teachers schools can hire, but posts still need schools money." },
  { k: "constructionSkills", group: DELIVERY_GROUP, label: "Construction skills and apprenticeships", unit: "£bn", min: 0, max: 3, step: 0.1, help: "Trains bricklayers, electricians and site managers. Workers join after two years and raise how much the industry can build." },
  { k: "itModernise", group: DELIVERY_GROUP, label: "Government IT modernisation", unit: "£bn", min: 0, max: 5, step: 0.25, help: "Replaces legacy systems. After about three years it lets the civil service shrink without hiring contractors back, and cuts the legacy share." },
] as const;

export type DeliveryInputs = {
  P: Record<string, number>; n: number;
  a: (t: number) => number; s: (t: number) => number; // policy switch and years since start (as in the engine's paths)
  X: DeliveryLevers & { planningPct: number };
  conPublic: number[]; // extra public construction demand each year, real £bn (positive parts only)
  homesBase: number; // private homes a year before planning reform, thousands
};
export type DeliveryPlan = {
  on: boolean;
  nhsCap: number[]; teachCap: number[]; conCap: number[]; conDemand: number[]; build: number[]; conInfl: number[]; csCap: number[]; legacy: number[];
  doctors: number[]; nurses: number[]; teachersNew: number[]; builders: number[];
  medStudents: number[]; nurseStudents: number[]; trainees: number[]; apprentices: number[];
};

/** Capacity each year: what extra money, hiring and building the system can absorb. */
export function deliveryPlan({ P, n, a, s, X, conPublic, homesBase }: DeliveryInputs): DeliveryPlan {
  const on = (P.dl_on ?? 1) > 0;
  const out: DeliveryPlan = { on, nhsCap: [], teachCap: [], conCap: [], conDemand: [], build: [], conInfl: [], csCap: [], legacy: [],
    doctors: [], nurses: [], teachersNew: [], builders: [], medStudents: [], nurseStudents: [], trainees: [], apprentices: [] };
  const leave = P.dl_leave ?? 0.04;
  let docs = 0, nurses = 0, teach = 0, builders = 0, itCum = 0;
  const medIn: number[] = [], nurseIn: number[] = [], ttIn: number[] = [], apprIn: number[] = [], itIn: number[] = [];
  const my = Math.max(1, Math.round(P.dl_med_years ?? 5)), ny = Math.max(1, Math.round(P.dl_nurse_years ?? 3)), ay = Math.max(1, Math.round(P.dl_appr_years ?? 2)), itl = Math.max(1, P.dl_it_lag ?? 3);
  const inTraining = (arr: number[], t: number, yrs: number) => arr.slice(Math.max(0, t - yrs + 1), t + 1).reduce((x, y) => x + y, 0);
  for (let t = 0; t < n; t++) {
    const since = s(t);
    medIn.push(a(t) * Math.max(0, X.medPlaces)); nurseIn.push(a(t) * Math.max(0, X.nursePlaces)); ttIn.push(a(t) * Math.max(0, X.teacherTrainees));
    apprIn.push((a(t) * Math.max(0, X.constructionSkills) * 1e6) / Math.max(1, P.dl_appr_cost)); // thousands of trainees
    itIn.push(a(t) * X.itModernise);
    // Graduates of each cohort join after the training period; doctors count half in their two foundation years
    docs = docs * (1 - leave) + (t >= my ? medIn[t - my] * P.dl_med_done * 0.5 : 0) + (t >= my + 2 ? medIn[t - my - 2] * P.dl_med_done * 0.5 : 0);
    nurses = nurses * (1 - leave) + (t >= ny ? nurseIn[t - ny] * P.dl_nurse_done : 0);
    teach = teach * (1 - P.dl_teach_leave) + (t >= 1 ? ttIn[t - 1] * P.dl_tt_done : 0);
    builders = builders * (1 - leave) + (t >= ay ? apprIn[t - ay] * P.dl_appr_done : 0);
    out.doctors.push(docs); out.nurses.push(nurses); out.teachersNew.push(teach); out.builders.push(builders);
    out.medStudents.push(inTraining(medIn, t, my)); out.nurseStudents.push(inTraining(nurseIn, t, ny)); out.trainees.push(ttIn[t]); out.apprentices.push(inTraining(apprIn, t, ay));
    // Years of recruitment effort count from the policy start (or from the first year for the baseline)
    const yrs = Math.max(0, since) + 1;
    out.nhsCap.push(P.dl_nhs_slack + P.dl_nhs_grow * (yrs - 1) + docs * P.dl_doc_value + nurses * P.dl_nurse_value);
    out.teachCap.push(P.dl_teach_slack + P.dl_teach_grow * (yrs - 1) + teach);
    const conCap = (P.dl_con_output * (P.dl_con_slack + P.dl_con_grow * (yrs - 1))) / 100 + (builders * P.dl_worker_output) / 1000;
    const priv = (a(t) * Math.max(0, homesBase * (X.planningPct / 100) * Math.min(1, (Math.max(0, since) + 1) / 3)) * (P.output_per_home ?? 220)) / 1000;
    const dem = conPublic[t] + (since >= 0 ? priv : 0);
    const used = absorb(dem, conCap, P.dl_con_over);
    out.conCap.push(conCap); out.conDemand.push(dem); out.build.push(on && dem > 0 ? used / dem : 1);
    out.conInfl.push(on ? (Math.max(0, dem - conCap) / P.dl_con_output) * 100 * P.dl_con_infl : 0);
    // IT pays off after a lag: cumulative spend from itl years ago, ramping in
    itCum += t >= itl ? itIn[t - itl] : 0;
    out.csCap.push(P.dl_cs_slack + Math.max(0, itCum) * P.dl_it_pct);
    out.legacy.push(Math.max(0, Math.min(100, P.dl_legacy + P.dl_legacy_drift * (t + 1) - itIn.slice(0, t + 1).reduce((x, y) => x + y, 0) * P.dl_it_legacy)));
  }
  return out;
}

/** Yearly cost of the training pipelines, real £bn. */
export const pipelineCost = (D: DeliveryPlan, P: Record<string, number>, t: number) =>
  (D.medStudents[t] * P.dl_med_cost + D.nurseStudents[t] * P.dl_nurse_cost + D.trainees[t] * P.dl_tt_cost) / 1000; // thousands × £k = £m → £bn
