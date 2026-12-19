import {
  attempt,
  block,
  dot,
  esc,
  icon,
  on,
  q,
  strip,
  tip,
  whenRendered,
} from "./dom.js";
import { openMenu } from "./menu.js";
import { label, TABS } from "./sections.js";
import { say, sentence } from "./strings.js";
import { slider } from "./tabs.js";
import { editTags } from "./tags.js";
import { mountTasks } from "./tasks.js";
import {
  lookForUpdate,
  newVersion,
  openUpdate,
  watchUpdates,
} from "./update.js";

const stockLogo = () =>
  document
    .querySelector(
      "[id^=proxmoxLogoSvg] img, .pwt-logo img, img[src*=proxmox_logo]"
    )
    ?.getAttribute("src");
const stockLabel = (b) => strip(b.text);
const run = (b) => () =>
  b.fireHandler ? b.fireHandler() : Ext.callback(b.handler, b.scope, [b], 0, b);
const runItem = (i) => () => {
  if (i.handler) {
    Ext.callback(i.handler, i.scope, [i], 0, i);
  } else {
    i.fireEvent("click", i);
  }
};
const visible = (c) => !c.hidden && !c.isHidden?.();
const children = (b) =>
  (b?.menu?.items?.items ?? []).filter((i) => i.text && visible(i));

export const button = (cls, text, { ico, caret, aria } = {}) =>
  `<button type="button" class="pt-btn ${cls}"${aria ? ` aria-label="${esc(aria)}" ${tip(aria)}` : ""}>${ico ? icon(ico, 14) : ""}${esc(text)}${caret ? icon("ph:caret-down", 12, "dim") : ""}</button>`;

