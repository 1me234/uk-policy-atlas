// Delivery limits, missions and uncertainty bands: one tab shared by the simulator and the sandbox.
import React, { useEffect, useMemo, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, Seg } from "../ui";
import { LAST_FORECAST, Result, YEARS } from "../sim/engine";
import type { ParamValues } from "../sim/params";
import { METRIC_M, METRICS_M, Mission, missionMet, missionName, missionProgress, missionValue, newMissionId, PRESET_MISSIONS } from "./missions";
import { band, Draws, runDraws, UNCERTAIN } from "./uncertainty";

const f = (v: number, d = 1) => +v.toFixed(d);
const num = (v: number, d = 1) => (isFinite(v) ? v.toLocaleString("en-GB", { maximumFractionDigits: d, minimumFractionDigits: d }) : "–");

function Chart({ title, sub, rows, lines, now, h = 220 }: { title: string; sub: string; rows: any[]; lines: [string, string, string, boolean?][]; now?: number; h?: number }) {
  return <Card title={title} sub={sub}>
    <ResponsiveContainer width="100%" height={h}><LineChart data={rows} margin={{ left: -12, right: 8 }}><CartesianGrid vertical={false} /><XAxis dataKey="y" interval={1} tick={{ fontSize: 11 }} /><YAxis domain={["auto", "auto"]} /><Tooltip /><Legend wrapperStyle={{ fontSize: 11 }} />
      <ReferenceArea x1={YEARS[LAST_FORECAST]} x2={YEARS.at(-1)} fill="var(--soft)" />
      {now != null && <ReferenceLine x={YEARS[now]} stroke="var(--accent)" strokeDasharray="3 3" />}
      {lines.map(([k, n, c, dash]) => <Line key={k} dataKey={k} name={n} stroke={c} strokeDasharray={dash ? "4 4" : undefined} dot={false} strokeWidth={2} />)}</LineChart></ResponsiveContainer></Card>;
}

