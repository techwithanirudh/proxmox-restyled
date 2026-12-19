const open = new Set(),
  watching = new Set();
export const asking = (since) =>
  performance.now() - since < 60 ||
  [...open].some((r) => r.at >= since - 50 && r.at <= since + 1200);
export const whenAnswered = (page, fn) => {
  watching.add(fn);
  page.on("destroy", () => watching.delete(fn));
};

export function installLoading() {
  const of = new WeakMap(),
    done = (_, __, o) =>
      setTimeout(() => {
        open.delete(of.get(o));
        watching.forEach((fn) => fn());
      }, 0); // after Proxmox has used the answer
  Ext.Ajax.on({
    beforerequest: (_, o) => {
      const r = { at: performance.now() };
      of.set(o, r);
      open.add(r);
      setTimeout(() => open.delete(r), 10_000);
    },
    requestcomplete: done,
    requestexception: done,
  });
  const waits = (t) =>
    /^x-mask-loading$/.test(t) ||
    /^(Loading|Please wait)/.test(t) ||
    t === gettext("Loading...") ||
    t === gettext("Please wait...");
  const mark = (dom, text) => {
    if (!dom) {
      return;
    }
    dom.classList.add("pt-load");
    dom.classList.toggle("pt-bare", !text || waits(text));
    dom.parentElement?.classList.add("pt-masked");
  };
  // A class, because a :has() that looks for the mask makes the browser restyle every cell on each layout.
  const M = Ext.LoadMask.prototype,
    { show } = M;
  M.show = function () {
    const out = show.apply(this, arguments);
    mark(this.el?.dom, this.msg);
    return out;
  };
  // One table can have two masks, so hiding one must not end the other.
  const settle = (dom) =>
    dom?.classList.toggle(
      "pt-masked",
      [...dom.children].some(
        (e) => e.classList.contains("pt-load") && e.style.display !== "none"
      )
    );
  for (const name of ["hide", "onDestroy"]) {
    const stock = M[name];
    M[name] = function () {
      const parent = this.el?.dom?.parentElement,
        out = stock.apply(this, arguments);
      settle(parent);
      return out;
    };
  }
  const E = Ext.dom.Element.prototype,
    { mask, unmask } = E;
  E.unmask = function () {
    const out = unmask.apply(this, arguments);
    settle(this.dom);
    return out;
  };
  E.mask = function (msg, cls) {
    const out = mask.apply(this, arguments);
    if (
      typeof msg === "string" &&
      (waits(msg) || [].concat(cls ?? []).some(waits))
    ) {
      mark(
        [...this.dom.children].findLast((e) => e.classList.contains("x-mask")),
        msg
      );
    }
    return out;
  };
}
