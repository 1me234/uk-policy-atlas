// Foreign affairs, defence and trade: tariffs, the relationship with the EU, trade deals, sanctions, aid by country,
// alliances, the deterrent, conscription, war footing, and world crises that the sandbox can throw at you.
//
// Long-run GDP effects of trade policy are taken from published estimates where they exist (OBR, IMF, the
// government's own impact assessments) and stated as assumptions where they don't. The UK has left the ECHR in this
// project, so nothing here is limited by it.
import type { LeverDef } from "./engine";
import type { Param } from "./params";

export const TRADE_GROUP = "Trade and the EU";
export const FOREIGN_GROUP = "Foreign affairs and defence";
export const CRISIS_GROUP = "World crises";

export type WorldLevers = {
  eu: number; tariffAll: number; tariffChina: number; tariffUS: number; ftas: number; chinaDecouple: number; sanctionsRussia: number;
  odaPp: number; ukraineAid: number; deployTroops: number; warFooting: number; nato: number; aukus: number; deterrent: number; conscription: number;
  geoShock: number;
  aid?: Record<string, number>; // recipient (as in the FCDO statistics) → £m a year change in bilateral aid
};
export const WORLD_ZERO: Omit<WorldLevers, "aid"> = { eu: 0, tariffAll: 0, tariffChina: 0, tariffUS: 0, ftas: 0, chinaDecouple: 0, sanctionsRussia: 0, odaPp: 0, ukraineAid: 0, deployTroops: 0, warFooting: 0, nato: 0, aukus: 0, deterrent: 0, conscription: 0, geoShock: 0 };

// ---------- Options and what each does ----------
// GDP: long-run % of GDP vs today's arrangements. years: negotiation before anything changes, then phase-in years.
export const EU_OPTS = [
  { l: "Trade and Cooperation Agreement (current)", gdp: 0, lag: 0, phase: 1, fee: 0, migK: 0, own: true },
  { l: "Reset: food and farming (SPS), carbon market and youth mobility deals", gdp: 0.3, lag: 1, phase: 3, fee: 0.1, migK: 20, own: true },
  { l: "Customs union", gdp: 1.2, lag: 2, phase: 3, fee: 0.5, migK: 0, own: false },
  { l: "Single market, Norway-style (EEA)", gdp: 2.3, lag: 2, phase: 4, fee: 4.5, migK: 90, own: true },
  { l: "Rejoin the EU", gdp: 3.2, lag: 4, phase: 5, fee: 11, migK: 100, own: false },
  { l: "Walk away: end the TCA and trade on WTO terms", gdp: -1.5, lag: 1, phase: 2, fee: 0, migK: -10, own: true },
];
export const FTA_OPTS = [
  { l: "Deals in force (CPTPP, India)", gdp: 0 },
  { l: "Add a full US free trade agreement", gdp: 0.16 },
  { l: "Add US, Gulf (GCC) and Swiss deals", gdp: 0.28 },
];
export const SANCTION_OPTS = [
  { l: "Current sanctions on Russia", gas: 0, oil: 0, gdp: 0, diplo: 0, sec: 0 },
  { l: "Lift sanctions on Russia", gas: -8, oil: -5, gdp: 0.05, diplo: 3, sec: -1.5 },
  { l: "Secondary sanctions on buyers of Russian oil and gas", gas: 6, oil: 12, gdp: -0.15, diplo: 1.5, sec: 0.5 },
];
export const WAR_OPTS = [
  { l: "Peacetime", cost: 0, gilt: 0, labK: 0, sec: 0, demand: 0 },
  { l: "Coalition air and naval operations", cost: 8, gilt: 0.1, labK: 0, sec: 0.5, demand: 0.1 },
  { l: "Full mobilisation for a major war", cost: 60, gilt: 0.75, labK: 250, sec: 2, demand: 1 },
];
export const NATO_OPTS = [
  { l: "NATO as now", cost: 0, sec: 0, diplo: 0 },
  { l: "Lead a European defence pact with pooled buying", cost: -1.5, sec: 0.5, diplo: -0.5 },
  { l: "Leave NATO", cost: 0, sec: -3, diplo: 3 },
];
export const AUKUS_OPTS = [{ l: "AUKUS submarines as planned", save: 0, sec: 0 }, { l: "Cancel the UK's part of AUKUS", save: 2, sec: -0.7 }];
export const DETERRENT_OPTS = [
  { l: "Dreadnought submarines and Trident (current)", cost: 0, sec: 0 },
  { l: "Add an air-launched nuclear weapon", cost: 0.6, sec: 0.3 },
  { l: "Give up the nuclear deterrent", cost: -6, sec: -2 },
];
export const CONSCRIPT_OPTS = [
  { l: "None (all-volunteer forces)", cost: 0, serveK: 0, labK: 0, sec: 0 },
  { l: "National service: a year of military or civic service at 18 (2024 plan)", cost: 2.5, serveK: 30, labK: 15, sec: 0.2 },
  { l: "Selective conscription, Swedish-style (25,000 a year)", cost: 1.5, serveK: 30, labK: 25, sec: 0.5 },
  { l: "Universal military conscription, 18 months", cost: 15, serveK: 700, labK: 300, sec: 1.5 },
];
// gas, oil: % rise in wholesale prices; demand: % of GDP in the first year, fading; trade: lasting % of GDP
export const GEO_OPTS = [
  { l: "None", gas: 0, oil: 0, demand: 0, trade: 0, gilt: 0 },
  { l: "Energy price spike: wholesale gas doubles", gas: 100, oil: 20, demand: -0.5, trade: 0, gilt: 0.1 },
  { l: "Russia-NATO war in the Baltic", gas: 60, oil: 30, demand: -2, trade: -0.3, gilt: 0.4 },
  { l: "Strait of Hormuz closed", gas: 40, oil: 70, demand: -1, trade: -0.1, gilt: 0.2 },
  { l: "China blockades Taiwan", gas: 20, oil: 25, demand: -2.5, trade: -1, gilt: 0.3 },
  { l: "Global trade war: tariffs everywhere", gas: 0, oil: -10, demand: -1.2, trade: -0.6, gilt: 0.1 },
];