// ---------- Delivery ----------
export function DeliveryPanel({ R, now }: { R: Result; now?: number }) {
  const S = R.S, SB = R.SB, n = YEARS.length;
  if (!S.dl_nhsCap) return null;
  const on = S.dl_lim?.some((x) => x > 0);
  const csCut = YEARS.map((_, t) => Math.max(0, -((R.csHeadcount[t] / (R.csHeadcount[0] && R.SB ? R.csHeadcount[0] / (1 + 0) : 1)) - 1) * 100));
  const rows = YEARS.map((y, t) => ({ y,
    nW: f(S.dl_nhsWant[t]), nU: f(S.dl_nhsUsed[t]), nC: f(S.dl_nhsCap[t]),
    tW: f(S.dl_teachWant[t]), tU: f(S.dl_teachUsed[t]), tC: f(S.dl_teachCap[t]),
    cD: f(S.dl_conDemand[t]), cC: f(S.dl_conCap[t]), cB: f(S.dl_build[t] * 100, 0), cI: f(S.dl_conInfl[t]),
    doc: f(S.dl_doctors[t] - SB.dl_doctors[t], 2), nur: f(S.dl_nurses[t] - SB.dl_nurses[t], 2), tea: f(S.dl_teachersNew[t] - SB.dl_teachersNew[t], 2), bld: f(S.dl_builders[t] - SB.dl_builders[t], 1),
    leg: f(S.dl_legacy[t], 1), legB: f(SB.dl_legacy[t], 1), csC: f(S.dl_csCap[t], 1), cut: f(csCut[t], 1) }));
  const lost = (want: number[], used: number[]) => want.reduce((s, w, t) => s + Math.max(0, w - used[t]), 0);
  const nhsLost = lost(S.dl_nhsWant, S.dl_nhsUsed), teachLost = lost(S.dl_teachWant, S.dl_teachUsed);
  const conOver = S.dl_conDemand.map((d, t) => Math.max(0, d - S.dl_conCap[t])), conPeak = Math.max(...S.dl_conInfl);
  const backfill = R.dSpend.find((c) => c.id === "csBackfill")?.v.reduce((a, b) => a + b, 0) ?? 0;
  const pipeline = ["pipelines", "conSkills", "itModernise"].reduce((s, id) => s + (R.dSpend.find((c) => c.id === id)?.v.reduce((a, b) => a + b, 0) ?? 0), 0);
  const flags: React.ReactNode[] = [];
  if (nhsLost > 0.5) flags.push(<>The NHS cannot put <b>£{num(nhsLost)}bn</b> of the extra money to full use over the ten years: there are not yet the staff to spend it on. It goes on agency premiums, overtime and higher prices instead. Training places raise the limit, slowly.</>);
  if (teachLost > 0.5) flags.push(<>Schools want <b>{num(teachLost, 0)}k teacher-years</b> more than can be recruited. The money goes on supply teachers and pay drift. Train more teachers to lift the limit.</>);
  if (conOver.some((x) => x > 0.5)) flags.push(<>Building demand runs up to <b>£{num(Math.max(...conOver))}bn</b> a year above what the industry can deliver, pushing construction prices up by as much as <b>{num(conPeak)}%</b>. Only part of the extra money builds anything until capacity catches up. Construction skills money raises capacity after two years.</>);
  if (backfill > 0.2) flags.push(<>Civil service cuts go deeper than IT can support. About <b>£{num(backfill)}bn</b> of the savings over ten years is spent hiring contractors back. IT modernisation lets cuts stick after about three years.</>);
  return <div>
    {!on && <div className="flag gap">Delivery limits are switched off in Parameters ("Delivery limits", first row), so money buys results as soon as it is spent.</div>}
    <div className="muted" style={{ fontSize: 12.5, margin: "0 0 10px" }}>Money only turns into treatment, teachers, homes or leaner departments as fast as the people, firms and systems that spend it can grow. Money above a limit is still spent, so it still adds to borrowing, but only part of it buys anything. Every limit and training time is a parameter you can change under "Delivery limits".</div>
    {flags.length ? flags.map((x, i) => <div key={i} className="flag gap">{x}</div>) : <div className="flag good">Nothing in this plan runs into a delivery limit.</div>}
    {pipeline > 0.05 && <div className="muted" style={{ fontSize: 12.5, margin: "6px 0 10px" }}>Training places, construction skills and IT modernisation cost £{num(pipeline)}bn over ten years.</div>}
    <div className="grid g2" style={{ marginTop: 10 }}>
      <Chart now={now} title="NHS: extra money the workforce can use" sub="£bn a year, real terms" rows={rows} lines={[["nW", "Extra money planned", "var(--muted)", true], ["nC", "What staff can absorb", "var(--c2)", true], ["nU", "Put to use", "var(--c1)"]]} />
      <Chart now={now} title="Schools: extra teachers" sub="thousands of FTE wanted from schools money, and how many can be hired" rows={rows} lines={[["tW", "Wanted", "var(--muted)", true], ["tC", "Can be hired", "var(--c2)", true], ["tU", "Hired", "var(--c1)"]]} />
      <Chart now={now} title="Construction: demand against capacity" sub="£bn a year of extra building (public capital, affordable homes, prisons, projects, private homes from planning reform)" rows={rows} lines={[["cD", "Extra demand", "var(--c4)"], ["cC", "Capacity", "var(--c2)", true]]} />
      <Chart now={now} title="Construction: share delivered and prices" sub="% of extra building money that builds anything; % rise in construction prices" rows={rows} lines={[["cB", "Delivered (%)", "var(--c1)"], ["cI", "Price rise (%)", "var(--c4)"]]} />
      <Chart now={now} title="New staff from training places" sub="thousands working, beyond the baseline" rows={rows} lines={[["doc", "Doctors", "var(--c1)"], ["nur", "Nurses", "var(--c3)"], ["tea", "Teachers", "var(--c2)"], ["bld", "Construction workers", "var(--c4)"]]} />
      <Chart now={now} title="Government IT" sub="% of systems that are legacy; % civil service cut IT can support" rows={rows} lines={[["leg", "Legacy systems", "var(--c4)"], ["legB", "Legacy, baseline", "var(--muted)", true], ["csC", "Cut IT can support", "var(--c1)", true], ["cut", "Cut planned", "var(--c2)"]]} />
    </div>
    <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Years after {YEARS[LAST_FORECAST]} are shaded: the OBR forecast ends there. Limits rise each year on their own as services recruit and firms hire; training places add to them once trainees qualify ({n} years shown).</div>
  </div>;
}

