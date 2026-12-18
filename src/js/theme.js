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
  const dropStockDark = () =>
    document
      .querySelectorAll("link[href*='theme-proxmox-dark']")
      .forEach((l) => {
        l.media = "not all";
      });
  dropStockDark();
  new MutationObserver(dropStockDark).observe(html, {
    childList: true,
    subtree: true,
  });
}
