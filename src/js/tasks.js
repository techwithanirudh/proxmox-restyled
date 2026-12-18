import {
  attempt,
  block,
  dot,
  esc,
  icon,
  on,
  q,
  strip,
  whenRendered,
} from "./dom.js";
import { say, sentence } from "./strings.js";
import { slider } from "./tabs.js";

const KEY = "pt-tasks",
  CLOSED = 48,
  OPEN = 274;
export const taskName = (d) =>
  strip(Proxmox.Utils.format_task_description(d.type, d.id));
export const taskState = (d) =>
  d.status
    ? ({ ok: "on", warning: "warn" }[
        Proxmox.Utils.parse_task_status(d.status)
      ] ?? "error")
    : "run";

/** The log panel shows its newest task on one line and expands to the full table. */
export function mountTasks(south) {
  const strip1 = block(
    "pt-tasks",
    `<button type="button"><b>${say("Tasks", gettext("Tasks"))}</b><span class="last"></span>${icon("ph:caret-up", 12, "end")}</button>`,
    { dock: "top", height: CLOSED }
  );
  const head = block(
    "pt-tasks-head",
    `<div><div class="pt-tabs sm" role="tablist"><i class="ind"></i></div><button type="button" class="pt-btn ghost sm square" aria-label="Collapse" data-qtip="Collapse">${icon("ph:caret-down", 12)}</button></div>`,
    { dock: "top", height: 45, hidden: true }
  );
  south.tabBar.hide();
  south.minHeight = 0;
  south.insertDocked(0, [strip1, head]);
  south.setHeight(CLOSED);
  const open = (yes, save = true) => {
    Ext.suspendLayouts();
    strip1.setHidden(yes);
    head.setHidden(!yes);
    south.setHeight(
      yes ? Math.min(OPEN, Ext.getBody().getHeight() - 250) : CLOSED
    );
    Ext.resumeLayouts(true);
    if (save) {
      localStorage.setItem(KEY, yes ? "open" : "");
    }
    if (yes) {
      south.getActiveTab()?.updateLayout();
    }
    q("window")
      .filter((w) => w.hasCls("install-mask") && w.isVisible())
      .forEach((w) => {
        w.zIndexManager?.onContainerResize();
        w.center();
      }); // the cover over the Ceph page follows the page
  };
  whenRendered(strip1, () => {
    on(strip1.el.dom, "click", () => open(true));
    const store = q("pveClusterTasks", south)[0].getStore();
    const draw = () =>
      attempt("newest task", () => {
        const r = store.getAt(0),
          el = strip1.el?.dom.querySelector(".last");
        if (!el) {
          return;
        }
        if (!r) {
          return void (el.innerHTML = `<span>${say("No recent tasks", gettext("No tasks found"))}</span>`);
        }
        const s = taskState(r.data),
          name = taskName(r.data).replace(
            / - (\w)/,
            (_, c) => ` ${c.toLowerCase()}`
          );
        el.innerHTML = `${dot(s === "run" ? "warn" : s)}<span>${esc(name)}${s === "error" ? say(" failed", "") : s === "run" ? say(" running", "") : ""}</span><time>${Ext.Date.format(r.data.starttime, "H:i")}</time>`;
      });
    store.on("datachanged", draw);
    store.on("load", draw);
    draw();
  });
  whenRendered(head, () => {
    const bar = head.el.dom.querySelector(".pt-tabs");
    south.items.each((p) => {
      const b = Object.assign(document.createElement("button"), {
        type: "button",
        className: "pt-tab",
        textContent: sentence(strip(p.title)),
      });
      b.setAttribute("role", "tab");
      b.onclick = () => south.setActiveTab(p);
      bar.append(b);
    });
    const mark = () => {
      bar.querySelectorAll(".pt-tab").forEach((b, i) => {
        const sel = south.items.getAt(i) === south.getActiveTab();
        b.setAttribute("aria-selected", String(sel));
      });
    };
    south.on("tabchange", mark);
    mark();
    slider(bar);
    on(head.el.dom.querySelector(".pt-btn"), "click", () => open(false));
  });
  if (localStorage.getItem(KEY)) {
    open(true, false);
  }
}
