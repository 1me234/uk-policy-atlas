import React, { useEffect, useRef, useState } from "react";
import { RouteCtx } from "./ui";
import Overview from "./pages/Overview";
import Spending from "./pages/Spending";
import Departments from "./pages/Departments";
import Projects from "./pages/Projects";
import InfraMap from "./pages/InfraMap";
import Places from "./pages/Places";
import Councils from "./pages/Councils";
import NHS from "./pages/NHS";
import Education from "./pages/Education";
import Welfare from "./pages/Welfare";
import Charities from "./pages/Charities";
import Contracts from "./pages/Contracts";
import Foreign from "./pages/Foreign";
import History from "./pages/History";
import Findings from "./pages/Findings";
import Sources from "./pages/Sources";
import Simulate from "./pages/Simulate";
import Lab from "./pages/Lab";
import Laws from "./pages/Laws";
import Draft from "./pages/Draft";
import Sandbox from "./pages/Sandbox";
import Hub from "./pages/Hub";
import Migration from "./pages/Migration";
import Eugenics from "./pages/Eugenics";
import Programme from "./pages/Programme";
import Check from "./pages/Check";
import Politics from "./pages/Politics";

const NAV: [string, string, string, React.FC][] = [
  ["Explore", "overview", "Overview", Overview],
  ["Explore", "findings", "Findings & plan", Findings],
  ["Explore", "programme", "Programme for government", Programme],
  ["Explore", "hub", "Data hub", Hub],
  ["Explore", "history", "Policy history", History],
  ["Explore", "eugenics", "Eugenics & sterilisation", Eugenics],
  ["Simulate", "simulate", "Policy simulator", Simulate],
  ["Simulate", "sandbox", "Sandbox campaign", Sandbox],
  ["Simulate", "lab", "Model lab", Lab],
  ["Simulate", "check", "Model check: past policies", Check],
  ["Law", "laws", "Laws & legislation", Laws],
  ["Law", "draft", "Drafting workspace", Draft],
  ["Law", "politics", "Politics & elections", Politics],
  ["Money", "spending", "Spending & fiscal", Spending],
  ["Money", "contracts", "Contracts & suppliers", Contracts],
  ["Machinery", "departments", "Departments & civil service", Departments],
  ["Machinery", "projects", "Projects & investment", Projects],
  ["Machinery", "foreign", "Foreign affairs & defence", Foreign],
  ["Machinery", "migration", "Borders, asylum & removals", Migration],
  ["Places", "places", "UK map: areas and spending", Places],
  ["Places", "map", "Infrastructure map", InfraMap],
  ["Places", "councils", "Councils", Councils],
  ["Services", "nhs", "NHS", NHS],
  ["Services", "education", "Education", Education],
  ["Services", "welfare", "Social security", Welfare],
  ["Services", "charities", "Charities & NGOs", Charities],
  ["Reference", "sources", "Sources & catalogue", Sources],
];
class Boundary extends React.Component<{ k: string; children: React.ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidUpdate(p: { k: string }) { if (p.k !== this.props.k && this.state.err) this.setState({ err: null }); }
  render() { return this.state.err ? <div className="card flag" role="alert">This section failed to render: {this.state.err.message}</div> : this.props.children; }
}
function useHash() {
  const [h, setH] = useState(() => location.hash.slice(2) || "overview");
  useEffect(() => { const f = () => setH(location.hash.slice(2) || "overview"); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  return h;
}
const THEMES: [string, string][] = [["", "Auto"], ["light", "Light"], ["dark", "Dark"]];
export default function App() {
  const route = useHash();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [theme, setTheme] = useState<string>(() => { try { return localStorage.getItem("theme") || ""; } catch { return ""; } });
  useEffect(() => { if (theme) document.documentElement.dataset.theme = theme; else delete document.documentElement.dataset.theme; try { localStorage.setItem("theme", theme); } catch {} }, [theme]);
  const key = route.split(/[/?]/)[0];
  const cur = NAV.find((n) => n[1] === key) ?? NAV[0];
  const P = cur[3];
  const mainRef = useRef<HTMLElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const sideRef = useRef<HTMLElement>(null);
  const first = useRef(true);
  // On a section change: update the tab title, scroll to top and move focus to the page so screen readers announce it
  useEffect(() => {
    document.title = `${cur[2]} · UK Policy Atlas`;
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [key]);
  // Mobile menu: Escape closes it, focus goes into it on open and back to the button on close
  useEffect(() => {
    if (!open) return;
    sideRef.current?.querySelector<HTMLElement>("input, a")?.focus();
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); menuBtn.current?.focus(); } };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  }, [open]);
  useEffect(() => { const m = mainRef.current; if (m) { if (open) m.setAttribute("inert", ""); else m.removeAttribute("inert"); } }, [open]);
  const ql = q.trim().toLowerCase();
  const shown = NAV.filter(([g, k, l]) => !ql || l.toLowerCase().includes(ql) || g.toLowerCase().includes(ql) || k.includes(ql));
  let group = "";
  return <RouteCtx.Provider value={{ group: cur[0], label: cur[2] }}>
    <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); mainRef.current?.focus(); }}>Skip to content</a>
    <div className="app">
      <header className="topbar">
        <button ref={menuBtn} className="menu-btn" aria-expanded={open} aria-controls="sidenav" onClick={() => setOpen(true)}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          <span>Menu</span>
        </button>
        <a className="topbar-brand" href="#/overview">UK Policy Atlas</a>
        <span className="topbar-where">{cur[2]}</span>
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside id="sidenav" ref={sideRef} className={`side ${open ? "open" : ""}`} aria-label="Sections">
        <div className="side-head">
          <a className="brand" href="#/overview" onClick={() => setOpen(false)}>
            <svg aria-hidden="true" className="brand-mark" viewBox="0 0 32 32" width="28" height="28"><rect width="32" height="32" rx="8" fill="currentColor" opacity=".14" /><path d="M8 22V12l8-4 8 4v10M11 22v-7M16 22v-7M21 22v-7M7 24h18" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span>UK Policy Atlas</span>
          </a>
          {open && <button className="side-close" onClick={() => { setOpen(false); menuBtn.current?.focus(); }} aria-label="Close menu">×</button>}
        </div>
        <div className="brand-sub">What the state spends, runs and builds, with sources</div>
        <div className="side-find">
          <label className="sr-only" htmlFor="navq">Find a section</label>
          <input id="navq" type="search" placeholder="Find a section…" value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && shown[0]) { location.hash = `#/${shown[0][1]}`; setQ(""); setOpen(false); } }} />
        </div>
        <nav className="nav" aria-label="Main">
          {shown.map(([g, k, l]) => <React.Fragment key={k}>{g !== group && (group = g) && <div className="nav-group" role="presentation">{g}</div>}<a href={`#/${k}`} className={key === k ? "on" : ""} aria-current={key === k ? "page" : undefined} onClick={() => { setOpen(false); setQ(""); }}>{l}</a></React.Fragment>)}
          {!shown.length && <div className="nav-empty">No section matches “{q}”.</div>}
        </nav>
        <div className="side-foot">
          <div className="nav-group" id="theme-l">Appearance</div>
          <div className="theme-seg" role="radiogroup" aria-labelledby="theme-l">
            {THEMES.map(([v, l]) => <button key={v} role="radio" aria-checked={theme === v} className={theme === v ? "on" : ""} onClick={() => setTheme(v)}>{l}</button>)}
          </div>
        </div>
      </aside>
      <main id="main" className="main" ref={mainRef} tabIndex={-1} aria-label={cur[2]}><Boundary k={key}><P key={key} /></Boundary></main>
    </div>
  </RouteCtx.Provider>;
}
