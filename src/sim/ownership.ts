// Utilities and ownership: the energy price cap, water, rail fares, nationalisation of named firms, a sovereign
// wealth fund, and Prince's bubble-and-seizure cycle running inside the campaign rather than only in the model lab.
//
// Everything here is a modelling choice made for the atlas, with the basis stated next to each number so it can be
// argued with. Firm figures are rounded from company accounts and regulator publications (2024-25); treat them as
// orders of magnitude, not valuations.
//
// Fiscal treatment follows the ONS public sector finances rules:
//  - Buying a firm's shares and taking on its debt adds to net debt (PSND) and to net financial liabilities (PSNFL),
//    because the firm becomes a public corporation and its equity is consolidated away. It does not add to borrowing.
//  - From then on the firm's investment counts as public investment and its operating surplus as public receipts, so
//    borrowing (PSNB) changes by the firm's own net borrowing. Interest on the debt is paid at the gilt rate.
//  - A sovereign fund's purchases of shares it does not control are financial assets: they add to PSND but not PSNFL.
import type { LeverDef } from "./engine";
import type { Param, ParamValues } from "./params";
import { CP, CycleParams, runOnce } from "../lab/cycle";

export const OWN_GROUP = "Utilities and ownership";
export const CYCLE_GROUP = "Bubble and seizure cycle";

export type OwnLevers = {
  energyFreeze: number; energyCap: number; energyCapPays: number; energyLevies: number; windfall: number;
  waterInvest: number; waterPays: number; railFares: number;
  swf: number; swfMandate: number;
  cycle: number; cycleRoute: number;
  own?: Record<string, number>; // firm id → compensation paid, % of market value of equity (present = nationalised)
};
export const OWN_ZERO: Omit<OwnLevers, "own"> = { energyFreeze: 0, energyCap: 0, energyCapPays: 0, energyLevies: 0, windfall: 0, waterInvest: 0, waterPays: 0, railFares: 0, swf: 0, swfMandate: 0, cycle: 0, cycleRoute: 0 };

export const OWN_LEVERS: LeverDef[] = [
  { k: "energyFreeze", group: OWN_GROUP, label: "Energy bills", unit: "", min: 0, max: 1, step: 1, opts: ["Ofgem sets the price cap (current)", "Freeze bills at today's level; the state pays any rise"], help: "Like the 2022 Energy Price Guarantee. Costs nothing while wholesale prices are calm and a great deal when they spike." },
  { k: "energyCap", group: OWN_GROUP, label: "Price cap vs Ofgem's level", unit: "%", min: -100, max: 100, step: 1, help: "Negative holds bills below cost; positive adds a levy. Who pays the gap is set below." },
  { k: "energyCapPays", group: OWN_GROUP, label: "Who pays for a cap held below cost", unit: "", min: 0, max: 1, step: 1, opts: ["The taxpayer pays suppliers the difference", "Suppliers must absorb it"], help: "Absorbing losses bankrupts weaker suppliers, as in 2021-22 when 29 failed and Bulb's special administration cost billions." },
  { k: "energyLevies", group: OWN_GROUP, label: "Policy costs moved off bills onto general tax", unit: "£bn", min: 0, max: 15, step: 0.5, help: "Renewables subsidies, the Warm Home Discount and other levies, about £7bn a year on electricity bills." },
  { k: "windfall", group: OWN_GROUP, label: "Energy Profits Levy vs today's 38%", unit: "pp", min: -38, max: 62, step: 1, help: "The North Sea windfall tax. Higher rates raise money while fields last but cut investment in new ones." },
  { k: "waterInvest", group: OWN_GROUP, label: "Extra investment in sewers and water", unit: "£bn", min: 0, max: 40, step: 0.5, help: "On top of the £104bn Ofwat allowed for 2025-30. Cuts storm overflow spills over time." },
  { k: "waterPays", group: OWN_GROUP, label: "Who pays for extra water investment", unit: "", min: 0, max: 1, step: 1, opts: ["Bill payers", "The taxpayer"] },
  { k: "railFares", group: OWN_GROUP, label: "Rail fares vs plan", unit: "%", min: -100, max: 100, step: 1, help: "Set by government as operators come into public ownership. −100% makes rail free; the lost fares are paid from tax." },
  { k: "swf", group: OWN_GROUP, label: "Sovereign wealth fund: new capital a year", unit: "£bn", min: 0, max: 200, step: 1, help: "Borrowed and invested. Adds to net debt but not to net financial liabilities, because the fund holds the assets." },
  { k: "swfMandate", group: OWN_GROUP, label: "Sovereign fund's mandate", unit: "", min: 0, max: 2, step: 1, opts: ["Global portfolio (Norway-style)", "UK strategic industries (National Wealth Fund)", "Left-behind regions"], help: "A global fund earns more; a domestic one earns less but draws in private investment at home." },
  { k: "cycle", group: CYCLE_GROUP, label: "Run the bubble and seizure cycle", unit: "", min: 0, max: 2, step: 1, opts: ["Off", "In one new sector", "In every new sector, one after another"], help: "Boom, consolidation, seizure of failed firms, relocation to poorer regions, specialisation and reintegration into the champion. Its parameters are under Parameters and in the model lab." },
  { k: "cycleRoute", group: CYCLE_GROUP, label: "How failed firms are taken", unit: "", min: 0, max: 1, step: 1, opts: ["Buy them out of insolvency", "Statutory seizure"] },
];

