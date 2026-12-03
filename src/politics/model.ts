// Politics: what pushes back on a government's programme beyond the democracy meter.
//
// Four parts, all driven by the same levers and model results as the rest of the atlas:
//  1. Positions. Each lever moves the government on three axes (economy, society, Europe). Parties have positions
//     on the same axes (assumptions, in the manner of the Chapel Hill Expert Survey).
//  2. Polls by group. Each group of voters (YouGov's crosstabs: age, class, region, referendum vote, sex) starts at
//     today's poll. A multinomial logit, calibrated so the starting shares are exact, moves votes when the
//     government moves towards or away from a group's average position, and when outcomes the group cares about
//     (waiting lists, jobs, taxes, small boats, house prices...) get better or worse than the path inherited.
//  3. Seats. 2024 results by county (and for Scotland and Wales) are swung proportionally to the poll, then
//     shared across each area's seats with fixed seat-by-seat variation calibrated to reproduce 2024.
//  4. Parliament. Each year's changes are grouped into bills. Government MPs rebel when a bill takes policy far
//     from where the party sits; opposition parties back bills that move policy towards them. The Lords can delay
//     bills that are not money bills by a year (Parliament Acts 1911 and 1949) unless it has been abolished.
// Every number here is a game assumption chosen for the atlas, set out so it can be checked, not an estimate.
import type { Levers, Result } from "../sim/engine";
import { ZERO, YEARS } from "../sim/engine";

export type PartyId = "lab" | "con" | "ref" | "ld" | "grn" | "rb" | "snp" | "pc" | "oth";
export type Vec = [number, number, number];
export type Party = { id: PartyId; name: string; leader: string; colour: string; pos: Vec };
export type Area = { name: string; nation: string; seats: number; votes: number; share: Partial<Record<PartyId, number>>; won: Partial<Record<PartyId, number>> };
export type View = [string, number, number[]][];
export type PolData = {
  source: { name: string; url: string };
  areas: Area[];
  parties: Party[]; axes: string[]; axesNote: string;
  poll: { pollster: string; fieldwork: string; n: number; url: string; pdf: string; order: PartyId[]; total: number[]; views: Record<string, View>; note: string };
  commons: { asOf: string; source: string; url: string; seats: Record<string, number>; sfAbstain: number; note: string };
  lords: { asOf: string; url: string; members: Record<string, number>; note: string };
  elections: { next: string; nextYear: string; url: string; note: string };
  ge2024gb: Partial<Record<PartyId, number>>;
};
export const GOV: PartyId = "lab";
export const PARTY_IDS: PartyId[] = ["lab", "con", "ref", "ld", "grn", "rb", "snp", "pc", "oth"];
export const AXIS_SHORT = ["Economy", "Society", "Europe"];
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];

