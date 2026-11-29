import React, { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

export const RouteCtx = createContext<{ group: string; label: string }>({ group: "", label: "" });

export function Page({ title, lede, children, right }: { title: string; lede?: React.ReactNode; children: React.ReactNode; right?: React.ReactNode }) {
  const r = useContext(RouteCtx);
  return <div className="page"><div className="page-head"><div>{r.group && <div className="eyebrow">{r.group}</div>}<h1>{title}</h1>{lede && <div className="lede">{lede}</div>}</div>{right && <div className="page-actions">{right}</div>}</div>{children}</div>;
}
export function Card({ title, sub, children, source, style }: { title?: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode; source?: Src | Src[]; style?: React.CSSProperties }) {
  const id = useId();
  return <section className="card" style={style} aria-labelledby={title ? id : undefined}>{title && <h2 id={id}>{title}</h2>}{sub && <div className="sub">{sub}</div>}{children}{source && <Source s={source} />}</section>;
}
export type Src = { name: string; url?: string; file?: string; note?: string };
export function Source({ s }: { s: Src | Src[] }) {
  const list = Array.isArray(s) ? s : [s];
  return <div className="src"><span className="src-k">Source</span> {list.map((x, i) => <span key={i}>{i > 0 && "; "}{x.url ? <a href={x.url} target="_blank" rel="noreferrer">{x.name}</a> : x.name}{x.file && <> (<a href={x.file} target="_blank" rel="noreferrer">file</a>)</>}</span>)}{list.some((x) => x.note) && <div>{list.map((x) => x.note).filter(Boolean).join(" ")}</div>}</div>;
}
export function Stat({ v, l, d, color }: { v: React.ReactNode; l: React.ReactNode; d?: React.ReactNode; color?: string }) {
  return <div className="card stat"><div className="v" style={{ color }}>{v}</div><div className="l">{l}</div>{d && <div className="d muted">{d}</div>}</div>;
}
export function Pill({ v }: { v?: string | null }) {
  if (!v) return <span className="pill">–</span>;
  const k = v.startsWith("Exempt") ? "Exempt" : v;
  return <span className={`pill ${k}`} title={v}>{k.length > 14 ? k.slice(0, 14) + "…" : k}</span>;
}
export type Col<T> = { k: string; h: string; v: (r: T) => any; f?: (r: T) => React.ReactNode; n?: boolean; w?: number };
export function Table<T>({ rows, cols, onRow, initial, max = 400 }: { rows: T[]; cols: Col<T>[]; onRow?: (r: T) => void; initial?: string; max?: number }) {
  const [sk, setSk] = useState(initial ?? cols[0].k);
  const [dir, setDir] = useState(-1);
  const sorted = useMemo(() => {
    const c = cols.find((c) => c.k === sk)!;
    return [...rows].sort((a, b) => { const x = c.v(a), y = c.v(b); if (x == null || x === "") return 1; if (y == null || y === "") return -1; return x > y ? dir : x < y ? -dir : 0; });
  }, [rows, sk, dir]);
  const sortBy = (c: Col<T>) => { if (c.k === sk) setDir(-dir); else { setSk(c.k); setDir(c.n ? -1 : 1); } };
  return <div className="scroll" tabIndex={0} role="region" aria-label="Table, scrolls"><table><thead><tr>{cols.map((c) => <th key={c.k} scope="col" className={c.n ? "n" : ""} style={{ width: c.w }} aria-sort={sk === c.k ? (dir < 0 ? "descending" : "ascending") : "none"}>
      <button type="button" className="th-sort" onClick={() => sortBy(c)}>{c.h}<span aria-hidden="true" className={`sort-ico ${sk === c.k ? "on" : ""}`}>{sk === c.k ? (dir < 0 ? "↓" : "↑") : "↕"}</span></button></th>)}</tr></thead>
    <tbody>{sorted.slice(0, max).map((r, i) => <tr key={i} className={onRow ? "click" : ""} tabIndex={onRow ? 0 : undefined} onClick={() => onRow?.(r)} onKeyDown={onRow ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onRow(r); } } : undefined}>{cols.map((c) => <td key={c.k} className={c.n ? "n" : ""}>{c.f ? c.f(r) : c.v(r)}</td>)}</tr>)}</tbody></table>
    {sorted.length > max && <div className="muted table-more">Showing {max} of {sorted.length.toLocaleString()} rows. Narrow with search or sort.</div>}</div>;
}
export function Seg<T extends string>({ opts, v, set }: { opts: [T, string][]; v: T; set: (x: T) => void }) {
  return <span className="seg-group" role="group">{opts.map(([k, l]) => <button key={k} type="button" className={`seg ${v === k ? "on" : ""}`} aria-pressed={v === k} onClick={() => set(k)}>{l}</button>)}</span>;
}
export function Drawer({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    addEventListener("keydown", f);
    return () => { removeEventListener("keydown", f); back?.focus?.(); };
  }, []);
  return <><div className="drawer-scrim" onClick={onClose} aria-hidden="true" /><div className="drawer" role="dialog" aria-modal="true" aria-label="Details" ref={ref} tabIndex={-1}><button className="x" onClick={onClose} aria-label="Close details">×</button>{children}</div></>;
}
export function Loading() { return <div className="loading" role="status" aria-live="polite"><span className="spinner" aria-hidden="true" />Loading data…</div>; }
export function Bar({ v, max, color }: { v: number; max: number; color?: string }) {
  return <div className="bar" role="img" aria-label={`${Math.round((v / max) * 100)}%`}><span style={{ width: `${Math.max(0, Math.min(100, (v / max) * 100))}%`, background: color }} /></div>;
}
