import {
  attempt,
  block,
  esc,
  icon,
  on,
  strip,
  tip,
  whenRendered,
} from "./dom.js";
import { labelFields } from "./fields.js";
import { clearSkeleton, logSkeleton } from "./skeleton.js";
import { say } from "./strings.js";
import { slider } from "./tabs.js";

const STOCK_EMPTY = "nothing logged or no timespan selected";

export function mountLog(page, name, plain) {
  page.addCls("pt-log");
  if (plain) {
    page.addCls("pt-log-plain");
  }
  const ctl = page.getController(),
    vm = page.getViewModel();
  page.lineHeight = 24; // Proxmox works out which lines to load from this
  if (!vm.get("submitFormat")) {
    vm.set("submitFormat", "Y-m-d"); // the Ceph log windows have none, so choosing dates throws
  }
  const row = (time, who, text, bad) =>
    `<div class="row${bad ? " bad" : ""}"><span>${esc(time)}</span><span ${tip(who)}>${esc(who)}</span><span>${esc(text)}</span></div>`;
  const parse = (line) => {
    const m = line.match(/^(\w{3} +\d+ [\d:]+) \S+ ([^:]+?): (.*)$/s);
    return m
      ? row(
          m[1].replace(/ {2,}/, " 0"),
          m[2],
          m[3],
          /error|fail|critical|panic/i.test(m[3])
        )
      : `<div class="row only"><span>${esc(line)}</span></div>`;
  };
  const stock = ctl.processData;
  if (!plain) {
    ctl.processData = function (lines) {
      if (!lines.length || typeof lines[0] !== "object") {
        const copy = [...lines],
          newend = copy.shift(),
          newstart = copy.pop();
        return {
          html: copy.map(parse).join(""),
          num: copy.length,
          newstart,
          newend,
        };
      }
      const out = stock.call(this, lines),
        date = (e) => Ext.Date.format(new Date(e.t / 1000), "M d H:i:s");
      out.html = lines
        .filter(
          (e) => e.ty === undefined || e.ty === "reboot" || e.msg !== undefined
        )
        .map((e) =>
          e.ty === "reboot"
            ? `<div class="row only"><span>${esc(e.t ? `${date(e)} ` : "")}Reboot</span></div>`
            : row(
                date(e),
                `${e.id ?? ""}${e.pid === undefined ? "" : `[${e.pid}]`}`,
                e.msg ?? "",
                (e.p ?? 6) <= 3
              )
        )
        .join("");
      return out;
    };
  }
  if (plain && !name && !page.log_select_timespan) {
    return whenRendered(page, () =>
      attempt("log", () => plainStates(page, ctl, ctl.lookup("content")))
    );
  }
  const bars = page.getDockedItems("toolbar"),
    dates = bars[0],
    rest = bars.slice(1);
  dates.query("segmentedbutton,tbfill,button[enableToggle]").forEach((c) => {
    c.getBind?.()?.hidden?.destroy();
    c.hide();
  });
  const bar = block(
    "pt-logbar",
    `${name ? `<h2>${esc(name)}</h2>` : ""}<button type="button" class="pt-btn square" ${plain ? "hidden " : ""}aria-label="${say("More filters", "Filter")}" ${tip(say("More filters", "Filter"))}>${icon("ph:sliders-horizontal", 14)}</button><label class="pt-input"${plain ? " hidden" : ""}>${icon("ph:magnifying-glass", 18)}<input type="text" placeholder="${say("Filter", gettext("Search"))}" aria-label="${say("Filter", gettext("Search"))}"></label><div class="pt-tabs" role="tablist"${vm.get("hide_timespan") ? " hidden" : ""}><i class="ind"></i><button type="button" class="pt-tab" role="tab" data-live="1">Live</button><button type="button" class="pt-tab" role="tab" aria-haspopup="dialog">${say("Time span", gettext("Select Timespan"))}</button></div>`,
    { dock: "top", height: name ? 72 : 50 }
  );
  if (!name) {
    bar.addCls("pt-logbar-window");
  }
  page.insertDocked(0, bar);
  bars.forEach((b) => {
    b.getBind?.()?.hidden?.destroy();
    b.overlay = true;
    b.addCls("pt-pop");
    b.hide();
    attempt("log filters", () => labelFields(b));
  });
  whenRendered(bar, () =>
    attempt("log bar", () => {
      const el = bar.el.dom,
        input = el.querySelector("input"),
        tabs = [...el.querySelectorAll(".pt-tab")];
      slider(el.querySelector(".pt-tabs"));
      const [live, span] = tabs,
        more = el.querySelector(".square"),
        days = dates.query("datefield"),
        idle = span.textContent;
      const day = (f) => Ext.Date.format(f.getValue(), "M j"),
        range = () =>
          days.length === 2 && days.every((f) => f.getValue())
            ? [...new Set(days.map(day))].join(" – ")
            : idle;
      const mark = () => {
        const now = !!vm.get("livemode");
        live.setAttribute("aria-selected", String(now));
        span.setAttribute("aria-selected", String(!now));
        span.innerHTML = now
          ? esc(idle)
          : `${esc(range())}${icon("ph:caret-down", 12, "dim")}`;
      };
      const pick = popover(dates, span, mark),
        filters = rest[0] && popover(rest[0], more);
      on(live, "click", () => {
        ctl.onLiveMode();
        mark();
      });
      on(span, "click", () => {
        if (vm.get("livemode")) {
          ctl.onTimespan();
          mark();
        }
        pick();
      });
      dates
        .query("button")
        .filter((b) => !b.hidden)
        .forEach((b) => {
          b.addCls("pt-dlg-primary");
          b.on("click", () => {
            pick(false);
            mark();
          });
        });
      if (filters) {
        on(more, "click", () => filters());
        const count = () => {
          const n = rest[0]
            .query("field")
            .filter(
              (f) =>
                f.getValue() &&
                f.getValue() !== "__all__" &&
                f.getValue() !== page.unit
            ).length;
          more.classList.toggle("on", n > 0);
          more.dataset.n = n || "";
        };
        rest[0].query("field").forEach((f) => f.on("change", count));
        count();
      } else {
        more.hidden = true;
      }
      on(input, "input", () => {
        const v = input.value.toLowerCase();
        page.ptFind = v;
        apply();
      });
      const body = () => page.lookup?.("content")?.el?.dom ?? page.body.dom,
        apply = () => {
          const v = page.ptFind;
          body()
            .querySelectorAll(".row")
            .forEach(
              (r) =>
                (r.hidden = !!v && !r.textContent.toLowerCase().includes(v))
            );
          page.ptNote?.();
        };
      const content = ctl.lookup("content"),
        { update } = content;
      if (plain) {
        plainStates(page, ctl, content);
        return mark();
      }
      const note = states(page, ctl, vm, body);
      content.update = function (html) {
        update.call(
          this,
          html === STOCK_EMPTY ? "" : String(html).replaceAll("<br>", "")
        );
        if (page.ptFind) {
          apply();
        }
        note();
      };
      mark();
    })
  );
}