// ---------- 1. Positions ----------
// How far one unit of each lever moves the government on (economy −left/+right, society −liberal/+authoritarian,
// Europe −away/+closer). A £30bn (1% of GDP) rise in spending moves it about 0.6 to the left; leaving NATO, the
// death penalty for murder, or rejoining the EU each move it more than a point.
type Coef = Vec | ((v: number) => Vec);
const per = (e: number, s = 0, u = 0): Vec => [e, s, u];
const opt = (rows: Vec[]): Coef => (v) => rows[Math.round(v)] ?? [0, 0, 0];
const SPEND = per(-0.02);
export const COEF: Partial<Record<keyof Levers, Coef>> = {
  basicRate: per(-0.15), higherRate: per(-0.08), addRate: per(-0.06), personalAllowancePct: per(0.01), employeeNics: per(-0.1), employerNics: per(-0.12),
  vat: per(-0.15), corpTax: per(-0.08), fuelDutyPct: per(-0.005), councilTaxPp: per(-0.05),
  cgtPp: per(-0.02), ihtPp: per(-0.015), ihtNrbK: per(0.0005), thresholdsPct: per(0.01), freezeYears: per(-0.05), sdltPct: per(-0.002), sdltSurchargePp: per(-0.02),
  bizRatesPct: per(-0.003), lvtPct: per(-0.25), wealthPct: per(-0.4), alcoholPct: per(-0.001, 0.001), tobaccoPct: per(-0.001, 0.001),
  pensionRelief: per(-0.15), pensionNics: per(-0.2),
  qeBn: per(-0.002), reservesUnpaidPct: per(-0.005), bankRateDirect: per(-0.5, 0.2), bankMandate: opt([[0, 0, 0], [-0.3, 0, 0], [-0.5, 0, 0], [-0.1, 0, 0], [-0.4, 0, 0], [0.2, 0, 0]]),
  rentControl: per(-0.45), ftbSubsidy: per(0.01), landEuvK: per(-0.004),
  dHO: per(-0.01, 0.01), dMoJ: per(-0.01, 0.005), dDfT: per(-0.01), dDEFRA: per(-0.01), dDESNZ: per(-0.012, -0.005), dDSIT: per(-0.008), dFCDO: per(-0.006, -0.01, 0.005), dDCMS: per(-0.008), dDWP: per(-0.01), dHMRC: per(-0.005),
  nhs: SPEND, socialCare: SPEND, schools: SPEND, highNeeds: SPEND, earlyYears: SPEND, teacherPay: per(-0.05), councils: SPEND, housebuilding: per(-0.03), planningPct: per(0.004, 0.0),
  welfare: per(-0.08), ucStandardPct: per(-0.025), statePensionPct: per(-0.03), healthBenefitsPct: per(-0.04),
  prisonCapital: per(0, 0.1), sentencingPct: per(0, -0.03), chemCast: per(0, 0.3), chemExtend: per(0, 0.3),
  defence: per(-0.005, 0.02), capital: per(-0.012), otherDept: SPEND, civilServicePct: per(-0.02), hmrcStaff: per(-0.01),
  asyCaseworkers: per(0, 0.02), asyAppeals: per(0, 0), returnsCapacity: per(0, 0.01), detentionPlaces: per(0, 0.04), returnDeals: per(0, 0.012), dispersalPlaces: per(0, -0.005),
  echr: (v) => [0, (v - 3) * 0.5, (3 - v) * 0.4],
  asylumInadmissible: per(0, 0.012), appealsRoute: per(0, 0.5), settlementExtra: per(0, 0.08), deprivation: per(0, 0.0005), descentEntry: per(0, 0.012), nationalityBan: per(0, 0.03), returnsPenalty: per(0, 0.3),
  sentAll: per(0, 0.008), sentViolent: per(0, 0.002), sentSexual: per(0, 0.002), sentRobbery: per(0, 0.002), sentWeapons: per(0, 0.002), sentDrugs: per(0, 0.002), sentTheft: per(0, 0.002), sentFraud: per(-0.001, 0.001), sentOther: per(0, 0.002),
  wholeLife: per(0, 0.5), deathPenalty: per(0, 1.2), dpAppeals: per(0, 0.4), communityShift: per(0, -0.006), upwHours: per(0, 0.0004), plLesser: per(0, 0.45), plSerious: per(0, 0.4), plPrivate: per(0.2, 0.3),
  visaSalary: per(0, 0.02), visaRqf: per(0.1, -0.4), visaCare: per(0.05, -0.4), visaWorkDeps: per(0, -0.006), visaNhsRecruit: per(0, -0.02), visaStudents: per(0, -0.008), visaGraduate: opt([[0, 0, 0], [0, -0.3, 0.1], [0, 0.5, 0]]),
  visaLevy: per(-0.02, 0.05), visaFamilyIncome: per(0, 0.03), visaSeasonal: per(0.002, -0.003), visaIHS: per(0, 0.1),
  medPlaces: per(-0.02), nursePlaces: per(-0.01), teacherTrainees: per(-0.01), constructionSkills: per(-0.02), itModernise: per(-0.01),
  energyFreeze: per(-0.4), energyCap: per(0.004), energyCapPays: per(-0.3), energyLevies: per(-0.01, 0, 0), windfall: per(-0.01), waterInvest: per(-0.005), waterPays: per(-0.3), railFares: per(0.003),
  swf: per(-0.004), swfMandate: opt([[0, 0, 0], [-0.2, 0, 0], [-0.3, 0, 0]]), cycle: per(-0.6, 0.1), cycleRoute: per(-0.4, 0.3),
  eu: opt([[0, 0, 0], [0, 0, 1.5], [-0.1, 0, 2.5], [0, 0, 3.5], [0, -0.2, 5], [0.3, 0.3, -3]]),
  tariffAll: per(-0.005, 0.005, -0.01), tariffChina: per(0, 0.004), tariffUS: per(0, 0, 0.003), ftas: per(0.2, 0, -0.1), chinaDecouple: per(0, 0.005),
  sanctionsRussia: opt([[0, 0, 0], [0.1, 0.3, -0.8], [0, 0.1, 0.2]]), odaPp: per(-1, -2, 1), ukraineAid: per(0, 0, 0.02), deployTroops: per(0, 0.01),
  warFooting: per(-0.2, 0.4), nato: opt([[0, 0, 0], [0, 0, 0.8], [-0.4, -0.6, -0.3]]), aukus: per(0, -0.2), deterrent: opt([[0, 0, 0], [0, 0.3, 0], [-0.3, -1, 0.2]]), conscription: per(0, 0.5),
};

