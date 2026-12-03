import L from "leaflet";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { fmt, quantiles, useData } from "../lib";
import { esc, useLeaflet } from "../map";
import { Card, Loading, Page, Seg } from "../ui";
import { Levers, LEVERS, NumKey, Result, YEARS, ZERO } from "../sim/engine";
import { simulateSchedule, Turn } from "../sim/campaign";
import { FundingPanel, fundingOptions, ImpactBreakdown, useSimCore } from "../law/Impact";
import { CrewsHere } from "../justice/JusticeUI";
import { currentBudget, Game, GAMES_KEY, readGames as readAll, updateGame as saveGame } from "../sim/game";
import { applyDeltas, Area, BENEFITS, Change, ChangeKind, changeAt, KINDS, Level, leverDeltas, Metric, METRICS, NATION, Q, SERVICES, shareOut, UK, World, buildWorld } from "../places/model";

// ---------- Saved state: the place plan lives inside a sandbox game, or on its own when trying things out ----------
export type PlaceState = { plan: Change[]; applied: Partial<Record<NumKey, number>>; appliedT?: number };
type G = Game & { places?: PlaceState };
const LS_FREE = "atlas-places";
const readGames = () => readAll() as G[];
const readFree = (): Change[] => { try { return JSON.parse(localStorage.getItem(LS_FREE) || "[]"); } catch { return []; } };
const newId = () => Math.random().toString(36).slice(2, 10);
const T = YEARS.length - 1;
const diff = (a: Partial<Record<NumKey, number>>, b: Partial<Record<NumKey, number>>) => { const o: Partial<Record<NumKey, number>> = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<NumKey>) { const v = Math.round(((a[k] ?? 0) - (b[k] ?? 0)) * 1000) / 1000; if (v) o[k] = v; } return o; };
const levLabel = (k: NumKey) => LEVERS.find((l) => l.k === k)?.label ?? k;
const bnTxt = (v: number) => (Math.abs(v) < 0.1 ? sgnM(v * 1000) : `${v < 0 ? "−" : "+"}£${Math.abs(v).toFixed(2)}bn`);
const sgnM = (v: number) => `${v < 0 ? "−" : "+"}£${fmt.n(Math.abs(v), Math.abs(v) < 10 ? 1 : 0)}m`;

// ---------- Colours ----------
const SEQ = ["#e8f1ef", "#b8d8d3", "#7fb8b1", "#3f8f8a", "#0f5e63"];
const seq = (t: number) => (t < 0 ? "#999" : SEQ[Math.max(0, Math.min(4, Math.floor(t * 5)))]);
const div = (v: number, max: number) => { if (!max || !v) return "#eeeeee"; const t = Math.min(1, Math.abs(v) / max); const s = v > 0 ? ["#d6ece9", "#93c9c2", "#4f9f97", "#16706b"] : ["#f6dcd7", "#eaa79c", "#d4685a", "#a8352a"]; return s[Math.min(3, Math.floor(t * 4))]; };

const LEVEL_OPTS: ["auto" | Level, string][] = [["auto", "Follow zoom"], ["nation", "Nations"], ["region", "Regions"], ["lad", "Local authorities"]];
const levelForZoom = (z: number, base: number): Level => (z < base + 0.5 ? "nation" : z < base + 1.5 ? "region" : "lad");
const unitName: Record<Level, string> = { nation: "nations", region: "regions", lad: "local authorities" };

/** Where a place plan lives and whose budget it changes: a sandbox game, the policy simulator, or nothing yet. */
export type Host = {
  kind: "game" | "sim" | "free";
  name: string; // shown in labels: the game's name, or "the simulator"
  t: number; // the year being decided
  budget: Levers; // the budget in force for year t, including any of the plan already put in
  before: Turn[]; // budgets already enacted before year t
  shocks: Partial<Levers>;
  plan: Change[]; applied: Partial<Record<NumKey, number>>;
  setPlan: (p: Change[]) => void;
  /** Add lever moves to the budget; `applied` is the plan's total now in the budget, when the plan is being sent. */
  addToBudget?: (d: Partial<Record<NumKey, number>>, applied?: Partial<Record<NumKey, number>>) => void;
  /** Send penal labour crews to regions (the `crews` lever), when the host's budget can take it. */
  setCrews?: (c: Record<string, number> | undefined) => void;
  link?: string; // where the budget is enacted, when that is another page
};

export default function Places() {
  const [games, setGames] = useState<G[]>(readGames);
  const [gid, setGid] = useState<string>(() => { const m = location.hash.match(/[?&]g=(\w+)/); return m?.[1] ?? ""; });
  const [free, setFree] = useState<Change[]>(readFree);
  const g = games.find((x) => x.id === gid && !x.done);
  const updateGame = (f: (g: G) => G) => { saveGame(gid, f as (g: Game) => Game); setGames(readGames()); };
  // Pick up changes made to games elsewhere (the sandbox open in another tab).
  useEffect(() => { const f = (e: StorageEvent) => { if (e.key === GAMES_KEY) setGames(readGames()); }; addEventListener("storage", f); return () => removeEventListener("storage", f); }, []);
  const host: Host = g ? {
    kind: "game", name: g.name, t: g.t, budget: currentBudget(g), before: g.turns.filter((x) => x.t < g.t), shocks: g.world ? g.shocks[g.t] ?? {} : {},
    plan: g.places?.plan ?? [], applied: g.places?.applied ?? {},
    setPlan: (p) => updateGame((x) => ({ ...x, places: { applied: {}, ...x.places, plan: p } })),
    addToBudget: (dl, ap) => updateGame((x) => ({ ...x, draft: applyDeltas(currentBudget(x), dl), draftAt: new Date().toISOString(), ...(ap ? { places: { plan: x.places?.plan ?? [], applied: ap, appliedT: x.t } } : {}) })),
    setCrews: (c) => updateGame((x) => ({ ...x, draft: { ...currentBudget(x), crews: c }, draftAt: new Date().toISOString() })),
    link: `#/sandbox?g=${g.id}`,
  } : { kind: "free", name: "", t: 1, budget: { ...ZERO }, before: [], shocks: {}, plan: free, applied: {}, setPlan: (p) => { setFree(p); try { localStorage.setItem(LS_FREE, JSON.stringify(p)); } catch {} } };
  return <Page title="UK map" lede="Every part of the UK by nation, region and local authority: what the state spends there, how its councils are coping, who lives there, benefits, schools and contracts. Zoom in or click an area to go down a level. Then change things for that area, see what it does nationally and how to pay for it, and put it into a sandbox game. The same map is a tab inside every sandbox game and in the policy simulator.">
    <PlaceMap host={host} top={<div className="controls">
      <b>Plan goes into</b>
      <select value={g ? gid : ""} onChange={(e) => setGid(e.target.value)} style={{ maxWidth: "100%" }}>
        <option value="">Nothing yet: just trying things out</option>
        {games.filter((x) => !x.done).map((x) => <option key={x.id} value={x.id}>Sandbox game: {x.name} (deciding {YEARS[x.t]})</option>)}
      </select>
      {g ? <a href={`#/sandbox?g=${g.id}`}>Open this game</a> : <span className="muted" style={{ fontSize: 12.5 }}>{games.some((x) => !x.done) ? "Pick a game to see its national plan on the map and add your changes to its budget." : <>Start a game in the <a href="#/sandbox">sandbox</a> to put your changes into a budget.</>}</span>}
    </div>} />
  </Page>;
}

