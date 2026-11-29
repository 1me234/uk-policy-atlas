// The UK map's data model: one record of additive quantities per local authority district, which add up to
// regions and nations, so every figure on the map is a ratio of sums at whatever level is shown.
//
// Also the link between places and the sandbox: changes made for an area (more council grant for one council, a
// new project at a point on the map) become moves of the national levers the model already has, and a game's
// national levers are shared back out to places by formula so the map can show what a plan means where.
import { Levers, NumKey, YEARS, ZERO } from "../sim/engine";
import { AREA, SUB } from "../sim/subs";
const ENGLAND_AREAS = ["nhs", "nhscap", "schools", "schcap", "skills", "councils"];

export type Level = "nation" | "region" | "lad";
export const NATION: Record<string, { code: string; name: string }> = {
  E: { code: "E92000001", name: "England" }, S: { code: "S92000003", name: "Scotland" },
  W: { code: "W92000004", name: "Wales" }, N: { code: "N92000002", name: "Northern Ireland" },
};
export const UK = "K02000001";
// District codes on the December 2024 boundaries whose finance returns use the 2026 codes.
const ALIAS: Record<string, string> = { E08000016: "E08000038", E08000019: "E08000039" };
const MEGA = 5e9; // contract values above this are framework ceilings, not spending: left out of the sums

export const SERVICES = ["Adult Social Care", "Children Social Care", "Education services", "Housing services", "Highways and transport services", "Public Health", "Cultural and related services", "Environmental and regulatory services", "Planning and development services", "Central services"];
export const BENEFITS = ["State Pension", "Universal Credit", "Personal Independence Payment", "Housing Benefit", "Employment And Support Allowance", "Pension Credit", "Attendance Allowance", "Disability Living Allowance", "Carer's Allowance"];

export type Q = Record<string, number>; // additive quantities
export type Area = { code: string; name: string; level: Level; nation: string; region: string; lads: string[]; q: Q; council?: string; upper?: string; hasCouncil: boolean };
export type World = {
  lads: Record<string, Area>; regions: Record<string, Area>; nations: Record<string, Area>; uk: Area;
  regionOf: (lad: string) => string; nationOf: (lad: string) => string;
  cra: { years: string[]; functions: string[]; perHead: Record<string, Record<string, Record<string, number>>> };
  contracts: { lat: number; lon: number; lad: string; a: any }[];
  geo: any; geoRegion: any; councilsByCode: Record<string, any>;
};

const add = (q: Q, k: string, v: number | null | undefined) => { if (v != null && isFinite(v)) q[k] = (q[k] ?? 0) + v; };
const sumQ = (qs: Q[]) => { const o: Q = {}; for (const q of qs) for (const k in q) o[k] = (o[k] ?? 0) + q[k]; return o; };

