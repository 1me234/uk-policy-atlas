// Politics inside a sandbox game: this year's bills and how Parliament votes on them, what happens to the ones
// that fail, Lords delays, and general elections. Pure functions; the sandbox page calls them and stores the result
// on the game (`g.pol`).
import { LEVERS, Levers, YEARS, ZERO } from "../sim/engine";
import type { Result } from "../sim/engine";
import { effectOf, inForceAt, LawChange, LawEffects, ActEffects } from "../law/statute";
import { BILLS, BillVote, billsFor, commonsFrom, FIRST_LAST, GOV, Handling, Hit, majority, PartyId, PolData, pollsAt, Polls, positionShift, seatsFor, Vec, voteOn, withKeys } from "./model";

export type ElectionRec = { t: number; shares: number[]; seats: Record<string, number>; outcome: "majority" | "hung" | "lost" | "postponed"; winner: PartyId; rigged?: boolean; early?: boolean };
export type PolState = {
  seats?: Record<string, number>; // the Commons now (today's, until the first election)
  unity?: number; // how united the governing party is, 0 to 100 (70 today)
  last?: number; // game year of the last general election
  callAt?: number; // the year the player called an early election for
  handling?: Record<string, Handling>; // what the player chose to do with this year's bills
  peers?: number; // extra government peers created
  hits?: Hit[]; // one-off approval hits
  polls?: { t: number; total: number[] }[]; // the poll at each enactment
  elections?: ElectionRec[];
  log?: { t: number; name: string; outcome: string }[];
  lost?: { t: number; choice?: "concede" | "carry" };
};
export const UNITY0 = 70;
const GROUP_OF = new Map(LEVERS.map((l) => [l.k as string, l.group]));
export const groupOf = (k: string) => GROUP_OF.get(k);

type LE = { E: LawEffects; find: (t: string) => ActEffects | undefined };
export const lordsGone = (book: LawChange[], t: number, le: LE | null) => !!le && inForceAt("House of Lords (Abolition) Act", book, t, le.find("House of Lords (Abolition) Act"));
export const electionsPostponed = (book: LawChange[], t: number, le: LE | null) => !!le && inForceAt("Elections (Postponement) Act", book, t, le.find("Elections (Postponement) Act"));
export const electionsRigged = (book: LawChange[], t: number, le: LE | null) => !!le && inForceAt("Electoral Administration (Ministerial Control) Act", book, t, le.find("Electoral Administration (Ministerial Control) Act"));
export const nextElection = (pol: PolState | undefined) => (pol?.last ?? FIRST_LAST) + 5;
export const electionThisYear = (pol: PolState | undefined, t: number) => pol?.callAt === t || nextElection(pol) === t;

/** The shift a law change makes on its own: its lever moves, and backsliding moves society towards authoritarian. */
function lawShift(c: LawChange, le: LE): Vec {
  const e = effectOf(c, le.E, le.find(c.act));
  const L = { ...ZERO } as any; for (const m of e.levers) if (typeof L[m.k] === "number") L[m.k] += m.v;
  const v = positionShift(L as Levers, 100 + Math.min(0, e.democracy));
  return v;
}

export type YearBill = BillVote & { keys?: (keyof Levers)[]; law?: LawChange; needPeers?: number };
/** This year's bills, in order, each voted on with the bills before it already passed. */
export function yearBills(a: { D: PolData; prev: Levers; draft: Levers; lawsNow: LawChange[]; book: LawChange[]; t: number; pol?: PolState; le: LE | null; govShare: number; dem: number }): YearBill[] {
  const { D, prev, draft, pol } = a;
  const seats = pol?.seats ?? D.commons.seats;
  const lords = { ...D.lords.members, lab: (D.lords.members.lab ?? 0) + (pol?.peers ?? 0) };
  const gone = lordsGone(a.book, a.t, a.le);
  const handling = pol?.handling ?? {};
  let cur = prev, q0 = positionShift(prev, a.dem);
  const out: YearBill[] = [];
  const ctx = (q: Vec) => ({ D, seats, lords, q0: q, govShare: a.govShare, unity: pol?.unity ?? UNITY0, lordsGone: gone });
  for (const b of billsFor(prev, draft, groupOf)) {
    const h = handling[b.id] ?? "pass";
    const next = withKeys(cur, draft, b.keys, h === "concede" ? 0.5 : 1);
    const shift = sub(positionShift(next, a.dem), positionShift(cur, a.dem));
    const v = voteOn(ctx(q0), shift, b.money, h);
    const ok = v.commons.passes && h !== "drop";
    const needPeers = v.lords && !v.lords.passes ? v.lords.noes - v.lords.ayes + 1 : 0;
    out.push({ id: b.id, name: b.name, money: b.money, shift, changes: b.keys.length, ...v, handling: h, keys: b.keys, needPeers, note: noteFor(b.money, v, h, gone) });
    if (ok) { cur = next; q0 = positionShift(cur, a.dem); }
  }
  if (a.le) for (const c of a.lawsNow) {
    const id = `law:${c.act}` as const, h = handling[id] ?? "pass";
    const shift = a.le ? lawShift(c, a.le) : [0, 0, 0] as Vec;
    const v = voteOn(ctx(q0), shift, false, h);
    const needPeers = v.lords && !v.lords.passes ? v.lords.noes - v.lords.ayes + 1 : 0;
    out.push({ id, name: `${c.action === "enact" ? "" : `${c.action[0].toUpperCase()}${c.action.slice(1)}: `}${c.act}`, money: false, shift, changes: 1, ...v, handling: h, law: c, needPeers, note: noteFor(false, v, h, gone) });
    if (v.commons.passes && h !== "drop") q0 = [q0[0] + shift[0], q0[1] + shift[1], q0[2] + shift[2]];
  }
  return out;
}
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
function noteFor(money: boolean, v: ReturnType<typeof voteOn>, h: Handling, gone: boolean): string {
  if (h === "drop") return "Dropped: the changes in it do not happen.";
  if (!v.commons.passes) return `Defeated in the Commons${h === "whip" ? " even as a confidence vote" : ""}: the changes in it do not happen unless you change course.`;
  if (money) return "A money bill: the Lords cannot block or delay it (Parliament Act 1911).";
  if (gone) return "The Lords has been abolished, so it passes once the Commons does.";
  if (v.lords && !v.lords.passes) return h === "peers" ? "The Lords would reject it, so you create enough new peers to pass it." : "The Lords rejects it. Under the Parliament Acts it becomes law a year later, in the next session, without the Lords' consent.";
  return "Passes both Houses.";
}
export const billFate = (b: YearBill): "passes" | "fails" | "delayed" | "dropped" =>
  b.handling === "drop" ? "dropped" : !b.commons.passes ? "fails" : b.lordsDelay && b.handling !== "peers" ? "delayed" : "passes";

