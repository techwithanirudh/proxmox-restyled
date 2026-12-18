import { say } from "./strings.js";

export function installTagColors() {
  const Picker = PVE.form.ColorPicker?.prototype,
    Grid = PVE.form.TagColorGrid?.prototype;
  if (!Picker || !Grid) {
    return;
  }
  Picker.height = 36;
  const pick = Picker.initComponent,
    init = Grid.initComponent;
  Picker.initComponent = function () {
    this.cls = `${this.cls ?? ""} pt-color`;
    pick.call(this);
  };
  Grid.initComponent = function () {
    const grid = this;
    grid.selModel = { type: "rowmodel" };
    grid.disableSelection = true;
    grid.height = undefined;
    grid.maxHeight = 340;
    grid.cls = `${grid.cls ?? ""} pt-tag-colors`;
    grid.emptyText = say("No color overrides", grid.emptyText);
    grid.tbar = [
      {
        xtype: "component",
        cls: "pt-label",
        html: say("Color overrides", gettext("Color Overrides")),
      },
      { xtype: "tbfill" },
      {
        text: gettext("Add"),
        handler: "addLine",
        listeners: {
          boxready: (button) =>
            requestAnimationFrame(
              () => !button.destroyed && button.updateLayout()
            ),
        },
      },
    ];
    grid.columns = [
      ...grid.columns,
      {
        xtype: "actioncolumn",
        width: 56,
        items: [
          {
            iconCls: "fa fa-trash-o",
            tooltip: gettext("Remove"),
            handler: (_view, _row, _col, _item, _e, rec) => {
              grid.getStore().remove(rec);
              grid.checkChange();
            },
          },
        ],
      },
    ];
    init.call(grid);
    grid.on(
      "beforerender",
      () => grid.previousSibling("displayfield")?.hide(),
      null,
      { single: true }
    );
  };
}
