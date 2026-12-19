import release from "virtual:release";

import { block } from "./dom.js";

const KEY = "pt-update",
  HOUR = 3_600_000,
  DAY = 24 * HOUR;
const CHANGES = `${release.site}/docs/changelog`;
const visit = (url) => open(url, "_blank", "noopener,noreferrer");

const newer = (a, b) =>
  a.localeCompare(b, "en", { numeric: true, sensitivity: "base" }) > 0;

const saved = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
};
const save = (version) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), version }));
  } catch (error) {
    console.debug("[Proxmox Restyled] update", error); // full storage must not stop an install
  }
};
let draw = () => {};

export const newVersion = () => {
  const { version = "" } = saved();
  return newer(version, release.version) ? version : "";
};

/** Reloads when the user is back from the manager's install page. The wait skips the moment between the tabs it opens and closes. */
function reloadOnReturn(win) {
  const stop = new AbortController();
  let timer;
  const back = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!document.hidden && document.hasFocus() && !win.destroyed) {
        location.reload();
      }
    }, 1000);
  };
  window.addEventListener("focus", back, { signal: stop.signal });
  document.addEventListener("visibilitychange", back, { signal: stop.signal });
  win.on("destroy", () => stop.abort());
}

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
  save(found[1]);
  draw();
  return found[1];
}

export async function lookForUpdate() {
  const { at = 0, version } = saved();
  if (!Proxmox.UserName) {
    return;
  }
  draw(); // another tab may have looked
  if (Math.abs(Date.now() - at) < DAY) {
    return;
  }
  save(version); // a server without internet access also asks once a day, not once an hour
  try {
    await newest();
  } catch (error) {
    console.debug("[Proxmox Restyled] update", error);
  }
}

export function watchUpdates(redraw) {
  draw = redraw;
  lookForUpdate();
  setInterval(lookForUpdate, HOUR);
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
          show(
            "<p>Confirm the update in the tab that opened. Proxmox reloads when you come back here.</p>",
            "close",
            "reload"
          );
          reloadOnReturn(win);
        },
        "pt-dlg-primary"
      ),
      button("reload", "Reload now", () => location.reload(), "pt-dlg-primary"),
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
          `<p>Version ${found} is available. You have ${release.version}.</p><p>Your script manager shows the new script and asks before it installs it.</p>`,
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
