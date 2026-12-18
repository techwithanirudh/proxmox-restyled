import { attempt, whenRendered } from "./dom.js";

/** Kumo's tabs: one raised plate that slides to the selected tab. It follows aria-selected, so nobody has to tell it about changes. */
export function slider(bar) {
  let ind = bar.querySelector(":scope > .ind");
  if (!ind) {
    ind = Object.assign(document.createElement("i"), { className: "ind" });
    bar.prepend(ind);
  }
  let shown = false;
  const place = (jump) => {
    const tab = [...bar.children].find(
      (e) => e.getAttribute("aria-selected") === "true" && e.offsetWidth
    );
    if (!tab) {
      ind.style.opacity = 0;
      shown = false;
      return;
    }
    ind.style.transition = jump || !shown ? "none" : "";
    shown = true;
    Object.assign(ind.style, {
      opacity: 1,
      width: `${tab.getBoundingClientRect().width}px`,
      transform: `translateX(${tab.offsetLeft}px)`,
    });
  };
  new MutationObserver(() => place()).observe(bar, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["aria-selected"],
  });
  new ResizeObserver(() => place(true)).observe(bar);
  return place;
}

/** Proxmox's own tab panels, in pages and dialogs. */
export function installTabs() {
  const p = Ext.tab.Bar.prototype,
    init = p.initComponent;
  p.initComponent = function () {
    init.apply(this, arguments);
    whenRendered(this, () =>
      attempt("tab bar", () => {
        const row = this.el.dom.querySelector(".x-box-target");
        if (row) {
          slider(row);
        }
      })
    );
  };
}