/** The government's move from today's position, made by levers L (relative to today's plans) and the democracy score. */
export function positionShift(L: Levers, dem = 100): Vec {
  let v: Vec = [0, 0, 0];
  for (const [k, c] of Object.entries(COEF) as [keyof Levers, Coef][]) {
    const x = L[k] as number, z = ZERO[k] as number;
    if (typeof x !== "number" || x === z) continue;
    if (typeof c === "function") v = add(v, add(c(x), c(z), -1)); else v = add(v, c, x - z);
  }
  const own = Object.keys(L.own ?? {}).length; if (own) v = add(v, [-0.4 * Math.min(own, 6), 0, 0]);
  const aid = Object.values(L.aid ?? {}).reduce((a, b) => a + b, 0); if (aid) v = add(v, [-aid / 5000, -aid / 3000, 0]);
  if (dem < 100) v = add(v, [0, (100 - dem) / 12, -(100 - dem) / 40]);
  return [clamp(v[0], -10, 10), clamp(v[1], -10, 10), clamp(v[2], -10, 10)];
}

// ---------- 2. Polls by group ----------
// Each group's ideal point is the average position of the parties it votes for today. Utility falls with the squared
// distance to a party (BETA per point, weighted by axis salience). Votes also follow performance: VALENCE logits per approval point.
export const POL_PARAMS = {
  beta: 0.12, // logit per point of distance (city-block, weighted)
  valence: 0.035, // logit per approval point
  incumbency: -0.7, // approval points a year: governments wear out
  weights: [1, 1, 0.5] as Vec, // salience of economy, society, Europe
};
type GroupKey = "y" | "w" | "m" | "o" | "all";
const AGE_KEY: Record<string, GroupKey> = { "18 to 24": "y", "25 to 49": "w", "50 to 64": "m", "65 and over": "o" };
// What moves approval. Each row: the change against the inherited path, and approval points per unit for young
// adults (y), 25 to 49s (w), 50 to 64s (m), 65 and over (o). Other groups get the average.
type Outcome = { id: string; label: string; unit: string; d: (R: Result, R0: Result, y: number) => number; w: Record<Exclude<GroupKey, "all">, number> };
export const OUTCOMES: Outcome[] = [
  { id: "gdp", label: "Living standards (real GDP)", unit: "% vs baseline", d: (R, R0, y) => R.gdpPct[y] - R0.gdpPct[y], w: { y: 1, w: 1.2, m: 1.2, o: 0.8 } },
  { id: "jobs", label: "Unemployment", unit: "100k", d: (R, R0, y) => (R.unemploymentK[y] - R0.unemploymentK[y]) / 100, w: { y: -1.5, w: -1.2, m: -1, o: -0.4 } },
  { id: "tax", label: "Taxes most people pay (income tax, NICs, VAT, council tax, duties)", unit: "£10bn a year", d: (R, R0, y) => (sumAt(R.dReceipts, y, HOUSEHOLD) - sumAt(R0.dReceipts, y, HOUSEHOLD)) / 10, w: { y: -0.6, w: -1.3, m: -1.2, o: -0.8 } },
  { id: "wealthTax", label: "Taxes on wealth, inheritance, gains and property", unit: "£10bn a year", d: (R, R0, y) => (sumAt(R.dReceipts, y, WEALTH) - sumAt(R0.dReceipts, y, WEALTH)) / 10, w: { y: 0.1, w: 0, m: -0.3, o: -0.6 } },
  { id: "benefits", label: "Working-age benefits paid (UC, disability, other)", unit: "£10bn a year", d: (R, R0, y) => (sumAt(R.dSpend, y, BENEFITS) - sumAt(R0.dSpend, y, BENEFITS)) / 10, w: { y: 0.6, w: 0.7, m: 0.7, o: 0.3 } },
  { id: "pension", label: "State pension", unit: "£10bn a year", d: (R, R0, y) => (sumAt(R.dSpend, y, /^pension$/) - sumAt(R0.dSpend, y, /^pension$/)) / 10, w: { y: 0.1, w: 0.2, m: 0.8, o: 2.5 } },
  { id: "nhs", label: "NHS waiting list", unit: "million", d: (R, R0, y) => (R.waiting[y] - R0.waiting[y]) / 1e6, w: { y: -1.2, w: -2, m: -2.6, o: -3.4 } },
  { id: "kids", label: "Children in poverty", unit: "100k", d: (R, R0, y) => (R.S.childPov[y] - R0.S.childPov[y]) * 10, w: { y: -0.4, w: -0.5, m: -0.3, o: -0.2 } },
  { id: "pens", label: "Pensioners in poverty", unit: "100k", d: (R, R0, y) => (R.S.penPov[y] - R0.S.penPov[y]) * 10, w: { y: -0.1, w: -0.2, m: -0.5, o: -1 } },
  { id: "homes", label: "Homes built", unit: "50k a year", d: (R, R0, y) => (R.S.homes[y] - R0.S.homes[y]) / 50, w: { y: 1, w: 0.7, m: 0.3, o: 0.1 } },
  { id: "prices", label: "House prices", unit: "5%", d: (R, R0, y) => (R.S.housePricePct[y] - R0.S.housePricePct[y]) / 5, w: { y: -0.8, w: -0.4, m: 0.3, o: 0.4 } },
  { id: "boats", label: "Small boat arrivals", unit: "10k a year", d: (R, R0, y) => (R.S.asyArrivals[y] - R0.S.asyArrivals[y]) / 10, w: { y: -0.2, w: -0.5, m: -0.8, o: -1.1 } },
  { id: "mig", label: "Population from migration", unit: "100k", d: (R, R0, y) => (R.S.residents[y] - R0.S.residents[y]) / 100, w: { y: 0, w: -0.15, m: -0.3, o: -0.4 } },
  { id: "police", label: "Police officers", unit: "10k", d: (R, R0, y) => (R.S.police[y] - R0.S.police[y]) / 10, w: { y: 0.2, w: 0.4, m: 0.5, o: 0.7 } },
  { id: "prisons", label: "Prisons overflowing", unit: "yes", d: (R, _R0, y) => (R.S.prisonCap[y] - R.S.prisonPop[y] < 0 ? 1 : 0) - (_R0.S.prisonCap[y] - _R0.S.prisonPop[y] < 0 ? 1 : 0), w: { y: -0.3, w: -0.6, m: -0.8, o: -1 } },
  { id: "debt", label: "Borrowing", unit: "£20bn", d: (R, R0, y) => (R.psnb[y] - R0.psnb[y]) / 20, w: { y: -0.1, w: -0.3, m: -0.4, o: -0.4 } },
];
const BENEFITS = /^(uc|healthBen|welfare)$/, HOUSEHOLD = /^(income|pa$|nics$|vat|fuel|ctax|fin:(thresh|freeze|alcohol|tobacco|pension))/, WEALTH = /^fin:(cgt|iht|wealth|sdlt|lvt)/;
const sumAt = (ch: { id: string; v: number[] }[], y: number, re: RegExp) => ch.reduce((a, c) => a + (re.test(c.id) ? c.v[y] ?? 0 : 0), 0);