// ---------- Firms that can be nationalised ----------
export type Target = { id: string; label: string; sector: string; equity: number; debt: number; ebitda: number; capex: number; staffK: number; foreign: number; bill?: "water" | "energy" | "rail"; note: string };
export const TARGETS: Target[] = [
  { id: "water", label: "All water and sewerage companies in England", sector: "Water", equity: 15, debt: 65, ebitda: 6, capex: 20, staffK: 40, foreign: 0.7, bill: "water", note: "Regulatory capital value about £100bn, gearing about 70%. Owners include overseas pension and sovereign funds, so expropriation risks investment treaty claims." },
  { id: "thames", label: "Thames Water only (special administration)", sector: "Water", equity: 0, debt: 20, ebitda: 1.3, capex: 4, staffK: 8, foreign: 0.9, bill: "water", note: "Shareholders wrote their equity to nil in 2024. Taking it over means taking on about £20bn of debt, which creditors may have to share." },
  { id: "grid", label: "Electricity and gas networks", sector: "Energy", equity: 45, debt: 75, ebitda: 9, capex: 12, staffK: 35, foreign: 0.6, bill: "energy", note: "National Grid's UK transmission, the distribution network operators and the gas distribution networks." },
  { id: "retail", label: "Energy suppliers", sector: "Energy", equity: 15, debt: 3, ebitda: 2, capex: 0.5, staffK: 40, foreign: 0.5, bill: "energy", note: "Octopus, British Gas, EDF, E.ON, OVO, Scottish Power and smaller suppliers. Thin margins: owning them doesn't cut wholesale costs." },
  { id: "gen", label: "Power generation (wind, gas, nuclear)", sector: "Energy", equity: 90, debt: 50, ebitda: 14, capex: 15, staffK: 30, foreign: 0.75, bill: "energy", note: "The large generators. Most are foreign-owned (EDF, RWE, Ørsted, Iberdrola, Vattenfall)." },
  { id: "roscos", label: "Train leasing companies (ROSCOs)", sector: "Rail", equity: 5, debt: 6, ebitda: 2.2, capex: 1, staffK: 1, foreign: 0.9, bill: "rail", note: "Angel, Eversholt and Porterbrook own most trains and lease them to operators. Passenger operators are already coming into public ownership under the 2024 Act." },
  { id: "mail", label: "Royal Mail", sector: "Post", equity: 2.5, debt: 1, ebitda: 0.3, capex: 0.5, staffK: 150, foreign: 1, note: "Bought by EP Group in 2025 for £3.6bn. Has been loss-making on letters." },
  { id: "steel", label: "British Steel", sector: "Industry", equity: 0.1, debt: 0.3, ebitda: -0.6, capex: 0.3, staffK: 3, foreign: 1, note: "Under government control since the Steel Industry (Special Measures) Act 2025. Loses money and needs new furnaces." },
  { id: "openreach", label: "Openreach (broadband network)", sector: "Telecoms", equity: 18, debt: 10, ebitda: 3.5, capex: 3, staffK: 35, foreign: 0.4, note: "BT's network arm. Mid-way through the full-fibre build." },
];
export const TARGET: Record<string, Target> = Object.fromEntries(TARGETS.map((x) => [x.id, x]));

