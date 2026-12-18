import { state } from "./cells.js";
import { esc } from "./dom.js";
import { say, sentence } from "./strings.js";

/** How a package run ended: the dot and the words every other table uses. */
export const runState = (d) => {
  if (d.error) {
    return state("error", d.error);
  }
  if (d["end-time"] === undefined) {
    return d.running
      ? state("warn", say("Running", gettext("Running")), true)
      : state(
          "warn",
          d.running === false
            ? gettext("Interrupted")
            : say("Interrupted or running", gettext("Interrupted")),
          true
        );
  }
  return state("on", gettext("OK"), true);
};

/** The chosen run in three lines: what changed, when and by whom, and the command. */
function installSummaryText() {
  const p = Proxmox.node.APTHistorySummary?.prototype;
  if (!p) {
    return;
  }
  const { setTransaction } = p;
  p.setTransaction = function (rec) {
    setTransaction.call(this, rec);
    if (!rec) {
      return;
    }
    const H = Proxmox.node.APTUtils,
      d = rec.data,
      id = `${this.id}-command`,
      facts = [
        runState(d),
        esc(Ext.Date.format(new Date(d["start-time"] * 1000), "M d H:i:s")),
        d.duration >= 0 && esc(H.durationText(d)),
        d["requested-by"] && esc(d["requested-by"]),
        d.comment && esc(d.comment),
      ].filter(Boolean);
    this.update(
      `<div class="pt-run"><h3>${esc(H.renderChanges(d.packages) || say("No package changes", gettext("None")))}</h3>` +
        `<p>${facts.map((f) => `<span>${f}</span>`).join("")}</p></div>${
          d["command-line"]
            ? `<div class="pmx-apt-history-command"><span id="${id}" class="pmx-apt-history-command-text">${esc(d["command-line"])}</span><span class="fa fa-caret-down pmx-apt-history-command-toggle" role="button" tabindex="0" aria-controls="${id}"></span></div>`
            : ""
        }`
    );
    this.updateCommandToggle();
  };
}

/** Proxmox 9.3: every apt run on this node. */
export function dressHistory(page) {
  page.addCls("pt-history");
  page.query("toolbar datefield").forEach((f) => {
    f.setEmptyText(f.fieldLabel);
    f.fieldLabel = "";
    f.hideLabel = true;
  });
  page.items.each((c) => {
    if (c.region === "center") {
      c.flex = 5;
      return;
    }
    if (c.isXType("splitter")) {
      c.hide();
      return;
    }
    c.flex = 6;
    c.split = false;
    c.setMargin("0 0 0 24");
    c.addCls("pt-detail");
    c.setScrollable("y");
    const tabs = c.down("tabpanel");
    if (!tabs) {
      return;
    }
    tabs.minHeight = 220;
    tabs.addCls("pt-tab-rows");
    tabs.items.each((t) =>
      t.getDockedItems('toolbar[dock="top"]').forEach((tb) => {
        tb.addCls("pt-tab-row");
        tb.setHeight(1);
        tb.minHeight = 0;
        tb.query("button").forEach((b) => {
          b.setText(sentence(b.text));
          b.setIconCls("");
        });
      })
    );
  });
}

export function installHistory() {
  installSummaryText();
}