export function mountShell(ws) {
  const north = ws.down("[region=north]"),
    west = ws.down("[region=west]"),
    south = ws.down("pveStatusPanel"),
    tree = ws.down("pveResourceTree"),
    content = ws.down("#content");
  const find = (text) => q("button", ws).find((b) => b.text === gettext(text));
  const create = [find("Create VM"), find("Create CT")],
    user = ws.down("#userinfo") ?? Ext.getCmp("userinfo"),
    search = ws.down("pveGlobalSearchField"),
    selview = ws.down("pveViewSelector"),
    gear = selview.next("button");
  const logo = stockLogo();

  Ext.suspendLayouts();
  for (const c of [west, south, content, north]) {
    c.setMargin(0);
    c.stateful = false;
  }
  west.weight = 30;
  west.setWidth(260);
  west.addCls("pt-side");
  content.addCls("pt-content");
  south.addCls("pt-south");
  ws.query("bordersplitter").forEach((s) => {
    s[s.vertical ? "setWidth" : "setHeight"](0);
    s.addCls("pt-gone");
  });

  const head = block(
    "pt-side-head",
    `<div><img src="${esc(logo)}" alt="Proxmox"><button type="button" class="pt-btn ghost sm square pt-update-button" hidden>${icon("ph:download-simple", 14)}</button><span class="pt-version"></span></div>`,
    { height: 58 }
  );
  const searchBox = Ext.create("Ext.container.Container", {
    cls: "pt-side-search",
    height: 58,
    layout: "fit",
    padding: "12 11 10 11",
  });
  const viewRow = block(
    "pt-side-view",
    `<div><button type="button" class="pt-btn ghost sm" data-view></button><button type="button" class="pt-btn ghost sm square" data-gear aria-label="Tree settings" data-qtip="Tree settings">${icon("ph:sliders-horizontal", 12)}</button></div>`,
    { height: 38 }
  );
  const foot = block(
    "pt-side-foot",
    `<div><button type="button" class="pt-btn ghost sm pt-account"></button><button type="button" class="pt-btn ghost sm square" data-docs aria-label="Documentation" data-qtip="Documentation">${icon("ph:book-open", 12)}</button></div>`,
    { height: 48 }
  );
  selview.up("container").hide();
  west.insert(0, [head, searchBox, viewRow]);
  west.add(foot);
  searchBox.add(search);
  tree.setMargin("0 11 12 11");
  search.setMargin(0);
  search.maxWidth = undefined;
  search.setEmptyText(say("Quick search…", search.emptyText));

  const bar = block("pt-titlebar", "<div></div>", { flex: 1, height: 58 });
  north.items.each((c) => {
    c.hide();
    c.minWidth = 0;
    c.flex = undefined;
  });
  north.add(bar);
  north.setHeight(58);
  mountTasks(south);
  Ext.resumeLayouts(true);

  const version = () => {
    const v = PVE.VersionInfo?.version ?? "";
    const el = head.el?.dom.querySelector(".pt-version");
    if (el && el.textContent !== v) {
      el.textContent = v;
    }
  };
  const account = () => {
    const el = foot.el?.dom.querySelector(".pt-account");
    if (el) {
      el.innerHTML = `${icon("ph:user", 14)}<span>${esc(Proxmox.UserName || "")}</span>${icon("ph:caret-up-down", 12)}`;
    }
  };
  const update = () => {
    const el = head.el.dom.querySelector(".pt-update-button"),
      found = newVersion(),
      text = `Proxmox Restyled ${found} is available`;
    el.hidden = !found;
    el.dataset.qtip = text;
    el.ariaLabel = text;
  };
  const view = () => {
    viewRow.el.dom.querySelector("[data-view]").innerHTML =
      `${esc(sentence(selview.getRawValue()))}${icon("ph:caret-up-down", 12)}`;
  };
  whenRendered(head, () => {
    version();
    on(head.el.dom.querySelector(".pt-update-button"), "click", openUpdate);
    attempt("updates", () => watchUpdates(update));
    whenRendered(search, () =>
      search.el.dom.insertAdjacentHTML(
        "afterbegin",
        icon("ph:magnifying-glass", 18, "pt-search-icon")
      )
    );
  });
  whenRendered(foot, () => {
    account();
    const icons = [
      ["ph:gear-six", /setting/i],
      ["ph:key", /password/i],
      ["ph:shield", /TFA|factor/i],
      ["ph:sun", /theme/i],
      ["ph:translate", /language/i],
      ["ph:sign-out", /log ?out/i],
    ];
    const order = user?.menu ? user.getMenu().items.items : [];
    on(foot.el.dom.querySelector(".pt-account"), "click", (e) => {
      const items = order.filter(visible).map((i, n) =>
        !i.isXType("menuseparator") && strip(i.text)
          ? {
              icon:
                (icons.find(([, r]) => r.test(i.text)) ?? icons[n])?.[0] ??
                "ph:gear-six",
              label: sentence(strip(i.text)),
              run: runItem(i),
            }
          : "-"
      );
      items.splice(items.lastIndexOf("-"), 0, "-", {
        icon: "ph:download-simple",
        label: "Update Proxmox Restyled",
        run: openUpdate,
      });
      openMenu(e.currentTarget, items, { side: "top", fill: true });
    });
    const docs = q("proxmoxHelpButton", north)[0];
    on(foot.el.dom.querySelector("[data-docs]"), "click", () =>
      docs ? run(docs)() : open("/pve-docs/", "_blank")
    );
  });
  whenRendered(viewRow, () => {
    view();
    selview.on("change", view);
    on(viewRow.el.dom.querySelector("[data-view]"), "click", (e) =>
      openMenu(
        e.currentTarget,
        selview
          .getStore()
          .getRange()
          .map((r) => ({
            label: sentence(r.get("value")),
            on: r.get("key") === selview.getValue(),
            run: () => {
              selview.select(r);
              selview.fireEvent("select", selview, r);
            },
          })),
        { fill: true }
      )
    );
    on(viewRow.el.dom.querySelector("[data-gear]"), "click", () => run(gear)());
  });
  Ext.override(ws, {
    updateUserInfo() {
      this.callParent(arguments);
      account();
      lookForUpdate();
    },
    updateVersionInfo() {
      this.callParent(arguments);
      version();
    },
  });
  Ext.TaskManager.start({ interval: 2000, repeat: 10, run: version });

  attempt("tree", () => mountTree(tree));
  const state = { ws, tree, content, bar, create };
  const title = () => attempt("title bar", () => drawTitle(state));
  whenRendered(bar, title);
  tree.on("selectionchange", title);
  PVE.data.ResourceStore.on("load", title);
  return state;
}

