import { rows } from "./dialogs.js";
import { attempt } from "./dom.js";
import { say } from "./strings.js";

/** "My settings": Proxmox shows three boxes side by side. We sort the same fields, with the same names and handlers, into tabs. */
function arrange(win) {
  const all = [];
  (function walk(l) {
    [].concat(l ?? []).forEach((c) => {
      all.push(c);
      walk(c.items);
    });
  })(win.items);
  const pick = (test) => {
      const c = all.find(test);
      if (!c) {
        throw new Error("a setting Proxmox moved");
      }
      return c;
    },
    ref = (r) => pick((c) => c.reference === r),
    button = (name) => ({
      ...pick((c) => c.xtype === "button" && c.name === name),
      cls: "",
    });
  const words = (list) =>
      list.map(([v, t]) => [
        v,
        t === "auto"
          ? say("Auto", t)
          : /^auto \(/.test(t)
            ? say("Collapse when empty", t)
            : t,
      ]),
    choice = (r) => {
      const c = ref(r);
      return {
        ...c,
        fieldLabel: c.fieldLabel.replace(/:$/, ""),
        comboItems: words(c.comboItems),
        margin: undefined,
      };
    };
  const line = (field, act) => ({
    xtype: "container",
    cls: "pt-set-row",
    layout: { type: "hbox", align: "middle" },
    items: [{ ...field, flex: 1, margin: 0 }, act],
  });
  const notes = ref("editNotesOnDoubleClick"),
    font = (r) => ({ ...ref(r), margin: undefined }),
    scaling = pick((c) => /^noVNCScaling/.test(c.reference ?? ""));
  const tab = (title, items, more) => ({
    xtype: "container",
    title,
    layout: "auto",
    defaultType: "panel",
    items,
    ...more,
  });
  win.items = [
    {
      xtype: "tabpanel",
      plain: true,
      border: false,
      deferredRender: false,
      bodyPadding: "20 0 0 0",
      items: [
        tab(say("Interface", gettext("Webinterface Settings")), [
          ...rows([choice("summarycolumns")], [choice("guestNotesCollapse")]),
          {
            ...notes,
            fieldLabel: "",
            boxLabel: say("Double-click notes to edit them", notes.boxLabel),
            margin: undefined,
          },
          {
            xtype: "component",
            cls: "pt-set-label",
            html: `<b>${say("Storage on the summary", gettext("Dashboard Storages"))}</b><span>${say("Pick the storages the totals should count. With none picked, all of them count.", "")}</span>`,
          },
          { ...ref("dashboard-storages"), margin: "0 0 20 0" },
          line(
            {
              ...ref("savedUserName"),
              fieldLabel: say("Saved user name", gettext("Saved User Name")),
            },
            button("clear-username")
          ),
          line(
            {
              xtype: "displayfield",
              fieldLabel: gettext("Layout"),
              value: say("Column widths, sorting and sizes you changed", ""),
            },
            button("reset")
          ),
        ]),
        tab(
          say("Terminal", "xterm.js"),
          [
            {
              ...ref("xtermform"),
              layout: "auto",
              defaults: undefined,
              items: [
                ...rows(
                  [font("fontFamily"), font("letterSpacing")],
                  [font("fontSize"), font("lineHeight")]
                ),
                {
                  xtype: "container",
                  layout: { type: "hbox", pack: "end" },
                  items: [
                    { ...ref("xtermreset"), margin: "0 8 0 0" },
                    ref("xtermsave"),
                  ],
                },
              ],
            },
          ],
          { itemId: "xtermjs" }
        ),
        tab("noVNC", [
          {
            ...scaling,
            width: undefined,
            height: undefined,
            margin: undefined,
          },
        ]),
      ],
      listeners: {
        afterlayout: {
          single: true,
          delay: 50,
          fn(t) {
            if (!t.destroyed) {
              t.setMinHeight(t.getHeight());
            }
          },
        },
      },
    },
  ]; // the dialog keeps its height, so the tabs stay put
  win.layout = { type: "vbox", align: "stretch" };
  win.width = 576;
}

export function installSettings() {
  const p = PVE.window.Settings.prototype,
    init = p.initComponent;
  p.initComponent = function () {
    attempt("settings", () => arrange(this));
    init.apply(this, arguments);
  };
}
