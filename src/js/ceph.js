import {
  card,
  facts,
  heading,
  share,
  table,
  tiles,
  waitFacts,
  waitTiles,
} from "./blocks.js";
import { badge, meter, num, state, sub } from "./cells.js";
import { esc, strip, tip } from "./dom.js";
import { say, sentence } from "./strings.js";

const WINDOW = 5 * 60e3;
const DOT = {
  HEALTH_OK: "on",
  HEALTH_UPGRADE: "warn",
  HEALTH_OLD: "warn",
  HEALTH_WARN: "warn",
  HEALTH_ERR: "error",
};
const HEALTH = {
  HEALTH_OK: "Healthy",
  HEALTH_WARN: "Warning",
  HEALTH_ERR: "Error",
};
const PG_DOT = {
  good: "on",
  "pve-ceph-status-busy": "busy",
  warning: "warn",
  critical: "error",
};
const COLUMNS = [
  ["Service", 150],
  ["Name", 150],
  ["Host", 150],
  ["Status", 0],
  ["Version", 110],
  ["Address", 300],
];

const rank = (d) => (d.muted ? 2 : Number(d.severity !== "HEALTH_ERR"));
const upper = (text) => text.replace(/^./, (l) => l.toUpperCase());

const rate = (title, unit, reads, writes) => ({
  title,
  unit,
  fields: [reads, writes],
  fieldTitles: ["Reads", "Writes"],
});

const checkRow = (d, open) => {
  const mute =
    d.canMute && typeof cephHealthMuteAction === "function"
      ? `<button type="button" class="pt-btn ghost sm" data-act="mute" data-code="${esc(d.id)}" data-mute="${d.muteValue}">${esc(d.muteLabel)}</button>`
      : "";
  return `<div class="check"><div>${state(d.muted ? "" : (DOT[d.severity] ?? ""), upper(d.summary))}${d.muted ? badge("secondary", say("Muted", gettext("Mute"))) : ""}<span class="act">${
    d.noDetails
      ? ""
      : `<button type="button" class="pt-btn ghost sm" data-act="details" data-id="${esc(d.id)}" aria-expanded="${open}">${open ? say("Hide details", gettext("Detail")) : say("Details", gettext("Detail"))}</button>`
  }${mute}</span></div>${
    open
      ? `<pre>${esc(d.detail)}</pre>${d.cephxMigration ? `<a target="_blank" rel="noopener noreferrer" href="${esc(d.cephxHelpLink)}">${esc(d.cephxHelpLabel)}</a>` : ""}`
      : ""
  }</div>`;
};

const serviceRow = (kind, d) => {
  const trouble = strip(d.messages.join(" ")),
    role = strip(d.statuses.find((s) => /<b>|standby/.test(s)) ?? "")
      .replace(/^[^:]*: /, "")
      .replace(/^rank: (\S+); (?:up:)?(.*)$/, "$2, rank $1"),
    quorum = d.health === "HEALTH_OK" ? "In quorum" : "Not in quorum",
    said =
      trouble ||
      upper(role) ||
      (kind === "Monitor" ? quorum : "Not responding");
  return {
    cells: [
      esc(kind),
      `<span class="pt-strong">${esc(strip(d.title))}</span>`,
      sub(d.host),
      `<span ${tip(said)}>${state(DOT[d.health] ?? "", said)}</span>`,
      num(d.version),
      `<span ${tip(strip(d.addr))}>${num(strip(d.addr))}</span>`,
    ],
  };
};

