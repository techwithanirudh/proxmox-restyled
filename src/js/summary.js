import { badge, meter, num, state, usage } from "./cells.js";
import { chartCard } from "./chart.js";
import {
  attempt,
  block,
  esc,
  icon,
  on,
  q,
  strip,
  tip,
  whenRendered,
} from "./dom.js";
import { openMenu } from "./menu.js";
import { say, sentence } from "./strings.js";
import { slider } from "./tabs.js";

/* Summary pages: our markup on top, fed by the records Proxmox's own (hidden) widgets poll. */
const size = (b) => (b > 0 ? Proxmox.Utils.render_size(b) : "0");
const pair = (used, max) => {
  const a = size(used),
    b = size(max),
    unit = b.split(" ")[1];
  return `${a.endsWith(` ${unit}`) ? a.slice(0, -unit.length - 1) : a} of ${b}`;
};
const share = (used, max, digits = 2) => {
  const p = max > 0 ? (used / max) * 100 : 0;
  return { value: `${p.toFixed(digits)}%`, percent: p, note: pair(used, max) };
};
const long = (s) => (s > 0 ? Proxmox.Utils.format_duration_long(s) : "");

const tiles = (items) =>
  `<div class="pt-tiles" style="--n:${items.length}">${items.map((t) => `<section class="pt-tile${t.percent === undefined ? " plain" : ""}"><p>${esc(t.label)}</p><p class="v"><b>${esc(t.value)}</b>${t.note ? `<span ${tip(t.note)}>${esc(t.note)}</span>` : ""}</p>${t.percent === undefined ? "" : meter(t.percent)}</section>`).join("")}</div>`;
const card = (cls, title, action, body) =>
  `<section class="pt-card ${cls}"><header><h3>${esc(title)}</h3>${action ? `<span class="act">${action}</span>` : ""}</header><div class="in">${body}</div></section>`;
const facts = (title, rows, wide, action) =>
  card(
    `pt-facts${wide ? " wide" : ""}`,
    title,
    action,
    rows
      .filter(([, v]) => v !== undefined && v !== "")
      .map(
        ([k, v]) =>
          `<span class="k">${esc(k)}</span><span ${tip(strip(v))}>${v}</span>`
      )
      .join("")
  );
const small = (act, text) =>
  `<button type="button" class="pt-btn ghost sm flush" data-act="${act}">${esc(text)}</button>`;
const heading = (text, right = "") =>
  `<div class="pt-heading"><h2>${esc(text)}</h2><div>${right}</div></div>`;
const bannerHtml = (title, note) =>
  `<div class="pt-banner"><div role="status">${icon("ph:warning-fill", 14)}<div><p>${esc(title)}</p><p>${esc(note)}</p></div></div></div>`;

/** Updates el to match html but keeps the nodes, so meters animate and a selection survives the next poll. */
function patch(el, html) {
  if (el.ptHtml === html) {
    return;
  }
  el.ptHtml = html;
  const next = document.createElement(el.tagName);
  next.innerHTML = html;
  const walk = (a, b) => {
    if (
      a.childNodes.length !== b.childNodes.length ||
      [...a.childNodes].some((n, i) => n.nodeName !== b.childNodes[i].nodeName)
    ) {
      return a.replaceChildren(...b.childNodes);
    }
    [...a.childNodes].forEach((n, i) => {
      const m = b.childNodes[i];
      if (n.nodeType === 3) {
        if (n.data !== m.data) {
          n.data = m.data;
        }
        return;
      }
      for (const { name, value } of m.attributes) {
        if (n.getAttribute(name) !== value) {
          n.setAttribute(name, value);
        }
      }
      for (const { name } of [...n.attributes]) {
        if (!m.hasAttribute(name) && !n.classList.contains("ind")) {
          n.removeAttribute(name);
        }
      }
      walk(n, m);
    });
  };
  walk(el, next);
}

const RANGES = [
    ["hour", "Last hour", "Hour"],
    ["day", "Last day", "Day"],
    ["week", "Last week", "Week"],
    ["month", "Last month", "Month"],
    ["year", "Last year", "Year"],
  ],
  KEY = "proxmoxRRDTypeSelection";
