import { named, none, strong, usage, yes } from "./cells.js";
import { LOOSE, PLANS, planColumns } from "./columns.js";
import { attempt, esc, icon, strip } from "./dom.js";
import { asking, whenAnswered } from "./loading.js";
import { clearSkeleton, remember, tableSkeleton } from "./skeleton.js";
import { say, sentence } from "./strings.js";

const HARDWARE = [
  [/^memory/, "ph:database"],
  [/^(sockets|cpu|machine|vga-)/, "ph:gear-six"],
  [/^bios/, "ph:cube"],
  [/^vga/, "ph:desktop"],
  [/^scsihw/, "ph:hard-drives"],
  [/^(net|hostpci)/, "ph:arrows-left-right"],
  [/^serial/, "ph:terminal-window"],
  [
    /^(scsi|virtio|sata|ide|efidisk|tpmstate|unused|rootfs|mp|swap|virtiofs)/,
    "ph:hard-drive",
  ],
  [/^usb/, "ph:usb"],
  [/^audio/, "ph:speaker-high"],
];
const EMPTY = {
  pveReplicaView: [
    "ph:arrows-left-right",
    "No replication jobs",
    "Replication copies this guest to another node. It needs a cluster and ZFS storage.",
  ],
  pveFirewallRules: [
    "ph:shield",
    "No rules yet",
    "Traffic follows the default policy until you add one.",
  ],
  pveDcBackupView: [
    "ph:clock-clockwise",
    "No backup jobs",
    "Add a job to back up guests on a schedule.",
  ],
  pveBackupView: [
    "ph:file",
    "No backups yet",
    "Back up now, or add a schedule under Datacenter.",
  ],
  pveCiPanel: [
    "ph:cloud",
    "No cloud-init drive",
    "Add a CloudInit drive under Hardware to set these options.",
  ],
  pveSDNSubnetView: [
    "ph:tree-structure",
    "No subnets",
    "Select a VNet to see its subnets.",
  ],
  pveSDNVnetACLView: [
    "ph:user",
    "No permissions",
    "Select a VNet to see who can use it.",
  ],
  pveSDNZoneBridgePortsPanel: [
    "ph:arrows-left-right",
    "No ports",
    "Select a bridge to see what is connected to it.",
  ],
  pveIPSetGrid: [
    "ph:tray",
    "No entries",
    "Select an IP set to see its addresses.",
  ],
  pveSDNPrefixListEntriesView: [
    "ph:tray",
    "No entries",
    "Select a prefix list to see its entries.",
  ],
  pveFirewallAliases: [
    "ph:tag",
    "No aliases",
    "An alias gives an address or network a name to use in rules.",
  ],
  pveIPSetList: [
    "ph:tray",
    "No IP sets",
    "An IP set groups addresses to use in rules.",
  ],
  pveSecurityGroupList: [
    "ph:shield",
    "No security groups",
    "A group holds rules to reuse on many guests.",
  ],
  pveACLView: [
    "ph:user",
    "No permissions",
    "Add one to give a user or group access.",
  ],
  pveDirectoryList: [
    "ph:folder",
    "No directories",
    "Create one to store files on an unused disk.",
  ],
  pveACMEView: [
    "ph:key",
    "No domains",
    "Add an ACME account and a domain to get a trusted certificate.",
  ],
  pveSDNControllerView: [
    "ph:tree-structure",
    "No controllers",
    "Only EVPN zones need one, to share routes between nodes.",
  ],
  pveSDNDnsView: [
    "ph:tree-structure",
    "No DNS servers",
    "Add a PowerDNS server to register guest names.",
  ],
  pveSDNPrefixListView: [
    "ph:tray",
    "No prefix lists",
    "Add one to filter routes by network.",
  ],
  pveDcPCIMapView: [
    "ph:cpu",
    "No PCI mappings",
    "A mapping gives a device one name on every node, so guests can move.",
  ],
  pveDcUSBMapView: [
    "ph:usb",
    "No USB mappings",
    "A mapping gives a device one name on every node, so guests can move.",
  ],
  pveDcDirMapView: [
    "ph:folder",
    "No directory mappings",
    "A mapping shares a folder of the node with VMs through Virtiofs.",
  ],
  vmselector: [
    "ph:cube",
    "No guests match",
    "Change the search or the filters to see more.",
  ],
  pveZFSList: [
    "ph:hard-drives",
    "No ZFS pools",
    "Create one from unused disks.",
  ],
  pveLVMThinList: [
    "ph:hard-drives",
    "No thin pools",
    "Create one on an unused disk.",
  ],
  pmxTfaView: [
    "ph:key",
    "No second factors",
    "Add one to ask for more than a password at sign-in.",
  ],
  proxmoxNodeAPT: [
    "ph:check-circle",
    "Everything is up to date",
    "Refresh to check again.",
  ],
};

