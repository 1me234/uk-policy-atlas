// Who the extra (or missing) visa holders are: splits the model's route-by-route change in residents by nationality,
// world region, age, sex, skill level and where in the UK they live. Uses the Home Office and ONS mixes in visas.json.
import type { Result } from "./engine";
import { AGE_BANDS, Route, ROUTE_ORIGIN, ROUTE_PROFILE, ROUTES } from "./migration";

export type Visas = any; // public/data/visas.json
type Mix = [string, number][];

const norm = (m: Mix): Mix => { const t = m.reduce((s, [, v]) => s + v, 0) || 1; return m.map(([k, v]) => [k, v / t]); };
const last = (a: number[]) => a[a.length - 1];

/** Nationality mix (top ten plus "Other") of the latest year's grants for each origin group. */
export function nationalityMix(V: Visas): Record<string, Mix> {
  const g = V.grants.series, tot = { worker: last(g["Worker"]), care: last(g["Worker"]), study: last(g["Sponsored study"]), family: last(g["Family: Partner"]) + last(g["Family: Child"]) + last(g["Family: Other"]), seasonal: last(g["Temporary Worker"]) };
  const top = (list: any[], total: number): Mix => { const t = list.slice(0, 10).map((r) => [r[0], r[1]] as [string, number]); return norm([...t, ["Other", Math.max(0, total - t.reduce((s, x) => s + x[1], 0))]]); };
  return { worker: top(V.top_nationalities.worker, tot.worker), care: top(V.top_nationalities.worker, tot.care), study: top(V.top_nationalities.study, tot.study), family: top(V.top_nationalities.family, tot.family), seasonal: top(V.top_nationalities.work, last(g["Work visas"])) };
}
/** World-region mix of the latest year's grants by visa group. */
export function regionMix(V: Visas): Record<string, Mix> {
  const m = (grp: string): Mix => norm(Object.entries(V.by_region[grp].series as Record<string, number[]>).map(([k, v]) => [k, last(v)] as [string, number]).filter(([k]) => k && k !== "Other" && k !== "*"));
  return { worker: m("Work"), care: m("Work"), study: m("Study"), family: m("Family"), seasonal: m("Work") };
}
/** Where international migrants arrived, mid-2024 to mid-2025, by English region and devolved nation. */
export function placeMix(V: Visas): Mix {
  const rows = V.areas.rows as any[][];
  const pick = rows.filter((r) => r[2] === "Region" || (r[2] === "Country" && ["WALES", "SCOTLAND", "NORTHERN IRELAND"].includes(r[1])));
  return norm(pick.map((r) => [r[1], r[4] ?? 0]));
}

export type Breakdown = { route: Mix; nationality: Mix; region: Mix; age: Mix; sex: Mix; skill: Mix; place: Mix; total: number };
/** Thousands of people, signed, at year t: scenario minus comparison (baseline paths by default). */
export function visaBreakdown(V: Visas, R1: Result, t: number, R0?: Result): Breakdown {
  const S = R1.S as any, Z = (R0 ? R0.S : R1.SB) as any;
  const d = (r: Route) => (S[`visaRes_${r}`]?.[t] ?? 0) - (Z[`visaRes_${r}`]?.[t] ?? 0);
  const nat = nationalityMix(V), reg = regionMix(V), place = placeMix(V);
  const acc = () => new Map<string, number>();
  const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  const N = acc(), Rg = acc(), A = acc(), Sx = acc(), Sk = acc(), Pl = acc();
  const route: Mix = [];
  let total = 0;
  for (const { id, label } of ROUTES) {
    const x = d(id); total += x;
    route.push([label, x]);
    if (Math.abs(x) < 1e-9) continue;
    const o = ROUTE_ORIGIN[id], p = ROUTE_PROFILE[id];
    nat[o].forEach(([k, s]) => add(N, k, x * s));
    reg[o].forEach(([k, s]) => add(Rg, k, x * s));
    p.age.forEach((s, i) => add(A, AGE_BANDS[i], x * s));
    add(Sx, "Women and girls", x * p.female); add(Sx, "Men and boys", x * (1 - p.female));
    add(Sk, p.age[0] > 0.3 ? "Children and dependants (mixed)" : p.skill, x);
    place.forEach(([k, s]) => add(Pl, k, x * s));
  }
  const arr = (m: Map<string, number>, sort = true): Mix => { const a = [...m.entries()]; return sort ? a.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])) : a; };
  return { route, nationality: arr(N), region: arr(Rg), age: AGE_BANDS.map((b) => [b, A.get(b) ?? 0]), sex: arr(Sx, false), skill: arr(Sk), place: arr(Pl), total };
}

export const titleCase = (s: string) => s !== s.toUpperCase() ? s : s.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()).replace(/ (And|The|Of) /g, (m) => m.toLowerCase());
