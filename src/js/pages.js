import { bone } from "./blocks.js";
import {
  attempt,
  block,
  esc,
  icon,
  on,
  q,
  strip,
  whenRendered,
} from "./dom.js";
import { labelFields } from "./fields.js";
import { card, failureCard } from "./grids.js";
import { dressHistory } from "./history.js";
import { mountLog } from "./log.js";
import { openMenu } from "./menu.js";
import { title } from "./sections.js";
import { clearSkeleton, textSkeleton } from "./skeleton.js";
import { english, say, sentence, renamed } from "./strings.js";
import { mountSummary } from "./summary.js";

const BARS = {
  pveResourceGrid: ["@search"],
  pveStorageView: ["Edit", "Remove", "Add"],
  pveDcBackupView: ["Run now", "Edit", "Remove", "Add"],
  pveUserView: ["Password", "Edit", "Remove", "Add"],
  proxmoxNodeNetworkView: [
    "Revert",
    "Edit",
    "Remove",
    "Create",
    "Apply Configuration",
  ],
  proxmoxNodeAPT: ["Changelog", "Refresh", "Upgrade"],
  proxmoxNodeAPTRepositoriesGrid: ["Reload", "Add"],
  pveFirewallRules: ["Copy", "Edit", "Remove", "Insert: Security Group", "Add"],
  pmxDiskList: [
    "Reload",
    "Show S.M.A.R.T. values",
    "Initialize Disk with GPT",
    "Wipe Disk",
  ],
  "PVE.qemu.HardwareView": ["Disk Action", "Edit", "Remove", "Add"],
  pveBackupView: ["@field", "Restore", "Edit Notes", "Remove", "Backup now"],
  pveGuestSnapshotTree: ["Edit", "Rollback", "Remove", "Take Snapshot"],
  pveReplicaView: ["Schedule now", "Log", "Add"],
  pveStorageImageView: ["@search", "Remove"],
  pveNodeCephOsdTree: ["Details", "Start", "Stop", "Restart", "Create: OSD"],
  pveNodeCephServiceList: ["Start", "Stop", "Restart", "Destroy", "Create"],
  pveNodeCephMDSList: ["Start", "Stop", "Restart", "Destroy", "Create"],
  pveStorageBackupView: ["@search", "Restore", "Edit Notes", "Remove"],
};
const SHORT = { Out: "Mark out", In: "Mark in" };
/** Some pages print "Error" and the server's message as if that were their text. */
function dressErrors(page) {
  const { update } = page,
    start = `${gettext("Error")} `;
  page.update = function (html, ...rest) {
    const failed = typeof html === "string" && html.startsWith(start);
    this.toggleCls("pt-text-failed", failed);
    return update.call(
      this,
      failed ? failureCard(html.slice(start.length)) : html,
      ...rest
    );
  };
}
const entries = (c) => {
  if (c.menu) {
    return c.menu.items.items
      .filter((i) => i.text)
      .map((i) => ({
        label: sentence(strip(i.text)),
        off: c.disabled || i.disabled,
        danger: isRemove(i),
        run: () => i.fireHandler?.() ?? i.handler?.call(i.scope ?? i, i),
      }));
  }
  if (c.isButton) {
    const text = strip(c.text);
    return [
      {
        label: SHORT[text] ?? (text || "Action"),
        off: c.disabled,
        danger: isRemove(c),
        run: () => c.fireHandler(),
      },
    ];
  }
  if (c.isXType("checkbox")) {
    return [
      {
        label: sentence(strip(c.boxLabel || c.fieldLabel)),
        on: c.getValue(),
        run: () => c.setValue(!c.getValue()),
      },
    ];
  }
  return [
    {
      label: "Filter by name",
      run: () => {
        c.removeCls("pt-gone");
        c.focus();
      },
    },
  ];
};
const COUNTED =
  /^(pveResourceGrid|pveStorageView|pveDcBackupView|pveUserView|proxmoxNodeNetworkView|proxmoxNodeAPT|proxmoxNodeAPTHistory|pveFirewallRules|pmxDiskList|pveBackupView|pveGuestSnapshotTree|pveStorageImageView|pveStorageBackupView)$/;
const FILTER = {
  pveResourceGrid: "Filter by name, ID or tag",
  proxmoxNodeAPTHistory: "Filter by command or user",
};
const isRemove = (b) =>
  b.isXType("proxmoxStdRemoveButton") ||
  /^(Remove( Entry)?|Wipe Disk|Destroy|Delete)$/.test(strip(b.text));