const nothing = (grid) => {
  const name = sentence(strip(grid.title));
  return (
    (name &&
      say(
        `No ${/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name}`,
        gettext("None")
      )) ||
    say("Nothing here yet", gettext("None"))
  );
};
const ruler = document.createElement("canvas").getContext("2d");
function roomForHeading(c, edge) {
  if (c.isComponent) {
    return;
  }
  if (c.columns) {
    return c.columns.forEach((k) => roomForHeading(k));
  }
  const name = strip(c.text ?? c.header ?? "");
  if (!name || c.xtype === "actioncolumn") {
    return;
  }
  ruler.font = '500 13px "Inter Variable", system-ui';
  const need =
    Math.ceil(ruler.measureText(name).width * 1.02) + 26 + (edge ? 8 : 0);
  c.minWidth = Math.max(c.minWidth ?? 0, need);
  if (c.width < need) {
    c.width = need;
  }
}

const FILES = {
  iso: ["ph:disc", "No ISO images", "Upload one, or download it from a URL."],
  vztmpl: [
    "ph:file",
    "No templates",
    "Pick one under Templates, or upload your own.",
  ],
  import: [
    "ph:file",
    "Nothing to import",
    "Upload a disk image or an appliance file.",
  ],
};

const planFor = (grid) =>
  PLANS[grid.xtype] ??
  LOOSE.find(([is]) => is(grid))?.[1] ??
  (Ext.Array.from(grid.columns).some((c) => c.dataIndex === "bridge_vlan_aware")
    ? PLANS.proxmoxNodeNetworkView
    : null);

export const card = ([ico, head, note], cls = "") =>
  `<div class="pt-empty-card ${cls}">${icon(ico, 40)}<div><h2>${esc(head)}</h2>${note ? `<p>${esc(note)}</p>` : ""}</div></div>`;

const textWidth = (e) => {
  const r = document.createRange();
  r.selectNodeContents(e);
  return r.getBoundingClientRect().width;
};
function widen(grid) {
  const room = grid.body.getWidth();
  if (
    grid.ptWide ||
    !grid.getView().getNodes().length ||
    !room ||
    room > innerWidth
  ) {
    return;
  }
  grid.ptWide = true;
  const cols = grid.headerCt.getVisibleGridColumns(),
    filler = cols
      .filter((c) => c.flex)
      .sort((a, b) => b.getWidth() - a.getWidth())[0];
  let spare = filler
    ? filler.getWidth() - 160
    : grid.body.getWidth() - cols.reduce((w, c) => w + c.getWidth(), 0);
  if (cols.reduce((w, c) => w + c.getWidth(), 0) > room + 40) {
    grid.ptWide = false;
    return;
  }
  const keep = grid.stateful;
  grid.stateful = false;
  Ext.defer(() => (grid.stateful = keep), 500);
  Ext.suspendLayouts();
  for (const c of cols) {
    if (c.flex && c !== filler) {
      const w = c.getWidth();
      c.flex = null;
      c.setWidth(w);
    }
  }
  for (const c of cols) {
    if (c === filler) {
      continue;
    }
    const cells = [
      c.titleEl?.dom.querySelector(".x-column-header-text-inner"),
      ...grid
        .getView()
        .el.dom.querySelectorAll(`.x-grid-cell-${c.id} > .x-grid-cell-inner`),
    ].filter(Boolean);
    const more = Math.ceil(
      Math.max(
        ...cells.map((e) =>
          e.matches(".x-grid-cell-inner")
            ? e.scrollWidth - e.clientWidth
            : textWidth(e) +
              24 +
              (c === cols[0] || c === cols.at(-1) ? 8 : 0) -
              c.getWidth()
        )
      )
    );
    if (more > 0 && spare > 0) {
      const w = Math.min(more + 2, spare, 260);
      spare -= w;
      const to = c.getWidth() + w;
      c.flex = null;
      c.setWidth(to);
    }
  }
  Ext.resumeLayouts(true);
}

function waiting(grid) {
  const height = tableSkeleton(grid);
  if (grid.hasCls("pt-auto") && height && !grid.ptHeld) {
    grid.ptHeld = true;
    grid.setMinHeight(height + 20);
  }
}

