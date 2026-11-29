import { useEffect, useMemo, useState } from "react";
import { fmt, load, useData } from "../lib";
import { Bar, Card, Loading, Page, Seg, Stat, Table } from "../ui";

type Row = Record<string, any>;
const noticeUrl = (u: string) => u.startsWith("cf:") ? `https://www.contractsfinder.service.gov.uk/Notice/${u.slice(3)}` : `https://www.find-tender.service.gov.uk/Notice/${u.slice(4)}`;
const toRows = (d: any): Row[] => d.rows.map((r: any[]) => Object.fromEntries(d.fields.map((f: string, i: number) => [f, r[i]])));
const MINS: [string, string][] = [["1000000", "£1m+"], ["10000000", "£10m+"], ["100000000", "£100m+"], ["1000000000", "£1bn+"], ["100000", "£100k+ (loads more)"]];

function csv(rows: Row[]) {
  const F = ["title", "buyer", "btype", "suppliers", "value", "annual", "date", "start", "end", "assumed", "sector", "region", "method", "fw", "ceiling", "url"];
  const q = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const body = [F.join(","), ...rows.map((r) => F.map((f) => q(f === "url" ? noticeUrl(r.url) : r[f])).join(","))].join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: "text/csv" })); a.download = "contracts-in-force.csv"; a.click();
}

function Breakdown({ title, rows, sub, source, onPick }: { title: string; rows: any[]; sub?: string; source: any; onPick?: (k: string) => void }) {
  const max = Math.max(...rows.map((r) => r[3]));
  return <Card title={title} sub={sub} source={source}>
    <div className="scroll" style={{ maxHeight: 300 }}><table><thead><tr><th></th><th className="n">Contracts</th><th className="n">Value</th><th className="n">A year</th><th style={{ width: "30%" }}></th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]} className={onPick ? "click" : ""} onClick={() => onPick?.(r[0])}><td>{r[0]}</td><td className="n">{fmt.n(r[1])}</td><td className="n">{fmt.gbp(r[2])}</td><td className="n">{fmt.gbp(r[3])}</td><td><Bar v={r[3]} max={max} /></td></tr>)}</tbody></table></div>
  </Card>;
}