const TREE_ICONS = {
  node: "ph:hard-drives",
  qemu: "ph:desktop",
  lxc: "ph:cube",
  storage: "ph:database",
  sdn: "ph:tree-structure",
  network: "ph:tree-structure",
  pool: "ph:tag",
  tag: "ph:tag",
  root: "ph:buildings",
};
const resourceIcon = (d) =>
  TREE_ICONS[d.type] ??
  (d.id === "root" ? TREE_ICONS.root : "ph:folder-simple");
const isGuest = (d) => d.type === "qemu" || d.type === "lxc";
export const resourceName = (d) =>
  isGuest(d)
    ? d.name || String(d.vmid)
    : d.storage ||
      d.sdn ||
      d.network ||
      (d.type === "node" && d.node) ||
      strip(d.text).replace(/ \(.*\)$/, "");
const statusOf = (d) =>
  isGuest(d)
    ? d.template
      ? null
      : d.status === "running"
        ? d.qmpstatus === "paused"
          ? "warn"
          : "on"
        : d.status === "unknown"
          ? "warn"
          : "off"
    : d.type === "node"
      ? d.status === "offline"
        ? "error"
        : "on"
      : null;
const statusText = {
  on: "Running",
  off: "Stopped",
  warn: "Paused",
  error: "Offline",
};

function mountTree(tree) {
  const column = tree.headerCt.items.getAt(0),
    stock = column.innerRenderer;
  column.innerRenderer = function (v, meta, rec) {
    const d = rec.data,
      status = statusOf(d),
      full =
        d.type === "storage" && d.maxdisk > 0
          ? `${Math.floor((d.disk / d.maxdisk) * 100)}%`
          : "";
    if (!resourceName(d)) {
      return stock ? stock.apply(this, arguments) : v;
    }
    const tags = d.tags
      ? `<span class="pt-tags">${PVE.Utils.renderTags(d.tags, PVE.UIOptions.tagOverrides)}</span>`
      : "";
    return `<span class="pt-node ${status ?? ""}">${icon(resourceIcon(d))}<span class="name">${esc(resourceName(d))}</span>${rec.isExpandable() ? `<i class="x-tree-expander pt-caret">${icon("ph:caret-right", 12)}</i>` : ""}${tags}${d.lock ? icon("ph:lock-simple", 12) : ""}<span class="meta">${isGuest(d) ? d.vmid : full}${status ? dot(status, d.type === "node" && status === "on" ? "Online" : statusText[status]) : '<i class="pt-dot none"></i>'}</span></span>`;
  };
  tree.getView().refresh();
  const unfold = () => {
    const root = tree.getRootNode(),
      nodes = [];
    root.cascade((r) => {
      if (r.data.type === "node") {
        nodes.push(r);
      }
    });
    if (nodes.length === 1) {
      nodes[0].expand();
    }
    return nodes.length;
  };
  PVE.data.ResourceStore.on("load", function once() {
    if (attempt("tree", unfold)) {
      PVE.data.ResourceStore.un("load", once);
    }
  });
}

