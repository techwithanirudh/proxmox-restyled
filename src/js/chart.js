import { esc, on } from "./dom.js";
import { say, sentence } from "./strings.js";

const COLORS = ["#4290F0", "#8D58EE", "#50C3B6", "#F5B647"],
  EDGE = 24,
  NS = "http://www.w3.org/2000/svg",
  MIN = 60e3,
  HOUR = 60 * MIN,
  DAY = 24 * HOUR;
const CAPACITY = /^(total|maxmem|memtotal)$/;
const STEPS = [
  MIN,
  2 * MIN,
  5 * MIN,
  10 * MIN,
  15 * MIN,
  30 * MIN,
  HOUR,
  2 * HOUR,
  3 * HOUR,
  6 * HOUR,
  12 * HOUR,
  DAY,
  2 * DAY,
  7 * DAY,
  14 * DAY,
];
const UNITS = ["", "K", "M", "G", "T", "P"];
let uid = 0;

const niceStep = (span) => {
  const raw = span / 5 || 1,
    p = 10 ** Math.floor(Math.log10(raw)),
    f = raw / p;
  return (f < 1.5 ? 1 : f < 2.5 ? 2 : f < 4 ? 3 : f < 7 ? 5 : 10) * p;
};
const short = (v) => String(+v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2));

const ruler = document.createElement("canvas").getContext("2d");
const textWidth = (svg, text) => {
  ruler.font = `12px ${getComputedStyle(svg).fontFamily}`;
  return ruler.measureText(text).width;
};

