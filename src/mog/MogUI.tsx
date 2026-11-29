import React, { useState } from "react";
import { YEARS } from "../sim/engine";
import { describeOp, FnData, FUNCTIONS, MOG_P, MogOp, mogLevers, mogState } from "../sim/mog";

const fnLabel = (id: string) => FUNCTIONS.find((f) => f.id === id)?.label ?? id;
const bn = (v: number) => `£${v >= 10 ? v.toFixed(0) : v.toFixed(1)}bn`;
const newId = () => "d" + Math.random().toString(36).slice(2, 8);

/** Reorganise government in year t: departments as cards, each function movable, and a log of this year's changes. */
export function MogPanel({ ops, setOps, t, fd, editable = true, impact }: { ops: MogOp[]; setOps: (f: (o: MogOp[]) => MogOp[]) => void; t: number; fd: FnData; editable?: boolean; impact?: (withOps: MogOp[], withoutOps: MogOp[]) => React.ReactNode }) {
  const { depts, ended } = mogState(ops, t);
  const [newName, setNewName] = useState("");
  const [pick, setPick] = useState<string[]>([]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [rn, setRn] = useState("");
  const add = (...o: MogOp[]) => setOps((x) => [...x, ...o]);
  const now = ops.filter((o) => o.t === t);
  const mv = mogLevers(ops, fd);
  const nowCost = mv[t]?.mogCost ?? 0, laterCost = mv.at(-1)?.mogCost ?? 0;
  const disrupted = [...new Set(ops.filter((o) => o.t === t && o.op === "move").map((o) => (o as any).fn as string))];
  const total = (ids: string[]) => ({ bn: ids.reduce((a, id) => a + (fd[id]?.bn ?? 0), 0), staff: ids.reduce((a, id) => a + (fd[id]?.staffK ?? 0), 0) });

  return <div style={{ fontSize: 13 }}>
    <div className="muted" style={{ marginBottom: 8 }}>Create, rename, merge and abolish departments, move functions between them, or stop doing something altogether. Changes take effect in {YEARS[t]}. A reorganisation costs money up front and cuts the output of the services it moves for about two years; mergers save some corporate and senior posts once they bed in. You'll be asked how to deal with the disruption as it happens.</div>
    {editable && <div className="card" style={{ padding: "8px 10px", marginBottom: 10 }}>
      <b>New department</b>
      <div className="controls" style={{ margin: "6px 0", flexWrap: "wrap" }}><input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Name, e.g. Department for Homeland Security" style={{ flex: 1, minWidth: 220 }} />
        <button className="seg on" disabled={!newName.trim()} onClick={() => { const id = newId(); add({ t, op: "create", id, name: newName.trim() }, ...pick.map((fn) => ({ t, op: "move" as const, fn, to: id }))); setNewName(""); setPick([]); }}>Create{pick.length ? ` and move ${pick.length} function${pick.length === 1 ? "" : "s"} into it` : ""}</button></div>
      <div className="muted" style={{ fontSize: 12 }}>To split a department, tick the functions to take into the new one: {pick.length ? pick.map(fnLabel).join(", ") : "none ticked"}.</div>
    </div>}
    <div className="grid g2" style={{ gap: 8 }}>
      {depts.map((d) => { const tt = total(d.fns); const others = depts.filter((x) => x.id !== d.id);
        return <div key={d.id} className="card" style={{ padding: "8px 10px" }}>
          <div className="controls" style={{ margin: 0, justifyContent: "space-between", flexWrap: "nowrap" }}>
            {renaming === d.id ? <><input value={rn} onChange={(e) => setRn(e.target.value)} style={{ flex: 1 }} /><button className="seg" onClick={() => { if (rn.trim()) add({ t, op: "rename", dept: d.id, name: rn.trim() }); setRenaming(null); }}>Save</button></>
              : <b>{d.name}{d.created != null && <span className="pill" style={{ marginLeft: 4 }}>new {YEARS[d.created]}</span>}</b>}
            {editable && renaming !== d.id && <button className="hub-x" title="Rename" onClick={() => { setRenaming(d.id); setRn(d.name); }}>✎</button>}
          </div>
          <div className="muted" style={{ fontSize: 12 }}>{bn(tt.bn)} day-to-day budget · {tt.staff.toFixed(1)}k civil servants</div>
          {d.fns.length === 0 && <div className="muted" style={{ fontSize: 12, margin: "4px 0" }}>No functions yet.</div>}
          {d.fns.map((fn) => <div key={fn} className="controls" style={{ margin: "4px 0 0", flexWrap: "nowrap", justifyContent: "space-between", fontSize: 12.5 }}>
            <label style={{ flex: 1 }}>{editable && <input type="checkbox" checked={pick.includes(fn)} onChange={(e) => setPick((p) => e.target.checked ? [...p, fn] : p.filter((x) => x !== fn))} />} {fnLabel(fn)} <span className="muted">{bn(fd[fn]?.bn ?? 0)}</span></label>
            {editable && <><select value="" onChange={(e) => e.target.value && add({ t, op: "move", fn, to: e.target.value })} style={{ maxWidth: 110, fontSize: 12 }} aria-label={`Move ${fnLabel(fn)}`}><option value="">Move to…</option>{others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
              <button className="hub-x" title="Stop doing this: its budget is saved and its staff made redundant" onClick={() => { if (confirm(`Stop ${fnLabel(fn).toLowerCase()} altogether? Its ${bn(fd[fn]?.bn ?? 0)} budget goes, and so does what it delivers.`)) add({ t, op: "end", fn }); }}>✕</button></>}
          </div>)}
          {editable && <div className="controls" style={{ margin: "8px 0 0", flexWrap: "wrap" }}>
            <select value="" onChange={(e) => e.target.value && add({ t, op: "abolish", dept: d.id, into: e.target.value })} style={{ fontSize: 12 }} aria-label={`Merge ${d.name}`}><option value="">Merge into…</option>{others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
            <button className="seg" style={{ fontSize: 12, padding: "2px 8px" }} onClick={() => { if (confirm(d.fns.length ? `Abolish the ${d.name} and stop all its functions (${bn(tt.bn)} a year)? To keep them, merge it instead.` : `Abolish the ${d.name}?`)) add({ t, op: "abolish", dept: d.id }); }}>Abolish</button>
          </div>}
        </div>; })}
    </div>
    {ended.length > 0 && <div className="card" style={{ padding: "8px 10px", marginTop: 8 }}><b>Functions you have stopped</b>
      {ended.map((fn) => <div key={fn} className="controls" style={{ margin: "4px 0 0", justifyContent: "space-between", fontSize: 12.5 }}><span>{fnLabel(fn)} <span className="muted">{bn(fd[fn]?.bn ?? 0)} a year saved</span></span>
        {editable && <select value="" onChange={(e) => e.target.value && add({ t, op: "restore", fn, to: e.target.value })} style={{ fontSize: 12 }}><option value="">Restore it in…</option>{depts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>}</div>)}
    </div>}
    <h4 style={{ margin: "12px 0 4px" }}>Changes in {YEARS[t]}</h4>
    {now.length === 0 ? <div className="muted">None yet.</div> : <ul style={{ margin: 0, paddingLeft: 18 }}>{now.map((o, i) => <li key={i}>{describeOp(o, ops)} {editable && <button className="hub-x" title="Undo this change" onClick={() => setOps((x) => x.filter((y) => y !== o))}>×</button>}</li>)}</ul>}
    {ops.length > 0 && <div className="flag gap" style={{ fontSize: 12.5, marginTop: 8 }}>
      Net cost of all your reorganisations: {nowCost >= 0 ? "£" : "−£"}{Math.abs(nowCost * 1000).toFixed(0)}m in {YEARS[t]}, settling at {laterCost >= 0 ? "£" : "−£"}{Math.abs(laterCost * 1000).toFixed(0)}m a year by {YEARS.at(-1)} (negative is a saving). This excludes budgets of functions you stopped, which show as cuts in their own lines.
      {disrupted.length > 0 && <> Disrupted this year: {disrupted.map(fnLabel).join(", ")} (about {MOG_P.dip}% less output, recovering over {MOG_P.dipYears} years).</>}
    </div>}
    {impact && now.length > 0 && <div style={{ marginTop: 8 }}><h4 style={{ margin: "0 0 2px" }}>What this year's changes do in the model</h4>{impact(ops, ops.filter((o) => o.t !== t))}</div>}
    <div className="muted" style={{ fontSize: 11.5, marginTop: 8 }}>Costs: about £15m per department created or abolished (NAO, 2010), £8m a year to run a new department, £2m plus £1k per civil servant for each function moved. Disruption: {MOG_P.dip}% less output in the first year (Institute for Government, 2010). Mergers save the senior team (£8m a year) and a fifth of combined corporate posts, phased in over two years. Assumptions unless a source is named.</div>
  </div>;
}

/** What the player can do about this year's problems. */
export function CrisisCards({ crises, chosen, choose }: { crises: { id: string; area: string; title: string; text: string; options: { id: string; label: string; text: string }[] }[]; chosen: Record<string, string>; choose: (crisis: string, option: string) => void }) {
  if (!crises.length) return null;
  return <div style={{ display: "grid", gap: 8 }}>{crises.map((c) => <div key={c.id} className="card" style={{ padding: "8px 10px", borderLeft: "3px solid var(--amber)" }}>
    <div className="muted" style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: ".04em" }}>{c.area}</div>
    <b>{c.title}</b>
    <p style={{ margin: "4px 0 6px", fontSize: 13 }}>{c.text}</p>
    <div style={{ display: "grid", gap: 4 }}>{c.options.map((o) => <button key={o.id} className={`seg ${chosen[c.id] === o.id ? "on" : ""}`} style={{ textAlign: "left", padding: "5px 9px", fontSize: 12.5 }} onClick={() => choose(c.id, o.id)}><b>{o.label}</b><span style={{ display: "block", opacity: 0.85 }}>{o.text}</span></button>)}</div>
  </div>)}</div>;
}
