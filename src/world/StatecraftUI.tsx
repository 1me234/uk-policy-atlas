// Pickers and the results panel for utilities, ownership, trade, foreign affairs and defence (src/sim/statecraft.ts).
import React, { useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useData } from "../lib";
import { Card } from "../ui";
import type { Levers, Result } from "../sim/engine";
import { YEARS } from "../sim/engine";
import type { ParamValues } from "../sim/params";
import { cycleYears, TARGET, TARGETS } from "../sim/ownership";

type SetL = (f: (l: Levers) => Levers) => void;
const sg = (v: number, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`;
const bn = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}£${Math.abs(v).toFixed(1)}bn`;

/** Firms to take into public ownership, and what to pay their shareholders. */
export function OwnershipPicker({ L, setL }: { L: Levers; setL: SetL }) {
  const own = L.own ?? {};
  const setO = (id: string, v: number | null) => setL((l) => { const o = { ...(l.own ?? {}) }; if (v == null) delete o[id]; else o[id] = v; return { ...l, own: o }; });
  return <div style={{ fontSize: 12.5 }}>
    <div className="muted" style={{ margin: "4px 0 6px" }}>Take firms into public ownership from this year. You pay shareholders a share of market value (0 takes the shares outright) and take on the firms' debts. Their investment then counts as public borrowing, their profits as public income. Figures are rounded from company accounts.</div>
    {TARGETS.map((g) => { const v = own[g.id]; const on = v != null;
      return <div key={g.id} className={`lever ${on ? "on" : ""}`} title={g.note}>
        <div className="lever-head"><span>{g.label}</span><span className="lever-v">{on ? `pay ${v}%` : "private"}</span></div>
        <div className="muted" style={{ fontSize: 11.5 }}>Shares £{g.equity}bn · debt £{g.debt}bn · invests £{g.capex}bn/yr · {Math.round(g.foreign * 100)}% foreign-owned</div>
        <div className="controls" style={{ margin: "3px 0 0", gap: 6 }}>
          <select value={on ? (([100, 75, 50, 25, 0].includes(v) ? String(v) : "x")) : "p"} aria-label={`Ownership of ${g.label}`} style={{ padding: "2px 6px", fontSize: 12 }}
            onChange={(e) => setO(g.id, e.target.value === "p" ? null : e.target.value === "x" ? (v ?? 100) : +e.target.value)}>
            <option value="p">Leave private</option><option value="100">Nationalise at market value</option><option value="75">Pay 75% of market value</option><option value="50">Pay half</option><option value="25">Pay a quarter</option><option value="0">Take without compensation</option>{on && ![100, 75, 50, 25, 0].includes(v) && <option value="x">Pay {v}%</option>}
          </select>
          {on && <label className="muted">or <input type="number" min={0} step={5} value={v} onChange={(e) => setO(g.id, Math.max(0, +e.target.value || 0))} style={{ width: 64 }} aria-label="Compensation, % of market value" />%</label>}
        </div>
      </div>; })}
  </div>;
}

/** Bilateral aid to particular countries, on top of the overall aid level. */
export function AidPicker({ L, setL }: { L: Levers; setL: SetL }) {
  const d = useData("oda");
  const [q, setQ] = useState("");
  const aid = L.aid ?? {};
  const setA = (id: string, v: number) => setL((l) => { const a = { ...(l.aid ?? {}) }; if (v) a[id] = v; else delete a[id]; return { ...l, aid: a }; });
  if (!d) return <div className="muted">Loading aid data…</div>;
  const oda = d[0] as any, last = oda.years.length - 1;
  const rows = (oda.by_country as { label: string; values: number[] }[]).filter((r) => !/unspecified|regional/i.test(r.label) && (!q || r.label.toLowerCase().includes(q.toLowerCase()))).slice(0, 60);
  const total = Object.values(aid).reduce((a, b) => a + b, 0);
  return <div style={{ fontSize: 12.5 }}>
    <div className="muted" style={{ margin: "4px 0 6px" }}>UK aid to each country in {oda.years[last]} (FCDO statistics), and your change in £m a year. Changes here add to the overall aid level{total ? `: ${total > 0 ? "+" : "−"}£${Math.abs(total).toLocaleString()}m a year so far` : ""}.</div>
    <input type="search" placeholder="Search countries" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: "100%", boxSizing: "border-box", marginBottom: 6 }} />
    <div style={{ maxHeight: 300, overflowY: "auto" }}>{rows.map((r) => { const base = r.values[last] ?? 0, v = aid[r.label] ?? 0;
      return <div key={r.label} className={`lever ${v ? "on" : ""}`}>
        <div className="lever-head"><span>{r.label}</span><span className="lever-v">£{Math.round(base)}m{v ? ` → £${Math.round(Math.max(0, base + v))}m` : ""}</span></div>
        <div className="controls" style={{ margin: "3px 0 0", gap: 4 }}>
          {[-100, -50, 50, 100].map((p) => <button key={p} className="seg" style={{ fontSize: 11, padding: "1px 6px" }} onClick={() => setA(r.label, Math.round((base * p) / 100))}>{p > 0 ? "+" : ""}{p}%</button>)}
          <input type="number" step={10} value={v} onChange={(e) => setA(r.label, +e.target.value || 0)} style={{ width: 72 }} aria-label={`Change in aid to ${r.label}, £m`} /> <span className="muted">£m</span>
        </div>
      </div>; })}</div>
  </div>;
}