const isAdd = (b) =>
  /^(Add|Create|Take Snapshot|Backup now|Upload)\b/.test(strip(b.text));

function secondRow(tb) {
  const info =
    tb.items.items.some((c) => c.isXType("displayfield")) &&
    !tb.down("textfield");
  tb.ptFilters = !info;
  if (info) {
    tb.query("displayfield").forEach((c) => c.setValue(renamed(c.value)));
  }
  tb.addCls(info ? "pt-info" : "pt-filters");
  labelFields(tb);
  const labels = tb.query("field,fieldcontainer").some((f) => f.fieldLabel);
  tb.setHeight(info ? 37 : labels ? 77 : 48);
  tb.minHeight = 0;
}

function pageBar(host, name) {
  const bars = host.getDockedItems('toolbar[dock="top"]');
  let [tb] = bars;
  if (!tb) {
    [tb] = host.addDocked({ xtype: "toolbar", dock: "top", items: [] });
  }
  bars.slice(1).forEach((t) => attempt("second row", () => secondRow(t)));
  const list = BARS[host.xtype],
    under = (picked) =>
      picked.length &&
      attempt("second row", () =>
        secondRow(
          host.addDocked(
            { xtype: "toolbar", dock: "top", items: picked },
            host.dockedItems.indexOf(tb) + 1
          )[0]
        )
      );
  under(
    tb.items.items.filter(
      (c, i, all) =>
        c.isXType("displayfield") ||
        (c.isButton && !c.text && all[i - 1]?.isXType("displayfield"))
    )
  );
  const many = tb.items.items.filter(
    (c) =>
      (c.isXType("field") && !c.isXType("checkbox") && c !== tb.items.last()) ||
      c.isXType("segmentedbutton")
  );
  if (many.length > 3) {
    under(
      tb.items.items.filter(
        (c) => many.includes(c) || (c.isButton && c.enableToggle)
      )
    );
  }
  const items = tb.items.items.slice(),
    viewers = [],
    fields = items.filter(
      (c) =>
        c.isXType("textfield") &&
        !c.isXType("combobox") &&
        !c.isXType("datefield")
    ),
    search =
      fields.find(
        (f) =>
          f.isXType("pveRecordSearchField") ||
          [
            f.fieldLabel,
            f.previousSibling()?.text,
            f.previousSibling()?.previousSibling()?.text,
            f.emptyText,
          ].some((t) => /Search|Filter/i.test(strip(t)))
      ) ?? null;
  if (search) {
    search.setFieldLabel?.("");
    search.hideLabel = true;
    search.setWidth(224);
    search.addCls("pt-filter");
    search.setEmptyText(
      say(FILTER[host.xtype] ?? "Filter by name", gettext("Search"))
    );
    whenRendered(search, () =>
      search.el.dom.insertAdjacentHTML(
        "afterbegin",
        icon("ph:magnifying-glass", 18, "pt-search-icon")
      )
    );
  }
  items
    .filter((c) => c.isXType("tbtext") && /^Search/.test(strip(c.text)))
    .forEach((c) => c.addCls("pt-gone"));
  const buttons = items.filter(
      (c) => c.isButton && !c.isXType("segmentedbutton")
    ),
    key = new Map(buttons.map((b) => [b, strip(b.text)]));
  for (const b of buttons) {
    if (!b.text && !(b.initialConfig?.bind ?? b.bind)?.text) {
      continue;
    }
    if (isRemove(b)) {
      b.addCls("pt-danger");
    }
    b.setIconCls("");
    if (!b.menu) {
      const set = b.setText;
      b.setText = (t) => set.call(b, sentence(strip(t)));
      b.setIconCls = () => b;
    }
    b.setText(
      sentence(strip(b.text)) +
        (b.menu && !b.isXType("pveConsoleButton")
          ? icon("ph:caret-down", 12, "dim")
          : "")
    );
    b.addCls("pt-b");
    if (b.isXType("pveConsoleButton")) {
      b.addCls("pt-plain");
      (b.menu?.items.items ?? []).forEach((i) =>
        viewers.push({
          label: `${strip(b.text)} with ${strip(i.text)}`,
          off: i.disabled,
          run: () => i.fireHandler?.() ?? i.handler?.call(i.scope ?? i, i),
        })
      );
    }
    q("menuitem", b.menu).forEach((i) => {
      if (i.text && !i.ptText) {
        i.ptText = true;
        i.setText(sentence(strip(i.text)));
      }
    });
  }
  tb.query("segmentedbutton button").forEach((b) =>
    b.setText(sentence(strip(b.text)))
  );
  items
    .filter(
      (c) =>
        c.isXType("tbtext") &&
        !c.isXType("button") &&
        !(c.initialConfig?.bind ?? c.bind)?.html
    )
    .forEach((c) => c.addCls("pt-gone"));
  const combo = items.find((c) => c.isXType("combobox"));
  const known =
      (list &&
        list.every((l) => l[0] === "@" || [...key.values()].includes(l))) ||
      (list && english()),
    rank = (c) => {
      if (c === search) {
        return -2;
      }
      if (c === combo) {
        return -1;
      }
      const i = known ? list.indexOf(key.get(c)) : -1;
      return i >= 0
        ? i
        : c.isButton
          ? isAdd(c)
            ? 42
            : isRemove(c)
              ? 41
              : /^Revert$/.test(key.get(c))
                ? 29
                : 30
          : 20;
    };
  const extra = [];
  let apart = false;
  const aside = (c) => {
    c.addCls("pt-gone");
    c.ptApart = apart;
    apart = false;
    extra.push(c);
    return false;
  };
  const shown = items.filter((c) => {
    if (c.hasCls("pt-gone")) {
      return false;
    }
    if (
      c.isXType("tbfill") ||
      c.isXType("tbseparator") ||
      c.isXType("tbspacer")
    ) {
      c.addCls("pt-gone");
      apart = extra.length > 0;
      return false;
    }
    if (c === search) {
      return !known || list.includes("@search") ? true : aside(c);
    }
    if (c === combo && known) {
      return list.includes("@field")
        ? (c.setFieldLabel?.(""),
          (c.hideLabel = true),
          c.setWidth(128),
          c.addCls("pt-field"),
          true)
        : true;
    }
    if (
      known &&
      (c.isButton || c.isXType("checkbox")) &&
      !list.includes(key.get(c))
    ) {
      return aside(c);
    }
    return true;
  });
  const order = shown.sort((a, b) => rank(a) - rank(b));
  const head = block("pt-page-title", `<h2>${esc(name)}<span></span></h2>`);
  const more =
    extra.length || viewers.length
      ? block(
          "pt-page-more",
          `<button type="button" class="pt-btn square" aria-label="More actions" data-qtip="More actions">${icon("ph:dots-three-bold", 14)}</button>`
        )
      : null;
  tb.addCls("pt-pagebar");
  tb.setHeight(72);
  tb.minHeight = 0;
  tb.insert(0, [head, ...(more ? [more] : [])]);
  order.forEach((c, i) => tb.move(c, i + (more ? 2 : 1)));
  if (more) {
    whenRendered(more, () =>
      on(more.el.dom.firstElementChild, "click", (e) =>
        openMenu(
          e.currentTarget,
          extra
            .filter((c) => !c.hidden)
            .flatMap((c) => (c.ptApart ? ["-", ...entries(c)] : entries(c)))
            .flatMap((it) => (it.danger ? ["-", it] : it))
            .concat(viewers),
          { align: "end" }
        )
      )
    );
  }
  if (COUNTED.test(host.xtype)) {
    whenRendered(head, () => {
      const grid = host.isXType("tablepanel") ? host : host.down("tablepanel"),
        el = head.el.dom.querySelector("span");
      const count = () => {
        if (grid.destroyed) {
          return;
        }
        const s = grid.getStore(),
          n = grid.isXType("treepanel")
            ? host.xtype === "pmxDiskList"
              ? grid.getRootNode().childNodes.length
              : s
                  .getRange()
                  .filter((r) => r.data.name !== "current" && !r.isRoot())
                  .length
            : s.getCount();
        el.textContent = n || s.isLoaded?.() ? String(n) : "";
      };
      grid.getStore().on({ load: count, datachanged: count, refresh: count });
      grid.on("viewready", count);
      count();
    });
  }
  return tb;
}

