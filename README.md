# Proxmox Restyled

A clean, flat interface for Proxmox VE, in light and dark.

> [!NOTE]
> This is a personal project and not affiliated with Proxmox Server Solutions GmbH. Give the code a quick read before you install it on a server you care about.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="website/public/shots/after-dark.jpg">
  <img alt="A node's summary page" src="website/public/shots/after-light.jpg">
</picture>

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net) or [Violentmonkey](https://violentmonkey.github.io).
2. Open **[proxmox-restyled.user.js](https://techwithanirudh.github.io/proxmox-restyled/proxmox-restyled.user.js)** and confirm.
3. Reload Proxmox.

The [docs](https://techwithanirudh.github.io/proxmox-restyled/docs) cover other ports and domains, updates, removing it and what to do when something looks wrong.

## What it does

- Restyles every page, table, dialog and menu in light and dark, with the look of Cloudflare's [Kumo](https://github.com/cloudflare/kumo).
- Moves the second sidebar into tabs, and the page buttons into one row.
- Redraws the summary pages and their charts.
- Keeps what Proxmox does. It sends the same requests and checks the same permissions.

Tested on Proxmox VE 9.2 and 9.3. Windows narrower than about 1100 px are not designed for.

## Develop

You need [Bun](https://bun.sh).

```sh
bun install
bun run build   # writes dist/proxmox-restyled.user.js
bun run website # runs the site
```

[How it works](https://techwithanirudh.github.io/proxmox-restyled/docs/how-it-works) and [Contributing](https://techwithanirudh.github.io/proxmox-restyled/docs/contributing) have the rest.

## License

[MIT](LICENSE). The built script includes [Inter](https://github.com/rsms/inter) (SIL Open Font License 1.1) and icons from [Phosphor](https://github.com/phosphor-icons/core) (MIT).
