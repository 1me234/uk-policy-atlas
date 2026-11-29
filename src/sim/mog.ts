// Machinery of government: create, rename, merge, split and abolish departments, move functions between them,
// or stop doing a function altogether. Each change costs money and disrupts the services it touches for a while;
// mergers save some corporate and senior posts once they bed in. Effects reach the simulator as lever moves:
// a dedicated `mogCost` line for money, and temporary cuts in a function's output for disruption (funded, so they
// cost nothing extra but deliver less). Numbers marked as assumptions are chosen for the atlas; sources are given
// where there are any (NAO 2010, Institute for Government 2010).
import { Levers, NumKey, YEARS, ZERO } from "./engine";
import type { Turn } from "./campaign";

export type Fn = { id: string; label: string; home: string; line: string; share: number; staffShare: number; lever?: NumKey; pct?: boolean; note?: string };
export type Dept = { id: string; name: string; fns: string[]; created?: number };
export type MogOp =
  | { t: number; op: "create"; id: string; name: string }
  | { t: number; op: "rename"; dept: string; name: string }
  | { t: number; op: "move"; fn: string; to: string }
  | { t: number; op: "abolish"; dept: string; into?: string } // into: the department that takes its functions (a merger)
  | { t: number; op: "end"; fn: string }
  | { t: number; op: "restore"; fn: string; to: string };

// Parameters (assumptions unless a source is named)
export const MOG_P = {
  createOneOff: 0.015, // £bn: NAO, Reorganising central government (2010), about £15m per reorganisation
  createRunning: 0.008, // £bn a year: a permanent secretary's office, board, private offices, communications
  abolishOneOff: 0.015, // £bn, as above
  moveOneOff: 0.002, moveOneOffPerStaff: 0.000001, // £2m plus £1k per civil servant moved (IT, estates, contracts)
  renameOneOff: 0.001, // signage, branding, IT
  dip: 5, dipYears: 2, // % output lost in a reorganised function in its first year, recovering over two years (IfG 2010)
  corpShare: 0.15, overlap: 0.2, costPerStaff: 0.045, // merged corporate functions: 15% of staff, a fifth of them saved, £45k each with on-costs
  topTeam: 0.008, // £bn a year saved per department abolished into another (senior team and private office)
  saveRamp: [0, 0.5, 1], // share of merger savings reached in the year of the change, the next, and after
  severance: 0.026, // £bn per thousand staff made redundant when a function ends (0.75 × a £35k salary)
};

