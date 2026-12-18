/* Runs inside Proxmox: finds what can be pressed and watches the network. Nothing that changes the server gets through unless `free` is set. */
(opts) => {
  const C = (window.CR = {
      blocked: [],
      opened: [],
      net: { delay: 0, fail: false, free: opts.free },
    }),
    w = (C.w = (ms) => new Promise((r) => setTimeout(r, ms))),
    q = (C.q = (s, r) => Ext.ComponentQuery.query(s, r));
  window.open = (u) => {
    C.opened.push(String(u));
    return { focus() {}, close() {}, location: {} };
  };
  const ce = console.error;
  console.error = (...a) => {
    (window.__errs ??= []).push(
      "console: " +
        a
          .map((x) => x?.stack || String(x))
          .join(" ")
          .slice(0, 400)
    );
    ce(...a);
  };
  addEventListener("unhandledrejection", (e) => {
    const t = String(e.reason?.stack || e.reason?.message || e.reason);
    if (e.reason && !/^\[object|failed|Promise/.test(t))
      (window.__errs ??= []).push("promise: " + t.slice(0, 400));
  });
  const P = Ext.data.Connection.prototype,
    req = P.request;
  let busy = 0;
  P.request = function (o) {
    const method = (o.method || (o.params ? "POST" : "GET")).toUpperCase(),
      o2 = { ...o };
    if (
      method !== "GET" &&
      !C.net.free &&
      !/access\/ticket|vncticket|termproxy|vncproxy/.test(o.url)
    ) {
      C.blocked.push(`${method} ${o.url.replace(/^\/api2\/\w+/, "")}`);
      Object.assign(o2, {
        url: "/api2/extjs/blocked-by-test",
        method: "GET",
        params: {},
        jsonData: undefined,
      });
    }
    if (C.net.fail && method === "GET")
      Object.assign(o2, { url: "/api2/extjs/failed-by-test" });
    if (!C.net.delay) return req.call(this, o2);
    setTimeout(() => req.call(this, o2), C.net.delay);
    return { abort() {} };
  };
  const xo = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...r) {
    if (
      !/^get$/i.test(method) &&
      !C.net.free &&
      !/access\/ticket|vncticket|termproxy|vncproxy/.test(url)
    ) {
      C.blocked.push(`raw ${method} ${url}`);
      method = "GET";
      url = "/api2/extjs/blocked-by-test";
    }
    return xo.call(this, method, url, ...r);
  };
  const open = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    busy++;
    this.addEventListener("loadend", () => busy--);
    return open.apply(this, arguments);
  };
  // every Proxmox class that gets built, for coverage.py
  C.classes = new Set();
  const cp = Ext.Component.prototype,
    ic = cp.initComponent;
  cp.initComponent = function () {
    for (
      let k = this.self;
      k && k.$className && /^(PVE|Proxmox|pve|proxmox)/.test(k.$className);
      k = k.superclass?.self
    )
      C.classes.add(k.$className);
    return ic.apply(this, arguments);
  };
  const shown = (C.shown = (e) =>
    e &&
    e.offsetWidth > 0 &&
    e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }));
  C.settle = async (max = 4000) => {
    const t = Date.now();
    await w(180);
    while (
      Date.now() - t < max &&
      (busy > 0 ||
        [...document.querySelectorAll(".x-mask.pt-load")].some(shown))
    )
      await w(80);
    await w(260);
  };
  C.wins = () =>
    q("window")
      .filter((x) => x.isVisible() && x.rendered && !x.hasCls("install-mask"))
      .sort((a, b) => (a.el.getZIndex() || 0) - (b.el.getZIndex() || 0));
  C.win = () => C.wins().at(-1);
  C.menus = () =>
    [...document.querySelectorAll(".pt-menu, .x-menu")].filter(shown);
  C.shut = async () => {
    Ext.menu.Manager?.hideAll?.();
    document
      .querySelectorAll(".pt-menu")
      .forEach((e) =>
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
        )
      );
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    document.body.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true })
    );
    for (const x of C.wins().reverse()) {
      try {
        x === Ext.Msg ? x.hide() : x.destroy();
      } catch (e) {
        window.__errs.push("closing: " + e.stack);
      }
    }
    q("field").forEach((f) => f.isExpanded && f.collapse?.());
    await w(120);
  };
  C.tree = () => {
    const t = q("pveResourceTree")[0],
      o = [];
    t.getStore()
      .getRoot()
      .cascade((r) => {
        o.push([r.data.id, r.data.type, r.data.status]);
      });
    return o;
  };
  C.tabs = () => {
    const o = [];
    q("treelist#menu")
      .pop()
      .getStore()
      .getRoot()
      .cascadeBy((x) => {
        x.data.id && x.data.id !== "root" && o.push(x.data.id);
      });
    return o;
  };
  C.go = async (rid, tab, quick) => {
    const t = q("pveResourceTree")[0];
    let n;
    t.getStore()
      .getRoot()
      .cascade((r) => {
        if (r.data.id === rid) n = r;
      });
    if (!n) throw Error("no " + rid);
    if (t.getSelection()[0] !== n) {
      t.getSelectionModel().select(n);
      if (!tab) return;
      await w(700);
    }
    if (!tab) return;
    const k = q("treelist#menu").pop(),
      r = k.getStore().getRoot().findChild("id", tab, true);
    if (!r) throw Error("no tab " + tab);
    k.setSelection(r);
    if (!quick) await C.settle();
  };
  const body = () =>
    C.shell
      ? document.body
      : (document.querySelector("#content") ?? q("#content")[0]?.el.dom);
  const label = (e) =>
    (
      e.getAttribute("aria-label") ||
      e.innerText ||
      e.dataset.qtip ||
      e.title ||
      ""
    )
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 60);
  const skip = /^(Log ?out|Last (hour|day|week|month|year)|Hour|Day)$/;
  C.controls = (scope) => {
    const root = scope ?? body(),
      o = [];
    const tabs = root.querySelector(".pt-tabs");
    for (const e of root.querySelectorAll(
      "button, a.x-btn, [role=button], .x-action-col-icon"
    )) {
      if (
        !shown(e) ||
        tabs?.contains(e) ||
        e.closest(".x-window") !== (scope?.closest?.(".x-window") ?? null) ||
        e.closest(".x-hidden-offsets")
      )
        continue;
      if (
        e.parentElement.closest("a.x-btn, button") ||
        (C.shell && !scope && q("#content")[0].el.dom.contains(e))
      )
        continue;
      const dis =
        e.matches(
          ".x-btn-disabled, .x-item-disabled, [disabled], [aria-disabled=true], .x-action-col-disabled"
        ) || !!e.closest(".x-item-disabled");
      const t =
        label(e) ||
        (e.className.match(/(fa-[\w-]+|pt-i-[\w-]+)/) || [""])[0] ||
        "icon";
      if (!skip.test(t))
        o.push({
          e,
          t,
          dis,
          head: e.matches(".pt-power, .pt-start, .pt-more"),
        });
    }
    const count = {};
    return o.map((x) => ({ ...x, n: (count[x.t] = (count[x.t] ?? -1) + 1) }));
  };
  C.list = () =>
    C.controls().map(({ t, n, dis, head }) => ({ t, n, dis, head }));
  C.find = (t, n = 0) => {
    const c = C.controls().find((x) => x.t === t && x.n === n);
    if (!c) return null;
    c.e.scrollIntoView({ block: "nearest" });
    const r = c.e.getBoundingClientRect();
    return {
      x: r.left + Math.min(r.width / 2, 60),
      y: r.top + r.height / 2,
      dis: c.dis,
    };
  };
  C.items = () => {
    const m = C.menus().at(-1);
    if (!m) return [];
    return [
      ...m.querySelectorAll(
        ".pt-menu-item, .x-menu-item:not(.x-menu-item-separator)"
      ),
    ]
      .filter(shown)
      .map((e) => ({
        t: label(e),
        dis: e.matches(".off, .x-menu-item-disabled, [aria-disabled=true]"),
      }))
      .filter((x) => x.t);
  };
  C.item = (t) => {
    for (const m of C.menus().reverse()) {
      const e = [...m.querySelectorAll(".pt-menu-item, .x-menu-item")].find(
        (x) => shown(x) && label(x) === t
      );
      if (e) {
        const r = e.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }
    }
    return null;
  };
  C.grids = () =>
    q("tablepanel").filter(
      (g) =>
        g.isVisible(true) &&
        body()?.contains(g.el.dom) &&
        !g.up("window") &&
        !g.lockedGrid
    );
  C.rows = () =>
    C.grids().map((g) => ({
      n: g.getStore().getCount(),
      prop:
        /propertygrid|ObjectGrid|pendingobject|HardwareView|RessourceView|Options/i.test(
          g.xtype + g.$className + (g.superclass?.$className ?? "")
        ) || !!g.isXType?.("proxmoxObjectGrid"),
      xt: g.xtype,
    }));
  C.pick = async (g, i) => {
    const grid = C.grids()[g];
    if (!grid) return null;
    const rec = grid.getStore().getAt(i);
    if (!rec) return null;
    try {
      grid.getSelectionModel().select(rec);
    } catch (e) {
      return null;
    }
    grid.getView().focusRow?.(rec);
    await w(350);
    return String(
      rec.data.key ?? rec.data.text ?? rec.data.name ?? rec.id
    ).slice(0, 40);
  };
  C.unpick = () =>
    C.grids().forEach((g) => {
      try {
        g.getSelectionModel().deselectAll();
      } catch {}
    });
  // right click: one of each kind in the sidebar, and the first row of each table
  C.spots = () => {
    const t = q("pveResourceTree")[0],
      o = [],
      had = new Set();
    if (C.shell)
      t.getStore()
        .getRoot()
        .cascade((r) => {
          const k = r.data.type + r.data.status + (r.data.template ? "t" : "");
          if (!had.has(k)) {
            had.add(k);
            o.push({ tree: r.data.id, t: `right click ${r.data.id}` });
          }
        });
    else
      C.grids().forEach(
        (g, i) =>
          g.getStore().getCount() && o.push({ grid: i, t: "right click row" })
      );
    return o;
  };
  C.spot = async (s) => {
    let n;
    if (s.tree !== undefined) {
      const t = q("pveResourceTree")[0];
      let r;
      t.getStore()
        .getRoot()
        .cascade((x) => {
          if (x.data.id === s.tree) r = x;
        });
      r.parentNode?.bubble((x) => x.expand());
      await w(150);
      n = t.getView().getNode(r);
    } else n = C.grids()[s.grid]?.getView().getNode(0);
    if (!n) return null;
    n.scrollIntoView({ block: "nearest" });
    const r = n.getBoundingClientRect();
    return { x: r.left + 90, y: r.top + r.height / 2 };
  };
  // everything inside one dialog
  C.dialog = async (audit, deep) => {
    const x = C.win(),
      notes = [];
    if (!x) return null;
    const look = async (at) => {
      await w(140);
      const found = audit();
      if (found.length) notes.push({ at, found });
    };
    const name = (f) =>
      String(f.fieldLabel || f.boxLabel || f.name || f.itemId || f.xtype)
        .replace(/<[^>]+>/g, "")
        .slice(0, 40);
    if (!deep || x === Ext.Msg) return { title: String(x.title), notes };
    const t0 = Date.now(),
      late = () => Date.now() - t0 > 22000;
    let skipped = false;
    const adv = x
      .query("checkbox")
      .find(
        (c) => c.hasCls("pt-dlg-adv") || /advanced/i.test(c.boxLabel || "")
      );
    if (adv?.isVisible(true)) {
      adv.setValue(true);
      await look("advanced on");
    }
    for (const tp of x.query("tabpanel")) {
      if (!tp.isVisible(true)) continue;
      const first = tp.getActiveTab();
      for (const c of tp.items.items.filter(
        (i) => !i.isDisabled?.() && !i.tab?.hidden
      )) {
        if (
          c === first ||
          x.isXType?.("pveWizard") ||
          x.down("#wizcontent") === tp
        )
          continue;
        tp.setActiveTab(c);
        await C.settle(1500);
        await look("tab " + c.title);
      }
      if (x.down("#wizcontent") !== tp && !tp.destroyed) tp.setActiveTab(first);
    }
    for (const f of x.query("field")) {
      if (late()) {
        skipped = true;
        break;
      }
      if (f.destroyed || !f.isVisible(true) || f.isDisabled() || f.readOnly)
        continue;
      if (f.isXType("combobox") || f.isXType("pickerfield")) {
        try {
          f.expand();
        } catch (e) {
          window.__errs.push(`expand ${name(f)}: ${e.stack}`);
        }
        await w(220);
        await look("open " + name(f));
        f.collapse?.();
        const s =
          f.isXType("combobox") &&
          !f.multiSelect &&
          f.store &&
          !f.store.isEmptyStore
            ? f.store
            : null;
        if (
          s &&
          s.getCount() > 1 &&
          s.getCount() <= 14 &&
          !f.isXType("pveNodeSelector")
        ) {
          const was = f.getValue();
          for (const r of s.getRange()) {
            if (late() || f.destroyed) break;
            const v = r.get(f.valueField);
            if (v === was) continue;
            try {
              f.setValue(v);
            } catch (e) {
              window.__errs.push(`set ${name(f)}=${v}: ${e.stack}`);
            }
            await look(`${name(f)} = ${v}`);
          }
          if (!f.destroyed) f.setValue(was);
          await w(120);
        }
      } else if (f.isXType("checkbox") && f !== adv) {
        const was = f.getValue();
        f.setValue(!was);
        await look(`${name(f)} ${was ? "off" : "on"}`);
        if (!f.destroyed && !f.isXType("radiofield")) f.setValue(was);
      }
    }
    return { title: String(x.title), notes, skipped };
  };
  C.close = () => {
    const x = C.win();
    if (!x) return null;
    const b =
      [...x.el.dom.querySelectorAll("a.x-btn, button")]
        .filter(shown)
        .reverse()
        .find((e) => /^(Cancel|Close|Done|No|OK)$/.test(label(e))) ?? null;
    if (!b) return { none: true };
    const r = b.getBoundingClientRect();
    return {
      x: r.left + r.width / 2,
      y: r.top + r.height / 2,
      n: C.wins().length,
    };
  };
  C.submit = () => {
    const x = C.win();
    const b =
      x &&
      [...x.el.dom.querySelectorAll(".pt-dlg-primary, .pt-dlg-danger")].find(
        shown
      );
    if (!b || b.matches(".x-btn-disabled")) return null;
    const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
};
