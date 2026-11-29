// Statecraft: how the utilities, ownership, trade, foreign affairs and defence levers (ownership.ts, world.ts) feed the
// system model. engine.ts calls four functions, in its usual order:
//   scPaths    services and people: bills, spills, fares, trade exposure, security, forces, and every £bn flow
//   scChannels money: receipts and spending lines for the public finances
//   scMacro    economy: demand, lasting supply effects, the price level, gilt premia and financial transactions
//   scAssess   events and scorecard
// No runtime import of engine.ts, to avoid a cycle.
import type { LeverDef } from "./engine";
import type { ParamValues } from "./params";
import { cycleYears, CYCLE_GROUP, OWN_GROUP, OWN_LEVERS, OWN_PARAMS, OWN_ZERO, OwnLevers, TARGET, TARGETS } from "./ownership";
import { AUKUS_OPTS, CONSCRIPT_OPTS, CRISIS_GROUP, DETERRENT_OPTS, EU_OPTS, FOREIGN_GROUP, FTA_OPTS, GEO_OPTS, NATO_OPTS, SANCTION_OPTS, TRADE_GROUP, WAR_OPTS, WORLD_LEVERS, WORLD_PARAMS, WORLD_ZERO, WorldLevers } from "./world";

export type ScLevers = OwnLevers & WorldLevers;
export const SC_ZERO = { ...OWN_ZERO, ...WORLD_ZERO };
export const SC_LEVERS: LeverDef[] = [...OWN_LEVERS, ...WORLD_LEVERS];
export const SC_GROUPS = [OWN_GROUP, CYCLE_GROUP, TRADE_GROUP, FOREIGN_GROUP, CRISIS_GROUP];
export const SC_PARAMS = [...OWN_PARAMS, ...WORLD_PARAMS];
export const SC_RECORDS = ["own", "aid"] as const;

const KEYS = ["scBill", "scBillUnsub", "scWaterBill", "scSpills", "scRailTrips", "scRailFare", "scTariff", "scTradeGdp", "scEu", "scAidPct", "scAidReach", "scSecurity", "scForces", "scDiplo",
  "scOwnedN", "scOwnedStaffK", "scSwf", "scCycleJobs", "scLabourK", "scResidents", "scDefenceBn",
  // £bn a year, real (2026-27 prices)
  "fEnergySupport", "fEnergyLevies", "fEnergyLevy", "fSupplierFail", "fEpl", "fWater", "fRail", "fTariff", "fOwnSurplus", "fOwnCt", "fOwnCapex", "fOwnFtx", "fIsds", "fSwf", "fSwfInc",
  "fCycleCap", "fCycleRes", "fCycleRec", "fCycleDemand", "fCycleGain", "fEuFee", "fOda", "fUkraine", "fDefOps", "fConscript",
  // macro inputs
  "mDemand", "mCpi", "mGilt", "mTaken", "mCrowd"] as const;
export type ScPaths = { [K in (typeof KEYS)[number]]: number[] } & { [k: `own_${string}`]: number[] };

