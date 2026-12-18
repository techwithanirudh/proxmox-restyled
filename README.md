# Proxmox Tweaks

My personal tweaks to the Proxmox VE web interface, to make it nicer to look at.

> [!NOTE]
> This is a personal project and not affiliated with Proxmox Server Solutions GmbH. Give the code a quick read before you install it on a server you care about.

![Node summary](site/summary.jpg)

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net) or [Violentmonkey](https://violentmonkey.github.io).
2. Open **[proxmox-tweaks.user.js](https://techwithanirudh.github.io/proxmox-tweaks/proxmox-tweaks.user.js)** and confirm.
3. Reload Proxmox.

It runs on any `https://…:8006` address. If yours is on another port or behind a proxy, add the address under the script's settings.

New versions arrive through the extension. Turn off updates for the script if you want to read changes first.

To get the stock interface back, switch the script off and reload. Nothing is installed on the server.

## What it does

- Restyles every page, table, dialog and menu in light and dark, with the look of Cloudflare's [Kumo](https://github.com/cloudflare/kumo).
- Moves the second sidebar into tabs, and the page buttons into one row.
- Redraws the summary pages and their charts.
- Keeps what Proxmox does. It sends the same requests and checks the same permissions.

Tested on Proxmox VE 9.2 and 9.3. Windows narrower than about 1100 px are not designed for.

## How it works

Proxmox's interface is an ExtJS app that runs in the browser. The script loads before it and does two things:

- `src/styles` restyles the markup ExtJS draws.
- `src/js` overrides the ExtJS classes where CSS is not enough, such as the page layout, table columns and dialog forms.

Each part installs separately. If one fails on a newer Proxmox, the stock control stays in its place. The font and icons are inside the file, so it loads nothing from the network.

## Develop

You need [Bun](https://bun.sh).

```sh
bun install
bun run build      # writes dist/proxmox-tweaks.user.js
bun run watch
bun run check      # lint and formatting, with Ultracite
bun run fix
```

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org). A Git hook checks them and formats what you commit.

`crawl/` opens every page, menu and dialog on a test server and reports layout faults. It blocks requests that would change something, but point it at a test server anyway.

### Releases

Run `bun run changeset` with each change people will notice and describe it in a sentence. On `main`, a pull request collects those notes with the next version number. Merging it publishes the release: a Git tag, a GitHub release with the script attached, and the install page that Tampermonkey updates from.

To go back to an older version, run `git checkout v0.2.3 -- src`, add a changeset and release as usual. Tampermonkey only installs higher version numbers.

## License

[MIT](LICENSE). The built script includes [Inter](https://github.com/rsms/inter) (SIL Open Font License 1.1) and icons from [Phosphor](https://github.com/phosphor-icons/core) (MIT).
