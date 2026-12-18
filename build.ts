// Bundles src/ into one userscript: styles, icons and the Inter font are embedded, nothing loads from the network.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { context } from "esbuild";
import type { Plugin } from "esbuild";
import { compile } from "sass";

import { version as packageVersion } from "./package.json";

const root = import.meta.dirname;
const version = process.env.VERSION ?? packageVersion;
const site = "https://techwithanirudh.github.io/proxmox-restyled";
const modules = join(root, "node_modules");

const iconPath = (name: string) => {
  const weight = name.match(/-(?<weight>fill|bold)$/u)?.groups?.weight;
  const svg = readFileSync(
    join(
      modules,
      "@phosphor-icons/core/assets",
      weight ?? "regular",
      `${name}.svg`
    ),
    "utf-8"
  );
  return [...svg.matchAll(/ d="(?<path>[^"]+)"/gu)]
    .map((match) => match.groups?.path)
    .join("");
};

const mask = (name: string) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><path d="${iconPath(name)}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};

/** Every distinct first group of `pattern` in `text`, in order of appearance. */
const names = (text: string, pattern: RegExp) => [
  ...new Set([...text.matchAll(pattern)].map((match) => match[1])),
];

const scripts = () =>
  readdirSync(join(root, "src/js"))
    .map((file) => readFileSync(join(root, "src/js", file), "utf-8"))
    .join("\n");

/** The icons the scripts name as "ph:gear-six". */
const buildIcons = () =>
  Object.fromEntries(
    names(scripts(), /"ph:([a-z0-9-]+)"/gu)
      .toSorted()
      .map((name) => [name, iconPath(name)])
  );

const buildCss = () => {
  const { css } = compile(join(root, "src/styles/main.scss"), {
    style: "compressed",
    charset: false, // the byte order mark it would add breaks the rule after it
  });
  // A misspelled color name is valid CSS that draws nothing, so it is caught here. The scripts set a few themselves.
  const unknown = names(css, /var\(--(?!i-)([a-z0-9-]+)/gu).filter(
    (name) => !css.includes(`--${name}:`) && !scripts().includes(`--${name}`)
  );
  if (unknown.length) {
    throw new Error(`Undefined in the styles: --${unknown.join(", --")}`);
  }
  // i(name) in SCSS becomes var(--i-name), declared once.
  const icons = names(css, /var\(--i-([a-z0-9-]+)\)/gu)
    .map((name) => `--i-${name}:${mask(name)}`)
    .join(";");
  const font = readFileSync(
    join(
      modules,
      "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"
    )
  ).toString("base64");
  return `@font-face{font-family:"Inter Variable";font-weight:100 900;font-display:block;src:url(data:font/woff2;base64,${font}) format("woff2")}:root{${icons}}${css}`;
};

const watchDirs = [
  "src/js",
  "src/styles",
  ...readdirSync(join(root, "src/styles"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `src/styles/${entry.name}`),
].map((dir) => join(root, dir));

const virtual: Plugin = {
  name: "virtual",
  setup(build) {
    // esbuild runs these filters in Go, which has no u flag.
    // oxlint-disable-next-line require-unicode-regexp
    build.onResolve({ filter: /^virtual:/ }, ({ path }) => ({
      namespace: "virtual",
      path,
    }));
    // oxlint-disable-next-line require-unicode-regexp
    build.onLoad({ filter: /./, namespace: "virtual" }, ({ path }) => ({
      contents: `export default ${JSON.stringify(path === "virtual:icons" ? buildIcons() : buildCss())}`,
      watchDirs,
    }));
  },
};

const banner = `// ==UserScript==
// @name         Proxmox Restyled
// @namespace    proxmox-restyled
// @version      ${version}
// @description  A clean, flat interface for Proxmox VE
// @homepageURL  ${site}/
// @downloadURL  ${site}/proxmox-restyled.user.js
// @updateURL    ${site}/proxmox-restyled.user.js
// @include      /^https:\\/\\/[^/]+:8006\\//
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==`;

const bundle = await context({
  absWorkingDir: root,
  banner: { js: banner },
  bundle: true,
  charset: "utf8",
  entryPoints: ["src/js/index.js"],
  format: "iife",
  legalComments: "none",
  logLevel: "info",
  outfile: "dist/proxmox-restyled.user.js",
  plugins: [virtual],
  target: "es2022",
  // Without this, esbuild reads "strict" from tsconfig.json and adds "use strict", which breaks Ext's callParent.
  tsconfigRaw: {},
});
if (process.argv.includes("--watch")) {
  await bundle.watch();
} else {
  await bundle.rebuild();
  await bundle.dispose();
}