/** The map, the area panel and the plan, for any host. Used by this page and as a tab in the sandbox and simulator. */
export function PlaceMap({ host, top }: { host: Host; top?: React.ReactNode }) {
  const d = useData("geo_lad", "geo_region", "lookup", "population", "councils", "welfare_la", "schools", "send", "efs", "contracts", "places");
  const W = useMemo(() => {
    if (!d) return null;
    const [geo, geoRegion, lookup, pop, councils, welfareLa, schools, send, efs, contracts, places] = d as any[];
    return buildWorld({ geo, geoRegion, lookup, pop, councils, welfareLa, schools, send, efs, contracts, places });
  }, [d]);
  const core = useSimCore();
  const { plan, setPlan, t } = host;
  const [mode, setMode] = useState<"auto" | Level>("auto");
  const [zoom, setZoom] = useState(5.5);
  const [baseZoom, setBaseZoom] = useState(5.5); // the zoom that fits the whole UK on this screen
  const level: Level = mode === "auto" ? levelForZoom(zoom, baseZoom) : mode;
  const [mk, setMk] = useState("cra:Total Expenditure on Services");
  const [sel, setSel] = useState<{ level: Level; code: string } | null>(null);
  const [showContracts, setShowContracts] = useState(false);
  const [placing, setPlacing] = useState<((ll: L.LatLng) => void) | null>(null);

  // The host's national budget shared out to places, as an extra set of map metrics.
  const budgetKey = JSON.stringify(host.budget);
  const share = useMemo(() => !W || host.kind === "free" ? null : shareOut(W, host.budget, plan, t), [W, budgetKey, plan, t, host.kind]);
  const planGroup = host.kind === "sim" ? "Your simulator plan" : "Your game's plan";
  const metrics: Metric[] = useMemo(() => !share ? METRICS : [
    { k: "plan:total", group: planGroup, label: `Extra public money from your plan, £ per head, ${YEARS[t]}`, unit: "£/head", v: () => null, diverging: true, note: `Every national lever in the ${host.kind === "sim" ? "simulator's settings" : "game's budget"} for this year, shared out to places in proportion to what each pays for today (council grant by council spending, benefits by where claimants live, the NHS by population), plus the changes you aimed at particular places. Red is a cut.` },
    ...share.lines.map((l) => ({ k: `plan:${l}`, group: planGroup, label: `${l}, £ per head`, unit: "£/head", v: () => null, diverging: true } as Metric)),
    ...METRICS,
  ], [share, t]);
  const metric = metrics.find((m) => m.k === mk) ?? metrics.find((m) => m.k === "cra:Total Expenditure on Services")!;

  const unitOf = (lad: string, lv: Level): Area | null => { if (!W) return null; const a = W.lads[lad]; return lv === "lad" ? a : lv === "region" ? W.regions[a.region] : W.nations[a.nation]; };
  const areaOf = (s: { level: Level; code: string } | null): Area | null => !W ? null : !s ? W.uk : s.code === UK ? W.uk : s.level === "lad" ? W.lads[s.code] : s.level === "region" ? W.regions[s.code] : W.nations[s.code];
  const planQ = (a: Area, line: string) => { if (!share) return null; let s = 0; for (const c of a.lads) { const x = share.byLad[c]; if (x) s += line === "total" ? Object.values(x).reduce((p, v) => p + v, 0) : x[line] ?? 0; } return a.q.pop ? s / a.q.pop : null; };
  const value = (a: Area | null): number | null => !a ? null : metric.k.startsWith("plan:") ? planQ(a, metric.k.slice(5)) : metric.v(a.q);

  // ---------- Map ----------
  const el = useRef<HTMLDivElement>(null);
  const map = useLeaflet(el, !!W, [54.6, -3.2], 5.5);
  const lad = useRef<L.GeoJSON | null>(null), outline = useRef<L.GeoJSON | null>(null), pts = useRef<L.LayerGroup | null>(null), pins = useRef<L.LayerGroup | null>(null);
  const click = useRef<(code: string, ll: L.LatLng) => void>(() => {});
  const placingRef = useRef(placing); placingRef.current = placing;
  click.current = (code, ll) => {
    if (placingRef.current) { placingRef.current(ll); setPlacing(null); return; }
    const u = unitOf(code, level); if (!u) return;
    setSel({ level, code: u.code });
    if (mode === "auto" && level !== "lad" && map.current && lad.current) {
      const b = L.latLngBounds([]); lad.current.eachLayer((l: any) => { if (u.lads.includes(l.feature.properties.code)) b.extend(l.getBounds()); });
      if (b.isValid()) map.current.fitBounds(b, { maxZoom: baseZoom + (level === "nation" ? 1 : 2.5), padding: [10, 10] });
    }
  };
  useEffect(() => {
    if (!map.current || !W || lad.current) return;
    const m = map.current;
    m.on("zoomend", () => setZoom(m.getZoom()));
    m.on("click", (e: L.LeafletMouseEvent) => { const f = placingRef.current; if (f) { f(e.latlng); setPlacing(null); } });
    setZoom(m.getZoom());
    lad.current = L.geoJSON(W.geo, { onEachFeature: (f: any, l) => { l.on("click", (e: any) => click.current(f.properties.code, e.latlng)); } }).addTo(m);
    m.invalidateSize(); m.fitBounds(lad.current.getBounds(), { padding: [4, 4] }); setBaseZoom(m.getZoom()); setZoom(m.getZoom());
    outline.current = L.geoJSON(W.geoRegion, { interactive: false, style: { fill: false, color: "#334", weight: 1.2, opacity: 0.55 } });
  }, [W, map.current]);
  // Style: fill by the metric at the current level; the selection outlined.
  useEffect(() => {
    if (!lad.current || !W) return;
    const units = Object.values(level === "lad" ? W.lads : level === "region" ? W.regions : W.nations);
    const vals = units.map(value).filter((v): v is number => v != null && isFinite(v));
    const q = quantiles(vals), maxAbs = Math.max(0, ...vals.map(Math.abs));
    const selA = areaOf(sel), selSet = new Set(sel ? selA?.lads ?? [] : []);
    lad.current.eachLayer((l: any) => {
      const c = l.feature.properties.code, u = unitOf(c, level)!, v = value(u);
      const fill = v == null || !isFinite(v) ? "#bbb" : metric.diverging ? div(v, maxAbs) : seq(q(v));
      const inSel = selSet.has(c);
      l.setStyle({ fillColor: fill, fillOpacity: v == null ? 0.25 : 0.85, color: inSel ? "#111" : level === "lad" ? "#fff" : fill, weight: inSel ? 1.6 : level === "lad" ? 0.5 : 0.3, opacity: 1 });
      if (inSel) l.bringToFront();
      const txt = `<b>${esc(u.name)}</b>${level === "lad" && W.lads[c].upper ? `<br><span style="opacity:.7">${esc(W.lads[c].upper)}</span>` : ""}<br>${esc(metric.label)}: <b>${v == null || !isFinite(v) ? "no data" : esc(fmtV(v, metric.unit))}</b>`;
      l.unbindTooltip(); l.bindTooltip(txt, { sticky: true });
    });
    if (level === "region") outline.current?.addTo(map.current!); else outline.current?.remove();
  }, [W, level, metric, sel, share]);
  // Contract points.
  useEffect(() => {
    pts.current?.remove(); pts.current = null;
    if (!W || !map.current || !showContracts) return;
    const gL = L.layerGroup();
    for (const p of W.contracts) {
      const v = p.a.value;
      L.circleMarker([p.lat, p.lon], { radius: Math.max(2.5, Math.min(10, 2 + (Math.log10(Math.max(v, 1e6)) - 6) * 2)), color: "#7a3e9d", weight: 1, fillOpacity: 0.5 })
        .bindPopup(`<b>${esc(p.a.title)}</b><br>${esc(p.a.buyer)}<br>Supplier: ${esc((p.a.suppliers ?? []).join(", "))}<br>${esc(fmt.gbp(v))}${v >= 5e9 ? " (framework ceiling)" : ""} · ${esc(p.a.date ?? "")}<br>${esc(p.a.category ?? "")} · ${esc(p.a.method ?? "")}`).addTo(gL);
    }
    gL.addTo(map.current); pts.current = gL;
  }, [W, showContracts, map.current]);
  // Your projects.
  useEffect(() => {
    pins.current?.remove(); pins.current = null;
    if (!map.current) return;
    const gL = L.layerGroup();
    for (const c of plan) if (c.lat != null && c.lon != null) L.circleMarker([c.lat, c.lon], { radius: 8, color: "#111", weight: 2, fillColor: "#f2b705", fillOpacity: 0.95 })
      .bindPopup(`<b>${esc(c.name || KINDS[c.kind].label)}</b><br>${esc(c.areaName)}<br>£${esc(fmt.n(c.m))}m over ${c.years ?? 1} year${(c.years ?? 1) > 1 ? "s" : ""} from ${esc(YEARS[c.from])}`).addTo(gL);
    gL.addTo(map.current); pins.current = gL;
  }, [plan, map.current]);
  useEffect(() => { if (el.current) el.current.style.cursor = placing ? "crosshair" : ""; }, [placing]);

  if (!d || !W) return <Loading />;
  const area = areaOf(sel)!;
  const groups = [...new Set(metrics.map((m) => m.group))];
  const crumbs: Area[] = [W.uk];
  if (sel && area.level !== "nation") crumbs.push(W.nations[area.nation]);
  if (sel && area.level === "lad" && area.region !== area.nation) crumbs.push(W.regions[area.region]);
  const src = [(d[10] as any).source, (d[4] as any).source, (d[3] as any).source, (d[5] as any).source, (d[0] as any).source];
  return <>
    <Card>
      {top}
      <div className="controls">
        <Seg opts={LEVEL_OPTS} v={mode} set={setMode} />
        <select value={metric.k} onChange={(e) => setMk(e.target.value)} style={{ maxWidth: "min(460px, 100%)" }}>{groups.map((gr) => <optgroup key={gr} label={gr}>{metrics.filter((m) => m.group === gr).map((m) => <option key={m.k} value={m.k}>{m.label}</option>)}</optgroup>)}</select>
        <label><input type="checkbox" checked={showContracts} onChange={(e) => setShowContracts(e.target.checked)} /> Contracts over £1m ({fmt.n(W.contracts.length)} placed)</label>
      </div>
      {metric.note && <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>{metric.note}</div>}
      <div className="places">
        <div style={{ position: "relative" }}>{placing && <div className="flag gap places-placing">Click the map where the project goes. <button className="seg" onClick={() => setPlacing(null)}>Cancel</button></div>}<div ref={el} className="map" />
          <div className="legend"><span>Showing {unitName[level]}{mode === "auto" ? ` (zoom ${level === "nation" ? "in for regions" : level === "region" ? "in for local authorities, out for nations" : "out for regions"})` : ""}. {metric.diverging ? "Teal is more money, red is less; darker is bigger." : "Shaded by fifths: light is lowest, dark is highest."} Grey means no data.</span>{plan.some((c) => c.lat != null) && <span><i style={{ background: "#f2b705" }} />Your projects</span>}{showContracts && <span><i style={{ background: "#7a3e9d" }} />Contracts, sized by value</span>}</div>
        </div>
        <AreaPanel W={W} a={area} crumbs={crumbs} pick={(x) => setSel(x.code === UK ? null : { level: x.level, code: x.code })} share={share} plan={plan} setPlan={setPlan} t={t} startPlacing={(f) => setPlacing(() => f)}
          crews={host.setCrews ? { L: host.budget, send: host.setCrews } : undefined} />
      </div>
    </Card>
    {core && <PlanCard W={W} B={core.B} P={core.P} host={host} pick={(c) => setSel({ level: c.level, code: c.area })} />}
    <div className="src" style={{ marginTop: 10 }}>Sources: {src.filter(Boolean).map((s: any, i: number) => <span key={i}>{i > 0 && "; "}{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.name}</a> : s.name}</span>)}; DWP benefit expenditure by local authority; DfE schools (GIAS, KS4, Ofsted); Contracts Finder, placed with the ONS Postcode Directory.</div>
  </>;
}

