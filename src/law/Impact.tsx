// What a change does, made explicit: indicator by indicator, budget line by budget line, group by group, over time.
// Used for laws (with the law against without it) and for whole plans (against the baseline).
import React, { useMemo } from "react";
import { assess, Baseline, buildBaseline, LEVERS, NumKey, Result, YEARS } from "../sim/engine";
import { defaultParams, ParamValues } from "../sim/params";
import { useData } from "../lib";
import type { LawChange } from "./statute";
import { placeMix, titleCase, visaBreakdown } from "../sim/visaPeople";

const T = YEARS.length - 1;
const sgn = (v: number, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`;
const dp = (u: string) => (u === "m" ? 2 : u === "k" || u === "" || u.startsWith("k") ? 0 : 1);
const unitText = (u: string) => u === "£bn" ? "bn" : u === "% GDP" ? " pts" : u.startsWith("% vs") ? "%" : u.startsWith("k vs") ? "k" : u === "" ? "" : u === "m" ? "m" : ` ${u}`;
export const fmtDelta = (v: number, u: string) => `${u === "£bn" ? (v < 0 ? "−£" : "+£") + Math.abs(v).toFixed(1) : sgn(v, dp(u))}${unitText(u)}`;
const tiny = (v: number, u: string) => Math.abs(v) < (u === "m" ? 0.005 : u === "£bn" || u.startsWith("%") || u === "% GDP" ? 0.05 : 0.5);

/** The years worth showing for a change made in year t: then, two years on, and the end of the term. */
export const yearsFor = (t: number) => [...new Set([t, Math.min(t + 2, T), T])];

type Row = { area: string; label: string; unit: string; hib: boolean | null; d: number[] };
export function scoreDiffs(B: Baseline, R1: Result, R0: Result, ys: number[]): Row[] {
  const A = ys.map((y) => assess(B, R1, y).scores), Z = ys.map((y) => assess(B, R0, y).scores);
  return A[0].map((s, i) => ({ area: s.area, label: s.label.replace(/ \d{4}-\d\d$/, ""), unit: s.unit, hib: s.higherIsBetter, d: ys.map((_, j) => A[j][i].scen - Z[j][i].scen) }))
    .filter((r) => r.d.some((v) => !tiny(v, r.unit)));
}

type Line = { kind: "Receipts" | "Spending"; id: string; label: string; d: number[] };
export function channelDiffs(R1: Result, R0: Result, ys: number[]): Line[] {
  const one = (kind: Line["kind"], a: Result["dReceipts"], z: Result["dReceipts"]) => a.map((c) => { const c0 = z.find((x) => x.id === c.id); return { kind, id: c.id, label: c.label, d: ys.map((y) => c.v[y] - (c0?.v[y] ?? 0)) }; });
  return [...one("Receipts", R1.dReceipts, R0.dReceipts), ...one("Spending", R1.dSpend, R0.dSpend)].filter((l) => l.d.some((v) => Math.abs(v) >= 0.05))
    .sort((a, b) => Math.abs(b.d.at(-1)!) - Math.abs(a.d.at(-1)!));
}

// ---------- People ----------
type Pop = { all: number; u18: number; o65: number; name: string; geography: string };
export function usePopulation() {
  const d = useData<{ areas: Record<string, Pop>; source: { name: string; url: string } }>("population");
  return useMemo(() => {
    if (!d) return null;
    const A = Object.values(d[0].areas);
    const by = (n: string) => A.find((a) => a.name === n)!;
    const uk = by("UNITED KINGDOM");
    const places = [...A.filter((a) => a.geography === "Region"), by("WALES"), by("SCOTLAND"), by("NORTHERN IRELAND")].filter(Boolean);
    return { uk, places, source: d[0].source };
  }, [d]);
}

type Group = { name: string; size?: (p: Pop, R: Result, y: number) => number; sizeNote?: string; scores: string[]; lines: string[] };
const GROUPS: Group[] = [
  { name: "Children (under 18)", size: (p) => p.u18, scores: ["Children in relative poverty", "Teachers (FTE)", "SEND deficit", "Children waiting for community health services (incl. speech and language therapy)", "Average Attainment 8 score at GCSE", "Children in care (England)"], lines: ["schools", "highNeeds", "teacherPay", "earlyYears", "uc"] },
  { name: "Working-age adults (18 to 64)", size: (p) => p.all - p.u18 - p.o65, scores: ["Employment", "Real GDP level", "GDP per person"], lines: ["income", "incomeHigher", "incomeAdd", "pa", "nics", "nicsEr", "vat", "fuel", "uc", "healthBen", "welfare", "cs"] },
  { name: "Pensioners (65 and over)", size: (p) => p.o65, scores: ["Pensioners in relative poverty"], lines: ["pension", "socialCare"] },
  { name: "Disabled people and carers", sizeNote: "about 3.7m claim PIP or the UC health element", scores: [], lines: ["healthBen", "socialCare"] },
  { name: "Patients waiting for NHS care", size: (_, R, y) => R.waiting[y], scores: ["NHS waiting list", "Beds held by delayed discharges", "A&E patients seen within 4 hours", "GP practice appointments a month", "Cancer treatment within 62 days of urgent referral", "Adults waiting for community health services", "People waiting for mental health treatment"], lines: ["nhs", "inactive"] },
  { name: "Homeless households in temporary accommodation", size: (_, R, y) => R.S.ta[y] * 1000, scores: ["Households in temporary accommodation", "Homes built a year", "House prices", "Rents and house prices from population change"], lines: ["ta", "housing", "hb"] },
  { name: "Council taxpayers and local services", size: (p) => p.all, scores: ["Usable reserves"], lines: ["ctax", "councils"] },
  { name: "People on work, study and family visas", sizeNote: "about 1.8m before settlement", scores: ["Residents on work, study and family visas", "Workers on visas", "Net migration from visa changes"], lines: ["visaTax", "visaIndirect", "visaFees", "visaLevy", "visaServices"] },
  { name: "Care, NHS, universities, farms and hospitality", sizeNote: "employers relying on visas", scores: ["Adult social care vacancies", "Overseas doctors and nurses (extra)", "International student fee income", "Universities forecasting a deficit", "Seasonal farm workers (extra)", "Hospitality workers on visas (extra)"], lines: ["visaRecruit"] },
  { name: "People seeking asylum", size: (_, R, y) => R.S.asySupported[y] * 1000, scores: ["Awaiting an initial decision", "Appeals waiting", "People in asylum support", "Of whom in hotels", "Refused, still in the UK", "Inadmissible, not removed"], lines: ["asySupport", "asyCase", "asyReturns"] },
  { name: "Prisoners, victims and the police", size: (_, R, y) => R.S.prisonPop[y] * 1000, sizeNote: "prisoners", scores: ["Prison places spare", "Police officers"], lines: ["prisons", "prisonRun"] },
];

function Delta({ v, unit, hib }: { v: number; unit: string; hib: boolean | null }) {
  const good = hib == null || tiny(v, unit) ? null : (v > 0) === hib;
  return <b style={{ color: good == null ? undefined : good ? "var(--green)" : "var(--red)", whiteSpace: "nowrap" }}>{tiny(v, unit) ? "–" : fmtDelta(v, unit)}</b>;
}

/** Who gains and who loses. Compares R1 with R0 (or with the baseline paths when R0 is omitted). */
export function GroupEffects({ B, R1, R0, y, pop }: { B: Baseline; R1: Result; R0: Result; y: number; pop: Pop }) {
  const S1 = assess(B, R1, y).scores, S0 = assess(B, R0, y).scores;
  const lines = channelDiffs(R1, R0, [y]);
  const barnett = lines.find((l) => l.id === "barnett")?.d[0] ?? 0;
  return <div className="grid g2" style={{ gap: 8 }}>
    {GROUPS.map((g) => {
      const items = [
        ...g.scores.map((l) => { const i = S1.findIndex((s) => s.label.replace(/ \d{4}-\d\d$/, "") === l); return i < 0 ? null : { label: l, v: S1[i].scen - S0[i].scen, unit: S1[i].unit, hib: S1[i].higherIsBetter }; }),
        ...g.lines.map((id) => { const l = lines.find((x) => x.id === id); return l ? { label: `${l.label} (${l.kind === "Receipts" ? "tax paid" : "spending"})`, v: l.d[0], unit: "£bn", hib: l.kind === "Spending" ? true : false } : null; }),
      ].filter((x): x is NonNullable<typeof x> => !!x && !tiny(x.v, x.unit));
      const size = g.size ? g.size(pop, R1, y) : null;
      return <div key={g.name} className="card" style={{ padding: "8px 10px", opacity: items.length ? 1 : 0.6 }}>
        <div className="controls" style={{ margin: 0, justifyContent: "space-between" }}><b style={{ fontSize: 13 }}>{g.name}</b><span className="muted" style={{ fontSize: 12 }}>{size != null ? `${size >= 1e6 ? (size / 1e6).toFixed(1) + "m" : Math.round(size / 1000) + "k"}${g.sizeNote ? ` ${g.sizeNote}` : ""}` : g.sizeNote}</span></div>
        {items.length ? items.map((x) => <div key={x.label} className="controls" style={{ margin: "2px 0 0", justifyContent: "space-between", fontSize: 12.5, flexWrap: "nowrap" }}><span className="muted">{x.label}</span><Delta v={x.v} unit={x.unit} hib={x.hib} /></div>)
          : <div className="muted" style={{ fontSize: 12 }}>No modelled effect.</div>}
      </div>; })}
    {Math.abs(barnett) >= 0.05 && <div className="card" style={{ padding: "8px 10px" }}><b style={{ fontSize: 13 }}>Scotland, Wales and Northern Ireland</b>
      <div className="muted" style={{ fontSize: 12 }}>Barnett consequentials, split by population as the formula does</div>
      {(() => { const n = [["Scotland", 5545500], ["Wales", 3175181], ["Northern Ireland", 1928446]] as const, tot = n.reduce((a, x) => a + x[1], 0);
        return n.map(([k, p]) => <div key={k} className="controls" style={{ margin: "2px 0 0", justifyContent: "space-between", fontSize: 12.5 }}><span className="muted">{k}</span><Delta v={barnett * p / tot} unit="£bn" hib /></div>); })()}</div>}
  </div>;
}

/** Population today, by nation and region, with age structure. */
export function PopulationTable({ pop, R, y }: { pop: NonNullable<ReturnType<typeof usePopulation>>; R?: Result; y?: number }) {
  const { uk, places, source } = pop;
  const pct = (a: number, b: number) => `${((a / b) * 100).toFixed(1)}%`;
  const resid = R && y != null ? R.S.residents[y] : 0;
  const vd = useData<any>("visas"), V = vd?.[0];
  const visaD = R && y != null ? (R.S.visaResidents?.[y] ?? 0) - (R.SB.visaResidents?.[y] ?? 0) : 0;
  const place = V && Math.abs(visaD) >= 0.5 ? new Map(placeMix(V)) : null;
  const br = V && R && y != null && Math.abs(visaD) >= 0.5 ? visaBreakdown(V, R, y) : null;
  return <div style={{ fontSize: 13 }}>
    <div className="grid g2" style={{ gap: 8, marginBottom: 10 }}>
      {[["UK population", `${(uk.all / 1e6).toFixed(1)}m`, "mid-2025"], ["Under 18", `${(uk.u18 / 1e6).toFixed(1)}m`, pct(uk.u18, uk.all)], ["18 to 64", `${((uk.all - uk.u18 - uk.o65) / 1e6).toFixed(1)}m`, pct(uk.all - uk.u18 - uk.o65, uk.all)], ["65 and over", `${(uk.o65 / 1e6).toFixed(1)}m`, pct(uk.o65, uk.all)]].map(([l, v, d]) =>
        <div key={l} className="card stat" style={{ padding: "8px 10px" }}><div className="v" style={{ fontSize: 18 }}>{v}</div><div className="l">{l}</div><div className="d muted">{d}</div></div>)}
    </div>
    {R && y != null && Math.abs(resid) >= 0.5 && <div className="flag gap" style={{ fontSize: 12.5 }}>Your policies change the number of residents by {sgn(resid, 0)}k by {YEARS[y]} against the OBR's projection, through migration, settlement and removals.</div>}
    <div style={{ overflowX: "auto" }}><table><thead><tr><th>Nation or region</th><th className="n">People</th><th className="n">Under 18</th><th className="n">65+</th><th className="n" title="People 65 and over per 100 aged 18 to 64">Old-age ratio</th>{place && <th className="n" title="Change in residents on work, study and family visas, shared out by where international migrants arrive">Visa change</th>}</tr></thead><tbody>
      {places.map((p) => <tr key={p.name}><td>{p.name.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()).replace(/ (And|The) /g, (m) => m.toLowerCase())}</td><td className="n">{(p.all / 1e6).toFixed(2)}m</td><td className="n">{pct(p.u18, p.all)}</td><td className="n">{pct(p.o65, p.all)}</td><td className="n" title="People 65 and over per 100 aged 18 to 64">{((p.o65 / (p.all - p.u18 - p.o65)) * 100).toFixed(0)}</td>{place && <td className="n">{sgn(visaD * (place.get(p.name) ?? 0), 1)}k</td>}</tr>)}
    </tbody></table></div>
    <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Source: <a href={source.url} target="_blank" rel="noreferrer">{source.name}</a>. Old-age ratio is people 65 and over per 100 aged 18 to 64.</div>
    {br && <div style={{ marginTop: 10 }}><h4 style={{ margin: "0 0 4px" }}>Who the visa changes add or remove, {YEARS[y!]}</h4>
      <div className="grid g2" style={{ gap: 8 }}>{([["Route", br.route], ["Nationality", br.nationality.slice(0, 6)], ["Age", br.age], ["Sex", br.sex], ["Skill level", br.skill]] as [string, [string, number][]][]).map(([h, m]) =>
        <div key={h} className="card" style={{ padding: "6px 10px" }}><b style={{ fontSize: 12.5 }}>{h}</b>{m.filter(([, v]) => Math.abs(v) >= 0.05).map(([k, v]) => <div key={k} className="controls" style={{ margin: "1px 0", justifyContent: "space-between", fontSize: 12 }}><span className="muted">{titleCase(k)}</span><b>{sgn(v, 1)}k</b></div>)}</div>)}</div>
      <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>From the Home Office and ONS mix of each visa route; details on the <a href="#/migration?tab=visamodel">migration page</a>.</div></div>}
  </div>;
}

/** The full breakdown for one change: indicators over time, budget lines and departments, and groups. */
export function ImpactBreakdown({ B, R1, R0, t, pop, compact }: { B: Baseline; R1: Result; R0: Result; t: number; pop?: Pop; compact?: boolean }) {
  const ys = yearsFor(t);
  const rows = useMemo(() => scoreDiffs(B, R1, R0, ys), [R1, R0, t]);
  const lines = useMemo(() => channelDiffs(R1, R0, ys), [R1, R0, t]);
  const head = <tr><th></th>{ys.map((y) => <th key={y} className="n">{YEARS[y]}</th>)}</tr>;
  const borrow = ys.map((y) => R1.psnb[y] - R0.psnb[y]);
  if (!rows.length && !lines.length) return <div className="muted" style={{ fontSize: 12.5 }}>No modelled effect on the indicators or budgets. Its effects are the legal, diplomatic and social knock-ons above; give it lever moves or powers to model more.</div>;
  return <div style={{ fontSize: 12.5 }}>
    <h4 style={{ margin: "8px 0 4px" }}>Effect on the public finances</h4>
    <table><thead>{head}</thead><tbody>
      <tr><td>Borrowing (+ costs money)</td>{borrow.map((v, i) => <td key={i} className="n"><Delta v={v} unit="£bn" hib={false} /></td>)}</tr>
      <tr><td>Debt, % of GDP</td>{ys.map((y) => <td key={y} className="n"><Delta v={R1.psndPct[y] - R0.psndPct[y]} unit="% GDP" hib={false} /></td>)}</tr>
    </tbody></table>
    {lines.length > 0 && <><h4 style={{ margin: "10px 0 4px" }}>Budgets and departments it moves (£bn a year)</h4>
      <table><thead>{head}</thead><tbody>{lines.slice(0, compact ? 8 : 16).map((l) => <tr key={l.kind + l.id}><td>{l.label} <span className="muted">({l.kind === "Receipts" ? "tax and income" : "spending"})</span></td>{l.d.map((v, i) => <td key={i} className="n"><Delta v={v} unit="£bn" hib={null} /></td>)}</tr>)}</tbody></table></>}
    {rows.length > 0 && <><h4 style={{ margin: "10px 0 4px" }}>Indicators it moves</h4>
      <table><thead>{head}</thead><tbody>{rows.filter((r) => !/^(Borrowing|Debt)$/.test(r.label)).map((r) => <tr key={r.label}><td>{r.label}</td>{r.d.map((v, i) => <td key={i} className="n"><Delta v={v} unit={r.unit} hib={r.hib} /></td>)}</tr>)}</tbody></table></>}
    {pop && !compact && <><h4 style={{ margin: "10px 0 4px" }}>Who it affects, by {YEARS[T]}</h4><GroupEffects B={B} R1={R1} R0={R0} y={T} pop={pop} /></>}
    <div className="muted" style={{ fontSize: 11.5, marginTop: 6 }}>Green is better, red worse, against the same plan without this change. Figures after {YEARS[5]} extend the OBR forecast and are less certain.</div>
  </div>;
}

// ---------- Paying for it ----------
export type FundOption = { k: NumKey; label: string; v: number; unit: string; note: string };
// The levers offered for paying for a change (or spending a saving), with the unit move tested.
const FUND: [NumKey, number, string][] = [["basicRate", 1, "tax"], ["higherRate", 1, "tax"], ["employerNics", 1, "tax"], ["vat", 1, "tax"], ["corpTax", 1, "tax"], ["otherDept", -1, "spending"], ["welfare", -1, "spending"], ["capital", -1, "investment"], ["defence", -1, "spending"]];

/** Size each funding lever to offset `cost` (average £bn a year from year t). `unit(k, v)` returns the average change in borrowing from adding v to lever k. */
export function fundingOptions(cost: number, unit: (k: NumKey, v: number) => number, bound: (k: NumKey) => { min: number; max: number }, current: (k: NumKey) => number): FundOption[] {
  return FUND.map(([k, u, kind]) => {
    const l = LEVERS.find((x) => x.k === k)!, per = unit(k, u); // change in borrowing per unit step (negative = saves)
    if (!per) return null;
    let v = (-cost / per) * u; v = Math.round(v / l.step) * l.step;
    const b = bound(k), now = current(k), to = Math.max(b.min, Math.min(b.max, now + v)), capped = to !== now + v;
    if (Math.abs(to - now) < l.step / 2) return null;
    const move = to - now;
    return { k, label: l.label, v: move, unit: l.unit, note: `${kind === "tax" ? (move > 0 ? "Raise" : "Cut") : move > 0 ? "Increase" : "Cut"} by ${sgn(move, l.step < 1 ? 1 : 0)}${l.unit === "£bn" ? "bn" : ` ${l.unit}`}${capped ? " (as far as the lever goes; not the full amount)" : ""}` };
  }).filter((x): x is FundOption => !!x);
}

export function FundingPanel({ cost, t, options, apply, borrowNote }: { cost: number; t: number; options: FundOption[]; apply?: (k: NumKey, v: number) => void; borrowNote: string }) {
  if (Math.abs(cost) < 0.1) return null;
  const costs = cost > 0;
  return <div style={{ fontSize: 12.5, marginTop: 10 }}>
    <h4 style={{ margin: "0 0 4px" }}>{costs ? `Paying for it: about £${cost.toFixed(1)}bn a year` : `Using the saving: about £${(-cost).toFixed(1)}bn a year`}</h4>
    <div className="muted" style={{ marginBottom: 6 }}>Average change in borrowing from {YEARS[t]} to {YEARS[T]}, after the economy responds. {costs ? "Any one of these would cover it on its own; or borrow." : "Any one of these would spend it; or bank it to cut borrowing."}</div>
    <div className="flag gap" style={{ margin: "0 0 6px" }}><b>{costs ? "Borrow it" : "Bank it"}:</b> {borrowNote}</div>
    {options.map((o) => <div key={o.k} className="controls" style={{ margin: "3px 0", justifyContent: "space-between", flexWrap: "nowrap" }}>
      <span><b>{o.label}</b>: {o.note}</span>
      {apply && <button className="seg" style={{ fontSize: 11.5, padding: "2px 8px" }} onClick={() => apply(o.k, o.v)}>Add to {YEARS[t]} budget</button>}
    </div>)}
    {!apply && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Set one of these in the <a href="#/simulate">policy simulator</a> or in a <a href="#/sandbox">sandbox game</a>, where you can add it with one click.</div>}
    <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>Sizes come from re-running the model for each lever, so they include behaviour and growth effects. Each changes other indicators too: check the scorecard once applied.</div>
  </div>;
}

/** One law's effect: the plan with it against the same plan without it, plus ways to pay for it.
 *  `run(book, bump)` runs the current plan under a statute book, optionally with one lever nudged in year t. */
export function LawImpact({ B, pop, t, run, with: book1, without: book0, current, bound, apply }: { B: Baseline; pop?: Pop; t: number; run: (book: LawChange[], bump?: { k: NumKey; v: number }) => Result; with: LawChange[]; without: LawChange[]; current: (k: NumKey) => number; bound: (k: NumKey) => { min: number; max: number }; apply?: (k: NumKey, v: number) => void }) {
  const R1 = useMemo(() => run(book1), []), R0 = useMemo(() => run(book0), []);
  const n = T - t + 1;
  const avg = (a: Result, z: Result) => { let s = 0; for (let y = t; y <= T; y++) s += a.psnb[y] - z.psnb[y]; return s / n; };
  const cost = avg(R1, R0);
  const opts = useMemo(() => Math.abs(cost) < 0.1 ? [] : fundingOptions(cost, (k, v) => avg(run(book1, { k, v }), R1), bound, current), [cost]);
  const debt = R1.psndPct[T] - R0.psndPct[T];
  const note = `${cost > 0 ? "adds" : "takes"} about ${Math.abs(debt).toFixed(1)} points of GDP ${cost > 0 ? "to" : "off"} debt by ${YEARS[T]}. With it, the stability rule is ${R1.rules.stability.met ? "met" : "broken"}${R1.rules.stability.met !== R0.rules.stability.met ? ` (${R0.rules.stability.met ? "met" : "broken"} without it)` : ""}.`;
  return <div className="card" style={{ padding: "8px 10px", marginTop: 6 }}>
    <ImpactBreakdown B={B} R1={R1} R0={R0} t={t} pop={pop} />
    <FundingPanel cost={cost} t={t} options={opts} apply={apply} borrowNote={note} />
  </div>;
}

/** The model's baseline, for pages that show law impacts without running the simulator themselves. */
export function useSimCore(on = true) {
  const d = useData(...(on ? ["fiscal", "spending", "nhs_performance", "welfare", "civil_service", "councils", "sim_params", "major_projects", "spend_items"] : []));
  return useMemo(() => { if (!on || !d || d.length < 9) return null; const B = buildBaseline(...(d as [any, any, any, any, any, any, any, any, any])); return { B, P: defaultParams() as ParamValues }; }, [d, on]);
}
