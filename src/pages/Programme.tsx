// Programme for government: commitments that tie a finding (what is wrong) to a draft (the law or policy paper),
// a sandbox game (the moves that deliver it), a mission (the measurable target) and dated milestones.
// Saved in this browser under "atlas-programme". Status comes from the milestones and from the model's projection
// of the linked game or scenario against the mission.
import React, { useEffect, useMemo, useState } from "react";
import { useData } from "../lib";
import { Card, Loading, Page, Seg, Stat } from "../ui";
import { Baseline, buildBaseline, Levers, Result, simulate, YEARS, ZERO } from "../sim/engine";
import { defaultParams, ParamValues } from "../sim/params";
import { Game, gameTurns, readGames } from "../sim/game";
import { fnData } from "../sim/mog";
import { simulateSchedule } from "../sim/campaign";
import { runWithLaws, useLawEffects } from "../law/statute";
import { METRIC_M, METRICS_M, Mission, missionMet, missionName, missionValue, newMissionId, PRESET_MISSIONS } from "../plan/missions";

type Milestone = { id: string; text: string; due: string; done: boolean };
type Commitment = {
  id: string; title: string; area: string; owner: string; why: string; notes: string;
  findingId?: number; draftId?: number; gameId?: string; scenario?: string; mission?: Mission; milestones: Milestone[]; created: string;
};
const LS = "atlas-programme";
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } };
const today = () => new Date().toISOString().slice(0, 10);
const blank = (title = "New commitment"): Commitment => ({ id: newMissionId(), title, area: "", owner: "", why: "", notes: "", milestones: [], created: new Date().toISOString() });
type Note = { id: number; area: string; problem: string; evidence: string; idea: string; status: string };
type DraftLite = { id: number; title: string; stage: string; kind: string };
type Scen = { name: string; levers: Levers };

type Status = "Done" | "On track" | "At risk" | "Off track" | "Not started";
const TONE: Record<Status, string> = { Done: "GREEN", "On track": "GREEN", "At risk": "AMBER", "Off track": "RED", "Not started": "" };