export const WORLD_LEVERS: LeverDef[] = [
  { k: "eu", group: TRADE_GROUP, label: "Relationship with the EU", unit: "", min: 0, max: 5, step: 1, opts: EU_OPTS.map((o) => o.l), help: "A customs union or membership means the EU's common tariff: your own tariffs and new trade deals stop applying. Each option takes years to negotiate and phase in." },
  { k: "tariffAll", group: TRADE_GROUP, label: "Tariff on all imports, on top of today's", unit: "%", min: -3, max: 100, step: 1, help: "The UK's average tariff is about 3%. Tariffs raise money and protect some firms, but push up prices and invite retaliation." },
  { k: "tariffChina", group: TRADE_GROUP, label: "Extra tariff on goods from China", unit: "%", min: 0, max: 200, step: 5 },
  { k: "tariffUS", group: TRADE_GROUP, label: "Retaliatory tariff on goods from the US", unit: "%", min: 0, max: 100, step: 5, help: "The US has charged 10% on most UK goods since 2025." },
  { k: "ftas", group: TRADE_GROUP, label: "New trade deals", unit: "", min: 0, max: 2, step: 1, opts: FTA_OPTS.map((o) => o.l) },
  { k: "chinaDecouple", group: TRADE_GROUP, label: "Cut trade with China", unit: "%", min: 0, max: 100, step: 5, help: "Share of trade with China ended by controls, bans and reshoring." },
  { k: "sanctionsRussia", group: TRADE_GROUP, label: "Sanctions on Russia", unit: "", min: 0, max: 2, step: 1, opts: SANCTION_OPTS.map((o) => o.l) },
  { k: "odaPp", group: FOREIGN_GROUP, label: "Overseas aid vs plan (0.3% of national income by 2027)", unit: "pp", min: -0.3, max: 1.5, step: 0.05, help: "0.4 takes aid back to the old 0.7% UN target. Change aid to particular countries under 'Aid by country'." },
  { k: "ukraineAid", group: FOREIGN_GROUP, label: "Military aid to Ukraine vs £3bn a year", unit: "£bn", min: -3, max: 40, step: 0.5 },
  { k: "deployTroops", group: FOREIGN_GROUP, label: "Extra troops deployed abroad", unit: "k", min: 0, max: 100, step: 1, help: "For example a reassurance force in Ukraine or a bigger presence in Estonia." },
  { k: "warFooting", group: FOREIGN_GROUP, label: "War footing", unit: "", min: 0, max: 2, step: 1, opts: WAR_OPTS.map((o) => o.l), help: "Full mobilisation moves the economy onto a war footing: defence spending of tens of billions, workers into the forces and industry, and higher borrowing costs." },
  { k: "nato", group: FOREIGN_GROUP, label: "Alliances", unit: "", min: 0, max: 2, step: 1, opts: NATO_OPTS.map((o) => o.l) },
  { k: "aukus", group: FOREIGN_GROUP, label: "AUKUS", unit: "", min: 0, max: 1, step: 1, opts: AUKUS_OPTS.map((o) => o.l) },
  { k: "deterrent", group: FOREIGN_GROUP, label: "Nuclear deterrent", unit: "", min: 0, max: 2, step: 1, opts: DETERRENT_OPTS.map((o) => o.l) },
  { k: "conscription", group: FOREIGN_GROUP, label: "Conscription", unit: "", min: 0, max: 3, step: 1, opts: CONSCRIPT_OPTS.map((o) => o.l) },
  { k: "geoShock", group: CRISIS_GROUP, label: "World crisis", unit: "", min: 0, max: 5, step: 1, opts: GEO_OPTS.map((o) => o.l), help: "A test scenario. In a sandbox game with world events on, the world chooses these, not you." },
];

