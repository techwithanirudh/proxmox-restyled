import { chartCard } from "./chart.js";
import { attempt, block, esc, icon, q, strip } from "./dom.js";
import { mountLog } from "./log.js";
import { english, say, sentence, renamed } from "./strings.js";

const VERB = { Create: "Create", Add: "Add", Edit: "Edit", Remove: "Remove" };
const ROLE = {
  cancel: /^(Cancel|No|Close|Abort)$/i,
  danger:
    /^(Stop|Remove|Destroy|Delete|Erase|Wipe|Reset|Rollback|Roll back|Force stop)\b/i,
};
const DANGER_TEXT =
  /\b(stop|remove|destroy|delete|erase|wipe|rollback|data loss|permanently|reset)\b/i;
const SHOWN = /\.(TokenShow|TfaRecoveryShow|PBSKeyShow|ClusterInfoWindow)$/;
const selected = () =>
  Ext.getCmp("content")?.items.getAt(0)?.pveSelNode?.data ??
  q("pveResourceTree")[0]?.getSelection()[0]?.data ??
  {};
const guestName = () => {
  const d = selected();
  return d.name || d.storage || d.node || "";
};

const WORDS = {
  "PVE.qemu.CreateWizard": {
    title: "Create virtual machine",
    fields: { pool: { emptyText: "None" }, name: { emptyText: "web-01" } },
    step: [
      "Name it and choose where it runs.",
      "Choose what to install.",
      "Pick the machine type and firmware.",
      "Set the size and where it is stored.",
      "Choose how much processor it gets.",
      "Choose how much memory it gets.",
      "Connect it to a bridge.",
      "Check the details, then create it.",
    ],
  },
  "PVE.lxc.CreateWizard": {
    title: "Create container",
    fields: { pool: { emptyText: "None" } },
    step: [
      "Name it and choose where it runs.",
      "Choose the system image.",
      "Set the size and where it is stored.",
      "Choose how much processor it gets.",
      "Choose how much memory it gets.",
      "Connect it to a bridge.",
      "Set how it finds names.",
      "Check the details, then create it.",
    ],
  },
  "PVE.qemu.HDEdit": {
    title: (w) =>
      w.confid && !/^unused/.test(w.confid)
        ? "Edit hard disk"
        : "Add hard disk",
    note: (w) =>
      w.confid
        ? `${w.confid ?? "Disk"} on ${guestName()}. Some changes apply after the next restart.`
        : "",
  },
  "PVE.window.Snapshot": {
    title: "Take snapshot",
    note: () => `Saves the state of ${guestName()} so you can roll back to it.`,
    submit: "Take snapshot",
    order: ["snapname", "description", "vmstate"],
    fields: {
      vmstate: { boxLabel: "Include memory", cls: "pt-as-switch" },
      description: {
        emptyText: "What is about to change?",
        height: 108,
        grow: false,
      },
    },
  },
  "Proxmox.window.TaskProgress": {
    title: (w) =>
      sentence(
        strip(w.title)
          .replace(/^[^:]+: /, "")
          .replace(/ - (\w)/, (_, c) => ` ${c.toLowerCase()}`)
      ),
    width: 400,
    quiet: true,
  },
  "PVE.window.Backup": {
    title: () => `Back up ${guestName()}`,
    note: () => "Runs once, right away. Scheduled jobs are under Datacenter.",
    submit: "Back up",
    width: 576,
    fields: {
      protected: { boxLabel: "Protect from automatic removal" },
      "notes-template": { height: 87 },
    },
  },
};

/** Proxmox 9.3 builds "Add storage" as a wizard of its own class. */
const isWizard = (w) =>
  w instanceof PVE.window.Wizard ||
  (!!PVE.storage?.AddWizard && w instanceof PVE.storage.AddWizard);
const ASK =
    "Apply|Arm|Delete|Detach|Disable|Disarm|Enable|Reboot|Remove|Reset|Send|Shutdown|Unlock|Wipe",
  GUEST_VERB =
    /^(Destroy|Hibernate|Pause|Reboot|Reset|Restore|Resume|Rollback|Shutdown|Start|Stop|Suspend)$/;