// Today's departments and the functions the simulator can see. `line` is the RDEL line in the spending plans,
// `share` is the function's share of that line, and `staffShare` its share of the department's civil servants.
export const FUNCTIONS: Fn[] = [
  { id: "nhs", label: "NHS England and hospitals", home: "dhsc", line: "Health and Social Care", share: 0.92, staffShare: 0.6, lever: "nhs" },
  { id: "care", label: "Adult social care and public health", home: "dhsc", line: "Health and Social Care", share: 0.08, staffShare: 0.4, lever: "socialCare" },
  { id: "schools", label: "Schools", home: "dfe", line: "Education", share: 0.7, staffShare: 0.5, lever: "schools" },
  { id: "send", label: "Special educational needs", home: "dfe", line: "Education", share: 0.12, staffShare: 0.1, lever: "highNeeds" },
  { id: "early", label: "Childcare and early years", home: "dfe", line: "Education", share: 0.08, staffShare: 0.1, lever: "earlyYears" },
  { id: "skills", label: "Further education and skills", home: "dfe", line: "Education", share: 0.1, staffShare: 0.3 },
  { id: "police", label: "Policing and crime", home: "ho", line: "Home Office", share: 0.55, staffShare: 0.3, lever: "dHO", pct: true },
  { id: "borders", label: "Borders, asylum and immigration", home: "ho", line: "Home Office", share: 0.45, staffShare: 0.7, lever: "dHO", pct: true },
  { id: "prisons", label: "Prisons and probation", home: "moj", line: "Justice", share: 0.55, staffShare: 0.7, lever: "dMoJ", pct: true },
  { id: "courts", label: "Courts and tribunals", home: "moj", line: "Justice", share: 0.45, staffShare: 0.3, lever: "dMoJ", pct: true },
  { id: "prosecution", label: "Prosecutions and government legal advice", home: "law", line: "Law Officers' Departments", share: 1, staffShare: 1 },
  { id: "defence", label: "Defence", home: "mod", line: "Defence", share: 1, staffShare: 1, lever: "defence" },
  { id: "diplomacy", label: "Diplomacy and consular services", home: "fcdo", line: "Foreign, Commonwealth and Development Office", share: 0.5, staffShare: 0.7, lever: "dFCDO", pct: true },
  { id: "aid", label: "Overseas aid", home: "fcdo", line: "Foreign, Commonwealth and Development Office", share: 0.5, staffShare: 0.3, lever: "dFCDO", pct: true },
  { id: "localgov", label: "Local government funding", home: "mhclg", line: "MHCLG - Local Government", share: 1, staffShare: 0.4, lever: "councils" },
  { id: "housing", label: "Housing, planning and communities", home: "mhclg", line: "MHCLG - Housing and Communities", share: 1, staffShare: 0.6, lever: "housebuilding" },
  { id: "culture", label: "Culture, media and sport", home: "dcms", line: "Culture, Media and Sport", share: 1, staffShare: 1, lever: "dDCMS", pct: true },
  { id: "science", label: "Science, research and technology", home: "dsit", line: "Science, Innovation and Technology", share: 1, staffShare: 1, lever: "dDSIT", pct: true },
  { id: "transport", label: "Transport", home: "dft", line: "Transport", share: 1, staffShare: 1, lever: "dDfT", pct: true },
  { id: "energy", label: "Energy and net zero", home: "desnz", line: "Energy Security and Net Zero", share: 1, staffShare: 1, lever: "dDESNZ", pct: true },
  { id: "environment", label: "Environment, food and farming", home: "defra", line: "Environment, Food and Rural Affairs", share: 1, staffShare: 1, lever: "dDEFRA", pct: true },
  { id: "trade", label: "Business, trade and industry", home: "dbt", line: "Business and Trade", share: 1, staffShare: 1 },
  { id: "jobcentres", label: "Jobcentres, benefit assessments and pensions administration", home: "dwp", line: "Work and Pensions", share: 1, staffShare: 1, lever: "dDWP", pct: true },
  { id: "tax", label: "Tax collection", home: "hmrc", line: "HM Revenue and Customs", share: 1, staffShare: 1, lever: "dHMRC", pct: true },
  { id: "treasury", label: "Treasury: spending control and economic policy", home: "hmt", line: "HM Treasury", share: 1, staffShare: 1 },
  { id: "centre", label: "Cabinet Office: the centre of government", home: "co", line: "Cabinet Office", share: 1, staffShare: 1 },
];
export const DEPTS0: Dept[] = [
  ["dhsc", "Department of Health and Social Care"], ["dfe", "Department for Education"], ["ho", "Home Office"], ["moj", "Ministry of Justice"],
  ["law", "Attorney General's Office and Crown Prosecution Service"], ["mod", "Ministry of Defence"], ["fcdo", "Foreign, Commonwealth and Development Office"],
  ["mhclg", "Ministry of Housing, Communities and Local Government"], ["dcms", "Department for Culture, Media and Sport"], ["dsit", "Department for Science, Innovation and Technology"],
  ["dft", "Department for Transport"], ["desnz", "Department for Energy Security and Net Zero"], ["defra", "Department for Environment, Food and Rural Affairs"],
  ["dbt", "Department for Business and Trade"], ["dwp", "Department for Work and Pensions"], ["hmrc", "HM Revenue and Customs"], ["hmt", "HM Treasury"], ["co", "Cabinet Office"],
].map(([id, name]) => ({ id, name, fns: FUNCTIONS.filter((f) => f.home === id).map((f) => f.id) }));
// Civil service headcount: which organisation in the staff statistics each department is
const STAFF_ORG: Record<string, string> = { dhsc: "Department of Health and Social Care", dfe: "Department for Education", ho: "Home Office", moj: "Ministry of Justice", law: "Attorney General's Departments",
  mod: "Ministry of Defence", fcdo: "Foreign, Commonwealth and Development Office", mhclg: "Ministry of Housing, Communities and Local Government", dcms: "Department for Culture, Media and Sport",
  dsit: "Department for Science, Innovation and Technology", dft: "Department for Transport", desnz: "Department for Energy Security and Net Zero", defra: "Department for Environment, Food and Rural Affairs",
  dbt: "Department for Business and Trade", dwp: "Department for Work and Pensions", hmrc: "HM Revenue and Customs", hmt: "HM Treasury", co: "Cabinet Office" };

