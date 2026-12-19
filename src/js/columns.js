import {
  badge,
  named,
  none,
  num,
  state,
  strong,
  sub,
  text,
  toggle,
  usage,
  yes,
} from "./cells.js";
import { esc, strip, tip } from "./dom.js";
import { runState } from "./history.js";
import { say, sentence } from "./strings.js";
import { taskState } from "./tasks.js";

const WORKS = /^(available|ok|online)$/;
const guest = (d) => d.type === "qemu" || d.type === "lxc";
export const RESOURCE = {
  qemu: "ph:desktop",
  lxc: "ph:cube",
  storage: "ph:database",
  node: "ph:hard-drives",
  sdn: "ph:tree-structure",
  network: "ph:tree-structure",
  pool: "ph:tag",
};
export const resourceName = (r, stock) =>
  guest(r.data)
    ? r.data.name || r.data.vmid
    : r.data.storage ||
      r.data.sdn ||
      r.data.network ||
      (r.data.type === "node" && r.data.node) ||
      stock;
const content = (_, __, stock) => text(stock);
const share = (v) => (v > 0 ? usage(v) : none);
const anyOf = (v) => sub(v || say("Any", gettext("any")));
const taskStatus = (d) => {
  const s = taskState(d);
  return s === "run"
    ? state("warn", say("Running", gettext("running")), true)
    : s === "on"
      ? state(s, "OK", true)
      : `<span class="pt-fail ${s}" ${tip(d.status)}>${state(s, d.status)}</span>`;
};
const when = (v) => {
  const d = v
    ? v instanceof Date
      ? v
      : typeof v === "number"
        ? new Date(v * 1000)
        : new Date(String(v).replace(" ", "T"))
    : null;
  return d && !Number.isNaN(+d) ? Ext.Date.format(d, "M d H:i:s") : v || "";
};
const DAYS = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};
function plainSchedule(v) {
  const s = String(v ?? "")
      .trim()
      .toLowerCase(),
    every = s.match(/^\*[/:](?:0\/)?(\d+)$/),
    at = s.match(/^(?:([a-z.,]+) )?(\d{1,2}):(\d\d)$/);
  if (every) {
    return s[1] === "/" ? `Every ${every[1]} minutes` : v;
  }
  if (!at) {
    return v;
  }
  const time = `${at[2].padStart(2, "0")}:${at[3]}`;
  if (!at[1] || at[1] === "mon..sun") {
    return `Daily at ${time}`;
  }
  const days = at[1].split(",").map((p) => p.split("..").map((d) => DAYS[d]));
  if (days.flat().some((d) => !d)) {
    return v;
  }
  return `${days.length === 1 ? days[0].join(" to ") : days.map((p) => p.map((d) => d.slice(0, 3)).join(" to ")).join(", ")} at ${time}`;
}
const ACTION = {
  ACCEPT: ["on", "Accept"],
  DROP: ["error", "Drop"],
  REJECT: ["warn", "Reject"],
};

const RESOURCES = [
  [
    "Name",
    "text",
    0,
    (_, r, stock) =>
      named(
        RESOURCE[r.data.type] ?? "ph:folder-simple",
        resourceName(r, stock)
      ),
  ],
  ["ID", "vmid", 80, (v, r) => num(guest(r.data) ? v : "")],
  [
    "Status",
    "status",
    130,
    (v, r) =>
      guest(r.data)
        ? state(
            v === "running" ? "on" : "off",
            r.data.template
              ? "Template"
              : sentence(
                  (v || "unknown").replace(/^./, (c) => c.toUpperCase())
                ),
            true
          )
        : state(
            WORKS.test(v)
              ? "on"
              : /^(error|offline)$/.test(v)
                ? "error"
                : "off",
            v === "ok"
              ? "OK"
              : (v || "unknown").replace(/^./, (c) => c.toUpperCase()),
            true
          ),
  ],
  [
    "Disk",
    "diskuse",
    170,
    (_, r) => share(r.data.maxdisk > 0 ? r.data.disk / r.data.maxdisk : 0),
  ],
  [
    "Memory",
    "memuse",
    170,
    (_, r) => share(r.data.maxmem > 0 ? r.data.mem / r.data.maxmem : 0),
  ],
  ["CPU", "cpu", 170, (v, r) => (r.data.uptime ? usage(v) : none)],
  [
    "Uptime",
    "uptime",
    140,
    (v) => num(v ? Proxmox.Utils.render_uptime(v).replace(/:\d\d$/, "") : ""),
  ],
];

