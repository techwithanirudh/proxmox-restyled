const SHARES = [62, 84, 48, 72, 56, 90, 40];
const seen = new Map();

const bar = (seed, room) =>
  `<i style="width:${Math.round(Math.min(room, 240) * (SHARES[seed % SHARES.length] / 100))}px"></i>`;

/** Columns are { at, room, end }, in pixels from the left edge. */
const rows = (cols, count, height) =>
  Array.from(
    { length: count },
    (_, r) =>
      `<div style="height:${height}px">${cols
        .map(
          ({ at, room, end }, c) =>
            `<span style="left:${at}px;width:${room}px"${end ? ' class="end"' : ""}>${bar(r * 3 + c, room)}</span>`
        )
        .join("")}</div>`
  ).join("");

function place(root, html, at = "") {
  let el = root.querySelector(":scope > .pt-skeleton");
  if (!el) {
    el = document.createElement("div");
    el.className = "pt-skeleton";
    el.setAttribute("aria-hidden", "true");
    root.append(el);
  }
  el.style.cssText = at;
  if (el.ptHtml !== html) {
    el.ptHtml = html;
    el.innerHTML = html;
  }
}

export const clearSkeleton = (root) =>
  root.querySelector(":scope > .pt-skeleton")?.remove();

const keyOf = (grid) => `${grid.xtype} ${grid.itemId ?? ""}`;

/** The next placeholder for this table gets as many rows as it has now. */
export const remember = (grid, count, height) =>
  seen.set(keyOf(grid), { count, height: height / count });

export function tableSkeleton(grid) {
  const root = grid.el.dom,
    box = root.getBoundingClientRect(),
    head = grid.headerCt.el.dom.getBoundingClientRect(),
    pane = (grid.up("#content") ?? grid).el.dom.getBoundingClientRect();
  if (!head.width) {
    return;
  }
  const last = seen.get(keyOf(grid)) ?? { count: 4, height: 40 },
    height = Math.min(last.height, 96),
    fits = Math.floor((pane.bottom - head.bottom - 20) / height),
    count = Math.max(1, Math.min(last.count, fits)),
    cols = grid.headerCt
      .getGridColumns()
      .filter((c) => !c.hidden && c.el)
      .map((c, i) => {
        const pad = i ? 12 : 20;
        return {
          at: c.el.dom.getBoundingClientRect().left - head.left + pad,
          room: c.getWidth() - pad - 12,
          end: /right|end/.test(c.align),
        };
      })
      .filter((c) => c.room > 12);
  place(
    root,
    rows(cols, count, height),
    `top:${head.bottom - box.top}px;left:${head.left - box.left}px;width:${head.width}px`
  );
  return head.bottom - box.top + count * height;
}

export const textSkeleton = (box) =>
  place(box, rows([{ at: 20, room: 240 }], 3, 24), "top:16px;left:0;right:0");

export const logSkeleton = (box) =>
  place(
    box,
    rows(
      [
        { at: 20, room: 128 },
        { at: 180, room: 160 },
        { at: 372, room: 240 },
      ],
      12,
      24
    ),
    "top:16px;left:0;right:0"
  );