function rangeBar(title) {
  const read = () =>
      Ext.state.Manager.get(KEY) ?? { timeframe: "hour", cf: "AVERAGE" },
    el = document.createElement("div");
  el.className = "pt-section";
  const save = (n) => {
    const s = { ...read(), ...n };
    Ext.state.Manager.set(KEY, {
      id: s.timeframe + (s.cf === "MAX" ? "max" : ""),
      timeframe: s.timeframe,
      cf: s.cf,
    });
    draw();
  };
  const name = (r) => say(r[1], gettext(r[2]));
  const draw = () => {
    const s = read(),
      r = RANGES.find((x) => x[0] === s.timeframe) ?? RANGES[0];
    patch(
      el,
      heading(
        title,
        `<button type="button" class="pt-select" aria-label="Time range"><span>${esc(name(r))}</span>${icon("ph:caret-up-down")}</button><div class="pt-tabs" role="tablist"><i class="ind"></i>${[
          ["MAX", "Maximum"],
          ["AVERAGE", "Average"],
        ]
          .map(
            ([cf, t]) =>
              `<button type="button" class="pt-tab" role="tab" data-cf="${cf}" aria-selected="${(s.cf ?? "AVERAGE") === cf}">${esc(gettext(t))}</button>`
          )
          .join("")}</div>`
      )
    );
  };
  on(el, "click", (e) => {
    const sel = e.target.closest(".pt-select"),
      tab = e.target.closest("[data-cf]");
    if (sel) {
      openMenu(
        sel,
        RANGES.map((r) => ({
          label: name(r),
          on: r[0] === read().timeframe,
          run: () => save({ timeframe: r[0] }),
        }))
      );
    } else if (tab) {
      save({ cf: tab.dataset.cf });
    }
  });
  draw();
  slider(el.querySelector(".pt-tabs"));
  return el;
}

/* ---------------------------------------------------------------- one function per page: returns its sections, top to bottom */

const value = (store) => (key) => store.getById(key)?.data.value;

function nodePage(page) {
  const status = page.down("pveNodeStatus") ?? page.nodeStatus,
    store = status.rstore,
    v = value(store),
    repo = status.down("#repositoryStatus");
  return {
    stores: [store],
    ready: () => v("memory"),
    timer: 2000,
    parts: [
      () => {
        const m = v("memory"),
          sw = v("swap"),
          d = v("rootfs"),
          c = v("cpuinfo");
        return tiles([
          {
            label: "CPU",
            value: `${(v("cpu") * 100).toFixed(2)}%`,
            percent: v("cpu") * 100,
            note: `of ${c.cpus} CPUs`,
          },
          {
            label: say("Memory", gettext("Memory")),
            ...share(m.used, m.total),
          },
          ...(sw?.total
            ? [{ label: "Swap", ...share(sw.used, sw.total) }]
            : []),
          {
            label: say("Root disk", gettext("Disk")),
            ...share(d.used, d.total),
          },
        ]);
      },
      () => {
        const c = v("cpuinfo"),
          k = v("current-kernel"),
          b = v("boot-info"),
          note = repositoryNote(repo);
        return facts(
          say("Node details", gettext("Status")),
          [
            [
              "CPU(s)",
              `${c.cpus} x ${esc(c.model)} (${c.sockets} ${c.sockets === 1 ? "Socket" : "Sockets"})`,
            ],
            [say("Uptime", gettext("Uptime")), long(v("uptime"))],
            [
              say("Kernel version", gettext("Kernel Version")),
              k
                ? `${esc(k.sysname)} ${esc(k.release)}${/\((.*)\)/.test(k.version) ? ` (${esc(k.version.match(/\((.*)\)/)[1])})` : ""}`
                : esc(v("kversion")),
            ],
            [
              say("Load average", gettext("Load average")),
              esc([].concat(v("loadavg")).join(", ")),
            ],
            [
              say("Manager version", gettext("Manager Version")),
              esc(v("pveversion")),
            ],
            [
              say("IO delay", gettext("IO delay")),
              `${(v("wait") * 100).toFixed(2)}%`,
            ],
            [
              say("Boot mode", gettext("Boot Mode")),
              b
                ? `${b.mode === "efi" ? "EFI" : "Legacy BIOS"}${b.secureboot ? " (Secure Boot)" : ""}`
                : "",
            ],
            ["KSM sharing", size(v("ksm")?.shared ?? 0)],
          ],
          true,
          `${note ? badge("warning", note) : ""}${small("versions", say("Package versions", gettext("Package versions")))}`
        );
      },
    ],
    charts: page.query("proxmoxRRDChart"),
    acts: {
      versions: () => Proxmox.Utils.checked_command(() => page.showVersions()),
    },
  };
}
const repositoryNote = (repo) => {
  const t = strip(repo?.el?.dom.textContent ?? "").replace(
    /^.*?Repository Status\s*/i,
    ""
  );
  return t &&
    !/^\s*$|Getting Information|enabled and valid|production-ready Enterprise repository enabled$/i.test(
      t
    )
    ? sentence(
        t
          .replace(/^[^A-Za-z]+/, "")
          .replace(/^.*?(Non production-ready)/i, "$1")
      )
        .replace(/ enabled.*$/, "")
        .replace(/[\d%!]+$/, "")
    : "";
};