export default function Programme() {
  const d = useData("fiscal", "spending", "nhs_performance", "welfare", "civil_service", "councils", "sim_params", "major_projects");
  const B = useMemo(() => d && buildBaseline(...(d as [any, any, any, any, any, any, any, any])), [d]);
  const P = useMemo(() => defaultParams() as ParamValues, []);
  const fd = useMemo(() => d ? fnData(d[1], d[4]) : null, [d]);
  const LE = useLawEffects();
  const [items, setItems] = useState<Commitment[]>(() => read(LS, []));
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify(items)); } catch {} }, [items]);
  const [view, setView] = useState<"plan" | "timeline">("plan");
  const [open, setOpen] = useState<string | null>(null);
  const notes = useMemo(() => read<Note[]>("atlas-notes", []), []);
  const drafts = useMemo(() => read<DraftLite[]>("atlas-drafts", []), []);
  const games = useMemo(() => readGames(), []);
  const scens = useMemo(() => read<Scen[]>("atlas-scenarios", []), []);
  const base = useMemo(() => B && simulate(B, ZERO, P), [B, P]);

  // One model run per linked game or scenario
  const runs = useMemo(() => {
    const out: Record<string, Result> = {};
    if (!B || !base) return out;
    for (const c of items) {
      if (c.gameId && !out[`g:${c.gameId}`]) { const g = games.find((x) => x.id === c.gameId); if (g) out[`g:${g.id}`] = runGame(B, P, g, base, fd, LE); }
      if (c.scenario && !out[`s:${c.scenario}`]) { const s = scens.find((x) => x.name === c.scenario); if (s) out[`s:${s.name}`] = simulate(B, { ...ZERO, ...s.levers }, P); }
    }
    return out;
  }, [B, base, items, LE, fd]);
  const resultOf = (c: Commitment) => c.gameId ? runs[`g:${c.gameId}`] : c.scenario ? runs[`s:${c.scenario}`] : undefined;

  const statusOf = (c: Commitment): { s: Status; why: string } => {
    const R = resultOf(c), m = c.mission, done = c.milestones.filter((x) => x.done).length, late = c.milestones.filter((x) => !x.done && x.due && x.due < today());
    const met = m && R ? missionMet(m, missionValue(m, R)) : undefined;
    if (c.milestones.length && done === c.milestones.length && met !== false) return { s: "Done", why: "Every milestone is done." };
    if (met === false) return { s: "Off track", why: `The linked plan misses the mission: ${num(missionValue(m!, R!), METRIC_M[m!.metric]?.dp)} against a target of ${m!.target}.` };
    if (late.length) return { s: "At risk", why: `${late.length} milestone${late.length > 1 ? "s are" : " is"} overdue.` };
    if (!done && !R) return { s: "Not started", why: "No milestone done and no plan linked yet." };
    return { s: "On track", why: met ? "The linked plan meets the mission, and no milestone is overdue." : "No milestone is overdue." };
  };
  if (!B || !base) return <Loading />;
  const up = (id: string, f: (c: Commitment) => Commitment) => setItems((xs) => xs.map((c) => (c.id === id ? f(c) : c)));
  const counts = items.reduce((m, c) => { const s = statusOf(c).s; m[s] = (m[s] ?? 0) + 1; return m; }, {} as Record<string, number>);
  const unused = notes.filter((n) => !items.some((c) => c.findingId === n.id));
  const exportMd = () => {
    const md = "# Programme for government\n\n" + items.map((c) => { const st = statusOf(c); const f = notes.find((n) => n.id === c.findingId), dr = drafts.find((x) => x.id === c.draftId), g = games.find((x) => x.id === c.gameId);
      return `## ${c.title}\n\n- Status: ${st.s} (${st.why})\n- Area: ${c.area || "–"}; owner: ${c.owner || "–"}\n- Why: ${c.why || f?.problem || "–"}\n${dr ? `- Draft: ${dr.title} (${dr.stage})\n` : ""}${g ? `- Sandbox game: ${g.name}\n` : ""}${c.scenario ? `- Simulator scenario: ${c.scenario}\n` : ""}${c.mission ? `- Mission: ${missionName(c.mission)}\n` : ""}${c.milestones.length ? "- Milestones:\n" + c.milestones.map((m) => `  - [${m.done ? "x" : " "}] ${m.due || "no date"}: ${m.text}`).join("\n") + "\n" : ""}${c.notes ? `\n${c.notes}\n` : ""}`; }).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" })); a.download = "programme-for-government.md"; a.click();
  };
  const allMs = items.flatMap((c) => c.milestones.map((m) => ({ ...m, c }))).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));

  return <Page title="Programme for government" lede={<>Turn what you found into a plan you can track. Each commitment links a finding (what is wrong), a draft (the law or paper that fixes it), the sandbox game or simulator scenario that carries it out, a mission it is judged on, and dated milestones. Status updates itself from the milestones and from the model's projection of the linked plan. Saved in this browser.</>}
    right={<div className="controls" style={{ margin: 0 }}><button className="seg on" onClick={() => { const c = blank(); setItems((x) => [c, ...x]); setOpen(c.id); }}>New commitment</button><button className="seg" onClick={exportMd} disabled={!items.length}>Export Markdown</button></div>}>
    <div className="grid g4" style={{ marginBottom: 14 }}>
      <Stat v={items.length} l="Commitments" />
      <Stat v={(counts["On track"] ?? 0) + (counts.Done ?? 0)} l="On track or done" color="var(--green)" />
      <Stat v={counts["At risk"] ?? 0} l="At risk (milestones overdue)" color="var(--amber)" />
      <Stat v={counts["Off track"] ?? 0} l="Off track (plan misses its mission)" color="var(--red)" />
    </div>
    {unused.length > 0 && <Card title="Findings not yet in the programme" sub={<>From your notes on <a href="#/findings">Findings & plan</a>. Turn one into a commitment.</>} style={{ marginBottom: 14 }}>
      <div className="controls" style={{ margin: 0 }}>{unused.slice(0, 12).map((n) => <button key={n.id} className="seg" onClick={() => { const c = { ...blank(n.problem.slice(0, 80) || "Commitment"), area: n.area, why: n.problem, findingId: n.id, notes: n.idea }; setItems((x) => [c, ...x]); setOpen(c.id); }}>+ {n.area ? `${n.area}: ` : ""}{n.problem.slice(0, 60)}</button>)}</div>
    </Card>}
    <div className="controls"><Seg v={view} set={setView} opts={[["plan", "Commitments"], ["timeline", `Milestones (${allMs.length})`]]} /></div>
    {!items.length && <div className="flag gap">No commitments yet. Start one with "New commitment", or from a finding above. Write findings on the Findings page, drafts in the Drafting workspace, and play the plan out in the Sandbox, then link them here.</div>}
    {view === "plan" && items.map((c) => {
      const st = statusOf(c), R = resultOf(c), isOpen = open === c.id;
      const f = notes.find((n) => n.id === c.findingId), dr = drafts.find((x) => x.id === c.draftId), g = games.find((x) => x.id === c.gameId);
      const done = c.milestones.filter((m) => m.done).length;
      return <Card key={c.id} style={{ marginBottom: 12 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
          <button className="lever-group" style={{ flex: 1, margin: 0, textAlign: "left" }} onClick={() => setOpen(isOpen ? null : c.id)} aria-expanded={isOpen}><span><b>{c.title}</b>{c.area && <span className="muted"> · {c.area}</span>}{c.owner && <span className="muted"> · {c.owner}</span>}</span></button>
          <span className={`pill ${TONE[st.s]}`} title={st.why}>{st.s}</span>
        </div>
        <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>{st.why} {c.milestones.length ? `${done} of ${c.milestones.length} milestones done.` : ""}</div>
        <div style={{ fontSize: 12.5, marginTop: 6, display: "flex", gap: 14, flexWrap: "wrap" }}>
          {f && <span>Finding: <a href="#/findings">{f.problem.slice(0, 70)}</a></span>}
          {dr && <span>Draft: <a href={`#/draft?open=${dr.id}`}>{dr.title}</a> ({dr.stage})</span>}
          {g && <span>Sandbox: <a href={`#/sandbox?g=${g.id}`}>{g.name}</a> ({g.done ? "finished" : `year ${g.t + 1}`}, {g.turns.length} budgets)</span>}
          {c.scenario && <span>Scenario: {c.scenario}</span>}
          {c.mission && R && <span>Mission: {missionName(c.mission)}: plan gives <b>{num(missionValue(c.mission, R), METRIC_M[c.mission.metric]?.dp)}</b>, baseline {num(missionValue(c.mission, base), METRIC_M[c.mission.metric]?.dp)}</span>}
        </div>
        {isOpen && <Editor c={c} up={(f) => up(c.id, f)} remove={() => { if (confirm(`Delete "${c.title}"?`)) setItems((x) => x.filter((y) => y.id !== c.id)); }} notes={notes} drafts={drafts} games={games} scens={scens} />}
      </Card>;
    })}
    {view === "timeline" && <Card title="Milestones by date" sub="Every milestone across the programme. Tick one off here or in its commitment.">
      {!allMs.length ? <div className="muted">No milestones yet.</div> : <table><thead><tr><th>Due</th><th>Milestone</th><th>Commitment</th><th>Done</th></tr></thead><tbody>
        {allMs.map((m) => { const late = !m.done && m.due && m.due < today(); return <tr key={m.id}><td style={{ whiteSpace: "nowrap", color: late ? "var(--red)" : undefined }}>{m.due || "–"}{late ? " (overdue)" : ""}</td><td>{m.text}</td><td>{m.c.title}</td>
          <td><input type="checkbox" checked={m.done} onChange={(e) => up(m.c.id, (c) => ({ ...c, milestones: c.milestones.map((x) => x.id === m.id ? { ...x, done: e.target.checked } : x) }))} aria-label={`Done: ${m.text}`} /></td></tr>; })}
      </tbody></table>}
    </Card>}
  </Page>;
}

const num = (v: number, d = 1) => (isFinite(v) ? v.toLocaleString("en-GB", { maximumFractionDigits: d, minimumFractionDigits: d }) : "–");
const inp: React.CSSProperties = { width: "100%", background: "var(--panel)", color: "var(--ink)", border: "1px solid var(--line)", borderRadius: 7, padding: "7px 10px", font: "inherit" };

function runGame(B: Baseline, P: ParamValues, g: Game, base: Result, fd: ReturnType<typeof fnData> | null, LE: ReturnType<typeof useLawEffects>): Result {
  const turns = g.done || !g.draft ? g.turns : [...g.turns.filter((x) => x.t < g.t), { t: g.t, levers: g.draft }];
  const tn = gameTurns(turns, g, fd);
  return LE ? runWithLaws(B, tn, P, g.laws ?? [], LE.E, LE.find, base) : simulateSchedule(B, tn, P, base);
}

function Editor({ c, up, remove, notes, drafts, games, scens }: { c: Commitment; up: (f: (c: Commitment) => Commitment) => void; remove: () => void; notes: Note[]; drafts: DraftLite[]; games: Game[]; scens: Scen[] }) {
  const set = <K extends keyof Commitment>(k: K, v: Commitment[K]) => up((x) => ({ ...x, [k]: v }));
  const [ms, setMs] = useState({ text: "", due: "" });
  const M = c.mission;
  return <div style={{ marginTop: 12, borderTop: "1px dashed var(--line)", paddingTop: 12 }}>
    <div className="grid g2">
      <label>Title<input style={inp} value={c.title} onChange={(e) => set("title", e.target.value)} /></label>
      <label>Area<input style={inp} value={c.area} onChange={(e) => set("area", e.target.value)} placeholder="NHS, housing, borders…" /></label>
      <label>Lead department or owner<input style={inp} value={c.owner} onChange={(e) => set("owner", e.target.value)} /></label>
      <label>Why: the problem it fixes<input style={inp} value={c.why} onChange={(e) => set("why", e.target.value)} /></label>
      <label>Finding<select style={inp} value={c.findingId ?? ""} onChange={(e) => set("findingId", e.target.value ? +e.target.value : undefined)}><option value="">None</option>{notes.map((n) => <option key={n.id} value={n.id}>{n.area ? `${n.area}: ` : ""}{n.problem.slice(0, 80)}</option>)}</select></label>
      <label>Draft law or paper<select style={inp} value={c.draftId ?? ""} onChange={(e) => set("draftId", e.target.value ? +e.target.value : undefined)}><option value="">None</option>{drafts.map((x) => <option key={x.id} value={x.id}>{x.title} ({x.stage})</option>)}</select></label>
      <label>Sandbox game that delivers it<select style={inp} value={c.gameId ?? ""} onChange={(e) => up((x) => ({ ...x, gameId: e.target.value || undefined, scenario: e.target.value ? undefined : x.scenario }))}><option value="">None</option>{games.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
      <label>Or a saved simulator scenario<select style={inp} value={c.scenario ?? ""} onChange={(e) => up((x) => ({ ...x, scenario: e.target.value || undefined, gameId: e.target.value ? undefined : x.gameId }))}><option value="">None</option>{scens.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}</select></label>
    </div>
    <div style={{ marginTop: 10 }}><b>Mission</b> <span className="muted" style={{ fontSize: 12 }}>The measure this commitment is judged on, checked against the linked game or scenario.</span></div>
    <div className="controls" style={{ marginTop: 6 }}>
      <select value={M ? M.metric : ""} onChange={(e) => { const id = e.target.value; if (!id) return set("mission", undefined); const p = PRESET_MISSIONS.find((x) => x.metric === id); set("mission", { id: newMissionId(), metric: id, target: p?.target ?? 0, year: p?.year ?? 4 }); }}><option value="">No mission</option>{METRICS_M.map((m) => <option key={m.id} value={m.id}>{m.label} ({m.unit})</option>)}</select>
      {M && <><span>{METRIC_M[M.metric]?.better === "lower" ? "at or below" : "at or above"}</span><input type="number" value={M.target} onChange={(e) => set("mission", { ...M, target: +e.target.value })} style={{ width: 90 }} aria-label="Target" />
        <span>by</span><select value={M.year} onChange={(e) => set("mission", { ...M, year: +e.target.value })}>{YEARS.map((y, i) => <option key={y} value={i}>{y}</option>)}</select></>}
    </div>
    <div style={{ marginTop: 10 }}><b>Milestones</b></div>
    {c.milestones.map((m) => <div key={m.id} className="controls" style={{ margin: "4px 0" }}>
      <input type="checkbox" checked={m.done} onChange={(e) => set("milestones", c.milestones.map((x) => x.id === m.id ? { ...x, done: e.target.checked } : x))} aria-label={`Done: ${m.text}`} />
      <input type="date" value={m.due} onChange={(e) => set("milestones", c.milestones.map((x) => x.id === m.id ? { ...x, due: e.target.value } : x))} aria-label="Due date" />
      <input style={{ ...inp, width: "auto", flex: 1 }} value={m.text} onChange={(e) => set("milestones", c.milestones.map((x) => x.id === m.id ? { ...x, text: e.target.value } : x))} aria-label="Milestone" />
      <button className="seg" onClick={() => set("milestones", c.milestones.filter((x) => x.id !== m.id))}>Remove</button>
    </div>)}
    <div className="controls" style={{ marginTop: 4 }}>
      <input type="date" value={ms.due} onChange={(e) => setMs({ ...ms, due: e.target.value })} aria-label="New milestone due date" />
      <input style={{ ...inp, width: "auto", flex: 1 }} placeholder="e.g. Bill introduced, consultation closes, first 2,000 places open" value={ms.text} onChange={(e) => setMs({ ...ms, text: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && ms.text.trim()) { set("milestones", [...c.milestones, { id: newMissionId(), text: ms.text.trim(), due: ms.due, done: false }]); setMs({ text: "", due: "" }); } }} aria-label="New milestone" />
      <button className="seg on" disabled={!ms.text.trim()} onClick={() => { set("milestones", [...c.milestones, { id: newMissionId(), text: ms.text.trim(), due: ms.due, done: false }]); setMs({ text: "", due: "" }); }}>Add milestone</button>
    </div>
    <label style={{ display: "block", marginTop: 10 }}>Notes<textarea style={{ ...inp, minHeight: 70 }} value={c.notes} onChange={(e) => set("notes", e.target.value)} /></label>
    <div className="controls" style={{ marginTop: 10 }}><button className="seg" onClick={remove}>Delete commitment</button></div>
  </div>;
}