export type Hit = { t: number; pts: number; why: string; years?: number };
export type PollCtx = { R: Result; R0: Result; y: number; L: Levers; dem?: number; hits?: Hit[]; yearsIn?: number };
/** Approval points for one group from outcomes, wear and tear, and one-off hits (such as creating peers). */
export function approval(c: PollCtx, g: GroupKey): { total: number; parts: { label: string; pts: number }[] } {
  const parts = OUTCOMES.map((o) => { const w = g === "all" ? (o.w.y + o.w.w + o.w.m + o.w.o) / 4 : o.w[g]; return { label: o.label, pts: w * o.d(c.R, c.R0, c.y) }; });
  parts.push({ label: "Time in office", pts: POL_PARAMS.incumbency * (c.yearsIn ?? c.y) });
  if (c.dem != null && c.dem < 100) parts.push({ label: "Democratic backsliding", pts: -(100 - c.dem) * (g === "y" ? 0.12 : 0.08) });
  for (const h of c.hits ?? []) if (c.y >= h.t && c.y < h.t + (h.years ?? 2)) parts.push({ label: h.why, pts: h.pts });
  const kept = parts.filter((p) => Math.abs(p.pts) >= 0.05);
  return { total: kept.reduce((a, p) => a + p.pts, 0), parts: kept };
}