// ---------- Missions ----------
export function MissionsPanel({ R, R0, missions, setMissions, chance, editable = true }: { R: Result; R0: Result; missions: Mission[]; setMissions?: (m: Mission[]) => void; chance?: Record<string, number> | null; editable?: boolean }) {
  const [metric, setMetric] = useState(METRICS_M[0].id);
  const [target, setTarget] = useState<number>(4);
  const [year, setYear] = useState(4);
  const [name, setName] = useState("");
  const M = METRIC_M[metric];
  useEffect(() => { const v = M.get(R0, year); setTarget(+v.toFixed(M.dp)); }, [metric]);
  const add = (m: Mission) => setMissions?.([...missions.filter((x) => x.id !== m.id), m]);
  const unused = PRESET_MISSIONS.filter((p) => !missions.some((m) => m.id === p.id));
  return <div>
    <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>Set the outcomes your government will be judged on. Each one is checked against the model's projection of your plan in its target year. Run the uncertainty draws to see the chance of hitting each one.</div>
    {!missions.length && <div className="flag gap">No missions yet. Add one of the suggested missions or write your own below.</div>}
    {missions.length > 0 && <div className="scroll"><table><thead><tr><th>Mission</th><th>By</th><th className="n">Your plan</th><th className="n">Baseline</th><th className="n">Target</th><th>Status</th>{chance && <th className="n">Chance</th>}{editable && <th />}</tr></thead><tbody>
      {missions.map((m) => { const Mm = METRIC_M[m.metric]; if (!Mm) return null; const v = missionValue(m, R), b = missionValue(m, R0), met = missionMet(m, v), p = missionProgress(m, R, R0);
        return <tr key={m.id}><td><b>{missionName(m)}</b><div className="muted" style={{ fontSize: 12 }}>{Mm.label}{m.note ? `. ${m.note}` : ""}</div></td><td>{YEARS[m.year]}</td>
          <td className="n">{num(v, Mm.dp)} {Mm.unit}</td><td className="n muted">{num(b, Mm.dp)}</td><td className="n">{Mm.better === "lower" ? "≤" : "≥"} {num(m.target, Mm.dp)}</td>
          <td style={{ minWidth: 130 }}><span className={`pill ${met ? "GREEN" : p > 0.5 ? "AMBER" : "RED"}`}>{met ? "On track" : p > 0.5 ? "Close" : "Off track"}</span>
            <div className="bar" style={{ marginTop: 4 }} title={`${Math.round(p * 100)}% of the way from the baseline to the target`}><span style={{ width: `${p * 100}%`, background: met ? "var(--green)" : "var(--amber)" }} /></div></td>
          {chance && <td className="n">{chance[m.id] != null ? `${Math.round(chance[m.id] * 100)}%` : "–"}</td>}
          {editable && <td><button className="seg" style={{ padding: "2px 8px" }} onClick={() => setMissions?.(missions.filter((x) => x.id !== m.id))} aria-label={`Remove ${missionName(m)}`}>Remove</button></td>}</tr>; })}
    </tbody></table></div>}
    {editable && setMissions && <>
      {unused.length > 0 && <div className="controls" style={{ marginTop: 12 }}><span className="muted">Suggested:</span>{unused.map((p) => <button key={p.id} className="seg" onClick={() => add(p)} title={p.note}>+ {p.name}</button>)}</div>}
      <Card title="Write your own mission" style={{ marginTop: 8 }}>
        <div className="controls">
          <label>Measure <select value={metric} onChange={(e) => setMetric(e.target.value)}>{METRICS_M.map((x) => <option key={x.id} value={x.id}>{x.label} ({x.unit})</option>)}</select></label>
          <label>{M.better === "lower" ? "At or below" : "At or above"} <input type="number" value={target} step={Math.pow(10, -M.dp)} onChange={(e) => setTarget(+e.target.value)} style={{ width: 90 }} /> {M.unit}</label>
          <label>by <select value={year} onChange={(e) => setYear(+e.target.value)}>{YEARS.map((y, i) => <option key={y} value={i}>{y}</option>)}</select></label>
          <input type="search" placeholder="Name (optional)" value={name} onChange={(e) => setName(e.target.value)} style={{ minWidth: 180 }} />
          <button className="seg on" onClick={() => { add({ id: newMissionId(), metric, target, year, name: name.trim() || undefined }); setName(""); }}>Add mission</button>
        </div>
        {M.note && <div className="muted" style={{ fontSize: 12 }}>{M.note}</div>}
        <div className="muted" style={{ fontSize: 12 }}>Baseline in {YEARS[year]}: {num(M.get(R0, year), M.dp)} {M.unit}. Your plan: {num(M.get(R, year), M.dp)} {M.unit}.</div>
      </Card>
    </>}
  </div>;
}

