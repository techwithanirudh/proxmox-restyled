import paths from "virtual:icons";

export const q = (selector, root) => Ext.ComponentQuery.query(selector, root);
export const esc = (s) => Ext.htmlEncode(String(s ?? ""));
export const strip = (s) => Ext.htmlDecode(Ext.util.Format.stripTags(String(s ?? ""))).replace(/\s+/g, " ").trim();
export const on = (el, type, fn) => el.addEventListener(type, fn);

/** Phosphor icon as inline SVG. Names are written with a ph: prefix so the build can find and embed them. */
export const icon = (name, size = 16, cls = "") =>
  `<svg class="pt-i ${cls}" width="${size}" height="${size}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="${paths[name.slice(3)]}"/></svg>`;

export const dot = (status, label) => `<i class="pt-dot ${status}"${label ? ` role="img" aria-label="${esc(label)}" title="${esc(label)}"` : ""}></i>`;

/** An Ext component that holds our own markup. */
export const block = (cls, html = "", cfg = {}) => Ext.create("Ext.Component", { cls, html, ...cfg });

/** Runs fn now if the component is rendered, otherwise when it is. */
export const whenRendered = (cmp, fn) => (cmp.rendered ? fn() : cmp.on("afterrender", fn, null, { single: true }));

/** Runs fn and keeps Proxmox working if it throws: the stock control stays in place. */
export const attempt = (what, fn) => {
  try { return fn(); } catch (e) { console.warn(`[Proxmox Tweaks] ${what}`, e); (window.__errs ??= []).push(`${what}: ${e.stack}`); }
};
