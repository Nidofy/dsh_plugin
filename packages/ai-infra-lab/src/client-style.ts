// GENERATED from style.css; do not edit.
export const css = `.ail-explorer { padding: 14px 16px; background: var(--ail-surface); color: var(--ail-fg); border: 0.5px solid var(--ail-border); border-radius: 10px; }
.ail-explorer header, .ail-controls { display: flex; flex-wrap: wrap; align-items: center; gap: .65rem .8rem; }
.ail-explorer header { justify-content: space-between; padding-bottom: 10px; margin-bottom: 10px; border-bottom: 0.5px solid var(--ail-border-subtle); }
.ail-explorer header h3 { font: var(--dsw-font-base-16, 600 15px/1.4 system-ui, sans-serif); font-weight: 600; }
.ail-controls label { display: inline-flex; align-items: center; gap: .35rem; color: var(--ail-fg-secondary); font-size: 12.5px; }
.ail-controls select { color: var(--ail-fg); background: var(--ail-surface-2); border: 0.5px solid var(--ail-border); border-radius: 6px; padding: 4px 8px; }
.ail-lane-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(66px,1fr)); gap: .3rem; }
.ail-lane-grid > div { display: grid; gap: 2px; padding: .35rem .4rem; border: 0.5px solid var(--ail-border); border-radius: 6px; background: var(--ail-surface-2); font-variant-numeric: tabular-nums; font-size: 11.5px; }
.ail-lane-grid [data-band="1"] { background: var(--ail-accent-soft); border-color: color-mix(in srgb, var(--ail-accent) 32%, transparent); }
.ail-explorer footer { margin-top: .85rem; padding-top: .75rem; border-top: 0.5px solid var(--ail-border-subtle); display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.ail-explorer footer p { margin: 0; color: var(--ail-fg-secondary); font-size: 12.5px; }
.ail-memory-stack { display:flex; height:1.25rem; overflow:hidden; border-radius:6px; background: var(--ail-surface-2); }
.ail-explorer dl > div { display:flex; justify-content:space-between; border-bottom:0.5px solid var(--ail-border-subtle); padding:.3rem 0; }
.ail-presets, .ail-legend { display:flex; flex-wrap:wrap; align-items:center; gap:.4rem .65rem; margin:.7rem 0; }
.ail-presets button { border: 0.5px solid var(--ail-border); background: var(--ail-surface-2); color: var(--ail-fg-secondary); border-radius: 999px; corner-shape: round; padding: 3px 11px; font: inherit; font-size: 12px; cursor: pointer; transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease; }
.ail-presets button:hover { background: var(--ail-hover); color: var(--ail-fg); }
.ail-presets button[aria-pressed="true"], .ail-presets button[aria-selected="true"] { border-color: color-mix(in srgb, var(--ail-accent) 45%, transparent); background: var(--ail-accent-soft); color: var(--ail-accent); font-weight: 500; }
.ail-legend-item { display:inline-flex; align-items:center; gap:.45rem; font-size: 12px; color: var(--ail-fg-secondary); }
.ail-legend-item i { width:.75em; height:.75em; flex:none; border-radius:50%; corner-shape: round; border:0.5px solid var(--ail-border-strong); }
.ail-memory-legend, .ail-traffic-row { display:grid; gap:.45rem; }
.ail-explorer .ail-memory-legend { grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); }
.ail-explorer .ail-memory-legend > div { display:grid; align-content:start; padding:.6rem .7rem; border:0.5px solid var(--ail-border); border-radius:8px; background: var(--ail-surface-2); }
.ail-memory-legend dd { margin:0; font-variant-numeric:tabular-nums; }
.ail-explorer select, .ail-comparison select { max-width:100%; border:0.5px solid var(--ail-border); border-radius:6px; padding:4px 8px; color:var(--ail-fg); background:var(--ail-surface); }
.ail-explorer :is(button,select,input):focus-visible, .ail-comparison select:focus-visible { outline:2px solid var(--ail-accent); outline-offset:2px; }
.ail-explorer table, .ail-chart table { width:100%; border-collapse:collapse; font-variant-numeric:tabular-nums; font-size: 12.5px; }
.ail-explorer :is(td,th), .ail-chart :is(td,th) { text-align:start; border-bottom:0.5px solid var(--ail-border-subtle); padding:7px 10px; overflow-wrap:anywhere; }
.ail-explorer th, .ail-chart th { color: var(--ail-muted); font-weight: 500; }
.ail-explorer thead, .ail-chart thead { background:var(--ail-surface-2); }
.ail-capacity-budget { display:grid; gap:.35rem; padding:.75rem .85rem; background:var(--ail-surface-2); border: 0.5px solid var(--ail-border-subtle); border-radius:8px; }
.ail-capacity-budget label { display:grid; gap:.25rem; }
.ail-capacity-budget progress { width:100%; height:.65rem; accent-color:var(--ail-ok); border-radius: 999px; corner-shape: round; }
.ail-capacity-budget[data-over="true"] progress { accent-color:var(--ail-danger); }
.ail-capacity-budget[data-over="true"] strong { color:var(--ail-danger); }
.ail-chart, .ail-chart figure { min-width:0; margin:.65rem 0; }
.ail-chart figcaption { font-weight:600; margin:.5rem 0; overflow-wrap:anywhere; }
.ail-chart svg { display:block; width:100%; height:auto; }
.ail-table-scroll { overflow-x:auto; max-width:100%; }
.ail-focus-step { display:flex; align-items:center; gap:.5rem; flex-wrap:wrap; margin:.5rem; }
.ail-focus-step select { max-width:100%; border:0.5px solid var(--ail-border); border-radius:6px; padding:4px 8px; color:var(--ail-fg); background:var(--ail-surface); }
.ail-comparison tr[data-changed="true"] { background:var(--ail-accent-soft); }
.ail-traffic-row { grid-template-columns:minmax(6em,1fr) minmax(0,4fr); align-items:center; margin:.6rem 0; }
.ail-traffic-row strong { grid-row:span 2; font-weight: 500; }
.ail-traffic-series { display:grid; grid-template-columns:minmax(1rem,1fr) 8em; gap:.5rem; align-items:center; text-align:end; font-variant-numeric:tabular-nums; }
.ail-track { display:block; height:.5rem; background:var(--ail-surface-2); border-radius:999px; corner-shape: round; overflow:hidden; }
.ail-track i { display:block; height:100%; border-radius:999px; corner-shape: round; }
.ail-feedback-neutral { color:var(--ail-fg-secondary); background:var(--ail-surface-2); border:0.5px solid var(--ail-border); border-inline-start:3px solid var(--ail-accent); }

.ai-infra-lab {
  --ail-bg: var(--dsw-alias-bg-base, rgb(255, 255, 255));
  --ail-sidebar-bg: var(--dsw-specific-sidebar-fill, rgb(249, 250, 251));
  --ail-surface: var(--dsw-alias-bg-layer-1, rgb(255, 255, 255));
  --ail-surface-2: var(--dsw-alias-bg-module-platform, rgb(245, 246, 247));
  --ail-hover: var(--dsw-alias-interactive-bg-hover, rgba(38, 49, 72, 0.06));
  --ail-active: var(--dsw-alias-interactive-bg-active, rgba(38, 49, 72, 0.1));
  --ail-nav-active: var(--dsw-specific-sidebar-nav-item-active, rgb(235, 238, 242));
  --ail-fg: var(--dsw-alias-label-primary, rgb(15, 17, 21));
  --ail-fg-secondary: var(--dsw-alias-label-secondary, rgb(97, 102, 107));
  --ail-muted: var(--dsw-alias-label-tertiary, rgb(129, 133, 140));
  --ail-border: var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.1));
  --ail-border-subtle: var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.05));
  --ail-border-strong: var(--dsw-alias-border-l3, rgba(0, 0, 0, 0.15));
  --ail-btn-primary-bg: var(--dsw-alias-button-primary-fill, rgb(15, 17, 21));
  --ail-btn-primary-hover: var(--dsw-alias-button-primary-hover, rgb(67, 69, 74));
  --ail-btn-primary-fg: var(--dsw-alias-label-primary-inverted, rgb(255, 255, 255));
  --ail-accent: var(--dsw-alias-state-business-primary, rgb(65, 118, 230));
  --ail-accent-hover: var(--dsw-alias-button-info-hover, rgb(72, 104, 178));
  --ail-accent-soft: var(--dsw-specific-bubble, rgb(237, 243, 254));
  --ail-on-accent: rgb(255, 255, 255);
  --ail-ok: rgb(21, 128, 61);
  --ail-ok-soft: var(--dsw-static-green-500-a12, rgba(34, 197, 94, 0.12));
  --ail-warn: var(--dsw-alias-state-warn-label, rgb(180, 83, 9));
  --ail-warn-soft: rgba(245, 158, 11, 0.12);
  --ail-danger: var(--dsw-alias-state-error-primary, rgb(220, 38, 38));
  --ail-danger-soft: var(--dsw-static-red-600-a08, rgba(236, 19, 19, 0.08));
  --ail-formula-fg: rgb(37, 99, 235);
  --ail-formula-bg: rgba(59, 130, 246, 0.1);
  --ail-measured-fg: rgb(180, 83, 9);
  --ail-measured-bg: rgba(245, 158, 11, 0.12);
  --ail-sim-fg: rgb(109, 40, 217);
  --ail-sim-bg: rgba(124, 58, 237, 0.1);
  --ail-sign-fg: rgb(190, 18, 60);
  --ail-sign-bg: rgba(225, 29, 72, 0.1);
  --ail-exp-fg: rgb(37, 99, 235);
  --ail-exp-bg: rgba(59, 130, 246, 0.1);
  --ail-mant-fg: rgb(4, 120, 87);
  --ail-mant-bg: rgba(16, 185, 129, 0.1);
  --ail-code-bg: var(--dsw-alias-markdown-code-block, rgb(249, 250, 251));
  --ail-inline-code-bg: var(--dsw-alias-markdown-inline-code, rgb(245, 245, 245));
  --ail-mask: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.28));
  --ail-font-mono: var(
    --dsw-font-markdown-code-font-family,
    ui-monospace,
    'Cascadia Code',
    'SFMono-Regular',
    Menlo,
    Consolas,
    monospace
  );
  --ail-tok-kw: rgb(109, 40, 217);
  --ail-tok-str: rgb(4, 120, 87);
  --ail-tok-num: rgb(180, 83, 9);
  --ail-tok-cmt: rgb(129, 133, 140);
  --ail-tok-fn: rgb(37, 99, 235);
  --ail-shadow: 0 6px 24px rgba(15, 17, 21, 0.08);

  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--ail-bg);
  color: var(--ail-fg);
  font: var(
    --dsw-font-s-14,
    13.5px/1.6 system-ui,
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    sans-serif
  );
  box-sizing: border-box;
}
.ail-prereq-scroll[data-trace="true"] [data-chain="unrelated"] { opacity:.35; }
.ail-prereq-scroll[data-trace="true"] :is([data-chain="upstream"],[data-chain="downstream"]) rect { stroke:var(--ail-accent); stroke-width:1.6px; }
.ail-prereq-scroll[data-trace="true"] [data-chain="downstream"] rect { stroke-dasharray:5 3; }
.ail-prereq-node[data-ready="true"] .ail-prereq-status { fill:var(--ail-accent); font-weight:600; }
.ail-editor-shell, .ail-benchmark, .ail-drill { min-width:0; }
.ail-def-jumps { display:flex; gap:.35rem; flex-wrap:wrap; padding:.35rem 0; }
.ail-def-jumps button { max-width:100%; overflow-wrap:anywhere; font-family:var(--ail-font-mono); border-radius:99px; corner-shape:round; }
.ail-editor-gutter .is-active { color:var(--ail-accent); background:var(--ail-accent-soft); font-weight:700; }
.ail-benchmark-scroll { max-width:100%; overflow:auto; margin:.7rem 0; }
.ail-benchmark table { width:100%; border-collapse:collapse; font-variant-numeric:tabular-nums; }
.ail-benchmark :is(td,th) { padding:.4rem; border-bottom:.5px solid var(--ail-border); text-align:start; }
.ail-benchmark small { display:block; max-width:22ch; overflow-wrap:anywhere; color:var(--ail-fg-secondary); }
.ail-drill fieldset { min-width:0; border:.5px solid var(--ail-border); border-radius:8px; corner-shape:round; margin:.6rem 0; }
.ail-drill-option { display:block; margin:.4rem 0; }
.ail-drill-history details { padding:.4rem; border-bottom:.5px solid var(--ail-border-subtle); }
.ail-drill :is(select,input),.ail-benchmark :is(select,input) { max-width:100%; border:.5px solid var(--ail-border); border-radius:6px; corner-shape:round; background:var(--ail-surface); color:var(--ail-fg); }
.ail-main-tabs { flex-wrap:wrap; }

@media (prefers-color-scheme: dark) {
  html:not(.light):not([data-theme='light']):not([data-color-mode='light']) body:not([data-ds-light-theme]) .ai-infra-lab {
    --ail-bg: var(--dsw-alias-bg-base, rgb(21, 21, 23));
    --ail-sidebar-bg: var(--dsw-specific-sidebar-fill, rgb(27, 27, 28));
    --ail-surface: var(--dsw-alias-bg-layer-1, rgb(35, 35, 36));
    --ail-surface-2: var(--dsw-alias-bg-layer-2, rgb(44, 44, 46));
    --ail-hover: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.08));
    --ail-active: var(--dsw-alias-interactive-bg-active, rgba(255, 255, 255, 0.14));
    --ail-nav-active: var(--dsw-specific-sidebar-nav-item-active, rgb(67, 69, 74));
    --ail-fg: var(--dsw-alias-label-primary, rgb(249, 250, 251));
    --ail-fg-secondary: var(--dsw-alias-label-secondary, rgb(207, 211, 214));
    --ail-muted: var(--dsw-alias-label-tertiary, rgb(151, 157, 166));
    --ail-border: var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.12));
    --ail-border-subtle: var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.06));
    --ail-border-strong: var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.18));
    --ail-btn-primary-bg: var(--dsw-alias-button-primary-fill, rgb(249, 250, 251));
    --ail-btn-primary-hover: var(--dsw-alias-button-primary-hover, rgb(235, 238, 242));
    --ail-btn-primary-fg: var(--dsw-alias-label-primary-inverted, rgb(27, 27, 28));
    --ail-accent: var(--dsw-alias-state-business-primary, rgb(122, 170, 255));
    --ail-accent-hover: rgb(86, 134, 254);
    --ail-accent-soft: rgba(86, 134, 254, 0.16);
    --ail-on-accent: rgb(15, 17, 21);
    --ail-ok: rgb(78, 209, 126);
    --ail-ok-soft: rgba(34, 197, 94, 0.14);
    --ail-warn: rgb(247, 173, 49);
    --ail-warn-soft: rgba(245, 158, 11, 0.14);
    --ail-danger: var(--dsw-alias-state-error-primary, rgb(242, 90, 90));
    --ail-danger-soft: rgba(242, 90, 90, 0.14);
    --ail-formula-fg: rgb(122, 170, 255);
    --ail-formula-bg: rgba(86, 134, 254, 0.16);
    --ail-measured-fg: rgb(247, 173, 49);
    --ail-measured-bg: rgba(245, 158, 11, 0.16);
    --ail-sim-fg: rgb(192, 132, 252);
    --ail-sim-bg: rgba(192, 132, 252, 0.16);
    --ail-sign-fg: rgb(251, 113, 133);
    --ail-sign-bg: rgba(251, 113, 133, 0.16);
    --ail-exp-fg: rgb(122, 170, 255);
    --ail-exp-bg: rgba(86, 134, 254, 0.16);
    --ail-mant-fg: rgb(78, 209, 126);
    --ail-mant-bg: rgba(34, 197, 94, 0.16);
    --ail-code-bg: var(--dsw-alias-markdown-code-block, rgb(27, 27, 28));
    --ail-inline-code-bg: var(--dsw-alias-markdown-inline-code, rgb(41, 41, 41));
    --ail-mask: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.52));
    --ail-tok-kw: rgb(192, 132, 252);
    --ail-tok-str: rgb(78, 209, 126);
    --ail-tok-num: rgb(247, 173, 49);
    --ail-tok-cmt: rgb(151, 157, 166);
    --ail-tok-fn: rgb(122, 170, 255);
    --ail-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
  }
}

body[data-ds-dark-theme] .ai-infra-lab,
:is(.dark, [data-theme='dark'], [data-color-mode='dark']) .ai-infra-lab,
.ai-infra-lab:is(.dark, [data-theme='dark'], [data-color-mode='dark']) {
  --ail-bg: var(--dsw-alias-bg-base, rgb(21, 21, 23));
  --ail-sidebar-bg: var(--dsw-specific-sidebar-fill, rgb(27, 27, 28));
  --ail-surface: var(--dsw-alias-bg-layer-1, rgb(35, 35, 36));
  --ail-surface-2: var(--dsw-alias-bg-layer-2, rgb(44, 44, 46));
  --ail-hover: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.08));
  --ail-active: var(--dsw-alias-interactive-bg-active, rgba(255, 255, 255, 0.14));
  --ail-nav-active: var(--dsw-specific-sidebar-nav-item-active, rgb(67, 69, 74));
  --ail-fg: var(--dsw-alias-label-primary, rgb(249, 250, 251));
  --ail-fg-secondary: var(--dsw-alias-label-secondary, rgb(207, 211, 214));
  --ail-muted: var(--dsw-alias-label-tertiary, rgb(151, 157, 166));
  --ail-border: var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.12));
  --ail-border-subtle: var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.06));
  --ail-border-strong: var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.18));
  --ail-btn-primary-bg: var(--dsw-alias-button-primary-fill, rgb(249, 250, 251));
  --ail-btn-primary-hover: var(--dsw-alias-button-primary-hover, rgb(235, 238, 242));
  --ail-btn-primary-fg: var(--dsw-alias-label-primary-inverted, rgb(27, 27, 28));
  --ail-accent: var(--dsw-alias-state-business-primary, rgb(122, 170, 255));
  --ail-accent-hover: rgb(86, 134, 254);
  --ail-accent-soft: rgba(86, 134, 254, 0.16);
  --ail-on-accent: rgb(15, 17, 21);
  --ail-ok: rgb(78, 209, 126);
  --ail-ok-soft: rgba(34, 197, 94, 0.14);
  --ail-warn: rgb(247, 173, 49);
  --ail-warn-soft: rgba(245, 158, 11, 0.14);
  --ail-danger: var(--dsw-alias-state-error-primary, rgb(242, 90, 90));
  --ail-danger-soft: rgba(242, 90, 90, 0.14);
  --ail-formula-fg: rgb(122, 170, 255);
  --ail-formula-bg: rgba(86, 134, 254, 0.16);
  --ail-measured-fg: rgb(247, 173, 49);
  --ail-measured-bg: rgba(245, 158, 11, 0.16);
  --ail-sim-fg: rgb(192, 132, 252);
  --ail-sim-bg: rgba(192, 132, 252, 0.16);
  --ail-sign-fg: rgb(251, 113, 133);
  --ail-sign-bg: rgba(251, 113, 133, 0.16);
  --ail-exp-fg: rgb(122, 170, 255);
  --ail-exp-bg: rgba(86, 134, 254, 0.16);
  --ail-mant-fg: rgb(78, 209, 126);
  --ail-mant-bg: rgba(34, 197, 94, 0.16);
  --ail-code-bg: var(--dsw-alias-markdown-code-block, rgb(27, 27, 28));
  --ail-inline-code-bg: var(--dsw-alias-markdown-inline-code, rgb(41, 41, 41));
  --ail-mask: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.52));
  --ail-tok-kw: rgb(192, 132, 252);
  --ail-tok-str: rgb(78, 209, 126);
  --ail-tok-num: rgb(247, 173, 49);
  --ail-tok-cmt: rgb(151, 157, 166);
  --ail-tok-fn: rgb(122, 170, 255);
  --ail-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
}

/* Official DSH light-mode override when OS is dark but DSH is set to light */
body:not([data-ds-dark-theme])[style*='--dsw'] .ai-infra-lab {
  --ail-ok: rgb(21, 128, 61);
  --ail-tok-kw: rgb(109, 40, 217);
  --ail-tok-str: rgb(4, 120, 87);
  --ail-tok-num: rgb(180, 83, 9);
  --ail-tok-fn: rgb(37, 99, 235);
}

.ai-infra-lab *,
.ai-infra-lab *::before,
.ai-infra-lab *::after {
  box-sizing: border-box;
}

.ai-infra-lab ::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.ai-infra-lab ::-webkit-scrollbar-track {
  background: transparent;
}

.ai-infra-lab ::-webkit-scrollbar-thumb {
  background: var(--dsw-alias-scrollbar-bg-l1, rgba(128, 132, 140, 0.28));
  border-radius: 999px;
}

.ai-infra-lab ::-webkit-scrollbar-thumb:hover {
  background: var(--dsw-alias-scrollbar-hover-l1, rgba(128, 132, 140, 0.45));
}

.ai-infra-lab h1,
.ai-infra-lab h2,
.ai-infra-lab h3,
.ai-infra-lab h4 {
  margin: 0;
  color: var(--ail-fg);
  font-weight: 600;
  line-height: 1.35;
}

.ai-infra-lab input,
.ai-infra-lab select,
.ai-infra-lab textarea {
  font: inherit;
  color: var(--ail-fg);
  background: var(--ail-surface);
  border: 0.5px solid var(--ail-border);
  border-radius: 8px;
  padding: 6px 10px;
  transition: border-color 0.14s ease, background 0.14s ease;
}

.ai-infra-lab input:hover:not(:disabled),
.ai-infra-lab select:hover:not(:disabled),
.ai-infra-lab textarea:hover:not(:disabled) {
  border-color: var(--ail-border-strong);
}

.ai-infra-lab input:focus-visible,
.ai-infra-lab select:focus-visible,
.ai-infra-lab textarea:focus-visible,
.ai-infra-lab button:focus-visible,
.ail-term-trigger:focus-visible,
.ail-prereq-node:focus-visible {
  outline: 2px solid var(--ail-accent);
  outline-offset: 2px;
}

.ail-muted {
  color: var(--ail-muted);
}

/* Buttons & Badges */
.ail-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  color: var(--ail-fg);
  background: var(--ail-surface);
  border: 0.5px solid var(--ail-border);
  border-radius: 8px;
  padding: 5px 12px;
  cursor: pointer;
  transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease;
}

.ail-btn:hover:not(:disabled) {
  background: var(--ail-hover);
  border-color: var(--ail-border-strong);
}

.ail-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ail-btn-primary {
  background: var(--ail-btn-primary-bg);
  color: var(--ail-btn-primary-fg);
  border-color: transparent;
}

.ail-btn-primary:hover:not(:disabled) {
  background: var(--ail-btn-primary-hover);
  border-color: transparent;
}

.ail-btn-danger {
  background: var(--ail-danger-soft);
  color: var(--ail-danger);
  border-color: color-mix(in srgb, var(--ail-danger) 35%, transparent);
}

.ail-btn-active {
  border-color: transparent;
  background: var(--ail-active);
  color: var(--ail-fg);
}

.ail-btn-ghost {
  background: transparent;
  border-color: transparent;
  color: var(--ail-fg-secondary);
}

.ail-btn-ghost:hover:not(:disabled) {
  background: var(--ail-hover);
  border-color: transparent;
  color: var(--ail-fg);
}

.ail-btn-sm {
  padding: 4px 10px;
  font-size: 12.5px;
  border-radius: 7px;
}

.ail-btn-xs {
  padding: 2px 8px;
  font-size: 11.5px;
  border-radius: 6px;
}

.ail-kbd {
  display: inline-flex;
  align-items: center;
  padding: 0 5px;
  margin-left: 2px;
  border-radius: 4px;
  background: var(--ail-surface-2);
  border: 0.5px solid var(--ail-border);
  color: var(--ail-muted);
  font-family: var(--ail-font-mono);
  font-size: 10.5px;
  line-height: 16px;
}

.ail-btn-group {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ail-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  corner-shape: round;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 18px;
  background: var(--ail-surface-2);
  color: var(--ail-fg-secondary);
  border: 0.5px solid var(--ail-border-subtle);
}

.ail-pill-ok {
  background: var(--ail-ok-soft);
  color: var(--ail-ok);
  border-color: transparent;
}

.ail-pill-accent {
  background: var(--ail-accent-soft);
  color: var(--ail-accent);
  border-color: transparent;
}

/* DataSourceBadge */
.ail-ds-wrap {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
}

.ail-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 9px;
  border-radius: 999px;
  corner-shape: round;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
}

.ail-badge-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  corner-shape: round;
  background: currentColor;
}

.ail-badge-formula {
  color: var(--ail-formula-fg);
  background: var(--ail-formula-bg);
}

.ail-badge-measured {
  color: var(--ail-measured-fg);
  background: var(--ail-measured-bg);
}

.ail-badge-simulated {
  color: var(--ail-sim-fg);
  background: var(--ail-sim-bg);
}

.ail-ds-note {
  font-size: 11px;
  color: var(--ail-muted);
  max-width: 280px;
  text-align: right;
  line-height: 1.35;
}

/* Topbar (aligned with official DSH page header) */
.ail-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 20px;
  background: var(--ail-bg);
  border-bottom: 0.5px solid var(--ail-border);
  flex-shrink: 0;
  flex-wrap: wrap;
}

.ail-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.ail-brand-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--ail-surface-2);
  border: 0.5px solid var(--ail-border);
  color: var(--ail-fg);
  flex-shrink: 0;
}

.ail-brand-title {
  font: var(--dsw-font-base-16, 600 15px/1.35 system-ui, sans-serif);
  font-weight: 600;
  letter-spacing: -0.01em;
}

.ail-brand-sub {
  display: block;
  font-size: 12px;
  color: var(--ail-muted);
  line-height: 1.35;
}

.ail-topbar-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.ail-search-trigger {
  background: var(--ail-surface-2);
  border-color: var(--ail-border-subtle);
  color: var(--ail-fg-secondary);
}

.ail-locale-switch {
  display: inline-flex;
  padding: 2px;
  border: 0.5px solid var(--ail-border-subtle);
  border-radius: 8px;
  background: var(--ail-surface-2);
  gap: 2px;
}

.ail-locale-switch button {
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--ail-muted);
  padding: 3px 9px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
}

.ail-locale-switch button:hover:not(.is-active) {
  color: var(--ail-fg);
}

.ail-locale-switch button.is-active {
  background: var(--ail-surface);
  color: var(--ail-fg);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

/* Environment Banner */
.ail-env-compact {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 20px;
  font-size: 12px;
  color: var(--ail-fg-secondary);
  background: var(--ail-sidebar-bg);
  border-bottom: 0.5px solid var(--ail-border-subtle);
  flex-shrink: 0;
}

.ail-env-compact strong {
  font-weight: 500;
  color: var(--ail-fg);
}

.ail-env-meta {
  color: var(--ail-muted);
  margin-right: auto;
}

.ail-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  corner-shape: round;
  flex-shrink: 0;
}

.ail-status-ok {
  background: var(--dsw-alias-state-success-primary, var(--ail-ok));
}

.ail-status-warn {
  background: var(--dsw-alias-state-warn-primary, var(--ail-warn));
}

.ail-status-pending {
  background: var(--ail-muted);
}

.ail-env-card {
  margin: 8px 20px 0;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--ail-surface-2);
  border: 0.5px solid var(--ail-border);
  flex-shrink: 0;
}

.ail-env-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.ail-env-card-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ail-env-detail {
  margin: 6px 0 4px;
  color: var(--ail-fg-secondary);
  font-size: 12.5px;
}

.ail-env-reassurance {
  margin: 4px 0 8px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ail-accent);
}

.ail-env-cmd-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ail-env-cmd {
  flex: 1;
  min-width: 220px;
  padding: 5px 10px;
  border-radius: 6px;
  background: var(--ail-code-bg);
  border: 0.5px solid var(--ail-border);
  font-family: var(--ail-font-mono);
  font-size: 12px;
}

.ail-error-banner,
.ail-conflict-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 8px 20px 0;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--ail-danger-soft);
  color: var(--ail-danger);
  border: 0.5px solid color-mix(in srgb, var(--ail-danger) 45%, transparent);
  flex-shrink: 0;
}

.ail-error-banner-text {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ail-conflict-actions {
  display: flex;
  gap: 6px;
}

/* Main 3-Pane Layout */
.ail-layout {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

.ail-lesson-nav {
  width: 236px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--ail-sidebar-bg);
  border-right: 0.5px solid var(--ail-border);
  padding: 10px 8px;
  overflow-y: auto;
}

.ail-nav-section-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--ail-muted);
  padding: 2px 8px 6px;
}

.ail-stage-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 8px;
}

.ail-stage-group-head {
  font-size: 11px;
  font-weight: 500;
  color: var(--ail-muted);
  padding: 6px 8px 3px;
}

.ail-lesson-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
}

.ail-lesson-item {
  text-align: left;
  width: 100%;
  padding: 7px 10px;
  border-radius: 8px;
  border: 0;
  background: transparent;
  color: var(--ail-fg-secondary);
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
}

.ail-lesson-item:hover {
  background: var(--ail-hover);
  color: var(--ail-fg);
}

.ail-lesson-item.is-active {
  background: var(--ail-nav-active);
  color: var(--ail-fg);
}

.ail-lesson-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: var(--ail-muted);
  margin-bottom: 1px;
  font-variant-numeric: tabular-nums;
}

.ail-lesson-code {
  font-family: var(--ail-font-mono);
  font-weight: 600;
  color: var(--ail-fg-secondary);
}

.ail-lesson-item.is-active .ail-lesson-code {
  color: var(--ail-accent);
}

.ail-lesson-item-title {
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.35;
  color: inherit;
}

.ail-review-shortcut {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 8px;
  width: 100%;
  padding: 7px 10px;
  border-radius: 8px;
  background: var(--ail-warn-soft);
  color: var(--ail-warn);
  border: 0.5px solid color-mix(in srgb, var(--ail-warn) 30%, transparent);
  font-weight: 500;
  font-size: 12px;
  cursor: pointer;
}

/* Main Center Scrollable Pane */
.ail-main-pane {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding: 16px 24px 40px;
  background: var(--ail-bg);
}

.ail-main-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  border-bottom: 0.5px solid var(--ail-border-subtle);
  margin-bottom: 16px;
  padding-bottom: 8px;
  flex-wrap: wrap;
}

.ail-main-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 7px;
  border: 0;
  background: transparent;
  color: var(--ail-fg-secondary);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
}

.ail-main-tab:hover {
  background: var(--ail-hover);
  color: var(--ail-fg);
}

.ail-main-tab.is-active {
  background: var(--ail-active);
  color: var(--ail-fg);
}

.ail-tab-badge {
  padding: 0 6px;
  border-radius: 999px;
  corner-shape: round;
  font-size: 11px;
  line-height: 16px;
  background: var(--ail-warn);
  color: #ffffff;
}

/* Prerequisite Graph */
.ail-prereq-panel {
  background: var(--ail-surface);
  border: 0.5px solid var(--ail-border);
  border-radius: 10px;
  padding: 12px 16px;
  margin-bottom: 14px;
}

.ail-prereq-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.ail-prereq-title {
  font-size: 12.5px;
  font-weight: 600;
}

.ail-prereq-legend {
  display: flex;
  gap: 12px;
  font-size: 11.5px;
  color: var(--ail-muted);
}

.ail-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  corner-shape: round;
  margin-right: 5px;
}

.ail-dot-done {
  background: var(--ail-ok);
}

.ail-dot-read {
  background: var(--ail-accent);
}

.ail-dot-todo {
  background: var(--ail-border-strong);
}

.ail-prereq-scroll {
  overflow-x: auto;
}

.ail-prereq-svg {
  display: block;
  color: var(--ail-muted);
}

.ail-prereq-edge {
  fill: none;
  stroke: var(--ail-border);
  stroke-width: 1.4;
}

.ail-prereq-edge-done {
  stroke: var(--ail-accent);
}

.ail-prereq-node {
  cursor: pointer;
}

.ail-prereq-node rect {
  fill: var(--ail-surface-2);
  stroke: var(--ail-border);
  stroke-width: 1;
  transition: stroke 0.14s ease, fill 0.14s ease;
}

.ail-prereq-node:hover rect {
  fill: var(--ail-hover);
}

.ail-prereq-node.is-read rect {
  stroke: color-mix(in srgb, var(--ail-accent) 60%, transparent);
}

.ail-prereq-node.is-completed rect {
  fill: var(--ail-ok-soft);
  stroke: color-mix(in srgb, var(--ail-ok) 65%, transparent);
}

.ail-prereq-node.is-active rect {
  stroke: var(--ail-accent);
  stroke-width: 1.8;
}

.ail-prereq-id {
  font-family: var(--ail-font-mono);
  font-size: 11px;
  font-weight: 600;
  fill: var(--ail-accent);
}

.ail-prereq-status {
  font-size: 10px;
  fill: var(--ail-muted);
}

.ail-prereq-label {
  font-size: 11.5px;
  font-weight: 500;
  fill: var(--ail-fg);
}

/* Cards & Lesson View */
.ail-card {
  background: var(--ail-surface);
  border: 0.5px solid var(--ail-border);
  border-radius: 10px;
  padding: 18px 20px;
}

.ail-lesson-stack,
.ail-activity-stack,
.ail-records-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 1040px;
}

.ail-lesson-header h2 {
  font: var(--dsw-font-m-18, 600 18px/1.35 system-ui, sans-serif);
  font-weight: 600;
  margin-top: 6px;
}

.ail-lesson-summary {
  margin: 6px 0 12px;
  color: var(--ail-fg-secondary);
  font-size: 13.5px;
}

.ail-fasttrack-callout,
.ail-fasttrack-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 14px;
  margin: 10px 0;
  border-radius: 8px;
  background: var(--ail-accent-soft);
  border: 0.5px solid color-mix(in srgb, var(--ail-accent) 32%, transparent);
}

.ail-objectives-box {
  padding: 12px 14px;
  margin-bottom: 14px;
  border-radius: 8px;
  background: var(--ail-surface-2);
  border: 0.5px solid var(--ail-border-subtle);
}

.ail-objectives-box ul {
  margin: 6px 0 0;
  padding-left: 18px;
}

.ail-lesson-footer {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

/* Markdown & Inline Glossary Popover */
.ail-markdown h1 {
  font-size: 18px;
  margin: 16px 0 8px;
}

.ail-markdown h2 {
  font-size: 16px;
  margin: 18px 0 8px;
  padding-bottom: 6px;
  border-bottom: 0.5px solid var(--ail-border-subtle);
}

.ail-markdown h3 {
  font-size: 14.5px;
  margin: 16px 0 6px;
}

.ail-markdown h4 {
  font-size: 13.5px;
  margin: 12px 0 4px;
}

.ail-md-p {
  margin: 8px 0;
  color: var(--ail-fg);
}

.ail-md-list {
  margin: 8px 0;
  padding-left: 20px;
}

.ail-md-list li {
  margin: 4px 0;
}

.ail-md-quote {
  margin: 10px 0;
  padding: 8px 12px;
  border-left: 2px solid var(--ail-border-strong);
  background: var(--ail-surface-2);
  border-radius: 4px;
  color: var(--ail-fg-secondary);
}

.ail-md-hr {
  border: none;
  border-top: 0.5px solid var(--ail-border-subtle);
  margin: 14px 0;
}

.ail-inline-code {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--ail-inline-code-bg);
  border: 0.5px solid var(--ail-border-subtle);
  font-family: var(--ail-font-mono);
  font-size: 12px;
}

.ail-md-codeblock {
  margin: 10px 0;
  border: 0.5px solid var(--ail-border);
  border-radius: 8px;
  overflow: hidden;
  background: var(--ail-code-bg);
}

.ail-md-codehead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 12px;
  font-size: 11.5px;
  color: var(--ail-muted);
  background: var(--ail-surface-2);
  border-bottom: 0.5px solid var(--ail-border-subtle);
}

.ail-md-codeblock pre {
  margin: 0;
  padding: 10px 12px;
  overflow-x: auto;
  font-family: var(--ail-font-mono);
  font-size: 12px;
  line-height: 18px;
}

.ail-md-table-wrap {
  overflow-x: auto;
  margin: 10px 0;
  border: 0.5px solid var(--ail-border-subtle);
  border-radius: 8px;
}

.ail-md-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}

.ail-md-table th,
.ail-md-table td {
  padding: 8px 10px;
  border-bottom: 0.5px solid var(--ail-border-subtle);
  text-align: left;
  vertical-align: top;
}

.ail-md-table tr:last-child td {
  border-bottom: 0;
}

.ail-md-table th {
  background: var(--ail-surface-2);
  color: var(--ail-fg-secondary);
  font-weight: 500;
}

/* Inline Glossary Term & Accessible Hover/Focus Bubble */
.ail-term-wrap {
  position: relative;
  display: inline;
}

.ail-term-trigger {
  border-bottom: 1px dashed color-mix(in srgb, var(--ail-accent) 70%, transparent);
  cursor: help;
  color: inherit;
  font-weight: 500;
}

.ail-term-popover {
  display: none;
  position: absolute;
  left: 0;
  bottom: calc(100% + 6px);
  z-index: 40;
  width: 288px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--ail-surface);
  color: var(--ail-fg);
  border: 0.5px solid var(--ail-border);
  box-shadow: var(--ail-shadow);
  font-size: 12px;
  line-height: 1.48;
  font-weight: 400;
}

.ail-term-wrap:hover .ail-term-popover,
.ail-term-wrap:focus-within .ail-term-popover {
  display: block;
}

.ail-term-popover-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 4px;
}

.ail-term-popover-title {
  font-weight: 600;
  color: var(--ail-accent);
}

.ail-term-popover-code {
  font-family: var(--ail-font-mono);
  font-size: 11px;
  color: var(--ail-muted);
}

.ail-term-popover-short,
.ail-term-popover-analogy {
  display: block;
  margin-top: 4px;
}

.ail-term-popover-label {
  font-weight: 600;
  color: var(--ail-fg-secondary);
}

.ail-term-popover-link {
  display: inline-block;
  margin-top: 6px;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--ail-accent);
  cursor: pointer;
}

/* Simulators: BitLayoutExplorer & RooflineExplorer */
.ail-sim-card {
  background: var(--ail-surface);
  border: 0.5px solid var(--ail-border);
  border-radius: 10px;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ail-sim-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.ail-sim-title {
  font: var(--dsw-font-base-16, 600 15px/1.4 system-ui, sans-serif);
  font-weight: 600;
}

.ail-sim-sub {
  margin: 3px 0 0;
  font-size: 12.5px;
  color: var(--ail-muted);
}

.ail-sim-badges {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.ail-sim-goal {
  padding: 9px 12px;
  border-radius: 8px;
  background: var(--ail-accent-soft);
  border: 0.5px solid color-mix(in srgb, var(--ail-accent) 35%, transparent);
  font-size: 12.5px;
}

.ail-sim-presets,
.ail-sim-custom-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ail-sim-presets-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--ail-fg-secondary);
}

.ail-inline-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
}

.ail-inline-error {
  color: var(--ail-danger);
  font-size: 12px;
}

.ail-bit-legend {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.ail-bit-tag {
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 500;
}

.ail-bit-sign {
  color: var(--ail-sign-fg);
  background: var(--ail-sign-bg);
}

.ail-bit-exp {
  color: var(--ail-exp-fg);
  background: var(--ail-exp-bg);
}

.ail-bit-mant {
  color: var(--ail-mant-fg);
  background: var(--ail-mant-bg);
}

.ail-bit-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.ail-bit-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 44px;
  padding: 2px;
  border-radius: 6px;
  border: 1px solid var(--ail-border);
  cursor: pointer;
  font-family: var(--ail-font-mono);
  transition: transform 0.08s ease, border-color 0.12s ease;
}

.ail-bit-cell:hover {
  transform: translateY(-1px);
  border-color: var(--ail-border-strong);
}

.ail-bit-cell.is-one {
  border-color: currentColor;
  font-weight: 600;
}

.ail-bit-pos {
  font-size: 9px;
  opacity: 0.72;
}

.ail-bit-val {
  font-size: 14px;
  font-weight: 600;
}

.ail-decode-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
  gap: 8px;
}

.ail-decode-box {
  padding: 9px 12px;
  border-radius: 8px;
  background: var(--ail-surface-2);
  border: 0.5px solid var(--ail-border-subtle);
}

.ail-decode-box small {
  display: block;
  font-size: 11px;
  color: var(--ail-muted);
  margin-bottom: 2px;
}

.ail-decode-wide {
  grid-column: 1 / -1;
}

.ail-formula-code {
  font-family: var(--ail-font-mono);
  font-size: 12.5px;
}

.ail-decoded-number {
  font-family: var(--ail-font-mono);
  font-size: 14.5px;
  color: var(--ail-accent);
}

.ail-cat-infinity,
.ail-cat-nan {
  color: var(--ail-danger);
}

.ail-cat-subnormal {
  color: var(--ail-warn);
}

.ail-compare-strip {
  padding: 10px 12px;
  border-radius: 8px;
  border: 0.5px dashed var(--ail-border-strong);
}

.ail-compare-head {
  font-size: 12px;
  color: var(--ail-muted);
  margin-bottom: 6px;
}

.ail-compare-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.ail-compare-item {
  padding: 6px 10px;
  border-radius: 6px;
  background: var(--ail-surface-2);
  border: 1px solid transparent;
}

.ail-compare-item.is-selected {
  border-color: var(--ail-accent);
}

.ail-compare-item-top {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--ail-muted);
}

.ail-compare-item-val {
  font-family: var(--ail-font-mono);
  font-size: 12px;
  font-weight: 600;
  margin-top: 2px;
  overflow-wrap: anywhere;
}

.ail-sim-complete-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 10px;
  border-top: 0.5px solid var(--ail-border-subtle);
}

.ail-sim-checklist {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  font-size: 12px;
  color: var(--ail-muted);
}

.ail-sim-checklist .is-done {
  color: var(--ail-ok);
  font-weight: 600;
}

/* Roofline Explorer */
.ail-roofline-controls {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
}

.ail-slider-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--ail-surface-2);
  border: 0.5px solid var(--ail-border-subtle);
}

.ail-slider-top {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
}

.ail-slider-item input[type='range'] {
  padding: 0;
  border: none;
  background: transparent;
  accent-color: var(--ail-accent);
}

.ail-roofline-svg-wrap {
  border: 0.5px solid var(--ail-border);
  border-radius: 10px;
  background: var(--ail-code-bg);
  padding: 6px;
}

.ail-roofline-svg {
  width: 100%;
  height: auto;
  display: block;
}

.ail-roof-zone-mem {
  fill: rgba(217, 119, 6, 0.05);
}

.ail-roof-zone-comp {
  fill: rgba(65, 118, 230, 0.06);
}

.ail-roof-grid {
  stroke: var(--ail-border);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.ail-roof-axis {
  stroke: var(--ail-muted);
  stroke-width: 1.4;
}

.ail-roof-tick {
  font-size: 10.5px;
  fill: var(--ail-muted);
  font-family: var(--ail-font-mono);
}

.ail-roof-axis-title {
  font-size: 11.5px;
  font-weight: 600;
  fill: var(--ail-fg-secondary);
}

.ail-roof-zone-label {
  font-size: 11px;
  font-weight: 600;
}

.ail-roof-zone-label.is-mem {
  fill: var(--ail-measured-fg);
}

.ail-roof-zone-label.is-comp {
  fill: var(--ail-accent);
}

.ail-roof-ridge {
  stroke: var(--ail-sim-fg);
  stroke-width: 1.4;
  stroke-dasharray: 5 4;
}

.ail-roof-ridge-dot {
  fill: var(--ail-sim-fg);
}

.ail-roof-ridge-text {
  font-size: 11px;
  font-weight: 600;
  fill: var(--ail-sim-fg);
}

.ail-roof-curve {
  fill: none;
  stroke: var(--ail-accent);
  stroke-width: 2.5;
  stroke-linejoin: round;
}

.ail-roof-ref rect {
  fill: var(--ail-formula-fg);
}

.ail-roof-ref text {
  font-size: 10.5px;
  fill: var(--ail-formula-fg);
  font-weight: 600;
}

.ail-roof-measured circle {
  fill: var(--ail-measured-fg);
  stroke: var(--ail-surface);
  stroke-width: 1.5;
}

.ail-roof-measured text {
  font-size: 11px;
  font-weight: 600;
  fill: var(--ail-measured-fg);
}

.ail-roof-probe-drop {
  stroke: var(--ail-sign-fg);
  stroke-width: 1.4;
  stroke-dasharray: 3 3;
}

.ail-roof-probe-dot {
  fill: var(--ail-sign-fg);
  stroke: var(--ail-surface);
  stroke-width: 2;
}

.ail-roof-probe-label {
  font-size: 11.5px;
  font-weight: 600;
  fill: var(--ail-sign-fg);
}

.ail-roof-legend {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: var(--ail-muted);
}

.ail-legend-swatch {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  corner-shape: round;
  margin-right: 5px;
}

.ail-legend-swatch.is-probe {
  background: var(--ail-sign-fg);
}

.ail-legend-swatch.is-ref {
  background: var(--ail-formula-fg);
}

.ail-legend-swatch.is-measured {
  background: var(--ail-measured-fg);
}

.ail-regime-mem {
  color: var(--ail-measured-fg);
}

.ail-regime-comp {
  color: var(--ail-accent);
}

/* ActivityView & CodeEditor */
.ail-ex-tabs {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 2px;
}

.ail-ex-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 0.5px solid var(--ail-border);
  background: var(--ail-surface);
  color: var(--ail-fg-secondary);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease;
}

.ail-ex-tab:hover {
  background: var(--ail-hover);
  color: var(--ail-fg);
}

.ail-ex-tab.is-active {
  border-color: color-mix(in srgb, var(--ail-accent) 45%, transparent);
  background: var(--ail-accent-soft);
  color: var(--ail-fg);
}

.ail-ex-tab-title {
  font-weight: 500;
}

.ail-ex-tab.is-done .ail-ex-tab-num {
  color: var(--ail-ok);
  font-weight: 600;
}

.ail-ex-tab-kind {
  font-size: 11px;
  color: var(--ail-muted);
}

.ail-ex-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.ail-ex-kicker {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ail-ex-title {
  font: var(--dsw-font-m-18, 600 17.5px/1.35 system-ui, sans-serif);
  font-weight: 600;
  margin-top: 6px;
}

.ail-concept-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 0.5px solid var(--ail-border-subtle);
}

/* Step Contracts */
.ail-steps-box {
  margin-bottom: 14px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--ail-surface-2);
  border: 0.5px solid var(--ail-border-subtle);
}

.ail-steps-title {
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 8px;
}

.ail-steps-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 8px;
}

.ail-step-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 8px;
  background: var(--ail-surface);
  border: 0.5px solid var(--ail-border);
}

.ail-step-item.is-passed {
  border-color: color-mix(in srgb, var(--ail-ok) 55%, transparent);
}

.ail-step-item.is-failed {
  border-color: color-mix(in srgb, var(--ail-danger) 55%, transparent);
}

.ail-step-icon {
  font-weight: 600;
  font-size: 13.5px;
}

.ail-step-item.is-passed .ail-step-icon {
  color: var(--ail-ok);
}

.ail-step-item.is-failed .ail-step-icon {
  color: var(--ail-danger);
}

.ail-step-body {
  display: flex;
  flex-direction: column;
  font-size: 12px;
}

.ail-step-body code {
  font-family: var(--ail-font-mono);
  font-size: 11px;
  color: var(--ail-muted);
}

/* Prediction Box */
.ail-prediction-box {
  margin-bottom: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--ail-warn-soft);
  border: 0.5px solid color-mix(in srgb, var(--ail-warn) 40%, transparent);
}

.ail-prediction-box textarea {
  width: 100%;
  margin-top: 6px;
  resize: vertical;
}

/* Code Editor */
.ail-editor-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.ail-editor-toolbar-left,
.ail-editor-toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ail-save-indicator {
  font-size: 12px;
  color: var(--ail-ok);
  font-weight: 500;
}

.ail-editor {
  display: flex;
  height: 300px;
  border: 0.5px solid var(--ail-border);
  border-radius: 8px;
  overflow: hidden;
  background: var(--ail-code-bg);
  font-family: var(--ail-font-mono);
  font-size: 12.5px;
  line-height: 20px;
}

.ail-editor-gutter {
  width: 42px;
  flex-shrink: 0;
  padding: 10px 8px 10px 0;
  text-align: right;
  color: var(--ail-muted);
  background: var(--ail-surface-2);
  border-right: 0.5px solid var(--ail-border-subtle);
  overflow: hidden;
  user-select: none;
  font-variant-numeric: tabular-nums;
}

.ail-editor-stage {
  position: relative;
  flex: 1;
  min-width: 0;
}

.ail-editor-highlight,
.ail-editor-input {
  position: absolute;
  inset: 0;
  margin: 0;
  padding: 10px 12px;
  font-family: var(--ail-font-mono);
  font-size: 12.5px;
  line-height: 20px;
  white-space: pre;
  overflow: auto;
  border: none;
}

.ail-editor-highlight {
  pointer-events: none;
  color: var(--ail-fg);
}

.ail-editor-line {
  min-height: 20px;
}

.ail-editor-input {
  background: transparent;
  color: transparent;
  caret-color: var(--ail-fg);
  resize: none;
}

.ail-editor-input::selection {
  background: var(--dsw-alias-bg-document-selection, rgba(59, 130, 246, 0.28));
}

.ail-tok-keyword {
  color: var(--ail-tok-kw);
  font-weight: 600;
}

.ail-tok-string {
  color: var(--ail-tok-str);
}

.ail-tok-number {
  color: var(--ail-tok-num);
}

.ail-tok-comment {
  color: var(--ail-tok-cmt);
  font-style: italic;
}

.ail-tok-builtin {
  color: var(--ail-tok-fn);
}

.ail-action-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 12px;
}

.ail-inline-warn {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--ail-warn);
}

/* Run Result Output */
.ail-run-panel {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 0.5px solid var(--ail-border-subtle);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ail-run-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.ail-run-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ail-status-pill {
  padding: 2px 9px;
  border-radius: 999px;
  corner-shape: round;
  font-size: 11.5px;
  font-weight: 500;
  background: var(--ail-surface-2);
}

.ail-status-pill.is-check-passed {
  background: var(--ail-ok-soft);
  color: var(--ail-ok);
}

.ail-status-pill.is-check-failed,
.ail-status-pill.is-failed,
.ail-status-pill.is-timed_out {
  background: var(--ail-danger-soft);
  color: var(--ail-danger);
}

.ail-run-prediction-echo {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--ail-surface-2);
  border: 0.5px solid var(--ail-border-subtle);
  font-size: 12px;
}

.ail-metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 8px;
}

.ail-metric-card {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--ail-surface-2);
  border: 0.5px solid var(--ail-border-subtle);
}

.ail-metric-card small {
  display: block;
  font-size: 11px;
  color: var(--ail-muted);
}

.ail-log-box {
  border: 0.5px solid var(--ail-border);
  border-radius: 8px;
  overflow: hidden;
  background: var(--ail-code-bg);
}

.ail-log-head {
  padding: 5px 10px;
  font-size: 11px;
  color: var(--ail-muted);
  background: var(--ail-surface-2);
  border-bottom: 0.5px solid var(--ail-border-subtle);
}

.ail-log-box pre {
  margin: 0;
  padding: 10px 12px;
  max-height: 260px;
  overflow: auto;
  font-family: var(--ail-font-mono);
  font-size: 12px;
  white-space: pre-wrap;
}

/* Quiz, Estimate, Explanation */
.ail-quiz-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ail-quiz-option {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 0.5px solid var(--ail-border);
  background: var(--ail-surface-2);
  cursor: pointer;
  transition: background 0.12s ease, border-color 0.12s ease;
}

.ail-quiz-option:hover {
  background: var(--ail-hover);
}

.ail-quiz-option.is-selected {
  border-color: color-mix(in srgb, var(--ail-accent) 55%, transparent);
  background: var(--ail-accent-soft);
}

.ail-quiz-opt-id {
  font-weight: 600;
  color: var(--ail-accent);
}

.ail-estimate-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ail-estimate-input-row {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}

.ail-estimate-input-row input {
  flex: 1;
}

.ail-unit-chips {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ail-explanation-label textarea {
  display: block;
  width: 100%;
  margin-top: 8px;
  resize: vertical;
}

.ail-feedback {
  margin: 12px 0 0;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 12.5px;
}

.ail-feedback-pass {
  background: var(--ail-ok-soft);
  color: var(--ail-ok);
  border: 0.5px solid color-mix(in srgb, var(--ail-ok) 45%, transparent);
}

.ail-feedback-fail {
  background: var(--ail-warn-soft);
  color: var(--ail-warn);
  border: 0.5px solid color-mix(in srgb, var(--ail-warn) 45%, transparent);
}

/* Scaffold: Hints & Note */
.ail-scaffold-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.ail-scaffold-header small {
  display: block;
  color: var(--ail-muted);
  margin-top: 2px;
}

.ail-hint-buttons {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.ail-hint-body {
  margin-top: 10px;
  padding: 10px 14px;
  border-radius: 8px;
  background: var(--ail-surface-2);
  border: 0.5px solid var(--ail-border-subtle);
  border-left: 2.5px solid var(--ail-accent);
}

.ail-note-details {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 0.5px solid var(--ail-border-subtle);
}

.ail-note-details summary {
  cursor: pointer;
  font-weight: 500;
  font-size: 12.5px;
  color: var(--ail-fg-secondary);
}

.ail-note-details textarea {
  width: 100%;
  margin-top: 8px;
  resize: vertical;
}

/* Records View */
.ail-kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
}

.ail-kpi-card {
  padding: 12px 14px;
  border-radius: 10px;
  background: var(--ail-surface);
  border: 0.5px solid var(--ail-border);
}

.ail-kpi-card small {
  display: block;
  color: var(--ail-muted);
  font-size: 11.5px;
}

.ail-kpi-card strong {
  font-size: 20px;
  font-weight: 600;
  color: var(--ail-fg);
  font-variant-numeric: tabular-nums;
}

.ail-section-head {
  margin-bottom: 12px;
}

.ail-section-head small {
  display: block;
  color: var(--ail-muted);
  margin-top: 2px;
}

.ail-review-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ail-review-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--ail-surface-2);
  border: 0.5px solid var(--ail-border-subtle);
}

.ail-review-tags {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ail-review-main p {
  margin: 4px 0 0;
}

.ail-review-actions {
  display: flex;
  gap: 6px;
}

.ail-profile-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
}

.ail-profile-grid label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  font-weight: 500;
  color: var(--ail-fg-secondary);
}

.ail-profile-wide {
  grid-column: 1 / -1;
}

.ail-file-btn {
  position: relative;
  overflow: hidden;
}

.ail-file-btn input[type='file'] {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.ail-io-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 10px;
  font-size: 12px;
  font-weight: 500;
}

.ail-io-box textarea {
  font-family: var(--ail-font-mono);
  font-size: 11.5px;
}

/* Right Drawers: Glossary & Mentor */
.ail-drawer,
.ail-mentor-drawer {
  width: 300px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--ail-sidebar-bg);
  border-left: 0.5px solid var(--ail-border);
  overflow: hidden;
}

.ail-drawer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 0.5px solid var(--ail-border-subtle);
}

.ail-drawer-header strong {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}

.ail-drawer-header small {
  display: block;
  font-size: 11px;
  color: var(--ail-muted);
  margin-top: 2px;
}

.ail-drawer-search {
  padding: 8px 14px;
  border-bottom: 0.5px solid var(--ail-border-subtle);
}

.ail-drawer-search input {
  width: 100%;
}

.ail-drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ail-glossary-card {
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--ail-surface);
  border: 0.5px solid var(--ail-border);
}

.ail-glossary-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.ail-glossary-aliases {
  font-size: 11px;
  color: var(--ail-muted);
  margin-top: 2px;
}

.ail-glossary-short,
.ail-glossary-analogy {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--ail-fg-secondary);
}

.ail-glossary-foot {
  margin-top: 6px;
  text-align: right;
}

.ail-mentor-collapsed {
  width: 38px;
  flex-shrink: 0;
  background: var(--ail-sidebar-bg);
  border-left: 0.5px solid var(--ail-border);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 12px;
}

.ail-mentor-rail-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px 4px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--ail-fg-secondary);
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
}

.ail-mentor-rail-btn:hover {
  background: var(--ail-hover);
  color: var(--ail-fg);
}

.ail-mentor-rail-text {
  writing-mode: vertical-rl;
  font-size: 11.5px;
  font-weight: 500;
}

.ail-mentor-controls {
  padding: 8px 14px;
  border-bottom: 0.5px solid var(--ail-border-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}

.ail-mentor-controls select {
  width: 100%;
  margin-top: 3px;
}

.ail-checkbox-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: var(--ail-fg-secondary);
}

.ail-mentor-messages {
  flex: 1;
  overflow-y: auto;
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ail-mentor-empty p {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--ail-muted);
}

.ail-mentor-chips {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ail-mentor-chips button {
  text-align: left;
  justify-content: flex-start;
}

.ail-msg {
  padding: 8px 10px;
  border-radius: 10px;
  font-size: 12px;
}

.ail-msg-user {
  background: var(--ail-accent-soft);
  align-self: flex-end;
  max-width: 92%;
}

.ail-msg-tutor {
  background: var(--ail-surface);
  border: 0.5px solid var(--ail-border);
}

.ail-msg-meta {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--ail-muted);
  margin-bottom: 3px;
}

.ail-mentor-selection {
  margin: 0 14px;
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--ail-surface);
  border: 0.5px solid var(--ail-border-subtle);
  font-size: 11px;
}

.ail-mentor-selection-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.ail-mentor-composer {
  padding: 10px 14px;
  border-top: 0.5px solid var(--ail-border-subtle);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ail-mentor-composer textarea {
  width: 100%;
  resize: vertical;
}

/* Loading State */
.ail-loading-shell {
  margin: auto;
  text-align: center;
  padding: 32px;
}

.ail-spinner {
  width: 24px;
  height: 24px;
  margin: 0 auto 10px;
  border: 2px solid var(--ail-border);
  border-top-color: var(--ail-accent);
  border-radius: 50%;
  corner-shape: round;
  animation: ail-spin 0.8s linear infinite;
}

/* Hardware Switcher, Command Palette, Completions, Radar & Incident Modules */
.ail-hardware {
  display: grid;
  gap: 6px;
  padding: 10px 12px;
  border: 0.5px solid var(--ail-border);
  border-radius: 8px;
  background: var(--ail-surface-2);
  margin: 6px 0;
}

.ail-hardware input {
  max-width: 9em;
}

.ail-palette-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  align-items: start;
  justify-items: center;
  padding: 9vh 16px;
  background: var(--ail-mask);
  backdrop-filter: blur(4px);
}

.ail-palette {
  width: min(560px, 100%);
  max-height: 72vh;
  padding: 12px;
  border-radius: 12px;
  border: 0.5px solid var(--ail-border);
  background: var(--ail-surface);
  color: var(--ail-fg);
  box-shadow: var(--ail-shadow);
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow: hidden;
}

.ail-palette-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  font-weight: 500;
  color: var(--ail-muted);
  padding: 0 4px;
}

.ail-palette-search {
  position: relative;
  display: flex;
  align-items: center;
}

.ail-palette-search svg {
  position: absolute;
  left: 10px;
  color: var(--ail-muted);
  pointer-events: none;
}

.ail-palette label,
.ail-palette input {
  display: block;
  width: 100%;
}

.ail-palette-search input {
  padding-left: 32px;
  background: var(--ail-surface-2);
  border-color: var(--ail-border-subtle);
}

.ail-palette [role='listbox'],
.ail-completions {
  display: grid;
  gap: 2px;
  max-height: 48vh;
  overflow: auto;
  overscroll-behavior: contain;
}

.ail-palette [role='option'],
.ail-completions button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  text-align: left;
  overflow-wrap: anywhere;
  color: var(--ail-fg);
  background: transparent;
  border: 0;
  border-radius: 8px;
  padding: 7px 10px;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}

.ail-palette [role='option']:hover,
.ail-completions button:hover {
  background: var(--ail-hover);
}

.ail-palette [aria-selected='true'],
.ail-completions [aria-selected='true'] {
  background: var(--ail-accent-soft);
  color: var(--ail-accent);
  font-weight: 500;
}

.ail-completions {
  position: absolute;
  z-index: 5;
  bottom: 6px;
  right: 6px;
  max-height: 48%;
  max-width: 80%;
  padding: 4px;
  border-radius: 8px;
  background: var(--ail-surface);
  border: 0.5px solid var(--ail-border);
  box-shadow: var(--ail-shadow);
  font-family: var(--ail-font-mono);
  font-size: 12px;
}

.ail-project {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ail-project > p {
  margin: 0;
  font-size: 12px;
  color: var(--ail-muted);
}

.ail-project .ail-presets button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--ail-font-mono);
}

.ail-sweep,
.ail-incident {
  background: var(--ail-surface);
  border: 0.5px solid var(--ail-border);
  border-radius: 10px;
  padding: 14px 16px;
  margin-bottom: 12px;
}

.ail-radar-grid {
  display: grid;
  grid-template-columns: minmax(9rem, 1fr) minmax(0, 2fr);
  align-items: center;
  gap: 12px;
}

.ail-radar-grid svg {
  width: 100%;
  max-height: 15rem;
}

.ail-radar-grid table {
  width: 100%;
  font-size: 12.5px;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}

.ail-radar-grid th,
.ail-radar-grid td {
  text-align: start;
  padding: 6px 8px;
  border-bottom: 0.5px solid var(--ail-border-subtle);
}

.ail-radar-grid th {
  color: var(--ail-muted);
  font-weight: 500;
}

.ail-radar-grid td:nth-child(3) {
  color: var(--ail-measured-fg);
}

.ail-radar-grid td:nth-child(4) {
  color: var(--ail-accent);
}

.ail-placement fieldset,
.ail-incident fieldset {
  min-width: 0;
  margin-block: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 0.5px solid var(--ail-border);
  background: var(--ail-surface-2);
}

.ail-placement legend,
.ail-incident legend {
  padding: 0 6px;
  font-weight: 500;
  font-size: 12.5px;
}

.ail-placement label {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 3px 0;
}

.ail-overview-diagnostics {
  margin-bottom: 14px;
}

.ail-overview-diagnostics summary,
.ail-placement summary {
  cursor: pointer;
  font-weight: 600;
  color: var(--ail-fg);
}

@media (max-width: 800px) {
  .ail-radar-grid {
    grid-template-columns: 1fr;
  }
}

.ai-infra-lab :is(.ail-model-plot,.ail-diff,.ail-trace,.ail-blueprint) { min-width: 0; max-width: 100%; }
.ail-model-plot { margin: .6rem 0; }
.ail-model-plot svg,.ail-explorer > svg,.ail-trace svg { width: 100%; display: block; }
.ai-infra-lab :is(.ail-model-plot,.ail-explorer,.ail-trace) svg text { fill: var(--ail-fg); font: 11px var(--ail-font, sans-serif); }
.ail-explorer figure figcaption,.ail-diff small { color: var(--ail-fg-secondary); }
.ail-track-controls,.ail-blueprint-fields { display: grid; gap: .45rem; }
.ail-track-controls { padding: .3rem .7rem .65rem; border-bottom: .5px solid var(--ail-border-subtle); }
.ail-blueprint-fields { grid-template-columns: repeat(auto-fit,minmax(min(100%,9rem),1fr)); margin: .8rem 0; }
.ai-infra-lab :is(.ail-track-controls,.ail-blueprint-fields,.ail-blueprint .ail-controls) :is(input:not([type=checkbox]), select) { display:block; width:100%; box-sizing:border-box; min-width:0; color:var(--ail-fg); background:var(--ail-surface); border:.5px solid var(--ail-border); border-radius:6px; padding:.35rem; }
.ail-track-controls label,.ail-blueprint-fields label { font-size:12px; color:var(--ail-fg-secondary); }
.ail-track-controls progress { display:block; width:100%; }
.ail-lesson-heading { display:flex; align-items:center; justify-content:space-between; gap:.5rem; }
.ail-star { border-radius:50%; corner-shape:round; }
.ail-star[aria-pressed=true] svg { fill:var(--ail-accent-soft); color:var(--ail-accent); }
.ail-main-tabs { flex-wrap:wrap; }
.ail-diff pre,.ail-trace-scroll { overflow:auto; max-width:100%; max-height:28rem; }
.ail-diff pre { tab-size:4; font-family:var(--ail-font-mono); font-size:12px; line-height:1.55; padding:8px 10px; border-radius:8px; background:var(--ail-code-bg); border:0.5px solid var(--ail-border-subtle); }
.ail-diff pre span { display:block; white-space:pre; min-width:max-content; }
.ail-diff pre small { display:inline-block; min-width:5em; padding-inline:.3rem; }
.ail-diff-remove { background:var(--ail-danger-soft); }
.ail-diff-add { background:var(--ail-ok-soft); }
.ail-trace-compute { fill:var(--ail-accent); }
.ail-trace-communication { fill:var(--ail-measured-fg); }
.ail-trace-memory { fill:var(--ail-ok); }
.ail-trace-idle { fill:var(--ail-surface-2); }
.ail-blueprint td { text-align:end; font-variant-numeric:tabular-nums; }
.ail-blueprint .ail-presets { flex-wrap:wrap; }
/* Workbench calculations and trace figures */
.ail-scratch-drawer { position:absolute; inset-block-start:3.25rem; inset-inline-end:.75rem; z-index:12; width:min(25rem,calc(100% - 1.5rem)); max-height:75vh; overflow:auto; box-sizing:border-box; color:var(--ail-fg); background:var(--ail-surface); box-shadow:var(--ail-shadow); }
.ail-scratchpad { display:grid; gap:.55rem; min-width:0; margin-block:.6rem; }
.ail-scratchpad label { display:grid; gap:.3rem; color:var(--ail-fg-secondary); }
.ail-scratchpad input { min-width:0; width:100%; box-sizing:border-box; padding:.5rem; font:inherit; color:var(--ail-fg); background:var(--ail-surface); border:.5px solid var(--ail-border); border-radius:6px; corner-shape:round; }
.ail-scratchpad output,.ail-inline-calc { display:block; padding:.5rem; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; color:var(--ail-formula-fg); }
.ail-scratchpad ul { margin:0; padding-inline-start:1rem; max-height:10rem; overflow:auto; }
.ail-scratchpad button { max-width:100%; white-space:normal; overflow-wrap:anywhere; }
.ail-estimate-scratch { margin-block:.6rem; }
.ail-estimate-scratch summary { cursor:pointer; color:var(--ail-fg-secondary); }
.ail-plans,.ail-pattern-grid { display:grid; gap:.75rem; grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr)); }
.ail-plans>section,.ail-plan-deltas,.ail-pattern-grid figure { min-width:0; margin:0; padding:.65rem; border:.5px solid var(--ail-border); border-radius:8px; corner-shape:round; }
.ail-plans .ail-presets { display:flex; flex-wrap:wrap; }
.ail-pattern-grid { grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr)); }
.ail-pattern-grid svg { width:100%; height:auto; display:block; color:var(--ail-accent); }
.ail-pattern-grid figcaption { margin-block-start:.35rem; font-size:12px; overflow-wrap:anywhere; }
.ail-bank-grid,.ail-copy-chart,.ail-project-graph { display:block; width:100%; max-width:36rem; height:auto; margin:.6rem auto; color:var(--ail-fg-secondary); }
.ail-bank-grid text,.ail-project-graph text { fill:var(--ail-fg); }
.ail-project-graph [role=button] { cursor:pointer; }
.ail-project-graph [aria-pressed=true] rect { fill:var(--ail-surface-2); stroke:var(--ail-accent); }
.ail-project-graph [role=button]:focus-visible { outline:2px solid var(--ail-accent); }
.ail-plan-deltas { margin-block:.75rem; overflow-wrap:anywhere; }
.ail-pillar-filter { display:flex; flex-wrap:wrap; gap:6px; margin:8px 0 12px; }
.ail-pillar-filter button[aria-pressed="true"] { border-color: color-mix(in srgb, var(--ail-accent) 45%, transparent); background: var(--ail-accent-soft); color: var(--ail-accent); font-weight: 500; }
.ail-radar-grid svg text { font-size: 10.5px; }
.ail-domain-table-wrap { min-width:0; max-height:22rem; overflow:auto; border:0.5px solid var(--ail-border-subtle); border-radius:8px; corner-shape:round; }
.ail-domain-cell { display:grid; gap:4px; min-width:0; }
.ail-domain-meta { display:flex; align-items:center; gap:8px; min-width:0; }
.ail-domain-meta progress { flex:1; min-width:48px; height:6px; accent-color: var(--ail-accent); }
.ail-mod-dot { display:inline-block; width:7px; height:7px; border-radius:50%; corner-shape:round; background:var(--ail-muted); flex:none; }
.ail-mod-dot.is-passed { background:var(--ail-ok); }
.ail-mod-dot.is-failed { background:var(--ail-danger); }
.ail-mod-dot.is-pending { background:var(--ail-border-strong); }
.ail-mod-count { font-size:11px; color:var(--ail-muted); font-variant-numeric:tabular-nums; }
.ail-mod-alert { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border-radius:8px; corner-shape:round; background:var(--ail-danger-soft); border:0.5px solid color-mix(in srgb, var(--ail-danger) 35%, transparent); color:var(--ail-danger); font-size:12px; }
.ail-study-sprint { display:grid; gap:10px; }
.ail-sprint-controls { display:flex; flex-wrap:wrap; align-items:center; gap:10px 14px; }
.ail-sprint-controls progress { flex:1; min-width:120px; height:8px; accent-color:var(--ail-accent); }
.ail-sprint-controls label { display:inline-flex; align-items:center; gap:6px; font-size:12.5px; color:var(--ail-fg-secondary); }
.ail-sprint-controls input { width:4.5rem; padding:4px 8px; border:0.5px solid var(--ail-border); border-radius:6px; corner-shape:round; background:var(--ail-surface); color:var(--ail-fg); }
.ail-sprint-tasks { display:grid; gap:6px; }
.ail-sprint-tasks strong { font-size:12.5px; color:var(--ail-fg-secondary); }
@media (max-width:680px) { .ail-plans { grid-template-columns:minmax(0,1fr); } .ail-scratch-trigger { max-width:100%; } }

@keyframes ail-spin {
  to {
    transform: rotate(360deg);
  }
}
`