/** Apply Parliament to the year's draft: failed bills revert, delayed ones wait a year, and the costs to party unity. */
export function applyBills(bills: YearBill[], prev: Levers, draft: Levers, book: LawChange[], t: number, pol: PolState | undefined) {
  let levers = { ...draft } as Levers, carry: Partial<Levers> = {}, laws = book;
  let unity = pol?.unity ?? UNITY0, peers = pol?.peers ?? 0;
  const hits: Hit[] = [], log: { t: number; name: string; outcome: string }[] = [];
  for (const b of bills) {
    const fate = billFate(b);
    if (b.handling === "whip") unity -= 8;
    if (b.handling === "concede") unity += 2;
    if (b.commons.rebels >= 40) unity -= 3;
    if (fate === "fails" || fate === "dropped") {
      if (b.keys) levers = withKeys(levers, prev, b.keys);
      if (b.law) laws = laws.filter((c) => c !== b.law);
    } else if (fate === "delayed") {
      if (b.keys) { for (const k of b.keys) (carry as any)[k] = draft[k]; levers = withKeys(levers, prev, b.keys); }
      if (b.law) laws = laws.map((c) => c === b.law ? { ...c, t: t + 1 } : c);
    } else if (b.handling === "concede" && b.keys) {
      levers = withKeys(levers, withKeys(prev, draft, b.keys, 0.5), b.keys);
    }
    if (fate === "passes" && b.handling === "peers" && b.needPeers) { peers += b.needPeers; hits.push({ t, pts: -1.5, why: `Created ${b.needPeers} peers to pass the ${b.name}`, years: 2 }); }
    const r = b.commons.rebels ? `, ${b.commons.rebels} government MPs voted against` : "";
    log.push({ t, name: b.name, outcome: `${fate === "passes" ? "Passed" : fate === "delayed" ? "Delayed a year by the Lords" : fate === "dropped" ? "Dropped" : "Defeated"} (Commons ${b.commons.ayes} to ${b.commons.noes}${r})${b.handling === "whip" ? ", as a confidence vote" : b.handling === "concede" ? ", after concessions" : ""}` });
  }
  unity = Math.max(0, Math.min(100, unity + (UNITY0 - unity) * 0.25));
  return { levers, carry, laws, unity, peers, hits, log };
}

const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
/** A general election in year t from the polls then: polling error of about 8% of each party's share, and a rigged
 * count if ministers control the electoral machinery. */
export function holdElection(D: PolData, polls: Polls, t: number, seed: number, rigged: boolean, early: boolean): ElectionRec {
  const r = rng(seed * 31 + t * 977), n = () => Math.sqrt(-2 * Math.log(Math.max(r(), 1e-9))) * Math.cos(2 * Math.PI * r());
  const gi = D.poll.order.indexOf(GOV);
  let s = polls.total.map((x) => Math.max(0, x * (1 + 0.08 * n())));
  if (rigged) s[gi] += 4;
  const z = s.reduce((a, b) => a + b, 0); s = s.map((x) => (x / z) * 100);
  const seats = commonsFrom(D, seatsFor(D, s).gb), m = majority(seats, D.commons.sfAbstain);
  const outcome = m.majority > 0 ? "majority" : m.largest === GOV ? "hung" : "lost";
  return { t, shares: s, seats, outcome, winner: m.largest, rigged, early };
}

export function pollNow(D: PolData, R: Result, R0: Result, y: number, L: Levers, dem: number, pol?: PolState): Polls {
  return pollsAt(D, { R, R0, y, L, dem, hits: pol?.hits, yearsIn: y });
}
export const YEAR_OF = (t: number) => YEARS[t] ?? `${2026 + t}-${String(27 + t).padStart(2, "0")}`;
export { BILLS };