export function buildWorld(d: { geo: any; geoRegion: any; lookup: any; pop: any; councils: any; welfareLa: any; schools: any; send: any; efs: any; contracts: any; places: any }): World {
  const { geo, geoRegion, lookup, pop, councils, welfareLa, schools, send, efs, contracts, places } = d;
  const regionCode: Record<string, string> = {};
  for (const f of geoRegion.features) regionCode[f.properties.name] = f.properties.code;
  const nationOf = (c: string) => NATION[c[0]]?.code ?? NATION.E.code;
  const regionOf = (c: string) => c[0] === "E" ? regionCode[lookup.lad[c]?.region] ?? NATION.E.code : nationOf(c);

  // Council accounts: column lookups and the district's share of its county.
  const cols: string[] = councils.columns;
  const col = (s: string) => cols.findIndex((x) => x.includes(s));
  const C = {
    nre: col("NET REVENUE EXPENDITURE"), tse: col("TOTAL SERVICE EXPENDITURE"), ctr: col("COUNCIL TAX REQUIREMENT"),
    res1: [col("Estimated other earmarked financial reserves level at 31 March"), col("Estimated unallocated financial reserves level at 31 March")],
    res0: [col("Estimated other earmarked financial reserves level at 1 April"), col("Estimated unallocated financial reserves level at 1 April")],
    dsg: col("dedicated schools grant adjustment account level at 31 March"), int: col("General fund: Interest costs"),
    svc: Object.fromEntries(SERVICES.map((s) => [s, col(`Service Expenditure - ${s}`)])),
  };
  const byCode: Record<string, any> = {};
  for (const a of councils.authorities) byCode[a.code] = a;
  const efsBy: Record<string, number> = {};
  for (const e of Object.values(efs.councils) as any[]) if (e.code) efsBy[e.code] = (Object.values(e.years) as any[]).reduce((s, y) => s + y.m, 0);
  const codes: string[] = geo.features.map((f: any) => f.properties.code);
  const upperPop: Record<string, number> = {};
  for (const c of codes) { const u = lookup.lad[c]?.upper; if (u && u !== c) upperPop[u] = (upperPop[u] ?? 0) + (pop.areas[c]?.all ?? 0); }
  const councilQ = (q: Q, a: any, share: number) => {
    if (!a) return;
    const v = (i: number) => (i >= 0 && a.values[i] != null ? a.values[i] * share : null);
    add(q, "c_nre", v(C.nre)); add(q, "c_tse", v(C.tse)); add(q, "c_ctr", v(C.ctr)); add(q, "c_int", v(C.int));
    add(q, "c_res1", (v(C.res1[0]) ?? 0) + (v(C.res1[1]) ?? 0)); add(q, "c_res0", (v(C.res0[0]) ?? 0) + (v(C.res0[1]) ?? 0));
    const dsg = v(C.dsg); if (dsg != null) add(q, "c_dsg", Math.min(0, dsg));
    for (const s of SERVICES) add(q, `c_svc:${s}`, v(C.svc[s]));
    add(q, "c_efs", (efsBy[a.code] ?? 0) * share * 1000); // £m → £k
  };

  // Schools by district.
  const F: string[] = schools.fields, fi = (k: string) => F.indexOf(k);
  const S = { lad: fi("lad"), pupils: fi("pupils"), fsm: fi("fsm_pct"), a8: fi("attainment8"), of: fi("ofsted"), phase: fi("phase") };
  const schoolQ: Record<string, Q> = {};
  for (const r of schools.schools) {
    const c = r[S.lad]; if (!c) continue; const q = (schoolQ[c] ??= {});
    add(q, "s_n", 1); add(q, "s_pupils", r[S.pupils]);
    if (r[S.pupils] && r[S.fsm] != null) { add(q, "s_fsm", (r[S.pupils] * r[S.fsm]) / 100); add(q, "s_fsmden", r[S.pupils]); }
    if (r[S.a8] != null) { add(q, "s_a8", r[S.a8]); add(q, "s_a8n", 1); }
    if (r[S.of]) { add(q, `s_of:${r[S.of]}`, 1); add(q, "s_ofn", 1); }
  }

  // Contracts by the buyer's postcode.
  const pcs = places.postcodes as Record<string, [number, number, string]>;
  const pts: World["contracts"] = [];
  const contractQ: Record<string, Q> = {};
  for (const a of contracts.large_awards ?? []) {
    const p = a.postcode && pcs[a.postcode.trim().toUpperCase()]; if (!p) continue;
    pts.push({ lat: p[0], lon: p[1], lad: p[2], a });
    const q = (contractQ[p[2]] ??= {}); add(q, "k_n", 1); if (a.value < MEGA) add(q, "k_v", a.value);
  }

  // Regional spending (Country and Regional Analysis), shared to districts by population.
  const R = places.regional, lastY = R.years.at(-1);
  const lads: Record<string, Area> = {};
  for (const f of geo.features) {
    const c: string = f.properties.code, lk = lookup.lad[c], p = pop.areas[c] ?? {}, q: Q = {};
    add(q, "pop", p.all); add(q, "u18", p.u18); add(q, "o65", p.o65);
    const reg = regionOf(c), cra = R.per_head[reg]?.[lastY] ?? R.per_head[nationOf(c)]?.[lastY];
    if (cra) for (const fn of R.functions) add(q, `cra:${fn}`, (cra[fn] ?? 0) * (p.all ?? 0));
    const own = byCode[ALIAS[c] ?? c], up = lk?.upper && lk.upper !== c ? lk.upper : null;
    if (c[0] === "E") {
      councilQ(q, own, 1);
      if (up && byCode[up]) councilQ(q, byCode[up], (p.all ?? 0) / (upperPop[up] || 1));
    }
    const wl = welfareLa.la[ALIAS[c] ?? c] ?? welfareLa.la[c];
    if (wl) { for (const b of BENEFITS) add(q, `wb:${b}`, wl[b]); add(q, "wb:Total", wl.Total); add(q, "wb:2019", wl.total_2019); add(q, "wb:popden", p.all); }
    const se = send.la[up ?? c] ?? send.la[c];
    if (se) { const share = up ? (p.all ?? 0) / (upperPop[up] || 1) : 1; add(q, "ehc", (se.plans[send.years.at(-1)] ?? 0) * share); add(q, "ehc0", (se.plans[send.years[0]] ?? 0) * share); add(q, "ehcden", p.u18); }
    Object.assign(q, sumQ([q, schoolQ[c] ?? {}, contractQ[c] ?? {}]));
    lads[c] = { code: c, name: f.properties.name, level: "lad", nation: nationOf(c), region: reg, lads: [c], q, council: own?.name, upper: up ? lk.upper_name : undefined, hasCouncil: !!own };
  }
  const group = (key: (c: string) => string, level: Level, names: Record<string, string>) => {
    const out: Record<string, Area> = {};
    for (const c of codes) { const k = key(c); (out[k] ??= { code: k, name: names[k] ?? k, level, nation: nationOf(c), region: level === "region" ? k : "", lads: [], q: {}, hasCouncil: false }).lads.push(c); }
    for (const a of Object.values(out)) { a.q = sumQ(a.lads.map((c) => lads[c].q)); a.hasCouncil = a.lads.some((c) => lads[c].hasCouncil); }
    return out;
  };
  const natNames = Object.fromEntries(Object.values(NATION).map((n) => [n.code, n.name]));
  const regNames = { ...natNames, ...Object.fromEntries(Object.entries(regionCode).map(([n, c]) => [c, n])) };
  const regions = group(regionOf, "region", regNames), nations = group(nationOf, "nation", natNames);
  const uk: Area = { code: UK, name: "United Kingdom", level: "nation", nation: UK, region: "", lads: codes, q: sumQ(codes.map((c) => lads[c].q)), hasCouncil: true };
  return { lads, regions, nations, uk, regionOf, nationOf, cra: { years: R.years, functions: R.functions, perHead: R.per_head }, contracts: pts, geo, geoRegion, councilsByCode: byCode };
}

