// Where each entry of Proxmox's own section list goes. Ids are Proxmox's; anything not listed lands in More.
const PERMISSIONS = ["Permissions", "permissions", "users", "apitokens", "tfa", "groups", "pools", "roles", "domains"];
const FIREWALL = ["Firewall", "firewall", "firewall-options", "firewall-sg", "firewall-aliases", "firewall-ipset", "firewall-fwlog"];
export const TABS = {
  root: ["summary", "search", "storage", "backup", PERMISSIONS,
    ["Network", "sdn", "sdnzone", "sdnvnet", "sdnoptions", "sdnmappings", "sdnfirewall", "sdnfabrics", "sdnroutemaps", "sdnprefixlists"], FIREWALL,
    ["Cluster", "cluster", "ceph", "ha", "ha-rules", "ha-fencing", "replication"],
    ["More", "options", "notes", "notification-targets", "acme", "metricservers", "resources", "directories", "cputypes", "support"]],
  node: ["summary", "jsconsole", ["System", "services", "network", "certificates", "dns", "hosts", "options", "time", "syslog"], ["Updates", "apt", "aptrepositories"], FIREWALL,
    ["Disks", "storage", "lvm", "lvmthin", "directory", "zfs"], ["More", "search", "notes", "ceph", "replication", "tasks", "support"]],
  qemu: ["summary", "console", "hardware", "cloudinit", "options", "backup", "snapshot", ["More", "tasks", "monitor", "replication", "firewall", "permissions"]],
  lxc: ["summary", "consolejs", "resources", "network", "dns", "options", "backup", "snapshot", ["More", "tasks", "replication", "firewall", "permissions"]],
};

const COMMON = {
  summary: "Summary", search: "Search", options: "Options", backup: "Backup", firewall: "Firewall", "firewall-options": "Firewall options", "firewall-sg": "Security groups", "firewall-aliases": "Aliases",
  "firewall-ipset": "IP sets", "firewall-fwlog": "Firewall log", replication: "Replication", tasks: "Task history", notes: "Notes", permissions: "Permissions", console: "Console", consolejs: "Console",
};
const LABELS = {
  root: {
    permissions: "Overview", apitokens: "API tokens", tfa: "Two factor", domains: "Realms", sdn: "SDN status", sdnzone: "Zones", sdnvnet: "VNets", sdnoptions: "SDN options", sdnmappings: "IPAM", sdnfirewall: "VNet firewall",
    sdnfabrics: "Fabrics", sdnroutemaps: "Route maps", sdnprefixlists: "Prefix lists", firewall: "Rules", "firewall-options": "Options", ha: "High availability", "ha-rules": "Affinity rules", "ha-fencing": "Fencing",
    "notification-targets": "Notifications", metricservers: "Metric servers", resources: "Resource mappings", directories: "Directory mappings", cputypes: "Custom CPU models",
  },
  node: { jsconsole: "Shell", services: "Services", syslog: "System log", apt: "Available updates", aptrepositories: "Repositories", firewall: "Rules", "firewall-options": "Options", "firewall-fwlog": "Log", storage: "Overview", lvmthin: "LVM-Thin", support: "Subscription" },
  qemu: { snapshot: "Snapshots", cloudinit: "Cloud-Init" },
  lxc: { snapshot: "Snapshots" },
};
export const label = (type, id) => LABELS[type]?.[id] ?? COMMON[id];

/** Page titles that differ from the menu entry. */
const TITLES = {
  root: { search: "All resources", backup: "Backup jobs", permissions: "Permissions" },
  node: { storage: "Disks", firewall: "Rules" },
  qemu: { backup: "Backups", firewall: "Firewall rules", permissions: "Permissions" },
  lxc: { backup: "Backups", firewall: "Firewall rules", permissions: "Permissions" },
};
export const title = (type, id) => TITLES[type]?.[id] ?? label(type, id);