function guestPage(page, type) {
  const store = page.statusStore,
    v = value(store),
    template = !!page.pveSelNode.data.template,
    vm = type === "qemu",
    panel = () => page.up("pvePanelConfig") ?? page.ownerCt;
  const ipView = page.down(vm ? "pveIPViewQEMU" : "pveIPViewLXC"),
    notes = page.down("#notesview"),
    { node } = page.pveSelNode.data;
  let note = notes?.html ?? "";
  if (notes) {
    const stock = notes.update;
    notes.update = function (html) {
      stock.apply(this, arguments);
      note = typeof html === "string" ? html : "";
      page.ptDraw?.();
    };
  }
  const running = () => v("status") === "running",
    ips = () => {
      const all = strip(
          String(ipView?.down("#ipBox")?.el?.dom.innerHTML ?? "").replaceAll(
            "<br>",
            ", "
          )
        )
          .split(", ")
          .filter((ip) => /^[\da-f.:]+$/i.test(ip)),
        real = all.filter((ip) => !/^(fe80|::1)/i.test(ip));
      return (real.length ? real : all).join(", ");
    }; // link-local ones stay under All addresses
  const unpriv = () =>
    strip(
      page
        .down("#unprivileged")
        ?.getEl?.()
        ?.dom.querySelector(".right-aligned,[data-ref=textEl]")?.textContent ??
        page.down("#unprivileged")?.data?.text ??
        ""
    );
  return {
    stores: [store],
    ready: () => v("status"),
    timer: 3000,
    parts: [
      () =>
        running()
          ? tiles([
              {
                label: "CPU",
                value: `${(v("cpu") * 100).toFixed(2)}%`,
                percent: v("cpu") * 100,
                note: `of ${v("cpus")} ${v("cpus") === 1 ? "CPU" : "CPUs"}`,
              },
              {
                label: say("Memory", gettext("Memory")),
                ...share(v("mem"), v("maxmem")),
              },
              ...(vm && v("memhost")
                ? [
                    {
                      label: say("Host memory", gettext("Host memory usage")),
                      ...share(v("memhost"), hostMemory(node) || v("maxmem")),
                    },
                  ]
                : []),
              ...(vm
                ? []
                : [
                    ...(v("maxswap")
                      ? [
                          {
                            label: "Swap",
                            ...share(v("swap") ?? 0, v("maxswap")),
                          },
                        ]
                      : []),
                    {
                      label: say("Boot disk", gettext("Bootdisk size")),
                      ...share(v("disk"), v("maxdisk")),
                    },
                  ]),
            ])
          : `<div class="pt-empty-card">${icon(template ? "ph:stack" : "ph:power", 40)}<div><h2>${esc(v("name"))} ${template ? "is a template" : "is stopped"}</h2><p>${template ? "Clone it to create a new guest." : "Start it to see usage and open the console."}</p></div>${template ? "" : `<button type="button" class="pt-btn lg" data-act="start">${icon("ph:play", 14)}${esc(gettext("Start"))}</button>`}</div>`,
      () => {
        const ha = v("ha"),
          noHa = say("None", gettext("none")),
          haText = ha?.managed
            ? esc(
                sentence(
                  [ha.state, ha.group].filter(Boolean).join(", ")
                ).replace(/^./, (c) => c.toUpperCase())
              )
            : noHa,
          os = page.down("pveGuestStatusView")?.ostype;
        const rows = running()
          ? [
              ["Uptime", long(v("uptime"))],
              ["Node", esc(node)],
              ["HA state", haText],
              ...(vm
                ? [["Boot disk", size(v("maxdisk"))]]
                : [
                    ["Unprivileged", esc(unpriv())],
                    [
                      "OS type",
                      os ? esc(os[0].toUpperCase() + os.slice(1)) : "",
                    ],
                  ]),
              ...(ips() ? [["IP address", esc(ips())]] : []),
            ]
          : [
              ["Node", esc(node)],
              ["HA state", haText],
              ["CPU", `${v("cpus")} ${v("cpus") === 1 ? "core" : "cores"}`],
              ["Memory", size(v("maxmem"))],
              ["Boot disk", size(v("maxdisk"))],
            ];
        const more = ipView?.down("#moreBtn"),
          all =
            running() && more && !more.hidden
              ? small("ips", say("All addresses", gettext("More")))
              : "";
        return `<div class="pt-split">${facts(vm ? say("VM details", "VM") : say("Container details", "CT"), rows, false, all)}${card("pt-notes", say("Notes", gettext("Notes")), small("notes", say("Edit", gettext("Edit"))), strip(note) ? `<div class="md">${note}</div>` : `<span class="pt-sub">${say("No notes yet.", "–")}</span>`)}</div>`;
      },
    ],
    charts: page.query("proxmoxRRDChart"),
    chartsOn: running,
    acts: {
      start: () => {
        const b = q("button", panel()).find((x) => x.text === gettext("Start"));
        b?.fireHandler();
      },
      ips: () => ipView.down("#moreBtn").fireHandler(),
      notes: () => notes.run_editor(),
    },
  };
}
const hostMemory = (node) =>
  PVE.data.ResourceStore.getById(`node/${node}`)?.data.maxmem;

