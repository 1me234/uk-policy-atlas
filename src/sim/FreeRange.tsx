// A lever with no fixed limits: the slider covers the usual range, and the box next to it takes any value.
// When a value is typed beyond the usual range the slider stretches to include it.
import React from "react";

export function FreeRange({ value, min, max, step, onChange, onReset, label, floor, ceil }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void; onReset?: () => void; label: string; floor?: number; ceil?: number }) {
  const span = Math.max(step, max - min);
  const lo = value < min ? value - span * 0.5 : min, hi = value > max ? value + span * 0.5 : max;
  const clamp = (v: number) => Math.min(ceil ?? Infinity, Math.max(floor ?? -Infinity, v));
  return <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
    <input type="range" min={Math.max(floor ?? -Infinity, lo)} max={Math.min(ceil ?? Infinity, hi)} step={step} value={value} onChange={(e) => onChange(+e.target.value)} onDoubleClick={onReset} aria-label={label} style={{ flex: 1, minWidth: 0 }} />
    <input type="number" value={value} step={step} onChange={(e) => { if (e.target.value === "" || e.target.value === "-") return; const v = +e.target.value; if (isFinite(v)) onChange(clamp(v)); }} aria-label={`${label}: exact value`} title="Type any value: there is no fixed limit" style={{ width: 72, textAlign: "right", background: "var(--panel)", color: "var(--ink)", border: "1px solid var(--line)", borderRadius: 6, padding: "3px 6px", font: "inherit", fontSize: 12.5 }} />
  </div>;
}
