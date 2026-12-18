// Bundles src/ into one userscript: styles, icons and the Inter font are embedded, nothing loads from the network.
import { context } from "esbuild";
import * as sass from "sass";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const version = process.env.VERSION || JSON.parse(readFileSync(join(root, "package.json"))).version;
const site = "https://techwithanirudh.github.io/proxmox-claudeslop";
const svgDir = join(root, "node_modules/@phosphor-icons/core/assets");
const read = (f) => readFileSync(join(root, f), "utf8");
const iconPath = (name) => {
  const weight = name.match(/-(fill|bold)$/)?.[1] ?? "regular";
  return [...readFileSync(join(svgDir, weight, `${name}.svg`), "utf8").matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join("");
};
const mask = (name) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><path d="${iconPath(name)}"/></svg>`)}")`;

const plugin = {
  name: "proxmox-tweaks",
  setup(b) {
    b.onResolve({ filter: /^virtual:/ }, (a) => ({ path: a.path, namespace: "virtual" }));
    b.onLoad({ filter: /./, namespace: "virtual" }, (a) => {
      const js = readdirSync(join(root, "src/js")).map((f) => read(`src/js/${f}`)).join("\n");
      const watchDirs = ["src/js", ...readdirSync(join(root, "src/styles"), { recursive: true }).filter((f) => !f.includes(".")).map((f) => `src/styles/${f}`), "src/styles"].map((d) => join(root, d));
      if (a.path === "virtual:icons") {
        const names = new Set([...js.matchAll(/"ph:([a-z0-9-]+)"/g)].map((m) => m[1]));
        return { contents: `export default ${JSON.stringify(Object.fromEntries([...names].map((n) => [n, iconPath(n)])))}`, watchDirs };
      }
      let css = sass.compile(join(root, "src/styles/main.scss"), { style: "compressed" }).css;
      // i(name) in SCSS becomes var(--i-name), declared once.
      const used = new Set([...css.matchAll(/var\(--i-([a-z0-9-]+)\)/g)].map((m) => m[1]));
      const font = readFileSync(join(root, "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2")).toString("base64");
      css = `@font-face{font-family:"Inter Variable";font-weight:100 900;font-display:block;src:url(data:font/woff2;base64,${font}) format("woff2")}:root{${[...used].map((n) => `--i-${n}:${mask(n)}`).join(";")}}${css}`;
      return { contents: `export default ${JSON.stringify(css)}`, watchDirs };
    });
  },
};

const banner = `// ==UserScript==
// @name         Proxmox Tweaks
// @namespace    proxmox-tweaks
// @version      ${version}
// @description  A clean, flat interface for Proxmox VE
// @homepageURL  ${site}/
// @downloadURL  ${site}/proxmox-tweaks.user.js
// @updateURL    ${site}/proxmox-tweaks.user.js
// @include      /^https:\\/\\/[^/]+:8006\\//
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==`;

const ctx = await context({
  absWorkingDir: root, entryPoints: ["src/js/index.js"], outfile: "dist/proxmox-tweaks.user.js",
  bundle: true, format: "iife", target: "es2022", charset: "utf8", legalComments: "none", banner: { js: banner }, plugins: [plugin], logLevel: "info",
});
if (process.argv.includes("--watch")) await ctx.watch(); else { await ctx.rebuild(); await ctx.dispose(); }