/** Proxmox works everything out in its own hidden widgets. This only reads them. */
export function cephPage(page) {
  const points = Ext.create("Ext.data.Store", {
      fields: ["time", "reads", "writes", "readiops", "writeiops"],
    }),
    open = new Set(),
    detail = page.down("#statusdetail"),
    services = page.down("#services"),
    recovery = page.down("#recovery"),
    checks = page.down("#warnings").getStore().rstore;
  page.mon(page.store, "load", (_, records, ok) => {
    const pg = ok && records[0]?.data.pgmap;
    if (!pg) {
      return;
    }
    const time = Date.now();
    points.add({
      time,
      reads: pg.read_bytes_sec || 0,
      writes: pg.write_bytes_sec || 0,
      readiops: pg.read_op_per_sec || 0,
      writeiops: pg.write_op_per_sec || 0,
    });
    points.remove(
      points.queryBy((r) => r.data.time < time - WINDOW).getRange()
    );
  });
  page.on("destroy", () => points.destroy());
  return {
    stores: [page.store, page.metadatastore],
    ready: () => page.status?.health,
    wait: [
      () =>
        waitTiles(["Health", "Usage", "OSDs", "Placement groups"], ["Usage"]),
      () => "",
      () => "",
      () =>
        `<div class="pt-split even">${waitFacts("OSDs", 4)}${waitFacts("Placement groups", 4)}</div>`,
    ],
    parts: [
      () => {
        const { status } = page.status.health,
          pg = page.status.pgmap,
          osd = detail.getComponent("osds").data,
          version = strip(page.down("#versioninfo").getValue()),
          groups = detail.statecategories.filter((c) => c.count);
        return tiles([
          {
            label: "Health",
            value: HEALTH[status] ?? status,
            note: version && `Ceph ${version}`,
          },
          {
            label: say("Usage", gettext("Usage")),
            ...share(pg.bytes_used, pg.bytes_total),
          },
          {
            label: "OSDs",
            value: `${osd.upin + osd.upout} up`,
            note: `of ${osd.total}, ${osd.upin + osd.downin} in`,
          },
          {
            label: "Placement groups",
            value: String(pg.num_pgs ?? 0),
            note:
              groups
                .filter((c) => c.cls !== "good")
                .slice(-2)
                .toReversed()
                .map((c) => `${c.count} ${c.text.toLowerCase()}`)
                .join(", ") || "all clean",
          },
        ]);
      },
      () => {
        const rows = checks
          .getRange()
          .map((r) => r.data)
          .sort((a, b) => rank(a) - rank(b));
        return rows.length
          ? card(
              "pt-checks",
              say("Warnings", gettext("Warnings")),
              "",
              rows.map((d) => checkRow(d, open.has(d.id))).join("")
            )
          : "";
      },
      () => {
        if (recovery.hidden) {
          return "";
        }
        const bar = page.down("#recoveryprogress"),
          text = bar.el?.dom.querySelector(".x-progress-text")?.textContent,
          rest = text?.match(/\((.*)\)/)?.[1].replace(" - ", ", ");
        return `<section class="pt-tile"><p>${esc(say("Recovery", gettext("Recovery")))}</p><p class="v"><b>${(bar.value * 100).toFixed(2)}%</b>${rest ? `<span>${esc(rest)}</span>` : ""}</p>${meter(bar.value * 100, "calm")}</section>`;
      },
      () => {
        const o = detail.getComponent("osds").data,
          names = (l) => l.map((x) => `osd.${x.id}`).join(", "),
          groups = detail.getComponent("pgs").data.states;
        return `<div class="pt-split even">${facts("OSDs", [
          ["Up and in", num(o.upin)],
          ["Up and out", num(o.upout)],
          ["Down and in", o.downin ? state("error", o.downin) : num(0)],
          ["Down and out", o.downout ? state("error", o.downout) : num(0)],
          [
            "Older version",
            o.oldOSD.length ? state("warn", names(o.oldOSD)) : "",
          ],
          [
            "No metadata",
            o.ghostOSD.length ? state("warn", names(o.ghostOSD)) : "",
          ],
        ])}${facts(
          "Placement groups",
          groups.map((s) => [
            upper(sentence(s.state_name.replaceAll(/[+_]/g, " "))),
            state(PG_DOT[s.cls] ?? "", s.count),
          ])
        )}</div>`;
      },
      () => {
        const rows = [
          ["Monitor", services.mon],
          ["Manager", services.mgr],
          ["Metadata server", services.mds],
        ].flatMap(([kind, all]) =>
          Object.values(all ?? {}).map((d) => serviceRow(kind, d))
        );
        return rows.length
          ? table(say("Services", gettext("Services")), COLUMNS, rows)
          : "";
      },
    ],
    bar: heading(say("Last 5 minutes", gettext("Performance"))),
    charts: [
      rate("Throughput", "bytespersecond", "reads", "writes"),
      rate("Operations", "", "readiops", "writeiops"),
    ].map((c) => ({ ...c, getStore: () => points })),
    acts: {
      details: (b) => {
        const { id } = b.dataset;
        if (!open.delete(id)) {
          open.add(id);
        }
        page.ptDraw();
      },
      mute: (b) => cephHealthMuteAction(b),
    },
  };
}