type X = ScLevers & { defence: number; subs?: Record<string, number>; start: number };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export function scPaths(X: X, P: ParamValues, a: (t: number) => number, s: (t: number) => number, n: number, gdpReal: number[]): ScPaths {
  const out = Object.fromEntries(KEYS.map((k) => [k, [] as number[]])) as unknown as ScPaths;
  for (const id of Object.keys(X.own ?? {})) if (TARGET[id]) out[`own_${id}`] = [];
  const opt = (v: number, t: number) => Math.round(a(t) * v);
  const ramp = (since: number, yrs: number) => (since < 0 ? 0 : Math.min(1, (since + 1) / Math.max(1, yrs)));
  const cy = X.cycle && a(n - 1) ? cycleYears(P, Math.round(X.cycle), Math.round(X.cycleRoute), n) : null;
  let waterCum = 0, swfCum = 0, migCum = 0, takenCum = 0, foreignTakenCum = 0;
  const isdsDue: number[] = Array(n + 4).fill(0);
  const deff = (X.defence ?? 0) + Object.entries(X.subs ?? {}).reduce((q, [k, v]) => q + (k.startsWith("def_") ? v : 0), 0);
  for (let t = 0; t < n; t++) {
    const on = a(t), st = s(t);
    const geo = GEO_OPTS[opt(X.geoShock, t)] ?? GEO_OPTS[0], sanc = SANCTION_OPTS[opt(X.sanctionsRussia, t)] ?? SANCTION_OPTS[0];
    const war = WAR_OPTS[opt(X.warFooting, t)] ?? WAR_OPTS[0], nato = NATO_OPTS[opt(X.nato, t)] ?? NATO_OPTS[0];
    const auk = AUKUS_OPTS[opt(X.aukus, t)] ?? AUKUS_OPTS[0], det = DETERRENT_OPTS[opt(X.deterrent, t)] ?? DETERRENT_OPTS[0], con = CONSCRIPT_OPTS[opt(X.conscription, t)] ?? CONSCRIPT_OPTS[0];
    const euI = opt(X.eu, t), eu = EU_OPTS[euI] ?? EU_OPTS[0];
    const euStage = euI ? clamp((st - eu.lag + 1) / eu.phase, 0, 1) : 0;
    const euInForce = euI && st >= eu.lag;
    const ownTariffs = !(euInForce && !eu.own); // a customs union or membership brings the EU's common tariff

    // ---- Nationalisation ----
    let surplus = 0, capex = 0, ct = 0, ftx = 0, billW = 0, billE = 0, billR = 0, owned = 0, staff = 0;
    for (const [id, comp] of Object.entries(X.own ?? {})) {
      const g = TARGET[id]; if (!g) continue;
      const has = on && st >= 0; out[`own_${id}`].push(has ? 1 : 0);
      if (!has) continue;
      owned++; staff += g.staffK;
      if (st === 0) {
        ftx += (comp / 100) * g.equity + g.debt;
        const taken = Math.max(0, 1 - comp / 100) * g.equity;
        takenCum += taken; foreignTakenCum += taken * g.foreign;
        isdsDue[t + 3] += taken * g.foreign * (P.ow_isds / 100);
      }
      const save = Math.max(0, (P.ow_wacc - P.marginal_rate) / 100) * (g.equity + g.debt) * (P.ow_bill_pass / 100);
      const op = g.ebitda * Math.pow(1 + P.ow_eff / 100, st);
      surplus += op - save; capex += g.capex; ct += (P.ow_ct / 100) * Math.max(0, g.ebitda);
      if (g.bill === "water") billW += save; else if (g.bill === "energy") billE += save; else if (g.bill === "rail") billR += save;
    }
    out.scOwnedN.push(owned); out.scOwnedStaffK.push(staff);
    out.fOwnSurplus.push(surplus); out.fOwnCapex.push(capex); out.fOwnCt.push(ct); out.fOwnFtx.push(ftx); out.fIsds.push(isdsDue[t]); out.mTaken.push(takenCum);

    // ---- Energy bills ----
    const gas = geo.gas + sanc.gas, HH = P.ow_hh_energy;
    const unsub = P.ow_bill * (1 + (P.ow_bill_gas / 100) * (gas / 100));
    const pre = opt(X.energyFreeze, t) ? Math.min(unsub, P.ow_bill) : unsub;
    const levies = on * X.energyLevies;
    const paid = Math.max(0, pre * (1 + (on * X.energyCap) / 100) - (levies * 1000) / HH - (billE * 1000) / HH);
    const gapBn = ((unsub - paid) * HH) / 1000 - levies - billE; // support beyond moving levies and cheaper finance
    const taxpayer = opt(X.energyCapPays, t) === 0;
    out.scBill.push(paid); out.scBillUnsub.push(unsub);
    out.fEnergyLevies.push(levies);
    out.fEnergySupport.push(gapBn > 0 && taxpayer ? gapBn : 0);
    out.fSupplierFail.push(gapBn > 0 && !taxpayer ? gapBn * (P.ow_absorb_fail / 100) : 0);
    out.fEnergyLevy.push(gapBn < 0 ? -gapBn : 0);
    out.fEpl.push(t <= 3 ? on * X.windfall * P.ow_epl_yield * Math.pow(1 - P.ow_epl_decline / 100, t) : 0); // the levy ends in March 2030

    // ---- Water ----
    const wInv = on * X.waterInvest; waterCum += wInv;
    const byBills = opt(X.waterPays, t) === 0;
    out.fWater.push(byBills ? 0 : wInv);
    out.scWaterBill.push(P.ow_water_bill + (byBills ? (waterCum * 0.08 * 1000) / P.ow_hh_water : 0) - (billW * 1000) / P.ow_hh_water);
    out.scSpills.push(P.ow_spills * Math.pow(1 - P.ow_spill_trend / 100, t + 1) * Math.exp(-waterCum / Math.max(1, P.ow_spill_bn)));

    // ---- Rail ----
    const f = (on * X.railFares) / 100 - billR / P.ow_rail_rev;
    const trips = P.ow_rail_trips * clamp(1 - P.ow_rail_elast * f, 0.2, 1.6);
    const rev = P.ow_rail_rev * Math.max(0, 1 + f) * (trips / P.ow_rail_trips);
    out.scRailTrips.push(trips); out.scRailFare.push(f * 100); out.fRail.push(P.ow_rail_rev - rev - billR);

    // ---- Sovereign fund ----
    const swfIn = on * X.swf, mand = opt(X.swfMandate, t);
    out.fSwfInc.push(swfCum * (mand === 0 ? P.ow_swf_yield : P.ow_swf_dom) / 100);
    swfCum += swfIn; out.fSwf.push(swfIn); out.scSwf.push(swfCum);
    out.mCrowd.push(mand > 0 ? swfIn * (1 + P.ow_swf_crowd) : 0);

    // ---- The cycle ----
    const c = cy && st >= 0 ? cy[st] : undefined;
    out.fCycleCap.push(c?.cap ?? 0); out.fCycleRes.push(c?.res ?? 0); out.fCycleRec.push(c?.rec ?? 0);
    out.fCycleDemand.push(c?.demandBn ?? 0); out.fCycleGain.push(c?.capGain ?? 0); out.scCycleJobs.push(c?.jobsK ?? 0);

    // ---- Trade ----
    const own = ownTariffs ? 1 : 0, dc = (on * X.chinaDecouple) / 100;
    const Mc = P.wd_imp_china * (1 - dc), Mu = P.wd_imp_us, Mo = P.wd_imports - P.wd_imp_china - Mu;
    const tA = own * on * X.tariffAll, tC = tA + own * on * X.tariffChina, tU = tA + own * on * X.tariffUS;
    const after = (M: number, tau: number) => M * clamp(1 - (P.wd_import_elast * tau) / 100, 0.1, 1);
    const Mo1 = after(Mo, tA), Mc1 = after(Mc, tC), Mu1 = after(Mu, tU);
    out.fTariff.push((Mo1 * tA + Mc1 * tC + Mu1 * tU) / 100);
    const avg = (Mo * tA + Mc * tC + Mu * tU) / Math.max(1, Mo + Mc + Mu);
    out.scTariff.push(avg);
    const tg = ramp(st, P.wd_gdp_phase);
    const tariffGdp = -P.wd_tariff_gdp * ((Mo * tA + (Mc * (tC - tA) + Mu * (tU - tA)) * (P.wd_retal / 100) + Mc * tA + Mu * tA) / Math.max(1, Mo + Mc + Mu)) * tg;
    const fta = FTA_OPTS[opt(X.ftas, t)] ?? FTA_OPTS[0];
    const ftaGdp = own * fta.gdp * ramp(st - 2, P.wd_gdp_phase);
    const euGdp = eu.gdp * P.wd_eu_scale * euStage;
    const chinaGdp = -P.wd_china_gdp * dc * ramp(st, 3);
    out.scTradeGdp.push(tariffGdp + ftaGdp + euGdp + chinaGdp + sanc.gdp * on + geo.trade * on);
    out.scEu.push(euStage);
    out.fEuFee.push(euStage > 0 ? eu.fee : 0);
    migCum += eu.migK * euStage; out.scResidents.push(migCum); out.scLabourK.push(migCum * (P.mig_work ?? 0.6) - con.labK - war.labK * on);

    // ---- Aid ----
    const country = Object.values(X.aid ?? {}).reduce((q, v) => q + v, 0) / 1000;
    const oda = on * ((X.odaPp / 100) * gdpReal[t] * (P.wd_gni / 100) + country);
    out.fOda.push(oda); out.scAidPct.push(0.3 + (on * X.odaPp) + (on * country / Math.max(1, gdpReal[t] * P.wd_gni / 100)) * 100);
    out.scAidReach.push(oda * 1000 * P.wd_oda_reach / 1e6); // millions of people a year

    // ---- Defence and alliances ----
    const ua = on * X.ukraineAid, ops = on * X.deployTroops * P.wd_deploy_cost + war.cost + nato.cost - auk.save + det.cost;
    out.fUkraine.push(ua); out.fDefOps.push(ops + (auk.save && st === 0 ? 1 : 0)); out.fConscript.push(con.cost);
    out.scDefenceBn.push(ua + ops + con.cost);
    const unready = geo === GEO_OPTS[2] && war === WAR_OPTS[0] ? -1 : 0;
    out.scSecurity.push(clamp(P.wd_security + war.sec + nato.sec + auk.sec + det.sec + con.sec + sanc.sec * on + ua * 0.03 + ((on * deff + ops) / 10) * P.wd_sec_per_bn + unready, 0, 10));
    out.scForces.push(P.wd_forces + con.serveK + war.labK * 0.6);
    const diplo = own * on * (Math.max(0, X.tariffAll) / 10 + X.tariffChina / 50 + X.tariffUS / 25) + on * (dc * 2 - X.odaPp * 2)
      +(euI === 5 ? 2 : euI === 4 ? -1.5 : euI ? -0.5 : 0) + sanc.diplo * on + nato.diplo + (war === WAR_OPTS[2] ? 1 : 0) + foreignTakenCum / 10;
    out.scDiplo.push(diplo);

    // ---- Macro inputs ----
    const oil = geo.oil + sanc.oil;
    out.mCpi.push((P.ow_cpi_energy / 100) * ((paid / P.ow_bill) - 1) * 100 + 0.03 * oil * on + (avg * P.wd_pass * P.wd_import_cpi) / 1e4 + P.wd_china_cpi * dc * ramp(st, 2) + 0.006 * f * 100);
    out.mGilt.push(on * (geo.gilt + war.gilt) + (euI === 5 ? 0.15 : 0) + (nato === NATO_OPTS[2] ? 0.2 : 0) + (takenCum / 10) * P.ow_gilt);
    const geoFade = st >= 0 ? Math.max(0, 1 - st / 3) : 0;
    out.mDemand.push(on * geo.demand * geoFade); // war spending reaches demand through its own spending line
  }
  return out;
}