export default function Contracts() {
  const [tab, setTab] = useState<"live" | "year">(() => /tab=year/.test(location.hash) ? "year" : "live");
  useEffect(() => { const f = () => setTab(/tab=year/.test(location.hash) ? "year" : "live"); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  return <Page title="Contracts & suppliers" lede="What the public sector is buying, from whom, and for how long: every contract award published on Find a Tender (all above-threshold contracts since 2021) and Contracts Finder (smaller contracts and pre-2021 notices). Values are as published.">
    <div style={{ marginBottom: 12 }}><Seg opts={[["live", "In force now"], ["year", "Awarded in the last 12 months"]]} v={tab} set={setTab} /></div>
    {tab === "live" ? <Live /> : <LastYear />}
  </Page>;
}

function Live() {
  const d = useData("contracts_live");
  const cl = d ? (d[0] as any) : null;
  const [small, setSmall] = useState<Row[] | null>(null);
  const init = new URLSearchParams(location.hash.split("?")[1] || "");
  const [q, setQ] = useState(init.get("q") ?? ""); const [bt, setBt] = useState(init.get("buyer_type") ?? ""); const [sec, setSec] = useState(""); const [reg, setReg] = useState(init.get("region") ?? "");
  const [min, setMin] = useState("1000000"); const [fw, setFw] = useState(false); const [assumed, setAssumed] = useState(true); const [ending, setEnding] = useState("");
  useEffect(() => { if (min === "100000" && !small) load("contracts_live_small").then((x) => setSmall(toRows(x))); }, [min, small]);
  const big = useMemo(() => cl ? toRows(cl) : [], [cl]);
  const rows = useMemo(() => {
    const t = q.toLowerCase().trim(), m = +min, today = cl?.as_of ?? "";
    const horizon = ending ? new Date(new Date(today).getTime() + +ending * 365.25 * 864e5).toISOString().slice(0, 10) : "";
    return [...big, ...(min === "100000" ? small ?? [] : [])].filter((r) => r.value >= m && (fw || (!r.fw && !r.ceiling)) && (assumed || !r.assumed) && (!bt || r.btype === bt) && (!sec || r.sector === sec) && (!reg || r.region === reg)
      && (!horizon || (r.end && r.end <= horizon)) && (!t || `${r.title} ${r.buyer} ${r.suppliers} ${r.sector} ${r.desc}`.toLowerCase().includes(t)));
  }, [big, small, q, bt, sec, reg, min, fw, assumed, ending, cl]);
  if (!cl) return <Loading />;
  const src = cl.source;
  const tot = cl.by_btype.reduce((a: number, r: any) => a + r[2], 0), ann = cl.by_btype.reduce((a: number, r: any) => a + r[3], 0);
  const sum = rows.filter((r) => !r.fw && !r.ceiling).reduce((a, r) => a + r.value, 0), sumA = rows.filter((r) => !r.fw && !r.ceiling).reduce((a, r) => a + r.annual, 0);
  const top10 = cl.top_suppliers.slice(0, 10).reduce((a: number, r: any) => a + r[3], 0);
  const direct = big.filter((r) => /direct|without|negotiated|single/i.test(r.method)).length;
  const sel = (k: string, v: string, set: (x: string) => void, opts: string[], all: string) => <select value={v} onChange={(e) => set(e.target.value)} aria-label={k}><option value="">{all}</option>{opts.map((x) => <option key={x}>{x}</option>)}</select>;
  return <>
    <div className="grid g4">
      <Stat v={fmt.n(cl.n_live)} l={`Contracts in force on ${cl.as_of}`} d={`${fmt.n(cl.n_rows)} worth £1m or more; ${fmt.n(cl.n_small)} between £100k and £1m`} />
      <Stat v={fmt.gbp(tot)} l="Published value of contracts in force" d="Framework agreements and ceilings left out" />
      <Stat v={fmt.gbp(ann)} l="Spread over their terms: a year" d="Rough annual run-rate of named contract spending" />
      <Stat v={fmt.pct((top10 / ann) * 100, 0)} l="Share of that going to the top 10 suppliers" d={`${fmt.n(direct)} £1m+ contracts awarded without open competition`} />
    </div>
    <div className="grid g2" style={{ marginTop: 14 }}>
      <Breakdown title="Who is buying" sub="Type of public body. Click to filter the list below." rows={cl.by_btype} source={src} onPick={setBt} />
      <Breakdown title="What they are buying" sub="Common Procurement Vocabulary division. Click to filter." rows={cl.by_sector} source={src} onPick={setSec} />
      <Breakdown title="Where" sub="Region of delivery or of the buyer, where the notice states one. Click to filter." rows={cl.by_region} source={src} onPick={(k) => setReg(k === "Not stated" ? "" : k)} />
      <Breakdown title="When they were awarded" sub="Year of award of contracts still running" rows={[...cl.by_year].reverse()} source={src} />
    </div>
    <div className="grid g2" style={{ marginTop: 14 }}>
      <Card title="Biggest suppliers, contracts in force" sub="Annual value, split evenly where a contract names several suppliers" source={src}><Table rows={cl.top_suppliers} initial="a" max={300} cols={[{ k: "s", h: "Supplier", v: (s: any) => s[0] }, { k: "n", h: "Contracts", n: true, v: (s: any) => s[1] }, { k: "v", h: "Value", n: true, v: (s: any) => s[2], f: (s: any) => fmt.gbp(s[2]) }, { k: "a", h: "A year", n: true, v: (s: any) => s[3], f: (s: any) => fmt.gbp(s[3]) }]} /></Card>
      <Card title="Biggest buyers, contracts in force" source={src}><Table rows={cl.top_buyers} initial="a" max={300} cols={[{ k: "b", h: "Buyer", v: (s: any) => s[0] }, { k: "n", h: "Contracts", n: true, v: (s: any) => s[1] }, { k: "v", h: "Value", n: true, v: (s: any) => s[2], f: (s: any) => fmt.gbp(s[2]) }, { k: "a", h: "A year", n: true, v: (s: any) => s[3], f: (s: any) => fmt.gbp(s[3]) }]} /></Card>
    </div>
    <Card title="Every contract in force" sub="Click a row to open the notice. Values above £5bn on a single award, and framework agreements, are ceilings on what may be bought, not spending; they are hidden unless you tick the box." style={{ marginTop: 14 }} source={src}>
      <div className="controls">
        <input type="search" placeholder="Search title, buyer, supplier, description…" value={q} onChange={(e) => setQ(e.target.value)} />
        {sel("Buyer type", bt, setBt, cl.by_btype.map((r: any) => r[0]), "All buyers")}
        {sel("Sector", sec, setSec, cl.by_sector.map((r: any) => r[0]).sort(), "All sectors")}
        {sel("Region", reg, setReg, cl.by_region.map((r: any) => r[0]).filter((x: string) => x !== "Not stated").sort(), "All regions")}
        <select value={min} onChange={(e) => setMin(e.target.value)} aria-label="Minimum value">{MINS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select value={ending} onChange={(e) => setEnding(e.target.value)} aria-label="Ending"><option value="">Any end date</option><option value="1">Ending within a year</option><option value="2">Ending within two years</option></select>
        <label className="check"><input type="checkbox" checked={fw} onChange={(e) => setFw(e.target.checked)} /> Frameworks and ceilings</label>
        <label className="check"><input type="checkbox" checked={assumed} onChange={(e) => setAssumed(e.target.checked)} /> Include contracts with no published end date</label>
        <button className="seg" onClick={() => csv(rows)}>Download CSV</button>
      </div>
      <div className="muted" style={{ margin: "0 0 6px" }}>{min === "100000" && !small ? "Loading smaller contracts…" : `${fmt.n(rows.length)} contracts · ${fmt.gbp(sum)} · ${fmt.gbp(sumA)} a year`}</div>
      <Table rows={rows} initial="v" max={500} onRow={(r: Row) => window.open(noticeUrl(r.url), "_blank", "noopener")} cols={[
        { k: "t", h: "Contract", v: (r: Row) => r.title, f: (r: Row) => <>{r.title}{r.fw ? <span className="pill" style={{ marginLeft: 6 }}>framework</span> : null}{r.ceiling ? <span className="pill AMBER" style={{ marginLeft: 6 }}>ceiling?</span> : null}<div className="muted" style={{ fontSize: 11.5 }}>{r.sector}{r.region ? ` · ${r.region}` : ""}{r.method ? ` · ${r.method}` : ""}</div></> },
        { k: "b", h: "Buyer", v: (r: Row) => r.buyer, f: (r: Row) => <>{r.buyer}<div className="muted" style={{ fontSize: 11.5 }}>{r.btype}</div></> },
        { k: "s", h: "Supplier(s)", v: (r: Row) => r.suppliers, f: (r: Row) => <span style={{ fontSize: 12.5 }}>{r.suppliers.length > 120 ? r.suppliers.slice(0, 120) + "…" : r.suppliers}</span> },
        { k: "v", h: "Value", n: true, v: (r: Row) => r.value, f: (r: Row) => fmt.gbp(r.value) },
        { k: "a", h: "A year", n: true, v: (r: Row) => r.annual, f: (r: Row) => fmt.gbp(r.annual) },
        { k: "d", h: "Awarded", n: true, v: (r: Row) => r.date },
        { k: "e", h: "Ends", n: true, v: (r: Row) => r.end || (r.assumed ? "" : ""), f: (r: Row) => r.end || <span className="muted">not published</span> },
      ]} />
    </Card>
  </>;
}

function LastYear() {
  const d = useData("contracts");
  const [q, setQ] = useState("");
  const ct = d ? (d[0] as any) : null;
  const awards = useMemo(() => !ct ? [] : ct.large_awards.filter((a: any) => !q || `${a.title} ${a.buyer} ${a.suppliers.join(" ")} ${a.cpv}`.toLowerCase().includes(q.toLowerCase())), [ct, q]);
  if (!ct) return <Loading />;
  const total = ct.buyers.reduce((a: number, b: any) => a + b[2], 0);
  const top10 = ct.suppliers.slice(0, 10).reduce((a: number, s: any) => a + s[2], 0);
  const direct = ct.large_awards.filter((a: any) => /direct|without|negotiated/i.test(a.method || "")).length;
  return <>
    <div className="grid g4">
      <Stat v={fmt.n(ct.n_awards)} l="Contract awards, last 12 months" />
      <Stat v={fmt.gbp(total)} l="Total published value" d="Includes framework ceilings" />
      <Stat v={fmt.pct((top10 / total) * 100, 0)} l="Share going to the top 10 suppliers" />
      <Stat v={fmt.n(direct)} l="£1m+ awards made without open competition" d="Direct awards and negotiated procedures, as described in notices" />
    </div>
    <div className="grid g2" style={{ marginTop: 14 }}>
      <Card title="Top suppliers" source={ct.source}><Table rows={ct.suppliers} initial="v" max={200} cols={[{ k: "s", h: "Supplier", v: (s: any) => s[0] }, { k: "n", h: "Awards", n: true, v: (s: any) => s[1] }, { k: "v", h: "Value", n: true, v: (s: any) => s[2], f: (s: any) => fmt.gbp(s[2]) }]} /></Card>
      <Card title="Top buyers" source={ct.source}><Table rows={ct.buyers} initial="v" max={200} cols={[{ k: "b", h: "Buyer", v: (s: any) => s[0] }, { k: "n", h: "Awards", n: true, v: (s: any) => s[1] }, { k: "v", h: "Value", n: true, v: (s: any) => s[2], f: (s: any) => fmt.gbp(s[2]) }]} /></Card>
    </div>
    <Card title="Awards worth £1m or more" style={{ marginTop: 14 }} source={ct.source}>
      <div className="controls"><input type="search" placeholder="Search title, buyer, supplier, category…" value={q} onChange={(e) => setQ(e.target.value)} /><span className="muted">{fmt.n(awards.length)} awards</span></div>
      <Table rows={awards} initial="v" onRow={(a: any) => window.open(noticeUrl(a.url), "_blank", "noopener")} cols={[
        { k: "t", h: "Contract", v: (a: any) => a.title, f: (a: any) => <>{a.title}<div className="muted" style={{ fontSize: 11.5 }}>{a.cpv}</div></> },
        { k: "b", h: "Buyer", v: (a: any) => a.buyer }, { k: "s", h: "Supplier(s)", v: (a: any) => a.suppliers.join(", ") },
        { k: "v", h: "Value", n: true, v: (a: any) => a.value, f: (a: any) => fmt.gbp(a.value) },
        { k: "d", h: "Awarded", n: true, v: (a: any) => a.date }, { k: "m", h: "Procedure", v: (a: any) => a.method },
      ]} />
    </Card>
  </>;
}
