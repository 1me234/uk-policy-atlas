// The justice tab: sentences by offence group, who works and what it is worth, the legal hurdles and how to clear
// them through the statute book, where outdoor crews are sent, and the public and international reaction.
import React from "react";
import { fmt } from "../lib";
import type { Levers, Result } from "../sim/engine";
import { crewShares, needOf, OFFENCES, REGIONS, WORK } from "../sim/justice";
import type { ParamValues } from "../sim/params";

type Props = {
  R: Result; t: number; L: Levers; P: ParamValues; years: string[];
  setCrews?: (c: Record<string, number> | undefined) => void; // change where crews go (sandbox draft)
  openLaw?: (title: string) => void; // open an Act in the law editor
  setLever?: (k: keyof Levers, v: number) => void;
};

const H = ({ children }: { children: React.ReactNode }) => <h4 style={{ margin: "14px 0 6px", fontSize: 12, textTransform: "uppercase", letterSpacing: ".05em", color: "var(--muted)" }}>{children}</h4>;
const k1 = (x: number) => fmt.n(x * 1000);

export function JusticePanel({ R, t, L, P, years, setCrews, openLaw, setLever }: Props) {
  const S = R.S, B = R.SB, T = years.length - 1;
  const at = (a: number[], i = t) => a[i] ?? 0;
  const cap = at(S.sentStatuteOn) > 0.5 ? Infinity : P.jl_cap_pct / 100;
  const work = Math.round(L.crewWork ?? 0), sh = crewShares(L.crews);
  const crewNow = at(S.plCrew), crewEnd = at(S.plCrew, T);
  const hurdles = hurdleList(R, t, L, P);
  const netCost = (i: number) => (S.plCostRun[i] - B.plCostRun[i]) + (S.plCostLegal[i] - B.plCostLegal[i]) - (S.plSaved[i] - B.plSaved[i]) - (S.plRevenue[i] - B.plRevenue[i]) + (S.jlCostCommunity[i] - B.jlCostCommunity[i]) + (S.prisonPop[i] - B.prisonPop[i]) * P.prison_cost / 1000;
  return <div style={{ fontSize: 13 }}>
    <div className="muted" style={{ fontSize: 12.5 }}>A simulation option, modelled so the costs, legal hurdles and effects can be weighed; not a recommendation. England and Wales only: justice is devolved in Scotland and Northern Ireland. Set the levers under <b>Sentencing</b> and <b>Penal labour and community sentences</b>; every number below comes from parameters you can change in the simulator.</div>

    <H>Sentences by offence group, {years[t]}</H>
    <table><thead><tr><th>Offence group</th><th className="n">Share of prisoners</th><th className="n">Years served now</th><th className="n">Change in force</th><th className="n">Years served</th></tr></thead><tbody>
      {OFFENCES.map((o) => { const raw = (1 + (L.sentAll ?? 0) / 100) * (1 + ((L as any)[o.k] ?? 0) / 100) - 1, m = Math.min(cap, raw), D = P[`jl_served_${o.id}`];
        return <tr key={o.id}><td>{o.label}</td><td className="n">{fmt.pct(P[`jl_share_${o.id}`] * 100, 0)}</td><td className="n">{fmt.n(D, 1)}</td>
          <td className="n" style={{ color: m > 0 ? "var(--red)" : m < 0 ? "var(--green)" : undefined }}>{m === 0 ? "–" : `${m > 0 ? "+" : ""}${fmt.n(m * 100)}%`}{raw > cap && <span className="muted" title="Capped by statutory maxima until the Sentencing Act 2020 is amended"> (capped)</span>}</td>
          <td className="n">{fmt.n(D * (1 + m), 1)}</td></tr>; })}
    </tbody></table>
    <div className="muted" style={{ fontSize: 12 }}>Longer terms only add prisoners once people would otherwise have been released, so long sentences take years to bite. {at(S.sentStatuteOn) > 0.5 ? "Parliament sets tariffs: changes reach courts within a year." : `Courts apply changes through Sentencing Council guidelines over ${P.jl_guideline_years} years.`}</div>
    <div className="kv" style={{ marginTop: 6 }}>
      <div>Prison population</div><div><b>{k1(at(S.prisonPop))}</b> <span className="muted">(baseline {k1(at(B.prisonPop))}; {years[T]}: {k1(at(S.prisonPop, T))} vs {k1(at(B.prisonPop, T))})</span></div>
      <div>Places</div><div style={{ color: at(S.prisonCap) < at(S.prisonPop) ? "var(--red)" : undefined }}>{k1(at(S.prisonCap))} {at(S.prisonCap) < at(S.prisonPop) ? `: ${k1(at(S.prisonPop) - at(S.prisonCap))} short` : ""}</div>
      <div>Crime vs baseline</div><div>{fmt.pct(at(S.jlCrimePct) - at(B.jlCrimePct), 1)} <span className="muted">(deterrence and incapacitation; {years[T]}: {fmt.pct(at(S.jlCrimePct, T) - at(B.jlCrimePct, T), 1)})</span></div>
      <div>Community orders instead of prison</div><div>{k1(at(S.jlCommunity))} a year</div>
      <div>Unpaid work</div><div>{fmt.n(at(S.jlUpwHours), 1)}m hours, worth {fmt.gbp(at(S.jlUpwValue), "bn")} <span className="muted">(now {fmt.n(at(B.jlUpwHours), 1)}m)</span></div>
    </div>

    <H>Penal labour, {years[t]}</H>
    <div className="kv">
      <div>Working inside prison</div><div>{k1(at(S.plInside))} <span className="muted">(now {k1(at(B.plInside))})</span></div>
      <div>On outdoor crews</div><div>{k1(crewNow)}{at(S.plCrewRestrained) > 0 ? `, of whom ${k1(at(S.plCrewRestrained))} restrained` : ""} <span className="muted">({years[T]}: {k1(crewEnd)})</span></div>
      <div>Hours worked</div><div>{fmt.n(at(S.plHours), 1)}m <span className="muted">(now {fmt.n(at(B.plHours), 1)}m)</span></div>
      <div>Value of the work</div><div>{fmt.gbp(at(S.plValue), "bn")} <span className="muted">(now {fmt.gbp(at(B.plValue), "bn")}); of which crews {fmt.gbp(at(S.plCrewValue), "bn")}</span></div>
      <div>Paid jobs displaced</div><div>{k1(at(S.plDisplacedJobs))} <span className="muted">({fmt.pct(P.pl_reabsorb * 100, 0)} find other work)</span></div>
      <div>Officers supervising</div><div>{k1(at(S.plSupervisors))}</div>
      <div>Absconds a year</div><div>{fmt.n(at(S.plEscapes))}</div>
      <div>Net cost to the state</div><div><b>{fmt.gbp(netCost(t), "bn")}</b> <span className="muted">a year, including prison places ({years[T]}: {fmt.gbp(netCost(T), "bn")})</span></div>
    </div>
    <div className="muted" style={{ fontSize: 12 }}>Crews work at about {fmt.pct(P.pl_crew_prod * 100, 0)} of a paid labourer's output ({fmt.pct(P.pl_crew_prod * P.pl_chain_prod * 100, 0)} when restrained). Running costs cover officers, transport, tools, security, camps for crews sent away from where they are held, workshops and prisoner pay; the state saves what it would have paid contractors for work the crews do instead.</div>

    {(Math.round(L.deathPenalty ?? 0) > 0 || at(S.dpExecuted, T) > 0) && <>
      <H>Death penalty, {years[t]}</H>
      <div className="kv">
        <div>In force</div><div>{at(S.dpStatuteOn) > 0.5 ? (at(S.dpOn) > 0.5 ? "Yes, by Act" : "Act in force; lever off") : "No: needs the Capital Punishment Act"}</div>
        <div>Death sentences a year</div><div>{fmt.n(at(S.dpSentenced))} <span className="muted">({years[T]}: {fmt.n(at(S.dpSentenced, T))})</span></div>
        <div>Awaiting execution or appeal</div><div>{fmt.n(at(S.dpRow))}</div>
        <div>Executed so far</div><div><b>{fmt.n(at(S.dpExecuted))}</b> <span className="muted">(by {years[T]}: {fmt.n(at(S.dpExecuted, T))})</span></div>
        <div>Expected innocent people executed</div><div style={{ color: at(S.dpWrongful, T) > 0 ? "var(--red)" : undefined }}>{fmt.n(at(S.dpWrongful), 1)} <span className="muted">(by {years[T]}: {fmt.n(at(S.dpWrongful, T), 1)}; at {fmt.pct(P.dp_error * 100, 1)} of those sentenced{Math.round(L.dpAppeals ?? 0) ? `, ×${P.dp_error_fast} with expedited appeals` : ""}, half caught on appeal)</span></div>
        <div>Extra cost</div><div>{fmt.gbp(at(S.dpCost), "bn")} a year <span className="muted">(capital trials and appeals, and death row)</span></div>
      </div>
      <div className="muted" style={{ fontSize: 12 }}>Executions wait {Math.round(L.dpAppeals ?? 0) ? P.dp_lag_fast : P.dp_lag_full} years for appeals; {fmt.pct(P.dp_exec_share * 100, 0)} of sentences are carried out. Deterrence is set to {fmt.n(P.dp_deter, 1)} murders prevented per execution (the research finds no reliable effect; change it in the simulator's parameters).</div>
    </>}

    <H>Legal hurdles</H>
    {hurdles.map((h) => <div key={h.id} className="card" style={{ padding: "7px 10px", marginBottom: 6, borderLeft: `3px solid ${h.status === "blocking" ? "var(--red)" : h.status === "cleared" ? "var(--green)" : "var(--line, #ccc)"}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{h.title}</b><span className="pill">{{ blocking: "In the way", cleared: "Cleared", idle: "Not engaged", info: "Note" }[h.status]}</span></div>
      <div style={{ fontSize: 12.5, marginTop: 3 }}>{h.text}</div>
      {h.fix && (openLaw || setLever) && h.status === "blocking" && <div style={{ marginTop: 4 }}>{h.fix.map((f) => f.act && openLaw ? <button key={f.label} className="seg" style={{ fontSize: 11.5, padding: "2px 7px", marginRight: 4 }} onClick={() => openLaw(f.act!)}>{f.label}</button>
        : f.lever && setLever ? <button key={f.label} className="seg" style={{ fontSize: 11.5, padding: "2px 7px", marginRight: 4 }} onClick={() => setLever(f.lever!.k, f.lever!.v)}>{f.label}</button> : null)}</div>}
    </div>)}

    <H>Where outdoor crews go: {WORK[work]?.label.toLowerCase()}</H>
    <div className="muted" style={{ fontSize: 12, marginBottom: 4 }}>Need is the England and Wales average of public spending per head on this kind of work over the region's (HM Treasury Country and Regional Analysis, 2023-24): above 1 means less is spent there. Crews sent where less is spent displace fewer paid jobs, but crews sent away from where prisoners are held need camps and travel. {L.crews ? "Shares are yours." : "By default crews work where prisoners are held (by population)."} You can also send crews from a region on the UK map.</div>
    <table><thead><tr><th>Region</th><th className="n">Need</th><th className="n">Share</th><th className="n">Crew members</th><th className="n">Work done</th></tr></thead><tbody>
      {[...REGIONS].sort((a, b) => needOf(b.code, work) - needOf(a.code, work)).map((r) => { const n = needOf(r.code, work), s = sh[r.code];
        return <tr key={r.code}><td>{r.name}</td><td className="n" style={{ color: n > 1.15 ? "var(--red)" : undefined }}>{fmt.n(n, 2)}</td>
          <td className="n">{setCrews ? <input type="number" min={0} max={100} step={5} value={Math.round(s * 100)} style={{ width: 56 }} aria-label={`Share of crews in ${r.name}`}
            onChange={(e) => { const cur = Object.fromEntries(REGIONS.map((x) => [x.code, Math.round(sh[x.code] * 100)])); cur[r.code] = Math.max(0, +e.target.value); setCrews(cur); }} /> : fmt.pct(s * 100, 0)}</td>
          <td className="n">{fmt.n(crewNow * s * 1000)}</td><td className="n">{fmt.gbp(at(S.plCrewValue) * s, "bn")}</td></tr>; })}
    </tbody></table>
    {setCrews && <div className="controls" style={{ marginTop: 6 }}>
      <button className="seg" onClick={() => setCrews(Object.fromEntries(REGIONS.map((r) => [r.code, Math.round(Math.max(0, needOf(r.code, work) - 0.85) * 100)])))}>Send crews where need is greatest</button>
      <button className="seg" onClick={() => setCrews(undefined)}>Keep crews near prisons</button>
    </div>}
    <div className="muted" style={{ fontSize: 12 }}>Shares are weights: they are scaled to add to 100%.</div>

    <H>Reaction</H>
    <div className="kv">
      <div>Public reaction</div><div>{fmt.n(at(S.plSupport))} <span className="muted">out of 100 (50 = no change). A game mechanic, not polling: majorities tend to back making prisoners work and tougher sentences; visible restraint and hiring prisoners to firms are far more divisive.</span></div>
      <div>Legal challenge risk</div><div>{fmt.n(at(S.legalRisk), 1)} / 10 <span className="muted">(baseline {fmt.n(at(B.legalRisk), 1)})</span></div>
      <div>Diplomatic friction</div><div>{fmt.n(at(S.diplomatic), 1)} / 10 <span className="muted">(baseline {fmt.n(at(B.diplomatic), 1)})</span></div>
    </div>
  </div>;
}

type Hurdle = { id: string; title: string; status: "blocking" | "cleared" | "idle" | "info"; text: string; fix?: { label: string; act?: string; lever?: { k: keyof Levers; v: number } }[] };
/** The legal hurdles the levers in force run into at year t, and the laws or levers that clear them. */
export function hurdleList(R: Result, t: number, L: Levers, P: ParamValues): Hurdle[] {
  const S = R.S, at = (a: number[]) => a[t] ?? 0;
  const chains = at(S.plChainsOn) > 0.5 || Math.round(L.plLesser ?? 0) === 3 || Math.round(L.plSerious ?? 0) === 3, life = Math.round(L.plSerious ?? 0) === 3;
  const stat = at(S.plStatuteOn) > 0.5, sentStat = at(S.sentStatuteOn) > 0.5, echr = Math.round(at(S.echr)), inE = echr < 3;
  const sentChange = ["sentAll", ...OFFENCES.map((o) => o.k)].some((k) => (L as any)[k]);
  const maxRaw = Math.max(0, ...OFFENCES.map((o) => (1 + (L.sentAll ?? 0) / 100) * (1 + ((L as any)[o.k] ?? 0) / 100) - 1)) * 100;
  return [
    { id: "r49", title: "Prison Rules 1999, rule 49: no restraint as punishment", status: !(chains || life) ? "idle" : stat ? "cleared" : "blocking",
      text: stat ? "Cleared by statute: restrained and lifelong labour have a legal basis in an Act, which UK courts cannot strike down." : "Restraints may be used only for safe custody, never as punishment, and the Prison Act 1952 gives no power to change that by rules alone. Without an Act, judicial review quashes about 85% of a restrained-labour scheme and all of lifelong labour.",
      fix: [{ label: "Enact the Penal Labour Act", act: "Penal Labour Act" }, { label: "Amend the Prison Act 1952", act: "Prison Act 1952" }] },
    { id: "a3", title: "ECHR Article 3: inhuman or degrading treatment", status: !(chains || life || Math.round(L.wholeLife ?? 0) === 2) ? "idle" : inE ? "blocking" : "cleared",
      text: inE ? `Article 3 cannot be derogated from (Article 15(2)). ${echr === 0 ? "With the Human Rights Act in force, UK courts can declare an Act incompatible but not strike it down; " : "Without the Human Rights Act, cases go straight to Strasbourg; "}the European Court finds a violation about three years in, with awards and Committee of Ministers supervision. Whole-life terms need a real prospect of review (Vinter v UK, 2013).` : "The UK has left the Convention. The UN Convention Against Torture and the ICCPR still apply in international law, but with no individual complaint route the UK has accepted.",
      fix: [{ label: "Repeal the Human Rights Act (cases still reach Strasbourg)", act: "Human Rights Act 1998" }, { label: "Leave the ECHR (sets the Convention lever)", lever: { k: "echr", v: 3 } }] },
    { id: "a4", title: "ECHR Article 4 and ILO Convention 29: forced labour", status: Math.round(L.plPrivate ?? 0) ? "blocking" : (L.plLesser || L.plSerious) ? "cleared" : "idle",
      text: Math.round(L.plPrivate ?? 0) ? "Hiring prisoners out to firms breaches ILO C29 Article 2(2)(c) unless they consent and work on near-market terms. The UK can denounce C29 only in the year from 1 May 2032. Goods made with convict labour are barred from the US (Tariff Act 1930 s.307)." : "Work required in the ordinary course of detention, under public control, is not forced labour (Article 4(3)(a); Stummer v Austria, 2011), so compulsory work and public crews are lawful.",
      fix: [{ label: "Keep the labour on public works", lever: { k: "plPrivate", v: 0 } }] },
    { id: "sc", title: "Sentencing Council guidelines and statutory maxima", status: !sentChange ? "idle" : sentStat ? "cleared" : maxRaw > P.jl_cap_pct ? "blocking" : "info",
      text: sentStat ? "Parliament now sets tariffs and maxima: changes take effect within a year and are not capped." : `Courts must follow the Council's guidelines (Sentencing Act 2020 s.59), so changes phase in over ${P.jl_guideline_years} years. Average sentences can rise by up to ${P.jl_cap_pct}% within today's maximum penalties${maxRaw > P.jl_cap_pct ? `; your largest setting (+${Math.round(maxRaw)}%) is capped` : ""}.`,
      fix: [{ label: "Amend the Sentencing Act 2020", act: "Sentencing Act 2020" }] },
    { id: "upw", title: "Unpaid work: 40 to 300 hours an order", status: (L.upwHours ?? 0) > 150 ? "info" : "idle",
      text: "Schedule 9 of the Sentencing Code caps an order at 300 hours. The game lets you go as far as you like; in law, averages beyond about +150% need the cap raised (an amendment to the Sentencing Act 2020).", fix: [{ label: "Amend the Sentencing Act 2020", act: "Sentencing Act 2020" }] },
    { id: "dp", title: "Death penalty: abolished by statute and treaty", status: !Math.round(L.deathPenalty ?? 0) ? "idle" : at(S.dpStatuteOn) > 0.5 ? (inE ? "blocking" : "cleared") : "blocking",
      text: at(S.dpStatuteOn) < 0.5 ? "The Murder (Abolition of Death Penalty) Act 1965 and the Crime and Disorder Act 1998 s.36 abolished it, and repealing them does not revive it (Interpretation Act 1978 s.16). Courts cannot pass a death sentence until an Act restores it." : inE ? "The Act is in force, but inside the ECHR Protocols 6 and 13 forbid it with no exceptions, and Strasbourg's Rule 39 interim measures halt nearly all executions." : "Restored by Act. Outside the ECHR, Protocols 6 and 13 no longer bind the UK; the ICCPR Second Optional Protocol (ratified 1999) has no withdrawal clause, so the UN treats it as a continuing breach, with no binding enforcement.",
      fix: at(S.dpStatuteOn) < 0.5 ? [{ label: "Enact the Capital Punishment Act", act: "Capital Punishment Act" }] : inE ? [{ label: "Leave the ECHR (sets the Convention lever)", lever: { k: "echr", v: 3 } }] : undefined },
    { id: "cap", title: "Prison places", status: at(S.prisonPop) > at(S.prisonCap) ? "blocking" : "idle",
      text: `${fmt.n(at(S.prisonPop) * 1000)} prisoners for ${fmt.n(at(S.prisonCap) * 1000)} places. Each new place costs about £${P.cost_per_place}m and takes three years to build; each prisoner costs about £${P.prison_cost}k a year.`,
      fix: [{ label: "Build prisons (+£2bn a year)", lever: { k: "prisonCapital", v: Math.max(2, L.prisonCapital ?? 0) } }] },
    { id: "staff", title: "Officers to supervise crews", status: at(S.plSupervisors) > 0.5 ? "info" : "idle",
      text: `About ${fmt.n(at(S.plSupervisors) * 1000)} officers are needed. Crews ramp up over two years while they are recruited and trained; the prison service already struggles to retain staff.` },
  ];
}

/** On the UK map: penal labour crews in one region of England and Wales, and a way to send more there. */
export function CrewsHere({ region, L, send }: { region: string; L?: Levers; send?: (crews: Record<string, number> | undefined) => void }) {
  const r = REGIONS.find((x) => x.code === region);
  if (!r) return <div className="muted" style={{ fontSize: 12.5 }}>Justice is devolved here, so the sandbox's penal labour crews (England and Wales) are not sent to this area.</div>;
  const work = Math.round(L?.crewWork ?? 0), sh = crewShares(L?.crews), cur = Object.fromEntries(REGIONS.map((x) => [x.code, Math.round(sh[x.code] * 100)]));
  const outdoor = Math.round(L?.plLesser ?? 0) >= 2 || Math.round(L?.plSerious ?? 0) >= 2;
  return <div style={{ fontSize: 12.5 }}>
    <table><tbody>{WORK.map((w, i) => { const n = needOf(region, i); return <tr key={w.label} style={{ fontWeight: i === work ? 600 : undefined }}><td>{w.label}</td><td className="n" style={{ color: n > 1.15 ? "var(--red)" : undefined }}>need {fmt.n(n, 2)}</td></tr>; })}</tbody></table>
    <div className="muted" style={{ fontSize: 11.5 }}>Need: England and Wales spending per head on that kind of work over {r.name}'s (HM Treasury, 2023-24). Above 1 means less is spent here.</div>
    {L ? <>
      <div style={{ margin: "6px 0 4px" }}>Share of your game's outdoor crews here: <b>{fmt.pct(sh[region] * 100, 0)}</b>{L.crews ? "" : " (by default, where prisoners are held)"}.{!outdoor && <span className="muted"> No outdoor crews yet: set penal labour to outdoor crews in the sandbox.</span>}</div>
      {send && <div className="controls" style={{ margin: 0 }}>
        <button className="seg" onClick={() => send({ ...cur, [region]: cur[region] + 20 })}>Send more crews here</button>
        <button className="seg" onClick={() => send({ ...cur, [region]: 0 })}>Send none here</button>
      </div>}
    </> : <div className="muted">Pick a sandbox game above to send penal labour crews here.</div>}
  </div>;
}
