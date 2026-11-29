// Replaying past policies to check the model.
//
// Each case is a policy the UK actually tried, rebuilt from the model's levers and run on today's economy. Rate
// changes (pp on a tax) are used as they were; cash amounts are scaled by the growth of nominal GDP since then, so
// a cut worth 1% of GDP then is worth 1% of GDP now. Each test compares one thing the model predicts with what was
// measured, or with the official evaluation of what the policy did. The comparisons are rough by design: the
// economy, the baseline and everything else that happened at the time differ. A large miss is a reason to look at
// the parameters behind it.
import type { Levers, Result } from "../sim/engine";
import type { Turn } from "../sim/campaign";

export type Test = { label: string; unit: string; dp: number; model: (R: Result, R0: Result) => number; actual: number; source: string; url?: string; note?: string };
export type Case = { id: string; name: string; when: string; summary: string; scale?: string; turns: Turn[]; tests: Test[]; lesson: string };

const phase = (full: Partial<Levers>, fracs: number[], now: Partial<Levers> = {}): Turn[] =>
  fracs.map((f, t) => ({ t, levers: { ...Object.fromEntries(Object.entries(full).map(([k, v]) => [k, +(((v as number) * f).toFixed(2))])), ...now } as Levers }));

// Nominal GDP: about £1.6tn in 2010-11, £1.85tn in 2014-15 and £2.5tn in 2022-23, against £3.2tn in 2026-27 (ONS, OBR).
export const CASES: Case[] = [
  {
    id: "austerity", name: "Fiscal consolidation, 2010 to 2015", when: "June 2010 Budget and the 2010 Spending Review",
    summary: "VAT up from 17.5% to 20% in January 2011; day-to-day budgets cut by about a fifth in real terms outside the NHS, schools and aid; about £18bn a year of welfare savings by 2014-15; council grants cut by over a quarter; public investment cut back. Phased in over four years.",
    scale: "Cash amounts scaled by nominal GDP growth (about 1.7 to 2 times). Departmental cuts as real percentages; VAT as points.",
    turns: phase({ dHO: -20, dMoJ: -23, dDfT: -21, dDEFRA: -29, dDCMS: -24, dDWP: -26, dHMRC: -15, welfare: -31, councils: -12, capital: -25 }, [0.25, 0.5, 0.7, 0.85, 1], { vat: 2.5 }),
    tests: [
      { label: "Real GDP level after two years", unit: "%", dp: 1, model: (R) => R.gdpPct[1], actual: -1.4, source: "OBR, Forecast evaluation report (October 2013): consolidation is estimated to have reduced GDP growth by about 1.4% across 2010-11 and 2011-12", url: "https://obr.uk/fer/forecast-evaluation-report-october-2013/", note: "The OBR's estimate uses its own multipliers, the same ones this model uses, so a close match checks the plumbing more than the economics. Studies using higher multipliers (with interest rates at their floor) find larger effects." },
    ],
    lesson: "The model lands in the same range as the official estimate, a little smaller, because it shares the OBR's multipliers but phases the package in. With Bank Rate at 0.5% in 2010 the Bank could not cut to offset the squeeze, which argues for higher multipliers then than now.",
  },
  {
    id: "addrate", name: "Additional rate cut from 50p to 45p, 2013", when: "Budget 2012, effective April 2013",
    summary: "The top rate of income tax on incomes over £150,000 cut by 5 points.",
    turns: [{ t: 0, levers: { addRate: -5 } as Levers }],
    tests: [
      { label: "Cost a year", unit: "£bn", dp: 2, model: (R) => -(R.dReceipts.find((c) => c.id === "incomeAdd")?.v[1] ?? 0), actual: 0.17, source: "HMRC, The Exchequer effect of the 50 per cent additional rate of income tax (March 2012): cutting to 45p costs about £100m a year once top earners' responses are counted (against about £3bn before behaviour)", url: "https://www.gov.uk/government/publications/the-exchequer-effect-of-the-50-per-cent-additional-rate-of-income-tax", note: "£0.1bn then, scaled by growth in top incomes to about £0.17bn now. The model uses HMRC's current ready reckoner for a 1p cut, which assumes a smaller behavioural response than the 2012 study." },
    ],
    lesson: "Costings of top-rate changes depend almost entirely on how much taxable income top earners move or hide, which is very uncertain. Treat any additional-rate result as a range from near zero to a few billion.",
  },
  {
    id: "minibudget", name: "Growth Plan ('mini-budget'), September 2022", when: "23 September 2022, mostly reversed within weeks",
    summary: "About £45bn a year of unfunded tax cuts: the basic rate cut to 19p, the 45p rate abolished, the 1.25-point NICs rise reversed, and the planned rise in corporation tax to 25% cancelled.",
    scale: "All tax changes are rates, so no scaling is needed.",
    turns: [{ t: 0, levers: { basicRate: -1, addRate: -5, employeeNics: -1.25, employerNics: -1.25, corpTax: -6 } as Levers }],
    tests: [
      { label: "Rise in gilt yields", unit: "pp", dp: 2, model: (R) => R.giltPp?.[0] ?? 0, actual: 1.2, source: "Bank of England, Financial Stability Report (December 2022): long-dated gilt yields rose sharply in the days after 23 September, about 1.2 points at 10 years and more at 30 years, and the Bank intervened on 28 September", url: "https://www.bankofengland.co.uk/financial-stability-report/2022/december-2022", note: "The model moves gilt yields only through Bank Rate. It has no channel for markets losing confidence in fiscal policy, so use the gilt yield shock lever for that." },
    ],
    lesson: "Markets can reprice government debt within days when a plan looks unfunded and lacks an OBR forecast. The model misses this, so test a large unfunded package with a gilt shock of 1 to 1.5 points.",
  },
  {
    id: "prisons", name: "10,000 new prison places, 2016 to 2020", when: "Announced November 2016 with £1.3bn",
    summary: "A programme to build 10,000 modern prison places by 2020, funded with £1.3bn of capital.",
    scale: "£1.3bn over four years scaled for construction cost inflation to about £0.45bn a year now.",
    turns: [{ t: 0, levers: { prisonCapital: 0.45 } as Levers }, { t: 4, levers: {} as Levers }],
    tests: [
      { label: "New places open after four years", unit: "k", dp: 2, model: (R, R0) => R.S.prisonCap[4] - R0.S.prisonCap[4], actual: 0.206, source: "NAO, Improving the prison estate (February 2020): by early 2020 the Ministry of Justice had delivered 206 of the 10,000 places", url: "https://www.nao.org.uk/reports/improving-the-prison-estate/", note: "Planning, land and procurement delays, not money or builders, held the programme back." },
    ],
    lesson: "Capital programmes can fail for reasons the model only partly sees. Raise the capital underspend parameters or lengthen the prison building lag to test a slower programme.",
  },
];

export function verdict(model: number, actual: number) {
  if (Math.abs(actual) < 1e-9) return Math.abs(model) < 0.05 ? "close" : "off";
  const r = model / actual;
  return r < 0 ? "wrong direction" : r >= 0.67 && r <= 1.5 ? "close" : r > 1.5 ? "model overshoots" : "model undershoots";
}
