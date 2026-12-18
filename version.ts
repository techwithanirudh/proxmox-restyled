// Writes the next version and its changelog, with headings for people instead of "Minor Changes".
import { readFileSync, writeFileSync } from "node:fs";

import { $ } from "bun";

const headings = {
  "Major Changes": "Changed",
  "Minor Changes": "New",
  "Patch Changes": "Improved and fixed",
};

await $`changeset version`;
let changelog = readFileSync("CHANGELOG.md", "utf-8");
for (const [theirs, ours] of Object.entries(headings)) {
  changelog = changelog.replaceAll(`### ${theirs}`, `### ${ours}`);
}
// Releases are tagged v1.2.3.
changelog = changelog.replaceAll(/^## (?=\d)/gmu, "## v");
writeFileSync("CHANGELOG.md", changelog);
await $`ultracite fix CHANGELOG.md package.json`;
