import { dot, esc, icon } from "./dom.js";
import { say } from "./strings.js";

// Cell recipes from the mockup. Every value is escaped here, so callers pass plain text.
export const none = '<span class="pt-sub">–</span>';
const some = (v) => v !== undefined && v !== null && v !== "" && v !== "-";
export const sub = (v) =>
  some(v) ? `<span class="pt-sub">${esc(v)}</span>` : none;
export const num = (v) =>
  some(v) ? `<span class="pt-num">${esc(v)}</span>` : none;
export const text = (v) => (some(v) ? esc(v) : none);
export const strong = (v) => `<span class="pt-strong">${esc(v)}</span>`;
export const named = (ico, v) =>
  `<span class="pt-named">${icon(ico)}<span>${esc(v)}</span></span>`;
export const state = (s, v, quiet) =>
  `<span class="pt-state">${dot(s)}<span class="${quiet ? "pt-sub" : ""}">${esc(v)}</span></span>`;
export const yes = (v) =>
  v
    ? say("Yes", gettext("Yes"))
    : `<span class="pt-sub">${say("No", gettext("No"))}</span>`;
export const badge = (kind, v) =>
  `<span class="pt-badge ${kind}">${esc(v)}</span>`;
export const meter = (pct, cls = "") =>
  `<span class="pt-meter ${cls} ${pct > 80 ? "high" : ""}" role="meter" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100, Math.max(0, pct))}%"></i></span>`;
export const usage = (fraction) =>
  Number.isFinite(fraction) && fraction >= 0
    ? `<span class="pt-usage">${meter(fraction * 100, "thin")}<span class="pt-num">${(fraction * 100).toFixed(1)}%</span></span>`
    : none;
export const toggle = (v) =>
  `<span class="pt-switch" role="switch" aria-checked="${!!v}"></span>`;
