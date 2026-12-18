import css from "virtual:css";

import { installDialogs } from "./dialogs.js";
import { attempt } from "./dom.js";
import { installGrids } from "./grids.js";
import { installHistory } from "./history.js";
import { asking, installLoading } from "./loading.js";
import { installLogin } from "./login.js";
import { installManual } from "./manual.js";
import { installMenus } from "./menu.js";
import { dressPage } from "./pages.js";
import { installSearch } from "./search.js";
import { installSettings } from "./settings.js";
import { mountShell, mountTabs } from "./shell.js";
import { installSummary } from "./summary.js";
import { installTabs } from "./tabs.js";
import { installTagColors } from "./tagcolors.js";
import { installTags } from "./tags.js";
import { applyTheme } from "./theme.js";
import { installTips } from "./tips.js";

const MANUAL = /^\/pve-docs\//;

function start() {
  const me = {};
  window.__pt = me;
  // Installed twice, or under its old name as well: only the last copy runs.
  document.querySelector("#proxmox-restyled")?.remove();
  document.querySelector("#proxmox-tweaks")?.remove();
  const html = document.documentElement,
    style = document.createElement("style");
  style.id = "proxmox-restyled";
  style.textContent = css;
  html.append(style);
  applyTheme();
  if (MANUAL.test(location.pathname)) {
    installManual();
    return;
  }
  html.classList.add("pt");
  const show = () => html.classList.add("pt-ready");
  setTimeout(show, 4000); // never keep the page hidden if something goes wrong
  const frame = () =>
    window.Proxmox
      ? Proxmox.UserName && html.classList.add("pt-frame")
      : requestAnimationFrame(frame);
  frame(); // signed in: the outline of the page to come

  addEventListener(
    "keydown",
    (e) => {
      if (/^(Tab|Arrow)/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        html.classList.add("pt-keys");
      }
    },
    true
  );
  addEventListener("pointerdown", () => html.classList.remove("pt-keys"), true);

  const install = () => {
    if (window.__pt !== me) {
      style.remove();
      return;
    }
    if (!window.Ext || !window.PVE) {
      return show();
    } // not the main interface (mobile, or a proxy error page)
    Ext.onReady(() => Ext.getBody().removeCls("x-keyboard-mode")); // ExtJS leaves it on for good, which puts its own focus colours on everything clicked; ours follow :focus-visible
    attempt("loading", installLoading);
    attempt("tables", installGrids);
    attempt("dialogs", installDialogs);
    attempt("tag colors", installTagColors);
    attempt("history", installHistory);
    attempt("tabs", installTabs);
    attempt("menus", installMenus);
    attempt("summary", installSummary);
    attempt("tags", installTags);
    attempt("tooltips", installTips);
    attempt("search", installSearch);
    attempt("settings", installSettings);
    attempt("login", installLogin);
    if (PVE.ceph?.Install) {
      Ext.override(PVE.ceph.Install, { width: 420 });
    }
    Ext.override(PVE.panel.Config, {
      onAdd(page) {
        if (!page.isDocked) {
          attempt("page", () => dressPage(this, page));
        }
        return this.callParent(arguments);
      },
    });
    waitFor(
      () =>
        Ext.ComponentQuery.query("pveStdWorkspace")[0] ??
        Ext.ComponentQuery.query("viewport").find((v) =>
          v.down?.("pveResourceTree")
        ),
      (ws) => {
        const late = ws.down("#content").items.getCount() > 0;
        const shell = attempt("shell", () => mountShell(ws));
        if (!shell) {
          return show();
        } // stock layout stays usable
        const content = ws.down("#content"),
          tabs = (panel) =>
            panel.down?.("treelist#menu") &&
            attempt("tabs", () => mountTabs(panel));
        content.on("add", (_, panel) => tabs(panel)); // before the first paint, so Proxmox's own menu never shows
        if (late) {
          reselect(shell.tree);
        } // installed into a page that was already open
        reveal(content, show);
      }
    );
  };
  if (window.PVE?.panel?.Config) {
    install();
  } else {
    document.addEventListener("DOMContentLoaded", install, { once: true });
  }
}

/** Shows the page in one go: once the first one is in place and has its data, or soon after if the server takes its time. */
function reveal(content, show) {
  const began = performance.now();
  let since;
  const check = () => {
    const now = performance.now();
    if (content.items.getCount()) {
      since ??= now;
    }
    const done = since
      ? !asking(since) || now - since > 800
      : now - began > 2500;
    if (done) {
      requestAnimationFrame(() => requestAnimationFrame(show));
    } else {
      setTimeout(check, 16);
    }
  };
  check();
}

function reselect(tree) {
  const sm = tree.getSelectionModel(),
    r = tree.getSelection()[0];
  if (!r) {
    return;
  }
  tree.suspendEvent("selectionchange");
  sm.deselectAll(true);
  tree.resumeEvent("selectionchange");
  sm.select(r);
}
function waitFor(test, then, tries = 600) {
  const hit = test();
  if (hit) {
    return then(hit);
  }
  if (hit === null || tries <= 0) {
    return;
  }
  setTimeout(() => waitFor(test, then, tries - 1), 50);
}

// Consoles, the API viewer and plain API answers are pages of their own, and stay as Proxmox made them.
const OTHER = /^\/(api2|novnc|xtermjs|pve2|pwt|pve-docs\/api-viewer)\//;
if (
  window.top === window &&
  !/[?&](console|novnc)=/.test(location.search) &&
  !OTHER.test(location.pathname)
) {
  start();
}