/** Lines for the record of government and the budget summary. */
export function describeStatecraft(prev: Levers, L: Levers): string[] {
  const out: string[] = [];
  const po = prev.own ?? {}, lo = L.own ?? {};
  for (const id of new Set([...Object.keys(po), ...Object.keys(lo)])) if (po[id] !== lo[id]) {
    const g = TARGET[id]; if (!g) continue;
    out.push(lo[id] == null ? `${g.label}: back to private hands` : `${g.label}: nationalised, paying ${lo[id]}% of market value`);
  }
  const pa = prev.aid ?? {}, la = L.aid ?? {};
  for (const id of new Set([...Object.keys(pa), ...Object.keys(la)])) if ((pa[id] ?? 0) !== (la[id] ?? 0)) out.push(`Aid to ${id}: ${sg(la[id] ?? 0, 0)}m a year`);
  return out;
}
export const nStatecraft = (L: Levers) => Object.keys(L.own ?? {}).length + Object.keys(L.aid ?? {}).length;

function Row({ l, v, note }: { l: React.ReactNode; v: React.ReactNode; note?: string }) {
  return <div className="controls" style={{ margin: "3px 0 0", justifyContent: "space-between", flexWrap: "nowrap", fontSize: 13 }} title={note}><span className="muted">{l}</span><b style={{ whiteSpace: "nowrap" }}>{v}</b></div>;
}

