() => {
  const out = [],
    seen = new Set(),
    $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const add = (type, e, note = "") => {
    const name = e
      ? `${e.tagName.toLowerCase()}.${String(e.className.baseVal ?? e.className)
          .split(" ")
          .filter(
            (k) =>
              k &&
              !/^x-(unselectable|border-box|box-item|.*default.*|.*-noicon|.*-medium|.*-small|.*-after|.*-first|.*-last)$/.test(
                k
              )
          )
          .slice(0, 4)
          .join(".")}`
      : "";
    const t = (e?.innerText || e?.value || "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 40),
      k = type + name + t + note;
    if (!seen.has(k)) {
      seen.add(k);
      out.push({ type, what: name, text: t, note });
    }
  };
  const shown = (e) =>
    e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const wins = $$(".x-window")
      .filter(
        (w) =>
          shown(w) && !w.classList.contains("install-mask") && w.offsetWidth
      )
      .sort(
        (a, b) =>
          (+getComputedStyle(a).zIndex || 0) -
          (+getComputedStyle(b).zIndex || 0)
      ),
    top = wins.at(-1);
  const pops = $$(
    ".pt-menu, .x-menu, .x-boundlist, .x-layer.x-grid, .x-datepicker, .x-tip"
  ).filter((e) => shown(e) && e.offsetWidth);
  const roots = top
    ? [top, ...pops.filter((p) => !top.contains(p))]
    : [document.body];
  const cv = (window.__cv ??= Object.assign(document.createElement("canvas"), {
      width: 1,
      height: 1,
    }).getContext("2d", { willReadFrequently: true })),
    memo = (window.__cm ??= new Map());
  const rgb = (c) => {
    if (memo.has(c)) return memo.get(c);
    cv.clearRect(0, 0, 1, 1);
    cv.fillStyle = "#000";
    cv.fillStyle = c;
    cv.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = cv.getImageData(0, 0, 1, 1).data,
      v = [r, g, b, a / 255];
    memo.set(c, v);
    return v;
  };
  const over = (f, b) =>
    [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3])).concat(1);
  const lum = (c) => {
    const [r, g, b] = c.map((v) =>
      (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const backdrop = (e) => {
    const stack = [];
    for (let p = e; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.backgroundImage !== "none" && /gradient/.test(s.backgroundImage))
        return null;
      const c = rgb(s.backgroundColor);
      if (c[3]) stack.push(c);
      if (c[3] === 1) break;
    }
    return stack
      .reverse()
      .reduce(
        (b, f) => over(f, b),
        document.documentElement.dataset.mode === "dark"
          ? [0, 0, 0, 1]
          : [255, 255, 255, 1]
      );
  };
  const off = (e) =>
    e.closest(
      ".x-item-disabled, .x-btn-disabled, .x-menu-item-disabled, .off, [disabled], [aria-disabled=true], .x-mask, .x-datepicker-prevday, .x-datepicker-nextday, .x-datepicker-disabled, .x-form-text[readonly], .x-tip"
    );
  const stockInk = new Set([
    "21,127,204",
    "56,146,212",
    "53,186,246",
    "194,221,242",
    "226,239,248",
    "207,207,207",
    "193,221,241",
    "255,204,0",
  ]);
  const mine =
    /^(Inter|"Inter|ui-monospace|"?SF Mono|"?Geist Mono|Menlo|monospace|courier|"Courier)/i;
  const names =
    /^(Linux|Proxmox|Ceph|Debian|Windows|Cloud|VirtIO|OpenID|Yubico|Let's|Encrypt|Prometheus|InfluxDB|Graphite|Active|Directory|Microsoft|Virtual|Environment|LXC|Let|Serial|Intel|AMD|Google|Compute|Engine|Red|Hat|Other|Server|Secure|Boot|English)$/;
  for (const root of roots) {
    for (const e of $$("*", root)) {
      if (!e.offsetWidth && !e.getClientRects().length) continue;
      if (
        e.closest(
          "svg, .x-hidden-offsets, .x-hidden-clip, .xterm, canvas, iframe, .pt-logo"
        )
      )
        continue;
      const own = [...e.childNodes].some(
          (n) => n.nodeType === 3 && n.data.trim()
        ),
        s = getComputedStyle(e),
        r = e.getBoundingClientRect();
      if (
        !shown(e) ||
        r.bottom < 0 ||
        r.right < 0 ||
        r.top > innerHeight ||
        r.left > innerWidth
      )
        continue;
      const icon = getComputedStyle(e, "::before");
      if (
        /FontAwesome/i.test(icon.fontFamily) &&
        /[^\s"]/.test(icon.content.replace(/^none|normal$/, "")) &&
        r.width > 2 &&
        !/^(none|normal)$/.test(icon.content) &&
        icon.maskImage === "none" &&
        icon.webkitMaskImage === "none"
      )
        add("stock-icon", e);
      const bg = rgb(s.backgroundColor),
        ink = bg.slice(0, 3).join();
      if (bg[3] > 0.5 && stockInk.has(ink) && r.width > 6 && r.height > 6)
        add("stock-colour", e, ink);
      if (own && !/^[\ue000-\uf8ff]$/.test(e.textContent.trim())) {
        if (!mine.test(s.fontFamily)) add("font", e, s.fontFamily.slice(0, 40));
        if (!off(e)) {
          const b = backdrop(e);
          if (b) {
            let alpha = 1;
            for (let p = e; p; p = p.parentElement)
              alpha *= +getComputedStyle(p).opacity;
            const c = rgb(s.color),
              f = over([c[0], c[1], c[2], c[3] * alpha], b),
              [hi, lo] = [lum(f), lum(b)].sort((x, y) => y - x),
              ratio = (hi + 0.05) / (lo + 0.05);
            if (ratio < 3 && !(ratio < 1.1 && /proxmox-tag/.test(e.className)))
              add("contrast", e, ratio.toFixed(1));
          }
        }
        const tight = e.closest(
          ".x-btn, .pt-btn, .x-form-item-label, .x-form-cb-label, .x-column-header, .pt-tab, .pt-menu-item, .x-menu-item, h1, h2, h3, .x-title, .x-boundlist-item, .pt-kv > *"
        );
        if (tight && !e.closest(".pt-dlg-help"))
          for (let p = e; p && p !== tight.parentElement; p = p.parentElement) {
            const c = getComputedStyle(p);
            if (
              c.overflowX !== "visible" &&
              p.scrollWidth > p.clientWidth + 1 &&
              p.clientWidth
            ) {
              const range = document.createRange();
              range.selectNodeContents(e);
              if (
                range.getBoundingClientRect().right >
                p.getBoundingClientRect().right + 1
              ) {
                add("cut-text", e, `${p.clientWidth} of ${p.scrollWidth}`);
                break;
              }
            }
          }
        if (
          /undefined|\[object|NaN|&(amp|lt|quot);|<\/?[a-z]+>/.test(
            e.childNodes.length === 1 ? e.textContent : ""
          )
        )
          add("bad-text", e);
        if (
          tight &&
          !off(e) &&
          /^[A-Z][a-z]+( [A-Za-z][a-z]+)*$/.test(e.textContent.trim()) &&
          e.textContent
            .trim()
            .split(" ")
            .slice(1)
            .some((w) => /^[A-Z]/.test(w) && !names.test(w)) &&
          !e.closest(".x-boundlist-item")
        )
          add("title-case", e);
        if (/^Nothing here yet$/.test(e.textContent.trim()))
          add("vague-empty", e);
      }
      const R = [
          s.borderTopLeftRadius,
          s.borderTopRightRadius,
          s.borderBottomLeftRadius,
          s.borderBottomRightRadius,
        ].map(parseFloat),
        rad = Math.max(...R);
      if (
        rad >= 6 &&
        rad < 40 &&
        r.width > 40 &&
        r.height > 24 &&
        (s.boxShadow !== "none" || parseFloat(s.borderTopWidth))
      )
        for (const [x, y, n, z] of [
          [r.left + 1.2, r.top + 1.2, "top left", 0],
          [r.right - 1.2, r.top + 1.2, "top right", 1],
          [r.left + 1.2, r.bottom - 1.2, "bottom left", 2],
          [r.right - 1.2, r.bottom - 1.2, "bottom right", 3],
        ]) {
          if (R[z] < 6 || x < 0 || y < 0 || x > innerWidth || y > innerHeight)
            continue;
          const hit = document.elementFromPoint(x, y);
          if (!hit || hit === e || !e.contains(hit)) continue;
          for (let p = hit; p !== e; p = p.parentElement) {
            const c = rgb(getComputedStyle(p).backgroundColor),
              b = p.parentElement && backdrop(e.parentElement);
            if (c[3] > 0.1 && b && Math.abs(lum(over(c, b)) - lum(b)) > 0.004) {
              add(
                "corner",
                e,
                `${n} by .${String(p.className).split(" ").slice(0, 3).join(".")}`
              );
              break;
            }
          }
        }
    }
    const ctl = $$(
      "button, a.x-btn, .x-form-trigger-wrap, .x-form-cb-wrap-inner, .x-form-item-label-inner, .pt-tab, h2, .x-form-display-field, .x-grid-header-ct:not(.x-grid-header-ct-hidden), .pt-label",
      root
    )
      .filter(
        (e) =>
          shown(e) &&
          e.offsetWidth &&
          !e.closest(
            ".x-grid-item, .x-hidden-offsets, .x-window .x-window-header"
          )
      )
      .map((e) => [e, seenRect(e)]);
    for (let i = 0; i < ctl.length; i++) {
      const [a, p] = ctl[i];
      for (let j = i + 1; j < ctl.length; j++) {
        const [b, q] = ctl[j];
        if (a.contains(b) || b.contains(a)) continue;
        const w = Math.min(p.right, q.right) - Math.max(p.left, q.left),
          h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
        if (
          w > 2 &&
          h > 3 &&
          !(a.closest(".pt-tabs") && b.closest(".pt-tabs")) &&
          vis(a, p) &&
          vis(b, q)
        )
          add(
            "overlap",
            a,
            `with ${(b.innerText || b.className).toString().trim().slice(0, 30)} ${w | 0}x${h | 0}`
          );
      }
      if (
        root !== document.body &&
        a.matches("button, a.x-btn, .x-form-trigger-wrap")
      ) {
        const x = p.left + p.width / 2,
          y = p.top + p.height / 2;
        let scroll = false;
        for (let e = a.parentElement; e && e !== root; e = e.parentElement) {
          const c = getComputedStyle(e);
          if (
            /auto|scroll/.test(c.overflowY) &&
            e.scrollHeight > e.clientHeight
          )
            scroll = true;
        }
        if (!scroll) {
          const hit = document.elementFromPoint(x, y);
          if (!hit) add("unreachable", a, "outside the page");
          else if (
            !a.contains(hit) &&
            !hit.contains(a) &&
            !pops.some((m) => m.contains(hit))
          )
            add(
              "unreachable",
              a,
              `under ${String(hit.className).slice(0, 40)}`
            );
        }
      }
    }
    if (root !== document.body) {
      const r = root.getBoundingClientRect();
      if (
        r.top < -1 ||
        r.left < -1 ||
        r.bottom > innerHeight + 1 ||
        r.right > innerWidth + 1
      )
        add(
          "off-page",
          root,
          [r.left, r.top, r.right, r.bottom].map(Math.round).join()
        );
    }
  }
  function seenRect(e) {
    const r = e.getBoundingClientRect();
    let { left, top, right, bottom } = r;
    for (let p = e.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX === "visible" && s.overflowY === "visible") continue;
      const c = p.getBoundingClientRect();
      left = Math.max(left, c.left);
      right = Math.min(right, c.right);
      top = Math.max(top, c.top);
      bottom = Math.min(bottom, c.bottom);
    }
    return {
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
    };
  }
  function vis(e, r) {
    const h = document.elementFromPoint(
      Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)),
      Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2))
    );
    return (h && (e.contains(h) || h.contains(e))) || false;
  }
  for (const k of $$(".x-mask"))
    if (
      shown(k) &&
      k.offsetWidth &&
      !top &&
      !k.parentElement.closest(".x-item-disabled") &&
      !document.querySelector(".install-mask")
    )
      add("stuck-mask", k, (k.innerText || "").trim());
  const page = document.querySelector(".pt-page")?.closest(".x-panel-body");
  if (page && !top) {
    const full = $$(
      "svg, canvas, iframe, .pt-skeleton, .x-grid-item, .row, input, p, dd, [data-note]",
      page
    ).some(
      (e) =>
        shown(e) &&
        !e.closest(".x-toolbar") &&
        e.getBoundingClientRect().width &&
        e.getBoundingClientRect().top < innerHeight
    );
    if (!full) add("blank-page", document.querySelector(".pt-page"));
  }
  for (const t of $$(".x-grid-item-container"))
    if (shown(t) && +getComputedStyle(t).opacity < 0.99) add("faded-table", t);
  for (const e of $$(
    ".x-form-text-wrap input, .x-form-text-wrap textarea",
    top ?? document
  ))
    if (
      shown(e) &&
      getComputedStyle(e).color ===
        getComputedStyle(e.closest(".x-form-trigger-wrap")).backgroundColor
    )
      add("invisible-input", e);
  if (Ext.Component.layoutSuspendCount) {
    out.push({ type: "layout-off", what: "", text: "", note: "" });
  }
  (window.__errs ?? []).splice(0).forEach((x) =>
    out.push({
      type: "error",
      what: "",
      text: "",
      note: String(x).slice(0, 400),
    })
  );
  return out;
};