function dcPage(page) {
  const nodes = page.down("#nodeview").getStore(),
    cluster = nodes.rstore,
    all = PVE.data.ResourceStore,
    of = (t) =>
      all
        .getRange()
        .map((r) => r.data)
        .filter((d) => d.type === t);
  const guests = (label, t) => {
    const l = of(t).filter((d) => !d.template),
      run = l.filter((d) => d.status === "running").length,
      other = l.filter((d) => !/running|stopped/.test(d.status)).length;
    return {
      label,
      value: `${run} running`,
      note: `${l.length - run - other} stopped${other ? `, ${other} unknown` : ""}`,
    };
  };
  return {
    stores: [all, cluster],
    ready: () => of("node").length && cluster.getCount(),
    parts: [
      () => {
        const c = cluster.getRange().map((r) => r.data),
          head = c.find((d) => d.type === "cluster"),
          up = c.filter(
            (d) => d.type === "node" && (d.online || d.status === "online")
          ).length,
          total = c.filter((d) => d.type === "node").length,
          bad = head && !head.quorate,
          failed = all
            .getRange()
            .filter((r) => r.data.hastate === "error").length;
        return tiles([
          {
            label: "Health",
            value: bad
              ? "No quorum"
              : failed
                ? "HA errors"
                : up < total
                  ? "Degraded"
                  : "Healthy",
            note: failed
              ? `${failed} ${failed === 1 ? "guest" : "guests"}`
              : head
                ? `cluster ${head.name}`
                : "standalone node",
          },
          {
            label: "Nodes",
            value: `${up} online`,
            note: `${total - up} offline`,
          },
          guests("Virtual machines", "qemu"),
          guests("Containers", "lxc"),
        ]);
      },
      () => heading("Resources"),
      () => {
        const n = of("node"),
          sum = (l, f) => l.reduce((a, d) => a + (f(d) || 0), 0),
          cpus = sum(n, (d) => d.maxcpu),
          cpu = sum(n, (d) => d.cpu * d.maxcpu),
          only = (Ext.state.Manager.get("dash-storages") || "")
            .split(",")
            .filter(Boolean),
          seen = new Set();
        const st = of("storage").filter((d) => {
          const id = only.length
            ? d.id
            : !d.shared || d.storage === "local"
              ? d.id
              : d.storage;
          if (only.length ? !only.includes(d.id) : seen.has(id)) {
            return false;
          }
          seen.add(id);
          return d.status !== "unknown";
        });
        return tiles([
          {
            label: "CPU",
            value: `${Math.round((cpu / cpus) * 100)}%`,
            percent: (cpu / cpus) * 100,
            note: `of ${cpus} CPUs`,
          },
          {
            label: "Memory",
            ...share(
              sum(n, (d) => d.mem),
              sum(n, (d) => d.maxmem),
              0
            ),
          },
          {
            label: "Storage",
            ...share(
              sum(st, (d) => d.disk),
              sum(st, (d) => d.maxdisk),
              0
            ),
          },
        ]);
      },
      () => {
        const cols = [
            ["Name"],
            ["ID", 90],
            ["Support", 150],
            ["Server address", 190],
            ["CPU usage", 170],
            ["Memory usage", 170],
            ["Uptime", 170],
          ],
          info = new Map(
            cluster
              .getRange()
              .filter((r) => r.data.type === "node")
              .map((r) => [r.data.name, r.data])
          );
        const level = {
          c: "Community",
          b: "Basic",
          s: "Standard",
          p: "Premium",
        };
        return card(
          "pt-grid-card",
          "Nodes",
          "",
          `<table><colgroup>${cols.map(([, w]) => `<col${w ? ` style="width:${w}px"` : ""}>`).join("")}</colgroup><thead><tr>${cols.map(([n]) => `<th>${n}</th>`).join("")}</tr></thead><tbody>${of(
            "node"
          )
            .map((d) => {
              const i = info.get(d.node) ?? {},
                up = i.online ?? d.status === "online";
              return `<tr data-act="open" data-id="${esc(d.id)}">${[state(up ? "on" : "error", d.node).replace('<span class="">', '<span class="pt-strong">'), num(i.nodeid || ""), badge("secondary", level[i.level] ?? "No subscription"), num(i.ip), usage(d.cpu), usage(d.maxmem ? d.mem / d.maxmem : Number.NaN), num(long(d.uptime))].map((c) => `<td>${c}</td>`).join("")}</tr>`;
            })
            .join("")}</tbody></table>`
        );
      },
    ],
    charts: [],
    acts: { open: (el) => q("pveStdWorkspace")[0].selectById(el.dataset.id) },
  };
}

