import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmt, useData } from "../lib";
import { Bar as HBar, Card, Drawer, Loading, Page, Pill, Seg, Stat, Table } from "../ui";

const rag = (p: any) => p.dca_nista || p.dca_sro || "";
const parseD = (s: string) => { const m = s?.match(/(\d\d)\/(\d\d)\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
function Gmpp() {
  const d = useData("major_projects");
  const [q, setQ] = useState(""); const [dep, setDep] = useState(""); const [cat, setCat] = useState(""); const [r, setR] = useState("");
  const [sel, setSel] = useState<any>(null);
  useEffect(() => { const id = decodeURIComponent(location.hash.split("/")[2] || ""); if (d && id) setSel((d[0] as any).projects.find((p: any) => p.id === id)); }, [d]);
  const all = d ? (d[0] as any).projects as any[] : [];
  const rows = useMemo(() => all.filter((p) => (!q || (p.name + p.description).toLowerCase().includes(q.toLowerCase())) && (!dep || p.department === dep) && (!cat || p.category === cat) && (!r || rag(p) === r)), [all, q, dep, cat, r]);
  if (!d) return <Loading />;
  const src = (d[0] as any).source;
  const deps = [...new Set(all.map((p) => p.department))].sort(); const cats = [...new Set(all.map((p) => p.category))].sort();
  const byCat = cats.map((c) => ({ c: c.replace("Information and Communications Technology (ICT)", "ICT").replace("Government Transformation and Service Delivery", "Transformation"), ...Object.fromEntries(["RED", "AMBER", "GREEN"].map((k) => [k, all.filter((p) => p.category === c && rag(p) === k).length])), Other: all.filter((p) => p.category === c && !["RED", "AMBER", "GREEN"].includes(rag(p))).length }));
  const wlc = rows.reduce((a, p) => a + (p.whole_life_cost_m || 0), 0), ben = rows.reduce((a, p) => a + (p.benefits_m || 0), 0);
  const close = () => { setSel(null); history.replaceState(null, "", "#/projects"); };
  return <>
    <div className="grid g4">
      <Stat v={rows.length} l="Projects in view" />
      <Stat v={fmt.gbp(wlc, "m")} l="Whole-life cost (2024-25 prices)" />
      <Stat v={fmt.gbp(ben, "m")} l="Monetised benefits claimed" d={wlc ? `Benefit/cost ${(ben / wlc).toFixed(2)} (where reported)` : ""} />
      <Stat v={rows.filter((p) => rag(p) === "RED").length} l="Rated red" color="var(--red)" d={`${rows.filter((p) => rag(p) === "AMBER").length} amber · ${rows.filter((p) => rag(p) === "GREEN").length} green`} />
    </div>
    <div className="grid g2" style={{ marginTop: 14 }}>
      <Card title="Delivery confidence by type of project" sub="NISTA rating where given, otherwise the senior responsible owner's own rating" source={src}>
        <ResponsiveContainer width="100%" height={220}><BarChart data={byCat} layout="vertical" margin={{ left: 40 }}><XAxis type="number" /><YAxis type="category" dataKey="c" width={150} /><Tooltip /><Legend wrapperStyle={{ fontSize: 11 }} /><Bar dataKey="RED" stackId="a" fill="var(--red)" /><Bar dataKey="AMBER" stackId="a" fill="var(--amber)" /><Bar dataKey="GREEN" stackId="a" fill="var(--green)" /><Bar dataKey="Other" name="Exempt / not rated" stackId="a" fill="var(--line)" /></BarChart></ResponsiveContainer>
      </Card>
      <Card title="Biggest in-year budget variances" sub="Forecast vs baseline for 2025-26, projects over £50m baseline" source={src}>
        {all.filter((p) => (p.fy_baseline_m || 0) > 50 && p.fy_variance_pct != null).sort((a, b) => Math.abs(b.fy_variance_pct) - Math.abs(a.fy_variance_pct)).slice(0, 7).map((p) => <div key={p.id} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", borderBottom: "1px solid var(--soft)" }}><a href="#/projects" onClick={(e) => { e.preventDefault(); setSel(p); }}>{p.name}</a><span>{fmt.gbp(p.fy_baseline_m, "m")} → {fmt.gbp(p.fy_forecast_m, "m")} <b>({fmt.pct(p.fy_variance_pct, 0)})</b></span></div>)}
      </Card>
    </div>
    <Card style={{ marginTop: 14 }} source={src}>
      <div className="controls">
        <input type="search" placeholder="Search projects…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={dep} onChange={(e) => setDep(e.target.value)}><option value="">All departments</option>{deps.map((x) => <option key={x}>{x}</option>)}</select>
        <select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All types</option>{cats.map((x) => <option key={x}>{x}</option>)}</select>
        <select value={r} onChange={(e) => setR(e.target.value)}><option value="">Any rating</option><option>RED</option><option>AMBER</option><option>GREEN</option></select>
      </div>
      <Table rows={rows} initial="wlc" onRow={setSel} cols={[
        { k: "name", h: "Project", v: (p: any) => p.name },
        { k: "dep", h: "Dept", v: (p: any) => p.department },
        { k: "rag", h: "Rating", v: (p: any) => rag(p), f: (p: any) => <Pill v={rag(p)} /> },
        { k: "wlc", h: "Whole-life cost", n: true, v: (p: any) => p.whole_life_cost_m, f: (p: any) => fmt.gbp(p.whole_life_cost_m, "m") },
        { k: "ben", h: "Benefits", n: true, v: (p: any) => p.benefits_m, f: (p: any) => fmt.gbp(p.benefits_m, "m") },
        { k: "end", h: "End date", n: true, v: (p: any) => parseD(p.end), f: (p: any) => parseD(p.end)?.slice(0, 7) ?? "–" },
        { k: "var", h: "In-year variance", n: true, v: (p: any) => p.fy_variance_pct, f: (p: any) => fmt.pct(p.fy_variance_pct, 0) },
      ]} />
    </Card>
    {sel && <Drawer onClose={close}>
      <h2 style={{ fontSize: 20 }}>{sel.name}</h2>
      <div className="muted">{sel.department} · {sel.category} · {sel.id}</div>
      <div className="kv">
        <div>NISTA rating</div><div><Pill v={sel.dca_nista} /></div>
        <div>SRO's own rating</div><div><Pill v={sel.dca_sro} /></div>
        <div>Dates</div><div>{sel.start} → {sel.end}</div>
        <div>Whole-life cost</div><div>{fmt.gbp(sel.whole_life_cost_m, "m")}</div>
        <div>Benefits</div><div>{fmt.gbp(sel.benefits_m, "m")}</div>
        <div>2025-26 budget</div><div>{fmt.gbp(sel.fy_baseline_m, "m")} baseline → {fmt.gbp(sel.fy_forecast_m, "m")} forecast ({fmt.pct(sel.fy_variance_pct, 0)})</div>
        <div>Responsible owner</div><div>{sel.sro || "–"}</div>
      </div>
      <div className="prose">
        {[["What it is", sel.description], ["Why it has this rating", sel.dca_commentary], ["Schedule", sel.schedule_narrative], ["Costs", sel.costs_narrative], ["In-year variance", sel.variance_narrative], ["Benefits", sel.benefits_narrative], ["Evaluation", sel.evaluation]].filter(([, t]) => t).map(([h, t]) => <div key={h}><h3>{h}</h3>{String(t).split(/\n+/).map((p, i) => <p key={i}>{p}</p>)}</div>)}
      </div>
    </Drawer>}
  </>;
}

const TABS: [string, string][] = [["gmpp", "Major projects (GMPP)"], ["pipeline", "Infrastructure pipeline"], ["invest", "Investment commitments"]];
export default function Projects() {
  const [tab, setTab] = useState(() => (location.hash.match(/tab=(\w+)/) || [])[1] ?? "gmpp");
  useEffect(() => { const f = () => setTab((location.hash.match(/tab=(\w+)/) || [])[1] ?? "gmpp"); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  return <Page title="Projects & investment" lede="What the state is building and investing in now: the Government Major Projects Portfolio (the biggest, riskiest projects, with independent delivery ratings), NISTA's ten-year infrastructure pipeline of public and private schemes, and the headline investment commitments from the Spending Review and the National Wealth Fund. Every line can also be cut or scaled in the simulator and sandbox.">
    <div style={{ marginBottom: 12 }}><Seg opts={TABS} v={tab} set={(t) => { setTab(t); history.replaceState(null, "", `#/projects?tab=${t}`); }} /></div>
    {tab === "pipeline" ? <Pipeline /> : tab === "invest" ? <Investments /> : <Gmpp />}
  </Page>;
}

const bn = (m: number | null | undefined) => fmt.gbp(m, "m");
function Pipeline() {
  const d = useData("infra_pipeline");
  const init = new URLSearchParams(location.hash.split("?")[1] || "");
  const [q, setQ] = useState(""); const [sec, setSec] = useState(""); const [reg, setReg] = useState(init.get("region") ?? ""); const [st, setSt] = useState(""); const [fin, setFin] = useState(""); const [kind, setKind] = useState("project");
  const [sel, setSel] = useState<any>(null);
  const pl = d ? (d[0] as any) : null;
  const all = pl ? pl.items as any[] : [];
  const rows = useMemo(() => all.filter((x) => (!kind || x.kind === kind) && (!sec || x.sector === sec) && (!reg || x.region === reg) && (!st || x.status === st) && (!fin || x.financing === fin)
    && (!q || `${x.name} ${x.description} ${x.client} ${x.provider} ${x.la}`.toLowerCase().includes(q.toLowerCase()))), [all, q, sec, reg, st, fin, kind]);
  if (!pl) return <Loading />;
  const uniq = (k: string) => [...new Set(all.map((x) => x[k]).filter(Boolean))].sort() as string[];
  const top = rows.filter((x) => x.in_parent !== "Yes");
  const c10 = top.reduce((a, x) => a + (x.cost10_m || 0), 0);
  const yearly = pl.years.map((y: string, i: number) => ({ y, v: top.reduce((a, x) => a + (x.profile_m?.[i] || 0), 0) / 1000 }));
  const bySec = Object.entries(top.reduce((a: any, x) => ((a[x.sector || "Other"] = (a[x.sector || "Other"] || 0) + (x.cost10_m || 0)), a), {})).sort((a: any, b: any) => b[1] - a[1]) as [string, number][];
  const mx = Math.max(...bySec.map((x) => x[1]));
  const sl = (v: string, set: (x: string) => void, opts: string[], all: string) => <select value={v} onChange={(e) => set(e.target.value)}><option value="">{all}</option>{opts.map((x) => <option key={x}>{x}</option>)}</select>;
  return <>
    <div className="grid g4">
      <Stat v={fmt.n(rows.length)} l="Lines in view" d={`${fmt.n(all.filter((x) => x.kind === "project").length)} projects and ${fmt.n(all.filter((x) => x.kind === "fund").length)} funds and regulatory settlements in all`} />
      <Stat v={bn(c10)} l="Capital cost over the next ten years" d="Excluding lines already counted in a parent programme" />
      <Stat v={fmt.n(top.filter((x) => x.status === "In Construction").length)} l="In construction" d={`${fmt.n(top.filter((x) => x.status === "Design and Planning" || x.status === "Scoping").length)} still in scoping, design or planning`} />
      <Stat v={bn(top.filter((x) => x.financing === "Public").reduce((a, x) => a + (x.cost10_m || 0), 0))} l="Publicly financed" d={`${bn(top.filter((x) => x.financing === "Private").reduce((a, x) => a + (x.cost10_m || 0), 0))} private, ${bn(top.filter((x) => x.financing === "Public/Private Mix").reduce((a, x) => a + (x.cost10_m || 0), 0))} mixed`} />
    </div>
    <div className="grid g2" style={{ marginTop: 14 }}>
      <Card title="Spending profile of the lines in view" sub="£bn a year, nominal, as planned in March 2026" source={pl.source}>
        <ResponsiveContainer width="100%" height={220}><BarChart data={yearly}><XAxis dataKey="y" /><YAxis /><Tooltip formatter={(v: any) => `£${(+v).toFixed(1)}bn`} /><Bar dataKey="v" name="Capital spend" fill="var(--c1)" /></BarChart></ResponsiveContainer>
      </Card>
      <Card title="By sector, next ten years" sub="Click to filter" source={pl.source}>
        <table><tbody>{bySec.map(([k, v]) => <tr key={k} className="click" onClick={() => setSec(sec === k ? "" : k)}><td>{k}</td><td className="n">{bn(v)}</td><td style={{ width: "40%" }}><HBar v={v} max={mx} /></td></tr>)}</tbody></table>
      </Card>
    </div>
    <Card style={{ marginTop: 14 }} source={pl.source}>
      <div className="controls">
        <input type="search" placeholder="Search name, description, client, council…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={kind} onChange={(e) => setKind(e.target.value)}><option value="project">Projects and programmes</option><option value="fund">Funds and regulatory settlements</option><option value="">Both</option></select>
        {sl(sec, setSec, uniq("sector"), "All sectors")}{sl(reg, setReg, uniq("region"), "All regions")}{sl(st, setSt, uniq("status"), "Any status")}{sl(fin, setFin, uniq("financing"), "Any financing")}
        <a href="#/map?money=pipeline">See on the map</a>
      </div>
      <Table rows={rows} initial="c" onRow={setSel} max={800} cols={[
        { k: "n", h: "Project", v: (x: any) => x.name, f: (x: any) => <>{x.name}<div className="muted" style={{ fontSize: 11.5 }}>{x.subsector}{x.in_parent === "Yes" ? " · part of a bigger programme" : ""}</div></> },
        { k: "p", h: "Provider", v: (x: any) => x.provider }, { k: "r", h: "Region", v: (x: any) => x.region },
        { k: "s", h: "Status", v: (x: any) => x.status ?? "" }, { k: "f", h: "Financing", v: (x: any) => x.financing ?? "" },
        { k: "c", h: "10-year cost", n: true, v: (x: any) => x.cost10_m, f: (x: any) => bn(x.cost10_m) },
        { k: "y", h: "2026-27", n: true, v: (x: any) => x.profile_m?.[1], f: (x: any) => bn(x.profile_m?.[1]) },
        { k: "e", h: "In service", n: true, v: (x: any) => x.in_service, f: (x: any) => x.in_service?.slice(0, 7) ?? "–" },
      ]} />
    </Card>
    {sel && <Drawer onClose={() => setSel(null)}>
      <h2 style={{ fontSize: 20 }}>{sel.name}</h2>
      <div className="muted">{sel.provider} · {sel.sector}{sel.subsector && sel.subsector !== sel.sector ? ` · ${sel.subsector}` : ""}</div>
      <div className="kv">
        <div>Client</div><div>{sel.client || "–"}</div><div>Where</div><div>{[sel.region, sel.la].filter(Boolean).join(" · ") || "–"}</div>
        <div>Status</div><div>{sel.status || "–"}; procurement: {sel.procurement || "–"}</div><div>Dates</div><div>{sel.start || "?"} → in service {sel.in_service || "?"}</div>
        <div>Ten-year capital cost</div><div>{bn(sel.cost10_m)}</div><div>Whole-life cost</div><div>{bn(sel.wlc_m)}</div>
        <div>Financing</div><div>{sel.financing || "–"}{sel.revenue_model ? ` · ${sel.revenue_model}` : ""}{sel.private_m ? ` · private £${fmt.n(sel.private_m)}m` : ""}</div>
        <div>Funding status</div><div>{sel.funding || "–"}</div>{sel.pfi_support && <><div>Public finance institution</div><div>{sel.pfi_support}</div></>}
        <div>Spend by year</div><div>{pl.years.map((y: string, i: number) => sel.profile_m?.[i] ? `${y}: ${bn(sel.profile_m[i])}` : null).filter(Boolean).join(" · ") || "–"}</div>
      </div>
      <div className="prose">{sel.description && <><h3>What it is</h3><p>{sel.description}</p></>}{sel.notes && <><h3>Notes</h3><p>{sel.notes}</p></>}
        {sel.parents?.length > 0 && <><h3>Part of</h3><ul>{sel.parents.map((id: string) => { const p = all.find((x) => x.id === id); return p ? <li key={id}><a href="#/projects?tab=pipeline" onClick={(e) => { e.preventDefault(); setSel(p); }}>{p.name}</a></li> : null; })}</ul></>}
        {all.some((x) => x.parents?.includes(sel.id)) && <><h3>Includes</h3><ul>{all.filter((x) => x.parents?.includes(sel.id)).slice(0, 60).map((p) => <li key={p.id}><a href="#/projects?tab=pipeline" onClick={(e) => { e.preventDefault(); setSel(p); }}>{p.name}</a> {bn(p.cost10_m)}</li>)}</ul></>}
      </div>
    </Drawer>}
  </>;
}

function Investments() {
  const d = useData("investments");
  const iv = d ? (d[0] as any) : null;
  if (!iv) return <Loading />;
  const rows = iv.investments as any[];
  return <>
    <div className="grid g3">
      <Stat v={fmt.n(rows.length)} l="Headline commitments" />
      <Stat v={fmt.gbp(rows.reduce((a, x) => a + x.amount_bn, 0), "bn")} l="Committed over their periods" d="Some overlap: Sizewell C appears as grant and as NWF loan" />
      <Stat v={fmt.gbp(rows.filter((x) => /Loan|equity|financial|guarantee/i.test(x.type)).reduce((a, x) => a + x.amount_bn, 0), "bn")} l="Of which loans, equity and guarantees" d="Financial transactions expected to be repaid" />
    </div>
    <Card style={{ marginTop: 14 }} title="Investment commitments" sub={iv.source.note} source={iv.source}>
      <Table rows={rows} initial="a" max={200} cols={[
        { k: "n", h: "Commitment", v: (x: any) => x.name, f: (x: any) => <>{x.name}<div className="muted" style={{ fontSize: 11.5 }}>{x.note} <a href={x.source.url} target="_blank" rel="noopener">Source</a>{x.gmpp ? <> · <a href={`#/projects/${encodeURIComponent(x.gmpp)}`}>Major project</a></> : null}</div></> },
        { k: "b", h: "Body", v: (x: any) => x.body }, { k: "s", h: "Sector", v: (x: any) => x.sector }, { k: "t", h: "Type", v: (x: any) => x.type },
        { k: "a", h: "Amount", n: true, v: (x: any) => x.amount_bn, f: (x: any) => fmt.gbp(x.amount_bn, "bn") },
        { k: "p", h: "Period", v: (x: any) => x.from, f: (x: any) => x.from === x.to ? x.from : `${x.from} to ${x.to}` },
        { k: "y", h: "A year (avg)", n: true, v: (x: any) => x.annual_bn, f: (x: any) => fmt.gbp(x.annual_bn, "bn") },
        { k: "r", h: "Where", v: (x: any) => x.region },
      ]} />
    </Card>
  </>;
}