const G = "Trade, foreign affairs and defence";
const OBR_BREXIT = { source: "OBR, Brexit analysis: long-run productivity 4% lower than had the UK stayed in the EU", url: "https://obr.uk/forecasts-in-depth/the-economy-forecast/brexit-analysis/" };
export const WORLD_PARAMS: Param[] = [
  { id: "wd_eu_scale", group: G, label: "Scale on the GDP effect of each EU option", value: 1, unit: "×", kind: "research", ...OBR_BREXIT, note: "Options recover part of the OBR's 4%: about 0.3% for the 2025 reset deals (government estimate), 1.2% for a customs union, 2.3% for the single market and 3.2% for membership (studies by NIESR, the CER and Aston University). Walking away from the TCA costs about 1.5% more.", step: 0.1 },
  { id: "wd_imports", group: G, label: "UK goods imports a year", value: 620, unit: "£bn", kind: "official", source: "ONS, UK trade (2024)", step: 10 },
  { id: "wd_imp_china", group: G, label: "Goods imports from China", value: 65, unit: "£bn", kind: "official", source: "ONS, UK trade in goods by country (2024)", step: 1 },
  { id: "wd_imp_us", group: G, label: "Goods imports from the US", value: 60, unit: "£bn", kind: "official", source: "ONS, UK trade in goods by country (2024)", step: 1 },
  { id: "wd_import_elast", group: G, label: "Fall in imports per 1% tariff", value: 2, unit: "%", kind: "research", source: "Trade elasticity estimates (Fontagné, Guimbard and Orefice, 2022: about 5 at the product level, lower for aggregate imports)", step: 0.1 },
  { id: "wd_pass", group: G, label: "Share of a tariff passed into consumer prices", value: 80, unit: "%", kind: "research", source: "Amiti, Redding and Weinstein (2019): US 2018 tariffs passed almost fully into import prices", step: 5 },
  { id: "wd_import_cpi", group: G, label: "Import content of the consumer basket", value: 25, unit: "%", kind: "research", source: "Bank of England estimates of import intensity of CPI (about 25 to 30%)", step: 1 },
  { id: "wd_tariff_gdp", group: G, label: "Lasting GDP loss per 1pp of average tariff, with retaliation", value: 0.11, unit: "% GDP", kind: "research", source: "Furceri, Hannan, Ostry and Rose (2018), Macroeconomic consequences of tariffs, IMF/NBER: a 3.6pp rise cuts output about 0.4% after five years", step: 0.01 },
  { id: "wd_retal", group: G, label: "Chance a partner retaliates against a targeted tariff", value: 70, unit: "%", kind: "assumption", note: "Applied as an expected cost: the GDP loss is scaled up by this share.", step: 5 },
  { id: "wd_china_gdp", group: G, label: "Lasting GDP loss from ending all trade with China", value: 0.7, unit: "% GDP", kind: "assumption", note: "China takes about 5% of UK exports and supplies about 10% of goods imports, many with few quick substitutes (batteries, electronics, APIs for medicines).", step: 0.05 },
  { id: "wd_china_cpi", group: G, label: "Price level rise from ending all trade with China", value: 1, unit: "%", kind: "assumption", step: 0.1 },
  { id: "wd_gdp_phase", group: G, label: "Years for a trade change to reach its full effect, after negotiation", value: 4, unit: "years", kind: "assumption", step: 1 },
  { id: "wd_gni", group: G, label: "Gross national income as a share of GDP", value: 98, unit: "%", kind: "official", source: "ONS, UK National Accounts (Blue Book)", step: 1 },
  { id: "wd_oda_reach", group: G, label: "People given humanitarian or health help per £1m of aid", value: 3500, unit: "people", kind: "assumption", note: "A wide range: from about 500 for complex programmes to over 10,000 for vaccines and cash transfers.", step: 100 },
  { id: "wd_deploy_cost", group: G, label: "Extra cost per 1,000 troops deployed abroad", value: 0.12, unit: "£bn/yr", kind: "assumption", note: "Operational allowances, logistics and rotation. The Afghanistan deployment cost about £4bn a year for 9,500 troops at its peak.", step: 0.01 },
  { id: "wd_nato_replace", group: G, label: "Extra defence needed a year to replace what NATO provides", value: 25, unit: "£bn", kind: "assumption", note: "US enablers (intelligence, air-to-air refuelling, strategic lift, missile defence) that the UK would have to buy itself to keep the same security.", step: 1 },
  { id: "wd_forces", group: G, label: "Regular armed forces today", value: 137, unit: "k", kind: "official", source: "MoD, Quarterly service personnel statistics, 2025", step: 1 },
  { id: "wd_security", group: G, label: "Security score today (0 to 10)", value: 6, unit: "", kind: "assumption", note: "A game measure: the UK's ability to deter and defend, built from the levers here and defence money above or below plan.", step: 0.5 },
  { id: "wd_sec_per_bn", group: G, label: "Security score per £10bn a year of extra defence", value: 0.5, unit: "", kind: "assumption", step: 0.05 },
];