function answered(grid) {
  if (!grid.hasCls("pt-wait")) {
    return;
  }
  grid.removeCls("pt-wait");
  clearSkeleton(grid.el.dom);
  if (grid.ptHeld) {
    grid.setMinHeight(0);
  }
}

function fit(grid) {
  const view = grid.getView?.(),
    body = grid.body?.dom,
    rows = view?.el?.dom?.querySelector(".x-grid-item-container");
  if (!body || grid.destroyed) {
    return;
  }
  const store = grid.getStore?.(),
    count = view.getNodes().length,
    loaded =
      !store?.isLoading?.() &&
      ((store?.isLoaded?.() ?? true) ||
        !!view.el.dom.querySelector(".x-grid-empty, .pt-empty-card")); // Ext writes the empty text once it has an answer
  if (!count && loaded && !view.refreshCounter && !grid.ptDrawn) {
    grid.ptDrawn = true;
    view.refresh();
  }
  const off = !!grid.ptStatic,
    unsure = !off && !grid.ptKnown && asking(grid.ptBorn);
  if (!unsure) {
    grid.ptKnown = true;
  }
  grid.el.toggleCls("pt-asking", unsure);
  if (unsure && (!count || grid.xtype === "pveCiPanel")) {
    return;
  }
  const empty =
    off ||
    (!count && loaded && grid.ptEmpty) ||
    (!count && !!grid.ptIdle && !store?.isLoading?.());
  if (empty && !view.el.dom.querySelector(".pt-empty-card")) {
    const html = card(
        grid.ptStatic ?? grid.ptCard ?? ["ph:tray", "Nothing here yet", ""],
        off ? "off" : ""
      ),
      [own, ...extra] = view.el.dom.querySelectorAll(".x-grid-empty");
    extra.forEach((e) => e.remove());
    if (own) {
      own.innerHTML = html;
    } else {
      const el = view.el.insertHtml("beforeEnd", html);
      if (!off) {
        view.emptyEl = el;
      }
    } // Ext measures its own empty text, and removes it when rows arrive
    if (grid.hasCls("pt-auto")) {
      Ext.defer(() => grid.destroyed || grid.updateLayout(), 1);
    }
  }
  if (!off) {
    view.el.dom
      .querySelectorAll(".pt-empty-card.off")
      .forEach((e) => e.remove());
  }
  if (count || empty || loaded) {
    answered(grid);
  }
  grid.el.toggleCls("pt-empty", empty);
  grid.el.toggleCls("pt-static", off);
  if (grid.ptHeaders && grid.getHideHeaders() !== empty) {
    grid.setHideHeaders(empty);
  }
  const starts =
      grid.ptGrouped && rows
        ? [...rows.children].filter((t) => t.querySelector(".pt-group"))
        : [],
    edge = rows?.getBoundingClientRect().bottom;
  starts.forEach((t, i) => {
    const g = t.querySelector(".pt-group");
    g.style.setProperty(
      "--h",
      `${(starts[i + 1]?.querySelector(".x-group-hd-container").getBoundingClientRect().top ?? edge) - g.getBoundingClientRect().top}px`
    );
  });
  if (grid.ptGrouped) {
    attempt("pinned headings", () => pin(grid, starts));
  }
  if (rows && !grid.ptGrouped) {
    const heads = rows.querySelectorAll(".x-grid-group-hd");
    if (heads.length === 1 && /^\s*\(/.test(heads[0].textContent)) {
      const tr = heads[0].closest("tr");
      if (!tr.hidden) {
        tr.hidden = true;
        Ext.defer(() => grid.destroyed || grid.updateLayout(), 1);
      }
    }
  }
  if (count && !empty && !grid.ptPlanned) {
    attempt("widths", () => widen(grid));
  }
  const height =
    count && rows && !off ? Math.ceil(rows.getBoundingClientRect().height) : 0;
  body.style.setProperty("--pt-rows", height ? `${height}px` : "none");
  if (height) {
    remember(grid, count, height);
  }
}

function pin(grid, starts) {
  const view = grid.getView().el.dom,
    body = grid.body.dom;
  let box = grid.ptPin;
  if (!box) {
    box = grid.ptPin = document.createElement("div");
    box.className = "pt-pin";
    box.innerHTML = "<div></div>";
    body.append(box);
    let shown;
    grid.ptPinTo = () => {
      const at = view.scrollTop,
        i = Math.max(
          0,
          grid.ptTops.findLastIndex(([t]) => t <= at)
        ),
        [, el] = grid.ptTops[i] ?? [],
        next = grid.ptTops[i + 1]?.[0];
      if (!el) {
        return;
      }
      const inner = box.firstElementChild;
      if (shown !== el) {
        shown = el;
        inner.replaceChildren(el.cloneNode(true));
      }
      inner.style.transform =
        next === undefined
          ? ""
          : `translateY(${Math.min(0, next - at - 72)}px)`;
    };
    view.addEventListener("scroll", grid.ptPinTo, { passive: true });
    box.addEventListener("click", (e) => {
      const k = e.target.dataset?.key;
      if (k) {
        sortBy(grid, k);
      }
    });
  }
  const top = view.getBoundingClientRect().top + 2 - view.scrollTop;
  grid.ptTops = starts.map((t) => {
    const g = t.querySelector(".pt-group");
    return [Math.round(g.getBoundingClientRect().top - top), g];
  });
  box.hidden = !starts.length || view.scrollHeight <= view.clientHeight + 1;
  box.style.right = `${view.offsetWidth - view.clientWidth - 2}px`;
  grid.ptPinTo();
}

const NONE = {
  iso: "No ISO images on this storage",
  vztmpl: "No templates on this storage",
  import: "Nothing to import on this storage",
};
function picker(grid) {
  const stock = strip(grid.emptyText || grid.viewConfig?.emptyText || "");
  grid.viewConfig = {
    ...grid.viewConfig,
    deferEmptyText: true,
    emptyText: esc(
      stock ||
        say(
          NONE[grid.pickerField.storageContent] ?? "Nothing to choose from",
          gettext("No data")
        )
    ),
  };
  delete grid.emptyText;
  const grow = Ext.Function.createBuffered(
    () =>
      attempt("picker", () => {
        if (grid.destroyed || !grid.rendered || !grid.isVisible()) {
          return;
        }
        const view = grid.getView(),
          rows = view.getNodes().length;
        if (grid.getHideHeaders() !== !rows) {
          grid.setHideHeaders(!rows);
        }
        if (!rows) {
          return;
        }
        let more = 0;
        for (const c of grid.headerCt.getVisibleGridColumns()) {
          const cells = view.el.dom.querySelectorAll(
              `.x-grid-cell-${c.id} > .x-grid-cell-inner`
            ),
            need = Math.ceil(
              Math.max(
                0,
                ...[...cells].map((e) => e.scrollWidth - e.clientWidth),
                textWidth(
                  c.titleEl.dom.querySelector(".x-column-header-text-inner")
                ) +
                  18 -
                  c.getWidth()
              )
            );
          if (need > 0) {
            const w = c.getWidth() + need;
            c.flex = null;
            c.setWidth(w);
            more += need;
          }
        }
        if (more) {
          grid.setWidth(
            Math.min(grid.getWidth() + more, Ext.getBody().getWidth() - 48)
          );
          grid.pickerField.alignPicker();
        }
      }),
    10
  );
  grid.on({
    show: grow,
    afterrender: () => grid.getView().on("refresh", grow),
  });
}

const WORDING = {
  "order=any": "Any",
  now: "Now",
  none: "None",
  "Default (Disabled)": "Default (disabled)",
  "Default (Enabled)": "Default (enabled)",
  "No Overrides": "No overrides",
  "No Registered Tags": "No registered tags",
  "Default (Enabled for Windows)": "Default (enabled for Windows)",
};
function keyValue(grid) {
  const [key, value] = Ext.Array.from(grid.columns),
    hardware = /HardwareView|RessourceView/.test(grid.$className),
    call = (c, scope, args) => {
      const r = c.renderer;
      return (
        (typeof r === "string" ? (grid[r] ?? scope?.[r]) : r)?.apply(
          grid,
          args
        ) ?? esc(args[0])
      );
    };
  const [k, v] = [{ ...key }, { ...value }];
  key.width = 256;
  delete key.flex;
  value.flex = 1;
  key.renderer = function (...a) {
    const t = sentence(strip(call(k, this, a)));
    return hardware
      ? named(
          (/cloudinit/i.test(t)
            ? "ph:cloud"
            : HARDWARE.find(([r]) => r.test(a[2]?.data.key))?.[1]) ??
            "ph:gear-six",
          t
        )
      : strong(t);
  };
  value.renderer = function (...a) {
    const shown =
      String(call(v, this, a) ?? "").replaceAll(
        /\b1 (socket|core)s\b/g,
        "1 $1"
      ) || (hardware ? "" : say("None", Proxmox.Utils.noneText));
    return `<span class="pt-sub">${WORDING[shown] ? say(WORDING[shown], shown) : shown}</span>`;
  };
}

const FIRST = /proxmox|pve/i;
function groupCards(grid, plan) {
  const cols = plan.filter(([, , , , extra]) => !extra?.hidden),
    tracks = cols
      .map(([, , w, , { flex = 1, minWidth = 100 } = {}]) =>
        w ? `${w}px` : `minmax(${minWidth}px, ${flex}fr)`
      )
      .join(" ");
  const tpl = `<div class="pt-group"><i></i><b>{name:htmlEncode}</b><div class="cols" style="grid-template-columns:${tracks}">${cols.map(([h, key]) => `<span data-key="${key}">${esc(h)}</span>`).join("")}</div></div>`;
  grid.features = Ext.Array.from(grid.features).map((f) => {
    if (!(f.ftype === "grouping" || f instanceof Ext.grid.feature.Grouping)) {
      return f;
    }
    return f.isFeature
      ? Object.assign(f, { groupHeaderTpl: tpl, collapsible: false })
      : { ...f, groupHeaderTpl: tpl, collapsible: false };
  });
  grid.hideHeaders = true;
  grid.ptGrouped = true;
}
const sortBy = (grid, key) => {
  const c = grid.headerCt.items.findBy((x) => x.dataIndex === key);
  if (c?.sortable) {
    c.sort();
  }
};
function orderGroups(grid) {
  const store = grid.getStore(),
    by = store.getGrouper?.()?.getProperty?.();
  if (!by) {
    return;
  }
  store.setGrouper({
    property: by,
    sorterFn: (a, b) => {
      const [x, y] = [a, b].map((r) => String(r.get(by)));
      return FIRST.test(y) - FIRST.test(x) || x.localeCompare(y);
    },
  });
  grid.on("afterrender", () =>
    grid.getView().el.on("click", (e, t) => sortBy(grid, t.dataset.key), null, {
      delegate: ".pt-group [data-key]",
    })
  );
}

function tidy(c) {
  if (c.isComponent) {
    return;
  }
  const k = c.text ? "text" : "header";
  if (typeof c[k] === "string") {
    c[k] = /^url$/i.test(c[k]) ? "URL" : sentence(c[k]);
  }
  if (c.xtype === "widgetcolumn" && /ProgressBar/i.test(c.widget?.xtype)) {
    delete c.xtype;
    delete c.widget;
    delete c.tdCls;
    c.width = 170;
    c.renderer = (v) => usage(Number(v));
  }
  if (c.align === "center" && !/action|check|widget/.test(c.xtype)) {
    c.align = "left";
  }
  if (!c.renderer && !c.xtype && !c.formatter && !c.tpl) {
    c.renderer = (v) =>
      v === true || v === false
        ? yes(v)
        : v === "" || v === null || v === undefined
          ? none
          : v;
  }
}

function fieldRows(grid) {
  const cols = Ext.Array.from(grid.columns?.items ?? grid.columns),
    isButton = (c) =>
      c.xtype === "actioncolumn" || /button/i.test(c.widget?.xtype);
  if (
    cols[0]?.xtype !== "widgetcolumn" ||
    !cols[0].widget ||
    !/field|combo|picker|selector/i.test(cols[0].widget.xtype)
  ) {
    return;
  }
  grid.cls = `${grid.cls ?? ""} pt-fields`;
  for (const { header, text = header, widget } of cols) {
    if (text && widget?.emptyText === text) {
      delete widget.emptyText;
    }
  }
  const last = cols.at(-1);
  if (isButton(last)) {
    delete last.flex;
    last.width = last.xtype === "actioncolumn" ? 46 : 54;
  }
  grid.height = undefined;
  grid.minHeight = 0;
  grid.maxHeight = 340;
  grid.margin = 0;
  grid.on("afterrender", () => {
    const [bar] = grid.getDockedItems("toolbar");
    if (bar?.dock === "top") {
      return;
    }
    grid.addCls(bar ? "pt-fields-foot" : "pt-fields-bare");
    const refit = () => {
      const bare = !grid.getStore().getCount();
      if (bar) {
        grid.toggleCls("pt-fields-none", bare);
        grid.updateLayout();
      } else {
        grid.setHidden(bare);
      }
    };
    refit();
    grid.on("show", refit);
    grid.mon(grid.getStore(), {
      add: refit,
      remove: refit,
      clear: refit,
      refresh: refit,
    });
  });
}

function emptyWords() {
  const p = Ext.panel.Table.prototype,
    stock = p.setEmptyText;
  p.setEmptyText = function (words) {
    if (!this.ptCard || this.floating) {
      return stock.apply(this, arguments);
    }
    this.ptFirstCard ??= this.ptCard;
    this.ptFirstWords ??= words;
    this.ptCard =
      words === this.ptFirstWords
        ? this.ptFirstCard
        : ["ph:tray", strip(words).replace(/\.$/, ""), ""];
    return stock.call(this, card(this.ptCard));
  };
}

const GUEST_TYPE = { qemu: "VM", lxc: "Container" };
const FOLDERS = {
  qemu: "Virtual machines",
  lxc: "Containers",
  pool: "Resource pools",
};

function installNames() {
  const groups = PVE.tree.ResourceTree.typeDefaults;
  for (const [type, name] of Object.entries(FOLDERS)) {
    groups[type].text = say(name, groups[type].text);
  }
  const gateway = PVE.sdn.DhcpTree?.prototype.columns.find(
    (c) => c.dataIndex === "gateway"
  );
  if (gateway) {
    gateway.renderer = (v) => (v ? yes(v) : "–");
  }
  const WIDTH = {
    vmid: 64,
    node: 88,
    status: 88,
    pool: 80,
    type: 104,
    hastate: 112,
  };
  for (const c of PVE.form.VMSelector.prototype.columnsDeclaration) {
    if (WIDTH[c.dataIndex]) {
      c.width = WIDTH[c.dataIndex];
      c.flex = undefined;
    }
    if (c.dataIndex === "name") {
      c.flex = 2;
    }
    if (c.dataIndex === "type") {
      const { renderer } = c;
      c.renderer = (v) => say(GUEST_TYPE[v], renderer(v)) ?? "";
    }
  }
}

const ownsPage = (cmp) =>
  cmp.isPanel && (cmp.hasCls("pt-page") || cmp.hasCls("pt-part"));

/** Some lists clear their mask before they ask, so a cleared mask alone does not mean they loaded. */
const hasContent = (cmp) => {
  const view = cmp.isTableView ? cmp : cmp.getView?.();
  return view?.getNodes ? view.getNodes().length > 0 : true;
};

export const failureCard = (msg) => {
  const words = strip(msg);
  return card([
    "ph:warning",
    say("This didn’t load", gettext("Error")),
    words.charAt(0).toUpperCase() + words.slice(1),
  ]);
};

/** A page or list that never loaded shows why in a card. One that loaded before keeps what it has under Proxmox's own box. */
function installFailures() {
  const U = Proxmox.Utils,
    { setErrorMask } = U;
  U.setErrorMask = function (cmp, msg) {
    // Proxmox's log pages pass their controller by mistake, so it never shows their errors.
    const page = cmp && !cmp.el && cmp.getView?.();
    if (page) {
      return page.ptFail?.(msg);
    }
    // Task history masks only its rows, with a message while it loads too.
    const grid = cmp?.isTableView && cmp.ownerGrid?.ptTable && cmp.ownerGrid,
      live = cmp?.el?.dom && (grid || cmp.ptTable || ownsPage(cmp)),
      failed =
        live &&
        typeof msg === "string" &&
        !!msg &&
        !(grid && grid.getViewModel()?.get("loadingOlder")) &&
        !(cmp.ptLoaded && hasContent(cmp));
    if (live) {
      cmp.ptLoaded ||= !msg;
      cmp.toggleCls("pt-failed", failed);
      if (!failed && cmp.ptGrown) {
        const { height } = cmp.ptGrown;
        cmp.ptGrown = undefined;
        cmp.setHeight(height);
      }
    }
    if (!failed) {
      return setErrorMask.call(this, cmp, msg);
    }
    answered(grid || cmp);
    setErrorMask.call(this, cmp, failureCard(msg));
    if (grid) {
      return;
    }
    const top =
      cmp.body.dom.getBoundingClientRect().top -
      (cmp.headerCt?.getHeight() ?? 0) -
      cmp.el.dom.getBoundingClientRect().top;
    cmp.el.dom.style.setProperty("--pt-top", `${top}px`);
    if (cmp.hasCls("pt-part") && !cmp.flex) {
      cmp.ptGrown ??= { height: cmp.height ?? null };
      Ext.defer(() => {
        const shown = cmp.el?.dom.querySelector(
          ":scope > .x-mask .pt-empty-card"
        );
        if (shown && cmp.ptGrown) {
          cmp.setHeight(top + shown.offsetHeight);
        }
      }, 1);
    }
  };
}

/** Many Proxmox tables never say that their list failed, so they look empty. */
function reportFailures(grid, again) {
  const U = Proxmox.Utils,
    loaded = (_, __, ok, op) => {
      if (ok) {
        if (grid.hasCls("pt-failed")) {
          U.setErrorMask(grid, false);
        }
        grid.ptLoaded = true;
      } else if (!(grid.ptLoaded || grid.hasCls("pt-failed"))) {
        U.setErrorMask(grid, U.getResponseErrorMessage(op.getError()));
      }
    },
    store = grid.getStore();
  grid.mon(store.rstore ?? store, "load", loaded);
  const storage =
    grid.xtype === "pveBackupView" && grid.down("pveStorageSelector")?.store;
  if (storage) {
    grid.mon(storage, "load", (s, records, ok, op) => {
      if (!ok) {
        loaded(s, records, ok, op);
      } else if (!records.length) {
        grid.ptIdle = true;
        again();
      }
    });
  }
}

export function installGrids() {
  attempt("names", installNames);
  attempt("failures", installFailures);
  attempt("ACME", () => {
    // Without an answer Proxmox throws here, and Ext then never lays out a page again.
    const { controller } = PVE.node.ACME.prototype.config,
      { onAccountsLoad } = controller;
    controller.onAccountsLoad = function (store, records, ...rest) {
      return onAccountsLoad.call(this, store, records ?? [], ...rest);
    };
  });
  attempt("empty words", emptyWords);
  const M = Ext.state.Manager,
    own = (id) => (/^(grid|tree|pve-grid)-/.test(id) ? `pt-${id}` : id);
  for (const k of ["get", "set", "clear"]) {
    const stock = M[k];
    M[k] = function (id, ...rest) {
      return stock.call(this, own(id), ...rest);
    };
  }
  const H = Ext.grid.header.Container.prototype;
  for (const k of ["sortAscText", "sortDescText", "columnsText"]) {
    H[k] = sentence(H[k]);
  }
  Proxmox.Utils.renderEnabledIcon = (v) => yes(!!v && v !== "0");
  const isStatic = (cls) => Ext.Array.from(cls).includes("pve-static-mask"),
    { mask } = Ext.panel.Table.prototype,
    { unmask } = Ext.panel.Table.prototype;
  Ext.panel.Table.prototype.mask = function (msg, cls) {
    if (!isStatic(cls) || this.floating || this.up("window")) {
      return mask.apply(this, arguments);
    }
    if (this.ptStatic) {
      return;
    }
    this.ptStatic = EMPTY[this.xtype] ?? ["ph:info", strip(msg), ""];
    this.query("toolbar button").forEach((b) => {
      if (!b.disabled) {
        b.ptWasOn = true;
        b.disable();
      }
    });
    this.ptRefit?.();
  };
  Ext.panel.Table.prototype.unmask = function () {
    if (this.ptStatic) {
      this.ptStatic = null;
      this.query("toolbar button").forEach((b) => {
        if (b.ptWasOn) {
          b.ptWasOn = false;
          b.enable();
        }
      });
      this.ptRefit?.();
    }
    return unmask.apply(this, arguments);
  };
  // Cloud-init greys out the rows rather than the table.
  const V = Ext.view.Table.prototype,
    vmask = V.mask,
    vunmask = V.unmask;
  V.mask = function (msg, cls) {
    const g = this.ownerCt;
    return isStatic(cls) && g?.mask && !g.floating
      ? g.mask(msg, cls)
      : vmask.apply(this, arguments);
  };
  V.unmask = function () {
    if (this.ownerCt?.ptStatic) {
      this.ownerCt.unmask();
    }
    return vunmask.apply(this, arguments);
  };
  const { Table } = Ext.panel,
    init = Table.prototype.initComponent;
  Table.prototype.initComponent = function () {
    const grid = this,
      plan = planFor(grid);
    grid.ptBorn = performance.now();
    grid.ptPlanned = !!plan;
    attempt("field rows", () => fieldRows(grid));
    attempt("columns", () => {
      if (plan && grid.columns) {
        grid.stateful = false;
        grid.columns = planColumns(plan, grid.columns);
        grid.forceFit = false;
        if (/^proxmoxNodeAPT/.test(grid.xtype)) {
          groupCards(grid, plan);
        }
      } else if (
        Array.isArray(grid.columns) &&
        grid.columns.length === 2 &&
        grid.columns[0].dataIndex === "key" &&
        grid.columns[1].dataIndex === "value"
      ) {
        keyValue(grid);
      } else if (Array.isArray(grid.columns)) {
        if (!grid.floating) {
          grid.columns = grid.columns.flatMap((c) =>
            c.columns && c.text
              ? c.columns.map((k) => ({
                  ...k,
                  text: sentence(
                    `${strip(k.text ?? k.header)} ${strip(c.text)}`
                  ).replace(/^./, (l) => l.toUpperCase()),
                  header: undefined,
                }))
              : c
          );
        }
        grid.columns.forEach(tidy);
      }
      if (Array.isArray(grid.columns) && !grid.ptGrouped && !grid.hideHeaders) {
        const seen = grid.columns.filter((c) => !c.hidden);
        grid.columns.forEach((c) =>
          roomForHeading(c, c === seen[0] || c === seen.at(-1))
        );
      }
      const e = EMPTY[grid.xtype] ?? FILES[grid.content];
      grid.ptEmpty = !grid.hideHeaders || !!grid.ptGrouped;
      const stock = grid.emptyText || grid.viewConfig?.emptyText;
      if (grid.ptEmpty && !grid.floating) {
        grid.emptyText = card(
          (grid.ptCard =
            e && grid.xtype === "pveReplicaView" && !grid.pveSelNode?.data.vmid
              ? [
                  e[0],
                  e[1],
                  e[2].replace(
                    "this guest to another node",
                    "guests to other nodes"
                  ),
                ]
              : (e ?? [
                  "ph:tray",
                  sentence(
                    strip(stock || nothing(grid)).replace(/\.$/, "")
                  ).replace(/ configured$/, ""),
                  "",
                ]))
        );
        if (grid.viewConfig) {
          delete grid.viewConfig.emptyText;
        }
        grid.viewConfig = {
          ...grid.viewConfig,
          emptyText: grid.emptyText,
          deferEmptyText: true,
        };
      }
    });
    if (grid.floating && grid.pickerField) {
      attempt("picker", () => picker(grid));
    }
    init.apply(grid, arguments);
    if (grid.ptGrouped) {
      attempt("groups", () => orderGroups(grid));
    }
    grid.on(
      "afterrender",
      () => {
        if (
          grid.xtype === "pveResourceTree" ||
          grid.floating ||
          grid.up("window")
        ) {
          return;
        }
        grid.addCls("pt-table pt-asking");
        grid.ptTable = true;
        if (!grid.getView().getNodes().length) {
          grid.addCls("pt-wait");
          Ext.defer(() => grid.destroyed || answered(grid), 8000);
        }
        if (plan) {
          grid.addCls("pt-planned");
        }
        grid.addCls(
          grid.ptGrouped ? "pt-grouped" : grid.hideHeaders ? "pt-headless" : ""
        );
        grid.ptPlanned = !!plan;
        grid.ptHeaders = !grid.hideHeaders;
        const again = (grid.ptRefit = Ext.Function.createBuffered(
            () => attempt("fit", () => fit(grid)),
            10
          )),
          view = grid.getView();
        grid.on("afterlayout", () => {
          grid.body?.dom.style.setProperty(
            "--pt-room",
            grid.body.dom.style.height || "100%"
          );
          if (grid.hasCls("pt-wait")) {
            attempt("skeleton", () => waiting(grid));
          }
        });
        view.on({
          refresh: again,
          itemadd: again,
          itemremove: again,
          itemupdate: again,
          resize: again,
          afteritemexpand: again,
          afteritemcollapse: again,
        });
        grid.on("resize", again);
        again();
        [600, 2000, 5000].forEach((ms) =>
          Ext.defer(() => grid.destroyed || again(), ms)
        );
        whenAnswered(grid, again);
        // Proxmox watches its Ceph tables itself, except the second one on a page.
        const second = grid.type && !grid.showCephInstallMask;
        if (second || !/ceph/i.test(grid.xtype)) {
          attempt("failures", () => reportFailures(grid, again));
        }
        Ext.defer(() => grid.destroyed || again(), 70);
        if (grid.ptDetail) {
          Ext.defer(() => {
            grid.ptIdle = true;
            again();
          }, 600);
        }
      },
      null,
      { single: true }
    );
  };
}