function banner(page, heading, note, action) {
  if (page.ptBanner?.heading === heading + note || page.destroyed) {
    return;
  }
  page.ptBanner?.cmp.destroy();
  const cmp = block(
    "pt-banner",
    `<div role="status">${icon("ph:warning-fill", 14)}<div><p>${esc(heading)}</p><p>${esc(note)}</p></div>${action ? `<button type="button" class="pt-btn ghost sm">${esc(action.label)}</button>` : ""}</div>`,
    { dock: "top" }
  );
  if (action) {
    whenRendered(cmp, () =>
      on(cmp.el.dom.querySelector(".pt-btn"), "click", action.run)
    );
  }
  page.ptBanner = { heading: heading + note, cmp };
  page.addCls("pt-has-banner");
  page.insertDocked(0, cmp);
  barHeight(page, 68);
}
const unbanner = (page) => {
  if (!page.ptBanner) {
    return;
  }
  page.ptBanner.cmp.destroy();
  page.ptBanner = null;
  page.removeCls("pt-has-banner");
  barHeight(page, 72);
};
const barHeight = (page, h) =>
  [page, ...page.query("panel")]
    .flatMap((p) => p.getDockedItems?.("toolbar") ?? [])
    .find((t) => t.hasCls("pt-pagebar"))
    ?.setHeight(h);