const OFGEM = { source: "Ofgem, Energy price cap (typical dual fuel household, direct debit)", url: "https://www.ofgem.gov.uk/energy-price-cap" };
const OFWAT = { source: "Ofwat, PR24 final determinations (December 2024) and average bills 2025-26", url: "https://www.ofwat.gov.uk/regulated-companies/price-review/2024-price-review/final-determinations/" };
const EA = { source: "Environment Agency, Event Duration Monitoring: storm overflow annual returns 2024", url: "https://www.gov.uk/government/publications/event-duration-monitoring-storm-overflows-annual-returns" };
const ORR = { source: "Office of Rail and Road, Rail industry finance (UK) and passenger rail usage, 2024-25", url: "https://dataportal.orr.gov.uk/" };
const G = "Utilities and ownership";
export const OWN_PARAMS: Param[] = [
  { id: "ow_bill", group: G, label: "Typical dual fuel energy bill today", value: 1758, unit: "£/yr", kind: "official", ...OFGEM, step: 10 },
  { id: "ow_hh_energy", group: G, label: "Households under the energy price cap (Great Britain)", value: 28.6, unit: "million", kind: "official", source: "ONS, Families and households 2024 (GB households)", step: 0.1 },
  { id: "ow_bill_gas", group: G, label: "Rise in the typical bill when wholesale gas prices double", value: 55, unit: "%", kind: "research", source: "Ofgem price cap methodology: wholesale costs are about half of the bill and gas sets most power prices", note: "In 2022 a tripling of wholesale gas lifted the unsubsidised cap from £1,277 to over £4,000.", step: 1 },
  { id: "ow_cpi_energy", group: G, label: "Weight of household energy in CPI", value: 4, unit: "%", kind: "official", source: "ONS, CPI weights 2025: electricity, gas and other fuels", step: 0.1 },
  { id: "ow_absorb_fail", group: G, label: "Share of losses forced on suppliers that come back to the taxpayer through failures", value: 40, unit: "%", kind: "assumption", note: "Bulb's special administration cost about £6.5bn at its peak before being largely recovered; other failures were spread across all bills.", step: 5 },
  { id: "ow_epl_yield", group: G, label: "Energy Profits Levy receipts per percentage point", value: 0.065, unit: "£bn", kind: "official", source: "HMRC, Energy Profits Levy receipts 2024-25 (about £2.5bn at 38%), falling as North Sea output declines", step: 0.005 },
  { id: "ow_epl_decline", group: G, label: "Yearly fall in North Sea profits", value: 12, unit: "%", kind: "official", source: "North Sea Transition Authority, production projections", step: 1 },
  { id: "ow_water_bill", group: G, label: "Average water and sewerage bill", value: 603, unit: "£/yr", kind: "official", ...OFWAT, step: 1 },
  { id: "ow_hh_water", group: G, label: "Households paying water bills (England and Wales)", value: 25, unit: "million", kind: "official", ...OFWAT, step: 0.5 },
  { id: "ow_spills", group: G, label: "Storm overflow spills today", value: 3.6, unit: "m hours/yr", kind: "official", ...EA, step: 0.1 },
  { id: "ow_spill_trend", group: G, label: "Yearly fall in spills from investment already planned", value: 5, unit: "%", kind: "assumption", note: "The Storm Overflows Discharge Reduction Plan targets most of the reduction by 2050; PR24 funds the first stage.", step: 0.5 },
  { id: "ow_spill_bn", group: G, label: "Extra investment that cuts remaining spills by about 63%", value: 25, unit: "£bn", kind: "assumption", note: "The government's plan puts the full storm overflow programme at about £60bn by 2050. Spills fall exponentially with cumulative extra spending.", step: 1 },
  { id: "ow_rail_rev", group: G, label: "Rail fare income a year", value: 11.4, unit: "£bn", kind: "official", ...ORR, step: 0.1 },
  { id: "ow_rail_trips", group: G, label: "Rail journeys a year", value: 1.7, unit: "bn", kind: "official", ...ORR, step: 0.05 },
  { id: "ow_rail_elast", group: G, label: "Fall in journeys per 1% rise in fares", value: 0.5, unit: "%", kind: "research", source: "Passenger Demand Forecasting Handbook: fare elasticities about −0.4 to −1.0", step: 0.05 },
  { id: "ow_wacc", group: G, label: "Private cost of capital in regulated utilities", value: 6.5, unit: "%", kind: "official", source: "Ofwat PR24 and Ofgem RIIO-2 allowed returns (nominal, about 6 to 7%)", note: "Public ownership borrows at the gilt rate instead. The gap is the case for nationalisation; whether public firms run as well is the case against.", step: 0.1 },
  { id: "ow_bill_pass", group: G, label: "Share of cheaper financing passed to bills", value: 70, unit: "%", kind: "assumption", step: 5 },
  { id: "ow_eff", group: G, label: "Change in public firms' operating efficiency a year", value: -0.5, unit: "%", kind: "assumption", note: "Evidence is mixed. Megginson and Netter (2001) found privatisation usually raised efficiency; Scottish Water (public) compares well with English companies on cost. Set to 0 to assume no difference.", step: 0.1 },
  { id: "ow_ct", group: G, label: "Corporation tax lost, as a share of the firm's operating surplus", value: 8, unit: "%", kind: "assumption", note: "25% on profits after depreciation and interest, which are about a third of operating surplus in regulated utilities.", step: 1 },
  { id: "ow_gilt", group: G, label: "Rise in gilt yields per £10bn of value taken below market price", value: 0.03, unit: "pp", kind: "assumption", note: "Investors price political risk. Compare the 2022 mini-budget, where an unfunded £45bn package added over 1pp.", step: 0.01 },
  { id: "ow_fdi", group: G, label: "Lost output per £10bn of value taken below market price", value: 0.05, unit: "% GDP", kind: "assumption", note: "Through foreign and domestic investment held back by the risk of being next.", step: 0.01 },
  { id: "ow_isds", group: G, label: "Chance foreign owners win investment treaty claims for the value taken", value: 30, unit: "%", kind: "assumption", note: "The UK has bilateral investment treaties with about 90 states and the Energy Charter Treaty sunset clause. Leaving the ECHR removes the A1P1 property claim but not these.", step: 5 },
  { id: "ow_swf_yield", group: G, label: "Sovereign fund income paid to the Treasury: global mandate", value: 4, unit: "% a year", kind: "research", source: "Norges Bank Investment Management: about 6% nominal return since 1998; the fiscal rule spends 3%", step: 0.1 },
  { id: "ow_swf_dom", group: G, label: "Income from a domestic mandate", value: 2.5, unit: "% a year", kind: "assumption", note: "Lower, because it takes more risk on projects the market wouldn't fund alone.", step: 0.1 },
  { id: "ow_swf_crowd", group: G, label: "Private investment drawn in per £1 from a domestic fund", value: 1.5, unit: "£", kind: "research", source: "National Wealth Fund target of £3 of private money per £1; evidence from development banks suggests less", step: 0.1 },
  ...CP.map((p) => ({ id: `cy_${p.id}`, group: "Bubble and seizure cycle", label: p.label, value: p.value, unit: p.unit, kind: "assumption" as const, note: p.note, min: p.min, max: p.max, step: p.step })),
  { id: "cy_output", group: "Bubble and seizure cycle", label: "Output a year per £1 of capability the country keeps", value: 0.1, unit: "£", kind: "assumption", note: "Turns the lab's £bn of national capital into GDP, against what a market crash would have left.", step: 0.01 },
];