export function chartCard(chart) {
  const bytes =
      /^bytes/.test(chart.unit) ||
      /net|disk/.test(String(chart.fields[0]?.yField ?? chart.fields[0])),
    base = chart.powerOfTwo || chart.unit === "bytes" ? 1024 : 1000;
  const series = chart.fields
    .map((f, i) => ({
      field: f.yField ?? f,
      name: sentence(f.title ?? chart.fieldTitles?.[i] ?? f),
      index: i,
      off: !!f.hidden,
    }))
    .filter((s) => !CAPACITY.test(s.field) && typeof s.field === "string");
  if (series.length === 1 && /^used/i.test(series[0].name)) {
    series[0].name = say("Used", series[0].name);
  }
  series.forEach(
    (s, i) =>
      (s.color = s.field === "errors" ? "#E5484D" : COLORS[i % COLORS.length])
  );
  const el = document.createElement("section");
  el.className = "pt-card pt-chart";
  el.innerHTML = `<header><h3>${esc(sentence(chart.titleText ?? chart.title))}</h3><div class="legend"></div></header><div class="in"><svg xmlns="${NS}" role="img" aria-label="${esc(sentence(chart.title))}"></svg><div class="tip" hidden></div></div>`;
  const svg = el.querySelector("svg"),
    legend = el.querySelector(".legend"),
    tip = el.querySelector(".tip"),
    id = `pt-g${uid++}`;
  let view = null;

  const scaleOf = (max) => {
    if (!bytes) {
      return [1, chart.unit === "percent" ? "%" : ""];
    }
    let i = 0,
      d = 1;
    while (max / d >= base && i < 5) {
      d *= base;
      i++;
    }
    return [
      d,
      ` ${UNITS[i]}${i && base === 1024 ? "i" : ""}B${/net|disk|reads/.test(series[0].field) && chart.unit !== "bytes" ? "/s" : ""}`,
    ];
  };
  const show = (v, [d, unit]) =>
    v == null || Number.isNaN(v)
      ? "–"
      : unit === "%"
        ? `${v >= 1 ? v.toFixed(1) : short(v)}%`
        : unit
          ? `${(v / d).toFixed(v / d >= 100 ? 0 : 1)}${unit}`
          : short(v / d);

  const draw = () => {
    const W = svg.parentElement.clientWidth - 28,
      H = +el.dataset.h || 190;
    if (W < 80) {
      return;
    }
    const rows = chart
      .getStore()
      .getRange()
      .map((r) => ({
        t: +new Date(r.data.time),
        v: series.map((s) => r.data[s.field]),
      }))
      .filter((r) => r.t)
      .sort((a, b) => a.t - b.t);
    const live = series.filter(
      (s) => !s.off && rows.some((r) => r.v[series.indexOf(s)] != null)
    );
    const max = Math.max(
        0,
        ...live.flatMap((s) => rows.map((r) => r.v[series.indexOf(s)] ?? 0))
      ),
      unit = scaleOf(max),
      [div, suffix] = unit;
    const top = max / div || 1,
      step = niceStep(top),
      ticks = [];
    for (let y = 0; y < top + step * 0.999; y += step) {
      ticks.push(+y.toFixed(6));
    }
    const last = rows.at(-1)?.v ?? [];
    legend.innerHTML = series
      .filter(
        (s) => !rows.length || rows.some((r) => r.v[series.indexOf(s)] != null)
      )
      .map(
        (s) =>
          `<button type="button" data-i="${series.indexOf(s)}" aria-pressed="${!s.off}"><i style="background:${s.color}"></i><span>${esc(s.name)}</span><b>${esc(show(last[series.indexOf(s)], unit))}</b></button>`
      )
      .join("");
    const text = (y) => `${+y.toFixed(4)}${suffix}`,
      widest = Math.max(...ticks.map((y) => textWidth(svg, text(y)))),
      left = Math.ceil(widest) + 16,
      right = W - EDGE,
      bottom = H - EDGE;
    const t0 = rows[0]?.t ?? 0,
      t1 = rows.at(-1)?.t ?? 1,
      X = (t) => left + ((t - t0) / (t1 - t0 || 1)) * (right - left),
      Y = (v) => bottom - (v / div / ticks.at(-1)) * (bottom - EDGE);
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    let out = `<defs>${live.map((s) => `<linearGradient id="${id}-${s.index}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".4"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`).join("")}</defs>`;
    for (const y of ticks) {
      const py = Math.round(Y(y * div)) + 0.5;
      out += `<path class="grid" d="M${left} ${py}H${right}"/><path class="tick" d="M${left - 5} ${py}h5"/><text x="${left - 15}" y="${py + 4}" text-anchor="end">${esc(text(y))}</text>`;
    }
    if (rows.length > 1) {
      const gap =
          STEPS.find(
            (s) => (t1 - t0) / s <= Math.max(2, (right - left) / 44)
          ) ?? 30 * DAY,
        zone = new Date(t0).getTimezoneOffset() * MIN;
      for (
        let t = Math.ceil((t0 - zone) / gap) * gap + zone;
        t <= t1;
        t += gap
      ) {
        const d = new Date(t),
          strong =
            gap < HOUR ? d.getMinutes() === 0 : gap < DAY && d.getHours() === 0,
          x = Math.round(X(t)) + 0.5;
        if (x > left + 8 && x < right - 8) {
          out += `<path class="tick" d="M${x} ${bottom}v5"/><text x="${x}" y="${bottom + 18}" text-anchor="middle"${strong ? ' class="strong"' : ""}>${Ext.Date.format(d, gap >= DAY || (strong && gap >= HOUR) ? "M j" : "H:i")}</text>`;
        }
      }
    }
    for (const s of live) {
      const k = series.indexOf(s);
      let line = "",
        area = "",
        start = null,
        prev = null;
      const end = () => {
        if (start != null) {
          area += `L${prev} ${bottom}L${start} ${bottom}Z`;
        }
        start = null;
      };
      for (const r of rows) {
        const v = r.v[k];
        if (v == null) {
          end();
          continue;
        }
        const x = X(r.t).toFixed(1),
          p = `${x} ${Y(v).toFixed(1)}`;
        line += `${start == null ? "M" : "L"}${p}`;
        area += `${start == null ? "M" : "L"}${p}`;
        start ??= x;
        prev = x;
      }
      end();
      out += `<path d="${area}" fill="url(#${id}-${s.index})"/><path class="line" d="${line}" stroke="${s.color}"/>`;
    }
    svg.innerHTML = `${out}<g class="cursor"></g>`;
    view = { rows, X, Y, unit, live, left, right, bottom };
  };

  on(legend, "click", (e) => {
    const b = e.target.closest("button");
    if (!b || series.length < 2) {
      return;
    }
    const s = series[b.dataset.i];
    s.off = !s.off;
    if (series.every((x) => x.off)) {
      s.off = false;
    }
    chart.onLegendChange?.(null, { data: { disabled: s.off } }, null, s.index);
    draw();
  });
  on(svg, "pointermove", (e) => {
    if (!view?.rows.length) {
      return;
    }
    const x = e.offsetX,
      r = view.rows.reduce((a, b) =>
        Math.abs(view.X(b.t) - x) < Math.abs(view.X(a.t) - x) ? b : a
      ),
      px = view.X(r.t);
    svg.querySelector(".cursor").innerHTML =
      `<path d="M${px} ${EDGE}V${view.bottom}"/>${view.live
        .map((s) => {
          const v = r.v[series.indexOf(s)];
          return v == null
            ? ""
            : `<circle cx="${px}" cy="${view.Y(v)}" r="3.5" fill="${s.color}"/>`;
        })
        .join("")}`;
    tip.hidden = false;
    tip.innerHTML = `<time>${Ext.Date.format(new Date(r.t), "M j, H:i")}</time>${view.live.map((s) => `<p><i style="background:${s.color}"></i><span>${esc(s.name)}</span><b>${esc(show(r.v[series.indexOf(s)], view.unit))}</b></p>`).join("")}`;
    const w = tip.offsetWidth;
    tip.style.transform = `translate(${px + 16 + w + 12 > svg.clientWidth + 16 ? px + 16 - w - 12 : px + 16 + 12}px, ${EDGE}px)`;
  });
  on(svg, "pointerleave", () => {
    tip.hidden = true;
    const c = svg.querySelector(".cursor");
    if (c) {
      c.innerHTML = "";
    }
  });

  const store = chart.getStore(),
    ro = new ResizeObserver(draw);
  ro.observe(el);
  store.on("load", draw);
  store.on("datachanged", draw);
  return {
    el,
    draw,
    stop: () => {
      ro.disconnect();
      store.un("load", draw);
      store.un("datachanged", draw);
    },
  };
}
