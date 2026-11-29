// Missions: targets a government sets itself, judged against the model's projection.
//
// A mission is one measure, a target and a year. The measure is read from a model run, so the same mission can be
// checked in the simulator, in a sandbox game and across uncertainty draws (the share of draws that hit it is the
// chance of success). Missions are saved per sandbox game, in the simulator's own list, and on the programme page.
import type { Result } from "../sim/engine";
import { YEARS } from "../sim/engine";

export type Metric = { id: string; label: string; unit: string; dp: number; better: "lower" | "higher"; get: (R: Result, t: number) => number; note?: string };
const cum = (a: number[], t: number) => a.slice(0, t + 1).reduce((x, y) => x + y, 0);
export const METRICS_M: Metric[] = [
  { id: "waiting", label: "NHS waiting list", unit: "m", dp: 2, better: "lower", get: (R, t) => R.waiting[t] / 1e6 },
  { id: "debt", label: "Public sector net debt", unit: "% of GDP", dp: 1, better: "lower", get: (R, t) => R.psndPct[t] },
  { id: "psnb", label: "Borrowing", unit: "£bn", dp: 1, better: "lower", get: (R, t) => R.psnb[t] },
  { id: "currentBudget", label: "Current budget surplus", unit: "£bn", dp: 1, better: "higher", get: (R, t) => -R.cbd[t], note: "The stability rule needs this at or above zero in 2029-30." },
  { id: "gdp", label: "Real GDP level against the baseline", unit: "%", dp: 2, better: "higher", get: (R, t) => R.gdpPct[t] },
  { id: "employment", label: "Employment against the baseline", unit: "k", dp: 0, better: "higher", get: (R, t) => R.employmentK[t] },
  { id: "homesCum", label: "Homes built since 2026-27 (England)", unit: "k", dp: 0, better: "higher", get: (R, t) => cum(R.S.homes, t) },
  { id: "homesYear", label: "Homes built that year (England)", unit: "k", dp: 0, better: "higher", get: (R, t) => R.S.homes[t] },
  { id: "childPov", label: "Children in relative poverty", unit: "m", dp: 2, better: "lower", get: (R, t) => R.S.childPov[t] },
  { id: "ta", label: "Households in temporary accommodation", unit: "k", dp: 0, better: "lower", get: (R, t) => R.S.ta[t] },
  { id: "teachers", label: "Teachers (FTE)", unit: "k", dp: 1, better: "higher", get: (R, t) => R.S.teachers[t] },
  { id: "police", label: "Police officers", unit: "k", dp: 1, better: "higher", get: (R, t) => R.S.police[t] },
  { id: "prisonSpare", label: "Spare prison places", unit: "k", dp: 1, better: "higher", get: (R, t) => R.S.prisonCap[t] - R.S.prisonPop[t] },
  { id: "hotels", label: "People in asylum hotels", unit: "k", dp: 1, better: "lower", get: (R, t) => R.S.asyHotels[t] },
  { id: "arrivals", label: "Small boat arrivals a year", unit: "k", dp: 1, better: "lower", get: (R, t) => R.S.asyArrivals[t] },
  { id: "defence", label: "Defence spending", unit: "% of GDP", dp: 2, better: "higher", get: (R, t) => R.defencePct[t] },
  { id: "legacy", label: "Legacy government IT", unit: "% of systems", dp: 0, better: "lower", get: (R, t) => R.S.dl_legacy?.[t] ?? 0 },
  { id: "doctors", label: "Extra doctors from new training places", unit: "k", dp: 1, better: "higher", get: (R, t) => R.S.dl_doctors?.[t] ?? 0 },
  { id: "laReserves", label: "Council usable reserves (England)", unit: "£bn", dp: 1, better: "higher", get: (R, t) => R.laReserves[t] },
];
export const METRIC_M = Object.fromEntries(METRICS_M.map((m) => [m.id, m]));

export type Mission = { id: string; metric: string; target: number; year: number; name?: string; note?: string };
export const PRESET_MISSIONS: Mission[] = [
  { id: "homes", name: "Build 1.5 million homes", metric: "homesCum", target: 1500, year: 4, note: "Over the five years 2026-27 to 2030-31. The government's own target is 1.5 million in England this Parliament." },
  { id: "nhs", name: "Bring the waiting list under 4 million", metric: "waiting", target: 4, year: 3 },
  { id: "rule", name: "Balance the current budget", metric: "currentBudget", target: 0, year: 3, note: "The stability rule, assessed in 2029-30." },
  { id: "debt", name: "Debt below 95% of GDP", metric: "debt", target: 95, year: 4 },
  { id: "pov", name: "Cut child poverty to 3.5 million", metric: "childPov", target: 3.5, year: 4 },
  { id: "hotels", name: "Close the asylum hotels", metric: "hotels", target: 0.1, year: 3 },
  { id: "prisons", name: "Keep 3,000 prison places spare", metric: "prisonSpare", target: 3, year: 2 },
  { id: "defence", name: "Defence at 3.5% of GDP", metric: "defence", target: 3.5, year: 9, note: "The NATO pledge of June 2025 is 3.5% on core defence by 2035." },
  { id: "growth", name: "GDP 2% above the forecast path", metric: "gdp", target: 2, year: 9 },
];

export const missionName = (m: Mission) => m.name || `${METRIC_M[m.metric]?.label ?? m.metric} ${METRIC_M[m.metric]?.better === "lower" ? "at or below" : "at or above"} ${m.target}${METRIC_M[m.metric]?.unit ? " " + METRIC_M[m.metric].unit : ""} by ${YEARS[m.year]}`;
export const missionValue = (m: Mission, R: Result) => { const M = METRIC_M[m.metric]; return M ? M.get(R, Math.min(YEARS.length - 1, m.year)) : NaN; };
export const missionMet = (m: Mission, v: number) => (METRIC_M[m.metric]?.better === "lower" ? v <= m.target : v >= m.target);
/** How far along the way from the baseline to the target the plan gets (1 = met). */
export function missionProgress(m: Mission, R: Result, R0: Result) {
  const v = missionValue(m, R), b = missionValue(m, R0);
  if (missionMet(m, v)) return 1;
  if (missionMet(m, b) || m.target === b) return 0;
  return Math.max(0, Math.min(1, (v - b) / (m.target - b)));
}
export const newMissionId = () => Math.random().toString(36).slice(2, 9);