const LATE = "Proxmox didn’t answer in time. Trying again…";
const refused = (msg) =>
  say(`This didn’t load. ${strip(msg)}`, `${gettext("Error")}: ${strip(msg)}`);

function plainStates(page, ctl, content) {
  let filled = false;
  const { update } = content,
    box = page.body.dom,
    show = (note) => {
      box.dataset.note = note;
      clearSkeleton(box);
    };
  content.update = function (html) {
    const none = html === "no content" || (!html && ctl.running);
    update.call(this, none ? "" : html);
    filled = Boolean(html) && !none;
    show(none ? say("Nothing logged", gettext("No Data available")) : "");
    if (!(html || none)) {
      logSkeleton(box);
    }
  };
  page.mon(Ext.Ajax, "requestexception", (c, r, o) => {
    if (String(o.url).endsWith(page.url) && !filled) {
      show(say(LATE, gettext("Connection error")));
    }
  });
  page.ptFail = (msg) => {
    if (msg && !(filled || box.dataset.note)) {
      show(refused(msg));
    }
  };
  logSkeleton(box);
}

function states(page, ctl, vm, body) {
  let failed = false,
    reason = "",
    answered = false;
  const note = (page.ptNote = () => {
    if (page.destroyed || !page.rendered) {
      return;
    }
    const rows = body().querySelectorAll(".row"),
      live = vm.get("livemode");
    const text = rows.length
      ? page.ptFind && [...rows].every((r) => r.hidden)
        ? say("No lines match", gettext("No matches found"))
        : ""
      : failed
        ? reason || say(LATE, gettext("Connection error"))
        : live || ctl.running
          ? answered
            ? say("Nothing logged", gettext("No Data available"))
            : "wait"
          : say(
              "Choose the dates, then press Update",
              gettext("Select Timespan")
            );
    const box = page.body.dom;
    box.dataset.note = text === "wait" ? "" : text;
    if (text === "wait") {
      logSkeleton(box);
    } else {
      clearSkeleton(box);
    }
  });
  const view = ctl.updateView,
    filter = ctl.onFilterChange;
  ctl.updateView = function (lines, ...rest) {
    const reply = ctl.running;
    answered = !!reply;
    if (reply) {
      failed = false;
    }
    view.call(this, lines, ...rest);
    note();
  };
  ctl.onFilterChange = function (...args) {
    answered = false;
    filter.apply(this, args);
    note();
  };
  page.mon(Ext.Ajax, "requestexception", (c, r, o) => {
    if (o.url === page.url || String(o.url).endsWith(page.url)) {
      failed = true;
      reason = "";
      note();
    }
  });
  page.ptFail = (msg) => {
    if (msg && !failed) {
      failed = true;
      reason = refused(msg);
      note();
    }
  };
  whenRendered(page, note);
  return note;
}

function popover(panel, anchor, closed) {
  const away = (e) => {
    if (
      !panel.el?.dom.contains(e.target) &&
      !anchor.contains(e.target) &&
      !e.target.closest?.(".x-layer:not(.x-window)")
    ) {
      toggle(false);
    }
  };
  const key = (e) => {
    if (e.key !== "Escape" || panel.query("[isExpanded]").length) {
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    toggle(false);
    anchor.focus();
  };
  const toggle = (open = panel.hidden) => {
    if (open === !panel.hidden) {
      return;
    }
    panel.query("pickerfield").forEach((f) => f.collapse());
    panel.setHidden(!open);
    anchor.setAttribute("aria-expanded", String(open));
    anchor.classList.toggle("open", open);
    removeEventListener("pointerdown", away, true);
    removeEventListener("keydown", key, true);
    if (open) {
      addEventListener("pointerdown", away, true);
      addEventListener("keydown", key, true);
      if (document.documentElement.classList.contains("pt-keys")) {
        setTimeout(() => panel.down("field")?.focus(), 50);
      }
    } else {
      closed?.();
    }
  };
  anchor.setAttribute("aria-expanded", "false");
  panel.on("destroy", () => {
    removeEventListener("pointerdown", away, true);
    removeEventListener("keydown", key, true);
  });
  return toggle;
}