// ---------- Uncertainty ----------
const BAND_SERIES: { id: string; title: string; unit: string; get: (R: Result) => number[]; dp: number }[] = [
  { id: "debt", title: "Public sector net debt", unit: "% of GDP", get: (R) => R.psndPct, dp: 1 },
  { id: "psnb", title: "Borrowing", unit: "£bn", get: (R) => R.psnb, dp: 1 },
  { id: "gdp", title: "Real GDP against the baseline", unit: "%", get: (R) => R.gdpPct, dp: 2 },
  { id: "emp", title: "Employment against the baseline", unit: "thousands", get: (R) => R.employmentK, dp: 0 },
  { id: "wait", title: "NHS waiting list", unit: "millions", get: (R) => R.waiting.map((x) => x / 1e6), dp: 2 },
  { id: "homes", title: "Homes built a year", unit: "thousands, England", get: (R) => R.S.homes, dp: 0 },
];
export function UncertaintyPanel({ R, draws, running, progress, start, n }: { R: Result; draws: Draws | null; running: boolean; progress: number; start: () => void; n: number }) {
  const bands = useMemo(() => draws && BAND_SERIES.map((s) => ({ ...s, b: band(draws.results.map(s.get)), bb: band(draws.base.map(s.get)) })), [draws]);
  return <div>
    <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>The model rests on {UNCERTAIN.length} parameters that are estimates or assumptions: multipliers, how many treatments a pound buys, how fast firms respond, delivery limits. This reruns your plan {n} times with each of them drawn at random (assumptions within ±40%, research estimates and the OBR's multipliers within ±25%). The shaded band holds the middle 80% of the draws. It shows how much the answer depends on the model's guesses, not the risk of recessions or other shocks.</div>
    <div className="controls"><button className="seg on" onClick={start} disabled={running}>{running ? `Running… ${progress} of ${n}` : draws ? `Run ${n} draws again` : `Run ${n} draws`}</button>{draws && <span className="muted" style={{ fontSize: 12 }}>The draws show chances of success on the Missions tab too.</span>}</div>
    {bands && <div className="grid g2">{bands.map((s) => {
      const rows = YEARS.map((y, t) => ({ y, r: [f(s.b.lo[t], s.dp), f(s.b.hi[t], s.dp)], rb: [f(s.bb.lo[t], s.dp), f(s.bb.hi[t], s.dp)], c: f(s.get(R)[t], s.dp) }));
      return <Card key={s.id} title={s.title} sub={`${s.unit}: your plan's central projection and the 10th to 90th percentile of the draws`}>
        <ResponsiveContainer width="100%" height={220}><ComposedChart data={rows} margin={{ left: -12, right: 8 }}><CartesianGrid vertical={false} /><XAxis dataKey="y" interval={1} tick={{ fontSize: 11 }} /><YAxis domain={["auto", "auto"]} /><Tooltip formatter={(v: any) => Array.isArray(v) ? `${v[0]} to ${v[1]}` : v} /><Legend wrapperStyle={{ fontSize: 11 }} />
          <Area dataKey="rb" name="Baseline range" stroke="none" fill="var(--muted)" fillOpacity={0.15} />
          <Area dataKey="r" name="Your plan, range" stroke="none" fill="var(--c1)" fillOpacity={0.25} />
          <Line dataKey="c" name="Your plan, central" stroke="var(--c1)" dot={false} strokeWidth={2} /></ComposedChart></ResponsiveContainer></Card>;
    })}</div>}
  </div>;
}

/** The tab: delivery limits, missions and uncertainty for one plan. `run(P)` reruns the plan and the baseline under other parameters. */
export function PlanTab({ R, R0, P, run, missions, setMissions, sig, now, editable = true }: { R: Result; R0: Result; P: ParamValues; run: (P: ParamValues) => [Result, Result]; missions: Mission[]; setMissions?: (m: Mission[]) => void; sig: string; now?: number; editable?: boolean }) {
  const [view, setView] = useState<"delivery" | "missions" | "bands">("delivery");
  const [draws, setDraws] = useState<Draws | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const N = 40;
  useEffect(() => { setDraws(null); }, [sig]);
  const start = () => { setRunning(true); setProgress(0); runDraws(N, P, run, (d) => { setDraws(d); setRunning(false); }, 7, setProgress); };
  const chance = useMemo(() => draws && Object.fromEntries(missions.map((m) => [m.id, draws.results.filter((r) => missionMet(m, missionValue(m, r))).length / draws.results.length])), [draws, missions]);
  const off = missions.filter((m) => METRIC_M[m.metric] && !missionMet(m, missionValue(m, R))).length;
  return <div>
    <div className="controls"><Seg v={view} set={setView} opts={[["delivery", "Delivery limits"], ["missions", `Missions${missions.length ? ` (${missions.length - off} of ${missions.length} on track)` : ""}`], ["bands", "Uncertainty"]]} /></div>
    {view === "delivery" && <DeliveryPanel R={R} now={now} />}
    {view === "missions" && <MissionsPanel R={R} R0={R0} missions={missions} setMissions={setMissions} chance={chance} editable={editable} />}
    {view === "bands" && <UncertaintyPanel R={R} draws={draws} running={running} progress={progress} start={start} n={N} />}
  </div>;
}