type Ch = { id: string; label: string; v: number[] };
/** Receipts and spending lines, nominal £bn, scenario minus baseline. */
export function scChannels(S: ScPaths, SB: ScPaths, priceIdx: (t: number) => number) {
  const ch = (id: string, label: string, k: (typeof KEYS)[number], sign = 1): Ch => ({ id, label, v: S[k].map((x, t) => sign * (x - (SB[k]?.[t] ?? 0)) * priceIdx(t)) });
  const receipts: Ch[] = [
    ch("scEpl", "Energy Profits Levy (North Sea windfall tax)", "fEpl"),
    ch("scEnergyLevy", "Levy on energy bills above cost", "fEnergyLevy"),
    ch("scTariff", "Customs duties from new tariffs", "fTariff"),
    ch("scOwnSurplus", "Operating surplus of nationalised firms", "fOwnSurplus"),
    ch("scOwnCt", "Corporation tax nationalised firms no longer pay", "fOwnCt", -1),
    ch("scSwfInc", "Sovereign fund income", "fSwfInc"),
    ch("scCycleRec", "Cycle: the champion pays for reintegrated modules", "fCycleRec"),
  ];
  const spend: Ch[] = [
    ch("scEnergySupport", "Energy bill support (the state pays suppliers)", "fEnergySupport"),
    ch("scEnergyLevies", "Policy costs moved off energy bills", "fEnergyLevies"),
    ch("scSupplierFail", "Energy supplier failures (special administration)", "fSupplierFail"),
    ch("scWater", "Sewer and water investment paid by the taxpayer", "fWater"),
    ch("scRail", "Rail fares paid from tax", "fRail"),
    ch("scOwnCapex", "Investment by nationalised firms", "fOwnCapex"),
    ch("scIsds", "Investment treaty awards to foreign owners", "fIsds"),
    ch("scCycleCap", "Cycle: buying, relocating and reselling seized assets", "fCycleCap"),
    ch("scCycleRes", "Cycle: running the specialisation programme", "fCycleRes"),
    ch("scEu", "Payments to the EU budget", "fEuFee"),
    ch("scOda", "Overseas aid", "fOda"),
    ch("scUkraine", "Military aid to Ukraine", "fUkraine"),
    ch("scDefOps", "Deployments, war footing, alliances and the deterrent", "fDefOps"),
    ch("scConscript", "Conscription and national service", "fConscript"),
  ];
  return { receipts, spend };
}
/** Capital spending lines (for the investment rule and the capital multiplier). */
export const SC_CAPITAL = ["scWater", "scOwnCapex", "scCycleCap"];
/** Spending that adds no demand in the UK: money spent abroad, or investment that was already happening privately. */
export const SC_NO_IMPULSE = new Set(["scOwnCapex", "scEu", "scOda", "scIsds"]);

