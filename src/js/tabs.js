import { attempt, whenRendered } from "./dom.js";

/** Arrow keys move between the tabs, as they do in Proxmox's own tab bars. */
function arrows(bar) {
  bar.addEventListener("keydown", (e) => {
    const tabs = [...bar.querySelectorAll(".pt-tab")],
      at = tabs.indexOf(document.activeElement),
      to = {
        ArrowLeft: at - 1,
        ArrowRight: at + 1,
        Home: 0,
        End: tabs.length - 1,
      }[e.key];
    if (at === -1 || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    if (e.key === "ArrowDown" && tabs[at].ariaHasPopup) {
      e.preventDefault();
      tabs[at].click();
    } else if (to !== undefined) {
      e.preventDefault();
      const tab = tabs.at(to % tabs.length);
      tab.focus();
      if (!tab.ariaHasPopup) {
        tab.click();
      }
    }
  });
}

export function slider(bar) {
  const ours = bar.classList.contains("pt-tabs");
  if (ours) {
    arrows(bar);
  }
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
    if (ours) {
      const tabs = bar.querySelectorAll(".pt-tab");
      tabs.forEach((e) => (e.tabIndex = e === (tab ?? tabs[0]) ? 0 : -1));
    }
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
