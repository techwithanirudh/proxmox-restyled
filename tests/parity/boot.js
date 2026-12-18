/* Opens Proxmox the way a userscript manager does: our scripts run before any of Proxmox's. The browser tool has no hook for that, so a blank
   page on the same origin is rewritten with Proxmox's own HTML, scripts first. */
([hash, mode, ...scripts]) => {
  const x = new XMLHttpRequest(); x.open("GET", "/", false); x.send();
  history.replaceState(null, "", "/" + hash); window.__ptMode = mode; window.__errs = [];
  addEventListener("error", (e) => window.__errs.push(`${e.message} ${(e.error?.stack || "").slice(0, 500)}`));
  window.__src = scripts;
  document.open(); document.write(x.responseText.replace(/<script(?= )/gi, "<script charset=\"utf-8\"").replace(/<head[^>]*>/i, (h) => h + "<script>for (const s of window.__src) (0,eval)(s)</" + "script>")); document.close();
}