// ---------- Metrics ----------
export type Metric = { k: string; group: string; label: string; unit: string; v: (q: Q) => number | null; note?: string; hib?: boolean | null; diverging?: boolean };
const r = (a: number | undefined, b: number | undefined, m = 1) => (a == null || !b ? null : (a / b) * m);
const CRA_SHOW: [string, string][] = [["Total Expenditure on Services", "All public spending on services"], ["7. Health", "Health"], ["9. Education", "Education"], ["10. Social protection", "Social protection (benefits, care)"], ["of which: transport", "Transport"], ["3. Public order and safety", "Police, courts and prisons"], ["6. Housing and community amenities", "Housing and community"], ["of which: enterprise and economic development", "Enterprise and economic development"], ["of which: science and technology", "Science and technology"], ["5. Environment protection", "Environment"]];
export const METRICS: Metric[] = [
  { k: "pop", group: "People", label: "Population, mid-2025", unit: "people", v: (q) => q.pop ?? null },
  { k: "u18", group: "People", label: "Children (under 18), % of residents", unit: "%", v: (q) => r(q.u18, q.pop, 100) },
  { k: "o65", group: "People", label: "Aged 65 and over, % of residents", unit: "%", v: (q) => r(q.o65, q.pop, 100) },
  { k: "dep", group: "People", label: "Older people per 100 of working age (16 to 64)", unit: "per 100", v: (q) => r(q.o65, (q.pop ?? 0) - (q.u18 ?? 0) - (q.o65 ?? 0), 100), note: "Rough dependency ratio: under-18s are counted out of working age." },
  ...CRA_SHOW.map(([f, l]) => ({ k: `cra:${f}`, group: "Public spending (all of government)", label: `${l}, £ per head, 2023-24`, unit: "£/head", v: (q: Q) => r(q[`cra:${f}`], q.pop), note: "HM Treasury's Country and Regional Analysis gives this for nations and English regions only: a council area shows its region's figure." })),
  { k: "c_tse", group: "Councils (England)", label: "Council service spending, £ per head, 2025-26", unit: "£/head", v: (q) => r(q.c_tse, q.pop, 1000), note: "Two-tier areas add the county's spending, shared by population. Councils in Scotland, Wales and Northern Ireland report separately and are not yet included." },
  ...SERVICES.slice(0, 6).map((s) => ({ k: `c_svc:${s}`, group: "Councils (England)", label: `${s}, £ per head`, unit: "£/head", v: (q: Q) => r(q[`c_svc:${s}`], q.pop, 1000) })),
  { k: "c_res", group: "Councils (England)", label: "Usable reserves, % of net revenue spending", unit: "%", v: (q) => r(q.c_res1, q.c_nre, 100), hib: true, note: "Under about 10% leaves little cushion against an overspend." },
  { k: "c_resch", group: "Councils (England)", label: "Change in usable reserves during 2025-26", unit: "%", v: (q) => (q.c_res0 ? ((q.c_res1 ?? 0) / q.c_res0 - 1) * 100 : null), hib: true, diverging: true },
  { k: "c_dsg", group: "Councils (England)", label: "Special needs (high-needs) deficit, £ per child", unit: "£/child", v: (q) => (q.c_nre ? r(-(q.c_dsg ?? 0), q.u18, 1000) : null), hib: false },
  { k: "c_efs", group: "Councils (England)", label: "Exceptional financial support since 2020-21, £ per head", unit: "£/head", v: (q) => (q.c_nre ? r(q.c_efs ?? 0, q.pop, 1000) : null), hib: false, note: "Permission to pay day-to-day costs from borrowing or asset sales: a sign a council cannot balance its budget." },
  { k: "c_int", group: "Councils (England)", label: "Interest costs, % of net revenue spending", unit: "%", v: (q) => r(q.c_int, q.c_nre, 100), hib: false },
  { k: "c_ctr", group: "Councils (England)", label: "Council tax raised, £ per head", unit: "£/head", v: (q) => r(q.c_ctr, q.pop, 1000) },
  { k: "ehc", group: "Councils (England)", label: "EHC plans (special needs) per 1,000 children", unit: "per 1,000", v: (q) => r(q.ehc, q.ehcden, 1000) },
  { k: "wb:Total", group: "Benefits (Great Britain)", label: "All DWP benefits, £ per head, 2024-25", unit: "£/head", v: (q) => r(q["wb:Total"], q["wb:popden"], 1e6) },
  ...["Universal Credit", "State Pension", "Personal Independence Payment", "Housing Benefit"].map((b) => ({ k: `wb:${b}`, group: "Benefits (Great Britain)", label: `${b}, £ per head`, unit: "£/head", v: (q: Q) => r(q[`wb:${b}`], q["wb:popden"], 1e6) })),
  { k: "wbg", group: "Benefits (Great Britain)", label: "Growth in benefit spending since 2019-20 (cash)", unit: "%", v: (q) => (q["wb:2019"] ? ((q["wb:Total"] ?? 0) / q["wb:2019"] - 1) * 100 : null) },
  { k: "s_fsm", group: "Schools (England)", label: "Pupils on free school meals, %", unit: "%", v: (q) => r(q.s_fsm, q.s_fsmden, 100) },
  { k: "s_a8", group: "Schools (England)", label: "Average Attainment 8 score of secondary schools", unit: "score", v: (q) => r(q.s_a8, q.s_a8n), hib: true },
  { k: "s_weak", group: "Schools (England)", label: "Schools judged weak or causing concern by Ofsted, %", unit: "%", v: (q) => r((q["s_of:weak"] ?? 0) + (q["s_of:concern"] ?? 0), q.s_ofn, 100), hib: false },
  { k: "k_v", group: "Contracts", label: "Value of large contracts awarded by buyers based here, £ per head", unit: "£/head", v: (q) => (q.pop ? (q.k_v ?? 0) / q.pop : null), note: "Contract awards over £1m in the past year, placed by the buyer's postcode (often a head office). Framework ceilings over £5bn are left out." },
  { k: "k_n", group: "Contracts", label: "Number of large contracts awarded by buyers based here", unit: "contracts", v: (q) => q.k_n ?? 0 },
];

