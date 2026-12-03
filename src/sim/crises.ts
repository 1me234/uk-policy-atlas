// Problems your policies cause, and what you can do about them. Each year the campaign checks the state of the
// country (with the policy in force carried on) for trouble: backlogs, full prisons, councils going bust, market
// jitters, protests, reorganisations that stumble, services you stopped. Each problem comes with responses. A
// response is a set of lever moves, some temporary, that feed back into the model like any other policy.
// Thresholds and response sizes are game mechanics chosen for the atlas, not forecasts.
import { assess, Baseline, Levers, NumKey, Result, YEARS, ZERO } from "./engine";
import type { Turn } from "./campaign";
import { FnData, FUNCTIONS, MogOp, mogState } from "./mog";

export type Move = { k: NumKey; v: number; years?: number };
export type Option = { id: string; label: string; text: string; moves: Move[]; restore?: string };
export type Crisis = { id: string; t: number; area: string; title: string; text: string; options: Option[] };
export type Response = { t: number; crisis: string; choice: string; label: string; moves: Move[] };

const IGNORE = (text: string): Option => ({ id: "ignore", label: "Hold your course", text, moves: [] });

/** The problems facing the government in year t. `R` is the plan in force carried on; `dem` is democratic standing. */
export function crisesAt(B: Baseline, R: Result, t: number, ctx: { mog?: MogOp[]; fd?: FnData | null; dem?: number; done: Response[] }): Crisis[] {
  const out: Crisis[] = [];
  const y = Math.min(t + 1, YEARS.length - 1); // look a year ahead: problems are visible before they peak
  const s = assess(B, R, y).scores, sc = (l: string) => s.find((x) => x.label.startsWith(l))!;
  const handled = (id: string) => ctx.done.some((r) => r.crisis === id && t - r.t < 3); // a response holds for three years
  const push = (c: Omit<Crisis, "t">) => { if (!handled(c.id)) out.push({ ...c, t }); };

  // Reorganisations that are biting this year or last
  for (const o of (ctx.mog ?? []).filter((o) => (o.op === "move" || (o.op === "abolish" && o.into)) && (o.t === t || o.t === t - 1))) {
    const fns = o.op === "move" ? [o.fn] : o.op === "abolish" ? mogState((ctx.mog ?? []).filter((x) => x !== o && x.t <= o.t), o.t).depts.find((d) => d.id === o.dept)?.fns ?? [] : [];
    const f = FUNCTIONS.find((x) => fns.includes(x.id) && x.lever);
    if (!f) continue;
    const bn = ctx.fd?.[f.id]?.bn ?? 1, cost = 0.025 * bn;
    push({ id: `mog-${o.op}-${(o as any).fn ?? (o as any).dept}-${o.t}`, area: "Machinery of government", title: `${f.label}: the reorganisation is biting`,
      text: `Staff are leaving, IT systems don't talk to each other and decisions are stalling after the move. Output is about 5% down this year and recovers over two.`,
      options: [
        { id: "transition", label: "Fund a transition team", text: `About £${(cost * 1000).toFixed(0)}m a year for two years for interim managers, IT integration and retention payments. Restores half the lost output.`, moves: [{ k: f.lever!, v: f.pct ? 2.5 * f.share : cost, years: 2 }] },
        { id: "pause", label: "Slow the timetable", text: "Phase the move over longer. Less disruption now, but the savings arrive later: a year of extra running costs (£30m).", moves: [{ k: "otherDept", v: 0.03, years: 1 }] },
        IGNORE("Accept the dip and let the department settle."),
      ] });
  }
  // Functions you stopped
  for (const o of (ctx.mog ?? []).filter((o) => o.op === "end" && (o.t === t || o.t === t - 1))) {
    const f = FUNCTIONS.find((x) => x.id === (o as any).fn)!;
    push({ id: `end-${f.id}-${o.t}`, area: "Public reaction", title: `Backlash over ending ${f.label.toLowerCase()}`,
      text: `Those who relied on it, the bodies that delivered it and opposition parties are campaigning against the decision. Select committees have called the permanent secretary.`,
      options: [
        { id: "restore", label: "Reverse the decision", text: "Bring the function back next year, in the department it came from. The savings go.", moves: [], restore: f.id },
        { id: "transition", label: "Fund a wind-down", text: "Transitional support for those affected: £300m a year for two years.", moves: [{ k: "otherDept", v: 0.3, years: 2 }] },
        IGNORE("Stand firm. The saving stays; so does the criticism."),
      ] });
  }
  // NHS waiting list rising above where it would have been
  const wl = sc("NHS waiting list"); if (wl.scen - wl.base > 0.15) push({ id: "nhs-backlog", area: "Health", title: "NHS waiting list climbing",
    text: `The waiting list is heading for ${wl.scen.toFixed(2)}m by ${YEARS[y]}, ${((wl.scen - wl.base) * 1000).toFixed(0)}k more than it would have been.`,
    options: [
      { id: "recovery", label: "Elective recovery fund", text: "£2bn a year for three years for extra theatre sessions and independent sector capacity.", moves: [{ k: "nhs", v: 2, years: 3 }] },
      { id: "productivity", label: "Productivity drive", text: "Invest £0.5bn a year in IT and community diagnostic centres for extra productivity growth of 0.5pp a year.", moves: [{ k: "nhsProductivity", v: 0.5, years: 3 }, { k: "capital", v: 0.5, years: 3 }] },
      { id: "care", label: "Free up beds through social care", text: "£1bn a year for two years for care packages so people fit to leave hospital can go home.", moves: [{ k: "socialCare", v: 1, years: 2 }] },
      IGNORE("Let the list grow."),
    ] });
  // Prisons full
  const pr = sc("Prison places spare"); if (pr.scen < 0.5) push({ id: "prisons-full", area: "Justice", title: "Prisons are full",
    text: pr.scen < 0 ? `Prisons will be ${Math.round(-pr.scen * 1000).toLocaleString()} places short by ${YEARS[y]}. Courts are told to delay sentencing and police cells fill up.` : `Only ${Math.round(pr.scen * 1000).toLocaleString()} spare places left by ${YEARS[y]}. Courts are told to delay sentencing and police cells fill up.`,
    options: [
      { id: "release", label: "Emergency early release", text: "Release some prisoners earlier (40% of the sentence instead of 50%) for two years.", moves: [{ k: "sentencingPct", v: 5, years: 2 }] },
      { id: "build", label: "Emergency building", text: "£1.5bn a year for three years for rapid-build cells, which open after three years.", moves: [{ k: "prisonCapital", v: 1.5, years: 3 }] },
      { id: "both", label: "Both, smaller", text: "Early release for a year while building more.", moves: [{ k: "sentencingPct", v: 3, years: 1 }, { k: "prisonCapital", v: 1, years: 3 }] },
      IGNORE("Do nothing: trials and sentencing back up."),
    ] });
  // Councils going bust
  const res = sc("Usable reserves"); if (res.scen < 3) push({ id: "councils-bust", area: "Councils", title: "Councils running out of money",
    text: `Councils' usable reserves fall to £${res.scen.toFixed(1)}bn by ${YEARS[y]}. More will issue section 114 notices and cut services to the legal minimum.`,
    options: [
      { id: "grant", label: "Emergency grant", text: "£2.5bn a year for two years in extra core grant.", moves: [{ k: "councils", v: 2.5, years: 2 }] },
      { id: "ctax", label: "Let them raise council tax", text: "Allow 3 points more than the referendum limit each year, for good.", moves: [{ k: "councilTaxPp", v: 3 }] },
      { id: "send", label: "Take SEND deficits off their books", text: "£3bn a year for two years to clear high-needs deficits, the biggest single pressure.", moves: [{ k: "highNeeds", v: 3, years: 2 }] },
      IGNORE("Let failing councils fail."),
    ] });
  // Markets
  if (!R.rules.stability.met && R.psndPct[y] - (B.psnd[y] / B.gdp[y]) * 100 > 2) push({ id: "markets", area: "Public finances", title: "Markets doubt your plan",
    text: `Borrowing breaks the stability rule and debt is ${(R.psndPct[y] - (B.psnd[y] / B.gdp[y]) * 100).toFixed(1)} points above the baseline. The OBR and gilt investors want a credible plan.`,
    options: [
      { id: "tax", label: "Raise taxes", text: "1p on the basic rate and 1 point on employer NICs.", moves: [{ k: "basicRate", v: 1 }, { k: "employerNics", v: 1 }] },
      { id: "cuts", label: "Spending review cuts", text: "£8bn a year off unprotected departments.", moves: [{ k: "otherDept", v: -8 }] },
      { id: "rules", label: "Commission an OBR review and new fiscal rules", text: "Buys time, but investors charge more: gilt yields up 0.5pp for two years.", moves: [{ k: "giltShock", v: 0.5, years: 2 }] },
      IGNORE("Hold your nerve."),
    ] });
  // Child poverty rising
  const cp = sc("Children in relative poverty"); if (cp.scen - cp.base > 0.05) push({ id: "child-poverty", area: "Poverty", title: "Child poverty rising",
    text: `${((cp.scen - cp.base) * 1000).toFixed(0)}k more children in relative poverty by ${YEARS[y]} than on the path you inherited.`,
    options: [
      { id: "uc", label: "Raise the Universal Credit standard allowance by 5%", text: "Permanent.", moves: [{ k: "ucStandardPct", v: 5 }] },
      { id: "childcare", label: "Expand funded childcare", text: "£1.5bn a year, so more parents can work.", moves: [{ k: "earlyYears", v: 1.5 }] },
      IGNORE("Accept it."),
    ] });
  // Unemployment
  const em = sc("Employment"); if (em.scen < -100) push({ id: "jobs", area: "Economy", title: "Unemployment rising",
    text: `Employment is heading ${(-em.scen).toFixed(0)}k below the path you inherited.`,
    options: [
      { id: "invest", label: "Bring forward investment", text: "£10bn of capital projects over two years.", moves: [{ k: "capital", v: 5, years: 2 }] },
      { id: "nics", label: "Cut employer NICs by 1 point", text: "Makes hiring cheaper, for good.", moves: [{ k: "employerNics", v: -1 }] },
      IGNORE("Let the labour market adjust."),
    ] });
  // Asylum hotels
  const ah = sc("Of whom in hotels"); if (ah.scen > 20 && ah.scen - ah.base > -1) push({ id: "hotels", area: "Asylum", title: "Asylum hotels still full",
    text: `About ${ah.scen.toFixed(0)}k people are housed in hotels by ${YEARS[y]}, at around £145 a night each.`,
    options: [
      { id: "casework", label: "Clear the backlog faster", text: "2,000 more caseworkers.", moves: [{ k: "asyCaseworkers", v: 2 }] },
      { id: "dispersal", label: "Move people to cheaper housing", text: "15,000 new dispersal places.", moves: [{ k: "dispersalPlaces", v: 15 }] },
      IGNORE("Leave it."),
    ] });
  // Protest when democracy is low
  if ((ctx.dem ?? 100) < 65) push({ id: "protest", area: "Public order", title: "Mass protests against the government",
    text: "Weekly marches, strikes and occupations. Police are stretched and the protests are hitting the economy.",
    options: [
      { id: "police", label: "Police surge", text: "Home Office budget up 5% for two years.", moves: [{ k: "dHO", v: 5, years: 2 }] },
      { id: "concede", label: "Concessions to unions and protesters", text: "Public sector pay and benefits up: £3bn a year for two years.", moves: [{ k: "welfare", v: 3, years: 2 }] },
      { ...IGNORE("Ride it out: demand takes a 0.3% hit for a year."), moves: [{ k: "demandShock", v: -0.3, years: 1 }] },
    ] });
  return out;
}

/** Fold the responses chosen into the schedule: each move applies from its year, for its duration or for good. */
export function responseTurns(turns: Turn[], rs: Response[]): Turn[] {
  const segs = rs.flatMap((r) => r.moves.map((m) => ({ from: r.t, to: m.years ? r.t + m.years : Infinity, k: m.k, v: m.v })));
  if (!segs.length) return turns;
  const sorted = [...turns].sort((a, b) => a.t - b.t);
  const pts = [...new Set([...sorted.map((x) => x.t), ...segs.map((s) => s.from), ...segs.filter((s) => s.to < YEARS.length).map((s) => s.to)])].sort((a, b) => a - b);
  return pts.map((p) => {
    const base = [...sorted].reverse().find((x) => x.t <= p);
    const L: Levers = { ...ZERO, ...(base?.levers ?? {}) };
    for (const s of segs) if (s.from <= p && p < s.to) (L as any)[s.k] = ((L as any)[s.k] ?? 0) + s.v;
    return { t: p, levers: L };
  });
}
