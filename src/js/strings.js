export const english = () =>
  !/PVELangCookie=(?!en|__default__)/.test(document.cookie) &&
  /^en/.test(window.Proxmox?.defaultLang || "en");
const NAMES = new Set([
  "Restyled",
  "Linux",
  "Proxmox",
  "Ceph",
  "Debian",
  "Windows",
  "Cloud-Init",
  "SPICE",
  "VirtIO",
  "OpenID",
  "Yubico",
  "Let's",
  "Encrypt",
  "Prometheus",
  "InfluxDB",
  "Graphite",
  "I",
  "Hard",
]);
const RENAME = {
  "Active Directory Server": "Active Directory server",
  "OpenID Connect Server": "OpenID Connect server",
  "Metadata Servers": "Metadata servers",
  "Single Disk": "Single disk",
  WHO: "Section",
  MASK: "Mask",
  LEVEL: "Level",
  OPTION: "Option",
  VALUE: "Value",
  "Runtime Updatable": "Applies at once",
  "Default (Host Architecture)": "Default (host architecture)",
  "Default(exit)": "Default (exit)",
  "Maximal Workers/bulk-action": "Workers per bulk action",
  "Restart Mode": "Restart",
  "No Realm Sync Job configured": "No realm sync jobs",
  "No VNet configured": "No VNets",
  "No zone configured": "No zones",
  "Pool based": "Guests in a pool",
  "Pool to backup": "Pool to back up",
  "Start/Shutdown order": "Start and shutdown order",
  "SMBIOS settings (type1)": "SMBIOS settings",
  "Show S.M.A.R.T. values": "Show S.M.A.R.T.",
  "Initialize Disk with GPT": "Initialize with GPT",
  "Wipe Disk": "Wipe",
  "Insert: Security Group": "Insert security group",
  "Bulk Shutdown": "Bulk shut down",
  "No Disks unused": "No unused disks",
  Rollback: "Roll back",
  "Backup now": "Back up now",
  "Apply Configuration": "Apply",
  Shutdown: "Shut down",
  TFA: "Two factor",
  Logout: "Log out",
  "Hard Disk": "Hard disk",
  "Case-Sensitive": "Case sensitive",
  "Network Device": "Network device",
  "CloudInit Drive": "CloudInit drive",
  "Serial Port": "Serial port",
  "Custom CPU models": "Custom CPU models",
  Display: "Display",
  Remove: "Remove",
  "Show: Guests Without Backup Job": "Guests without a job",
  "Unlock TFA": "Unlock two factor",
  "Job Detail": "Job details",
  log_level_in: "Incoming log level",
  log_level_out: "Outgoing log level",
  log_level_forward: "Forward log level",
  tcp_flags_log_level: "TCP flags log level",
  smurf_log_level: "SMURFS log level",
  nf_conntrack_max: "Connection tracking limit",
  nf_conntrack_tcp_timeout_established: "TCP connection timeout",
  "Dry-Run": "Dry run",
  maxcpu: "CPU cores",
  "Total NetIn": "Total network in",
  "Total NetOut": "Total network out",
  "Import Hard Disk": "Import hard disk",
  "Spice Enhancements": "SPICE enhancements",
  "Spice Port": "SPICE port",
  Modify: "Edit",
  "Font-Family": "Font family",
  "Font-Size": "Font size",
  "VM Disks": "VM disks",
  "CT Volumes": "CT volumes",
  "ISO Images": "ISO images",
  "CT Templates": "CT templates",
  "2nd Factor": "Two factor",
  "Two Factor": "Two factor",
  "Allow Key-Sharing": "Allow key sharing",
  "E-Mail": "Email",
  "Method/URL": "Method and URL",
  "No Account available.": "No ACME account yet",
  "Using Account:": "Account",
  "Guests to Include": "Guests to include",
  "Guests to Exclude": "Guests to exclude",
  "Intel Trust Domain Extension (TDX)": "Intel Trust Domain Extension (TDX)",
  "AMD Secure Encrypted Virtualization (SEV)":
    "AMD Secure Encrypted Virtualization (SEV)",
};
const FINAL = new Set(Object.values(RENAME));
export const renamed = (s) => (english() && RENAME[s]) || s;
export const sentence = (s) => {
  if (!s || !english() || FINAL.has(s)) {
    return s;
  }
  if (RENAME[s]) {
    return RENAME[s];
  }
  return s
    .replace(/^Create: (?=.)/, "Create ")
    .split(" ")
    .map((w, i) =>
      i === 0 ||
      NAMES.has(w) ||
      /[A-Z].*[A-Z]|\d|[.:/_]./.test(w) ||
      !/^[A-Z]/.test(w)
        ? w
        : w[0].toLowerCase() + w.slice(1)
    )
    .join(" ");
};
export const say = (ours, stock) => (english() || !stock ? ours : stock);
