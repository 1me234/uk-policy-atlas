// Politics and elections: today's polls by group, Parliament, a seat calculator, and how the politics model works.
import React, { useMemo, useState } from "react";
import { Card, Loading, Page, Stat } from "../ui";
import { PollTable, ProjectedSeats, SeatBar, usePolData } from "../politics/PoliticsUI";
import { AXIS_SHORT, commonsFrom, GOV, majority, OUTCOMES, PARL, PolData, Polls, POL_PARAMS, seatsFor } from "../politics/model";
import { BILLS } from "../politics/game";

const staticPolls = (D: PolData): Polls => ({ order: D.poll.order, total: D.poll.total, shift: [0, 0, 0], appr: { total: 0, parts: [] },
  views: Object.fromEntries(Object.entries(D.poll.views).map(([v, rows]) => [v, rows.map(([name, n, base]) => ({ name, n, base, now: base, appr: 0 }))])) });

export default function Politics() {
  const D = usePolData();
  if (!D) return <Loading />;
  const m = majority(D.commons.seats, D.commons.sfAbstain);
  const polls = staticPolls(D), gi = D.poll.order.indexOf(GOV);
  const lead = D.poll.total[gi] - Math.max(...D.poll.total.filter((_, i) => i !== gi));
  return <Page title="Politics and elections" lede={<>Who would win an election now, who supports the government and who has turned away, and what Parliament would let a government do. The same model runs inside the <a href="#/sandbox">sandbox campaign</a>, where your budgets move the polls, Labour MPs can rebel, the Lords can delay, and elections can throw you out, and in the <a href="#/simulate">policy simulator</a>.</>}>
    <div className="grid g4">
      <Stat v={D.parties.find((p) => p.id === GOV)!.leader} l="Prime Minister (Labour)" d="since 20 July 2026" />
      <Stat v={`${m.majority}`} l="Government majority" d={`${m.gov} Labour MPs; working majority ${m.working} as Sinn Féin's 7 do not sit`} />
      <Stat v={`${lead >= 0 ? "+" : ""}${lead.toFixed(0)} pts`} l="Labour's poll lead" d={`${D.poll.pollster}, ${D.poll.fieldwork}`} />
      <Stat v="2029" l="Next general election" d={D.elections.next} />
    </div>
    <div className="grid g2" style={{ alignItems: "start", marginTop: 14 }}>
      <Card title="Voting intention" sub="Great Britain, excluding don't knows, by group." source={{ name: `${D.poll.pollster}, ${D.poll.fieldwork}`, url: D.poll.url }}><PollTable D={D} polls={polls} /></Card>
      <div>
        <Card title="House of Commons today" sub={`As of ${D.commons.asOf}. The dashed line is 326 seats.`} source={{ name: D.commons.source, url: D.commons.url, note: D.commons.note }}>
          <SeatBar D={D} seats={D.commons.seats} />
          <ProjectedSeats D={D} polls={polls} />
        </Card>
        <Card title="House of Lords" sub={D.lords.asOf} style={{ marginTop: 14 }} source={{ name: "UK Parliament, Lords membership by party", url: D.lords.url, note: D.lords.note }}>
          <SeatBar D={D} seats={D.lords.members} />
        </Card>
      </div>
    </div>
    <SeatCalculator D={D} />
    <Areas D={D} />
    <Card title="How the politics model works" style={{ marginTop: 14 }}>
      <div className="prose" style={{ fontSize: 13.5 }}>
        <p><b>Positions.</b> Every lever moves the government on three axes: {D.axes.join("; ")}. A £30bn (1% of GDP) rise in spending moves it about 0.6 points to the left; the death penalty for all murder about 2.4 points towards authoritarian; rejoining the EU 5 points towards Europe. Backsliding Acts move it towards authoritarian too. {D.axesNote}</p>
        <table><thead><tr><th>Party</th>{AXIS_SHORT.map((a) => <th key={a} className="n">{a}</th>)}</tr></thead><tbody>{D.parties.filter((p) => p.id !== "oth").map((p) => <tr key={p.id}><td>{p.name}{p.leader ? <span className="muted"> ({p.leader})</span> : null}</td>{p.pos.map((x, k) => <td key={k} className="n">{x.toFixed(1)}</td>)}</tr>)}</tbody></table>
        <p><b>Polls by group.</b> Each group in YouGov's tables starts at its published shares. A group's ideal point is the average position of the parties it votes for. A multinomial logit, calibrated so the starting shares are exact, moves votes as the government moves towards or away from each group (about {POL_PARAMS.beta} logits per point of distance) and as outcomes the group cares about change against the path inherited ({POL_PARAMS.valence} logits per approval point). Governments also lose {-POL_PARAMS.incumbency} approval points a year in office. National figures are the age groups weighted by YouGov's sample.</p>
        <table><thead><tr><th>Outcome</th><th>Unit</th><th className="n">18-24</th><th className="n">25-49</th><th className="n">50-64</th><th className="n">65+</th></tr></thead><tbody>{OUTCOMES.map((o) => <tr key={o.id}><td>{o.label}</td><td className="muted">{o.unit}</td>{(["y", "w", "m", "o"] as const).map((k) => <td key={k} className="n">{o.w[k]}</td>)}</tr>)}</tbody></table>
        <p><b>Seats.</b> 2024 results for 45 English counties, Scotland and Wales are shared across each area's seats with fixed seat-by-seat variation, and each seat's 2024 winner is fixed, so the model reproduces 2024 exactly. A poll swings every seat proportionally from 2024 (Restore Britain from Reform's 2024 vote). Northern Ireland's 18 seats stay as they are. This is rougher than a real MRP: it misses local tactical voting and incumbency.</p>
        <p><b>Parliament.</b> Each year's changes are grouped into bills: {BILLS.map((b) => b.name).join(", ")}, and one per Act changed. Labour MPs sit around {PARL.plp.map((x) => x.toFixed(1)).join(", ")} on the three axes; an MP rebels on conviction when a bill takes policy more than about {PARL.tolerance[0]} points beyond where the party sits, and in marginal seats when the bill alone costs Labour votes, more so when Labour polls below its 2024 share or the party is divided. Opposition parties vote for bills that move policy towards them. The Lords cannot touch money bills and can delay others by a year under the Parliament Acts, unless it is abolished. Every figure is a game assumption chosen for the atlas, there to be argued with.</p>
        <p><b>Elections</b> fall due by August 2029 and five years after each one; the Prime Minister can call one early. On polling day each party's share is drawn with an error of about 8%. The Elections (Postponement) Act stops them; the Electoral Administration (Ministerial Control) Act adds about 4 points to Labour's count.</p>
        <p className="muted">Sources: {D.source.name} (<a href={D.source.url} target="_blank" rel="noreferrer">tables</a>); <a href={D.poll.pdf} target="_blank" rel="noreferrer">YouGov tables</a>; <a href={D.elections.url} target="_blank" rel="noreferrer">next general election</a>. {D.elections.note}</p>
      </div>
    </Card>
  </Page>;
}

function SeatCalculator({ D }: { D: PolData }) {
  const [v, setV] = useState<number[]>(D.poll.total);
  const seats = useMemo(() => commonsFrom(D, seatsFor(D, v).gb), [D, v]);
  const m = majority(seats, D.commons.sfAbstain);
  const sum = v.reduce((a, b) => a + b, 0);
  return <Card title="Seat calculator" sub="Type any vote shares for Great Britain to see the Commons they would give. Shares are scaled to add up to 100." style={{ marginTop: 14 }}>
    <div className="controls" style={{ gap: 10 }}>{D.poll.order.map((p, i) => <label key={p} style={{ fontSize: 13 }}>{D.parties.find((x) => x.id === p)?.name}{" "}<input type="number" min={0} max={100} step={0.5} value={v[i]} style={{ width: 64 }} onChange={(e) => { const x = [...v]; x[i] = Math.max(0, +e.target.value || 0); setV(x); }} />%</label>)}
      <button className="seg" onClick={() => setV(D.poll.total)}>Back to the latest poll</button></div>
    {Math.abs(sum - 100) > 0.5 && <div className="muted" style={{ fontSize: 12 }}>These add up to {sum.toFixed(1)}%; scaled to 100.</div>}
    <SeatBar D={D} seats={seats} />
    <div style={{ fontSize: 13 }}>{m.majority > 0 ? `Labour majority of ${m.majority}.` : (seats[m.largest] ?? 0) >= 326 ? `${D.parties.find((p) => p.id === m.largest)?.name} majority.` : `Hung parliament: ${D.parties.find((p) => p.id === m.largest)?.name} largest with ${seats[m.largest]} seats.`}</div>
  </Card>;
}

function Areas({ D }: { D: PolData }) {
  const now = useMemo(() => seatsFor(D, D.poll.total), [D]);
  const top = (r: Record<string, number>) => Object.entries(r).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([p, n]) => `${D.parties.find((x) => x.id === p)?.name ?? p} ${n}`).join(", ");
  return <Card title="2024 results and today's projection by area" sub="English ceremonial counties, Scotland and Wales." style={{ marginTop: 14 }} source={D.source}>
    <div className="scroll" style={{ maxHeight: 420, overflow: "auto" }}><table><thead><tr><th>Area</th><th className="n">Seats</th><th>Won in 2024</th><th>On today's poll</th><th className="n">Labour 2024</th><th className="n">Reform 2024</th></tr></thead><tbody>
      {D.areas.map((a, i) => <tr key={a.name}><td>{a.name}</td><td className="n">{a.seats}</td><td style={{ fontSize: 12.5 }}>{top(a.won as Record<string, number>)}</td><td style={{ fontSize: 12.5 }}>{top(now.byArea[i].seats)}</td><td className="n">{(a.share.lab ?? 0).toFixed(1)}%</td><td className="n">{(a.share.ref ?? 0).toFixed(1)}%</td></tr>)}
    </tbody></table></div>
  </Card>;
}
