import React from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, Source } from "../ui";
import { Result, YEARS } from "../sim/engine";
import { PARAMS, ParamValues } from "../sim/params";

const sg = (v: number, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`;
const bn = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}£${Math.abs(v).toFixed(1)}bn`;
const sources = (group: string) => PARAMS.filter((p) => p.group === group && p.source).map((p) => ({ name: p.source!, url: p.url })).filter((s, i, a) => a.findIndex((x) => x.name === s.name) === i);
const path = (R: Result, k: string, t: number) => ((R.S as any)[k]?.[t] ?? 0) as number;
const base = (R: Result, k: string, t: number) => ((R.SB as any)[k]?.[t] ?? 0) as number;
const ch = (R1: Result, R0: Result, list: "dReceipts" | "dSpend", id: string, t: number) => (R1[list].find((c) => c.id === id)?.v[t] ?? 0) - (R0[list].find((c) => c.id === id)?.v[t] ?? 0);

function Row({ l, v, note }: { l: React.ReactNode; v: React.ReactNode; note?: string }) {
  return <div className="controls" style={{ margin: "3px 0 0", justifyContent: "space-between", flexWrap: "nowrap", fontSize: 13 }} title={note}><span className="muted">{l}</span><b style={{ whiteSpace: "nowrap", textAlign: "right" }}>{v}</b></div>;
}
/** Level now, with the baseline and the change. */
function Lv({ R, k, t, f, unit = "" }: { R: Result; k: string; t: number; f: (x: number) => string; unit?: string }) {
  const s = path(R, k, t), b = base(R, k, t), d = s - b;
  return <span>{f(s)}{unit} <span className="muted" style={{ fontWeight: 400 }}>(baseline {f(b)}{unit}{Math.abs(d) > 1e-6 ? `, ${d > 0 ? "+" : "−"}${f(Math.abs(d))}` : ""})</span></span>;
}

const HP_PARTS: [string, string][] = [["supply", "New homes"], ["pop", "Population"], ["income", "Incomes"], ["rates", "Mortgage rates"], ["tax", "Property taxes"], ["qe", "QE"], ["ftb", "Buyer subsidies"], ["rent", "Landlords selling"]];

/** Taxes on gains, wealth and property, the Bank of England, and the housing market. */
export function FinanceUI({ R, R0, P, y, setY }: { R: Result; R0: Result; P: ParamValues; y: number; setY: (t: number) => void }) {
  const taxes = R.dReceipts.filter((c) => c.id.startsWith("fin:")).map((c) => ({ label: c.label, v: ch(R, R0, "dReceipts", c.id, y) })).filter((x) => Math.abs(x.v) >= 0.005);
  const spends = R.dSpend.filter((c) => c.id.startsWith("fin:")).map((c) => ({ label: c.label, v: ch(R, R0, "dSpend", c.id, y) })).filter((x) => Math.abs(x.v) >= 0.005);
  const housing = YEARS.map((yr, t) => ({ yr, hp: path(R, "fin_hpPct", t), rent: path(R, "fin_rentPct", t), land: (path(R, "fin_land", t) / Math.max(1, base(R, "fin_land", t)) - 1) * 100 }));
  const bank = YEARS.map((yr, t) => ({ yr, br: path(R, "fin_br", t), brB: base(R, "fin_br", t), cpi: path(R, "fin_cpi", t), gilt: path(R, "fin_gilt", t) }));
  const parts = HP_PARTS.map(([k, l]) => ({ l, v: path(R, `fin_hp_${k}`, y) }));
  const f0 = (x: number) => Math.round(x).toLocaleString(), f1 = (x: number) => x.toFixed(1), f2 = (x: number) => x.toFixed(2);
  return <div>
    <div className="controls" style={{ marginBottom: 8 }}><span className="muted">Year</span><select value={y} onChange={(e) => setY(+e.target.value)}>{YEARS.map((yr, i) => <option key={yr} value={i}>{yr}</option>)}</select><span className="muted" style={{ fontSize: 12.5 }}>Levels are shown against the baseline in the same year. House prices and rents are in cash terms.</span></div>
    <div className="grid g2" style={{ alignItems: "start" }}>
      <Card title="Housing market" sub="House prices, rents and land respond to new homes, population, incomes, mortgage rates, property taxes, QE, buyer subsidies and rent control.">
        <Row l="Average house price" v={<Lv R={R} k="fin_house" t={y} f={(x) => `£${f0(x)}k`} />} />
        <Row l="Average private rent a month" v={<Lv R={R} k="fin_rent" t={y} f={(x) => `£${f0(x)}`} />} />
        <Row l="House price to earnings" v={<Lv R={R} k="fin_pe" t={y} f={f1} unit="×" />} />
        <Row l="Monthly mortgage on an average home (75% loan, 25 years)" v={<Lv R={R} k="fin_mortgage" t={y} f={(x) => `£${f0(x)}`} />} />
        <Row l="Households owning their home" v={<Lv R={R} k="fin_own" t={y} f={f1} unit="%" />} />
        <Row l="Households renting privately" v={<Lv R={R} k="fin_prs" t={y} f={f1} unit="%" />} />
        <Row l="Home sales a year" v={<Lv R={R} k="fin_tx" t={y} f={(x) => `${f0(x)}k`} />} />
        <Row l="Value of UK land" v={<Lv R={R} k="fin_land" t={y} f={(x) => `£${f0(x)}bn`} />} />
        <Row l="Extra homes built that year (all policies)" v={`${sg(R.S.homes[y] - R.SB.homes[y], 0)}k`} />
        <div style={{ height: 190, marginTop: 8 }}><ResponsiveContainer><LineChart data={housing}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="yr" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} width={40} /><Tooltip formatter={(v: any) => `${sg(+v, 1)}%`} /><Legend wrapperStyle={{ fontSize: 11 }} /><ReferenceLine y={0} stroke="var(--muted)" />
          <Line dataKey="hp" name="Real house prices vs baseline (%)" stroke="var(--c1)" dot={false} /><Line dataKey="rent" name="Real rents vs baseline (%)" stroke="var(--c2)" dot={false} /><Line dataKey="land" name="Land values vs baseline (%)" stroke="var(--c3)" dot={false} /></LineChart></ResponsiveContainer></div>
        <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>Why real house prices moved in {YEARS[y]} (% vs baseline)</div>
        <div style={{ height: 170 }}><ResponsiveContainer><BarChart data={parts} layout="vertical" margin={{ left: 20 }}><CartesianGrid strokeDasharray="3 3" /><XAxis type="number" tick={{ fontSize: 10 }} /><YAxis type="category" dataKey="l" tick={{ fontSize: 10 }} width={110} interval={0} /><Tooltip formatter={(v: any) => `${sg(+v, 2)}%`} />
          <Bar dataKey="v" name="% vs baseline">{parts.map((b, i) => <Cell key={i} fill={b.v >= 0 ? "var(--c1)" : "var(--c2)"} />)}</Bar></BarChart></ResponsiveContainer></div>
        <Row l="Housing support for private renters" v={bn(ch(R, R0, "dSpend", "fin:lha", y))} />
        <Row l="Stamp duty and inheritance tax from house prices and sales" v={bn(ch(R, R0, "dReceipts", "fin:sdltMarket", y) + ch(R, R0, "dReceipts", "fin:ihtHomes", y))} />
        <Row l="Rent private tenants pay" v={bn(path(R, "fin_rentBn", y) - path(R0, "fin_rentBn", y))} note="A transfer between tenants and landlords, not a fiscal flow. It shows in who gains and who loses." />
        <p className="muted" style={{ fontSize: 12 }}>A land value tax cuts land values by the tax's share of the land's yield, at once; council tax going pushes home prices back up. Stamp duty falls partly on sellers through prices and cuts sales. Rent control holds sitting tenants' rents down but makes landlords sell, so there are fewer homes to let and new lets cost more.</p>
        <Source s={sources("Housing market")} />
      </Card>

      <Card title="Bank of England" sub="Bank Rate follows the mandate you set, or the Treasury. QE moves gilt yields, demand and asset prices; who is paid interest on reserves changes debt interest.">
        <Row l={`Bank Rate in ${YEARS[y]}`} v={<Lv R={R} k="fin_br" t={y} f={f2} unit="%" />} />
        <Row l="CPI inflation" v={<Lv R={R} k="fin_cpi" t={y} f={f2} unit="%" />} />
        <Row l="10-year gilt yield" v={<Lv R={R} k="fin_gilt" t={y} f={f2} unit="%" />} />
        <Row l="Gilts held by the Bank (QE stock)" v={<Lv R={R} k="fin_apf" t={y} f={(x) => `£${f0(x)}bn`} />} />
        <Row l="Banks' reserves at the Bank" v={<Lv R={R} k="fin_reserves" t={y} f={(x) => `£${f0(x)}bn`} />} />
        <Row l="Debt interest saved by paying nothing on some reserves" v={bn(path(R, "fin_tierSave", y))} note="Net of the bank profits taxes lost." />
        <Row l="Debt interest from extra QE or faster QT (Bank Rate on reserves vs the gilt yield)" v={bn(path(R, "fin_qeCarry", y))} />
        <Row l="Mortgage rates" v={`${sg(path(R, "fin_mr", y), 2)}pp`} />
        <div style={{ height: 190, marginTop: 8 }}><ResponsiveContainer><LineChart data={bank}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="yr" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} width={36} /><Tooltip formatter={(v: any) => `${(+v).toFixed(2)}%`} /><Legend wrapperStyle={{ fontSize: 11 }} />
          <Line dataKey="br" name="Bank Rate" stroke="var(--c1)" dot={false} /><Line dataKey="brB" name="Bank Rate, baseline" stroke="var(--c1)" strokeDasharray="4 3" dot={false} /><Line dataKey="cpi" name="CPI inflation" stroke="var(--c2)" dot={false} /><Line dataKey="gilt" name="10-year gilt" stroke="var(--c3)" dot={false} /></LineChart></ResponsiveContainer></div>
        <p className="muted" style={{ fontSize: 12 }}>A higher inflation target raises Bank Rate and gilt yields by about the same amount over time, shrinks the debt as a share of a larger cash GDP, and adds a risk premium. When the Treasury sets Bank Rate, markets expect more inflation, and if rates are held below what the economy needs, inflation feeds on itself year after year. Inflation from a higher target is assumed to be matched by pay and benefits, so it is not counted as a loss to households.</p>
        <Source s={sources("Bank of England")} />
      </Card>

      <Card title="Taxes on gains, wealth, property and spending" sub={`Change in receipts in ${YEARS[y]}, after behaviour.`}>
        {taxes.length === 0 && spends.length === 0 && <div className="muted" style={{ fontSize: 13 }}>No change. Use the levers under 'Taxes on gains, wealth, property and spending'.</div>}
        {taxes.map((x) => <Row key={x.label} l={x.label} v={bn(x.v)} />)}
        {spends.length > 0 && <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>Spending</div>}
        {spends.map((x) => <Row key={x.label} l={x.label} v={bn(x.v)} />)}
        <Row l="Taxable wealth moved abroad or out of reach" v={`£${f0(path(R, "fin_wealthGone", y))}bn`} />
        <p className="muted" style={{ fontSize: 12 }}>Capital gains, inheritance tax, thresholds, the second-homes surcharge and the duties start from HMRC's ready reckoner, which already counts people changing what they do. Bigger changes follow the shape it implies: the capital gains yield peaks within a few points, stamp duty peaks when rates are about 75% higher, and tobacco duty raises almost nothing as smokers quit or buy smuggled tobacco. Land and wealth taxes rest on the ONS balance sheet and the Wealth Tax Commission, with the behaviour set out in Parameters.</p>
        <Source s={[...sources("Taxes on gains, wealth and property"), ...sources("Duties and health")].slice(0, 12)} />
      </Card>

      <Card title="Drinking and smoking" sub="Duties change prices, and prices change how much people drink and smoke.">
        <Row l="Adults who smoke" v={<Lv R={R} k="fin_smokers" t={y} f={f1} unit="%" />} />
        <Row l="Alcohol-specific deaths a year" v={<Lv R={R} k="fin_alcDeaths" t={y} f={f0} />} />
        <Row l="NHS and care costs of drinking and smoking" v={bn(ch(R, R0, "dSpend", "fin:health", y))} />
        <p className="muted" style={{ fontSize: 12 }}>Most deaths from smoking come decades after people start or stop, so the ten years here show only the start of the health gain.</p>
      </Card>
    </div>
  </div>;
}