const api = (url, then) =>
  Proxmox.Utils.API2Request({
    url,
    method: "GET",
    failure: () => {},
    success: ({ result }) => then(result.data),
  });
const join = (names) =>
  names.length < 2
    ? names[0]
    : `${names
        .slice(0, 3)
        .join(", ")
        .replace(
          /, ([^,]*)$/,
          names.length > 3 ? ", $1" : " and $1"
        )}${names.length > 3 ? ` and ${names.length - 3} more` : ""}`;

const EXTRA = {
  pveClusterAdministration: (page) => {
    const info = page.items.first(),
      alone = info.items.last(),
      words = alone.value;
    alone.htmlEncode = false;
    alone.setValue(bone(176));
    const known = () => {
      alone.htmlEncode = true;
      alone.setValue(words);
    };
    info.store.on("load", known, null, { single: true });
  },
  pveDcBackupView: (page) => {
    const check = () =>
      api("/cluster/backup-info/not-backed-up", (guests) => {
        if (!guests.length) {
          return unbanner(page);
        }
        banner(
          page,
          `${guests.length} ${guests.length === 1 ? "guest has" : "guests have"} no backup job`,
          `${join(guests.map((g) => g.name || String(g.vmid)))} ${guests.length === 1 ? "is" : "are"} not covered by any schedule.`
        );
      });
    page.getStore().on("load", check);
  },
  proxmoxNodeNetworkView: (page) => {
    const panel = page.down("#changes"),
      grid = page.down("tablepanel");
    if (!panel) {
      return;
    }
    let diff = "";
    const { update } = panel;
    panel.update = function (html) {
      diff = html;
      return update.apply(this, arguments);
    };
    panel.setHidden = (hidden) => {
      if (hidden) {
        grid.ptNew = null;
        return unbanner(page);
      }
      const plain = Ext.htmlDecode(diff),
        names = (sign) =>
          new Set(
            [...plain.matchAll(new RegExp(`^\\${sign}iface (\\S+)`, "gm"))].map(
              (m) => m[1]
            )
          ),
        added = names("+"),
        gone = names("-"),
        fresh = [...added].filter((n) => !gone.has(n)),
        lost = [...gone].filter((n) => !added.has(n));
      const list = fresh.length ? fresh : lost,
        verb = fresh.length ? "added" : "removed";
      grid.ptNew = new Set(fresh);
      grid.getView().refresh();
      banner(
        page,
        "Changes not applied yet",
        list.length
          ? `${join(list)} ${list.length === 1 ? "was" : "were"} ${verb}. Apply the configuration to ${fresh.length ? `bring ${list.length === 1 ? "it" : "them"} up` : "finish"}.`
          : "Apply the configuration to use them.",
        {
          label: "View changes",
          run: () =>
            Ext.create("Ext.window.Window", {
              title: "Pending changes",
              modal: true,
              width: 672,
              maxHeight: 600,
              scrollable: true,
              bodyPadding: "2 18 18 18",
              html: `<div class="pt-pre">${diff}</div>`,
              buttons: [
                {
                  text: gettext("Close"),
                  handler: (b) => b.up("window").close(),
                },
              ],
            }).show(),
        }
      );
    };
  },
  proxmoxNodeAPTRepositories: (page) => {
    const errors = page.down("proxmoxNodeAPTRepositoriesErrors"),
      top = errors?.ownerCt;
    if (!errors) {
      return;
    }
    top?.hide();
    page.setScrollable(false);
    page.addCls("pt-clip");
    const sync = () => {
      const bad = errors
        .getStore()
        .getRange()
        .filter((r) => !/good|ok/i.test(r.data.status));
      if (!bad.length) {
        return unbanner(page);
      }
      const r = bad.find((x) => /critical/.test(x.data.status)) ?? bad[0],
        m = strip(r.data.message);
      if (/no-subscription/.test(m)) {
        banner(
          page,
          "Non production-ready repository enabled",
          "pve-no-subscription is fine for a home lab. Production nodes should use pve-enterprise."
        );
      } else {
        banner(page, "Check your repositories", m);
      }
    };
    const watch = () => {
      errors.getStore().on({ datachanged: sync, load: sync });
      sync();
    };
    errors.on("reconfigure", watch);
    watch(); // Proxmox binds the real store later
  },
};

