// A sandbox game and how it is stored: the one place other pages (such as the map) read and change a campaign.
//
// A game holds the turns already enacted, the budget being drafted for the current year (`draft`), the game's own
// statute book (`laws`), its reorganisation of government (`mog`) and the responses chosen to crises
// (`responses`). Changes for the current year go in at year `t`. Use `updateGame` to change a game so the sandbox
// page, if open in another tab, picks the change up.
import { Event, Levers, NumKey, ZERO } from "./engine";
import type { Turn } from "./campaign";
import type { LawChange } from "../law/statute";
import { FnData, MogOp, mogTurns } from "./mog";
import { Response, responseTurns } from "./crises";
import type { Mission } from "../plan/missions";
import type { PolState } from "../politics/game";

export type News = { t: number; tone: Event["tone"]; text: string; area?: string };
export type Game = {
  id: string; name: string; created: string; updated: string;
  t: number; // the year being decided (index into YEARS)
  turns: Turn[]; // one per enacted year: the whole policy in force from that year
  world: boolean; seed: number;
  shocks: Record<number, Partial<Levers>>; // world events in force from each year (cumulative)
  news: News[]; done: boolean;
  draft?: Levers; // the budget being drafted for year t, not yet enacted
  laws?: LawChange[]; // this game's own statute book
  mog?: MogOp[]; // departments created, merged, abolished and functions moved or ended
  responses?: Response[]; // what the player did about each crisis
  saves?: SavePoint[]; // save points inside this game, newest first
  rev?: number; // bumped when a save point is loaded, so the screen reloads
  draftAt?: string; // when the draft was last autosaved
  echrV?: number; // set once the game uses the left-the-ECHR assumption
  missions?: Mission[]; // the targets this government set itself (src/plan/missions.ts)
  pol?: PolState; // Parliament, polls and elections (src/politics/game.ts)
  polAt?: Record<number, PolState>; // the politics as it stood before each year was enacted, for undo
};
export type SavePoint = { id: string; label: string; at: string; state: Omit<Game, "saves"> };

export const GAMES_KEY = "atlas-campaigns";
export const readGames = (): Game[] => { try { return (JSON.parse(localStorage.getItem(GAMES_KEY) || "[]") as Game[]).map(echrLeft); } catch { return []; } };
// The project now assumes the UK has left the ECHR (echr = 3). Games saved before that had 0 ("stay in") as the
// default, so they are moved onto the new assumption once; a game marked echrV keeps whatever the player chose.
const fixL = <T extends { echr?: number } | undefined>(L: T): T => (L && (L.echr ?? 0) === 0 ? { ...L, echr: 3 } : L);
function echrLeft(g: Game): Game {
  if (g.echrV) return g;
  const fix = (x: Omit<Game, "saves">) => ({ ...x, turns: x.turns.map((u) => ({ ...u, levers: fixL(u.levers) })), draft: fixL(x.draft), echrV: 1 });
  return { ...fix(g), saves: g.saves?.map((sp) => ({ ...sp, state: fix(sp.state) })) } as Game;
}
export const writeGames = (gs: Game[]) => { try { localStorage.setItem(GAMES_KEY, JSON.stringify(gs)); } catch {} };
export const getGame = (id: string) => readGames().find((g) => g.id === id);
/** Change one game in storage. Other open pages are told through the storage event. */
export function updateGame(id: string, f: (g: Game) => Game) {
  const gs = readGames(); const i = gs.findIndex((g) => g.id === id); if (i < 0) return;
  gs[i] = { ...f(gs[i]), updated: new Date().toISOString() }; writeGames(gs);
  try { window.dispatchEvent(new StorageEvent("storage", { key: GAMES_KEY })); } catch {}
}

/** The policy in force before year t (the last enacted turn). */
export const inForce = (g: Game, t: number): Levers => { const p = [...g.turns].filter((x) => x.t < t).sort((a, b) => b.t - a.t)[0]; return p ? { ...ZERO, ...p.levers } : { ...ZERO }; };
/** The current year's budget: the draft if there is one, else the policy in force. */
export const currentBudget = (g: Game): Levers => ({ ...inForce(g, g.t), ...(g.draft ?? {}) });
/** Set or nudge a lever in the current year's draft budget (for example from the map). */
export function setDraftLever(id: string, k: NumKey, v: number, mode: "set" | "add" = "set") {
  updateGame(id, (g) => { const L = currentBudget(g); return { ...g, draft: { ...L, [k]: mode === "add" ? (L[k] as number) + v : v }, draftAt: new Date().toISOString() }; });
}
/** Set or nudge the money targeted at one spending subsection (subs.ts) in the current year's draft. */
export function setDraftSub(id: string, sub: string, v: number, mode: "set" | "add" = "set") {
  updateGame(id, (g) => { const L = currentBudget(g), s = { ...(L.subs ?? {}) }; const x = mode === "add" ? (s[sub] ?? 0) + v : v; if (x) s[sub] = x; else delete s[sub]; return { ...g, draft: { ...L, subs: s }, draftAt: new Date().toISOString() }; });
}
export const addLawChange = (id: string, c: LawChange) => updateGame(id, (g) => ({ ...g, laws: [...(g.laws ?? []).filter((x) => !(x.act === c.act && x.t >= c.t)), c] }));
export const addMogOp = (id: string, o: MogOp) => updateGame(id, (g) => ({ ...g, mog: [...(g.mog ?? []), o] }));

/** Everything the game adds to the player's budgets before laws apply: reorganisations, then crisis responses. */
export const gameTurns = (turns: Turn[], g: Pick<Game, "mog" | "responses">, fd: FnData | null): Turn[] => responseTurns(mogTurns(turns, g.mog ?? [], fd), g.responses ?? []);