function storagePage(page) {
  const store = page.down("pveStorageStatusView").rstore,
    v = value(store);
  return {
    stores: [store],
    ready: () => v("total") !== undefined,
    parts: [
      () => {
        const kinds = strip(PVE.Utils.format_content_types(v("content")))
          .split(/,\s*/)
          .filter(Boolean);
        return tiles([
          {
            label: say("Usage", gettext("Usage")),
            ...share(v("used"), v("total")),
          },
          {
            label: say("Type", gettext("Type")),
            value: strip(
              PVE.Utils.format_storage_type(v("type"), null, { data: {} })
            ),
            note: v("shared") ? "shared" : "not shared",
          },
          {
            label: say("Content", gettext("Content")),
            value: `${kinds.length} ${kinds.length === 1 ? "type" : "types"}`,
            note: kinds.join(", "),
          },
        ]);
      },
      () =>
        v("active") === 0
          ? bannerHtml(
              "Not active",
              "Proxmox cannot reach this storage right now."
            )
          : v("used") / v("total") > 0.9
            ? bannerHtml(
                "Almost full",
                /thin/.test(v("type"))
                  ? "Guests can stop with write errors when a thin pool runs out of space."
                  : "Backups, uploads and new disks fail when the storage runs out of space."
              )
            : "",
    ],
    charts: page.query("proxmoxRRDChart"),
    tall: true,
    acts: {},
  };
}

