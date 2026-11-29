import React, { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, Seg, Source } from "../ui";
import { Result, YEARS } from "../sim/engine";
import { PARAMS, ParamValues } from "../sim/params";
import { devolvedUse, DIST_SOURCE, distribution, UNALLOCATED_NOTE } from "../sim/macro";

const sg = (v: number, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`;
const bn = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}£${Math.abs(v).toFixed(1)}bn`;
const ppl = (k: number) => `${k > 0 ? "+" : k < 0 ? "−" : ""}${Math.abs(Math.round(k * 1000)).toLocaleString()}`;
const gbp = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}£${Math.abs(Math.round(v)).toLocaleString()}`;
const d = (R1: Result, R0: Result, k: keyof Result, t: number) => (((R1[k] as number[] | undefined)?.[t] ?? 0) - ((R0[k] as number[] | undefined)?.[t] ?? 0));
const ch = (R1: Result, R0: Result, list: "dReceipts" | "dSpend", id: string, t: number) => (R1[list].find((c) => c.id === id)?.v[t] ?? 0) - (R0[list].find((c) => c.id === id)?.v[t] ?? 0);
const sources = (group: string) => PARAMS.filter((p) => p.group === group && p.source).map((p) => ({ name: p.source!, url: p.url })).filter((s, i, a) => a.findIndex((x) => x.name === s.name) === i);

function Row({ l, v, note }: { l: React.ReactNode; v: React.ReactNode; note?: string }) {
  return <div className="controls" style={{ margin: "3px 0 0", justifyContent: "space-between", flexWrap: "nowrap", fontSize: 13 }} title={note}><span className="muted">{l}</span><b style={{ whiteSpace: "nowrap" }}>{v}</b></div>;
}
const Off = ({ on, what }: { on: number; what: string }) => on ? null : <div className="flag gap" style={{ fontSize: 12.5 }}>{what} is switched off in Parameters.</div>;

/** The responses that sit behind the headline numbers: firms, prices and rates, households, departments and devolution. */
export function InDepth({ R, R0, P, y, setY }: { R: Result; R0: Result; P: ParamValues; y: number; setY: (t: number) => void }) {
  const [unit, setUnit] = useState<"gbp" | "pct">("gbp");
  const D = distribution(R, R0, y, P), dv = devolvedUse(R, R0, y, P);
  const series = YEARS.map((yr, t) => ({ yr, cpi: d(R, R0, "cpiPp", t), br: d(R, R0, "bankRatePp", t), level: d(R, R0, "priceLevelPct", t),
    sme: d(R, R0, "erJobsSme", t), large: d(R, R0, "erJobsLarge", t), taxLab: d(R, R0, "taxLabourK", t), inv: d(R, R0, "bizInvPct", t) }));
  const fdiShare = d(R, R0, "fdiGdpPct", y), business = (R.supplyParts.find((c) => c.id === "business")?.v[y] ?? 0) - (R0.supplyParts.find((c) => c.id === "business")?.v[y] ?? 0);
  const bar = D.dec.map((r) => ({ label: r.label.split(" ")[0], v: unit === "gbp" ? r.gain : r.pct! }));
  return <div>
    <div className="controls" style={{ marginBottom: 8 }}><span className="muted">Year</span><select value={y} onChange={(e) => setY(+e.target.value)}>{YEARS.map((yr, i) => <option key={yr} value={i}>{yr}</option>)}</select><span className="muted" style={{ fontSize: 12.5 }}>All figures are changes against the baseline. Switch any of these on or off, or change the numbers, in Parameters.</span></div>
    <div className="grid g2" style={{ alignItems: "start" }}>
      <Card title="Firms and workers" sub="How employers and workers react to particular taxes, on top of the ready reckoner's yield.">
        <Off on={P.firms_on} what="Firms' and workers' responses" />
        <Row l="Jobs from employer NICs at small firms (full-time equivalents)" v={ppl(d(R, R0, "erJobsSme", y))} note="Small firms, under 50 staff. Many are sheltered by the Employment Allowance, but those that pay respond more per pound." />
        <Row l="Jobs from employer NICs at larger firms" v={ppl(d(R, R0, "erJobsLarge", y))} />
        <Row l="Hours people choose to work, from taxes on earnings (FTE)" v={ppl(d(R, R0, "taxLabourK", y))} />
        <Row l="Business investment" v={`${sg(d(R, R0, "bizInvPct", y), 2)}% (${bn((d(R, R0, "bizInvPct", y) / 100) * (P.biz_inv / 100) * (R.gdp[y] ?? 0))})`} />
        <Row l="GDP from investment and FDI responding to corporation tax" v={`${sg(business, 2)}%, of which FDI ${sg(fdiShare, 2)}%`} />
        <Row l="Change in workers' pay from employer NICs, over time" v={bn(-ch(R, R0, "dReceipts", "nicsEr", y) * P.er_wage_pass)} />
        <div style={{ height: 180, marginTop: 8 }}><ResponsiveContainer><LineChart data={series}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="yr" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} width={40} /><Tooltip formatter={(v: any) => `${sg(+v * 1000, 0)}`} /><Legend wrapperStyle={{ fontSize: 11 }} />
          <Line dataKey="sme" name="Small-firm jobs (k)" stroke="var(--c1)" dot={false} /><Line dataKey="large" name="Large-firm jobs (k)" stroke="var(--c2)" dot={false} /><Line dataKey="taxLab" name="Hours from taxes on earnings (k FTE)" stroke="var(--c3)" dot={false} /></LineChart></ResponsiveContainer></div>
        <p className="muted" style={{ fontSize: 12 }}>Employer NICs follow the OBR's estimate for the 2024 rise, split between small and large firms. Hours worked respond to tax on earnings as in the OBR's work on the 2023 and 2024 NICs cuts. Corporation tax moves investment, and with it GDP, as in HMRC's model of the 2010 to 2015 cuts, building up over several years. These are economy-wide averages: sectors with thin margins and many low-paid workers (hospitality, retail, care) respond more.</p>
        <Source s={sources("Firms and workers")} />
      </Card>

      <Card title="Prices and interest rates" sub="Taxes move prices once. Excess demand pushes up inflation while it lasts. The Bank of England responds, and higher rates cool demand.">
        <Off on={P.prices_on} what="The inflation and Bank Rate response" />
        <Row l={`CPI inflation in ${YEARS[y]}`} v={`${sg(d(R, R0, "cpiPp", y), 2)}pp`} />
        <Row l="Price level" v={`${sg(d(R, R0, "priceLevelPct", y), 2)}%`} />
        <Row l="Bank Rate" v={`${sg(d(R, R0, "bankRatePp", y), 2)}pp`} />
        <Row l="Gilt yields" v={`${sg(d(R, R0, "giltPp", y), 2)}pp`} />
        <Row l="Mortgage interest households pay" v={bn(d(R, R0, "mortgageBn", y))} />
        <Row l="Interest households earn on savings" v={bn(d(R, R0, "savingsBn", y))} />
        <Row l="Debt interest from Bank Rate and index-linked gilts" v={bn(d(R, R0, "interestPrices", y))} />
        <Row l="Receipts from demand-driven inflation" v={bn(ch(R, R0, "dReceipts", "pricesRec", y))} />
        <Row l="Benefits uprated with prices" v={bn(ch(R, R0, "dSpend", "pricesWelfare", y))} />
        <Row l="Departmental budgets catching up with prices" v={bn(ch(R, R0, "dSpend", "pricesDept", y))} />
        <div style={{ height: 180, marginTop: 8 }}><ResponsiveContainer><LineChart data={series}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="yr" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} width={40} /><Tooltip formatter={(v: any) => sg(+v, 2)} /><Legend wrapperStyle={{ fontSize: 11 }} /><ReferenceLine y={0} stroke="var(--muted)" />
          <Line dataKey="cpi" name="CPI inflation (pp)" stroke="var(--c1)" dot={false} /><Line dataKey="br" name="Bank Rate (pp)" stroke="var(--c2)" dot={false} /><Line dataKey="level" name="Price level (%)" stroke="var(--c3)" dot={false} /></LineChart></ResponsiveContainer></div>
        <p className="muted" style={{ fontSize: 12 }}>The Bank follows a Taylor rule and looks through most of a one-off jump in prices from a tax change. A higher Bank Rate costs the Treasury straight away on reserves and Treasury bills, and on gilts as they are refinanced. Index-linked gilts cost more when inflation rises. Benefits are uprated with inflation a year later, and departmental budgets catch up two years later.</p>
        <Source s={sources("Prices and interest rates")} />
      </Card>

      <Card title="Households: who gains and who loses" sub={`Cash and in-kind effects in ${YEARS[y]}, per household a year, by income decile.`}>
        <div className="controls" style={{ margin: "0 0 6px" }}><Seg v={unit} set={setUnit} opts={[["gbp", "£ a year"], ["pct", "% of disposable income"]]} /></div>
        <div style={{ height: 200 }}><ResponsiveContainer><BarChart data={bar}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" tick={{ fontSize: 10 }} label={{ value: "Income decile (1 = poorest)", position: "insideBottom", offset: -2, fontSize: 10 }} height={32} /><YAxis tick={{ fontSize: 10 }} width={48} /><Tooltip formatter={(v: any) => unit === "gbp" ? gbp(+v) : `${sg(+v, 2)}%`} /><ReferenceLine y={0} stroke="var(--muted)" />
          <Bar dataKey="v" name={unit === "gbp" ? "£ a year" : "% of income"}>{bar.map((b, i) => <Cell key={i} fill={b.v >= 0 ? "var(--green)" : "var(--red)"} />)}</Bar></BarChart></ResponsiveContainer></div>
        <table style={{ marginTop: 6 }}><thead><tr><th>Household type</th><th className="n">Households</th><th className="n">£ a year each</th></tr></thead>
          <tbody>{D.types.map((r) => <tr key={r.label}><td>{r.label}</td><td className="n">{r.hh.toFixed(1)}m</td><td className="n">{gbp(r.gain)}</td></tr>)}</tbody></table>
        {D.pricePct !== 0 && <p className="muted" style={{ fontSize: 12 }}>Includes the fall in real income from a price level {sg(D.pricePct, 2)}% different from the baseline, and mortgage and savings interest from the change in Bank Rate.</p>}
        {D.unalloc.length > 0 && <p className="muted" style={{ fontSize: 12 }}>Not allocated to households: {D.unalloc.slice(0, 6).map((u) => `${u.label} (${bn(u.v)})`).join("; ")}.</p>}
        <p className="muted" style={{ fontSize: 12 }}>First-round incidence only. Employer NICs fall mostly on workers' pay, corporation tax partly on shareholders and partly on pay, and public services count at cost. {UNALLOCATED_NOTE}</p>
        <Source s={DIST_SOURCE} />
      </Card>

      <div style={{ display: "grid", gap: 14 }}>
        <Card title="How departments actually spend" sub="Not every pound announced is spent, and not every cut sticks.">
          <Off on={P.delivery_on} what="Underspends and cuts that don't stick" />
          <Row l="Day-to-day money not spent as planned" v={bn(ch(R, R0, "dSpend", "delivery", y))} />
          <Row l="Capital not spent as planned" v={bn(ch(R, R0, "dSpend", "deliveryCap", y))} />
          <p className="muted" style={{ fontSize: 12 }}>New money is partly unspent in its first year, while departments recruit and procure. Capital underspends more. A share of each planned cut comes back as a top-up. Services, such as waiting lists, teachers and police, follow the money actually spent. Negative means less spent than planned.</p>
          <Source s={sources("How departments spend").length ? sources("How departments spend") : [{ name: "HM Treasury, Public Expenditure Statistical Analyses", url: "https://www.gov.uk/government/collections/public-expenditure-statistical-analyses-pesa" }]} />
        </Card>
        <Card title="What Scotland, Wales and Northern Ireland do with Barnett money" sub="Barnett consequentials are a block grant, so the devolved governments decide how to spend them.">
          <Row l="Barnett consequentials" v={bn(dv.gross)} />
          <Row l="Spent this year (the rest carries forward)" v={bn(dv.spent)} />
          <Row l="On the same thing England spent it on" v={bn(dv.follow)} />
          <Row l="On their own priorities: health" v={bn(dv.ownHealth)} />
          <Row l="On their own priorities: other services" v={bn(dv.ownOther)} />
          <table style={{ marginTop: 6 }}><thead><tr><th>Nation</th><th className="n">Consequential</th><th className="n">Spent this year</th></tr></thead>
            <tbody>{dv.nations.map((n) => <tr key={n.name}><td>{n.name}</td><td className="n">{bn(n.gross)}</td><td className="n">{bn(n.spent)}</td></tr>)}</tbody></table>
          <Source s={[{ name: "HM Treasury, Statement of Funding Policy", url: "https://www.gov.uk/government/publications/statement-of-funding-policy" }]} />
        </Card>
      </div>
    </div>
  </div>;
}