/** Demand (% GDP), lasting supply effects (% GDP), price level (pp), gilt premium (pp) and financial transactions (£bn). */
export function scMacro(S: ScPaths, SB: ScPaths, gdp: number[], priceIdx: (t: number) => number, P: ParamValues) {
  const n = gdp.length, idx = [...Array(n).keys()];
  const d = (k: (typeof KEYS)[number], t: number) => S[k][t] - (SB[k]?.[t] ?? 0);
  const pct = (bnReal: number, t: number) => (bnReal * priceIdx(t) / gdp[t]) * 100;
  // A domestic fund's investment adds demand while it is new, fading like other fiscal impulses
  const t0 = idx.find((t) => Math.abs(d("mCrowd", t)) > 1e-9) ?? n, fade = (t: number) => (t < t0 ? 0 : Math.max(0, 1 - (t - t0) / Math.max(1, P.fade ?? 4)));
  const demand = idx.map((t) => d("mDemand", t) + pct(d("fCycleDemand", t), t) + pct(d("mCrowd", t), t) * (P.m_capital ?? 1) * 0.5 * fade(t));
  let crowd = 0;
  const own = idx.map((t) => { crowd += d("mCrowd", t); return -P.ow_fdi * d("mTaken", t) / 10 + (P.inv_potential_5y ?? 0.4) * pct(crowd / Math.max(1, t + 1), t) * Math.min(1, (t + 1) / 5); });
  const supply: Ch[] = [
    { id: "trade", label: "Trade: the EU, tariffs, trade deals, China and sanctions", v: idx.map((t) => d("scTradeGdp", t)) },
    { id: "ownership", label: "Ownership: investors' risk from seizures, and the sovereign fund's investment at home", v: own },
    { id: "cycle", label: "Bubble and seizure cycle: capability kept vs a market crash", v: idx.map((t) => pct(d("fCycleGain", t) * P.cy_output, t)) },
  ];
  const ftx = idx.map((t) => (d("fOwnFtx", t) + d("fSwf", t)) * priceIdx(t));
  let a = 0; const assetCum = idx.map((t) => (a += d("fSwf", t) * priceIdx(t)));
  return { demand, supply, cpi: idx.map((t) => d("mCpi", t)), gilt: idx.map((t) => d("mGilt", t)), ftx, assetCum };
}

