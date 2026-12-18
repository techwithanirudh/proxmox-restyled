import { attempt } from "./dom.js";
import { say } from "./strings.js";

/** The tag editor drawn as one field: tags in a row, then "Add tag". Proxmox still does the editing. */
function asField(tags) {
  tags.addCls("pt-tag-box");
  tags.lookupReference("noTagsField")?.setHtml("");
  const add = tags.down("button[handler=addTagClick]");
  if (add) {
    add.setText(say("Add tag", gettext("Add Tag")));
    add.setTooltip("");
    add.setMargin(0);
    add.addCls("pt-tag-add");
  }
}

export function installTags() {
  const p = PVE.form.TagFieldSet.prototype,
    init = p.initComponent;
  p.initComponent = function () {
    attempt("tags", () => {
      this.padding = 0;
      this.border = false;
      this.cls = `${this.cls ?? ""} pt-tag-field`;
      this.items = []
        .concat(this.items)
        .map((c) => ({ ...c, layout: "auto", scrollable: false }));
    });
    init.apply(this, arguments);
    attempt("tags", () => asField(this.down("pveTagEditContainer")));
  };
}

/** Proxmox edits tags inside its toolbar, which we replace. The same editor opens in a dialog, and the result goes through Proxmox's own save. */
export function editTags(stock) {
  const list = (c) => c.getTags().filter(Boolean).join(","),
    before = list(stock);
  const tags = Ext.create("PVE.panel.TagEditContainer", {
    tags: before,
    editOnly: true,
    layout: "auto",
    userCls: "proxmox-tags-full",
  });
  asField(tags);
  const save = () => {
    const now = list(tags);
    win.close();
    if (now !== before) {
      stock.fireEvent("change", now);
    }
  };
  const win = Ext.create("Ext.window.Window", {
    title: say("Edit tags", gettext("Edit Tags")),
    modal: true,
    width: 460,
    items: [tags],
    buttons: [
      { text: gettext("Cancel"), handler: () => win.close() },
      { text: gettext("OK"), handler: save },
    ],
  });
  win.show();
  win.el.dom.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Enter" && e.target.isContentEditable) {
        e.preventDefault();
        e.stopPropagation();
        save();
      }
    },
    true
  );
}
