// npm run release -- patch | minor | 1.2.3    publish what is on main
// npm run release -- back v0.2.0             publish an older version again, under a new number (Tampermonkey only goes up)
// node release.mjs notes v0.2.0              print that version's part of CHANGELOG.md
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const git = (...a) => execFileSync("git", a, { encoding: "utf8" }).trim();
const stop = (why) => { console.error(why); process.exit(1); };
const [what, arg] = process.argv.slice(2);
const log = readFileSync("CHANGELOG.md", "utf8");
const section = (name) => log.split(/^## /m).slice(1).find((s) => s.split("\n")[0].trim() === name)?.split("\n").slice(1).join("\n").trim();

if (what === "notes") { console.log(section(arg) || "No notes."); process.exit(); }
if (!what) stop("Say patch, minor, a version number, or back <tag>.");
if (git("status", "--porcelain")) stop("Commit your changes first.");
if (git("branch", "--show-current") !== "main") stop("Release from main.");
git("fetch", "--tags", "origin", "main");
if (git("rev-list", "--count", "HEAD..origin/main") !== "0") stop("Pull first: origin/main has newer commits.");

const pkg = JSON.parse(readFileSync("package.json")), [major, minor, patch] = pkg.version.split(".").map(Number);
const next = what === "minor" ? `${major}.${minor + 1}.0` : what === "patch" || what === "back" ? `${major}.${minor}.${patch + 1}` : what;
if (!/^\d+\.\d+\.\d+$/.test(next)) stop(`"${next}" is not a version number.`);
const [a, b] = [next, pkg.version].map((v) => v.split(".").reduce((n, p) => n * 1e4 + +p, 0));
if (a <= b) stop(`${next} is not newer than ${pkg.version}, so nobody would get it.`);

let notes = section("Unreleased");
if (what === "back") {
  git("rev-parse", "--verify", `${arg}^{commit}`);
  git("rm", "-rq", "src"); git("checkout", arg, "--", "src", "package.json", "package-lock.json");
  notes = `Goes back to ${arg}.`;
} else if (!notes) stop("Write what changed under Unreleased in CHANGELOG.md.");

for (const f of ["package.json", "package-lock.json"]) {
  const d = JSON.parse(readFileSync(f)); d.version = next; if (d.packages) d.packages[""].version = next;
  d.name = pkg.name; if (d.packages) d.packages[""].name = pkg.name; if (f === "package.json") d.scripts = { ...d.scripts, ...pkg.scripts };
  writeFileSync(f, JSON.stringify(d, null, 2) + "\n");
}
writeFileSync("CHANGELOG.md", what === "back" ? log.replace(/^## (?=v)/m, () => `## v${next}\n\n${notes}\n\n## `) : log.replace("## Unreleased\n", () => `## Unreleased\n\n## v${next}\n`));
execFileSync("npm", ["run", "build"], { stdio: "inherit" });
git("add", "-A"); git("commit", "-m", what === "back" ? `revert: go back to ${arg} as v${next}` : `chore(release): v${next}`);
git("tag", "-a", `v${next}`, "-m", `v${next}`); git("push", "--atomic", "origin", "main", `v${next}`);
console.log(`v${next} is on its way: gh run watch`);