const dist2 = (a: Vec, b: Vec) => POL_PARAMS.weights.reduce((s, w, k) => s + w * Math.abs(clamp(a[k], 0, 10) - clamp(b[k], 0, 10)), 0);
/** One group's shares (summing to 100, in `order`) after the government moves by `shift` and earns `appr` points. */
export function groupShares(base: number[], order: PartyId[], parties: Party[], shift: Vec, appr: number): number[] {
  const pos = order.map((id) => parties.find((p) => p.id === id)!.pos);
  const tot = base.reduce((a, b) => a + b, 0);
  const ideal = pos.reduce<Vec>((a, p, i) => add(a, p, base[i] / tot), [0, 0, 0]);
  const gi = order.indexOf(GOV);
  const u = base.map((s, i) => {
    const alpha = Math.log(Math.max(s, 0.05)) + POL_PARAMS.beta * dist2(ideal, pos[i]);
    if (i !== gi) return alpha - POL_PARAMS.beta * dist2(ideal, pos[i]);
    return alpha - POL_PARAMS.beta * dist2(ideal, add(pos[i], shift)) + POL_PARAMS.valence * appr;
  });
  const m = Math.max(...u), e = u.map((x) => Math.exp(x - m)), z = e.reduce((a, b) => a + b, 0);
  return e.map((x) => (x / z) * 100);
}

export type Polls = { order: PartyId[]; total: number[]; views: Record<string, { name: string; n: number; base: number[]; now: number[]; appr: number }[]>; shift: Vec; appr: ReturnType<typeof approval> };
/** Polls in year y. National shares are the age groups weighted by YouGov's bases. `bump` adds points to the government, for rigged elections. */
export function pollsAt(D: PolData, c: PollCtx): Polls {
  const { order } = D.poll;
  const shift = positionShift(c.L, c.dem);
  const views: Polls["views"] = {};
  for (const [v, rows] of Object.entries(D.poll.views)) views[v] = rows.map(([name, n, base]) => {
    const key: GroupKey = v === "Age" ? AGE_KEY[name] ?? "all" : "all";
    const a = approval(c, key).total;
    return { name, n, base, now: groupShares(base, order, D.parties, shift, a), appr: a };
  });
  const age = views.Age, N = age.reduce((a, g) => a + g.n, 0);
  const raw = order.map((_, i) => age.reduce((a, g) => a + g.now[i] * g.n, 0) / N);
  // Rescale so that with no change the national figure is the published one exactly
  const base = order.map((_, i) => age.reduce((a, g) => a + g.base[i] * g.n, 0) / N);
  const total = raw.map((x, i) => (D.poll.total[i] * x) / Math.max(base[i], 0.01));
  const z = total.reduce((a, b) => a + b, 0);
  return { order, total: total.map((x) => (x / z) * 100), views, shift, appr: approval(c, "all") };
}

