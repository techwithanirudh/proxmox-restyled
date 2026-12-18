import paths from "virtual:icons";

export const q = (selector, root) => Ext.ComponentQuery.query(selector, root);
export const esc = (s) => Ext.htmlEncode(String(s ?? ""));
/** Hover text in Proxmox's own tooltip. It reads the attribute as HTML, so the text is escaped twice. */
export const tip = (s) => (s ? `data-qtip="${esc(esc(s))}"` : "");
export const strip = (s) =>
  Ext.htmlDecode(Ext.util.Format.stripTags(String(s ?? "")))
    .replaceAll(/\s+/g, " ")
    .trim();
export const on = (el, type, fn) => el.addEventListener(type, fn);

export const icon = (name, size = 16, cls = "") =>
  `<svg class="pt-i ${cls}" width="${size}" height="${size}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="${paths[name.slice(3)]}"/></svg>`;

export const dot = (status, label) =>
  `<i class="pt-dot ${status}"${label ? ` role="img" aria-label="${esc(label)}" ${tip(label)}` : ""}></i>`;

export const block = (cls, html = "", cfg = {}) =>
  Ext.create("Ext.Component", { cls, html, ...cfg });

export const whenRendered = (cmp, fn) =>
  cmp.rendered ? fn() : cmp.on("afterrender", fn, null, { single: true });

export const attempt = (what, fn) => {
  try {
    return fn();
  } catch (error) {
    console.warn(`[Proxmox Restyled] ${what}`, error);
    (window.__errs ??= []).push(`${what}: ${error.stack}`);
  }
};
