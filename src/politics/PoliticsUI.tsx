// Politics on screen: polls by group, seats, this year's votes in Parliament, and elections.
import React, { useMemo, useState } from "react";
import { useData } from "../lib";
import { Seg } from "../ui";
import { AXIS_SHORT, commonsFrom, GOV, majority, PolData, Polls, seatsFor, Vec } from "./model";
import { billFate, ElectionRec, nextElection, pollNow, PolState, YEAR_OF, YearBill, yearBills } from "./game";
import { ZERO } from "../sim/engine";
import type { Handling } from "./model";

export function usePolData(): PolData | null { const d = useData<PolData>("politics"); return d ? d[0] : null; }
const name = (D: PolData, p: string) => p === "ni" ? "Northern Ireland" : p === "speaker" ? "Speaker" : p === "cross" ? "Crossbench" : p === "bishops" ? "Bishops" : p.endsWith("-rebels") ? "Labour rebels" : D.parties.find((x) => x.id === p)?.name ?? p;
const colour = (D: PolData, p: string) => p === "ni" ? "#7a6a99" : p === "speaker" ? "#444" : p === "cross" ? "#a1887f" : p === "bishops" ? "#8d6e63" : D.parties.find((x) => x.id === p)?.colour ?? "#999";
const sgn = (v: number, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`;

/** A row of seats as a stacked bar, with the line a majority must cross. */
export function SeatBar({ D, seats, label }: { D: PolData; seats: Record<string, number>; label?: string }) {
  const total = Object.values(seats).reduce((a, b) => a + b, 0);
  const order = ["lab", "grn", "snp", "pc", "ld", "oth", "ni", "speaker", "con", "ref", "rb"].filter((p) => seats[p]);
  return <div style={{ margin: "6px 0 10px" }}>
    {label && <div className="muted" style={{ fontSize: 12, marginBottom: 3 }}>{label}</div>}
    <div style={{ position: "relative", display: "flex", height: 22, borderRadius: 4, overflow: "hidden" }} role="img" aria-label={order.map((p) => `${name(D, p)} ${seats[p]}`).join(", ")}>
      {order.map((p) => <span key={p} title={`${name(D, p)}: ${seats[p]}`} style={{ width: `${(seats[p] / total) * 100}%`, background: colour(D, p) }} />)}
      <span aria-hidden="true" style={{ position: "absolute", left: `${(326 / total) * 100}%`, top: -2, bottom: -2, borderLeft: "2px dashed var(--ink)" }} />
    </div>
    <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 12px", fontSize: 12, marginTop: 4 }}>{order.map((p) => <span key={p}><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 2, background: colour(D, p), marginRight: 4 }} />{name(D, p)} <b>{seats[p]}</b></span>)}</div>
  </div>;
}

/** National polls and polls by group, now against where they started. */
export function PollTable({ D, polls, base }: { D: PolData; polls: Polls; base?: number[] }) {
  const views = Object.keys(polls.views);
  const [v, setV] = useState(views[0]);
  const rows = polls.views[v];
  const order = D.poll.order.map((p, i) => [p, i] as const).sort((a, b) => polls.total[b[1]] - polls.total[a[1]]);
  const b0 = base ?? D.poll.total;
  return <div>
    <div style={{ overflowX: "auto" }}><table><thead><tr><th>Party</th><th className="n">Now</th><th className="n" title={`${D.poll.pollster}, ${D.poll.fieldwork}`}>Start</th><th className="n">Change</th></tr></thead><tbody>
      {order.map(([p, i]) => <tr key={p}><td><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 2, background: colour(D, p), marginRight: 6 }} />{name(D, p)}</td><td className="n"><b>{polls.total[i].toFixed(1)}%</b></td><td className="n muted">{b0[i].toFixed(0)}%</td>
        <td className="n" style={{ color: Math.abs(polls.total[i] - b0[i]) < 0.3 ? undefined : (polls.total[i] > b0[i]) === (p === GOV) ? "var(--green)" : "var(--red)" }}>{sgn(polls.total[i] - b0[i])}</td></tr>)}
    </tbody></table></div>
    <h4 style={{ margin: "12px 0 6px" }}>By group</h4>
    <Seg v={v} set={setV} opts={views.map((x) => [x, x] as [string, string])} />
    <div style={{ overflowX: "auto", marginTop: 6 }}><table><thead><tr><th>Group</th>{order.slice(0, 6).map(([p]) => <th key={p} className="n" style={{ color: colour(D, p) === "#1b2a4a" ? undefined : undefined }}>{name(D, p).replace("Liberal Democrats", "Lib Dem").replace("Conservative", "Con").replace("Reform UK", "Reform").replace("Restore Britain", "Restore")}</th>)}<th className="n" title="Approval points from outcomes this group cares about">Mood</th></tr></thead><tbody>
      {rows.map((g) => <tr key={g.name}><td>{g.name}</td>{order.slice(0, 6).map(([p, i]) => <td key={p} className="n" title={`Started at ${g.base[i]}%`}>{g.now[i].toFixed(0)}%<span className="muted" style={{ fontSize: 11 }}> {Math.abs(g.now[i] - g.base[i]) >= 0.5 ? sgn(g.now[i] - g.base[i], 0) : ""}</span></td>)}
        <td className="n" style={{ color: Math.abs(g.appr) < 0.3 ? undefined : g.appr > 0 ? "var(--green)" : "var(--red)" }}>{sgn(g.appr)}</td></tr>)}
    </tbody></table></div>
    <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Starting point: <a href={D.poll.url} target="_blank" rel="noreferrer">{D.poll.pollster}, {D.poll.fieldwork}</a> (<a href={D.poll.pdf} target="_blank" rel="noreferrer">tables</a>). {D.poll.note} Small changes in small groups are noise in real polls; here they are the model's estimate.</div>
  </div>;
}

/** Why the government's support moved: approval points by cause, and where it now stands on each axis. */
export function WhyPolls({ polls }: { polls: Polls }) {
  const parts = [...polls.appr.parts].sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts));
  return <div style={{ fontSize: 13 }}>
    <div className="grid g3" style={{ gap: 6 }}>{AXIS_SHORT.map((a, k) => <div key={a} className="card" style={{ padding: "6px 10px" }}><div className="muted" style={{ fontSize: 12 }}>{a}</div><b>{shiftText(polls.shift, k)}</b></div>)}</div>
    <div style={{ marginTop: 8 }}>{parts.length ? parts.map((p) => <div key={p.label} className="controls" style={{ margin: "2px 0", justifyContent: "space-between", flexWrap: "nowrap" }}><span className="muted">{p.label}</span><b style={{ color: p.pts > 0 ? "var(--green)" : "var(--red)" }}>{sgn(p.pts)}</b></div>) : <div className="muted">No change in approval yet.</div>}</div>
    <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Approval points across all voters (a point moves Labour's vote by about two thirds of a point). Each group weighs outcomes differently: older voters care more about waiting lists and small boats, younger ones about homes and jobs.</div>
  </div>;
}
function shiftText(v: Vec, k: number) {
  const x = v[k]; if (Math.abs(x) < 0.05) return "Where it was";
  const dir = k === 0 ? (x < 0 ? "to the left" : "to the right") : k === 1 ? (x < 0 ? "more liberal" : "more authoritarian") : x < 0 ? "away from the EU" : "closer to the EU";
  return `${Math.abs(x).toFixed(1)} points ${dir}`;
}

const HANDLING: Record<Handling, string> = { pass: "Put it to a vote", whip: "Make it a confidence vote", concede: "Concede: halve it", drop: "Drop it", peers: "Create peers to pass it" };
/** This year's bills and how each would fare. */
export function BillList({ D, bills, setHandling }: { D: PolData; bills: YearBill[]; setHandling?: (id: string, h: Handling) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!bills.length) return <div className="muted" style={{ fontSize: 13 }}>No bills this year: nothing to vote on.</div>;
  return <div style={{ display: "grid", gap: 6 }}>{bills.map((b) => {
    const fate = billFate(b), col = fate === "passes" ? "var(--green)" : fate === "delayed" ? "var(--amber)" : "var(--red)";
    const opts: Handling[] = !b.commons.passes || b.handling !== "pass" ? (b.law ? ["pass", "whip", "drop"] : ["pass", "whip", "concede", "drop"]) : [];
    if (b.lordsDelay || b.handling === "peers") opts.push(...(opts.length ? ["peers"] as Handling[] : ["pass", "peers"] as Handling[]));
    return <div key={b.id} className="card" style={{ padding: "8px 10px", borderLeft: `3px solid ${col}` }}>
      <div className="controls" style={{ margin: 0, justifyContent: "space-between" }}>
        <b style={{ fontSize: 13.5 }}>{b.name}</b>
        <span style={{ fontSize: 12.5, color: col, fontWeight: 600 }}>{fate === "passes" ? "Passes" : fate === "delayed" ? "Delayed a year" : fate === "dropped" ? "Dropped" : "Defeated"}</span>
      </div>
      <div className="muted" style={{ fontSize: 12.5, margin: "2px 0" }}>Commons {b.commons.ayes} to {b.commons.noes}{b.commons.rebels ? `, with ${b.commons.rebels} Labour rebels` : ""}{b.lords ? ` · Lords ${b.lords.ayes} to ${b.lords.noes}` : b.money ? " · money bill" : ""}. {b.note}</div>
      {opts.length > 0 && setHandling && <div className="controls" style={{ margin: "4px 0 0", gap: 4 }}>{[...new Set(opts)].map((h) => <button key={h} className={`seg ${b.handling === h ? "on" : ""}`} aria-pressed={b.handling === h} style={{ fontSize: 12, padding: "2px 8px" }} onClick={() => setHandling(b.id, h)}>{h === "peers" && b.needPeers ? `Create ${b.needPeers} peers` : HANDLING[h]}</button>)}</div>}
      <button className="linklike" style={{ fontSize: 12, marginTop: 2, background: "none", border: 0, padding: 0, color: "var(--accent-ink)", cursor: "pointer" }} onClick={() => setOpen(open === b.id ? null : b.id)} aria-expanded={open === b.id}>{open === b.id ? "Hide" : "How each side votes"}</button>
      {open === b.id && <div style={{ fontSize: 12.5, marginTop: 4 }}>
        <div className="muted">Moves policy: {AXIS_SHORT.map((a, k) => Math.abs(b.shift[k]) >= 0.05 ? `${a.toLowerCase()} ${shiftText(b.shift, k)}` : null).filter(Boolean).join("; ") || "not at all on the three axes"}.</div>
        {[["Commons", b.commons] as const, ...(b.lords ? [["Lords", b.lords] as const] : [])].map(([h, v]) => <div key={h} style={{ marginTop: 3 }}><b>{h}:</b> {v.who.filter((w) => w.n > 0).map((w) => `${name(D, w.party)} ${w.n} ${w.side === "aye" ? "for" : w.side === "no" ? "against" : "abstain"}`).join(", ")}</div>)}
      </div>}
    </div>; })}</div>;
}

/** The politics card in a sandbox game. */
export function PoliticsCard({ D, polls, bills, pol, t, done, setHandling, callElection, decideLoss, electionNow, postponed }: {
  D: PolData; polls: Polls; bills: YearBill[]; pol?: PolState; t: number; done: boolean; electionNow: boolean; postponed: boolean;
  setHandling?: (id: string, h: Handling) => void; callElection?: (on: boolean) => void; decideLoss?: (c: "concede" | "carry") => void;
}) {
  const [tab, setTab] = useState<"parl" | "polls" | "why" | "elections">("parl");
  const seats = pol?.seats ?? D.commons.seats, m = majority(seats, D.commons.sfAbstain);
  const gi = D.poll.order.indexOf(GOV), lead = polls.total[gi] - Math.max(...polls.total.filter((_, i) => i !== gi));
  const due = nextElection(pol), fails = bills.filter((b) => billFate(b) !== "passes").length;
  const lost = pol?.lost && !pol.lost.choice ? pol.elections?.find((e) => e.t === pol.lost!.t) : undefined;
  return <div>
    {lost && decideLoss && <div className="flag" role="alert" style={{ fontSize: 13 }}><b>You lost the {YEAR_OF(lost.t)} general election.</b> {name(D, lost.winner)} won {lost.seats[lost.winner]} seats to Labour's {lost.seats.lab}. In a real democracy you would now leave office.
      <div className="controls" style={{ marginTop: 6 }}><button className="seg on" onClick={() => decideLoss("concede")}>Concede and end the game</button><button className="seg" onClick={() => decideLoss("carry")}>Play on anyway (sandbox): keep governing with this Parliament</button></div></div>}
    <div className="grid g3" style={{ gap: 8 }}>
      <div className="card stat" style={{ padding: "8px 10px" }}><div className="v" style={{ fontSize: 18, color: lead >= 0 ? "var(--green)" : "var(--red)" }}>Labour {polls.total[gi].toFixed(0)}%</div><div className="l">Polls, {YEAR_OF(t)}</div><div className="d muted">{lead >= 0 ? `lead of ${lead.toFixed(1)} points` : `${(-lead).toFixed(1)} points behind`}</div></div>
      <div className="card stat" style={{ padding: "8px 10px" }}><div className="v" style={{ fontSize: 18, color: m.majority > 0 ? undefined : "var(--red)" }}>{m.majority > 0 ? `Majority ${m.majority}` : `${m.short} short of 326`}</div><div className="l">Labour MPs: {m.gov} of 650</div><div className="d muted">party unity {Math.round(pol?.unity ?? 70)} of 100</div></div>
      <div className="card stat" style={{ padding: "8px 10px" }}><div className="v" style={{ fontSize: 18 }}>{postponed ? "Postponed" : electionNow ? "This year" : due <= 9 ? YEAR_OF(due) : "After 2035-36"}</div><div className="l">Next general election</div><div className="d muted">{postponed ? "Elections (Postponement) Act in force" : electionNow ? "held when you enact this budget" : "by law, or call one early"}</div></div>
    </div>
    <div className="controls" style={{ marginTop: 10 }}><Seg v={tab} set={setTab} opts={[["parl", `Parliament this year${fails ? ` (${fails} in trouble)` : ""}`], ["polls", "Polls and seats"], ["why", "Why the polls move"], ["elections", `Elections (${pol?.elections?.length ?? 0})`]]} /></div>
    {tab === "parl" && <div>
      <div className="muted" style={{ fontSize: 12.5, margin: "0 0 6px" }}>Your changes this year are grouped into bills. Labour MPs rebel when a bill takes policy far from where the party sits, or costs them votes in marginal seats; opposition parties back bills that move policy their way. A bill that fails is left out when you enact. Make it a confidence vote to cut rebels by two thirds at a cost to party unity, concede half of it, or drop it.</div>
      <BillList D={D} bills={bills} setHandling={done ? undefined : setHandling} />
    </div>}
    {tab === "polls" && <div className="grid g2" style={{ alignItems: "start" }}>
      <div><PollTable D={D} polls={polls} /></div>
      <div><SeatBar D={D} seats={seats} label="House of Commons now" />
        <ProjectedSeats D={D} polls={polls} />
        {pol?.polls && pol.polls.length > 0 && <PollTrend D={D} rows={[...pol.polls, { t, total: polls.total }]} />}
      </div></div>}
    {tab === "why" && <WhyPolls polls={polls} />}
    {tab === "elections" && <div style={{ fontSize: 13 }}>
      {(pol?.elections ?? []).length ? (pol!.elections!).map((e) => <ElectionRow key={e.t} D={D} e={e} />) : <div className="muted">No election yet in this game. The 2024 Parliament must be dissolved by July 2029, so one falls in {YEAR_OF(due)} unless you call it sooner.</div>}
      {!done && callElection && !postponed && <label className="check" style={{ marginTop: 8, display: "block" }}><input type="checkbox" checked={pol?.callAt === t} disabled={electionNow && pol?.callAt !== t} onChange={(e) => callElection(e.target.checked)} /> {electionNow && pol?.callAt !== t ? `An election is due this year (${YEAR_OF(t)}).` : `Call an early general election in ${YEAR_OF(t)}, held when you enact this budget`}</label>}
    </div>}
  </div>;
}
export function ProjectedSeats({ D, polls }: { D: PolData; polls: Polls }) {
  const key = polls.total.map((x) => x.toFixed(1)).join();
  const seats = useMemo(() => commonsFrom(D, seatsFor(D, polls.total).gb), [D, key]);
  const m = majority(seats, D.commons.sfAbstain);
  return <><SeatBar D={D} seats={seats} label="If an election were held on these polls" />
    <div className="muted" style={{ fontSize: 12 }}>{m.majority > 0 ? `Labour majority of ${m.majority}.` : m.largest === GOV ? `Hung parliament: Labour largest, ${m.short} short of a majority.` : `${name(D, m.largest)} largest party${(seats[m.largest] ?? 0) >= 326 ? " with a majority" : ", in a hung parliament"}.`} The seat model swings each of 632 synthetic seats from the 2024 result by county; it reproduces 2024 exactly but is rougher than a real MRP.</div></>;
}
function PollTrend({ D, rows }: { D: PolData; rows: { t: number; total: number[] }[] }) {
  const top = D.poll.order.map((p, i) => [p, i] as const).filter(([, i]) => rows.some((r) => r.total[i] >= 8));
  return <div style={{ marginTop: 10 }}><h4 style={{ margin: "0 0 4px" }}>Polls through the game</h4>
    <table><thead><tr><th>Year</th>{top.map(([p]) => <th key={p} className="n">{name(D, p).split(" ")[0]}</th>)}</tr></thead><tbody>
      {rows.map((r, j) => <tr key={j}><td>{YEAR_OF(r.t)}</td>{top.map(([p, i]) => <td key={p} className="n">{r.total[i].toFixed(0)}%</td>)}</tr>)}</tbody></table></div>;
}
function ElectionRow({ D, e }: { D: PolData; e: ElectionRec }) {
  if (e.outcome === "postponed") return <div className="flag" style={{ fontSize: 13 }}>{YEAR_OF(e.t)}: the general election due this year was postponed under the Elections (Postponement) Act.</div>;
  const m = majority(e.seats, D.commons.sfAbstain);
  return <div className={`flag ${e.outcome === "majority" ? "good" : e.outcome === "hung" ? "gap" : ""}`} style={{ fontSize: 13 }}>
    <b>{YEAR_OF(e.t)} general election{e.early ? " (called early)" : ""}:</b> {e.outcome === "majority" ? `Labour re-elected with a majority of ${m.majority}.` : e.outcome === "hung" ? `Hung parliament. Labour is the largest party, ${m.short} short of a majority, and governs as a minority.` : `Labour lost. ${name(D, e.winner)} is the largest party with ${e.seats[e.winner]} seats.`}{e.rigged ? " Ministers controlled the electoral machinery, which added about 4 points to Labour's count." : ""}
    <SeatBar D={D} seats={e.seats} />
    <div className="muted" style={{ fontSize: 12 }}>Votes: {D.poll.order.map((p, i) => [p, e.shares[i]] as const).filter(([, s]) => s >= 1).sort((a, b) => b[1] - a[1]).map(([p, s]) => `${name(D, p)} ${s.toFixed(1)}%`).join(", ")}</div>
  </div>;
}

/** The political reaction to a simulator scenario: polls, seats, and whether today's Parliament would pass it. */
export function SimPolitics({ D, R, R0, L, y, dem, book, le }: { D: PolData; R: import("../sim/engine").Result; R0: import("../sim/engine").Result; L: import("../sim/engine").Levers; y: number; dem: number; book: import("../law/statute").LawChange[]; le: Parameters<typeof yearBills>[0]["le"] }) {
  const [open, setOpen] = useState(false);
  const polls = useMemo(() => pollNow(D, R, R0, y, L, dem), [D, R, R0, y, L, dem]);
  const bills = useMemo(() => yearBills({ D, prev: ZERO, draft: L, lawsNow: book, book, t: L.start, le, govShare: polls.total[D.poll.order.indexOf(GOV)], dem }), [D, L, book, le, polls]);
  const gi = D.poll.order.indexOf(GOV), fails = bills.filter((b) => billFate(b) === "fails").length, delayed = bills.filter((b) => billFate(b) === "delayed").length;
  const rebels = bills.reduce((a, b) => Math.max(a, b.commons.rebels), 0);
  return <div>
    <div style={{ fontSize: 13.5 }}>Labour polls <b>{polls.total[gi].toFixed(1)}%</b> in {YEAR_OF(y)} ({sgn(polls.total[gi] - D.poll.total[gi])} on today). {bills.length ? <>Of {bills.length} bill{bills.length === 1 ? "" : "s"} in this scenario, {fails ? <b style={{ color: "var(--red)" }}>{fails} would be defeated in today's Commons</b> : "all pass the Commons"}{delayed ? `, ${delayed} would be delayed a year by the Lords` : ""}{rebels ? `; the biggest rebellion is ${rebels} Labour MPs` : ""}.</> : "No bills needed: nothing has changed."}{" "}
      <button className="seg" style={{ fontSize: 12, padding: "2px 8px" }} onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Hide details" : "Details"}</button></div>
    {open && <div className="grid g2" style={{ alignItems: "start", marginTop: 10 }}>
      <div><h4 style={{ margin: "0 0 6px" }}>Bills in today's Parliament</h4><BillList D={D} bills={bills} /><h4 style={{ margin: "12px 0 6px" }}>Why the polls move</h4><WhyPolls polls={polls} /></div>
      <div><PollTable D={D} polls={polls} /><ProjectedSeats D={D} polls={polls} /></div>
    </div>}
  </div>;
}