const waitText = [320, 240, 280].map((w) => `<p>${bone(w)}</p>`).join("");
const STACKED =
  /^(pveClusterAdministration|pveHAStatus|pveHARulesView|pveSDNStatus|pveSDNOptions|pveACMEClusterView|pmxNotificationConfigView|pveCertificatesView|pveNodeCephMonMgr|pveNodeCephFSPanel|pveNodeCephConfigCrush|pveDcSAN)$/;
const SIDE =
  /^(pveSDNVnet|pveSDNFirewall|pveSDNPrefixLists|pveSecurityGroups|pveIPSet|pveSDNZoneContentPanel|pveSDNZoneBridgePanel)$/;
const DAEMONS = { mon: "Monitors", mgr: "Managers" };
const PART = {
  pveCertView: "Certificates",
  pveAuthView: "Realms",
  pveSecurityGroupList: "Security groups",
  pveIPSetList: "IP sets",
  pveIPSetGrid: "Entries",
  pveSDNPrefixListView: "Prefix lists",
  pveSDNPrefixListEntriesView: "Entries",
  pveFirewallRules: "Rules",
  pmxACMEAccounts: "ACME accounts",
  pveSDNStatusView: "SDN status",
  pveSDNZoneBridgeView: "Bridges",
  pveHAStatusView: "Status",
};
function dressParts(page, type, name) {
  const stacked =
    STACKED.test(page.xtype) ||
    (type === "root" && /^(domains|resources)$/.test(page.itemId));
  if (!stacked && !SIDE.test(page.xtype)) {
    return false;
  }
  page.addCls(stacked ? "pt-stack" : "pt-side-by-side");
  if (stacked) {
    page.setMargin(0);
    if (page.layout?.isLayout) {
      page.layout.setOwner(null);
    }
    page.layout = null;
    page.setLayout(
      Ext.create("Ext.layout.container.VBox", {
        align: "stretch",
        padding: "0 24 8 24",
      })
    );
    page.setScrollable("y");
    page.on("afterlayout", () => {
      const { padding } = page.layout,
        body = (page.body ?? page.el).dom,
        right = 24 - (body.offsetWidth - body.clientWidth);
      if (padding.right !== right) {
        padding.right = right;
        padding.width = padding.left + right;
        requestAnimationFrame(() => page.destroyed || page.updateLayout());
      }
    });
  }
  for (const c of page.items.items.slice()) {
    if (c.isXType("splitter")) {
      if (stacked) {
        page.remove(c);
      } else {
        c.hide();
      }
      continue;
    }
    if (!c.isPanel) {
      continue;
    }
    const part = PART[c.xtype] ?? DAEMONS[c.type],
      label = part
        ? say(part, strip(c.title) || part)
        : sentence(strip(c.title)),
      list = c.region === "west";
    c.split = false;
    c.collapsible = false;
    if (stacked) {
      c.region = undefined;
      c.flex = undefined;
      c.height = undefined;
      c.addCls("pt-auto");
    } else if (list) {
      c.setMargin("0 24 0 0");
      if (!c.flex) {
        c.width = "40%";
      }
    }
    if (c.isXType("tabpanel")) {
      c.addCls("pt-part-tabs");
      c.on("afterrender", () =>
        c.el.insertHtml(
          "beforeEnd",
          card([
            "ph:shield",
            say("No VNet selected", "VNet"),
            say("Select a VNet to see its rules.", ""),
          ])
        )
      );
      c.padding = "24 0 0 0";
      c.items.each(
        (t) =>
          t.getDockedItems?.('toolbar[dock="top"]').length &&
          attempt("part bar", () => pageBar(t, sentence(strip(t.title))))
      );
      continue;
    }
    c.header = false;
    const stockTitle = c.title;
    c.getTitle = () => stockTitle; // Ceph's "Create" dialog is named after it
    c.title = null;
    c.addCls("pt-part");
    c.ptDetail = !stacked && !list;
    if (!stacked && c.isXType("tablepanel") && !c.ptPlanned) {
      c.forceFit = c.headerCt.forceFit = true;
    }
    if (!c.isXType("tablepanel")) {
      c.addCls("pt-part-text");
      dressErrors(c);
      c.bodyPadding = "16 20";
      if (!c.items.getCount()) {
        c.addCls("pt-code");
        c.html = waitText;
      }
    }
    attempt("part bar", () => pageBar(c, label || name));
  }
  return true;
}

