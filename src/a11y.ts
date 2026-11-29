// Site-wide accessibility fixes that apply to every page without editing each one.
// Pages are written by several hands; this fills the common gaps at runtime:
//  - a form field with only a placeholder gets that placeholder as its accessible name;
//  - an icon-only button (×, ✎) gets its tooltip as its accessible name;
//  - a clickable table row (tr.click) can be reached with Tab and opened with Enter or Space;
//  - a link that opens a new tab says so to screen readers.
// New code should still label things directly; this is a safety net, not a substitute.

function hasName(el: Element) {
  if (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")) return true;
  if (el.closest("label")) return true;
  const id = el.getAttribute("id");
  return !!(id && document.querySelector(`label[for="${CSS.escape(id)}"]`));
}

function fix(root: ParentNode) {
  root.querySelectorAll<HTMLElement>("input, textarea, select").forEach((el) => {
    if (hasName(el)) return;
    let ph = el.getAttribute("placeholder") || el.getAttribute("title");
    if (!ph && el.tagName === "SELECT") {
      // A select usually sits after a short text label ("Policy starts in") or opens on a prompt option ("Load a preset…")
      const prev = el.previousSibling;
      const txt = (prev && prev.nodeType === 3 ? prev.textContent : (prev as HTMLElement | null)?.textContent || "")?.trim();
      const opt = (el as HTMLSelectElement).options[0]?.textContent?.trim();
      ph = txt && txt.length < 60 ? txt : opt ? `Choose: ${opt}` : "Choose an option";
    }
    if (ph) el.setAttribute("aria-label", ph);
  });
  root.querySelectorAll<HTMLButtonElement>("button").forEach((el) => {
    if (el.getAttribute("aria-label")) return;
    const text = (el.textContent || "").trim();
    const t = el.getAttribute("title");
    if (t && (text.length <= 2 || !/[A-Za-z0-9]/.test(text))) el.setAttribute("aria-label", t);
  });
  root.querySelectorAll<HTMLElement>("tr.click, [data-click]").forEach((el) => {
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
  });
  // Scrolling boxes must be reachable by keyboard so their content can be scrolled
  root.querySelectorAll<HTMLElement>(".scroll, .places-panel").forEach((el) => {
    if (!el.hasAttribute("tabindex")) { el.setAttribute("tabindex", "0"); if (!el.getAttribute("role")) { el.setAttribute("role", "region"); el.setAttribute("aria-label", "Scrolling list"); } }
  });
  root.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]').forEach((a) => {
    if (a.querySelector(".sr-only") || a.dataset.nt) return;
    a.dataset.nt = "1";
    const s = document.createElement("span");
    s.className = "sr-only";
    s.textContent = " (opens in a new tab)";
    a.appendChild(s);
  });
}

export function installA11y() {
  let queued = false;
  const run = () => { queued = false; fix(document); };
  new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } })
    .observe(document.body, { childList: true, subtree: true });
  run();
  // Enter or Space on a focused clickable row acts like a click
  document.addEventListener("keydown", (e) => {
    const t = e.target as HTMLElement;
    if (!e.defaultPrevented && (e.key === "Enter" || e.key === " ") && t.matches?.("tr.click, [data-click]")) {
      e.preventDefault();
      t.click();
    }
  });
}
