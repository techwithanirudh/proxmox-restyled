import { RESOURCE, resourceName } from "./columns.js";
import { attempt, dot, esc, icon } from "./dom.js";
import { say } from "./strings.js";

const ROW = 33,
  KIND = {
    qemu: ["VM", "Virtual Machine"],
    lxc: ["Container", "LXC Container"],
    node: ["Node", "Node"],
    storage: ["Storage", "Storage"],
    pool: ["Pool", "Pool"],
    sdn: ["Network", "Network"],
    network: ["Network", "Network"],
  };
const STATUS = {
  running: "on",
  online: "on",
  stopped: "off",
  offline: "error",
  paused: "warn",
  suspended: "warn",
};

/** One line per result, like our menus: what it is, its name and ID, and whether it runs. Finding, ordering and keyboard control stay Proxmox's. */
function hit(_, __, r) {
  const d = r.data,
    [ours, stock] = KIND[d.type] ?? [d.type, ""],
    guest = d.type === "qemu" || d.type === "lxc",
    many =
      PVE.data.ResourceStore.getNodes().length > 1 &&
      d.type !== "node" &&
      d.node;
  const meta = [guest && d.name ? d.vmid : "", many]
      .filter(Boolean)
      .join(" on "),
    status = guest || d.type === "node" ? (STATUS[d.status] ?? "off") : "";
  return `<span class="pt-hit">${icon(RESOURCE[d.type] ?? "ph:folder-simple")}<b>${esc(resourceName(r, d.text))}</b>${meta ? `<span class="meta">${esc(meta)}</span>` : ""}${PVE.Utils.renderTags(d.tags, PVE.UIOptions.tagOverrides) ?? ""}<span class="end">${esc(say(ours, gettext(stock)))}${status ? dot(status, d.status) : "<i></i>"}</span></span>`;
}

export function installSearch() {
  const p = PVE.form.GlobalSearchField.prototype,
    init = p.initComponent;
  p.initComponent = function () {
    attempt("search", () => {
      this.grid = {
        ...this.grid,
        cls: "pt-search",
        userCls: "proxmox-tags-circle",
        hideHeaders: true,
        viewConfig: { loadMask: false },
        padding: 6,
        width: 400,
        height: ROW * 3 + 12,
        scrollable: "y",
        emptyText: say("No matches", this.grid.emptyText),
        columns: [{ dataIndex: "text", flex: 1, renderer: hit }],
      };
    });
    init.apply(this, arguments);
    attempt("search", () => {
      // the sidebar already holds every guest and storage, so the list is there at once and the answer only refreshes it
      const load = this.loadValues;
      this.loadValues = function () {
        const s = this.grid.store;
        attempt("search", () => {
          if (
            !s.getDataSource().getCount() &&
            PVE.data.ResourceStore.getCount()
          ) {
            s.setData(
              PVE.data.ResourceStore.getRange().map((r) => ({ ...r.data }))
            );
            this.grid.getSelectionModel().select(0);
          }
        });
        return load.apply(this, arguments);
      };
    });
    attempt("search", () => {
      const g = this.grid,
        size = () =>
          attempt("search", () => {
            const h =
              Math.min(
                Math.max(g.store.getCount(), 1) * ROW,
                Ext.getBody().getHeight() - 180,
                ROW * 12
              ) + 12;
            if (
              g.rendered &&
              !g.store.isLoading() &&
              Math.abs(g.getHeight() - h) > 1
            ) {
              g.setHeight(h);
            }
          });
      g.on("afterrender", () => g.getView().on("refresh", size));
      g.store.on({ datachanged: size, load: size, buffer: 5 });
    });
  };
}
