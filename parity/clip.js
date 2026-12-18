/* Finds shapes whose outline or shadow is cut off by a wrapper. Outlines here are drawn 1px outside the box, and Ext's wrappers clip. */
(rootSel) => {
  const root = [...document.querySelectorAll(rootSel || "body")].filter((e) => e.checkVisibility()).at(-1), out = [];
  for (const e of root.querySelectorAll("*")) {
    const own = getComputedStyle(e), before = getComputedStyle(e, "::before"), drawn = own.boxShadow === "none" && before.content !== "none" && before.position === "absolute" && before.boxShadow !== "none", s = drawn ? before : own; if (s.boxShadow === "none" || s.boxShadow.split(/,(?![^(]*\))/).every((x) => /\binset\b/.test(x)) || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || s.clipPath !== "none") continue;
    const r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
    for (let p = drawn ? e : e.parentElement; p && p !== document.body; p = p.parentElement) {
      const c = getComputedStyle(p); if (c.overflowX === "visible" && c.overflowY === "visible" && c.clipPath === "none") continue;
      const inset = c.clipPath.match(/^inset\(([^)]*?)( round.*)?\)$/)?.[1].split(" ").map(parseFloat), path = inset ? -Math.max(inset[0], inset[2] ?? inset[0]) : 0;
      const m = inset ? path : c.overflowX === "clip" ? parseFloat(c.overflowClipMargin) || 0 : 0, b = p.getBoundingClientRect(), cut = [];
      const scrolls = /auto|scroll/.test(c.overflowY) && p.scrollHeight > p.clientHeight + 1;
      if (r.left - b.left + m < 1 && r.left > b.left - 4) cut.push("left"); if (b.right + m - r.right < 1 && r.right < b.right + 4) cut.push("right");
      if (!scrolls && r.top - b.top + m < 1 && r.top > b.top - 4) cut.push("top"); if (!scrolls && b.bottom + m - r.bottom < 1 && r.bottom < b.bottom + 4) cut.push("bottom");
      if (cut.length && (c.clipPath === "none" || inset)) { out.push({ what: `${e.tagName.toLowerCase()}.${String(e.className.baseVal ?? e.className).split(" ").filter((k) => !/^x-(unselectable|btn-default|.*-noicon|.*-medium|.*-small)/.test(k)).slice(0, 4).join(".")}`, text: (e.innerText || "").trim().slice(0, 20), cut: cut.join("+"), by: `${p.id.replace(/-?\d+/g, "#")} .${String(p.className).split(" ").slice(0, 4).join(".")}` }); break; }
      if (/fixed|absolute/.test(getComputedStyle(p).position) && p.classList.contains("x-window")) break;
    }
  }
  return out;
}
