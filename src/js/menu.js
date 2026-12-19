import { attempt, esc, icon } from "./dom.js";
import { sentence } from "./strings.js";

export const NEWS =
  '<i class="pt-news" role="img" aria-label="Update available" data-qtip="Update available"></i>';

let close = () => {};
export const closeMenu = () => close();

export function openMenu(
  anchor,
  items,
  { align = "start", side = "bottom", offset = 8, fill = false } = {}
) {
  if (close.anchor === anchor) {
    return close();
  }
  close();
  const clean = items
    .filter(Boolean)
    .filter(
      (it, i, a) =>
        it !== "-" || (i > 0 && i < a.length - 1 && a[i - 1] !== "-")
    );
  const el = document.createElement("div");
  el.className = "pt-menu";
  el.setAttribute("role", "menu");
  el.tabIndex = -1;
  for (const it of clean) {
    if (it === "-") {
      el.append(
        Object.assign(document.createElement("div"), {
          className: "pt-menu-sep",
        })
      );
      continue;
    }
    const row = document.createElement("div");
    row.className = `pt-menu-item${it.danger ? " danger" : ""}${it.off ? " off" : ""}`;
    row.setAttribute("role", "menuitem");
    row.dataset.label = it.label;
    row.tabIndex = -1;
    if (it.off) {
      row.setAttribute("aria-disabled", "true");
    }
    row.innerHTML = `${it.icon ? icon(it.icon) : ""}<span>${esc(it.label)}</span>${it.on ? icon("ph:check", 16, "end") : ""}${it.news ? NEWS : ""}`;
    row.onclick = () => {
      if (it.off) {
        return;
      }
      closeMenu();
      it.run?.();
    };
    row.onpointermove = () => row.focus({ preventScroll: true });
    el.append(row);
  }
  document.body.append(el);
  if (fill) {
    const row = anchor.parentElement,
      pad = getComputedStyle(row);
    el.style.width = `${row.clientWidth - Number.parseFloat(pad.paddingLeft) - Number.parseFloat(pad.paddingRight)}px`;
  }
  const r = anchor.getBoundingClientRect(),
    w = el.offsetWidth,
    h = el.offsetHeight;
  const up =
    side === "top" || (r.bottom + offset + h > innerHeight - 8 && r.top > h);
  el.style.left = `${Math.max(8, Math.min(align === "end" ? r.right - w : r.left, innerWidth - w - 8))}px`;
  el.style.top = `${up ? Math.max(8, r.top - offset - h) : r.bottom + offset}px`;
  el.style.transformOrigin = `${align === "end" ? "right" : "left"} ${up ? "bottom" : "top"}`;
  anchor.setAttribute("aria-expanded", "true");
  anchor.classList.add("open");
  el.focus({ preventScroll: true });

  const rows = () => [...el.querySelectorAll(".pt-menu-item")];
  const key = (e) => {
    const all = rows(),
      at = all.indexOf(document.activeElement),
      go = (i) => {
        all.at(((i % all.length) + all.length) % all.length)?.focus();
        e.preventDefault();
        e.stopPropagation();
      };
    if (e.key === "Escape") {
      close();
      anchor.focus?.();
      e.stopPropagation();
    } else if (e.key === "Tab") {
      close();
    } else if (e.key === "ArrowDown") {
      go(at + 1);
    } else if (e.key === "ArrowUp") {
      go(at === -1 ? -1 : at - 1);
    } else if (e.key === "Home") {
      go(0);
    } else if (e.key === "End") {
      go(-1);
    } else if (e.key === "Enter" || e.key === " ") {
      document.activeElement?.click?.();
      e.preventDefault();
      e.stopPropagation();
    } else if (e.key.length === 1) {
      const i = all.findIndex((x) =>
        x.dataset.label.toLowerCase().startsWith(e.key.toLowerCase())
      );
      if (i !== -1) {
        go(i);
      }
    }
  };
  const away = (e) => {
    if (!el.contains(e.target) && !anchor.contains(e.target)) {
      close();
    }
  };
  el.addEventListener("keydown", key);
  addEventListener("pointerdown", away, true);
  addEventListener("blur", close);
  addEventListener("resize", close);
  close = () => {
    el.remove();
    anchor.removeAttribute("aria-expanded");
    anchor.classList.remove("open");
    removeEventListener("pointerdown", away, true);
    removeEventListener("blur", close);
    removeEventListener("resize", close);
    close = () => {};
  };
  close.anchor = anchor;
}

export function installMenus() {
  const p = Ext.menu.Item.prototype,
    init = p.initComponent,
    set = p.setText,
    plain = (t) => typeof t === "string" && !/[<&]/.test(t);
  p.initComponent = function () {
    attempt("menu", () => {
      if (plain(this.text)) {
        if (/^(Stop|Remove|Destroy|Delete|Wipe Disk)$/.test(this.text)) {
          this.cls = `${this.cls ?? ""} pt-danger`;
        }
        this.text = sentence(this.text);
      }
    });
    return init.apply(this, arguments);
  };
  p.setText = function (t) {
    return set.call(this, plain(t) ? sentence(t) : t);
  };
  const m = Ext.menu.Menu.prototype,
    show = m.beforeShow,
    { showBy } = m;
  m.showBy = function (anchor, at, offset) {
    if (!at?.startsWith("tl-bl")) {
      return showBy.call(this, anchor, at, offset);
    }
    showBy.call(this, anchor, at, offset ?? [0, 8]);
    if (this.el.dom.getBoundingClientRect().right > innerWidth - 8) {
      this.alignTo(anchor, "tr-br?", offset ?? [0, 8]);
    }
    return this;
  };
  m.beforeShow = function () {
    attempt("menu", () => {
      if (!this.maxHeight || this.ptMax) {
        this.ptMax = true;
        this.maxHeight = Ext.getBody().getHeight() - 16;
      }
    });
    return show?.apply(this, arguments);
  };
}
