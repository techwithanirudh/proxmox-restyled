# Proxmox Restyled

A userscript that restyles the Proxmox VE web interface, in light and dark.

> [!NOTE]
> This is a personal project and not affiliated with Proxmox Server Solutions GmbH. Read the code before you install it on a server you care about.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="website/public/shots/after-dark.jpg">
  <img alt="A node's summary page" src="website/public/shots/after-light.jpg">
</picture>

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net) or [Violentmonkey](https://violentmonkey.github.io).
2. Open [proxmox-restyled.user.js](https://techwithanirudh.github.io/proxmox-restyled/proxmox-restyled.user.js) and confirm.
3. Reload Proxmox.

The [docs](https://techwithanirudh.github.io/proxmox-restyled/docs) explain how to use another port or domain, how to update or remove the script, and what to check when something looks wrong.

## What it changes

- Pages, tables, dialogs and menus use the colors and sizes of Cloudflare's [Kumo](https://github.com/cloudflare/kumo).
- The second sidebar is a row of tabs, and the page buttons share one row.
- The summary pages have new cards and charts.

The script sends the same requests as the stock interface, and the server still checks your permissions.

I test it on Proxmox VE 9.2 and 9.3. It needs a window at least 1100 px wide.

## Develop

You need [Bun](https://bun.sh).

```sh
bun install
bun run build   # writes dist/proxmox-restyled.user.js
bun run website # runs the site
```

[How it works](https://techwithanirudh.github.io/proxmox-restyled/docs/how-it-works) explains the code, and [Contributing](https://techwithanirudh.github.io/proxmox-restyled/docs/contributing) explains tests and releases.

## License

[MIT](LICENSE). The built script includes [Inter](https://github.com/rsms/inter) (SIL Open Font License 1.1) and icons from [Phosphor](https://github.com/phosphor-icons/core) (MIT).