// ---------- 3. Seats ----------
// Synthetic seats. Within each area (an English county, Scotland or Wales) each of its seats gets 2024 shares: the
// area's share times a fixed random draw per seat and party (spread SIGMA), and then the party that actually won
// that many of the area's seats in 2024 is made the winner, by a margin drawn between 1% and 30%. So the model
// reproduces 2024 exactly, seat counts by area included. A new poll swings every seat proportionally (each party's
// share times its national share now over 2024; Restore Britain is swung from Reform's 2024 vote), and the
// largest party in each seat wins it.
export const SIGMA: Record<PartyId, number> = { lab: 0.3, con: 0.3, ref: 0.3, ld: 0.5, grn: 0.5, rb: 0.3, snp: 0.3, pc: 0.5, oth: 0.6 };
const mulberry = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let SEATS: { areas: Area[]; s: number[][][] } | null = null;
/** 2024 shares in each synthetic seat, by area, seat and party (in PARTY_IDS order). */
export function seats2024(areas: Area[]): number[][][] {
  if (SEATS && SEATS.areas === areas) return SEATS.s;
  const r = mulberry(20240704);
  const n = () => { const u = Math.max(r(), 1e-9), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const s = areas.map((a) => {
    const winners: PartyId[] = []; for (const p of PARTY_IDS) for (let i = 0; i < (a.won[p] ?? 0); i++) winners.push(p);
    while (winners.length < a.seats) winners.push("oth");
    return winners.map((w) => {
      const sh = PARTY_IDS.map((p) => { const sg = SIGMA[p]; return (a.share[p] ?? 0) * Math.exp(sg * n() - (sg * sg) / 2); });
      const wi = PARTY_IDS.indexOf(w), other = Math.max(...sh.filter((_, i) => i !== wi));
      const margin = 1.01 + 0.29 * r();
      if (sh[wi] < other * margin) sh[wi] = other * margin;
      const tot = sh.reduce((x, y) => x + y, 0); return sh.map((x) => (x / tot) * 100);
    });
  });
  SEATS = { areas, s }; return s;
}
export function gb2024(D: PolData): Record<PartyId, number> {
  const v = D.areas.reduce((a, x) => a + x.votes, 0), s = Object.fromEntries(PARTY_IDS.map((p) => [p, 0])) as Record<PartyId, number>;
  for (const a of D.areas) for (const [k, x] of Object.entries(a.share)) s[k as PartyId] += ((x ?? 0) * a.votes) / v;
  return s;
}
export type SeatResult = { gb: Record<PartyId, number>; byArea: { name: string; nation: string; seats: Record<string, number>; share: Record<string, number> }[] };
/** Great Britain's 632 seats for national shares `nat` (in D.poll.order). */
export function seatsFor(D: PolData, nat: number[]): SeatResult {
  const G = gb2024(D), T = Object.fromEntries(D.poll.order.map((p, i) => [p, nat[i]])) as Record<PartyId, number>, S = seats2024(D.areas);
  const ratio = PARTY_IDS.map((p) => p === "rb" ? 0 : (T[p] ?? 0) / Math.max(G[p], 0.1)), rbR = (T.rb ?? 0) / Math.max(G.ref, 0.1);
  const iRef = PARTY_IDS.indexOf("ref"), iRb = PARTY_IDS.indexOf("rb");
  const gb = Object.fromEntries(PARTY_IDS.map((p) => [p, 0])) as Record<PartyId, number>;
  const byArea = D.areas.map((a, ai) => {
    const seats: Record<string, number> = {}, share: Record<string, number> = {};
    for (const s0 of S[ai]) {
      const sh = s0.map((x, k) => k === iRb ? s0[iRef] * rbR : x * ratio[k]);
      const tot = sh.reduce((x, y) => x + y, 0);
      let best = 0; sh.forEach((x, k) => { if (x > sh[best]) best = k; share[PARTY_IDS[k]] = (share[PARTY_IDS[k]] ?? 0) + (x / tot) * 100 / a.seats; });
      const p = PARTY_IDS[best]; seats[p] = (seats[p] ?? 0) + 1; gb[p]++;
    }
    return { name: a.name, nation: a.nation, seats, share };
  });
  return { gb, byArea };
}
/** A full House of Commons from GB seats: Northern Ireland's 18 as now, and the Speaker taken from Others. */
export function commonsFrom(D: PolData, gb: Record<PartyId, number>): Record<string, number> {
  const c: Record<string, number> = { ...gb, ni: 18, speaker: 1 };
  c.oth = Math.max(0, (c.oth ?? 0) - 1);
  return c;
}
export function majority(seats: Record<string, number>, sfAbstain = 7, gov: PartyId = GOV) {
  const total = Object.values(seats).reduce((a, b) => a + b, 0), g = seats[gov] ?? 0;
  const voting = total - (seats.speaker ?? 0) - sfAbstain;
  return { gov: g, total, short: Math.max(0, 326 - g), majority: g - (total - (seats.speaker ?? 0) - g), working: g - (voting - g), largest: Object.entries(seats).filter(([k]) => k !== "speaker" && k !== "ni").sort((a, b) => b[1] - a[1])[0][0] as PartyId };
}

// ---------- 4. Parliament ----------
export type BillId = "finance" | "estimates" | "welfare" | "immigration" | "justice" | "economy" | "foreign" | `law:${string}`;
export const BILLS: { id: BillId; name: string; money: boolean; groups: string[]; extra?: (keyof Levers)[] }[] = [
  { id: "finance", name: "Finance Bill (taxes)", money: true, groups: ["Tax", "Taxes on gains, wealth, property and spending"] },
  { id: "estimates", name: "Spending plans (Estimates and Supply)", money: true, groups: ["Departments (real % change in day-to-day budget)", "Health and care", "Schools and children", "Councils and housing", "Defence, investment and other spending", "Delivery capacity: training and systems"], extra: ["projects", "subs"] },
  { id: "welfare", name: "Welfare Reform Bill", money: false, groups: ["Social security"] },
  { id: "immigration", name: "Borders, Asylum and Immigration Bill", money: false, groups: ["Asylum and borders", "Immigration and nationality law", "Work, study and family visas"] },
  { id: "justice", name: "Crime and Sentencing Bill", money: false, groups: ["Justice", "Sentencing", "Penal labour and community sentences"], extra: ["crews"] },
  { id: "economy", name: "Economy, Housing and Public Ownership Bill", money: false, groups: ["Bank of England and money", "Housing market and land", "Utilities and ownership", "Bubble and seizure cycle", "Machinery of government"], extra: ["own"] },
  { id: "foreign", name: "Trade, Treaties and Defence Bill", money: false, groups: ["Trade and the EU", "Foreign affairs and defence"], extra: ["aid"] },
];
export type Handling = "pass" | "whip" | "concede" | "drop" | "peers";
export type Vote = { ayes: number; noes: number; rebels: number; passes: boolean; who: { party: string; side: "aye" | "no" | "abstain"; n: number }[] };
export type BillVote = { id: BillId; name: string; money: boolean; shift: Vec; changes: number; commons: Vote; lords: Vote | null; lordsDelay: boolean; handling: Handling; note: string };
// Government MPs sit around PLP (Labour MPs are more pro-European and a little more left than the party's voters'
// view of it). An MP rebels when a bill leaves policy more than `tolerance` points beyond where the party sits.
export const PARL = { plp: [3.4, 4.2, 8.5] as Vec, marginal: 0.04, tolerance: [1.8, 1.8, 2.2] as Vec, spread: 0.9, whipCut: 0.35, crossbench: [5, 4.5, 7] as Vec, bishops: [3.5, 3, 7.5] as Vec, ni: [6, 6.5, 4] as Vec };
const phi = (x: number) => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp((-x * x) / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const norm = (v: Vec) => Math.hypot(...v);
/** Share of government MPs who rebel when the bill moves policy from p0 to p1 (absolute positions). */
export function rebelShare(p0: Vec, p1: Vec): number {
  let stay = 1;
  for (let k = 0; k < 3; k++) {
    const d = p1[k] - p0[k]; if (Math.abs(d) < 0.02) continue;
    const D = Math.sign(d) * (clamp(p1[k], 0, 10) - PARL.plp[k]); if (D <= 0) continue;
    stay *= 1 - phi((D - PARL.tolerance[k]) / PARL.spread);
  }
  return 1 - stay;
}
function side(pos: Vec, govAt: Vec, shift: Vec): "aye" | "no" | "abstain" {
  if (norm(shift) < 0.01) return "abstain";
  const dot = shift.reduce((a, s, k) => a + s * (pos[k] - govAt[k]) * POL_PARAMS.weights[k], 0);
  return Math.abs(dot) < 0.03 * norm(shift) ? "abstain" : dot > 0 ? "aye" : "no";
}
/** Change in the government's national share (points) from moving its position alone, with no change in performance. */
export function shiftDelta(D: PolData, from: Vec, to: Vec): number {
  const age = D.poll.views.Age, gi = D.poll.order.indexOf(GOV), N = age.reduce((a, g) => a + g[1], 0);
  return age.reduce((a, [, n, base]) => a + (groupShares(base, D.poll.order, D.parties, to, 0)[gi] - groupShares(base, D.poll.order, D.parties, from, 0)[gi]) * n / N, 0);
}
export type ParlCtx = { D: PolData; seats: Record<string, number>; lords: Record<string, number>; q0: Vec; govShare: number; unity: number; lordsGone: boolean };
/** How the Commons and the Lords vote on a bill that moves policy by `shift` from q0. */
export function voteOn(c: ParlCtx, shift: Vec, money: boolean, handling: Handling): { commons: Vote; lords: Vote | null; lordsDelay: boolean } {
  const govBase = c.D.parties.find((p) => p.id === GOV)!.pos, govAt = add(govBase, c.q0), q1 = add(c.q0, shift);
  // MPs rebel on conviction (rebelShare), and in marginal seats when the bill alone costs the party votes; more so
  // when the party is polling below its 2024 share and when the party is divided (unity below 70).
  const g24 = gb2024(c.D).lab, lost = Math.max(0, -shiftDelta(c.D, c.q0, add(c.q0, shift)));
  const mood = (1 + Math.max(0, g24 - c.govShare) / 25) * (1 + (70 - c.unity) / 80);
  const share = clamp((1 - (1 - rebelShare(govAt, add(govBase, q1))) * (1 - Math.min(0.9, lost * PARL.marginal * mood))) * (handling === "whip" ? PARL.whipCut : 1), 0, 1);
  const posOf = (p: string): Vec => p === "ni" ? PARL.ni : p === "cross" ? PARL.crossbench : p === "bishops" ? PARL.bishops : c.D.parties.find((x) => x.id === p)?.pos ?? [5, 5, 5];
  const house = (members: Record<string, number>, lords: boolean): Vote => {
    const who: Vote["who"] = []; let ayes = 0, noes = 0, rebels = 0;
    for (const [p, n0] of Object.entries(members)) {
      if (p === "speaker" || !n0) continue;
      let n = n0;
      if (p === "ni" && !lords) n -= c.D.commons.sfAbstain;
      if (p === GOV) { rebels = Math.round(n * share); ayes += n - rebels; noes += rebels; who.push({ party: p, side: "aye", n: n - rebels }); if (rebels) who.push({ party: `${p}-rebels`, side: "no", n: rebels }); continue; }
      const turnout = lords ? (p === "cross" ? 0.45 : p === "bishops" ? 0.2 : 0.65) : 1;
      const s = side(posOf(p), govAt, shift), m = Math.round(n * turnout);
      if (s === "aye") ayes += m; else if (s === "no") noes += m;
      who.push({ party: p, side: s, n: m });
    }
    return { ayes, noes, rebels, passes: ayes > noes, who };
  };
  const commons = house(c.seats, false);
  const lords = money || c.lordsGone ? null : house(c.lords, true);
  return { commons, lords, lordsDelay: !!lords && !lords.passes };
}

/** The bills in a year's changes: which levers each moves, and the shift each makes on its own. */
export function billsFor(prev: Levers, next: Levers, groupOf: (k: string) => string | undefined): { id: BillId; name: string; money: boolean; keys: (keyof Levers)[] }[] {
  const out: { id: BillId; name: string; money: boolean; keys: (keyof Levers)[] }[] = [];
  for (const b of BILLS) {
    const keys = (Object.keys(next) as (keyof Levers)[]).filter((k) => (b.extra?.includes(k) || b.groups.includes(groupOf(k as string) ?? "")) && JSON.stringify(next[k] ?? null) !== JSON.stringify(prev[k] ?? null));
    if (keys.length) out.push({ id: b.id, name: b.name, money: b.money, keys });
  }
  return out;
}
export const withKeys = (prev: Levers, next: Levers, keys: (keyof Levers)[], k = 1): Levers => {
  const x = { ...prev } as any;
  for (const key of keys) {
    const a = prev[key], b = next[key];
    x[key] = k === 1 || typeof a !== "number" || typeof b !== "number" ? b : a + (b - a) * k;
  }
  return x as Levers;
};

// ---------- Elections ----------
/** Game years in which a general election falls due: by August 2029 (2029-30), then five years after each. */
export function electionDue(last: number): number { return last + 5; }
export const FIRST_LAST = YEARS.indexOf("2029-30") - 5; // the 2024 election, as a game year
