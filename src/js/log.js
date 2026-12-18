import { slider } from "./tabs.js";
import { attempt, block, esc, icon, on, whenRendered } from "./dom.js";
import { say } from "./strings.js";

/** System log: same request and paging, set in columns instead of one run of text. The stock filters live in the bar. */
export function mountLog(page, name, plain) {
  page.addCls("pt-log"); if (plain) page.addCls("pt-log-plain"); const ctl = page.getController(), vm = page.getViewModel();
  page.lineHeight = 24; // Proxmox works out which lines to load from this
  const row = (time, who, text, bad) => `<div class="row${bad ? " bad" : ""}"><span>${esc(time)}</span><span title="${esc(who)}">${esc(who)}</span><span>${esc(text)}</span></div>`;
  const parse = (line) => { const m = line.match(/^(\w{3} +\d+ [\d:]+) \S+ ([^:]+?): (.*)$/s); return m ? row(m[1].replace(/ {2,}/, " 0"), m[2], m[3], /error|fail|critical|panic/i.test(m[3])) : `<div class="row only"><span>${esc(line)}</span></div>`; };
  const stock = ctl.processData;
  if (!plain) ctl.processData = function (lines) {
    if (!lines.length || typeof lines[0] !== "object") { const copy = [...lines], newend = copy.shift(), newstart = copy.pop(); return { html: copy.map(parse).join(""), num: copy.length, newstart, newend }; }
    const out = stock.call(this, lines), date = (e) => Ext.Date.format(new Date(e.t / 1000), "M d H:i:s");
    out.html = lines.filter((e) => e.ty === undefined || e.ty === "reboot" || e.msg !== undefined).map((e) => (e.ty === "reboot" ? `<div class="row only"><span>${esc(e.t ? `${date(e)} ` : "")}Reboot</span></div>` : row(date(e), `${e.id ?? ""}${e.pid !== undefined ? `[${e.pid}]` : ""}`, e.msg ?? "", (e.p ?? 6) <= 3))).join("");
    return out;
  };
  const bars = page.getDockedItems("toolbar"); bars.forEach((b) => b.addCls("pt-log-stock"));
  const bar = block("pt-logbar", `<h2>${esc(name)}</h2><button type="button" class="pt-btn square" ${plain ? "hidden " : ""}aria-label="${say("More filters", "Filter")}" title="${say("More filters", "Filter")}">${icon("ph:sliders-horizontal", 14)}</button><label class="pt-input"${plain ? " hidden" : ""}>${icon("ph:magnifying-glass", 18)}<input type="text" placeholder="${say("Filter", gettext("Search"))}" aria-label="${say("Filter", gettext("Search"))}"></label><div class="pt-tabs" role="tablist"${vm.get("hide_timespan") ? " hidden" : ""}><i class="ind"></i><button type="button" class="pt-tab" role="tab" data-live="1">Live</button><button type="button" class="pt-tab" role="tab">${say("Time span", gettext("Select Timespan"))}</button></div>`, { dock: "top", height: 72 });
  page.insertDocked(0, bar); bars.forEach((b) => { b.getBind?.()?.hidden?.destroy(); b.hide(); if (plain) b.on("show", () => b.setHidden(!!vm.get("livemode"))); });
  whenRendered(bar, () => attempt("log bar", () => {
    const el = bar.el.dom, input = el.querySelector("input"), tabs = [...el.querySelectorAll(".pt-tab")]; slider(el.querySelector(".pt-tabs"));
    const mark = () => { const live = !!vm.get("livemode"); tabs.forEach((t) => t.setAttribute("aria-selected", String(!!t.dataset.live === live))); };
    const extra = () => { const need = !vm.get("livemode") || page.ptFilters; bars.forEach((b) => b.setHidden(!need)); };
    tabs.forEach((t) => on(t, "click", () => { if (t.dataset.live) ctl.onLiveMode(); else ctl.onTimespan(); mark(); extra(); }));
    on(el.querySelector(".square"), "click", () => { page.ptFilters = !page.ptFilters; extra(); });
    on(input, "input", () => { const v = input.value.toLowerCase(); page.ptFind = v; apply(); });
    const body = () => page.lookup?.("content")?.el?.dom ?? page.body.dom, apply = () => { const v = page.ptFind; body().querySelectorAll(".row").forEach((r) => (r.hidden = !!v && !r.textContent.toLowerCase().includes(v))); };
    if (plain) return mark();
    const content = ctl.lookup("content"), update = content.update; content.update = function (html) { update.call(this, String(html).replace(/<br>/g, "")); if (page.ptFind) apply(); };
    mark();
  }));
}