/** What the utilities, ownership, trade and defence levers are doing, year by year. */
export function StatecraftPanel({ R, R0, P, L, y, setY }: { R: Result; R0: Result; P: ParamValues; L: Levers; y: number; setY: (t: number) => void }) {
  const S = R.S, B = R0.S;
  const ch = (list: "dReceipts" | "dSpend", id: string, t: number) => (R[list].find((c) => c.id === id)?.v[t] ?? 0) - (R0[list].find((c) => c.id === id)?.v[t] ?? 0);
  const sup = (id: string, t: number) => (R.supplyParts.find((c) => c.id === id)?.v[t] ?? 0) - (R0.supplyParts.find((c) => c.id === id)?.v[t] ?? 0);
  const bills = YEARS.map((yr, t) => ({ yr, energy: Math.round(S.scBill[t]), unsub: Math.round(S.scBillUnsub[t]), base: Math.round(B.scBill[t]), water: Math.round(S.scWaterBill[t]) }));
  const owned = TARGETS.filter((g) => S[`own_${g.id}`]?.[y]);
  const cy = useMemo(() => L.cycle ? cycleYears(P, Math.round(L.cycle), Math.round(L.cycleRoute), YEARS.length) : null, [L.cycle, L.cycleRoute, P]);
  const ftx = (R.scFtx?.[y] ?? 0) - (R0.scFtx?.[y] ?? 0);
  return <div>
    <div className="controls" style={{ marginBottom: 8 }}><span className="muted">Year</span><select value={y} onChange={(e) => setY(+e.target.value)}>{YEARS.map((yr, i) => <option key={yr} value={i}>{yr}</option>)}</select></div>
    <div className="grid g2" style={{ alignItems: "start" }}>
      <Card title="Bills" sub="Typical household energy bill under the price cap and average water bill, £ a year.">
        <Row l="Energy bill paid" v={`£${Math.round(S.scBill[y]).toLocaleString()}`} note="After any cap, freeze, levies moved to tax and cheaper finance from public ownership" />
        <Row l="Energy bill without support" v={`£${Math.round(S.scBillUnsub[y]).toLocaleString()}`} />
        <Row l="State support for energy bills" v={bn(ch("dSpend", "scEnergySupport", y) + ch("dSpend", "scEnergyLevies", y) + ch("dSpend", "scSupplierFail", y))} />
        <Row l="Water bill" v={`£${Math.round(S.scWaterBill[y])}`} />
        <Row l="Storm overflow spills" v={`${S.scSpills[y].toFixed(2)}m hours (baseline ${B.scSpills[y].toFixed(2)}m)`} />
        <Row l="Rail fares vs plan, and journeys" v={`${sg(S.scRailFare[y], 0)}%, ${S.scRailTrips[y].toFixed(2)}bn trips`} />
        <div style={{ height: 180, marginTop: 8 }}><ResponsiveContainer><LineChart data={bills}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="yr" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} width={44} /><Tooltip formatter={(v: any) => `£${(+v).toLocaleString()}`} /><Legend wrapperStyle={{ fontSize: 11 }} />
          <Line dataKey="energy" name="Energy bill paid" stroke="var(--c1)" dot={false} /><Line dataKey="unsub" name="Energy, unsupported" stroke="var(--c3)" strokeDasharray="4 3" dot={false} /><Line dataKey="water" name="Water bill" stroke="var(--c2)" dot={false} /></LineChart></ResponsiveContainer></div>
      </Card>
      <Card title="Public ownership and the sovereign fund" sub="Nationalising adds the price paid and the firms' debts to net debt, but not to borrowing. Then their investment and surplus run through the public accounts each year.">
        {owned.length ? <ul style={{ margin: "0 0 6px", paddingLeft: 18, fontSize: 13 }}>{owned.map((g) => <li key={g.id}>{g.label} <span className="muted">({(L.own ?? {})[g.id]}% of market value)</span></li>)}</ul> : <div className="muted" style={{ fontSize: 13 }}>Nothing nationalised by {YEARS[y]}.</div>}
        <Row l="Added to net debt this year (purchases, debts taken on, fund)" v={bn(ftx)} />
        <Row l="Operating surplus received" v={bn(ch("dReceipts", "scOwnSurplus", y))} />
        <Row l="Investment by nationalised firms (now public)" v={bn(ch("dSpend", "scOwnCapex", y))} />
        <Row l="Corporation tax they no longer pay" v={bn(ch("dReceipts", "scOwnCt", y))} />
        <Row l="Investment treaty awards" v={bn(ch("dSpend", "scIsds", y))} />
        <Row l="Sovereign fund: new money so far, and income" v={`£${S.scSwf[y].toFixed(0)}bn, ${bn(ch("dReceipts", "scSwfInc", y))}`} />
        <Row l="GDP from ownership and the fund" v={`${sg(sup("ownership", y), 2)}%`} note="Investment held back by seizures below market value, and private investment drawn in by a domestic fund" />
      </Card>
      <Card title="Bubble and seizure cycle" sub="Your cycle from the model lab, running in the campaign: the run with the median cash result, against the same sectors left to the market. Change its settings under Parameters.">
        {!cy ? <div className="muted" style={{ fontSize: 13 }}>Off. Switch it on under 'Bubble and seizure cycle' in the levers.</div> : <>
          <table><thead><tr><th>Year</th><th>Stage</th><th className="n">Net cost</th><th className="n">Jobs moved</th></tr></thead><tbody>
            {cy.map((c, i) => { const t = L.start + i; if (t >= YEARS.length) return null; return <tr key={i} style={t === y ? { fontWeight: 600 } : undefined}><td>{YEARS[t]}</td><td>{c.stage || "–"}</td><td className="n">{bn(c.cap + c.res - c.rec)}</td><td className="n">{Math.round(c.jobsK * 1000).toLocaleString()}</td></tr>; })}
          </tbody></table>
          <Row l={`GDP vs a market crash, ${YEARS[y]}`} v={`${sg(sup("cycle", y), 3)}%`} note="Capability the country keeps, times output per £ of capability" />
        </>}
      </Card>
      <Card title="Trade" sub="Lasting effects on the size of the economy, phased in after any negotiation.">
        <Row l="EU relationship in force" v={`${Math.round(S.scEu[y] * 100)}% phased in`} />
        <Row l="Average tariff change" v={`${sg(S.scTariff[y], 1)} points`} />
        <Row l="Customs duties raised" v={bn(ch("dReceipts", "scTariff", y))} />
        <Row l="Payments to the EU" v={bn(ch("dSpend", "scEu", y))} />
        <Row l="GDP from trade policy" v={`${sg(sup("trade", y), 2)}%`} />
        <Row l="Price level from energy, tariffs and world prices" v={`${sg(S.mCpi[y] - B.mCpi[y], 2)}%`} />
      </Card>
      <Card title="Foreign affairs and defence">
        <Row l="Aid, % of national income" v={`${S.scAidPct[y].toFixed(2)}%`} />
        <Row l="People reached by aid" v={`${S.scAidReach[y].toFixed(0)}m a year`} note="Assumed reach per £1m; see Parameters" />
        <Row l="Military aid to Ukraine" v={bn(ch("dSpend", "scUkraine", y))} />
        <Row l="Deployments, war footing, alliances, deterrent" v={bn(ch("dSpend", "scDefOps", y))} />
        <Row l="Conscription" v={bn(ch("dSpend", "scConscript", y))} />
        <Row l="Armed forces" v={`${Math.round(S.scForces[y])}k`} />
        <Row l="Security (0 to 10, game measure)" v={`${S.scSecurity[y].toFixed(1)} (baseline ${B.scSecurity[y].toFixed(1)})`} />
        <Row l="Diplomatic friction (0 to 10)" v={`${S.diplomatic[y].toFixed(1)} (baseline ${B.diplomatic[y].toFixed(1)})`} />
      </Card>
    </div>
  </div>;
}