const questionHtml = (html) => {
  const guest = html.match(/^((?:VM|CT) [^<]+?) - (.+)$/s);
  if (guest) {
    const [, name, tail] = guest,
      verb = Object.values(Proxmox.Utils.task_desc_table)
        .map((d) => Array.isArray(d) && d[1])
        .filter((v) => v && tail.startsWith(v))
        .sort((a, b) => b.length - a.length)[0];
    if (!verb) {
      return null;
    }
    const [, to, rest] = tail
      .slice(verb.length)
      .match(/^(?: ('.+?'|&#39;.+?&#39;))?[.?]?\s*(.*)$/s);
    const become = verb.match(/^Convert( to .+)$/);
    if (become) {
      return { verb: "Convert", rest, title: `Convert ${name}${become[1]}?` };
    }
    return {
      verb,
      rest,
      title: GUEST_VERB.test(verb)
        ? `${sentence(verb)} ${name}${to ? ` to ${to}` : ""}?`
        : `${name} - ${verb}${to ? ` ${to}` : ""}`,
    };
  }
  const [, asked, loss = ""] = html.match(
      /^(.+?)(?:[.?]?(?:<br>|\s)(This will permanently .+|The saved VM state .+))?$/s
    ),
    plain = asked.match(
      /^(?:(?:Are you sure you want|Do you want) to )?([^<?]+)\??$/
    ),
    line = plain && plain[1][0].toUpperCase() + plain[1].slice(1),
    verb = line?.match(new RegExp(`^(${ASK})\\b`))?.[1];
  if (
    line &&
    !/\. /.test(line) &&
    strip(line).length <= 110 &&
    (verb || asked.endsWith("?"))
  ) {
    return {
      title: `${verb ? line.replace(verb, sentence(verb)) : line}?`,
      verb,
      rest: loss,
    };
  }
  const late = html.match(new RegExp(`want to (${ASK})\\b`, "i"))?.[1];
  return late ? { verb: late[0].toUpperCase() + late.slice(1) } : null;
};
const titleOf = (t) => {
  const s = strip(t),
    m = s.match(/^(Create|Add|Edit|Remove): (.+)$/);
  if (!m) {
    return sentence(s);
  }
  const rest = sentence(m[2]);
  return `${VERB[m[1]]} ${/^[A-Z][a-z]+$/.test(rest.split(" ")[0]) && !/^(Active|Linux|Ceph|Let|Debian|Proxmox|Intel)/.test(rest) ? rest[0].toLowerCase() + rest.slice(1) : rest}`;
};
const header = (title, note) =>
  `<span class="pt-dlg-title">${esc(title)}</span>${note ? `<span class="pt-dlg-note">${esc(note)}</span>` : ""}`;
const flat = (b) =>
  []
    .concat(b ?? [])
    .flatMap((x) =>
      x?.items && !x.isComponent && !x.menu ? [].concat(x.items) : [x]
    )
    .filter(Boolean);
const textOf = (b) => strip(b.text ?? "");

function footer(win, words) {
  if (!win.buttons && !win.fbar && SHOWN.test(win.$className)) {
    const docked = [].concat(win.dockedItems ?? []),
      bar = docked.find((d) => d.dock === "bottom" && !d.isComponent);
    if (bar) {
      win.dockedItems = docked.filter((d) => d !== bar);
      win.buttons = bar.items;
    }
  }
  const source = win.buttons ? "buttons" : win.fbar ? "fbar" : null;
  if (!source) {
    return;
  }
  const list = flat(win[source]).filter(
      (b) => b !== "->" && b !== "-" && b !== " "
    ),
    isHelp = (b) =>
      b.xtype === "proxmoxHelpButton" || b.isXType?.("proxmoxHelpButton");
  const help = list.filter(isHelp),
    checks = list.filter(
      (b) => /checkbox/.test(b.xtype ?? "") || b.isXType?.("checkbox")
    ),
    buttons = list.filter((b) => !help.includes(b) && !checks.includes(b));
  const set = (b, cfg) => {
    if (b.isComponent) {
      if (cfg.cls) {
        b.addCls(cfg.cls);
      }
      if (cfg.text) {
        b.setText(cfg.text);
      }
      return b;
    }
    return { ...b, ...cfg, cls: `${b.cls ?? ""} ${cfg.cls ?? ""}` };
  };
  let cancel = buttons.find((b) => ROLE.cancel.test(textOf(b)));
  const rest = buttons.filter((b) => b !== cancel),
    main = rest.at(-1);
  const wizard = isWizard(win);
  cancel = cancel
    ? set(cancel, { cls: "pt-dlg-cancel", text: sentence(textOf(cancel)) })
    : /^(Ok|OK|Done|Close)$/.test(textOf(main ?? {})) &&
        !(win instanceof Proxmox.window.Edit)
      ? null
      : {
          xtype: "button",
          text:
            words?.quiet || SHOWN.test(win.$className)
              ? gettext("Close")
              : gettext("Cancel"),
          cls: "pt-dlg-cancel",
          handler: () => win.close(),
        };
  const save = { OK: "Save", Finish: "Create", Ok: "Done" };
  const out = rest.map((b) => {
    const t = textOf(b),
      primary =
        (b === main && !words?.quiet) || (wizard && b.itemId === "next");
    return set(b, {
      iconCls: b.isComponent ? undefined : "",
      cls: primary
        ? ROLE.danger.test(t)
          ? "pt-dlg-danger"
          : "pt-dlg-primary"
        : "pt-dlg-plain",
      text:
        b === main && words?.submit
          ? words.submit
          : say(save[t] ?? sentence(t), t),
    });
  });
  checks.forEach((c) => {
    c.boxLabelAlign = "after";
    if (c.boxLabel === gettext("Advanced")) {
      c.boxLabel = say("Show advanced options", c.boxLabel);
      c.cls = `${c.cls ?? ""} pt-dlg-adv`;
    }
  });
  help.forEach((h) => {
    if (h.isComponent) {
      h.addCls("pt-dlg-help");
    } else {
      h.cls = "pt-dlg-help";
    }
  });
  win.buttons = undefined;
  win.fbar = {
    cls: "pt-dlg-foot",
    height: 43,
    items: [
      ...(cancel ? [cancel] : []),
      ...help,
      { xtype: "tbfill" },
      ...checks,
      ...out,
    ],
  };
  win.ptFoot = true;
  win.addCls?.("pt-has-foot");
  win.cls = `${win.cls ?? ""} pt-has-foot`;
}

function dress(win) {
  if (
    win.ptDressed ||
    win.isToast ||
    /Toast|LoginWindow$/.test(win.$className) ||
    win.isXType("messagebox") ||
    win.xtype === "toast"
  ) {
    return;
  }
  win.ptDressed = true;
  const words = WORDS[win.$className],
    steps = words?.step;
  win.cls = `${win.cls ?? ""} pt-dlg${isWizard(win) ? " pt-wizard" : ""}`;
  win.ptWords = words;
  if (win.title || words) {
    const title = words
        ? typeof words.title === "function"
          ? words.title(win)
          : words.title
        : titleOf(win.title),
      plain = strip(win.title);
    const note = steps
      ? `Step 1 of ${steps.length}. ${steps[0]}`
      : words?.note?.(win);
    win.title = say(header(title, note), header(plain));
    win.ptTitle = title;
    win.iconCls = undefined;
  }
  if (words?.width) {
    win.width = words.width;
  }
  win.padding = 6;
  win.border = false;
  win.shadow = false;
  win.bodyBorder = false;
  footer(win, words);
}

const ends = (c) => {
  if (
    c.isXType("tablepanel") ||
    !c.items?.getCount ||
    c.isXType("fieldcontainer")
  ) {
    return [c];
  }
  const shown = c.items.items.filter(
    (i) => !i.hidden && !/hidden/.test(i.xtype ?? "")
  );
  return c.isXType("tabpanel")
    ? shown.flatMap(ends)
    : shown.length
      ? ends(shown.at(-1))
      : [];
};

function settle(win) {
  if (!win.ptDressed) {
    return;
  }
  const form = win.down("> form") ?? win.down("> inputpanel"),
    edit = win instanceof Proxmox.window.Edit,
    wizard = isWizard(win),
    tables = win
      .query("tablepanel")
      .filter(
        (t) => !t.floating && !t.pickerField && !t.up("[floating]:not(window)")
      ),
    grids = tables.length;
  if (!edit && !wizard) {
    if (form) {
      if (form.bodyPadding) {
        form.bodyPadding = "2 18 0 18";
      }
      if (!grids) {
        win.height = undefined;
        if (form.width > 0) {
          form.width = undefined;
        }
      }
    } else {
      const parts = win.items.items.filter((c) => !c.hidden);
      win.bodyPadding = `2 18 ${parts.at(-1)?.items?.last?.()?.isXType("field") ? 0 : 18} 18`;
      parts.forEach((c, i) => {
        if (/^\d+ 10 \d+ 10$/.test(c.padding)) {
          c.padding =
            c.html && !c.userCls && i < parts.length - 1
              ? "0 0 16 0"
              : undefined;
        }
      });
    }
    if (form) {
      win.items.each((c) => {
        if (c.isXType("tablepanel")) {
          c.margin = "0 18 18 18";
        } else if (c.userCls === "pmx-hint") {
          c.margin = `${win.down("> form")?.items.last()?.isXType("field") ? 0 : 18} 18 18 18`;
          c.padding = undefined;
        }
      });
    }
    win.query("textarea[grow=true]").forEach((t) => {
      t.grow = false;
      t.height = 108 + 29;
    });
    win.query("container > button[cls~=proxmox-inline-button]").forEach((b) => {
      b.width = 124;
      if (b.ownerCt.layout?.type === "hbox") {
        b.ownerCt.layout.align = "middle";
      }
    });
    if (win.maxHeight) {
      win.maxHeight = Math.max(win.maxHeight, 560);
    }
    if (win instanceof PVE.window.BulkAction) {
      win.height = 760;
      attempt("bulk", () => bulk(win));
    }
    if (!grids && !(win.width >= 460) && win.down("field")) {
      win.width = 460;
    }
    if (form?.layout?.type === "hbox") {
      sides(form);
    } else {
      win.items.each((c) => {
        if (c.isXType("field")) {
          c.width = "100%";
        }
      });
    }
  }
  if (form && !form.bodyPadding && win.bodyPadding === 10) {
    win.bodyPadding = "2 18 0 18";
  }
  if (form && !wizard) {
    ends(form).forEach((c) => {
      if (c.isXType("tablepanel")) {
        c.margin = "0 0 18 0";
      }
    });
  }
  win.query("field,fieldcontainer").forEach((c) => {
    if (
      !c.rendered &&
      /^0 0 (5|10)(px)? 0$/.test(c.margin) &&
      !c.ownerCt.isXType("fieldcontainer")
    ) {
      c.margin = undefined;
    }
  });
  win.items.each((c) => {
    if (c.style?.["font-family"] === "monospace") {
      c.style = { ...c.style, padding: null, "font-family": null };
      c.addCls("pt-plain-text");
    }
  });
  win.query("proxmoxJournalView, proxmoxLogView").forEach((p) => {
    win.width = Math.max(win.width, 880);
    win.height = Math.max(win.height, 500);
    win.minWidth = 640;
    win.minHeight = 320;
    attempt("log", () => mountLog(p, undefined, p.isXType("proxmoxLogView")));
  });
  tables.forEach((t) =>
    t.getDockedItems('toolbar[dock="bottom"]').forEach((b) => {
      b.padding = "12 0 0";
    })
  );
  win.query("button").forEach((b) => {
    if (
      !b.up("toolbar[cls~=pt-dlg-foot]") &&
      typeof b.text === "string" &&
      b.text
    ) {
      b.setText(sentence(b.text));
    }
  });
  if (!wizard) {
    win.query("tabpanel").forEach((t) => {
      if (
        !t.bodyPadding &&
        t.items.items.some((c) => c.isXType("tablepanel"))
      ) {
        t.getTabBar().addCls("pt-gap");
      }
    });
  }
  let moved = false,
    touched = false,
    capped = false;
  const inside = (y) =>
    Math.max(16, Math.min(y, Ext.getBody().getHeight() - 16 - win.getHeight()));
  const place = () => {
    const max = Ext.getBody().getHeight() - 32;
    if (win.getHeight() > max) {
      if (edit) {
        win.setScrollable("y");
        win.addCls("pt-scrolls");
        capped = true;
      }
      win.setHeight(max);
    }
    if (moved) {
      return;
    }
    if (wizard) {
      win.setPosition(
        Math.round((Ext.getBody().getWidth() - win.getWidth()) / 2),
        inside(64)
      );
    } else if (touched) {
      win.setY(inside(win.getY()));
    } else {
      win.center();
    }
  };
  if (edit) {
    win.formPanel.on("resize", (f, w, h) => {
      if (
        capped &&
        h + win.getHeight() - win.body.getHeight() <
          Ext.getBody().getHeight() - 32
      ) {
        capped = false;
        win.removeCls("pt-scrolls");
        setTimeout(() => !win.destroyed && win.setHeight(null), 0);
      }
    });
  }
  win.on("show", () => {
    const own = () => {
        moved = true;
      },
      touch = () => {
        touched = true;
      };
    win.dd?.on("dragstart", own);
    win.resizer?.on("beforeresize", own);
    for (const e of ["mousedown", "keydown"]) {
      win.el.dom.addEventListener(e, touch, true);
    }
    place();
  });
  win.on("resize", () => {
    if (win.isVisible()) {
      place();
    }
  });
}

const pull = (c) => {
  c.ownerCt.remove(c, false);
  c.anchor = c.flex = c.width = undefined;
  c.setMargin(0);
  c.setStyle({ padding: 0 });
  return c;
};

const FILTERS = [
  "namefilter",
  "statusfilter",
  "typefilter",
  "poolfilter",
  "hastatefilter",
  "includetagfilter",
  "excludetagfilter",
  "clearBtn",
];
function bulk(win) {
  const form = win.formPanel,
    table = win.down("vmselector"),
    set = form.down("#filters"),
    filters = FILTERS.map((id) => set?.down(`#${id}`)),
    lines = form.query("> fieldcontainer");
  if (!table || !filters.every(Boolean)) {
    return;
  }
  const all = lines.flatMap((c) => c.query("> field")),
    warning = all.filter((f) => f.itemId === "lxcwarning"),
    fields = all.filter((f) => !warning.includes(f)),
    force = fields.find((f) => f.name === "force-stop");
  if (force) {
    force.hideLabel = true;
  }
  fields.forEach(pull);
  for (const f of warning) {
    f.ownerCt.remove(f, false);
    f.flex = undefined;
    f.setMargin("0 0 16 0");
  }
  lines.forEach((c) => form.remove(c));
  form.insert(0, [...rows(fields, []), ...warning]);
  filters.forEach(pull);
  set.removeAll();
  set.setLayout("auto");
  set.add({
    xtype: "container",
    cls: "pt-form-grid pt-filters",
    layout: "auto",
    items: filters,
  });
  table.minHeight = 180;
}

function sides(form) {
  const [a, b, more] = form.items.items;
  if (
    !b ||
    more ||
    ![a, b].every(
      (c) =>
        c.xtype === "container" &&
        c.items?.getCount() &&
        c.items.items.every(
          (f) => f.isXType("field") || f.isXType("pveDiskStorageSelector")
        )
    )
  ) {
    return;
  }
  const take = (c) =>
      c.items.getRange().map((f) => {
        c.remove(f, false);
        f.anchor = undefined;
        return f;
      }),
    grids = rows(take(a), take(b));
  form.removeAll();
  form.setLayout("auto");
  form.add(grids);
}

function fitWizard(win) {
  const tabs = win.down("#wizcontent"),
    words = win.ptWords;
  tabs.getTabBar().addCls("pt-steps");
  const fit = () =>
    attempt("wizard", () => {
      if (win.destroyed || !tabs.rendered) {
        return;
      }
      const card = tabs.getActiveTab(),
        i = tabs.items.indexOf(card);
      win.toggleCls("pt-no-adv", !!card.down("> grid"));
      if (words?.step) {
        win.setTitle(
          say(
            header(
              win.ptTitle,
              `Step ${i + 1} of ${tabs.items.getCount()}. ${words.step[i] ?? ""}`
            ),
            win.title
          )
        );
      }
      const multi = /^pveMulti/.test(card.xtype);
      const top =
          card.el.dom.getBoundingClientRect().top -
          (card.body?.dom.scrollTop ?? 0),
        bottoms = (
          multi
            ? (card.query("inputpanel").find((p) => p.isVisible(true)) ?? card)
            : card
        )
          .query(
            "field,fieldcontainer,fieldset,tablepanel,button,component[cls~=pmx-hint]"
          )
          .filter(
            (c) =>
              c.rendered &&
              !c.floating &&
              c.isVisible(true) &&
              !c.el.dom.parentElement.closest(".x-grid-view")
          )
          .map((c) => c.el.dom.getBoundingClientRect().bottom);
      const used = win.el.dom.offsetHeight - card.el.dom.offsetHeight,
        want = Math.round(
          Math.max(...bottoms) -
            top +
            18 +
            (win.el.dom.querySelector(".pt-dlg-adv") ? (multi ? 43 : 33) : 0) +
            used
        ),
        max = Ext.getBody().getHeight() - 48,
        h = Math.min(Math.max(want, multi ? 480 : 300), max);
      card.toggleCls("pt-tall", !multi && want > max);
      win.toggleCls("pt-scrolls", !multi && want > max);
      if (multi) {
        card
          .query("inputpanel")
          .find((p) => p.isVisible(true))
          ?.toggleCls("pt-squeeze", want > max);
      }
      if (
        !multi &&
        card
          .query("tablepanel")
          .some(
            (t) =>
              !t.floating &&
              !t.pickerField &&
              t.isVisible(true) &&
              (t.ownerCt === card || t.flex)
          )
      ) {
        if (win.height !== 600) {
          win.setHeight(600);
        }
        return;
      }
      if (Number.isFinite(h) && Math.abs(h - win.getHeight()) > 1) {
        win.setHeight(h);
      }
    });
  const applyBindings = () =>
    attempt("wizard", () =>
      [win, ...win.query("component")].forEach((c) =>
        c.getViewModel?.()?.notify()
      )
    );
  const refit = () => {
    applyBindings();
    fit();
    fit();
    requestAnimationFrame(fit);
    setTimeout(fit, 150);
  };
  tabs.on("tabchange", refit);
  win.on("show", refit, null, { single: true });
  win.on("resize", () => setTimeout(fit, 30), null, { single: true });
  win.query("pveTagEditContainer").forEach((t) =>
    t.on("resize", () =>
      setTimeout(() => {
        fit();
        if (t.el.contains(document.activeElement)) {
          t.el.dom.scrollIntoView({ block: "nearest" });
        }
      }, 0)
    )
  );
  const cb = win.query("checkbox").find((c) => c.hasCls("pt-dlg-adv"));
  cb?.on("change", () => {
    requestAnimationFrame(fit);
    setTimeout(fit, 170);
  });
}

function tune(win) {
  const words = win.ptWords;
  if (!words?.fields || !english()) {
    return;
  }
  const field = (name) => win.down(`field[name=${name}]`);
  for (const [name, cfg] of Object.entries(words.fields)) {
    const f = field(name);
    if (f) {
      Object.assign(f, cfg, { cls: `${f.cls ?? ""} ${cfg.cls ?? ""}` });
    }
  }
  words.order?.forEach((name, i) => {
    const f = field(name);
    if (f) {
      f.ownerCt.move(f, i);
    }
  });
  const notes = win instanceof PVE.window.Backup && field("notes-template"),
    hint = notes && notes.next("box");
  if (hint) {
    hint.hide();
    notes.afterLabelTextTpl = `<span class="pt-hint" data-qtip="${esc(hint.html)}">${icon("ph:question", 14)}</span>`;
  }
}

const isCheck = (c) =>
  /checkbox/i.test(c.xtype ?? "") || !!c.isXType?.("checkboxfield");
const isHidden = (c) => c.hidden === true || /hidden/.test(c.xtype ?? "");
const pack = (grid) => {
  const inner = grid.el.dom.querySelector(".x-autocontainer-innerCt"),
    cells = [...inner.children]
      .flatMap((e) =>
        e.classList.contains("pt-stack")
          ? [...e.querySelectorAll(":scope > .x-form-item")]
          : [e]
      )
      .filter((e) => e.checkVisibility());
  const three =
    cells.length === 3 && grid.getWidth() > 600 && !!grid.up("[cls~=pt-group]");
  let changed = inner.classList.contains("pt-three") !== three;
  // Through Ext: it writes its own class list back on focus, without a class it was not told about.
  Ext.get(inner).toggleCls("pt-three", three);
  Ext.get(inner).toggleCls("pt-none", !cells.length);
  cells.forEach((e, i) => {
    const wide = !three && i === cells.length - 1 && i % 2 === 0;
    if (e.classList.contains("pt-wide") !== wide) {
      Ext.get(e).toggleCls("pt-wide", wide);
      changed = true;
    }
  });
  if (changed) {
    setTimeout(() => !grid.destroyed && grid.updateLayout(), 0);
  }
};
const isSpacer = (c) =>
  /^(displayfield|box)$/.test(c.xtype ?? "") &&
  !c.name &&
  !c.itemId &&
  !c.reference &&
  !c.bind &&
  !c.fieldLabel &&
  !c.value &&
  !c.html &&
  !c.autoEl;
export function rows(left, right) {
  const [a, b] = [left, right].map((l) =>
    flatList(l).filter((c) => !isSpacer(c))
  );
  for (const c of [...a, ...b]) {
    if (c.xtype === "displayfield" && typeof c.value === "string") {
      c.value = c.value.replace(/:$/, "");
    }
  }
  const needsColumns = (l) =>
    l.some(
      (c) =>
        /radio|grid$/i.test(c.xtype ?? "") ||
        !!c.isXType?.("tablepanel") ||
        (Array.isArray(c.items) && needsColumns(c.items))
    );
  const grid = (cls, items, more) => ({
    xtype: "container",
    cls: `pt-form-grid ${cls}`,
    layout: "auto",
    defaultType: "panel",
    items,
    ...more,
  });
  if (needsColumns(a) || needsColumns(b)) {
    return [
      grid(
        "pt-sides",
        [a, b].filter((l) => l.length).map((l) => grid("pt-stacked", l))
      ),
    ];
  }
  const titled = (c) =>
    c.xtype === "displayfield" &&
    !c.name &&
    !c.fieldLabel &&
    !c.bind &&
    typeof c.value === "string" &&
    c.value.length < 24;
  const runs = [a, b].map((l) =>
      l
        .filter((c) => !titled(c))
        .reduce((out, c) => {
          if (isHidden(c) && out.length) {
            out.at(-1).push(c);
          } else {
            out.push([c]);
          }
          return out;
        }, [])
    ),
    out = [];
  for (let i = 0; i < Math.max(...runs.map((r) => r.length)); i++) {
    runs.forEach((r) => r[i] && out.push(...r[i]));
  }
  return [
    grid(
      "",
      out.filter((c) => !isCheck(c)),
      { listeners: { afterlayout: pack } }
    ),
    grid("checks", out.filter(isCheck)),
  ].filter((g) => g.items.length);
}
const flatList = (l) => [].concat(l ?? []).filter(Boolean);

const GROUPS = [
  ["Start and shutdown", ["onboot", "order", "up", "down"]],
  ["Sign-in", ["password", "confirmpw", "ssh-public-keys", "file"]],
  ["Contact details", ["firstname", "lastname", "email"]],
  ["Connection", ["server1", "server2", "port", "mode", "verify"], /LDAP|AD/],
  [
    "Mail server",
    ["server", "mode", "port", "authentication", "username", "password"],
    /Smtp/,
  ],
  ["Addresses", ["cidr", "gateway", "cidr6", "gateway6"]],
  [
    "Override device IDs",
    ["vendor-id", "device-id", "sub-vendor-id", "sub-device-id"],
  ],
];
const hideEmpty = (group) => {
  const [title, ...rest] = group.items.items,
    empty = !rest.some(
      (c) =>
        c.isVisible() &&
        (!c.items || c.query("component").some((f) => f.isVisible(true)))
    );
  if (title.el.isVisible() === empty) {
    title.el.setDisplayed(!empty);
    requestAnimationFrame(() => !group.destroyed && group.updateLayout());
  }
};
const group = (title, items) => ({
  xtype: "container",
  cls: "pt-group",
  layout: "anchor",
  defaultType: "container",
  items: [{ xtype: "box", cls: "pt-group-title", html: title }, ...items],
  listeners: { afterlayout: hideEmpty },
});
function split(panel, left, right, alone) {
  const columns = [flatList(left), flatList(right)],
    names = new Set(columns.flat().map((c) => c.name)),
    found = GROUPS.filter(
      ([, list, where]) =>
        (!where || where.test(panel.$className)) &&
        list.filter((n) => names.has(n)).length > 1
    ),
    place = new Map();
  for (const l of columns) {
    let last = null;
    for (const c of l) {
      if (c.name || !/button|hidden/.test(c.xtype ?? "")) {
        const own = found.find(([, list]) => list.includes(c.name));
        last = own ? { at: own[1].indexOf(c.name), own } : null;
      }
      place.set(c, last);
    }
  }
  const groups = found.map((g) => {
      const list = columns
          .flat()
          .filter((c) => place.get(c)?.own === g)
          .toSorted((x, y) => place.get(x).at - place.get(y).at),
        fields = rows(list, []);
      return group(
        english() ? g[0] : "",
        isCheck(list[0]) ? fields.toReversed() : fields
      );
    }),
    rest = columns.map((l) => l.filter((c) => !place.get(c)));
  return alone || groups.length > 1 || rest.flat().length
    ? { groups, rest }
    : { groups: [], rest: columns };
}
function weave(panel) {
  if (!panel.items && panel.column1 && !panel.column4) {
    const below = flatList(panel.columnB),
      { groups, rest: own } = split(
        panel,
        panel.column1,
        panel.column2,
        !!panel.columnT
      ),
      grids = rows(...own),
      checks = grids.filter((g) => /checks/.test(g.cls)),
      fields = grids.filter((g) => !checks.includes(g));
    const rest = below.findIndex(
        (c) =>
          !/^(textarea|textareafield|textfield|proxmoxtextfield|box)$/.test(
            c.xtype ?? ""
          )
      ),
      cut = rest === -1 ? below.length : rest;
    panel.items = [
      ...flatList(panel.columnT),
      ...fields,
      ...below.slice(0, cut),
      ...checks,
      ...below.slice(cut),
      ...groups,
    ];
  }
  if (panel.advancedItems) {
    panel.advancedItems = [
      group(gettext("Advanced"), flatList(panel.advancedItems)),
    ];
  } else if (
    panel.advancedColumn1 ||
    panel.advancedColumn2 ||
    panel.advancedColumnB
  ) {
    const { groups, rest } = split(
        panel,
        panel.advancedColumn1,
        panel.advancedColumn2,
        true
      ),
      more = [
        ...(rest.flat().length ? rows(...rest) : []),
        ...flatList(panel.advancedColumnB),
      ];
    panel.advancedItems = [
      ...groups,
      ...(more.length ? [group(gettext("Advanced"), more)] : []),
    ];
  }
}

export function installDialogs() {
  // Proxmox's fields look for a partner "next to" them (Mode switches Verify certificate on and off). We moved it, so look in the whole form.
  for (const name of ["nextSibling", "previousSibling"]) {
    const p = Ext.Component.prototype,
      find = p[name];
    p[name] = p[name === "nextSibling" ? "next" : "prev"] = function (
      selector
    ) {
      return (
        find.apply(this, arguments) ??
        ((selector &&
          this.up?.("container[cls~=pt-form-grid]") &&
          this.up("inputpanel")?.down(selector)) ||
          null)
      );
    };
  }
  const patch = (cls, before, after) => {
    const p = cls.prototype,
      init = p.initComponent;
    p.initComponent = function () {
      if (before) {
        attempt("dialog", () => before(this));
      }
      init.apply(this, arguments);
      if (after) {
        attempt("dialog", () => after(this));
      }
    };
  };
  const focusTarget = Ext.window.Window.prototype.getDefaultFocus;
  Ext.window.Window.prototype.getDefaultFocus = function () {
    const field = focusTarget.call(this);
    if (field?.isXType?.("combobox") && !this.containsFocus) {
      // Proxmox opens an editable list when it gets focus, here over the dialog.
      field.skip_expand_on_focus = true;
    }
    return field;
  };
  const resizable = Ext.window.Window.prototype.initResizable;
  Ext.window.Window.prototype.initResizable = function (cfg) {
    resizable.call(this, {
      ...(typeof cfg === "object" ? cfg : {}),
      dynamic: true,
    });
    const t = this.resizer?.resizeTracker;
    if (t) {
      t.minWidth = Math.max(t.minWidth, Math.min(400, +this.width || 400));
      t.minHeight = Math.max(t.minHeight, Math.min(240, +this.height || 240));
    }
  };
  patch(Ext.window.Window, dress, (w) => {
    settle(w);
    tune(w);
  });
  patch(Proxmox.panel.InputPanel, weave);
  for (const cls of [Ext.form.field.Base, Ext.form.FieldContainer]) {
    const p = cls.prototype,
      before = p.beforeRender;
    p.beforeRender = function () {
      if (this.userCls === "pmx-hint" && typeof this.value === "string") {
        this.setValue(this.value.replaceAll(/\.(?=[A-Z][a-z]+ )/g, ". "));
      } // Proxmox glues some sentences together
      if (
        (this.labelAlign !== "top" &&
          this.up("window") &&
          !this.up("toolbar") &&
          !this.up("pveCorosyncLinkSelector")) ||
        this.up("toolbar")?.ptFilters
      ) {
        this.labelAlign = "top";
      }
      return before.apply(this, arguments);
    };
  }
  patch(
    Ext.form.FieldContainer,
    (f) => {
      if (f.layout === "vbox" || f.layout?.type === "vbox") {
        f.ptVbox = true;
        f.cls = `${f.cls ?? ""} pt-vbox`;
        f.layout = { type: "vbox", align: "stretch" };
      }
    },
    (f) => {
      if (f.ptVbox) {
        f.items.each((c, i) => {
          c.margin = i ? "8 0 0 0" : 0;
          if (c.isXType("fieldcontainer")) {
            c.height = 36;
          }
        });
      }
      if (f.layout?.type !== "hbox") {
        return;
      }
      const [first] = f.items.items;
      if (first?.xtype === "box" && first.flex && !first.html) {
        first.hide();
      }
      f.items.each((c, i) => {
        if (
          i &&
          (!c.margin || c.isXType("button")) &&
          !f.items.getAt(i - 1).hidden
        ) {
          c.margin = "0 0 0 8";
        }
      });
    }
  );
  patch(PVE.window.ScheduleSimulator, undefined, (w) => {
    w.lookup("grid").ptCard = [
      "ph:calendar-blank",
      say("No runs to show", gettext("No simulation done")),
      say("Choose a schedule, then Simulate.", ""),
    ];
  });
  patch(PVE.form.CorosyncLinkSelector, undefined, (p) => {
    p.bodyPadding = "4 1";
    const [shown, number, net, remove, text] = p.items.items;
    if (!text.text) {
      text.hide();
    }
    shown.width = 64;
    number.width = 112;
    shown.labelWidth = number.labelWidth = 36;
    net.width = undefined;
    net.flex = 1;
    net.margin = "0 8";
    remove.width = 36;
    remove.height = 36;
  });
  patch(PVE.qemu.OSPanel, undefined, (p) => {
    p.items.each((c, i) => {
      c.padding = i ? "0 0 0 8" : "0 8 0 0";
    });
    p.query("displayfield").forEach((f) => {
      if (/:$/.test(f.value)) {
        f.setValue(f.value.slice(0, -1));
      }
    });
  });
  for (const cls of [PVE.qemu.MultiHDPanel, PVE.lxc.MultiMPPanel]) {
    const p = cls.prototype,
      { add } = p;
    p.add = function (c) {
      if (c && !c.isComponent && c.itemId) {
        c.padding = "0 0 0 16";
      }
      return add.apply(this, arguments);
    };
  }
  patch(PVE.ClusterJoinNodeWindow, undefined, (w) => {
    const pair = w.down("field[name=hostname]").ownerCt;
    pair.width = undefined;
    pair.margin = "0 0 10 0";
    pair.items.each((c, i) => {
      c.margin = i ? "0 0 20 8" : "0 8 20 0";
    });
  });
  const setText = Ext.toolbar.TextItem.prototype.setText;
  Ext.toolbar.TextItem.prototype.setText = function (t) {
    return setText.call(this, renamed(t));
  };
  patch(PVE.dc.BackupEdit, undefined, (w) => {
    const list = w.down("vmselector"),
      mode = w.down("[name=selMode]"),
      pool = w.down("[name=pool]"),
      show = () =>
        list.setHidden(
          mode.getValue() === "all" ||
            (mode.getValue() === "pool" && !pool.getValue())
        );
    mode.on("change", show);
    pool.on("change", show);
    show();
    w.down("[name=node]").setEmptyText(say("All nodes", gettext("All")));
  });
  PVE.form.CalendarEvent.prototype.emptyText = say(
    "Pick one or type",
    gettext("Editable")
  );
  patch(Proxmox.form.KVComboBox, (c) => {
    c.comboItems = c.comboItems?.map(([value, text, ...rest]) => [
      value,
      renamed(text),
      ...rest,
    ]);
  });
  if (PVE.Utils.sdndnsSchema?.powerdns) {
    PVE.Utils.sdndnsSchema.powerdns.name = "PowerDNS";
  }
  patch(PVE.window.Migrate, undefined, (w) => {
    w.lookupReference("migrationMode").renderer = renamed;
  });
  patch(Ext.toolbar.TextItem, (t) => {
    if (t.text === `${gettext("Search")}:`) {
      t.hidden = true;
    }
  });
  patch(PVE.ceph.Install, undefined, (w) => {
    const words = w.items.getAt(0),
      set = words.setHtml;
    words.setHtml = function (html) {
      const [first, ...rest] = strip(html.replace("<br>", " ")).split(
        /(?<=[.?!。]) */
      );
      return set.call(
        this,
        `${icon("ph:hard-drives", 40)}<h2>${esc(first.replace(/\.$/, ""))}</h2><p>${esc(rest.join(" "))}</p>`
      );
    };
  });
  patch(PVE.form.DiskStorageSelector, (c) => {
    c.defaults = { ...c.defaults, margin: "0 0 20 0" };
    c.cls = `${c.cls ?? ""} pt-stack`;
  });
  patch(
    Proxmox.window.Edit,
    (w) => {
      w.bodyPadding = 0;
      flatList(w.items).forEach((t) => {
        if (t.xtype === "tabpanel" && t.bodyPadding === 10) {
          t.bodyPadding = "20 0 0 0";
        }
      });
      if (!w.width || w.width <= 620) {
        w.width = 576;
      }
    },
    (w) => {
      (w.tools ?? []).forEach((t) => {
        if (
          t.isComponent &&
          /f0e2|61666|\uF0E2/i.test(
            String(t.glyph?.glyphConfig ?? t.glyph?.character ?? t.glyph ?? "")
          )
        ) {
          t.addCls("pt-reset");
        }
      });
      const adv = !!w.down("#advancedcb");
      w.formPanel.bodyPadding = `2 18 ${adv ? 31 : w.down("[height=100%]") ? 18 : 0} 18`;
      w.formPanel.query("inputpanel").forEach((p) => {
        p.bodyPadding = 0;
      });
    }
  );
  patch(Ext.tab.Panel, (t) => {
    if (t.plain && t.bodyPadding === 10) {
      t.bodyPadding = "20 0 0 0";
    }
  });
  patch(Proxmox.panel.InputPanel, (p) => {
    if (p.bodyPadding === 10) {
      p.bodyPadding = "2 18 0 18";
    }
  });
  patch(
    PVE.window.Wizard,
    (w) => {
      [].concat(w.items ?? []).forEach((t) => {
        t.padding = `20 18 ${/^pveMulti/.test(t.xtype ?? "") ? 56 : t.layout === "fit" ? 18 : 0} 18`;
      });
      w.width = /qemu|lxc/.test(w.$className)
        ? 672
        : Math.max(w.width ?? 0, 672);
    },
    fitWizard
  );
  if (PVE.storage?.AddWizard) {
    patch(PVE.storage.AddWizard, undefined, (w) => {
      w.width = 760;
      w.height = 600;
      const set = w.setTitle;
      w.setTitle = function (t) {
        return set.call(this, /pt-dlg-title/.test(t) ? t : header(titleOf(t)));
      };
      w.setTitle(gettext("Add Storage"));
      if (w.typeTab) {
        w.typeTab.padding = "20 18 18 18";
      }
      fitWizard(w);
    });
    const p = PVE.storage.AddWizard.prototype,
      inset = (name, change) => {
        const make = p[name];
        p[name] = function () {
          const flow = make.apply(this, arguments);
          attempt("add storage", () =>
            flow?.items.forEach((t) => {
              t.title = sentence(t.title);
              change(t);
            })
          );
          return flow;
        };
      };
    inset("createPlainFlow", (t) => {
      t.padding = "18 0 0 0";
      t.bodyPadding = "2 18 0 18";
    });
    inset("createSanFlow", (t) => {
      t.padding = "20 18 52 18";
    });
  }
  patch(Ext.form.field.Checkbox, (c) => {
    if (typeof c.boxLabel === "string" && !/[<&]/.test(c.boxLabel)) {
      c.boxLabel = sentence(c.boxLabel);
    }
    if (c.isRadio) {
      return;
    }
    c.boxLabelAlign = "after";
    const reason = (c.initialConfig?.bind ?? c.bind)?.boxLabel;
    if (c.fieldLabel && reason) {
      c.ptLabel = sentence(strip(c.fieldLabel));
      c.fieldLabel = "";
      c.hideEmptyLabel = true;
      const set = c.setBoxLabel;
      c.setBoxLabel = function (t) {
        return set.call(this, t ? `${this.ptLabel} (${t})` : this.ptLabel);
      };
      c.boxLabel = c.ptLabel;
    } else if (c.fieldLabel && !c.boxLabel) {
      c.boxLabel = sentence(strip(c.fieldLabel));
      c.fieldLabel = "";
      c.hideEmptyLabel = true;
    }
    c.cls = `${c.cls ?? ""} pt-check`;
  });
  if (PVE.node.CreateZFS) {
    patch(PVE.node.CreateZFS, undefined, (w) => {
      w.query("component")
        .find((c) => /pmx-hint/.test(`${c.userCls} ${c.cls}`))
        ?.setMargin("12 0 20 0");
      w.down("grid")?.columns.forEach((c) => {
        if (c.dataIndex === "size") {
          c.flex = undefined;
          c.width = 110;
        }
        if (c.dataIndex === "order") {
          c.flex = undefined;
          c.width = 120;
        }
      });
    });
  }
  if (PVE.dc.CPUTypeEdit) {
    patch(PVE.dc.CPUTypeEdit, (w) => {
      w.height = 790;
    });
  }
  patch(PVE.GuestStop, undefined, (w) => {
    const c = w.promptContainer.down("checkbox");
    if (c) {
      c.padding = undefined;
      c.margin = "12 0 0 0";
    }
  });
  patch(Proxmox.window.TaskProgress, undefined, (w) => {
    const bar = w.down("progressbar"),
      text = bar.updateText;
    bar.updateText = function (t) {
      const done = t === "Done!";
      if (done) {
        this.updateProgress(1, undefined, false);
      }
      const label = done ? say("Done", t) : t;
      return text.call(this, label && sentence(label).replace(/\.\.\.$/, "…"));
    };
  });
  patch(Proxmox.window.TaskViewer, undefined, (w) => {
    const tabs = w.down("tabpanel");
    tabs.getTabBar().removeCls("pt-gap");
    const log = tabs.down("proxmoxLogView"),
      [stop, download] = log.query("toolbar > button");
    if (!download) {
      return;
    }
    tabs.addDocked({
      xtype: "toolbar",
      dock: "top",
      height: 16,
      cls: "pt-tab-actions",
      items: [stop, download],
    });
    tabs.items.each((p) =>
      p.getDockedItems("toolbar").forEach((b) => b.hide())
    );
  });
  if (Proxmox.window.AccessLogStats) {
    patch(Proxmox.window.AccessLogStats, undefined, (w) => {
      const chart = w.down("#histogram"),
        host = block("pt-stats-chart", "<div></div>", {
          height: 260,
          margin: "0 0 20 0",
        });
      chart.hide();
      w.down("#summary").padding = "0 0 16 0";
      w.insert(w.items.indexOf(chart), host);
      host.on("afterrender", () =>
        attempt("chart", () => {
          const card = chartCard(chart),
            title = chart.setTitle;
          host.el.dom.replaceChildren(card.el);
          chart.setTitle = function (t) {
            card.el.querySelector("h3").textContent = sentence(t);
            return title.apply(this, arguments);
          };
          w.on("destroy", card.stop);
        })
      );
    });
  }
  // Stock centers it on the table it covers, and an empty table of ours is short.
  PVE.ceph.Install.prototype.center = function () {
    const page = Ext.getCmp("content").items.getAt(0)?.body;
    if (page && this.el) {
      this.alignTo(page, "c-c");
    }
    return this;
  };
  patch(PVE.CephSetFlags, undefined, (w) => {
    const [, name, about] = w.down("#flaggrid").getColumns();
    name.setWidth(140);
    about.tdCls = "x-wrap-cell";
  });
  patch(Proxmox.panel.LogView, (p) => {
    p.cls = `${p.cls ?? ""} pt-logview`;
  });
  if (PVE.storage?.wizard?.NodeIdentities) {
    patch(PVE.storage.wizard.NodeIdentities, undefined, (g) => {
      g.margin = "0 0 20 0";
      g.query("toolbar button").forEach((b) => {
        b.setText(sentence(b.text));
        b.setIconCls(null);
      });
    });
  }
  patch(Ext.form.field.File, undefined, (f) => {
    f.on("afterrender", () => f.button?.setText(sentence(f.buttonText)));
  });
  patch(Proxmox.panel.WebhookEditPanel, undefined, (p) => {
    const method = p.down("[name=method]");
    if (method) {
      method.width = 104;
    }
  });
  patch(Ext.form.FieldSet, (f) => {
    if (typeof f.title === "string") {
      f.title = sentence(f.title.replace(/:$/, ""));
    }
  });
  patch(Proxmox.window.ConfirmRemoveDialog, undefined, (w) => {
    const foot = w
        .getDockedItems('container[dock="bottom"]')
        .find((c) => c.hasCls("x-toolbar-footer")),
      yes = w.lookupReference("confirmButton"),
      no = w.lookupReference("declineButton"),
      sign =
        w.down("component[cls~=x-message-box-icon]") ??
        w.items.first()?.items?.first();
    if (!foot || !yes) {
      return;
    }
    if (sign?.xtype === "component") {
      sign.hide();
    }
    foot.addCls("pt-dlg-foot");
    w.addCls("pt-has-foot");
    for (const b of [yes, no]) {
      if (b) {
        b.width = undefined;
        b.margin = undefined;
      }
    }
    yes.addCls("pt-dlg-danger pt-dlg-primary");
    if (no) {
      no.addCls("pt-dlg-cancel");
      foot.move(no, 0);
    } else {
      foot.insert(0, {
        xtype: "button",
        text: gettext("Cancel"),
        cls: "pt-dlg-cancel",
        handler: () => w.close(),
      });
    }
    foot.insert(1, { xtype: "component", flex: 1 });
    w.lookupReference("messageCmp").margin = "0 0 16 0";
    const note = w.lookupReference("noteContainer");
    if (note) {
      note.flex = undefined;
      note.down("component").flex = undefined;
    }
  });
  if (Proxmox.window.AddTotp) {
    patch(Proxmox.window.AddTotp, undefined, (w) => {
      const b = w.lookupReference("randomize_button");
      if (b) {
        b.margin = "29 0 0 3";
      }
    });
  }
  patch(PVE.qemu.BootOrderPanel, undefined, (p) => {
    const note = p.down("component[html]");
    if (note) {
      note.margin = "8 0 18 0";
    }
  });
  Ext.selection.CheckboxModel.prototype.headerWidth = 40;
  patch(PVE.form.VMCPUFlagSelector, (g) => {
    const tip = (v, m) => {
      if (v) {
        m.tdAttr = `data-qtip="${Ext.htmlEncode(Ext.htmlEncode(v))}"`;
      }
      return Ext.htmlEncode(v ?? "");
    };
    const set = {
      state: { width: 216 },
      name: { width: 120 },
      description: { tdCls: "pt-clamp", renderer: tip },
      "supported-on": { text: "Nodes", flex: undefined, width: 84 },
    };
    g.height = 236;
    g.columns = g.columns.map((c) => ({ ...c, ...set[c.dataIndex] }));
  });
  patch(Ext.form.Label, (l) => {
    if ((l.reference ?? l.itemId) === "cpuFlagsLabel") {
      l.text = sentence(l.text.replace(/:$/, ""));
      l.cls = `${l.cls ?? ""} pt-label`;
    }
  });
  patch(Ext.form.RadioGroup, (g) => {
    if (g.height === "15px") {
      g.height = undefined;
    }
  });
  for (const cls of [Ext.form.field.Base, Ext.form.FieldContainer]) {
    patch(cls, (f) => {
      if (f.fieldLabel) {
        f.fieldLabel = sentence(String(f.fieldLabel).replace(/:$/, ""));
      }
      f.labelSeparator = "";
    });
  }

  const picker = Ext.form.field.Picker.prototype,
    align = picker.doAlign;
  picker.doAlign = function () {
    align.apply(this, arguments);
    attempt("list", () => {
      const list = this.picker,
        field = this.triggerWrap.getRegion(),
        top = list.el.getY(),
        above = top < field.top,
        next = above ? field.top - 4 - list.getHeight() : field.bottom + 4;
      if (above ? next >= 0 : next + list.getHeight() <= innerHeight) {
        list.el.setY(next);
        list.y += next - top;
      }
    });
  };

  const box = Ext.window.MessageBox.prototype,
    { show } = box;
  box.show = function (cfg) {
    if (!this.rendered) {
      attempt("message", () => {
        this.addCls("pt-dlg pt-msg");
        this.padding = 6;
        this.bodyPadding = "2 18 18 18";
        this.border = false;
        this.shadow = false;
        if (this.topContainer) {
          this.topContainer.padding = 0;
        }
      });
    }
    let opts = cfg;
    if (Ext.isObject(cfg)) {
      opts = { width: 448, minHeight: 1, ...cfg };
      if ((cfg.wait || cfg.progress) && !cfg.title) {
        opts.title = cfg.message ?? cfg.msg;
        delete opts.message;
        delete opts.msg;
      }
    }
    const r = show.call(this, opts);
    attempt("message", () => {
      const html = String(
          this.msg?.value ?? this.msg?.html ?? cfg?.msg ?? cfg?.message ?? ""
        ).trim(),
        text = strip(html),
        danger = DANGER_TEXT.test(text) || cfg?.icon === Ext.Msg.WARNING;
      const buttons = (this.msgButtons ?? []).filter((b) => !b.hidden),
        yesNo =
          buttons.length === 2 && buttons.every((b) => /yes|no/.test(b.itemId)),
        ask = yesNo ? questionHtml(html) : null;
      if (ask?.title && strip(this.title) === strip(gettext("Confirm"))) {
        this.setTitle(ask.title);
        if (ask.rest) {
          this.msg.setHtml(ask.rest);
        } else {
          this.msg.hide();
        }
      } else if (typeof this.title === "string") {
        this.setTitle(esc(titleOf(this.title)));
      }
      this.iconComponent?.hide();
      const bar = this.progressBar,
        busy = !!bar && !bar.hidden;
      if (busy) {
        bar.setMargin(cfg?.wait ? "8 0 0 0" : 0);
        this.setTitle(strip(this.title).replace(/\.{3}$/, "…"));
      }
      this.toggleCls("pt-msg-busy", busy);
      this.toggleCls("pt-msg-wait", busy && !!cfg?.wait);
      this.toggleCls(
        "pt-msg-bare",
        !!this.promptContainer?.items.items.every((c) => c.hidden)
      );
      this.updateLayout();
      buttons.forEach((b) => {
        const id = b.itemId,
          word =
            ask?.verb &&
            (id === "yes" ? sentence(ask.verb) : gettext("Cancel"));
        b.setText(word || sentence(strip(b.text)));
        b.removeCls("pt-dlg-danger");
        b.addCls(/yes|ok/.test(id) ? "pt-dlg-primary" : "pt-dlg-cancel");
        if (id === "yes" && danger) {
          b.addCls("pt-dlg-danger");
        }
      });
      this.center();
    });
    return r;
  };
}
