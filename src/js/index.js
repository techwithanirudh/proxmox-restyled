import css from "virtual:css";
import { attempt } from "./dom.js";
import { applyTheme } from "./theme.js";
import { installGrids } from "./grids.js";
import { installDialogs } from "./dialogs.js";
import { installSettings } from "./settings.js";
import { installSearch } from "./search.js";
import { installLoading } from "./loading.js";
import { installMenus } from "./menu.js";
import { installTabs } from "./tabs.js";
import { installSummary } from "./summary.js";
import { installTags } from "./tags.js";
import { installLogin } from "./login.js";
import { dressPage } from "./pages.js";
import { mountShell, mountTabs } from "./shell.js";

function start() {
  const html = document.documentElement, style = document.createElement("style"); style.id = "proxmox-tweaks"; style.textContent = css;
  html.append(style); html.classList.add("pt"); applyTheme();
  const show = () => html.classList.add("pt-ready"); setTimeout(show, 4000); // never keep the page hidden if something goes wrong

  const install = () => {
    if (!window.Ext || !window.PVE) return show(); // not the main interface (mobile, or a proxy error page)
    Ext.onReady(() => Ext.getBody().removeCls("x-keyboard-mode")); // ExtJS leaves it on for good, which puts its own focus colours on everything clicked; ours follow :focus-visible
    attempt("loading", installLoading); attempt("tables", installGrids); attempt("dialogs", installDialogs); attempt("tabs", installTabs); attempt("menus", installMenus); attempt("summary", installSummary); attempt("tags", installTags); attempt("search", installSearch); attempt("settings", installSettings); attempt("login", installLogin);
    if (PVE.ceph?.Install) Ext.override(PVE.ceph.Install, { width: 420 });
    Ext.override(PVE.panel.Config, { onAdd(page) { if (!page.isDocked) attempt("page", () => dressPage(this, page)); return this.callParent(arguments); } });
    waitFor(() => Ext.ComponentQuery.query("pveStdWorkspace")[0] ?? Ext.ComponentQuery.query("viewport").find((v) => v.down?.("pveResourceTree")), (ws) => {
      const late = ws.down("#content").items.getCount() > 0; 
      const shell = attempt("shell", () => mountShell(ws)); if (!shell) return show(); // stock layout stays usable
      const content = ws.down("#content"), tabs = (panel) => panel.down?.("treelist#menu") && attempt("tabs", () => mountTabs(panel, shell));
      content.on("add", (_, panel) => tabs(panel)); // before the first paint, so Proxmox's own menu never shows
      if (late) reselect(shell.tree); // installed into a page that was already open
      show();
    });
  };
  if (window.PVE?.panel?.Config) install(); else document.addEventListener("DOMContentLoaded", install, { once: true });
}

function reselect(tree) { const sm = tree.getSelectionModel(), r = tree.getSelection()[0]; if (!r) return; tree.suspendEvent("selectionchange"); sm.deselectAll(true); tree.resumeEvent("selectionchange"); sm.select(r); }
function waitFor(test, then, tries = 600) { const hit = test(); if (hit) return then(hit); if (hit === null || tries <= 0) return; setTimeout(() => waitFor(test, then, tries - 1), 50); }

if (window.top === window && !/[?&](console|novnc)=/.test(location.search)) start();
