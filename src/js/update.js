import release from "virtual:release";

import { block } from "./dom.js";

const CHANGES = `${release.site}/docs/changelog`;
const visit = (url) => open(url, "_blank", "noopener,noreferrer");

const newer = (a, b) =>
  a.localeCompare(b, "en", { numeric: true, sensitivity: "base" }) > 0;

/** Reads the version out of the file that Install opens. The answer stays text: nothing here runs it. */
async function newest() {
  const answer = await fetch(release.script, {
    cache: "no-cache",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(15_000),
  });
  const text = await answer.text();
  const found = text.match(/^\/\/ @version\s+(\d+\.\d+\.\d+)$/m);
  if (!answer.ok || !found) {
    throw new Error(`no version in the answer (${answer.status})`);
  }
  return found[1];
}

export function openUpdate() {
  const text = block("pt-update"),
    button = (name, label, handler, cls) => ({
      xtype: "button",
      itemId: name,
      text: label,
      handler,
      cls,
      hidden: true,
    });
  const win = Ext.create("Ext.window.Window", {
    title: "Update Proxmox Restyled",
    modal: true,
    width: 460,
    items: [text],
    buttons: [
      button("close", gettext("Close"), () => win.close(), "pt-dlg-cancel"),
      button("changes", "View changes", () => visit(CHANGES), "pt-dlg-cancel"),
      button("retry", "Try again", () => check(), "pt-dlg-primary"),
      button(
        "install",
        "Install",
        () => {
          visit(release.script);
          win.close();
        },
        "pt-dlg-primary"
      ),
    ],
  });
  const show = (html, ...names) => {
    if (win.destroyed) {
      return;
    }
    text.setHtml(html);
    win
      .query("button[itemId]")
      .forEach((b) => b.setHidden(!names.includes(b.itemId)));
    win.updateLayout();
    win.center();
  };
  const check = async () => {
    show("<p>Looking for a new version…</p>", "close");
    try {
      const found = await newest();
      if (newer(found, release.version)) {
        show(
          `<p>Version ${found} is available. You have ${release.version}.</p><p>Your script manager shows the new script and asks before it installs it. Reload Proxmox afterwards.</p>`,
          "changes",
          "install"
        );
      } else {
        show(
          `<p>You have the newest version, ${release.version}.</p>`,
          "close"
        );
      }
    } catch (error) {
      console.warn("[Proxmox Restyled] update", error);
      show(
        `<p>Could not reach ${new URL(release.site).host}. Check that this browser has internet access.</p>`,
        "close",
        "retry"
      );
    }
  };
  win.show();
  check();
}