// ---------- The cycle inside the campaign ----------
// The lab runs a Monte Carlo over whole cycles; the campaign needs one path through years. It takes the run with the
// median net cash result, lays each sector's stages out year by year, and compares it with the same seed run under
// laissez-faire (failed firms go to the market).
export type CycleYear = { cap: number; res: number; rec: number; demandBn: number; capGain: number; jobsK: number; stage: string };
const cycleCache = new Map<string, CycleYear[]>();
export function cycleYears(P: ParamValues, opt: number, route: number, n: number): CycleYear[] {
  const C: CycleParams = Object.fromEntries(CP.map((p) => [p.id, P[`cy_${p.id}`] ?? p.value]));
  const B = Math.max(1, Math.round(C.boomYears)), S = Math.max(1, Math.round(C.specYears));
  C.cycles = opt === 1 ? 1 : Math.max(1, Math.ceil(n / (B + 1)));
  const key = JSON.stringify([C, route, n, P.cy_output]);
  const hit = cycleCache.get(key); if (hit) return hit;
  const rt = route ? "statute" : "insolvency";
  const runs = Array.from({ length: 41 }, (_, i) => ({ c: runOnce(C, rt, "cycle", 9001 + i), l: runOnce(C, rt, "laissez", 9001 + i) })).sort((a, b) => a.c.net - b.c.net);
  const { c: run, l: lf } = runs[20];
  const Y: CycleYear[] = Array.from({ length: n }, () => ({ cap: 0, res: 0, rec: 0, demandBn: 0, capGain: 0, jobsK: 0, stage: "" }));
  const at = (t: number) => (t >= 0 && t < n ? Y[t] : undefined);
  const stage = (t: number, s: string) => { const y = at(t); if (y) y.stage = y.stage ? `${y.stage}; ${s}` : s; };
  let jobs = 0;
  run.cycles.forEach((x, c) => {
    const s0 = c * (B + 1), crash = s0 + B, sector = `sector ${c + 1}`;
    const l = lf.cycles[c];
    for (let y = 0; y < B; y++) {
      stage(s0 + y, `${sector}: boom`);
      // Investors who expect expropriation invest less than they would in a free market
      const lost = (l.invest - x.invest) * Math.pow(1 + C.hype / 100, y);
      const a = at(s0 + y); if (a) a.demandBn -= lost * 0.5;
    }
    stage(crash, `${sector}: crash and seizure`);
    const k = at(crash); if (k) { k.cap += x.acq + x.legal; k.demandBn -= x.contagion + x.retal; }
    const r1 = at(crash + 1); if (r1) { r1.cap += x.reloc - x.sales; }
    stage(crash + 1, `${sector}: triage, resale and relocation`);
    for (let y = 1; y <= S; y++) { const a = at(crash + y); if (a) a.res += x.opex / S; if (y > 1) stage(crash + y, `${sector}: specialisation`); }
    const end = at(crash + S); if (end) end.rec += x.transferIn;
    stage(crash + S + 1, `${sector}: reintegrated into the champion`);
    jobs += x.jobs / 1000;
    for (let t = crash + 1; t < n; t++) Y[t].jobsK = Math.max(Y[t].jobsK, jobs);
    const gain = x.natCap - l.natCap - (c ? run.cycles[c - 1].natCap - lf.cycles[c - 1].natCap : 0);
    for (let t = crash + S + 1; t < n; t++) Y[t].capGain += gain;
  });
  cycleCache.set(key, Y);
  return Y;
}