const REALMS = {
  pam: "Linux PAM",
  pve: "Proxmox VE",
  ad: "Active Directory",
  ldap: "LDAP",
  openid: "OpenID Connect",
};

const DAEMON = {
  running: ["on", "Running"],
  active: ["on", "Active"],
  standby: ["off", "Standby"],
  "standby-replay": ["off", "Standby, replaying"],
  stopped: ["error", "Stopped"],
  unknown: ["off", "Unknown"],
};
const daemon = (v, r) => {
  const [s, word] = DAEMON[String(v).replace(/^up:/, "")] ?? ["warn", v],
    fs = r.data.fs_name;
  return state(s, fs ? `${word}, ${fs}` : word, true);
};
const DAEMONS = [
  [
    "Name",
    "name",
    0,
    function (v) {
      return strong(`${this.type}.${v}`);
    },
  ],
  ["Host", "host", 160, (v) => sub(v)],
  ["Status", "state", 190, daemon],
  ["Quorum", "quorum", 100, (v) => yes(v), { optional: true }],
  ["Address", "addr", 200, (v) => num(v)],
  ["Version", "version", 120, (v) => num(v)],
];
const commonName = (dn) => /CN=([^/]+)/.exec(dn)?.[1] ?? dn;
const ADDRESS = /^[\da-f.:]+$/i;
const altNames = (v) => {
  const names = Ext.Array.from(v),
    list = [
      ...names.filter((n) => !ADDRESS.test(n)),
      ...names.filter((n) => ADDRESS.test(n)),
    ].join(", ");
  return hint(list, sub(list));
};
const hint = (full, html) => `<span ${tip(full)}>${html}</span>`;
const dayOf = (v) => Ext.Date.format(new Date(v * 1000), "M j, Y");
const day = (v) => hint(when(v), num(dayOf(v)));
/** The same limits as Proxmox: the last week, or the last quarter of a short life. */
const expiry = (v, r) => {
  const left = v - Date.now() / 1000;
  return left > Math.min(7 * 86_400, (v - r.data.notbefore) / 4)
    ? day(v)
    : hint(when(v), state(left < 0 ? "error" : "warn", dayOf(v), true));
};
/** Only the OSD rows of the tree have these values. Hosts and roots stay blank. */
const osd = (cell) =>
  function (v, r) {
    return r.data.type === "osd" ? cell.call(this, v, r) : "";
  };
const ms = (r) =>
  r.data.apply_latency_ms === r.data.commit_latency_ms
    ? `${r.data.apply_latency_ms} ms`
    : `${r.data.apply_latency_ms} / ${r.data.commit_latency_ms} ms`;
const DISK = { ssd: "SSD", hdd: "HDD", nvme: "NVMe" };