const fmtV = (v: number, u: string) => u === "%" ? fmt.pct(v) : u === "£/head" || u === "£/child" ? `${v < 0 ? "−" : ""}£${fmt.n(Math.abs(v), Math.abs(v) < 10 ? 1 : 0)}` : u === "score" ? fmt.n(v, 1) : `${fmt.n(v, Math.abs(v) < 100 && u !== "people" && u !== "contracts" ? 1 : 0)}${u === "people" || u === "contracts" ? "" : ` ${u}`}`;

// ---------- The side panel: everything about one area, and changing it ----------
function AreaPanel({ W, a, crumbs, pick, share, plan, setPlan, t, startPlacing, crews }: { W: World; a: Area; crumbs: Area[]; pick: (a: Area) => void; share: ReturnType<typeof shareOut> | null; plan: Change[]; setPlan: (p: Change[]) => void; t: number; startPlacing: (f: (ll: L.LatLng) => void) => void; crews?: { L: Levers; send: (c: Record<string, number> | undefined) => void } }) {
  const q = a.q, uk = W.uk.q, pop = q.pop ?? 0;
  const per = (k: string, m = 1) => (q[k] != null && pop ? (q[k] * m) / pop : null);
  const lastY = W.cra.years.at(-1)!;
  const craFor = W.cra.perHead[a.level === "lad" ? a.region : a.code]?.[lastY] ?? (a.code === UK ? W.cra.perHead[UK]?.[lastY] : null);
  const craUK = W.cra.perHead[UK]?.[lastY];
  const CRA_ROWS = ["7. Health", "9. Education", "10. Social protection", "of which: transport", "3. Public order and safety", "6. Housing and community amenities", "4. Economic affairs", "5. Environment protection", "8. Recreation, culture and religion", "1. General public services"];
  const strain = a.level !== "lad" ? a.lads.map((c) => W.lads[c]).filter((x) => x.q.c_nre && x.hasCouncil).map((x) => ({ x, res: ((x.q.c_res1 ?? 0) / x.q.c_nre) * 100, dsg: x.q.u18 ? (-(x.q.c_dsg ?? 0) * 1000) / x.q.u18 : 0, efs: (x.q.c_efs ?? 0) > 0 }))
    .map((s) => ({ ...s, score: (s.res < 10 ? (10 - s.res) * 3 : 0) + s.dsg / 100 + (s.efs ? 15 : 0) })).sort((m, n) => n.score - m.score).slice(0, 8) : [];
  const shareHere = share ? (() => { const o: Record<string, number> = {}; for (const c of a.lads) for (const [k, v] of Object.entries(share.byLad[c] ?? {})) o[k] = (o[k] ?? 0) + v; return Object.entries(o).filter(([, v]) => Math.abs(v) >= 5e5).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])); })() : [];
  const topContracts = W.contracts.filter((p) => a.lads.includes(p.lad)).sort((x, y) => y.a.value - x.a.value).slice(0, 5);
  const mine = plan.filter((c) => c.area === a.code);
  const ofN = q.s_ofn ?? 0;
  return <div className="places-panel">
    <div className="muted" style={{ fontSize: 12 }}>{crumbs.map((c, i) => <React.Fragment key={c.code}>{i > 0 && " › "}<a href="#/places" onClick={(e) => { e.preventDefault(); pick(c); }}>{c.name}</a></React.Fragment>)}</div>
    <h2 style={{ margin: "4px 0 2px", fontSize: 20 }}>{a.name}</h2>
    <div className="muted" style={{ fontSize: 12.5 }}>{a.code === UK ? "United Kingdom" : a.level === "lad" ? `Local authority${a.council && a.council !== a.name ? ` (${a.council})` : ""}${a.upper ? ` · county: ${a.upper}` : ""}` : a.level === "region" ? (a.code.startsWith("E12") ? "English region" : "Nation") : "Nation"} · {a.lads.length > 1 ? `${a.lads.length} local authorities · ` : ""}{fmt.n(pop)} people</div>
    <div className="kv">
      <div>Under 18</div><div>{fmt.pct(per("u18", 100))} <span className="muted">(UK {fmt.pct((uk.u18 / uk.pop) * 100)})</span></div>
      <div>65 and over</div><div>{fmt.pct(per("o65", 100))} <span className="muted">(UK {fmt.pct((uk.o65 / uk.pop) * 100)})</span></div>
    </div>

    {shareHere.length > 0 && <Sec title={`Your game's plan here, ${YEARS[t]}`}>
      <table><tbody>{shareHere.slice(0, 10).map(([k, v]) => <tr key={k}><td>{k}</td><td className="n" style={{ color: v < 0 ? "var(--red)" : undefined }}>{sgnM(v / 1e6)}</td><td className="n muted">{pop ? `£${fmt.n(v / pop)}/head` : ""}</td></tr>)}</tbody></table>
      <div className="muted" style={{ fontSize: 11.5 }}>National levers shared out by formula, plus changes you aimed here. Estimates, not allocations.</div>
    </Sec>}

    {craFor && craUK && <Sec title={`Public spending per head, ${lastY}`} note={a.level === "lad" ? `For ${W.regions[a.region]?.name}: the Treasury does not split this below regions.` : undefined}>
      <div className="kv"><div>All services</div><div><b>£{fmt.n(craFor["Total Expenditure on Services"])}</b> <span className="muted">(UK £{fmt.n(craUK["Total Expenditure on Services"])}, {fmt.pct((craFor["Total Expenditure on Services"] / craUK["Total Expenditure on Services"] - 1) * 100, 0)} vs UK)</span></div></div>
      <table><tbody>{CRA_ROWS.map((f) => { const v = craFor[f] ?? 0, u = craUK[f] ?? 0, mx = Math.max(...CRA_ROWS.map((x) => Math.max(craFor[x] ?? 0, craUK[x] ?? 0))); return <tr key={f}><td style={{ fontSize: 12 }}>{((s) => s[0].toUpperCase() + s.slice(1))(f.replace(/^\d+\. |^of which: /, ""))}</td><td style={{ width: "38%" }}><div className="bar" title={`UK £${fmt.n(u)}`}><span style={{ width: `${(v / mx) * 100}%` }} /></div><div className="bar" style={{ height: 3, marginTop: 1 }}><span style={{ width: `${(u / mx) * 100}%`, background: "var(--muted)" }} /></div></td><td className="n">£{fmt.n(v)}</td></tr>; })}</tbody></table>
      <div className="muted" style={{ fontSize: 11.5 }}>Thick bar: here. Thin grey bar: UK average.</div>
    </Sec>}

    {q.c_nre ? <Sec title="Councils, 2025-26" note={a.level === "lad" ? undefined : "All councils in the area added together."}>
      <div className="kv">
        <div>Net revenue spending</div><div>{fmt.gbp(q.c_nre, "k")} <span className="muted">(£{fmt.n((q.c_nre * 1000) / pop)} per head)</span></div>
        <div>Usable reserves</div><div style={{ color: (q.c_res1 ?? 0) / q.c_nre < 0.1 ? "var(--red)" : undefined }}>{fmt.gbp(q.c_res1, "k")} ({fmt.pct(((q.c_res1 ?? 0) / q.c_nre) * 100, 0)} of spending){q.c_res0 ? `, ${fmt.pct(((q.c_res1 ?? 0) / q.c_res0 - 1) * 100, 0)} in the year` : ""}</div>
        <div>Special needs deficit</div><div style={{ color: q.c_dsg ? "var(--red)" : undefined }}>{q.c_dsg ? `${fmt.gbp(-q.c_dsg, "k")} (£${fmt.n((-q.c_dsg * 1000) / (q.u18 || 1))} per child)` : "None reported"}</div>
        <div>Exceptional support</div><div>{q.c_efs ? <span style={{ color: "var(--red)" }}>{fmt.gbp(q.c_efs, "k")} since 2020-21</span> : "None"}</div>
        <div>Interest costs</div><div>{fmt.pct(((q.c_int ?? 0) / q.c_nre) * 100)} of spending</div>
        {q.ehc ? <><div>EHC plans</div><div>{fmt.n(q.ehc)} ({fmt.n((q.ehc / (q.ehcden || 1)) * 1000, 1)} per 1,000 children){q.ehc0 ? `, ${fmt.pct((q.ehc / q.ehc0 - 1) * 100, 0)} since 2019` : ""}</div></> : null}
      </div>
      <table><tbody>{SERVICES.slice(0, 7).map((s) => <tr key={s}><td style={{ fontSize: 12 }}>{s}</td><td className="n">{fmt.gbp(q[`c_svc:${s}`], "k")}</td><td className="n muted">£{fmt.n(((q[`c_svc:${s}`] ?? 0) * 1000) / pop)}/head</td></tr>)}</tbody></table>
      {a.level === "lad" && <div style={{ fontSize: 12 }}><a href="#/councils">Full accounts in Councils</a></div>}
    </Sec> : a.nation !== NATION.E.code && a.code !== UK ? <Sec title="Councils"><div className="muted" style={{ fontSize: 12.5 }}>Councils in {W.nations[a.nation]?.name} report to the devolved government; their accounts are not in the atlas yet.</div></Sec> : null}

    {strain.length > 0 && <Sec title="Councils under most strain here" note="Ranked on low reserves, special needs deficits per child and whether the council has needed exceptional support.">
      <table><tbody>{strain.map((s) => <tr key={s.x.code} className="click" onClick={() => pick(s.x)}><td>{s.x.name}</td><td className="n" style={{ color: s.res < 10 ? "var(--red)" : undefined }}>{fmt.pct(s.res, 0)} reserves</td><td className="n muted">{s.dsg ? `£${fmt.n(s.dsg)}/child deficit` : ""}{s.efs ? " · support" : ""}</td></tr>)}</tbody></table>
    </Sec>}

    {q["wb:Total"] ? <Sec title="Benefits, 2024-25">
      <div className="kv"><div>All DWP benefits</div><div>{fmt.gbp(q["wb:Total"], "m")} <span className="muted">(£{fmt.n((q["wb:Total"] * 1e6) / (q["wb:popden"] || 1))} per head; UK £{fmt.n((uk["wb:Total"] * 1e6) / uk["wb:popden"])})</span></div></div>
      <table><tbody>{BENEFITS.slice(0, 6).map((b) => <tr key={b}><td style={{ fontSize: 12 }}>{b}</td><td className="n">{fmt.gbp(q[`wb:${b}`], "m")}</td></tr>)}</tbody></table>
    </Sec> : null}

    {q.s_n ? <Sec title="Schools (state-funded)">
      <div className="kv">
        <div>Schools and pupils</div><div>{fmt.n(q.s_n)} schools, {fmt.n(q.s_pupils)} pupils</div>
        <div>Free school meals</div><div>{fmt.pct(((q.s_fsm ?? 0) / (q.s_fsmden || 1)) * 100)} of pupils</div>
        {q.s_a8n ? <><div>Attainment 8</div><div>{fmt.n(q.s_a8 / q.s_a8n, 1)} <span className="muted">(England {fmt.n(uk.s_a8 / uk.s_a8n, 1)})</span></div></> : null}
        {ofN ? <><div>Ofsted (latest)</div><div>{["strong", "good", "weak", "concern"].map((k) => `${fmt.pct(((q[`s_of:${k}`] ?? 0) / ofN) * 100, 0)} ${k}`).join(", ")}</div></> : null}
      </div>
    </Sec> : null}

    {topContracts.length > 0 && <Sec title={`Large contracts placed from here (${fmt.n(q.k_n)})`} note="By the buyer's postcode, past year.">
      {topContracts.map((p, i) => <div key={i} style={{ fontSize: 12, marginBottom: 5 }}><b>{fmt.gbp(p.a.value)}</b> {p.a.title}<div className="muted">{p.a.buyer} → {(p.a.suppliers ?? []).join(", ")}</div></div>)}
    </Sec>}

    {a.code !== UK && a.code !== NATION.E.code && <Sec title={`Penal labour crews${a.level === "lad" ? ` (${W.regions[a.region]?.name ?? "region"})` : ""}`} note="Where the sandbox sends outdoor prison labour crews, if your game uses them. Shown by region.">
      <CrewsHere region={a.level === "lad" ? a.region : a.code} L={crews?.L} send={crews?.send} />
    </Sec>}

    <Sec title={`Change things in ${a.name}`}>
      <ChangeForm a={a} W={W} t={t} add={(c) => setPlan([...plan, c])} startPlacing={startPlacing} />
      {mine.length > 0 && <div style={{ marginTop: 8 }}>{mine.map((c) => <PlanRow key={c.id} c={c} W={W} remove={() => setPlan(plan.filter((x) => x.id !== c.id))} />)}</div>}
    </Sec>
  </div>;
}
const Sec = ({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) => <div style={{ marginTop: 14 }}><h4 style={{ margin: "0 0 6px", fontSize: 12, textTransform: "uppercase", letterSpacing: ".05em", color: "var(--muted)" }}>{title}</h4>{note && <div className="muted" style={{ fontSize: 11.5, marginBottom: 4 }}>{note}</div>}{children}</div>;

/** What a change does locally, in plain words, from the area's own figures. */
function localEffect(c: Pick<Change, "kind" | "m" | "years">, a: Area, homeCost = 150): string {
  const q = a.q, pop = q.pop || 1, m = c.m, per = (m * 1e6) / pop, out: string[] = [];
  const perTxt = `£${fmt.n(Math.abs(per), Math.abs(per) < 10 ? 1 : 0)} a head a year`;
  switch (c.kind) {
    case "councilGrant": {
      if (!q.c_nre) { out.push(perTxt); break; }
      const nre = q.c_nre / 1000, res = q.c_res1 ?? 0;
      out.push(`${m < 0 ? "A cut of" : ""} ${perTxt}, ${fmt.pct((Math.abs(m) / nre) * 100)} of the councils' net spending (£${fmt.n(nre)}m).`);
      const r0 = (res / q.c_nre) * 100, r1 = ((res / 1000 + m) / nre) * 100;
      if (m > 0 && r0 < 12) out.push(`Reserves are thin at ${fmt.pct(r0, 0)} of spending; banked for a year this would take them to ${fmt.pct(r1, 0)}.`);
      if (m < 0) out.push(r1 < 5 ? `Unless services are cut, this runs reserves down to ${fmt.pct(Math.max(0, r1), 0)} of spending within a year: section 114 territory.` : `Absorbed from reserves, they fall from ${fmt.pct(r0, 0)} to ${fmt.pct(r1, 0)} of spending in a year.`);
      if (q.c_efs && m > 0) out.push(`These councils have needed £${fmt.n(q.c_efs / 1000)}m of exceptional support since 2020-21.`);
      break;
    }
    case "socialCare": {
      const asc = (q["c_svc:Adult Social Care"] ?? 0) / 1000;
      out.push(`£${fmt.n((m * 1e6) / (q.o65 || 1))} for each resident aged 65 or over${asc ? `, ${fmt.pct((m / asc) * 100)} of what councils here spend on adult care (£${fmt.n(asc)}m)` : ""}.`);
      break;
    }
    case "highNeeds": {
      const def = -(q.c_dsg ?? 0) / 1000;
      out.push(`£${fmt.n((m * 1e6) / (q.u18 || 1))} per child a year.`);
      if (def > 0 && m > 0) out.push(`The special needs deficit here is £${fmt.n(def)}m: this clears it in ${def / m < 1 ? "under a year" : `about ${Math.ceil(def / m)} years`} if demand stops growing.`);
      else if (!def) out.push("No high-needs deficit is reported here.");
      break;
    }
    case "schools": out.push(q.s_pupils ? `£${fmt.n((m * 1e6) / q.s_pupils)} per pupil a year across ${fmt.n(q.s_pupils)} pupils.` : perTxt); break;
    case "housing": out.push(`About ${fmt.n((m * 1000) / homeCost)} social or affordable homes a year, completing two years later, at £${homeCost}k of grant each (more in London, less in cheaper areas).`); break;
    case "nhs": out.push(`${perTxt}, about ${fmt.pct((m * 1e6) / pop / 3454 * 100)} of health spending per head in a typical English region.`); break;
    case "project": out.push(`£${fmt.n(m)}m over ${c.years ?? 1} year${(c.years ?? 1) > 1 ? "s" : ""}: £${fmt.n(m / (c.years ?? 1), m / (c.years ?? 1) < 10 ? 1 : 0)}m a year, or £${fmt.n((m * 1e6) / pop / (c.years ?? 1))} a head a year here.`); break;
    default: out.push(`${perTxt}.`);
  }
  return out.join(" ");
}

function ChangeForm({ a, W, t, add, startPlacing }: { a: Area; W: World; t: number; add: (c: Change) => void; startPlacing: (f: (ll: L.LatLng) => void) => void }) {
  const eng = a.nation === NATION.E.code, devolvedNation = a.level === "nation" && !eng && a.code !== UK;
  const allowed = (Object.keys(KINDS) as ChangeKind[]).filter((k) => k === "block" ? devolvedNation : KINDS[k].england ? eng || a.code === UK : true).filter((k) => !(a.code === UK && k === "project"));
  const [kind, setKind] = useState<ChangeKind>("councilGrant");
  const k = allowed.includes(kind) ? kind : allowed[0];
  const [m, setM] = useState(a.level === "lad" ? 10 : 100);
  const [from, setFrom] = useState(t);
  const [years, setYears] = useState(4);
  const [name, setName] = useState("");
  const [at, setAt] = useState<L.LatLng | null>(null);
  useEffect(() => { setAt(null); setM(kind === "project" ? 200 : a.level === "lad" ? 10 : 100); }, [a.code, kind]);
  const preview = localEffect({ kind: k, m, years }, a);
  const ok = m !== 0 && (k !== "project" || (name.trim() && at));
  return <div style={{ fontSize: 13 }}>
    <div className="controls" style={{ marginBottom: 6 }}>
      <select value={k} onChange={(e) => setKind(e.target.value as ChangeKind)}>{allowed.map((x) => <option key={x} value={x}>{KINDS[x].label}</option>)}</select>
    </div>
    <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>{KINDS[k].help}{!eng && a.code !== UK && KINDS[k].england === false && k !== "block" ? "" : ""}</div>
    {k === "project" && <div className="controls" style={{ marginBottom: 6 }}><input placeholder="Name, e.g. Tees tram line" value={name} onChange={(e) => setName(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
      <button className="seg" onClick={() => startPlacing((ll) => setAt(ll))}>{at ? `Placed at ${at.lat.toFixed(2)}, ${at.lng.toFixed(2)}: move` : "Place on map"}</button></div>}
    <div className="controls" style={{ marginBottom: 6 }}>
      <label>{k === "project" ? "Total cost £m" : "£m a year"} <input type="number" value={m} step={k === "project" ? 50 : a.level === "lad" ? 1 : 10} onChange={(e) => setM(+e.target.value)} style={{ width: 90 }} /></label>
      {k === "project" && <label>over <input type="number" min={1} max={10} value={years} onChange={(e) => setYears(Math.max(1, Math.min(10, +e.target.value)))} style={{ width: 50 }} /> years</label>}
      <label>from <select value={from} onChange={(e) => setFrom(+e.target.value)}>{YEARS.map((y, i) => i >= Math.max(1, t) && <option key={y} value={i}>{y}</option>)}</select></label>
    </div>
    <div className="flag gap" style={{ fontSize: 12.5 }}>{preview}{!eng && KINDS[k].england ? "" : ""}{k !== "block" && KINDS[k].england && a.code === UK ? " (England only: devolved governments get Barnett consequentials.)" : ""}</div>
    <button className="seg on" disabled={!ok} onClick={() => { add({ id: newId(), area: a.code, areaName: a.name, level: a.level, kind: k, m, from: Math.max(from, t), years: k === "project" ? years : undefined, name: k === "project" ? name.trim() : undefined, lat: at?.lat, lon: at?.lng }); setName(""); setAt(null); }}>Add to plan</button>
    {k === "project" && !at && <span className="muted" style={{ fontSize: 12 }}> Place it on the map first.</span>}
  </div>;
}

function PlanRow({ c, W, remove, pick }: { c: Change; W: World; remove: () => void; pick?: () => void }) {
  const a = c.area === UK ? W.uk : c.level === "lad" ? W.lads[c.area] : c.level === "region" ? W.regions[c.area] : W.nations[c.area];
  return <div className="lever" style={{ fontSize: 12.5 }}>
    <div className="lever-head"><span>{pick ? <a href="#/places" onClick={(e) => { e.preventDefault(); pick(); }}>{c.areaName}</a> : null}{pick ? ": " : ""}{c.name ? `${c.name} (${KINDS[c.kind].label.toLowerCase()})` : KINDS[c.kind].label}</span>
      <span className="lever-v">{c.kind === "project" ? `£${fmt.n(c.m)}m over ${c.years}y` : `${sgnM(c.m)}/yr`} from {YEARS[c.from]} <button className="seg" style={{ padding: "0 6px", fontSize: 11 }} onClick={remove} aria-label="Remove">×</button></span></div>
    {a && <div className="muted lever-help">{localEffect(c, a)}</div>}
  </div>;
}

// ---------- The plan as a whole: national effects, paying for it, and the sandbox budget ----------
function PlanCard({ W, B, P, host, pick }: { W: World; B: any; P: any; host: Host; pick: (c: Change) => void }) {
  const { plan, setPlan, t, applied } = host;
  const active = leverDeltas(plan, t);
  const pending = diff(active, applied);
  const without = applyDeltas(host.budget, applied, -1);
  const where = host.kind === "sim" ? "the simulator's settings" : `${host.name}'s ${YEARS[t]} budget`;
  // Turns from this year on: the plan's year-by-year lever moves on top of the budget without them.
  const schedule = (extra?: { k: NumKey; v: number }, withPlan = true): Turn[] => {
    const out: Turn[] = [...host.before];
    let last = "";
    for (let y = t; y <= T; y++) {
      let lv = withPlan ? applyDeltas(without, leverDeltas(plan, y)) : without;
      lv = { ...lv, ...host.shocks, start: y };
      if (extra) lv = applyDeltas(lv, { [extra.k]: extra.v });
      const key = JSON.stringify({ ...lv, start: 0 });
      if (key !== last) out.push({ t: y, levers: lv });
      last = key;
    }
    return out;
  };
  const key = JSON.stringify([plan, applied, host.budget, host.before.length, t]);
  const R1 = useMemo(() => plan.length ? simulateSchedule(B, schedule(), P) : null, [key]);
  const R0 = useMemo(() => plan.length ? simulateSchedule(B, schedule(undefined, false), P) : null, [key]);
  const avg = (a: Result, z: Result) => { let s = 0; for (let y = t; y <= T; y++) s += a.psnb[y] - z.psnb[y]; return s / (T - t + 1); };
  const cost = R1 && R0 ? avg(R1, R0) : 0;
  const opts = useMemo(() => !R1 || Math.abs(cost) < 0.1 ? [] : fundingOptions(cost, (k, v) => avg(simulateSchedule(B, schedule({ k, v }), P), R1), (k) => { const l = LEVERS.find((x) => x.k === k)!; return { min: l.min, max: l.max }; }, (k) => (host.budget as any)[k] ?? 0), [key, cost]);
  const total = plan.reduce((s, c) => s + changeAt(c, t), 0);
  if (!plan.length) return <Card title="Your plan for places" style={{ marginTop: 14 }}><div className="muted">No changes yet. Click an area on the map and use "Change things" to add money (or cuts) for councils, care, special needs, schools, housing, the NHS or infrastructure there, or to place a new project. Each change shows what it does locally; the national effects and ways to pay appear here.</div></Card>;
  const byArea = [...new Set(plan.map((c) => c.area))];
  const enact = host.link ? <> Then <a href={host.link}>open the game</a> to enact it.</> : host.kind === "game" ? " Enact the budget when you are ready." : null;
  return <Card title="Your plan for places" sub={`${plan.length} change${plan.length === 1 ? "" : "s"} in ${byArea.length} area${byArea.length === 1 ? "" : "s"}: ${sgnM(total)} in ${YEARS[t]}`} style={{ marginTop: 14 }}>
    <div className="grid g2">
      <div>
        {plan.map((c) => <PlanRow key={c.id} c={c} W={W} pick={() => pick(c)} remove={() => setPlan(plan.filter((x) => x.id !== c.id))} />)}
        <div className="controls" style={{ marginTop: 8 }}><button className="seg" onClick={() => { if (confirmClear()) setPlan([]); }}>Clear the plan</button></div>
        <h4 style={{ margin: "12px 0 4px" }}>What it moves in the national budget, {YEARS[t]}</h4>
        <table><tbody>{Object.entries(active).map(([k, v]) => <tr key={k}><td>{levLabel(k as NumKey)}</td><td className="n">{bnTxt(v as number)}</td></tr>)}</tbody></table>
        {host.addToBudget ? <div style={{ marginTop: 10 }}>
          {Object.keys(pending).length ? <>
            <div className="flag gap" style={{ fontSize: 12.5 }}>Not yet in {where}: {Object.entries(pending).map(([k, v]) => `${levLabel(k as NumKey)} ${bnTxt(v as number)}`).join("; ")}.</div>
            <button className="seg on" onClick={() => host.addToBudget!(pending, active)}>{host.kind === "sim" ? "Put into the simulator" : `Put into the ${YEARS[t]} budget`}</button> <span className="muted" style={{ fontSize: 12 }}>Adds the moves to the levers.{enact}</span>
          </> : <div className="flag good" style={{ fontSize: 12.5 }}>In {where}.{enact}{host.kind === "game" ? " Come back each year to carry the plan forward: projects end and new changes start by year." : ""}</div>}
        </div> : <div className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>Pick a sandbox game at the top to put this plan into its budget.</div>}
      </div>
      <div>
        {R1 && R0 && <>
          <h4 style={{ margin: "0 0 4px" }}>National effects{host.name ? ` in ${host.name}` : ""}</h4>
          {R1.psnb.every((v, i) => Math.abs(v - R0.psnb[i]) < 0.05) ? <div className="muted" style={{ fontSize: 12.5 }}>Too small to move the national figures noticeably (less than £50m a year on borrowing). Its effects are the local ones listed against each change.</div> : <ImpactBreakdown B={B} R1={R1} R0={R0} t={t} compact />}
          <FundingPanel cost={cost} t={t} options={opts} apply={host.addToBudget ? (k, v) => host.addToBudget!({ [k]: v }) : undefined}
            borrowNote={`${cost > 0 ? "adds" : "takes"} about ${Math.abs(R1.psndPct[T] - R0.psndPct[T]).toFixed(1)} points of GDP ${cost > 0 ? "to" : "off"} debt by ${YEARS[T]}. With it the stability rule is ${R1.rules.stability.met ? "met" : "broken"}${R1.rules.stability.met !== R0.rules.stability.met ? ` (${R0.rules.stability.met ? "met" : "broken"} without it)` : ""}.`} />
        </>}
      </div>
    </div>
  </Card>;
}
const confirmClear = () => { try { return window.confirm("Remove every change in the plan?"); } catch { return true; } };
export type { Q };
