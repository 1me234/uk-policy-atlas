// Spending in detail: the lever panel that breaks each budget into subsections, and the outcomes table.
import { FreeRange } from "./FreeRange";
import React, { useState } from "react";
import type { Baseline, Levers, Result } from "./engine";
import { YEARS } from "./engine";
import { AREAS, areaLeverBn, drives, METRIC, spreadOf, SUB, Sub, SubArea, subMax, subsOf, subStep } from "./subs";

const bn = (v: number, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}£${Math.abs(v).toFixed(d)}bn`;
const dp = (v: number) => (Math.abs(v) < 1 ? 2 : 1);

/** Count of subsections with targeted money. */
export const nSubs = (L: Levers) => Object.values(L.subs ?? {}).filter((v) => v).length;

/** Set the money targeted at one subsection (0 removes it). */
export const withSub = (L: Levers, id: string, v: number): Levers => { const s = { ...(L.subs ?? {}) }; if (v) s[id] = +v.toFixed(2); else delete s[id]; return { ...L, subs: s }; };

/** Lines describing changes to targeted subsection money between two budgets. */
export function describeSubs(prev: Levers, L: Levers): string[] {
  const a = prev.subs ?? {}, b = L.subs ?? {}, out: string[] = [];
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) if ((a[id] ?? 0) !== (b[id] ?? 0)) {
    const f = (v: number) => v ? `${bn(v, 2)} a year` : "as planned"; out.push(`${SUB[id]?.label ?? id}: ${f(a[id] ?? 0)} → ${f(b[id] ?? 0)}`);
  }
  return out;
}

export function SubPicker({ L, setL, B, prev }: { L: Levers; setL: (f: (l: Levers) => Levers) => void; B: Baseline; prev?: Levers }) {
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const subs = L.subs ?? {};
  const set = (id: string, v: number) => setL((l) => withSub(l, id, v));
  const ql = q.toLowerCase();
  return <div style={{ fontSize: 12.5 }}>
    <div className="muted" style={{ margin: "4px 0 6px" }}>Every budget broken into what it is spent on. Money you put into a subsection only improves what that subsection does: £1bn for children's speech and language therapy cuts children's community waits, not the hospital waiting list. Raising a whole budget with the levers above spreads the money across its subsections in proportion to today's spending. Figures are £bn a year in today's prices.</div>
    <input type="search" placeholder="Search, e.g. speech therapy, frigates, potholes" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: "100%", boxSizing: "border-box", marginBottom: 4 }} />
    {AREAS.map((a) => {
      const ss = subsOf(a.id).filter((s) => !ql || s.label.toLowerCase().includes(ql) || a.label.toLowerCase().includes(ql) || drives(s).some((d) => d.includes(ql)));
      if (!ss.length) return null;
      const tg = subsOf(a.id).reduce((x, s) => x + (subs[s.id] ?? 0), 0), whole = areaLeverBn(a, L, B.rdel), isOpen = open === a.id || !!ql;
      const spread = spreadOf(a, whole);
      return <div key={a.id}>
        <button className="lever-group" style={{ textTransform: "none", letterSpacing: 0, fontSize: 12.5 }} onClick={() => setOpen(isOpen && !ql ? null : a.id)} aria-expanded={isOpen}>
          <span>{isOpen ? "▾" : "▸"} {a.label} <span className="muted" style={{ fontWeight: 400 }}>£{a.total.toFixed(1)}bn</span></span>
          <span>{whole ? <span className="pill" title="Change to the whole budget, from the levers above">{bn(whole)} whole</span> : null} {tg ? <span className="pill" style={{ color: "var(--accent)" }}>{bn(tg)} targeted</span> : null}</span>
        </button>
        {isOpen && <AreaNote a={a} whole={whole} />}
        {isOpen && ss.map((s) => <SubRow key={s.id} s={s} v={subs[s.id] ?? 0} was={prev ? prev.subs?.[s.id] ?? 0 : undefined} spread={spread[s.id] ?? 0} set={(v) => set(s.id, v)} />)}
      </div>;
    })}
  </div>;
}

function AreaNote({ a, whole }: { a: SubArea; whole: number }) {
  const t = a.spread === "none" ? (a.lever ? a.note : a.note ?? "No whole-budget lever: change the subsections directly.") : whole ? `The ${bn(whole)} change to the whole budget is spread across ${a.spread === "all" ? "every subsection" : "the day-to-day subsections"} below in proportion to their size (shown as "spread").` : a.note;
  return t ? <div className="muted lever-help" style={{ margin: "2px 0 4px" }}>{t}{a.source ? <> Total: {a.source}.</> : null}</div> : null;
}

function SubRow({ s, v, was, spread, set }: { s: Sub; v: number; was?: number; spread: number; set: (v: number) => void }) {
  const [more, setMore] = useState(false);
  const mx = subMax(s), mn = -s.base, changed = was != null ? v !== was : !!v;
  const pct = s.base ? ` (${v > 0 ? "+" : ""}${((v / s.base) * 100).toFixed(0)}%)` : "";
  return <div className={`lever ${changed ? "on" : ""}`}>
    <div className="lever-head"><span>{s.label}</span><span className="lever-v">{v ? bn(v, dp(v)) + pct : `£${s.base.toFixed(s.base < 1 ? 2 : 1)}bn`}{was != null && v !== was && <span className="muted"> (was {bn(was, dp(was))})</span>}</span></div>
    <FreeRange min={mn} max={mx} step={subStep(s)} value={v} onChange={set} onReset={() => set(was ?? 0)} label={s.label} floor={mn} />
    <div className="muted lever-help">
      {drives(s).length ? <>Drives: {drives(s).join(", ")}.</> : <>Buys nothing the model tracks{s.note ? "" : "."}</>}
      {spread ? <> Spread from the whole budget: {bn(spread, 2)}.</> : null}
      {" "}<button className="linkish" onClick={() => setMore((m) => !m)} style={{ background: "none", border: 0, padding: 0, color: "var(--accent)", cursor: "pointer", font: "inherit" }}>{more ? "less" : "source"}</button>
      {more && <div style={{ marginTop: 2 }}><span className={`pill kind-${s.kind}`}>{s.kind}</span> Today: £{s.base.toFixed(2)}bn a year{s.cls === "cap" ? " (capital)" : s.cls === "wel" ? " (benefits)" : ""}. {s.source ? <>{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.source}</a> : s.source}. </> : null}{s.residual ? "What is left of the budget after the other lines. " : null}{s.note}
        <div>Per £1bn a year: {s.fx.map((f) => { const M = METRIC[f.m]; return `${M ? M.label.replace(/ \(.*\)$/, "") : drives({ ...s, fx: [f] })[0]} ${f.per > 0 ? "+" : "−"}${+Math.abs(f.per).toPrecision(2)}${M?.unit && !M.unit.includes("vs") ? ` ${M.unit}` : ""}${f.mode === "flow" ? " a year" : f.mode === "build" ? ` (lasting, from year ${(f.lag ?? 0) + 1})` : f.lag ? ` after ${f.lag} yr` : ""}`; }).join("; ") || "none"}.</div></div>}
    </div>
  </div>;
}

/** Outcomes of spending in detail that this plan moves, grouped, against the baseline. */
export function DetailOutcomes({ R, t = YEARS.length - 1, all = false }: { R: Result; t?: number; all?: boolean }) {
  const rows = R.scores.filter((s) => s.detail && (all || Math.abs(s.scen - s.base) > Math.max(1e-3, Math.abs(s.base) * 1e-3)));
  if (!rows.length) return <div className="muted">Change a whole budget or target money at a subsection (under "Spending in detail") to see what it buys: A&E waits, GP appointments, children's community waits, frigates, munitions, potholes and more.</div>;
  const f = (v: number, u: string, d = 1) => `${v.toFixed(d)}${u === "%" ? "%" : u === "£bn" ? "bn" : u ? ` ${u}` : ""}`;
  let g = "";
  return <table><thead><tr><th>Outcome</th><th className="n">Baseline</th><th className="n">Plan</th></tr></thead><tbody>
    {rows.map((s) => { const M = METRIC[s.detail!]; const d = s.scen - s.base, good = s.higherIsBetter == null ? null : (d > 0) === s.higherIsBetter; const head = s.area !== g && (g = s.area);
      const vs = s.unit.includes("vs baseline");
      return <React.Fragment key={s.detail}>{head && <tr><td colSpan={3} className="muted" style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: ".05em", paddingTop: 10 }}>{s.area}</td></tr>}
        <tr title={[M.source, M.note].filter(Boolean).join(". ")}><td>{s.label} <span className={`pill kind-${M.kind}`} style={{ fontSize: 10 }}>{M.kind[0]}</span></td><td className="n muted">{vs ? "–" : f(s.base, s.unit, M.dp ?? 0)}</td>
          <td className="n" style={{ fontWeight: 600, color: good == null ? undefined : good ? "var(--green)" : "var(--red)" }}>{vs ? `${d > 0 ? "+" : ""}${d.toFixed(M.dp ?? 0)} ${s.unit.replace(" vs baseline", "")}` : f(s.scen, s.unit, M.dp ?? 0)}</td></tr></React.Fragment>; })}
  </tbody></table>;
}