/** Budgets (£bn) and staff (thousands) per function, from the spending plans and civil service statistics. */
export type FnData = Record<string, { bn: number; staffK: number }>;
export function fnData(spending: any, civil: any): FnData {
  const rows = (spending?.tables?.rdel_plans?.rows ?? []) as { label: string; values?: number[] }[];
  const orgs = (civil?.organisations ?? []) as { parent: string; headcount: number; is_total: boolean; name: string }[];
  const staff = (dept: string) => { const o = orgs.filter((x) => x.parent === STAFF_ORG[dept]); return ((o.find((x) => x.is_total) ?? o[0])?.headcount ?? 0) / 1000; };
  return Object.fromEntries(FUNCTIONS.map((f) => [f.id, { bn: ((rows.find((r) => r.label === f.line)?.values?.[0] ?? 0) / 1000) * f.share, staffK: staff(f.home) * f.staffShare }]));
}

/** The departments after the changes made up to and including year t. */
export function mogState(ops: MogOp[], t: number): { depts: Dept[]; ended: string[] } {
  const depts: Dept[] = DEPTS0.map((d) => ({ ...d, fns: [...d.fns] }));
  const ended: string[] = [];
  const pull = (fn: string) => depts.forEach((d) => (d.fns = d.fns.filter((x) => x !== fn)));
  for (const o of [...ops].filter((o) => o.t <= t).sort((a, b) => a.t - b.t)) {
    if (o.op === "create") depts.push({ id: o.id, name: o.name, fns: [], created: o.t });
    else if (o.op === "rename") { const d = depts.find((x) => x.id === o.dept); if (d) d.name = o.name; }
    else if (o.op === "move" || o.op === "restore") { pull(o.fn); ended.splice(0, ended.length, ...ended.filter((x) => x !== o.fn)); depts.find((x) => x.id === o.to)?.fns.push(o.fn); }
    else if (o.op === "end") { pull(o.fn); if (!ended.includes(o.fn)) ended.push(o.fn); }
    else if (o.op === "abolish") { const i = depts.findIndex((x) => x.id === o.dept); if (i < 0) continue; const d = depts[i];
      const into = o.into ? depts.find((x) => x.id === o.into) : undefined; if (into) into.fns.push(...d.fns); else ended.push(...d.fns); depts.splice(i, 1); }
  }
  return { depts, ended };
}

