// Uncertainty bands: rerun the model with its uncertain parameters drawn at random.
//
// Each draw multiplies every uncertain parameter by a factor from a triangular distribution centred on 1:
// assumptions (modelling choices made here) vary by up to ±40%, research estimates by ±25%, and the OBR's fiscal
// multipliers by ±25%. Other official figures (today's waiting list, the dwelling stock, OBR baseline numbers)
// stay fixed, since they describe where the country is rather than how it responds. Shares stay between 0 and 1.
// The bands show the 10th to 90th percentile of the draws: the model's own uncertainty, not a forecast of shocks.
import { PARAMS } from "../sim/params";
import type { ParamValues } from "../sim/params";
import type { Result } from "../sim/engine";

const RESPONSE_UNITS = new Set(["×", "%", "pp", "pp per %", "% of GDP", "% GDP", "× flow", "", "beds", "pp per year", "pp/yr", "% of output", "% of output/yr", "£bn/yr", "k/yr", "£m"]);
export const WIDTH = { assumption: 0.4, research: 0.25, official: 0.25 } as const;
export const UNCERTAIN = PARAMS.filter((p) => {
  if (p.min === 0 && p.max === 1 && p.step === 1) return false; // switches
  if (p.unit === "years") return false;
  if (p.kind === "official") return p.group === "Fiscal multipliers";
  return RESPONSE_UNITS.has(p.unit) || /\bper\b/i.test(p.label) || p.id.startsWith("dl_");
});

/** Small seeded generator so a set of draws can be repeated. */
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

export function drawParams(P: ParamValues, r: () => number, scale = 1): ParamValues {
  const out = { ...P };
  for (const p of UNCERTAIN) {
    const w = WIDTH[p.kind] * scale, m = 1 + w * (r() + r() - 1);
    let v = P[p.id] * m;
    if (p.max != null && p.max <= 1 && p.min === 0) v = Math.min(1, Math.max(0, v));
    out[p.id] = v;
  }
  return out;
}

export type Band = { lo: number[]; mid: number[]; hi: number[] };
const q = (xs: number[], f: number) => { const s = [...xs].sort((a, b) => a - b); const i = (s.length - 1) * f, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
export function band(runs: number[][]): Band {
  const n = runs[0]?.length ?? 0, col = (t: number) => runs.map((r) => r[t]);
  return { lo: [...Array(n).keys()].map((t) => q(col(t), 0.1)), mid: [...Array(n).keys()].map((t) => q(col(t), 0.5)), hi: [...Array(n).keys()].map((t) => q(col(t), 0.9)) };
}

export type Draws = { results: Result[]; base: Result[] };
/**
 * Run `n` draws in small batches so the page stays responsive. `run(P)` returns the plan's result and the
 * baseline's under the same parameters (so differences from the baseline are like for like).
 */
export function runDraws(n: number, P: ParamValues, run: (P: ParamValues) => [Result, Result], onDone: (d: Draws) => void, seed = 7, onProgress?: (k: number) => void) {
  const r = rng(seed), results: Result[] = [], base: Result[] = [];
  let i = 0, stop = false;
  const step = () => {
    if (stop) return;
    const until = Math.min(n, i + 4);
    for (; i < until; i++) { const [a, b] = run(drawParams(P, r)); results.push(a); base.push(b); }
    onProgress?.(i);
    if (i < n) setTimeout(step, 0); else onDone({ results, base });
  };
  setTimeout(step, 0);
  return () => { stop = true; };
}
