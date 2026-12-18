/* Proxmox masks a page the moment it asks for data, and centres the message before the page has its size.
   Waiting masks get a class here; the styles centre a spinner in them and hold it back until the wait is noticeable. */

/* A page asks for its data in the moment it opens. Until those requests are answered, an empty table only means "not yet". */
const open = new Set(),
  watching = new Set(); // requests on their way, as start times; pages waiting for an answer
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
  };
  const M = Ext.LoadMask.prototype,
    { show } = M;
  M.show = function () {
    const out = show.apply(this, arguments);
    mark(this.el?.dom, this.msg);
    return out;
  };
  const E = Ext.dom.Element.prototype,
    { mask } = E;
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
