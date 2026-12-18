// Light or dark. Proxmox has three themes: auto follows the system, the other two are a cookie.
const system = matchMedia("(prefers-color-scheme: dark)");
const mode = () =>
  window.__ptMode ||
  ({ crisp: "light", "proxmox-dark": "dark" }[
    document.cookie.match(/PVEThemeCookie=([^;]*)/)?.[1]
  ] ??
    (system.matches ? "dark" : "light"));
export function applyTheme() {
  const html = document.documentElement,
    set = () => {
      html.dataset.mode = mode();
    };
  set();
  system.addEventListener("change", set);
  // Ours carries both modes, so Proxmox's dark sheet must not recolour it.
  const off = () =>
    document
      .querySelectorAll("link[href*='theme-proxmox-dark']")
      .forEach((l) => {
        l.media = "not all";
      });
  off();
  new MutationObserver(off).observe(html, { childList: true, subtree: true });
}