type Score = { area: string; label: string; unit: string; base: number; scen: number; higherIsBetter: boolean | null };
type Ev = { t: number; tone: "good" | "bad" | "info"; area: string; text: string };
export function scAssess(S: ScPaths, SB: ScPaths, T: number, years: string[]): { scores: Score[]; events: Ev[] } {
  const events: Ev[] = [];
  const firstUp = (a: number[], b: number[], th = 1e-6) => a.findIndex((x, t) => x - (b[t] ?? 0) > th);
  for (const g of TARGETS) {
    const p = S[`own_${g.id}`]; if (!p) continue; const t = p.indexOf(1); if (t < 0) continue;
    events.push({ t, tone: "info", area: "Ownership", text: `${g.label} taken into public ownership. Net debt rises by £${(S.fOwnFtx[t]).toFixed(0)}bn this year with the firms' debts; from now on their investment counts as public borrowing.` });
  }
  const tTaken = firstUp(S.mTaken, SB.mTaken, 0.5);
  if (tTaken >= 0) events.push({ t: tTaken, tone: "bad", area: "Ownership", text: `Shares taken for less than market value (£${S.mTaken[tTaken].toFixed(0)}bn so far). Investors add a risk premium to gilts and hold back investment; foreign owners file investment treaty claims.` });
  const tIsds = S.fIsds.findIndex((x) => x > 0.05);
  if (tIsds >= 0) events.push({ t: tIsds, tone: "bad", area: "Ownership", text: `Investment treaty tribunals award foreign owners £${S.fIsds[tIsds].toFixed(1)}bn (an expected value: the chance of losing times the value taken).` });
  const tSup = S.fEnergySupport.findIndex((x) => x > 5);
  if (tSup >= 0) events.push({ t: tSup, tone: "bad", area: "Energy", text: `Holding energy bills down costs £${S.fEnergySupport[tSup].toFixed(0)}bn this year: the typical bill would be £${Math.round(S.scBillUnsub[tSup]).toLocaleString()} without support.` });
  const tFail = S.fSupplierFail.findIndex((x) => x > 0.5);
  if (tFail >= 0) events.push({ t: tFail, tone: "bad", area: "Energy", text: "Energy suppliers forced to sell below cost start to fail. Customers move to suppliers of last resort and the biggest failures go into special administration at public expense." });
  const tSpill = S.scSpills.findIndex((x, t) => x < 1 && SB.scSpills[t] >= 1);
  if (tSpill >= 0) events.push({ t: tSpill, tone: "good", area: "Water", text: `Storm overflow spills fall below a million hours a year in ${years[tSpill]}.` });
  const tEu = S.scEu.findIndex((x) => x >= 1), tEu0 = S.scEu.findIndex((x) => x > 0);
  if (tEu0 >= 0) events.push({ t: tEu0, tone: "info", area: "EU", text: "The new relationship with the EU comes into force and starts to phase in. Payments to the EU budget start." });
  if (tEu >= 0 && tEu !== tEu0) events.push({ t: tEu, tone: "info", area: "EU", text: "The new EU relationship is fully in force." });
  const tTar = S.scTariff.findIndex((x) => x > 2);
  if (tTar >= 0) events.push({ t: tTar, tone: "bad", area: "Trade", text: `Average tariffs rise by ${S.scTariff[tTar].toFixed(1)} points. Partners retaliate against UK exports and shop prices rise.` });
  const war = S.scForces.findIndex((x, t) => x - SB.scForces[t] > 100);
  if (war >= 0) events.push({ t: war, tone: "info", area: "Defence", text: `Armed forces reach ${Math.round(S.scForces[war])}k with conscripts and mobilised reserves, taking workers out of the economy.` });
  S.fCycleCap.forEach((x, t) => { if (x > 1 && (t === 0 || S.fCycleCap[t - 1] <= 1)) events.push({ t, tone: "info", area: "Cycle", text: `The bubble bursts: the state takes the failed firms' assets for £${x.toFixed(1)}bn, keeps the strategic ones and moves them to poorer regions.` }); });
  const tJobs = firstUp(S.scCycleJobs, SB.scCycleJobs, 0.5);
  if (tJobs >= 0) events.push({ t: tJobs, tone: "good", area: "Cycle", text: `About ${Math.round(S.scCycleJobs[tJobs] * 1000).toLocaleString()} jobs move to lagging regions with the seized assets.` });
  const sec = S.scSecurity[T] - SB.scSecurity[T];
  if (sec <= -1.5) events.push({ t: T, tone: "bad", area: "Defence", text: "Allies judge the UK less able to deter or defend; intelligence sharing and basing arrangements come under review." });

  const sc = (area: string, label: string, unit: string, k: (typeof KEYS)[number], higher: boolean | null): Score => ({ area, label, unit, base: SB[k][T], scen: S[k][T], higherIsBetter: higher });
  const scores: Score[] = [
    sc("Utilities", "Typical energy bill", "£/yr", "scBill", false),
    sc("Utilities", "Average water bill", "£/yr", "scWaterBill", false),
    sc("Utilities", "Storm overflow spills", "m hours", "scSpills", false),
    sc("Utilities", "Rail journeys a year", "bn", "scRailTrips", true),
    sc("Ownership", "Sectors in public ownership", "", "scOwnedN", null),
    sc("Ownership", "Sovereign fund (new money)", "£bn", "scSwf", null),
    sc("Ownership", "Jobs moved to poorer regions by the cycle", "k", "scCycleJobs", true),
    sc("Trade", "Average tariff (change)", "pp", "scTariff", null),
    sc("Trade", "Lasting GDP from trade policy", "% vs baseline", "scTradeGdp", true),
    sc("Foreign affairs", "Aid as % of national income", "%", "scAidPct", null),
    sc("Foreign affairs", "People reached by aid a year", "m", "scAidReach", true),
    sc("Defence", "Security (0 to 10)", "", "scSecurity", true),
    sc("Defence", "Armed forces incl. conscripts", "k", "scForces", null),
  ];
  return { scores, events };
}