// ---------- The plan for places ----------
export type ChangeKind = "councilGrant" | "socialCare" | "highNeeds" | "schools" | "housing" | "nhs" | "investment" | "project" | "block";
export const KINDS: Record<ChangeKind, { label: string; lever: NumKey; england: boolean; help: string }> = {
  councilGrant: { label: "Council core grant", lever: "councils", england: true, help: "Extra (or less) general grant for the councils here, shared between district and county by population in two-tier areas." },
  socialCare: { label: "Adult social care", lever: "socialCare", england: true, help: "Ring-fenced care money. Part buys care capacity, which frees hospital beds; the rest eases council budgets." },
  highNeeds: { label: "Special needs (high-needs) funding", lever: "highNeeds", england: true, help: "Goes to the council's dedicated schools grant and pays down its special needs deficit first." },
  schools: { label: "Schools", lever: "schools", england: true, help: "Added to the core schools budget for schools here." },
  housing: { label: "Social and affordable housing grant", lever: "housebuilding", england: true, help: "Homes complete about two years after the money is spent." },
  nhs: { label: "NHS services here", lever: "nhs", england: true, help: "Extra NHS England money directed to the integrated care boards covering this area." },
  investment: { label: "Local infrastructure investment", lever: "capital", england: false, help: "Roads, rail, flood defences, regeneration: capital spending that raises the economy's capacity over time." },
  project: { label: "A new project at a point on the map", lever: "capital", england: false, help: "A named scheme with a total cost spread over its build years. Click the map to place it." },
  block: { label: "Extra block grant to the devolved government", lever: "otherDept", england: false, help: "Money for the Scottish Government, Welsh Government or Northern Ireland Executive to spend on devolved services." },
};
export type Change = { id: string; area: string; areaName: string; level: Level; kind: ChangeKind; m: number; from: number; years?: number; name?: string; lat?: number; lon?: number };
/** £m a year a change adds in year t (projects spread their total over their build years). */
export const changeAt = (c: Change, t: number) => (t < c.from ? 0 : c.kind === "project" ? (t < c.from + (c.years ?? 1) ? c.m / (c.years ?? 1) : 0) : c.m);
/** National lever moves (£bn) implied by the plan in year t. */
export function leverDeltas(plan: Change[], t: number): Partial<Record<NumKey, number>> {
  const out: Partial<Record<NumKey, number>> = {};
  for (const c of plan) { const k = KINDS[c.kind].lever, v = changeAt(c, t) / 1000; if (v) out[k] = (out[k] ?? 0) + v; }
  for (const k in out) out[k as NumKey] = Math.round(out[k as NumKey]! * 1000) / 1000;
  return out;
}
export const applyDeltas = (L: Levers, d: Partial<Record<NumKey, number>>, sign = 1): Levers => {
  const x: any = { ...ZERO, ...L };
  for (const [k, v] of Object.entries(d)) x[k] = Math.round(((x[k] ?? 0) + sign * (v ?? 0)) * 1000) / 1000;
  return x;
};

