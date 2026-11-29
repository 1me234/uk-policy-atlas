// Migration: net migration, visas by route, sector and occupation, who comes and where they live, and a model of
import { FreeRange } from "../sim/FreeRange";
// cutting or expanding visa routes that runs through the whole UK system model.
import React, { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { COLORS, fmt, useData } from "../lib";
import { buildBaseline, Levers, leverText, Result, simulate, YEARS, ZERO } from "../sim/engine";
import { ROUTES, VISA_LEVERS, VisaLevers, VISA_ZERO } from "../sim/migration";
import { defaultParams } from "../sim/params";
import { titleCase, visaBreakdown } from "../sim/visaPeople";
import { Card, Loading, Source, Stat, Table } from "../ui";
import { scenarioLink } from "./Simulate";

const LAST = <T,>(a: T[]) => a[a.length - 1];
const k = (v: number) => `${v < 0 ? "−" : ""}${fmt.n(Math.abs(v) / 1000, 0)}k`;
const sg = (v: number, dp = 0) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmt.n(Math.abs(v), dp)}`;
const short = (p: string) => p.replace("Year ending ", "YE ").replace("September", "Sep").replace("June", "Jun");

// ---------- The numbers ----------
export function VisaNumbers({ V }: { V: any }) {
  const L = V.ltim, t1 = L.by_nationality, t4 = L.non_eu_reason;
  const col = (t: any, c: string) => t.cols.indexOf(c);
  const series = (t: any, flow: string, cols: Record<string, string>) => t.rows.filter((r: any[]) => r[0] === flow).map((r: any[]) => ({ p: r[1].replace(/ [PR ]+$/, ""), ...Object.fromEntries(Object.entries(cols).map(([kk, c]) => [kk, r[col(t, c)]])) }));
  const nm = series(t1, "Net migration", { all: "All Nationalities", brit: "British", eu: "EU+", noneu: "Non-EU+" });
  const im = series(t1, "Immigration", { all: "All Nationalities" }), em = series(t1, "Emigration", { all: "All Nationalities" });
  const last = LAST(nm) as any;
  const reasons = series(t4, "Net migration", { wm: "Work: Main applicant", wd: "Work: Dependant", sm: "Study: Main applicant", sd: "Study: Dependant", fam: "Family", hum: "All Humanitarian", asy: "Asylum", oth: "Other" });
  const G = V.grants, gy = G.years as string[];
  const gi = gy.map((y, i) => ({ y: short(y), i })).filter(({ y }) => /^\d{4}$/.test(y) || y.startsWith("YE Sep 2026"));
  const grantRows = gi.map(({ y, i }) => ({ y, worker: G.series["Worker"][i], temp: G.series["Temporary Worker"][i], study: G.series["Sponsored study"][i], family: G.series["Family visas"][i], hum: (G.series["BN(O) visa route"][i] ?? 0) + (G.series["Ukraine Visa Schemes"][i] ?? 0) + (G.series["Refugee Family Reunion"][i] ?? 0) }));
  const AT = V.applicant_type, ay = (AT.years as string[]).map(short);
  const depRows = ay.map((y, i) => ({ y, hcM: AT.routes["Health and Care Worker"]?.["Main Applicant"][i], hcD: AT.routes["Health and Care Worker"]?.["Dependant"][i], swM: AT.routes["Skilled Worker"]?.["Main Applicant"][i], swD: AT.routes["Skilled Worker"]?.["Dependant"][i], stD: AT.routes["Student"]?.["Dependant"][i] })).filter((r) => +r.y.slice(0, 4) >= 2019 || r.y.startsWith("YE"));
  const O = V.occupation, oy = O.industry.years as string[], oi = oy.length - 1;
  const ind = Object.entries(O.industry.series as Record<string, number[]>).map(([kk, v]) => ({ k: kk, now: v[oi], prev: v[oi - 1], y2023: v[oy.indexOf("2023")] })).filter((r) => r.now + r.prev > 200);
  const major = Object.entries(O.major.series as Record<string, number[]>).map(([kk, v]) => ({ k: kk.replace(/^\d - /, ""), now: v[oi], y2023: v[oy.indexOf("2023")] })).filter((r) => r.k !== "*");
  const SL = V.study_level, sl = (SL.years as string[]).map((y, i) => ({ y: short(y), ...Object.fromEntries(Object.entries(SL.series as Record<string, number[]>).map(([kk, v]) => [kk, v[i]])) }));
  const src = V.sources;
  const g = (name: string, back = 0) => G.series[name][gy.length - 1 - back];
  return <>
    <div className="grid g4">
      <Stat v={k(last.all)} l={`Net migration, ${last.p.replace("YE", "year to")}`} d={`Peak ${k(Math.max(...nm.map((r: any) => r.all)))} in the year to ${nm.reduce((a: any, b: any) => (b.all > a.all ? b : a)).p.replace("YE ", "")}`} color="var(--c1)" />
      <Stat v={k(LAST(im as any[]).all)} l="Immigration" d={`${k(LAST(em as any[]).all)} emigrated. British net emigration ${k(-last.brit)}`} />
      <Stat v={fmt.n(g("Worker"))} l={`Worker visas, ${V.period.toLowerCase()}`} d={`${sg((g("Worker") / g("Worker", 1) - 1) * 100)}% on the year; ${fmt.n(g("Temporary Worker"))} temporary`} />
      <Stat v={fmt.n(g("Sponsored study"))} l="Study visas" d={`${sg((g("Sponsored study") / g("Sponsored study", 1) - 1) * 100)}% on the year; family ${fmt.n(g("Family visas"))}`} />
    </div>
    <div className="grid g2" style={{ marginTop: 14 }}>
      <Card title="Net migration by nationality" sub="People a year, rolling 12 months (ONS, provisional for the latest periods)" source={src[1]}>
        <ResponsiveContainer width="100%" height={260}><LineChart data={nm}><CartesianGrid vertical={false} /><XAxis dataKey="p" interval={7} tick={{ fontSize: 11 }} /><YAxis tickFormatter={(v: number) => k(v)} /><Tooltip formatter={(v: any) => fmt.n(v)} /><Legend wrapperStyle={{ fontSize: 11 }} /><ReferenceLine y={0} stroke="var(--muted)" />
          <Line dataKey="all" name="All" stroke="var(--c1)" strokeWidth={2.5} dot={false} /><Line dataKey="noneu" name="Non-EU+" stroke="var(--c2)" dot={false} /><Line dataKey="eu" name="EU+" stroke="var(--c3)" dot={false} /><Line dataKey="brit" name="British" stroke="var(--c4)" dot={false} /></LineChart></ResponsiveContainer>
        <p className="muted" style={{ fontSize: 12.5 }}>Net migration peaked at over 900,000 in 2023 after the 2021 points-based system, the Health and Care visa and the Ukraine and Hong Kong schemes. It has fallen since the dependant bans of 2024 and the 2025 rule changes, and British and EU citizens are leaving in larger numbers than they arrive.</p>
      </Card>
      <Card title="Non-EU+ net migration by reason" sub="People a year, rolling 12 months" source={src[1]}>
        <ResponsiveContainer width="100%" height={260}><AreaChart data={reasons}><CartesianGrid vertical={false} /><XAxis dataKey="p" interval={2} tick={{ fontSize: 11 }} /><YAxis tickFormatter={(v: number) => k(v)} /><Tooltip formatter={(v: any) => fmt.n(v)} /><Legend wrapperStyle={{ fontSize: 11 }} />
          {[["wm", "Work, main"], ["wd", "Work, dependants"], ["sm", "Study, main"], ["sd", "Study, dependants"], ["fam", "Family"], ["hum", "Humanitarian"], ["asy", "Asylum"], ["oth", "Other"]].map(([kk, l], i) => <Area key={kk} dataKey={kk} name={l} stackId="1" stroke={COLORS[i]} fill={COLORS[i]} fillOpacity={0.7} />)}</AreaChart></ResponsiveContainer>
      </Card>
      <Card title="Visas granted by route" sub="Entry clearance visas a year (calendar years, then the latest 12 months)" source={src[0]}>
        <ResponsiveContainer width="100%" height={260}><BarChart data={grantRows}><CartesianGrid vertical={false} /><XAxis dataKey="y" tick={{ fontSize: 11 }} /><YAxis tickFormatter={(v: number) => k(v)} /><Tooltip formatter={(v: any) => fmt.n(v)} /><Legend wrapperStyle={{ fontSize: 11 }} />
          {[["worker", "Skilled and health workers"], ["temp", "Temporary workers"], ["study", "Students"], ["family", "Family"], ["hum", "Hong Kong, Ukraine, refugee family"]].map(([kk, l], i) => <Bar key={kk} dataKey={kk} name={l} stackId="1" fill={COLORS[i]} />)}</BarChart></ResponsiveContainer>
      </Card>
      <Card title="Main applicants and dependants" sub="Health and Care and Skilled Worker visas; student dependants" source={src[0]}>
        <ResponsiveContainer width="100%" height={260}><BarChart data={depRows}><CartesianGrid vertical={false} /><XAxis dataKey="y" tick={{ fontSize: 11 }} /><YAxis tickFormatter={(v: number) => k(v)} /><Tooltip formatter={(v: any) => fmt.n(v)} /><Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="hcM" name="Health and Care, workers" stackId="h" fill="var(--c1)" /><Bar dataKey="hcD" name="Health and Care, dependants" stackId="h" fill="var(--c1)" fillOpacity={0.45} />
          <Bar dataKey="swM" name="Skilled Worker, workers" stackId="s" fill="var(--c2)" /><Bar dataKey="swD" name="Skilled Worker, dependants" stackId="s" fill="var(--c2)" fillOpacity={0.45} />
          <Bar dataKey="stD" name="Student dependants" fill="var(--c4)" /></BarChart></ResponsiveContainer>
        <p className="muted" style={{ fontSize: 12.5 }}>In 2023 the Health and Care visa brought 146,000 workers and 202,000 dependants. Care workers lost the right to bring dependants in March 2024 and the route closed to new overseas care workers in July 2025.</p>
      </Card>
    </div>

    <h2 style={{ marginTop: 26 }}>Which sectors and jobs</h2>
    <div className="grid g2">
      <Card title="Sponsored work visas by industry" sub={`Main applicants, ${V.period.toLowerCase()} against the year before and 2023`} source={src[0]}>
        <Table rows={ind} initial="now" cols={[{ k: "k", h: "Industry", v: (r) => r.k }, { k: "now", h: short(V.period), v: (r) => r.now, f: (r) => fmt.n(r.now), n: true }, { k: "prev", h: "Year before", v: (r) => r.prev, f: (r) => fmt.n(r.prev), n: true }, { k: "ch", h: "Change", v: (r) => r.now - r.prev, f: (r) => <span style={{ color: r.now < r.prev ? "var(--red)" : "var(--green)" }}>{sg(r.now - r.prev)}</span>, n: true }, { k: "y2023", h: "2023", v: (r) => r.y2023, f: (r) => fmt.n(r.y2023), n: true }]} />
        <p className="muted" style={{ fontSize: 12.5 }}>Agriculture is the seasonal worker scheme. Health and social work fell from 140,000 in 2023 to under 7,000 as care recruitment ended.</p>
      </Card>
      <Card title="Skill level of sponsored workers" sub="Main applicants by occupation major group (SOC 2020)" source={src[0]}>
        <ResponsiveContainer width="100%" height={300}><BarChart data={major} layout="vertical" margin={{ left: 10 }}><CartesianGrid horizontal={false} /><XAxis type="number" tickFormatter={(v: number) => k(v)} /><YAxis type="category" dataKey="k" width={190} tick={{ fontSize: 11 }} /><Tooltip formatter={(v: any) => fmt.n(v)} /><Legend wrapperStyle={{ fontSize: 11 }} /><Bar dataKey="y2023" name="2023" fill="var(--muted)" /><Bar dataKey="now" name={short(V.period)} fill="var(--c1)" /></BarChart></ResponsiveContainer>
      </Card>
      <Card title="The top occupations" sub={`Sponsored work visas to main applicants, ${V.period.toLowerCase()}`} source={src[0]}>
        <Table rows={V.occupation.top_units as any[]} initial="n" max={25} cols={[{ k: "o", h: "Occupation", v: (r) => r[0].replace(/^\d+ - /, ""), w: 230 }, { k: "r", h: "Main route", v: (r) => r[3].replace(/ \(previously.*\)/, "") }, { k: "n", h: "Now", v: (r) => r[1], f: (r) => fmt.n(r[1]), n: true }, { k: "p", h: "Year before", v: (r) => r[2], f: (r) => fmt.n(r[2]), n: true }]} />
      </Card>
      <Card title="International students by course level" sub="Sponsored study visas to main applicants" source={src[0]}>
        <ResponsiveContainer width="100%" height={300}><BarChart data={sl}><CartesianGrid vertical={false} /><XAxis dataKey="y" tick={{ fontSize: 11 }} /><YAxis tickFormatter={(v: number) => k(v)} /><Tooltip formatter={(v: any) => fmt.n(v)} /><Legend wrapperStyle={{ fontSize: 11 }} />
          {["Masters", "Bachelors", "Doctoral", "Below Bachelors", "Pre-sessional English"].map((kk, i) => <Bar key={kk} dataKey={kk} stackId="1" fill={COLORS[i]} />)}</BarChart></ResponsiveContainer>
        <p className="muted" style={{ fontSize: 12.5 }}>One-year master's courses drove the 2022 to 2023 surge, many with dependants, until the January 2024 ban on dependants for taught courses.</p>
      </Card>
    </div>
    <RulesTimeline />
  </>;
}

const RULES: [string, string][] = [
  ["January 2021", "Free movement ends. The points-based system applies to EU and non-EU arrivals alike; the Skilled Worker threshold falls to £25,600 and RQF 3 (A-level) jobs become eligible."],
  ["February 2022", "Care workers added to the Health and Care visa and the shortage list, with dependants allowed."],
  ["2022 to 2023", "Hong Kong BN(O) and Ukraine schemes open; net migration passes 900,000."],
  ["January 2024", "Students on taught courses can no longer bring dependants."],
  ["March 2024", "Care workers can no longer bring dependants; care providers must register with the Care Quality Commission to sponsor."],
  ["April 2024", "Skilled Worker general threshold rises from £26,200 to £38,700; the family visa minimum income rises from £18,600 to £29,000; the shortage list discount ends."],
  ["May 2025", "Immigration White Paper, Restoring control over the immigration system."],
  ["July 2025", "Skilled Worker jobs must be degree level (RQF 6) apart from a temporary shortage list; the general threshold rises to £41,700; the care worker route closes to new overseas recruits."],
  ["December 2025", "The Immigration Skills Charge rises by about a third, to £1,320 a year for large sponsors."],
  ["January 2027", "The Graduate route is cut from two years to 18 months (announced)."],
  ["2028", "A levy of £925 per international student a year on English universities (announced), and the end of in-country switching for care workers."],
  ["Proposed", "Earned settlement: the standard qualifying period for indefinite leave to remain rises from five to ten years, shorter for high earners and some public service workers, longer for people who have claimed benefits."],
];
function RulesTimeline() {
  return <Card title="How the visa rules have changed" sub="The main rule changes behind the numbers above" style={{ marginTop: 14 }} source={{ name: "Home Office, Immigration Rules statements of changes and the May 2025 Immigration White Paper", url: "https://www.gov.uk/government/collections/immigration-rules-statement-of-changes" }}>
    <div className="timeline">{RULES.map(([d, t]) => <div className="tl-item" key={d}><div className="muted" style={{ fontSize: 12 }}>{d}</div><div style={{ fontSize: 13.5 }}>{t}</div></div>)}</div>
  </Card>;
}

// ---------- Who comes and where they live ----------
export function VisaWho({ V }: { V: any }) {
  const N = V.nationalities;
  const AS = V.ltim.age_sex, groups = Object.keys(AS) as string[];
  const [grp, setGrp] = useState("Non-EU+");
  const [flow, setFlow] = useState<"Immigration" | "Emigration" | "Net migration">("Immigration");
  const T = AS[grp], rows = (T.rows as any[][]).filter((r) => r[0] === flow), lastRow = LAST(rows), cols = T.cols as string[];
  const bands = ["Under 16", "16 - 24", "25 - 34", "35 - 44", "45 - 54", "55 - 64", "65+"];
  const pyramid = bands.map((b) => ({ b, male: -(lastRow?.[cols.indexOf(`Male ${b}`)] ?? 0), female: lastRow?.[cols.indexOf(`Female ${b}`)] ?? 0 }));
  const regYear = (g: string) => { const s = V.by_region[g].series as Record<string, number[]>; return Object.entries(s).map(([kk, v]) => [kk, LAST(v)] as [string, number]); };
  const regs = [...new Set(["Work", "Study", "Family"].flatMap((g) => regYear(g).map(([kk]) => kk)))].filter((r) => r && r !== "*" && r !== "Other");
  const regRows = regs.map((r) => ({ r, ...Object.fromEntries(["Work", "Study", "Family"].map((g) => [g, regYear(g).find(([kk]) => kk === r)?.[1] ?? 0])) })).sort((a: any, b: any) => b.Work + b.Study + b.Family - (a.Work + a.Study + a.Family));
  const A = V.areas.rows as any[][];
  const regions = A.filter((r) => r[2] === "Region" || (r[2] === "Country" && ["WALES", "SCOTLAND", "NORTHERN IRELAND"].includes(r[1])));
  const las = A.filter((r) => /Unitary|District|Borough|Council Area|Local Government District|Metropolitan/.test(r[2] ?? ""));
  const src = V.sources;
  return <>
    <div className="grid g2">
      <Card title="Nationalities" sub={`Work, study and family visas granted, ${V.period.toLowerCase()}, against the year before`} source={src[0]}>
        <Table rows={N.rows as any[]} initial="tot" max={30} cols={[
          { k: "n", h: "Nationality", v: (r) => r[0], w: 150 }, { k: "reg", h: "Region", v: (r) => r[1] },
          { k: "tot", h: "Total", v: (r) => r[2] + r[4] + r[6], f: (r) => fmt.n(r[2] + r[4] + r[6]), n: true },
          { k: "w", h: "Work", v: (r) => r[2], f: (r) => <span title={`Year before ${fmt.n(r[3])}`}>{fmt.n(r[2])}</span>, n: true },
          { k: "s", h: "Study", v: (r) => r[4], f: (r) => <span title={`Year before ${fmt.n(r[5])}`}>{fmt.n(r[4])}</span>, n: true },
          { k: "f", h: "Family", v: (r) => r[6], f: (r) => <span title={`Year before ${fmt.n(r[7])}`}>{fmt.n(r[6])}</span>, n: true },
          { k: "ch", h: "Change", v: (r) => (r[2] + r[4] + r[6]) / Math.max(1, r[3] + r[5] + r[7]) - 1, f: (r) => { const c = ((r[2] + r[4] + r[6]) / Math.max(1, r[3] + r[5] + r[7]) - 1) * 100; return <span style={{ color: c < 0 ? "var(--red)" : "var(--green)" }}>{sg(c)}%</span>; }, n: true }]} />
      </Card>
      <Card title="World region of origin" sub={`Visas granted by route, ${V.period.toLowerCase()}`} source={src[0]}>
        <ResponsiveContainer width="100%" height={420}><BarChart data={regRows} layout="vertical" margin={{ left: 10 }}><CartesianGrid horizontal={false} /><XAxis type="number" tickFormatter={(v: number) => k(v)} /><YAxis type="category" dataKey="r" width={150} interval={0} tick={{ fontSize: 11 }} /><Tooltip formatter={(v: any) => fmt.n(v)} /><Legend wrapperStyle={{ fontSize: 11 }} />
          {["Work", "Study", "Family"].map((g, i) => <Bar key={g} dataKey={g} stackId="1" fill={COLORS[i]} />)}</BarChart></ResponsiveContainer>
      </Card>
      <Card title="Age and sex" sub={<span>ONS estimates, {lastRow?.[1]}. <select value={grp} onChange={(e) => setGrp(e.target.value)}>{groups.map((g) => <option key={g}>{g}</option>)}</select> <select value={flow} onChange={(e) => setFlow(e.target.value as any)}>{["Immigration", "Emigration", "Net migration"].map((g) => <option key={g}>{g}</option>)}</select></span>} source={src[1]}>
        <ResponsiveContainer width="100%" height={280}><BarChart data={pyramid} layout="vertical" stackOffset="sign"><CartesianGrid horizontal={false} /><XAxis type="number" tickFormatter={(v: number) => k(Math.abs(v))} /><YAxis type="category" dataKey="b" width={70} /><Tooltip formatter={(v: any) => fmt.n(Math.abs(v))} /><Legend wrapperStyle={{ fontSize: 11 }} /><ReferenceLine x={0} stroke="var(--muted)" />
          <Bar dataKey="male" name="Men and boys" stackId="1" fill="var(--c2)" /><Bar dataKey="female" name="Women and girls" stackId="1" fill="var(--c5)" /></BarChart></ResponsiveContainer>
        <p className="muted" style={{ fontSize: 12.5 }}>Most migrants arrive aged 16 to 34. Students and young workers who leave after a few years make emigration young too, so net migration adds mainly to the working-age population and to children, and very little to the number of pensioners.</p>
      </Card>
      <Card title="Where people arrive" sub={`International migration by nation and region, ${V.areas.period}`} source={src[2]}>
        <table><thead><tr><th>Nation or region</th><th className="n">Arrived</th><th className="n">Left</th><th className="n">Net</th><th className="n">Arrivals per 1,000 residents</th></tr></thead><tbody>
          {regions.sort((a, b) => b[4] - a[4]).map((r) => <tr key={r[0]}><td>{titleCase(r[1])}</td><td className="n">{fmt.n(r[4])}</td><td className="n">{fmt.n(r[5])}</td><td className="n">{fmt.n(r[6])}</td><td className="n">{fmt.n((r[4] / r[3]) * 1000, 1)}</td></tr>)}
        </tbody></table>
      </Card>
    </div>
    <Card title="Local areas" sub={`International arrivals per 1,000 residents, ${V.areas.period}. University towns and cities rank high because students count as migrants.`} style={{ marginTop: 14 }} source={src[2]}>
      <Table rows={las} initial="rate" max={40} cols={[{ k: "n", h: "Area", v: (r) => r[1], w: 200 }, { k: "g", h: "Type", v: (r) => r[2] }, { k: "pop", h: "Residents", v: (r) => r[3], f: (r) => fmt.n(r[3]), n: true }, { k: "in", h: "Arrived", v: (r) => r[4], f: (r) => fmt.n(r[4]), n: true }, { k: "net", h: "Net", v: (r) => r[6], f: (r) => fmt.n(r[6]), n: true }, { k: "rate", h: "Per 1,000", v: (r) => r[4] / r[3] * 1000, f: (r) => fmt.n(r[4] / r[3] * 1000, 1), n: true }]} />
      <div className="muted" style={{ fontSize: 12 }}>Asylum seekers in Home Office accommodation by area are on the Asylum and borders tab.</div>
    </Card>
  </>;
}

// ---------- Model visa changes ----------
const PRESETS_V: { name: string; note: string; levers: Partial<VisaLevers> }[] = [
  { name: "Deep cuts", note: "Threshold £10k higher, no work dependants, a third fewer students, Graduate route abolished, family income at £38,700.", levers: { visaSalary: 10, visaWorkDeps: -100, visaStudents: -35, visaGraduate: 2, visaFamilyIncome: 10 } },
  { name: "Reopen care recruitment", note: "Overseas care workers return without dependants; the NHS recruits 3,000 more doctors and nurses a year.", levers: { visaCare: 1, visaNhsRecruit: 3 } },
  { name: "Back to 2023 rules", note: "RQF 3 jobs, care workers with dependants, two-year Graduate route, threshold £15k lower.", levers: { visaRqf: 1, visaCare: 2, visaGraduate: 1, visaSalary: -15, visaFamilyIncome: -10 } },
  { name: "Students and graduates", note: "Promote UK universities abroad (+25% students) and restore the two-year Graduate route.", levers: { visaStudents: 25, visaGraduate: 1 } },
  { name: "Raise money from visas", note: "Health surcharge up £500 a year and a £2,000 extra student levy.", levers: { visaIHS: 0.5, visaLevy: 2 } },
];

export function VisaModel() {
  const d = useData("fiscal", "spending", "nhs_performance", "welfare", "civil_service", "councils", "sim_params", "major_projects", "visas");
  const [L, setL] = useState<VisaLevers & { start: number }>({ ...VISA_ZERO, start: 1 });
  const [yr, setYr] = useState(YEARS.length - 1);
  const P = useMemo(defaultParams, []);
  const B = useMemo(() => d && buildBaseline(...(d.slice(0, 8) as [any, any, any, any, any, any, any, any])), [d]);
  const base = useMemo(() => B && simulate(B, ZERO, P), [B]);
  const R = useMemo(() => B && simulate(B, { ...ZERO, ...L } as Levers, P), [B, L]);
  if (!d || !B || !R || !base) return <Loading />;
  const V = d[8] as any;
  const set = (kk: keyof VisaLevers, v: number) => setL((x) => ({ ...x, [kk]: v }));
  const dsc = (lab: string, t = yr) => { const a = R.scores.find((s) => s.label.startsWith(lab)), z = base.scores.find((s) => s.label.startsWith(lab)); return a && z ? { v: a.scen - z.scen, unit: a.unit, hib: a.higherIsBetter, base: z.scen } : null; };
  const S = R.S as any, SB = base.S as any;
  const dy = (key: string, t = yr) => (S[key]?.[t] ?? 0) - (SB[key]?.[t] ?? 0);
  const byRoute = YEARS.map((y, t) => ({ y, ...Object.fromEntries(ROUTES.map((r) => [r.id, dy(`visaRes_${r.id}`, t)])) }));
  const fiscal = YEARS.map((y, t) => {
    const g = (arr: Result["dReceipts"], id: string) => (arr.find((c) => c.id === id)?.v[t] ?? 0) - (0);
    const rec = ["visaTax", "visaIndirect", "visaFees", "visaLevy"].reduce((s, id) => s + g(R.dReceipts, id), 0);
    const sp = ["visaServices", "visaRecruit"].reduce((s, id) => s + g(R.dSpend, id), 0);
    return { y, rec, sp, other: -(R.psnb[t] - base.psnb[t]) - (rec - sp), total: -(R.psnb[t] - base.psnb[t]) };
  });
  const gdpRows = YEARS.map((y, t) => ({ y, gdp: R.gdpPct[t] - base.gdpPct[t], perHead: (R.gdpPct[t] - base.gdpPct[t]) - ((R.S.residents[t] - base.S.residents[t]) / 69500) * 100 }));
  const br = visaBreakdown(V, R, yr, base);
  const lines = [...R.dReceipts.filter((c) => c.id.startsWith("visa")).map((c) => ({ l: c.label, kind: "Receipts", v: c.v[yr] })), ...R.dSpend.filter((c) => c.id.startsWith("visa")).map((c) => ({ l: c.label, kind: "Spending", v: -c.v[yr] }))];
  const sectors: [string, string][] = [["Adult social care vacancies", "k"], ["Beds held by delayed discharges", ""], ["NHS waiting list", "m"], ["Overseas doctors and nurses (extra)", "k"], ["International student fee income", "£bn"], ["Universities forecasting a deficit", "%"], ["Seasonal farm workers (extra)", "k"], ["Hospitality workers on visas (extra)", "k"], ["Rents and house prices from population change", "%"], ["Employment", "k"]];
  const fmtV = (v: number, unit: string) => unit === "£bn" ? `${v < 0 ? "−" : "+"}£${Math.abs(v).toFixed(2)}bn` : unit === "m" ? `${sg(v, 2)}m` : unit === "%" || unit.startsWith("%") ? `${sg(v, 1)}%` : unit.startsWith("k") ? `${sg(v, 0)}k` : sg(v, 0);
  const Bar2 = ({ m, title }: { m: [string, number][]; title: string }) => { const mx = Math.max(1e-9, ...m.map(([, v]) => Math.abs(v))); return <div><h4 style={{ margin: "6px 0 4px" }}>{title}</h4>{m.slice(0, 10).map(([kk, v]) => <div key={kk} className="controls" style={{ margin: "1px 0", fontSize: 12.5, flexWrap: "nowrap", gap: 6 }}><span style={{ width: 170, flex: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={kk}>{titleCase(kk)}</span><span style={{ flex: 1, background: "var(--soft)", height: 10, position: "relative" }}><span style={{ position: "absolute", left: v < 0 ? `${50 - (Math.abs(v) / mx) * 50}%` : "50%", width: `${(Math.abs(v) / mx) * 50}%`, top: 0, bottom: 0, background: v < 0 ? "var(--c4)" : "var(--c1)" }} /></span><b style={{ width: 54, textAlign: "right" }}>{sg(v, Math.abs(v) < 10 ? 1 : 0)}k</b></div>)}</div>; };
  const scen = { name: "Visa changes", levers: { ...ZERO, ...L } as Levers, params: {} };
  const anyOn = VISA_LEVERS.some((l) => (L as any)[l.k]);
  return <div className="sim" style={{ display: "grid", gridTemplateColumns: "minmax(260px, 320px) 1fr", gap: 16, alignItems: "start" }}>
    <aside className="card">
      <div className="controls" style={{ marginTop: 0 }}>
        <select value="" onChange={(e) => { const p = PRESETS_V[+e.target.value]; if (p) setL({ ...VISA_ZERO, start: L.start, ...p.levers }); }}><option value="">Load a preset…</option>{PRESETS_V.map((p, i) => <option key={i} value={i} title={p.note}>{p.name}</option>)}</select>
        <button className="seg" onClick={() => setL({ ...VISA_ZERO, start: L.start })}>Reset</button>
      </div>
      <label className="muted" style={{ fontSize: 12.5 }}>Changes start in <select value={L.start} onChange={(e) => setL((x) => ({ ...x, start: +e.target.value }))}>{YEARS.map((y, i) => <option key={y} value={i}>{y}</option>)}</select></label>
      {VISA_LEVERS.map((l) => { const v = (L as any)[l.k] as number; return <div key={l.k} className={`lever ${v ? "on" : ""}`} title={l.help}>
        {l.opts ? <><div className="lever-head"><span>{l.label}</span></div>
          <select value={v} onChange={(e) => set(l.k as keyof VisaLevers, +e.target.value)} aria-label={l.label} style={{ width: "100%", marginTop: 4 }}>{l.opts.map((o, i) => <option key={i} value={i}>{o}</option>)}</select></>
        : <><div className="lever-head"><span>{l.label}</span><span className="lever-v">{leverText(l, v)}</span></div>
          <FreeRange min={l.min} max={l.max} step={l.step} value={v} onChange={(x) => set(l.k as keyof VisaLevers, x)} onReset={() => set(l.k as keyof VisaLevers, 0)} label={l.label} /></>}
        {l.help && <div className="muted lever-help">{l.help}</div>}
      </div>; })}
      <div className="controls"><a className="seg" href={scenarioLink(scen)}>Open in the full simulator</a><a className="seg" href="#/sandbox">Use in the sandbox</a></div>
      <div className="muted" style={{ fontSize: 12 }}>These levers are also in the simulator and the sandbox under '{VISA_LEVERS[0].group}', where they combine with tax, spending, asylum and law. Every assumption is on the simulator's Parameters tab under 'Visas'.</div>
    </aside>
    <div>
      {!anyOn && <div className="flag gap">Move a lever or load a preset. Each change applies to new visa applicants from the start year; people already here keep their visas.</div>}
      <div className="controls"><label className="muted">Show effects in <select value={yr} onChange={(e) => setYr(+e.target.value)}>{YEARS.map((y, i) => <option key={y} value={i}>{y}</option>)}</select></label></div>
      <div className="grid g4">
        <Stat v={`${sg(dy("visaResidents"), 0)}k`} l="Residents on visas" d={`${sg(dy("visaChildren"), 0)}k of them children; net migration ${sg(dy("visaNetMig"), 0)}k that year`} />
        <Stat v={`${sg(dy("visaWorkersNet"), 0)}k`} l="People in work" d={`after ${Math.round(P.v_displace * 100)}% of jobs go to people already here`} />
        <Stat v={`${sg(R.gdpPct[yr] - base.gdpPct[yr], 2)}%`} l="GDP" d={`per person ${sg(gdpRows[yr].perHead, 2)}%`} />
        <Stat v={`${fiscal[yr].total >= 0 ? "+" : "−"}£${Math.abs(fiscal[yr].total).toFixed(1)}bn`} l="Public finances (lower borrowing is +)" d="includes knock-ons through growth and debt interest" color={fiscal[yr].total >= 0 ? "var(--green)" : "var(--red)"} />
      </div>
      <div className="grid g2" style={{ marginTop: 14 }}>
        <Card title="Change in residents by route" sub="Thousands, against current policy">
          <ResponsiveContainer width="100%" height={250}><AreaChart data={byRoute}><CartesianGrid vertical={false} /><XAxis dataKey="y" tick={{ fontSize: 11 }} /><YAxis /><Tooltip formatter={(v: any) => `${fmt.n(v, 1)}k`} /><Legend wrapperStyle={{ fontSize: 10.5 }} /><ReferenceLine y={0} stroke="var(--muted)" />
            {ROUTES.map((r, i) => <Area key={r.id} dataKey={r.id} name={r.label} stackId="1" stroke={COLORS[i % 8]} fill={COLORS[i % 8]} fillOpacity={0.7} />)}</AreaChart></ResponsiveContainer>
        </Card>
        <Card title="Public finances" sub="£bn a year; + means lower borrowing">
          <ResponsiveContainer width="100%" height={250}><BarChart data={fiscal} stackOffset="sign"><CartesianGrid vertical={false} /><XAxis dataKey="y" tick={{ fontSize: 11 }} /><YAxis /><Tooltip formatter={(v: any) => `£${(+v).toFixed(2)}bn`} /><Legend wrapperStyle={{ fontSize: 11 }} /><ReferenceLine y={0} stroke="var(--muted)" />
            <Bar dataKey="rec" name="Taxes and fees paid" stackId="1" fill="var(--c1)" /><Bar dataKey={(r: any) => -r.sp} name="Public services used" stackId="1" fill="var(--c4)" /><Bar dataKey="other" name="Growth, exports and debt interest" stackId="1" fill="var(--c3)" /></BarChart></ResponsiveContainer>
        </Card>
        <Card title="Economy" sub="% change against current policy">
          <ResponsiveContainer width="100%" height={220}><LineChart data={gdpRows}><CartesianGrid vertical={false} /><XAxis dataKey="y" tick={{ fontSize: 11 }} /><YAxis tickFormatter={(v: number) => v.toFixed(2)} /><Tooltip formatter={(v: any) => `${(+v).toFixed(2)}%`} /><Legend wrapperStyle={{ fontSize: 11 }} /><ReferenceLine y={0} stroke="var(--muted)" />
            <Line dataKey="gdp" name="GDP" stroke="var(--c1)" strokeWidth={2} dot={false} /><Line dataKey="perHead" name="GDP per person" stroke="var(--c2)" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer>
          <p className="muted" style={{ fontSize: 12.5 }}>More workers raise total GDP. GDP per person rises only if the extra people earn and produce more than the average resident; low-paid routes and dependants lower it, high-paid routes raise it.</p>
        </Card>
        <Card title={`Budget lines, ${YEARS[yr]}`} sub="£bn; + improves the public finances">
          <table><tbody>{lines.map((x) => <tr key={x.l}><td>{x.l} <span className="muted">({x.kind === "Receipts" ? "income" : "spending"})</span></td><td className="n"><b style={{ color: Math.abs(x.v) < 0.005 ? undefined : x.v > 0 ? "var(--green)" : "var(--red)" }}>{x.v >= 0 ? "+" : "−"}£{Math.abs(x.v).toFixed(2)}bn</b></td></tr>)}
            <tr><td>Growth, education exports and debt interest</td><td className="n"><b>{fiscal[yr].other >= 0 ? "+" : "−"}£{Math.abs(fiscal[yr].other).toFixed(2)}bn</b></td></tr>
            <tr><td><b>Total effect on borrowing</b></td><td className="n"><b style={{ color: fiscal[yr].total >= 0 ? "var(--green)" : "var(--red)" }}>{fiscal[yr].total >= 0 ? "+" : "−"}£{Math.abs(fiscal[yr].total).toFixed(2)}bn</b></td></tr></tbody></table>
        </Card>
      </div>
      <Card title={`Sectors and services, ${YEARS[YEARS.length - 1]}`} sub="Against current policy" style={{ marginTop: 14 }}>
        <div className="grid g2" style={{ gap: 6 }}>{sectors.map(([lab]) => { const x = dsc(lab); if (!x) return null; const good = x.hib == null || Math.abs(x.v) < 1e-6 ? null : (x.v > 0) === x.hib; return <div key={lab} className="controls" style={{ margin: 0, justifyContent: "space-between", fontSize: 13 }}><span className="muted">{lab}</span><b style={{ color: good == null ? undefined : good ? "var(--green)" : "var(--red)" }}>{Math.abs(x.v) < 1e-6 ? "–" : fmtV(x.v, x.unit)}</b></div>; })}</div>
        <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>Care workers free hospital beds while there are vacancies to fill, which shortens waiting lists. Overseas doctors and nurses raise NHS treatment capacity. Students' fees are university income and count as exports.</div>
      </Card>
      <Card title={`Who the change affects, ${YEARS[yr]}`} sub={`Thousands of people more (+) or fewer (−) than under current policy: ${sg(br.total, 0)}k in all`} style={{ marginTop: 14 }} source={[V.sources[0], V.sources[1]]}>
        {Math.abs(br.total) < 0.05 ? <div className="muted">No change yet.</div> : <div className="grid g2" style={{ gap: 14 }}>
          <Bar2 m={br.route.filter(([, v]) => Math.abs(v) > 0.05)} title="By visa route" />
          <Bar2 m={br.nationality} title="By nationality" />
          <Bar2 m={br.region} title="By world region" />
          <Bar2 m={br.age} title="By age" />
          <Bar2 m={br.sex} title="By sex" />
          <Bar2 m={br.skill} title="By skill level" />
          <Bar2 m={br.place} title="Where in the UK" />
        </div>}
        <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>Nationality and world region follow each route's mix of grants in {V.period.toLowerCase()}. Age, sex and skill follow route profiles set to match the ONS estimates by age and sex. Places follow where international migrants arrived in mid-2024 to mid-2025. These are shares applied to the modelled totals, not separate forecasts.</div>
      </Card>
    </div>
  </div>;
}
