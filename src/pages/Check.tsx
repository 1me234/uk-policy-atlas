// Model check: replay past UK policies through today's model and compare with what was measured.
import React, { useMemo } from "react";
import { useData } from "../lib";
import { Card, Loading, Page } from "../ui";
import { buildBaseline, simulate, ZERO } from "../sim/engine";
import { simulateSchedule } from "../sim/campaign";
import { defaultParams, ParamValues } from "../sim/params";
import { CASES, verdict } from "../plan/replay";

const TONE: Record<string, string> = { close: "GREEN", "model overshoots": "AMBER", "model undershoots": "AMBER", "wrong direction": "RED", off: "RED" };

export default function Check() {
  const d = useData("fiscal", "spending", "nhs_performance", "welfare", "civil_service", "councils", "sim_params", "major_projects");
  const B = useMemo(() => d && buildBaseline(...(d as [any, any, any, any, any, any, any, any])), [d]);
  const P = useMemo(() => defaultParams() as ParamValues, []);
  const rows = useMemo(() => {
    if (!B) return null;
    const R0 = simulate(B, ZERO, P);
    return CASES.map((c) => { const R = simulateSchedule(B, c.turns, P, R0); return { c, tests: c.tests.map((t) => { const m = t.model(R, R0); return { t, m, v: verdict(m, t.actual) }; }) }; });
  }, [B, P]);
  if (!rows) return <Loading />;
  const close = rows.flatMap((r) => r.tests).filter((x) => x.v === "close").length, all = rows.flatMap((r) => r.tests).length;
  return <Page title="Model check: past policies" lede={<>Policies the UK actually tried, rebuilt from the simulator's levers and run on today's economy, then compared with what was measured or with the official evaluation. Rates are used as they were; cash is scaled by the growth of the economy. The model lands close on {close} of {all} checks. Where it misses, the note says why and which parameter to change.</>}>
    {rows.map(({ c, tests }) => <Card key={c.id} title={c.name} sub={c.when} style={{ marginBottom: 14 }}>
      <p style={{ margin: "4px 0 8px" }}>{c.summary}</p>
      {c.scale && <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>{c.scale}</div>}
      <table><thead><tr><th>Check</th><th className="n">Model</th><th className="n">Measured</th><th>Verdict</th></tr></thead><tbody>
        {tests.map(({ t, m, v }) => <tr key={t.label}><td><b>{t.label}</b><div className="muted" style={{ fontSize: 12 }}>{t.url ? <a href={t.url} target="_blank" rel="noreferrer">{t.source}</a> : t.source}{t.note ? `. ${t.note}` : ""}</div></td>
          <td className="n">{m.toFixed(t.dp)} {t.unit}</td><td className="n">{t.actual.toFixed(t.dp)} {t.unit}</td><td><span className={`pill ${TONE[v] ?? ""}`}>{v}</span></td></tr>)}
      </tbody></table>
      <div className="flag gap" style={{ marginTop: 10 }}>{c.lesson}</div>
    </Card>)}
    <div className="muted" style={{ fontSize: 12.5 }}>These checks are rough by design: the economy, the baseline and everything else happening at the time differ from today. They show where the model is weakest, not a score. Delivery limits and every parameter can be changed on the simulator's Parameters tab.</div>
  </Page>;
}