export const PLANS = {
  pveNodeCephServiceList: DAEMONS,
  pveNodeCephMDSList: DAEMONS,
  pveCertView: [
    ["File", "filename", 160, (v) => strong(v)],
    ["Issued to", "subject", 0, (v) => hint(v, text(commonName(v)))],
    ["Issued by", "issuer", 0, (v) => hint(v, sub(commonName(v)))],
    ["Valid since", "notbefore", 120, (v) => day(v)],
    ["Expires", "notafter", 140, expiry],
    ["Names", "san", 0, altNames],
  ],
  pveNodeCephOsdTree: [
    ["Name", "name", 0, null],
    ["Class", "device_class", 80, osd((v) => sub(DISK[v] ?? v))],
    [
      "Status",
      "status",
      130,
      osd((v, r) =>
        state(
          v === "down" ? "error" : r.data.in ? "on" : "warn",
          `${v === "down" ? "Down" : "Up"}, ${r.data.in ? "in" : "out"}`,
          true
        )
      ),
    ],
    [
      "Version",
      "version",
      110,
      function (v) {
        const newest = this.lookupViewModel()?.get("maxversion");
        return v && newest && v !== newest
          ? `<span data-qtip="${esc(say(`Older than ${newest}`, newest))}">${state("warn", v, true)}</span>`
          : v
            ? num(v)
            : "";
      },
    ],
    [
      "Weight",
      "crush_weight",
      90,
      osd((v) => num(Ext.util.Format.number(v, "0.00##"))),
    ],
    ["Used", "percent_used", 170, osd((v) => usage(v / 100))],
    ["Size", "total_space", 100, osd((v) => num(Proxmox.Utils.render_size(v)))],
    ["Latency", "apply_latency_ms", 100, osd((_, r) => num(ms(r)))],
    ["PGs", "pgs", 70, osd((v) => num(v))],
  ],
  pveNodeCephPoolList: [
    [
      "Name",
      "pool_name",
      0,
      (v) => strong(v),
      {
        summaryType: "count",
        summaryRenderer: () => strong(say("Total", gettext("Total"))),
      },
    ],
    ["ID", "pool", 60, (v) => num(v)],
    ["Copies", "size", 110, (v, r) => num(`${v}, min ${r.data.min_size}`)],
    ["PGs", "pg_num", 70, (v) => num(v)],
    ["Optimal PGs", "pg_num_final", 110, (v) => num(v || "")],
    [
      "Autoscaler",
      "pg_autoscale_mode",
      110,
      (v) => sub({ on: "On", off: "Off", warn: "Warn only" }[v] ?? v),
    ],
    ["CRUSH rule", "crush_rule_name", 160, (v) => sub(v)],
    ["Size", "bytes_used", 110, (v) => num(Proxmox.Utils.render_size(v))],
    ["Used", "percent_used", 150, (v) => usage(v)],
  ],
  pveAuthView: [
    ["Realm", "realm", 160, (v) => strong(v)],
    ["Type", "type", 160, (v) => sub(REALMS[v] ?? v)],
    ["Two factor", "tfa", 130, (v) => sub(v)],
    ["Comment", "comment", 0, (v) => sub(v)],
  ],
  pveResourceGrid: RESOURCES,
  pvePoolMembers: RESOURCES,
  proxmoxNodeTasks: [
    ["Start time", "starttime", 160, (v) => num(when(v))],
    ["End time", "endtime", 160, (v) => num(when(v))],
    ["User", "user", 150, (v) => sub(v)],
    ["Description", "upid", 0, content],
    ["Status", "status", 320, (v, r) => taskStatus(r.data)],
  ],
  pveTokenView: [
    [
      "User name",
      "userid",
      0,
      (v) => named("ph:user", v.replace(/@[^@]*$/, "")),
    ],
    ["Realm", "userid", 100, (v) => sub(v.replace(/^.*@/, ""))],
    ["Token", "tokenid", 240, (v) => text(v)],
    ["Comment", "comment", 240, (v) => sub(v)],
    [
      "Expires",
      "expire",
      130,
      (v, r, stock) => (+v ? num(stock) : sub(say("Never", gettext("never")))),
    ],
    ["Privilege separation", "privsep", 170, (v) => yes(+v)],
  ],
  pveLxcNetworkView: [
    ["ID", "id", 70, (v) => strong(v)],
    ["Name", "name", 68, (v) => text(v)],
    ["Bridge", "bridge", 76, (v) => text(v)],
    ["Firewall", "firewall", 78, (v) => yes(+v)],
    ["VLAN tag", "tag", 84, (v) => sub(v)],
    ["MAC address", "hwaddr", 160, (v) => num(v)],
    ["IP address", "ip", 0, null, { tdCls: "pt-wrap" }],
    ["Gateway", "gw", 92, (v, r, stock) => num(stock)],
    ["MTU", "mtu", 56, (v) => sub(v)],
    ["Disconnected", "link_down", 126, (v) => yes(+v)],
  ],
  proxmoxNodeServiceView: [
    ["Name", "name", 220, (v) => strong(v)],
    [
      "Status",
      "state",
      140,
      (v, r, stock) =>
        state(
          stock === "running" ? "on" : stock === "dead" ? "off" : "warn",
          sentence(stock.replace(/^./, (c) => c.toUpperCase())),
          true
        ),
    ],
    [
      "Unit",
      "unit-state",
      140,
      (v) =>
        sub(sentence(String(v ?? "").replace(/^./, (c) => c.toUpperCase()))),
    ],
    ["Description", "desc", 0, (v) => sub(v)],
  ],
  pveStorageView: [
    ["ID", "storage", 180, (v) => named("ph:database", v)],
    ["Type", "type", 130, (_, r, stock) => sub(stock)],
    ["Content", "content", 0, content],
    ["Path or target", ["path", "location"], 180, (_, r, stock) => sub(stock)],
    ["Shared", "shared", 100, (v) => yes(v)],
    ["Enabled", "disable", 100, (v) => yes(!v)],
  ],
  pveDcBackupView: [
    [
      "Schedule",
      "schedule",
      170,
      (v) => `<span ${tip(v)}>${esc(say(plainSchedule(v), v))}</span>`,
    ],
    [
      "Next run",
      "next-run",
      170,
      (v) => num(v ? Ext.Date.format(new Date(v * 1000), "M d H:i") : ""),
    ],
    [
      "Selection",
      "vmid",
      0,
      (v, r, stock) =>
        text(
          guestNames(v) ||
            (stock === `-- ${gettext("All")} --`
              ? say("All guests", gettext("All"))
              : stock)
        ),
    ],
    ["Storage", "storage", 120, (v) => sub(v)],
    [
      "Retention",
      "prune-backups",
      200,
      (v, r, stock) => sub(retention(v, r) || say("Set by the storage", stock)),
    ],
    ["Comment", "comment", 170, (v) => sub(v)],
    ["Enabled", "enabled", 100, null, { align: "right" }],
  ],
  pveUserView: [
    [
      "User name",
      "userid",
      0,
      (v) => named("ph:user", v.replace(/@[^@]*$/, "")),
    ],
    ["Realm", "userid", 130, (v) => sub(v.replace(/^.*@/, ""))],
    [
      "Name",
      "firstname",
      180,
      (v, r) =>
        text([r.data.firstname, r.data.lastname].filter(Boolean).join(" ")),
    ],
    ["Groups", "groups", 160, (v) => text(Array.isArray(v) ? v.join(", ") : v)],
    [
      "Two factor",
      "keys",
      130,
      (v, r, stock) => yes(!!stock && !/^no$/i.test(stock)),
    ],
    [
      "Expires",
      "expire",
      130,
      (v) =>
        v
          ? num(
              Ext.Date.format(v instanceof Date ? v : new Date(v * 1000), "M d")
            )
          : sub(say("Never", gettext("never"))),
    ],
    ["Enabled", "enable", 110, (v) => yes(v)],
  ],
  proxmoxNodeNetworkView: [
    [
      "Name",
      "iface",
      170,
      (v, r) =>
        named(
          /bridge|bond|vlan/i.test(r.data.type)
            ? "ph:tree-structure"
            : "ph:arrows-left-right",
          v
        ),
    ],
    ["Type", "type", 150, (_, r, stock) => sub(sentence(stock))],
    ["Active", "active", 90, (v) => yes(v)],
    ["Autostart", "autostart", 100, (v) => yes(v)],
    ["VLAN aware", "bridge_vlan_aware", 110, (v) => yes(v)],
    [
      "Ports",
      "type",
      110,
      (v, r) =>
        text(
          r.data[
            {
              bridge: "bridge_ports",
              bond: "slaves",
              OVSBridge: "ovs_ports",
              OVSBond: "ovs_bonds",
            }[v]
          ]
        ),
    ],
    [
      "CIDR",
      "cidr",
      160,
      (v, r) => num([v, r.data.cidr6].filter(Boolean).join(" ")),
    ],
    [
      "Gateway",
      "gateway",
      130,
      (v, r) => num([v, r.data.gateway6].filter(Boolean).join(" ")),
    ],
    [
      "Comment",
      "comments",
      0,
      function (v, r) {
        return this.ptNew?.has(r.data.iface)
          ? badge("warning", "New")
          : v
            ? sub(String(v).trim())
            : "";
      },
    ],
  ],
  proxmoxNodeAPT: [
    ["Package", "Package", 240, (v) => strong(v)],
    ["Current", "OldVersion", 180, (v) => num(v)],
    [
      "New",
      "Version",
      180,
      (v) => `<span class="pt-tab-num">${Ext.htmlEncode(v)}</span>`,
    ],
    ["Description", "Title", 0, (v) => sub(v)],
  ],
  proxmoxNodeAPTRepositoriesGrid: [
    ["Enabled", "Enabled", 84, (v) => toggle(v)],
    ["Type", "Types", 112, (v) => sub(v?.join(" "))],
    ["URI", "URIs", 0, (v) => text(v?.join(" "))],
    ["Suite", "Suites", 0, (v) => sub(v?.join(" ")), { flex: 0.74 }],
    [
      "Components",
      "Components",
      0,
      (v, r) => {
        const t = v?.join(" ");
        return r.data.Enabled && /(-no-subscription|test)\s*$/.test(t)
          ? badge("warning", t)
          : sub(t);
      },
      { flex: 0.4, minWidth: 190 },
    ],
    ["Origin", "Origin", 92, (v) => text(v || say("Other", gettext("Other")))],
  ],
  pveFirewallRules: [
    ["On", "enable", 72, null],
    [
      "Direction",
      "type",
      90,
      (v) =>
        sub(
          { in: "In", out: "Out", forward: "Forward", group: "Group" }[v] ?? v
        ),
    ],
    [
      "Action",
      "action",
      110,
      (v) => {
        const [s, t] = ACTION[v] ?? ["off", v];
        return state(s, t);
      },
    ],
    ["Macro", "macro", 90, (v) => text(v)],
    ["Interface", "iface", 100, anyOf, { optional: true }],
    ["Protocol", "proto", 90, anyOf],
    ["Source", "source", 150, (v) => (v ? num(v) : anyOf())],
    ["Destination", "dest", 130, (v) => (v ? num(v) : anyOf())],
    ["Port", "dport", 80, (v) => num(v)],
    ["Comment", "comment", 0, (v) => (v ? sub(v) : "")],
  ],
  pmxDiskList: [
    [
      "Device",
      "devpath",
      190,
      (v, r) =>
        named(
          r.data.parttype || r.data.parent ? "ph:file" : "ph:hard-drive",
          v
        ),
    ],
    [
      "Type",
      "disk-type",
      90,
      (v) =>
        sub(
          {
            nvme: "NVMe",
            ssd: "SSD",
            hdd: "HDD",
            usb: "USB",
            partition: "Partition",
          }[v] ?? v
        ),
    ],
    [
      "Usage",
      "used",
      110,
      (v) => (v ? text(v) : sub(say("Unused", gettext("No")))),
    ],
    ["Size", "size", 110, (v, r, stock) => num(stock)],
    ["GPT", "gpt", 80, (v) => yes(v)],
    ["Model", "model", 0, (v) => sub(v)],
    [
      "S.M.A.R.T.",
      "status",
      120,
      (v) =>
        v
          ? /PASSED|OK/i.test(v)
            ? state("on", say("Passed", v))
            : /unknown/i.test(v)
              ? state("warn", say("Unknown", v))
              : state("error", v)
          : none,
    ],
    [
      "Wearout",
      "wearout",
      170,
      (v) => (Ext.isNumeric(v) ? usage((100 - v) / 100) : none),
    ],
  ],
  pveBackupView: [
    [
      "Name",
      "volid",
      0,
      (v, r) =>
        named(
          r.data.protected ? "ph:lock-simple" : "ph:file",
          String(v).replace(/^.*[:/]/, "")
        ),
    ],
    ["Notes", "notes", 160, (v) => sub(v)],
    ["Date", "vdate", 170, (v, r) => num(when(v || r.data.ctime))],
    ["Format", "format", 110, (v) => sub(v)],
    [
      "Size",
      "size",
      110,
      (v) => num(Proxmox.Utils.format_size(v)),
      { align: "right" },
    ],
  ],
  pveGuestSnapshotTree: [
    [
      "Name",
      "name",
      320,
      (v, r) =>
        r.data.name === "current"
          ? `<span class="pt-state">${state("on", "").replace(/<span class="">.*/, "")}<span class="pt-strong">${say("Now", gettext("NOW"))}</span></span>`
          : named("ph:camera", v),
    ],
    [
      "RAM",
      "vmstate",
      100,
      (v, r) => (r.data.name === "current" ? "" : yes(v)),
    ],
    [
      "Date",
      "snaptime",
      190,
      (v, r) => (r.data.name === "current" || !v ? "" : num(when(v))),
    ],
    [
      "Description",
      "description",
      0,
      (v, r) =>
        r.data.name === "current"
          ? sub(say("You are here", gettext("You are here!")))
          : v
            ? sub(v)
            : "",
    ],
  ],
  pveStorageImageView: [
    [
      "Name",
      "text",
      0,
      (v) => named("ph:hard-drive", String(v).replace(/^.*[:/]/, "")),
    ],
    ["Guest", "vmid", 200, (v) => text(guestNames(String(v ?? "")))],
    ["Date", "vdate", 190, (v, r) => num(when(v || r.data.ctime))],
    ["Format", "format", 110, (v) => sub(v)],
    [
      "Size",
      "size",
      130,
      (v) => num(Proxmox.Utils.format_size(v)),
      { align: "right" },
    ],
  ],
  pveClusterTasks: [
    [
      "Start time",
      "starttime",
      152,
      (v) => num(Ext.Date.format(v, "M d H:i:s")),
    ],
    [
      "End time",
      "endtime",
      144,
      (v, r) =>
        r.data.status || r.data.endtime
          ? num(Ext.Date.format(v, "M d H:i:s"))
          : none,
    ],
    ["Node", "node", 96, (v) => num(v)],
    ["User name", "user", 104, (v) => num(v)],
    [
      "Description",
      "upid",
      0,
      (_, r, stock) =>
        `<span class="pt-tab-num">${Ext.htmlEncode(stock)}</span>`,
    ],
    ["Status", "status", 336, (v, r) => taskStatus(r.data)],
    ["", "caret", 58, () => '<i class="pt-go"></i>'],
  ],
};
PLANS.pveStorageBackupView = PLANS.pveBackupView;
export const LOOSE = [
  [
    (g) => g.stateId === "grid-apt-history",
    [
      ["Start time", "start-time", 150, (v) => num(when(v))],
      ["Changes", "packages", 0, content],
      ["Status", "status", 130, (_, r) => runState(r.data)],
    ],
  ],
  [
    (g) =>
      g.itemId === "packages" &&
      Ext.Array.from(g.columns).some((c) => c.dataIndex === "automatic"),
    [
      ["Package", "package", 0, (v) => strong(v)],
      ["Action", "action", 100, (_, r, stock) => sub(stock)],
      [
        "Version",
        "new-version",
        230,
        (_, r) => num(Proxmox.node.APTUtils.versionsText(r.data)),
      ],
      ["Old version", "old-version", 150, (v) => num(v), { hidden: true }],
    ],
  ],
];