/** Lever moves from the reorganisation, year by year (index = year). */
export function mogLevers(ops: MogOp[], D: FnData): Partial<Record<NumKey, number>>[] {
  const out: Partial<Record<NumKey, number>>[] = YEARS.map(() => ({}));
  const add = (y: number, k: NumKey, v: number) => { if (y < YEARS.length) out[y][k] = (out[y][k] ?? 0) + v; };
  const P = MOG_P;
  const fnOf = (id: string) => FUNCTIONS.find((f) => f.id === id)!;
  // Output lost in a function: a funded cut, so services deliver less but nothing is saved
  const disrupt = (fn: string, y0: number) => { const f = fnOf(fn), d = D[fn]; if (!f?.lever || !d) return;
    for (let k = 0; k < P.dipYears; k++) { const sh = (P.dip / 100) * (1 - k / P.dipYears); add(y0 + k, f.lever, f.pct ? -sh * 100 * f.share : -sh * d.bn); add(y0 + k, "mogCost", sh * d.bn); } };
  const staffOf = (ids: string[]) => ids.reduce((a, id) => a + (D[id]?.staffK ?? 0), 0);
  for (const o of ops) {
    const y = o.t, before = mogState(ops.filter((x) => x !== o && x.t <= o.t), o.t);
    if (o.op === "create") { add(y, "mogCost", P.createOneOff); for (let k = y; k < YEARS.length; k++) add(k, "mogCost", P.createRunning); }
    else if (o.op === "rename") add(y, "mogCost", P.renameOneOff);
    else if (o.op === "move" || o.op === "restore") { add(y, "mogCost", P.moveOneOff + P.moveOneOffPerStaff * staffOf([o.fn]) * 1000); disrupt(o.fn, y); }
    else if (o.op === "end") { const f = fnOf(o.fn), d = D[o.fn];
      add(y, "mogCost", P.severance * (d?.staffK ?? 0));
      for (let k = y; k < YEARS.length; k++) { if (f.lever) add(k, f.lever, f.pct ? -100 * f.share : -(d?.bn ?? 0)); else add(k, "mogCost", -(d?.bn ?? 0)); } }
    else if (o.op === "abolish") { const d = before.depts.find((x) => x.id === o.dept); if (!d) continue;
      add(y, "mogCost", P.abolishOneOff);
      if (o.into) { d.fns.forEach((fn) => { add(y, "mogCost", P.moveOneOff); disrupt(fn, y); });
        const save = P.topTeam + staffOf(d.fns) * P.corpShare * P.overlap * P.costPerStaff;
        for (let k = y; k < YEARS.length; k++) add(k, "mogCost", -save * (P.saveRamp[Math.min(k - y, P.saveRamp.length - 1)])); }
      else d.fns.forEach((fn) => { const f = fnOf(fn), dd = D[fn]; add(y, "mogCost", P.severance * (dd?.staffK ?? 0)); for (let k = y; k < YEARS.length; k++) { if (f.lever) add(k, f.lever, f.pct ? -100 * f.share : -(dd?.bn ?? 0)); else add(k, "mogCost", -(dd?.bn ?? 0)); } });
      // A department that existed only for running costs stops costing them
      if (d.created != null) for (let k = y; k < YEARS.length; k++) add(k, "mogCost", -P.createRunning); }
  }
  // Restoring an ended function undoes its cut from then on
  for (const o of ops) if (o.op === "restore") { const f = fnOf(o.fn), d = D[o.fn]; for (let k = o.t; k < YEARS.length; k++) { if (f.lever) add(k, f.lever, f.pct ? 100 * f.share : d?.bn ?? 0); else add(k, "mogCost", d?.bn ?? 0); } }
  return out;
}

/** Fold the reorganisation into a schedule of turns, as laws are folded in. */
export function mogTurns(turns: Turn[], ops: MogOp[], D: FnData | null): Turn[] {
  if (!ops.length || !D) return turns;
  const mv = mogLevers(ops, D);
  const sorted = [...turns].sort((a, b) => a.t - b.t);
  const first = Math.min(...ops.map((o) => o.t), ...sorted.map((x) => x.t));
  const pts = YEARS.map((_, y) => y).filter((y) => y >= first);
  return pts.map((p) => {
    const base = [...sorted].reverse().find((x) => x.t <= p);
    const L: Levers = { ...ZERO, ...(base?.levers ?? {}) };
    for (const [k, v] of Object.entries(mv[p] ?? {})) (L as any)[k] = ((L as any)[k] ?? 0) + (v as number);
    return { t: p, levers: L };
  });
}

/** A plain-language summary of one change and its costs, for lists and the record of government. */
export function describeOp(o: MogOp, ops: MogOp[]): string {
  const s = mogState(ops.filter((x) => x !== o && x.t <= o.t), o.t), name = (id: string) => s.depts.find((d) => d.id === id)?.name ?? mogState(ops, YEARS.length).depts.find((d) => d.id === id)?.name ?? id;
  const fn = (id: string) => FUNCTIONS.find((f) => f.id === id)?.label ?? id;
  switch (o.op) {
    case "create": return `Created the ${o.name}`;
    case "rename": return `Renamed the ${name(o.dept)} the ${o.name}`;
    case "move": return `Moved ${fn(o.fn)} to the ${name(o.to)}`;
    case "restore": return `Restored ${fn(o.fn)}, in the ${name(o.to)}`;
    case "end": return `Stopped ${fn(o.fn)}`;
    case "abolish": return o.into ? `Merged the ${name(o.dept)} into the ${name(o.into)}` : `Abolished the ${name(o.dept)} and its functions`;
  }
}