const SUMMARY = new Set([
  "pveNodeSummary",
  "pveGuestSummary",
  "pveDcSummary",
  "pveStorageSummary",
  "pveNodeCephStatus",
]);

export function dressPage(panel, page) {
  if (page.ptDone) {
    return;
  }
  page.ptDone = true;
  const type = panel.pveSelNode?.data.type || "root",
    id = page.itemId;
  page.addCls("pt-page");
  if (SUMMARY.has(page.xtype)) {
    return attempt("summary", () => mountSummary(page, type));
  }
  if (
    /Console|xterm/i.test(page.xtype) ||
    /^(console|consolejs|jsconsole)$/.test(id)
  ) {
    return page.addCls("pt-flush");
  }
  page.setMargin("0 24 24 24");
  page.addCls("pt-inset-page");
  if (
    page.xtype === "proxmoxJournalView" ||
    page.isXType("proxmoxJournalView")
  ) {
    return attempt("log", () => mountLog(page, title(type, id)));
  }
  if (page.isXType("proxmoxLogView")) {
    return attempt("log", () =>
      mountLog(page, title(type, id) ?? sentence(strip(page.title)), true)
    );
  }
  page
    .query("panel[title]")
    .forEach((p) => p.setTitle(sentence(strip(p.title))));
  const name = say(
      title(type, id) ?? sentence(strip(page.title)),
      strip(page.title)
    ),
    parts = attempt("parts", () => dressParts(page, type, name));
  const extras = () => attempt("page extras", () => EXTRA[page.xtype]?.(page));
  if (parts && !page.getDockedItems?.('toolbar[dock="top"]').length) {
    return extras();
  }
  if (page.xtype === "proxmoxNodeAPTHistory") {
    attempt("history", () => dressHistory(page));
  }
  if (page.xtype === "pveQemuMonitor") {
    page.addCls("pt-monitor");
    const command = page.down("[name=cmd]");
    if (command) {
      command.height = 44;
      command.margin = 0;
      command.emptyText = say("Type a command, such as info status", "");
    }
  }
  if (page.xtype === "proxmoxNodeHostsView") {
    page.on("afterrender", () => textSkeleton(page.body.dom));
    page.store.on("load", () => clearSkeleton(page.body.dom));
  }
  if (page.xtype === "pvePoolSummary") {
    page.setScrollable(false);
    page.setBodyStyle({ padding: 0, overflow: "visible" });
    page.items.each((c) => {
      c.width = undefined;
      c.header = false;
      c.title = null;
      c.addCls("pt-part");
      c.setStyle({ padding: 0 });
    });
  }
  if (page.xtype === "pmxNotesView" || page.xtype === "pveDcSupport") {
    page.addCls("pt-text-page");
    dressErrors(page);
    page.bodyPadding = "16 20";
    page.html = waitText;
    const set = page.setNotes;
    if (set) {
      page.setNotes = (v) =>
        v?.trim()
          ? set.call(page, v)
          : page.update(
              `<p class="pt-sub">${say("No notes yet.", gettext("None"))}</p>`
            );
    }
  }
  attempt("page bar", () => {
    const inner =
      page.xtype === "proxmoxNodeAPTRepositories"
        ? page.down("proxmoxNodeAPTRepositoriesGrid")
        : page;
    if (inner !== page) {
      inner.header = false;
      inner.title = null;
    }
    pageBar(inner, name);
  });
  extras();
}
export { banner, unbanner };