// ---------- A game's national plan, shared out to places ----------
// Each national lever reaches places in proportion to what it pays for today. England-only budgets (councils,
// care, schools, the NHS, housing) give the devolved governments Barnett consequentials, shared to their areas
// at England's average per head. Changes the player aimed at one place go to that place instead.
type Share = { lever: NumKey; label: string; key: (q: Q) => number; england: boolean; pct?: boolean };
const SHARES: Share[] = [
  { lever: "councils", label: "Council grant", key: (q) => q.c_nre ?? 0, england: true },
  { lever: "socialCare", label: "Adult social care", key: (q) => q["c_svc:Adult Social Care"] ?? 0, england: true },
  { lever: "highNeeds", label: "High-needs (SEND)", key: (q) => q.u18 ?? 0, england: true },
  { lever: "schools", label: "Schools", key: (q) => q.s_pupils ?? 0, england: true },
  { lever: "earlyYears", label: "Early years", key: (q) => q.u18 ?? 0, england: true },
  { lever: "housebuilding", label: "Housing grant", key: (q) => q.pop ?? 0, england: true },
  { lever: "nhs", label: "NHS", key: (q) => q.pop ?? 0, england: true },
  { lever: "capital", label: "Public investment", key: (q) => q.pop ?? 0, england: false },
  { lever: "welfare", label: "Other welfare", key: (q) => q["wb:Total"] ?? 0, england: false },
];
const PCT: { lever: NumKey; label: string; key: string[] }[] = [
  { lever: "ucStandardPct", label: "Universal Credit", key: ["Universal Credit"] },
  { lever: "statePensionPct", label: "State Pension", key: ["State Pension"] },
  { lever: "healthBenefitsPct", label: "Health and disability benefits", key: ["Personal Independence Payment", "Employment And Support Allowance"] },
];
/** £ a year reaching each district from a game's levers in year t, by budget line. `targeted` is the player's place plan. */
export function shareOut(W: World, L: Levers, targeted: Change[], t: number): { byLad: Record<string, Record<string, number>>; lines: string[] } {
  const byLad: Record<string, Record<string, number>> = {}, lines = new Set<string>();
  const put = (c: string, line: string, v: number) => { if (!v) return; (byLad[c] ??= {})[line] = (byLad[c][line] ?? 0) + v; lines.add(line); };
  const deltas = leverDeltas(targeted, t);
  const lads = Object.values(W.lads), eng = lads.filter((a) => a.nation === NATION.E.code), engPop = eng.reduce((s, a) => s + (a.q.pop ?? 0), 0);
  for (const s of SHARES) {
    const bn = ((L as any)[s.lever] ?? 0) - (deltas[s.lever] ?? 0); if (!bn) continue;
    const pool = s.england ? eng : lads, tot = pool.reduce((x, a) => x + s.key(a.q), 0); if (!tot) continue;
    for (const a of pool) put(a.code, s.label, (bn * 1e9 * s.key(a.q)) / tot);
    if (s.england) for (const a of lads) if (a.nation !== NATION.E.code) put(a.code, "Barnett consequentials", (bn * 1e9 * (a.q.pop ?? 0)) / engPop);
  }
  // Money targeted at spending subsections (subs.ts): England-only areas by what drives them, with Barnett
  // consequentials for the devolved nations; UK-wide areas by population (benefits by benefit spending).
  for (const [id, bn] of Object.entries(L.subs ?? {})) {
    const sb = SUB[id]; if (!bn || !sb) continue;
    const ar = AREA[sb.area], england = ENGLAND_AREAS.includes(sb.area), line = `Spending in detail: ${ar.label.replace(/ \(.*\)$/, "")}`;
    const key = (q: Q) => sb.area.startsWith("sch") || sb.area === "skills" ? q.s_pupils ?? 0 : sb.area === "councils" ? q.c_nre ?? 0 : sb.area === "welfare" ? q["wb:Total"] ?? 0 : q.pop ?? 0;
    const pool = england ? eng : lads, tot = pool.reduce((x, a) => x + key(a.q), 0); if (!tot) continue;
    for (const a of pool) put(a.code, line, (bn * 1e9 * key(a.q)) / tot);
    if (england) for (const a of lads) if (a.nation !== NATION.E.code) put(a.code, "Barnett consequentials", (ar.barnett * bn * 1e9 * (a.q.pop ?? 0)) / engPop);
  }
  for (const p of PCT) {
    const pct = (L as any)[p.lever] ?? 0; if (!pct) continue;
    for (const a of lads) put(a.code, p.label, p.key.reduce((x, b) => x + (a.q[`wb:${b}`] ?? 0), 0) * 1e6 * (pct / 100));
  }
  for (const c of targeted) {
    const v = changeAt(c, t) * 1e6; if (!v) continue;
    const area = c.level === "lad" ? [W.lads[c.area]] : (c.level === "region" ? Object.values(W.lads).filter((a) => a.region === c.area) : Object.values(W.lads).filter((a) => a.nation === c.area || c.area === UK));
    const tot = area.reduce((x, a) => x + (a?.q.pop ?? 0), 0);
    for (const a of area) if (a) put(a.code, `Your changes: ${KINDS[c.kind].label.toLowerCase()}`, (v * (a.q.pop ?? 0)) / (tot || 1));
  }
  return { byLad, lines: [...lines] };
}

export const yearLabel = (t: number) => YEARS[t] ?? "";
