import { attempt, esc, on } from "./dom.js";
import { say } from "./strings.js";

/** The log in window, set as the card in the mockup. Every stock field and handler stays. */
export function installLogin() {
  const proto = PVE.window.LoginWindow?.prototype;
  if (!proto) {
    return;
  }
  const init = proto.initComponent;
  proto.initComponent = function () {
    const win = this;
    attempt("login", () => {
      const [form] = win.items,
        [user, pass, realm, lang] = form.items,
        [save, submit] = form.buttons,
        logo = "/pwt/images/proxmox_logo.svg";
      win.width = 384;
      win.header = false;
      win.cls = "pt-login";
      win.shadow = false;
      win.draggable = false;
      win.border = false;
      win.padding = 24;
      const { fieldLabel, labelWidth, labelAlign, ...box } = save;
      win.items = [
        {
          xtype: "component",
          html: `<img class="pt-login-logo" src="${esc(logo)}" alt="Proxmox"><h1>${say("Log in", gettext("Login"))}</h1><p>Virtual Environment${window.Proxmox?.NodeName ? ` on ${esc(Proxmox.NodeName)}` : ""}</p>`,
        },
        {
          ...form,
          layout: "anchor",
          border: false,
          bodyPadding: 0,
          buttons: undefined,
          fieldDefaults: {
            labelAlign: "top",
            allowBlank: false,
            anchor: "100%",
          },
          items: [
            user,
            pass,
            { ...realm, fieldLabel: gettext("Realm") },
            {
              ...box,
              boxLabel: say("Remember user name", fieldLabel),
              cls: "pt-check",
            },
            {
              xtype: "button",
              ...submit,
              anchor: "100%",
              cls: "pt-dlg-primary pt-login-go",
            },
            {
              ...lang,
              fieldLabel: "",
              hideLabel: true,
              cls: "pt-login-lang",
              anchor: undefined,
              width: 144,
            },
          ],
        },
      ];
      document.documentElement.classList.add("pt-logged-out");
      win.on("close", () =>
        document.documentElement.classList.remove("pt-logged-out")
      );
      win.on("destroy", () =>
        document.documentElement.classList.remove("pt-logged-out")
      );
      on(window, "resize", () => !win.destroyed && win.center());
    });
    init.apply(win, arguments);
    attempt("login", () => {
      const go = win.down("button[reference=loginButton]"),
        set = go.setText;
      go.setText = function (t) {
        return set.call(this, t === gettext("Login") ? say("Log in", t) : t);
      };
    });
  };
}