/** Proxmox splits a wide summary into columns. Ours already fills the width, so its "Summary columns" setting decides how many charts sit side by side. */
function columns(page) {
  const n = Number.parseInt(Ext.state.Manager.get("summarycolumns"), 10);
  whenRendered(page.ptRoot, () => {
    const s = page.ptRoot.el.dom.style;
    if (n > 0) {
      s.setProperty("--charts", n);
    } else {
      s.removeProperty("--charts");
    }
  });
}
export function installSummary() {
  const U = Proxmox.Utils;
  for (const k of ["updateColumnWidth", "updateColumns"]) {
    const stock = U[k];
    if (stock) {
      U[k] = function (page) {
        return page.ptRoot ? columns(page) : stock.apply(this, arguments);
      };
    }
  }
}

export function mountSummary(page, type) {
  const spec = {
    pveNodeSummary: nodePage,
    pveGuestSummary: guestPage,
    pveDcSummary: dcPage,
    pveStorageSummary: storagePage,
  }[page.xtype](page, type);
  page.addCls("pt-summary-page");
  page.setBodyStyle("padding", 0);
  page.getDockedItems("toolbar").forEach((t) => t.hide());
  page.items.each((c) => {
    c.addCls("pt-off");
    c.hide();
  });
  const root = block("pt-summary", "<div></div>", {
    columnWidth: 1,
    padding: 0,
    minHeight: 0,
    margin: 0,
  });
  page.insert(0, root);
  page.ptRoot = root;
  columns(page);
  whenRendered(root, () => {
    const box = root.el.dom.firstElementChild,
      parts = spec.parts.map((draw) => {
        const el = document.createElement("div");
        el.className = "pt-section";
        box.append(el);
        return { el, draw };
      });
    const cards = [];
    if (spec.charts.length) {
      const bar = rangeBar(say("Usage", gettext("Usage"))),
        grid = document.createElement("div");
      grid.className = `pt-charts${spec.charts.length === 1 ? " one" : ""}`;
      box.append(bar, grid);
      for (const c of spec.charts) {
        attempt("chart", () => {
          const k = chartCard(c);
          if (spec.tall) {
            k.el.dataset.h = 240;
          }
          grid.append(k.el);
          cards.push(k);
        });
      }
      page.ptCharts = [bar, grid];
    }
    const draw = () =>
      attempt("summary", () => {
        if (page.destroyed || !spec.ready()) {
          return;
        }
        for (const p of parts) {
          patch(p.el, p.draw());
        }
        page.ptCharts?.forEach((el) => {
          const hide = spec.chartsOn && !spec.chartsOn();
          if (el.hidden !== !!hide) {
            el.hidden = !!hide;
            if (!hide) {
              cards.forEach((c) => c.draw());
            }
          }
        });
        box.classList.add("ready");
        const h = box.offsetHeight;
        if (h !== root.ptH) {
          root.ptH = h;
          page.updateLayout();
        }
      });
    page.ptDraw = draw;
    for (const s of spec.stores) {
      page.mon(s, { load: draw, datachanged: draw });
    }
    if (spec.timer) {
      const t = Ext.TaskManager.start({
        interval: spec.timer,
        run: () => (page.destroyed ? false : void draw()),
      });
      page.on("destroy", () => Ext.TaskManager.stop(t));
    }
    on(box, "click", (e) => {
      const b = e.target.closest("[data-act]");
      if (b) {
        attempt("action", () => spec.acts[b.dataset.act]?.(b));
      }
    });
    page.on("destroy", () => cards.forEach((c) => c.stop()));
    draw();
    cards.forEach((c) => c.draw());
  });
}