const SEPARATOR = `<svg class="pt-i sep" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M10.75 8.75L14.25 12L10.75 15.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function drawTitle({ ws, tree, bar, create }) {
  const sel = tree.getSelection()[0];
  if (!sel || !bar.el) {
    return;
  }
  const path = [];
  for (let r = sel; r; r = r.parentNode) {
    if (r.isRoot() || r === sel || r.data.type === "node" || r.data.groupbyid) {
      path.unshift(r);
    }
  }
  const name = (r) =>
      r.isRoot() ? say("Datacenter", strip(r.data.text)) : resourceName(r.data),
    d = sel.data,
    status = statusOf(d);
  const html = `<nav aria-label="Location">${path
    .map((r, i) => {
      const ic = r.isRoot()
        ? `<span class="ic">${icon("ph:buildings")}</span>`
        : "";
      return i === path.length - 1
        ? `<b>${ic}<span>${esc(name(r))}</span></b>`
        : `<a href="#" data-id="${esc(r.data.id)}">${ic}<span>${esc(name(r))}</span></a>${SEPARATOR}`;
    })
    .join(
      ""
    )}${status ? dot(status, d.type === "node" && status === "on" ? "Online" : statusText[status]) : ""}</nav>${button("primary pt-create", say("Create", gettext("Create")), { ico: "ph:plus", caret: true })}`;
  if (bar.ptHtml === html) {
    return;
  }
  bar.ptHtml = html;
  const root = bar.el.dom.firstElementChild;
  root.innerHTML = html;
  root.querySelectorAll("a").forEach((a) =>
    on(a, "click", (e) => {
      e.preventDefault();
      ws.selectById(a.dataset.id);
    })
  );
  on(root.querySelector(".pt-create"), "click", (e) =>
    openMenu(
      e.currentTarget,
      [
        {
          icon: "ph:desktop",
          label: say("Virtual machine", gettext("Create VM")),
          run: run(create[0]),
          off: create[0].disabled,
        },
        {
          icon: "ph:cube",
          label: say("Container", gettext("Create CT")),
          run: run(create[1]),
          off: create[1].disabled,
        },
      ],
      { align: "end" }
    )
  );
}

const POWER = [
  ["ph:play", /^(Start|Resume)$/],
  ["ph:power", /^Shutdown$/],
  ["ph:arrow-clockwise", /^Reboot$/],
  ["ph:pause", /^Pause$/],
  ["ph:moon", /^(Hibernate|Suspend)$/],
  ["ph:lightning", /^Reset$/],
  ["ph:stop", /^Stop$/],
];
const MORE = [
  ["ph:play", /^bulk start/i],
  ["ph:power", /^bulk shut/i],
  ["ph:moon", /^bulk suspend/i],
  ["ph:paper-plane-tilt", /^bulk migrate/i],
  ["ph:copy", /clone/i],
  ["ph:stack", /template/i],
  ["ph:list-checks", /HA|bulk/],
  ["ph:paper-plane-tilt", /migrate/i],
  ["ph:trash", /remove|destroy/i],
  ["ph:terminal-window", /console|shell|xterm|vnc|spice/i],
];
const en = (text) =>
  [
    "Start",
    "Resume",
    "Shutdown",
    "Reboot",
    "Pause",
    "Hibernate",
    "Reset",
    "Stop",
  ].find((k) => gettext(k) === text) ?? text;
const powerRank = (text) => POWER.findIndex(([, r]) => r.test(en(text)));

export function mountTabs(panel) {
  const list = panel.down("treelist#menu"),
    stockBar = panel.getDockedItems('toolbar[dock="top"]')[0],
    side = panel.getDockedItems('toolbar[dock="left"]')[0];
  if (!list?.getStore() || !stockBar) {
    return;
  }
  const type = panel.pveSelNode.data.type ?? "root",
    kind = TABS[type]
      ? type
      : panel.pveSelNode.data.id === "root"
        ? "root"
        : type;
  const bar = block(
    "pt-tabbar",
    '<div><div class="pt-tabs" role="tablist"><i class="ind"></i></div><div class="pt-actions"></div></div>',
    { height: 58, dock: "top" }
  );
  Ext.suspendLayouts();
  panel.insertDocked(0, bar);
  side.hide();
  stockBar.hide();
  Ext.resumeLayouts(true);

  const root = list.getStore().getRoot(),
    all = [];
  root.cascade((r) => {
    if (!r.isRoot()) {
      all.push(r);
    }
  });
  const byId = (id) => all.find((r) => r.data.id === id),
    text = (r) =>
      say(
        label(kind, r.data.id) ?? sentence(strip(r.data.text)),
        strip(r.data.text)
      );
  const used = new Set(),
    take = (id) => {
      const r = byId(id);
      if (r && !used.has(r)) {
        used.add(r);
        return r;
      }
    };
  const plan = TABS[kind] ?? all.map((r) => r.data.id),
    groups = [];
  for (const p of plan) {
    if (typeof p === "string") {
      const r = take(p);
      if (r) {
        groups.push({ name: text(r), items: [r] });
      }
      continue;
    }
    const items = p.slice(1).map(take).filter(Boolean);
    if (items.length) {
      groups.push({ name: p[0], items, menu: true });
    }
  }
  const rest = all.filter((r) => !used.has(r));
  if (rest.length) {
    const more =
      groups.find((g) => g.name === "More") ??
      groups[groups.push({ name: "More", items: [], menu: true }) - 1];
    more.items.push(...rest);
  }

  const tabs = () => bar.el.dom.querySelector(".pt-tabs");
  const select = () => {
    const sel = list.getSelection();
    tabs()
      .querySelectorAll(".pt-tab")
      .forEach((el, i) =>
        el.setAttribute("aria-selected", String(shown[i].items.includes(sel)))
      );
  };
  let shown = groups,
    place;
  const draw = () => {
    const t = tabs(),
      room = () =>
        t.parentElement.clientWidth -
        48 -
        t.parentElement.querySelector(".pt-actions").offsetWidth -
        24;
    shown = groups.map((g) => ({ ...g, items: [...g.items] }));
    const paint = () => {
      t.querySelectorAll(".pt-tab").forEach((x) => x.remove());
      t.insertAdjacentHTML(
        "beforeend",
        shown
          .map(
            (g) =>
              `<button type="button" role="tab" class="pt-tab" ${g.menu ? 'aria-haspopup="menu" ' : ""}data-label="${esc(g.name)}">${g.menu ? `<span>${esc(g.name)}${icon("ph:caret-down", 12, "dim")}</span>` : esc(g.name)}</button>`
          )
          .join("")
      );
    };
    paint();
    while (t.offsetWidth > room() && shown.length > 2) {
      let more = shown.at(-1);
      if (more.name !== "More") {
        shown.push((more = { name: "More", items: [], menu: true }));
      }
      more.items.unshift(...shown.splice(-2, 1)[0].items);
      paint();
    }
    t.querySelectorAll(".pt-tab").forEach((el, i) =>
      on(el, "click", () => {
        const g = shown[i];
        if (!g.menu) {
          return list.setSelection(g.items[0]);
        }
        openMenu(
          el,
          g.items.map((r) => ({
            label: text(r),
            on: r === list.getSelection(),
            run: () => list.setSelection(r),
          }))
        );
      })
    );
    select();
    place ??= slider(t);
    place(true);
  };

  const actions = () => {
    const buttons = q("button", stockBar).filter((b) => b.text && visible(b)),
      flat = [];
    for (const b of buttons) {
      const kids = children(b);
      if (powerRank(b.text) >= 0) {
        flat.push(b, ...kids.filter((i) => powerRank(i.text) >= 0));
      }
    }
    const stopped =
      isGuest(panel.pveSelNode.data) &&
      PVE.data.ResourceStore.getById(panel.pveSelNode.data.id)?.data.status ===
        "stopped"; // Proxmox leaves Reboot and Stop enabled on a stopped guest
    const power = flat
      .filter((c) => !c.disabled && !(stopped && powerRank(c.text) > 0))
      .sort((a, b) => powerRank(a.text) - powerRank(b.text));
    return { power, buttons };
  };
  const drawActions = () => {
    const { power } = actions(),
      only = power.length === 1 && powerRank(power[0].text) === 0,
      key = power.map((b) => b.text).join(","),
      el = bar.el.dom.querySelector(".pt-actions");
    if (el.dataset.key === key) {
      return;
    }
    const held = el.querySelector(".pt-start,.pt-power");
    if (!power.length && held) {
      held.disabled = true;
      el.dataset.key = "";
      return;
    }
    el.dataset.key = key;
    el.innerHTML = `${
      power.length
        ? only
          ? button("pt-start", sentence(stockLabel(power[0])), {
              ico: "ph:play",
            })
          : button("pt-power", say("Power", gettext("Shutdown")), {
              ico: "ph:power",
              caret: true,
            })
        : ""
    }<button type="button" class="pt-btn square pt-more" aria-label="More actions" data-qtip="More actions">${icon("ph:dots-three-bold", 14)}</button>`;
    const go = (c) => (c.isMenuItem ? runItem(c) : run(c));
    el.querySelector(".pt-start")?.addEventListener("click", () =>
      go(power[0])()
    );
    el.querySelector(".pt-power")?.addEventListener("click", (e) => {
      const last = kind === "node" ? 1 : 6;
      const choices = actions().power.map((c) => ({
        c,
        rank: powerRank(c.text),
      }));
      if (kind === "node") {
        choices.sort((a, b) => b.rank - a.rank);
      }
      openMenu(
        e.currentTarget,
        choices.map(({ c, rank }) => ({
          icon: POWER[rank][0],
          label: sentence(stockLabel(c)),
          danger: rank === last,
          run: go(c),
        })),
        { align: "end" }
      );
    });
    on(el.querySelector(".pt-more"), "click", (e) => openMore(e.currentTarget));
  };
  const openMore = (at) => {
    const { buttons } = actions(),
      others = buttons.filter((b) => powerRank(b.text) < 0),
      items = [],
      danger = [];
    const ico = (t) =>
      (MORE.find(([, r]) => r.test(t)) ?? ["ph:arrow-square-out"])[0];
    const entry = (c) => ({
      icon: ico(c.text),
      label: sentence(stockLabel(c)),
      off: c.disabled,
      run: c.isMenuItem ? runItem(c) : run(c),
    });
    for (const b of others) {
      const what = strip(b.text);
      if (b.isXType("pveConsoleButton")) {
        const shell = kind === "node";
        items.push({
          icon: "ph:arrow-square-out",
          label: say(
            shell ? "Open shell in new window" : "Open console in new window",
            what
          ),
          off: b.disabled,
          run: run(b),
        });
        for (const i of children(b)) {
          if (!i.disabled) {
            items.push({
              icon: "ph:terminal-window",
              label: say(`Open with ${strip(i.text)}`, strip(i.text)),
              run: runItem(i),
            });
          }
        }
      } else if (b.isXType("proxmoxHelpButton")) {
        continue;
      } else if (
        children(b).length &&
        !b.handler &&
        /bulk/i.test(b.iconCls + b.text)
      ) {
        items.push({
          icon: "ph:list-checks",
          label: sentence(what),
          run: () => openMenu(at, children(b).map(entry), { align: "end" }),
        });
      } else if (children(b).length) {
        children(b).forEach((i) =>
          (/trash/.test(i.iconCls) ? danger : items).push({
            ...entry(i),
            danger: /trash/.test(i.iconCls),
          })
        );
      } else {
        items.push(entry(b));
      }
    }
    const tags = stockBar.down("pveTagEditContainer");
    if (tags) {
      items.push({
        icon: "ph:tag",
        label: say("Edit tags", gettext("Tags")),
        run: () => editTags(tags),
      });
    }
    const help = panel.helpButton;
    if (help?.onlineHelp !== undefined) {
      items.push("-", {
        icon: "ph:book-open",
        label: say("Help for this page", gettext("Help")),
        run: run(help),
      });
    }
    openMenu(at, [...items, ...(danger.length ? ["-", ...danger] : [])], {
      align: "end",
    });
  };

  whenRendered(bar, () => {
    drawActions();
    draw();
    let width = 0;
    const ro = new ResizeObserver(([e]) => {
      if (Math.abs(e.contentRect.width - width) > 1) {
        width = e.contentRect.width;
        draw();
      }
    });
    ro.observe(bar.el.dom);
    panel.on("destroy", () => ro.disconnect());
    list.on("selectionchange", () => {
      if (!panel.destroyed && !panel.destroying) {
        select();
      }
    });
    const timer = Ext.TaskManager.start({
      interval: 500,
      run: () => {
        if (panel.destroyed) {
          return false;
        }
        attempt("actions", drawActions);
      },
    });
    panel.on("destroy", () => Ext.TaskManager.stop(timer));
  });
}