const guestNames = (v) =>
  String(v ?? "")
    .split(",")
    .filter(Boolean)
    .map(
      (id) =>
        PVE.data.ResourceStore.guestName?.(id)?.replace(
          /^\d+ \((.*)\)$/,
          "$1"
        ) || id
    )
    .join(", ");
const KEEP = {
  "keep-all": "all",
  "keep-last": "last",
  "keep-hourly": "hourly",
  "keep-daily": "daily",
  "keep-weekly": "weekly",
  "keep-monthly": "monthly",
  "keep-yearly": "yearly",
};
const retention = (v) => {
  const o =
    typeof v === "string"
      ? Object.fromEntries(v.split(",").map((p) => p.split("=")))
      : v;
  if (!o) {
    return "";
  }
  if (o["keep-all"]) {
    return "Keep all";
  }
  const t = Object.entries(KEEP)
    .filter(([k]) => o[k])
    .map(([k, n]) => `${n} ${o[k]}`)
    .join(", ");
  return t && t[0].toUpperCase() + t.slice(1);
};

export function planColumns(plan, stock) {
  const list = Ext.Array.from(stock)
      .flatMap((c) => (Array.isArray(c.columns) ? c.columns : c))
      .map((c) => (c.isComponent ? c.initialConfig : c)),
    used = new Set();
  const out = plan
    .filter(
      ([, names, , , extra]) =>
        !extra?.optional || list.some((c) => c.dataIndex === names)
    )
    .map(([heading, names, width, cell, extra]) => {
      const keys = [].concat(names),
        dataIndex =
          keys.find((k) => list.some((c) => c.dataIndex === k)) ?? keys[0];
      const from =
        list.find((c) => c.dataIndex === dataIndex && !used.has(c)) ??
        list.find((c) => c.dataIndex === dataIndex);
      if (from) {
        used.add(from);
      } else {
        console.debug(
          `[Proxmox Restyled] no stock column for "${heading}" (${names})`
        );
      }
      const col = {
        ...from,
        text: say(heading, from?.text ?? from?.header),
        header: undefined,
        dataIndex,
        hidden: false,
        minWidth: undefined,
        maxWidth: undefined,
        align: "left",
        tdCls: "",
        menuDisabled: from?.menuDisabled,
        ...(width
          ? { width, flex: undefined }
          : { flex: 1, width: undefined, minWidth: 100 }),
        ...extra,
      };
      if (cell) {
        const before = from?.renderer;
        col.renderer = function (v, meta, rec, ...rest) {
          let shown = v;
          if (before) {
            const m = { ...meta, column: meta?.column };
            try {
              shown = (
                typeof before === "string"
                  ? (this.resolveListenerScope?.(this)?.[before] ?? ((x) => x))
                  : before
              ).call(
                from.scope && from.scope !== "this" ? from.scope : this,
                v,
                m,
                rec,
                ...rest
              );
            } catch {
              shown = v;
            }
            if (m.tdAttr) {
              meta.tdAttr = m.tdAttr;
            }
          }
          return cell.call(this, v, rec, strip(shown));
        };
      }
      return col;
    });
  const taken = new Set(out.map((c) => c.text));
  return out.concat(
    list
      .filter((c) => !used.has(c) && c.dataIndex && (c.text || c.header))
      .map((c) => ({
        ...c,
        text: sentence(strip(c.text ?? c.header)),
        header: undefined,
        hidden: true,
        ...(taken.has(sentence(strip(c.text ?? c.header)))
          ? { hideable: false }
          : {}),
      }))
  );
}
