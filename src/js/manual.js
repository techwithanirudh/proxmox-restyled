// Proxmox's manual (/pve-docs/) as a documentation site: a bar, every chapter on the left, the page's sections on the
// right. The text stays where Proxmox put it, and no Ext is loaded here.
import { icon } from "./dom.js";
import { openFind } from "./manualsearch.js";

const KEY = "pt-manual";
const ABOUT = {
  "chapter-ha-manager": [
    "ph:heartbeat",
    "Restart guests on another node when theirs fails",
  ],
  "chapter-notifications": [
    "ph:bell",
    "Where alerts go and which ones you get",
  ],
  "chapter-pct": ["ph:cube", "Create and run Linux containers"],
  "chapter-pmxcfs": ["ph:files", "The shared file system behind /etc/pve"],
  "chapter-pve-bibliography": ["ph:books", "Books for further reading"],
  "chapter-pve-faq": ["ph:question", "Short answers to common questions"],
  "chapter-pve-firewall": [
    "ph:shield",
    "Rules for the datacenter, nodes and guests",
  ],
  "chapter-pve-gui": ["ph:layout", "Find your way around the web interface"],
  "chapter-pve-installation": [
    "ph:download-simple",
    "Requirements, boot media and the installer",
  ],
  "chapter-pve-intro": [
    "ph:book-open",
    "What it does and how it fits together",
  ],
  "chapter-pveceph": [
    "ph:circles-three",
    "Run distributed storage on your own nodes",
  ],
  "chapter-pvecm": ["ph:graph", "Join several nodes into one cluster"],
  "chapter-pvesdn": [
    "ph:tree-structure",
    "Zones, VNets and subnets for guests",
  ],
  "chapter-pvesh": ["ph:terminal-window", "Call the API from the command line"],
  "chapter-pvesm": ["ph:database", "Storage types and how to set them up"],
  "chapter-pvesr": ["ph:copy", "Keep copies of guest disks on another node"],
  "chapter-pveum": ["ph:users", "Users, roles, tokens and login realms"],
  "chapter-qm": ["ph:desktop", "Create, configure and migrate VMs"],
  "chapter-sysadmin": [
    "ph:hard-drives",
    "Updates, networking, disks, ZFS and certificates",
  ],
  "chapter-vzdump": ["ph:archive", "Back guests up and restore them"],
};
const GROUPS = ["Guide", "Commands", "Services", "Configuration files"];
const FORMATS = [
  ["pve-admin-guide.html", "ph:file-text", "Complete guide on one page"],
  ["pve-admin-guide.pdf", "ph:file-pdf", "PDF"],
  ["pve-admin-guide.epub", "ph:book-open", "E-book (EPUB)"],
  ["api-viewer/index.html", "ph:code", "API viewer"],
];

const esc = (s) => s.replaceAll(/[&<>"]/g, (c) => `&#${c.codePointAt(0)};`);
const words = (el) => el.textContent.replaceAll(/\s+/g, " ").trim();
const here = () => location.pathname.split("/").pop() || "index.html";
const make = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
const mac = /Mac|iP(hone|ad)/.test(navigator.platform);

/** The chapters and manual pages the index lists: [{ title, pages: [{ file, label, title }] }] */
function readIndex(doc) {
  return [...doc.querySelectorAll("#content table.tableblock")]
    .slice(0, GROUPS.length)
    .map((table, i) => ({
      pages: [...table.querySelectorAll("tbody tr")].flatMap((row) => {
        const a = row.querySelector("a");
        return a
          ? {
              file: a.getAttribute("href"),
              label: words(a).replaceAll(/^\d+\. |\(\d\)$/g, ""),
              title: row.cells[1] ? words(row.cells[1]) : "",
            }
          : [];
      }),
      title: GROUPS[i],
    }));
}

const remembered = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
};

/** Draws with the list from the last visit at once, then again if the server's has changed. */
async function withIndex(draw) {
  const old = remembered(),
    first = old && draw(old);
  let groups;
  if (here() === "index.html") {
    await parsed();
    groups = readIndex(document);
  } else {
    const res = await fetch("/pve-docs/index.html");
    if (!res.ok) {
      return first;
    }
    groups = readIndex(
      new DOMParser().parseFromString(await res.text(), "text/html")
    );
  }
  const now = JSON.stringify(groups);
  if (groups.length && now !== JSON.stringify(old)) {
    localStorage.setItem(KEY, now);
    await first;
    await draw(groups);
  }
  return first;
}

const parsed = () =>
  document.readyState === "loading"
    ? new Promise((resolve) => {
        document.addEventListener("DOMContentLoaded", resolve, { once: true });
      })
    : Promise.resolve();

/** Resolves as soon as the parser has reached what `find` looks for. */
const reached = (find) =>
  new Promise((resolve) => {
    const look = () => {
      const el = find();
      if (el) {
        resolve(el);
      }
      return el;
    };
    if (!look()) {
      const mo = new MutationObserver(() => look() && mo.disconnect());
      mo.observe(document, { childList: true, subtree: true });
    }
  });

function bar() {
  const el =
    make(`<header class="pt-bar"><button type="button" class="pt-burger" aria-label="Chapters" aria-expanded="false">${icon("ph:list", 18)}</button>
<a class="pt-home" href="/pve-docs/index.html"><img src="/pwt/images/proxmox_logo.svg" alt="Proxmox"><span>Docs</span></a>
<button type="button" class="pt-seek">${icon("ph:magnifying-glass")}<span>Search</span><kbd>${mac ? "⌘" : "Ctrl"}</kbd><kbd>K</kbd></button>
<a class="pt-open" href="/">Open Proxmox</a></header>`);
  el.querySelector(".pt-seek").addEventListener("click", () => openFind());
  const menu = el.querySelector(".pt-burger"),
    set = (open) => {
      document.documentElement.classList.toggle("pt-drawer", open);
      menu.setAttribute("aria-expanded", open);
    };
  menu.addEventListener("click", () =>
    set(!document.documentElement.classList.contains("pt-drawer"))
  );
  addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openFind();
    } else if (e.key === "/" && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) {
      e.preventDefault();
      openFind();
    } else if (e.key === "Escape") {
      set(false);
    }
  });
  const shade = make('<div class="pt-shade"></div>');
  shade.addEventListener("click", () => set(false));
  document.body.prepend(el, shade);
}

const link = (file, label, title = "") =>
  `<a href="/pve-docs/${esc(file)}"${title ? ` title="${esc(title)}"` : ""}${file === here() ? ' aria-current="page"' : ""}>${esc(label)}</a>`;

function chapters(groups) {
  const file = here(),
    inside = groups.findIndex((g) => g.pages.some((p) => p.file === file));
  const el = make(
    `<nav class="pt-chapters" aria-label="Chapters">${link("index.html", "Overview")}${groups
      .map(
        (g, i) =>
          `<details${i === Math.max(inside, 0) ? " open" : ""}><summary>${esc(g.title)}${icon("ph:caret-right", 14)}</summary>${g.pages.map((p) => link(p.file, p.label, p.title)).join("")}</details>`
      )
      .join(
        ""
      )}<details${file === FORMATS[0][0] ? " open" : ""}><summary>Other formats${icon("ph:caret-right", 14)}</summary>${FORMATS.map(([f, , label]) => link(f, label)).join("")}</details></nav>`
  );
  const old = document.querySelector(".pt-chapters");
  if (old) {
    old.replaceWith(el);
  } else {
    document.querySelector(".pt-bar").after(el);
  }
  const current = el.querySelector("[aria-current]");
  if (current && current.offsetTop > el.clientHeight - 80) {
    el.scrollTop = current.offsetTop - el.clientHeight / 2;
  }
}

/** Over the title: where this page is. Under it: what it covers and how old it is. */
function heading(groups) {
  const header = document.querySelector("#header"),
    file = here();
  const group = groups.find((g) => g.pages.some((p) => p.file === file)),
    page = group?.pages.find((p) => p.file === file);
  const [, month, day, year] =
      document
        .querySelector("#revdate")
        ?.textContent.match(/(\w{3}) +(\d+) .*(\d{4})/) ?? [],
    version = document
      .querySelector("#revnumber")
      ?.textContent.match(/[\d.]+\d/)?.[0];
  header.querySelectorAll(".pt-crumbs,.pt-meta").forEach((x) => x.remove());
  if (file !== "index.html") {
    header.prepend(
      make(
        `<nav class="pt-crumbs" aria-label="Breadcrumb"><a href="/pve-docs/index.html">Docs</a>${icon("ph:caret-right", 12)}<span>${esc(group?.title ?? "Other formats")}</span></nav>`
      )
    );
  }
  header.querySelector("h1").after(
    make(
      `<p class="pt-meta">${[
        page?.title,
        version && `Version ${version}`,
        year && `Updated ${month} ${day}, ${year}`,
      ]
        .filter(Boolean)
        .map((s) => `<span>${esc(s)}</span>`)
        .join("")}</p>`
    )
  );
}

function pager(groups) {
  const pages = groups.flatMap((g) => g.pages),
    at = pages.findIndex((p) => p.file === here());
  document.querySelector(".pt-pager")?.remove();
  if (at === -1) {
    return;
  }
  const to = (p, cls, label) =>
    p
      ? `<a class="${cls}" href="/pve-docs/${esc(p.file)}"><small>${label}</small><b>${esc(p.label)}</b></a>`
      : "";
  document
    .querySelector("#footer")
    ?.before(
      make(
        `<nav class="pt-pager" aria-label="More pages">${to(pages[at - 1], "back", "Previous")}${to(pages[at + 1], "next", "Next")}</nav>`
      )
    );
}

/** The index as a start page. */
function overview(groups) {
  const card = (p) => {
    const [glyph, about] = ABOUT[p.file.replace(/\.html$/, "")] ?? [
      "ph:book-open",
      "",
    ];
    return `<a href="/pve-docs/${esc(p.file)}">${icon(glyph, 20)}<b>${esc(p.label)}</b>${about ? `<span>${about}</span>` : ""}</a>`;
  };
  const list = (g) =>
    `<section><h3>${esc(g.title)}</h3><div class="pt-list">${g.pages.map((p) => `<a href="/pve-docs/${esc(p.file)}"><code>${esc(p.label)}</code><span>${esc(p.title)}</span></a>`).join("")}</div></section>`;
  const [guide, commands, ...rest] = groups;
  document.querySelector(".pt-overview")?.remove();
  document.querySelector("#content").after(
    make(`<main class="pt-overview"><h2>Guide</h2><div class="pt-cards">${guide.pages.map(card).join("")}</div>
<h2>Reference</h2><div class="pt-lists">${commands ? list(commands) : ""}<div>${rest.map(list).join("")}</div></div>
<h2>Other formats</h2><div class="pt-cards small">${FORMATS.map(([f, glyph, label]) => `<a href="/pve-docs/${f}">${icon(glyph, 20)}<b>${label}</b></a>`).join("")}</div></main>`)
  );
}

/** Headings and, on a command's page, each of its subcommands: [{ el, text, level }] */
function sections() {
  const found = [],
    command = /\.\d\.html$/.test(here());
  document
    .querySelectorAll(
      "#content :is(h2,h3):not(.float), #content div.paragraph[id^=cli_]"
    )
    .forEach((el, i) => {
      const cli = el.tagName === "DIV",
        text = words(cli ? (el.querySelector("strong") ?? el) : el);
      el.id ||= `_toc_${i}`;
      if (command && /^[A-Z][A-Z ]+$/.test(text)) {
        el.classList.add("pt-caps"); // SYNOPSIS
      }
      found.push({
        caps: el.classList.contains("pt-caps"),
        cli,
        el,
        level: el.tagName === "H2" ? 1 : 2,
        text,
      });
    });
  return found;
}

/** "On this page". The sections under a chapter's heading show while you read that chapter, so a long page keeps a short list. */
function contents() {
  const list = sections();
  if (list.length < 2) {
    document.documentElement.classList.add("pt-short");
    return;
  }
  const item = (s) =>
    `<a href="#${esc(s.el.id)}" class="l${s.level}${s.caps ? " caps" : ""}${s.cli ? " cli" : ""}">${esc(s.text)}</a>`;
  let html = "",
    open = false;
  for (const s of list) {
    if (s.level === 1) {
      html += `${open ? "</div></div>" : ""}<div class="part">${item(s)}<div class="sub">`;
      open = true;
    } else {
      html += open ? item(s) : item({ ...s, level: 1 });
    }
  }
  html += open ? "</div></div>" : "";
  const aside = make(
    `<nav class="pt-contents" aria-label="On this page"><p>On this page</p><div class="pt-track">${html}</div></nav>`
  );
  document.querySelector(".pt-bar").after(aside);
  const small = make(
    `<details class="pt-inline"><summary>On this page${icon("ph:caret-right", 14)}</summary><div>${html}</div></details>`
  );
  small.addEventListener("click", (e) => {
    if (e.target.closest("a")) {
      small.open = false;
    }
  });
  document.querySelector("#header").append(small);

  const links = [...aside.querySelectorAll("a")];
  let current = -1,
    due = false;
  const follow = () => {
    due = false;
    let low = 0,
      high = list.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (list[mid].el.getBoundingClientRect().top <= 112) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    const end =
      scrollY > 0 &&
      innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const at = end ? list.length - 1 : low;
    if (at === current) {
      return;
    }
    links[current]?.removeAttribute("aria-current");
    aside.querySelector(".part.on")?.classList.remove("on");
    current = at;
    const a = links[at];
    a.setAttribute("aria-current", "true");
    a.closest(".part")?.classList.add("on");
    const box = aside.getBoundingClientRect(),
      r = a.getBoundingClientRect();
    if (r.top < box.top + 60 || r.bottom > box.bottom - 60) {
      aside.scrollTop += r.top - box.top - box.height / 2;
    }
  };
  addEventListener(
    "scroll",
    () => {
      if (!due) {
        due = true;
        requestAnimationFrame(follow);
      }
    },
    { passive: true }
  );
  follow();
}

/** A copy button on every listing. A root prompt is drawn apart from its command and isn't copied. */
function listings() {
  document
    .querySelectorAll("#content :is(.listingblock,.literalblock) > .content")
    .forEach((box) => {
      const pre = box.querySelector("pre");
      if (!pre) {
        return;
      }
      const lines = pre.textContent.replace(/\n+$/, "").split("\n"),
        command = lines.every((l) => /^[#$] \S/.test(l));
      const text = command
        ? lines.map((l) => l.slice(2)).join("\n")
        : lines.join("\n");
      if (command && !pre.firstElementChild) {
        pre.innerHTML = lines
          .map(
            (l) => `<span class="pt-prompt">${l[0]} </span>${esc(l.slice(2))}`
          )
          .join("\n");
      }
      const copy = make(
        `<button type="button" class="pt-copy" aria-label="Copy">${icon("ph:copy")}${icon("ph:check")}</button>`
      );
      copy.addEventListener("click", async () => {
        await navigator.clipboard.writeText(text);
        copy.classList.add("done");
        copy.setAttribute("aria-label", "Copied");
        setTimeout(() => {
          copy.classList.remove("done");
          copy.setAttribute("aria-label", "Copy");
        }, 1600);
      });
      box.parentElement.append(copy);
    });
}

/** "<mp0 | mp1 | … | mp255 | rootfs>" lists every number there is, in no useful order: "<mp0 – mp255 | rootfs>". */
function ranged(type) {
  const list = /^<([^<>]+)>$/.exec(type.trim())?.[1].split(" | ") ?? [];
  if (list.length < 10) {
    return type;
  }
  const runs = new Map(); // prefix -> its numbers
  for (const value of list) {
    const [, prefix, n] = /^(\D+)(\d+)$/.exec(value) ?? [null, value, null];
    runs.set(prefix, [...(runs.get(prefix) ?? []), n]);
  }
  return `<${[...runs]
    .flatMap(([prefix, numbers]) => {
      const sorted = numbers.map(Number).toSorted((a, b) => a - b),
        whole = sorted.at(-1) - sorted[0] === sorted.length - 1;
      if (numbers[0] === null) {
        return prefix;
      }
      return whole && sorted.length > 2
        ? `${prefix}${sorted[0]} – ${prefix}${sorted.at(-1)}`
        : sorted.map((n) => prefix + n);
    })
    .join(" | ")}>`;
}

/** "--bwlimit <integer> (0 - N) (default = 5)": name, type and default each get their own look. */
function options() {
  document.querySelectorAll("#content dt.hdlist1").forEach((dt) => {
    const [name, type] = dt.children;
    if (
      !name?.matches(".monospaced") ||
      !type?.matches(".monospaced") ||
      dt.firstChild.textContent.trim()
    ) {
      return;
    }
    const between = name.nextSibling;
    if (between !== type && !/^[:=]?\s*$/.test(between.textContent)) {
      return;
    }
    if (between !== type) {
      between.textContent = " ";
    }
    dt.classList.add("pt-option");
    dt.closest("dl").classList.add("pt-options");
    type.classList.add("pt-type");
    const short = ranged(type.textContent);
    if (short !== type.textContent) {
      type.title = type.textContent;
      type.textContent = short;
    }
    const value = [...dt.children].find(
      (x) =>
        x.previousElementSibling?.tagName === "EM" &&
        /^default/.test(x.previousElementSibling.textContent)
    );
    if (value) {
      const word = value.previousElementSibling;
      const badge = make('<span class="pt-default">Default </span>');
      if (/\($/.test(word.previousSibling?.textContent.trimEnd() ?? "")) {
        word.previousSibling.textContent = " ";
      }
      if (value.nextSibling) {
        value.nextSibling.textContent = value.nextSibling.textContent.replace(
          /^\s*\)/,
          ""
        );
      }
      word.replaceWith(badge);
      badge.append(value);
    }
  });
}

/** Screenshots open over the page instead of replacing it. */
function pictures() {
  const box = make(
    '<dialog class="pt-zoom" aria-label="Screenshot"><img alt=""></dialog>'
  );
  box.addEventListener("click", () => box.close());
  document.body.append(box);
  document.querySelector("#content").addEventListener("click", (e) => {
    const a = e.target.closest("a.image");
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
      e.preventDefault();
      box.firstElementChild.src = a.href;
      box.showModal();
    }
  });
}

/** Back to the linked section: the title and the options above it changed height after the browser's own jump. */
let moved = false;
function land() {
  const target =
    !moved &&
    location.hash &&
    document.querySelector(
      `#${CSS.escape(decodeURIComponent(location.hash.slice(1)))}`
    );
  if (target) {
    target.scrollIntoView({ behavior: "instant" });
  }
}

export async function installManual() {
  const html = document.documentElement,
    home = here() === "index.html";
  html.classList.add("pt-docs");
  html.classList.toggle("pt-start", home);
  for (const type of ["wheel", "touchmove", "keydown", "pointerdown"]) {
    addEventListener(
      type,
      () => {
        moved = true;
      },
      { once: true, passive: true }
    );
  }
  await reached(() => document.body);
  bar();
  const index = withIndex(async (groups) => {
    chapters(groups);
    await reached(() => document.querySelector("#content"));
    heading(groups);
    await parsed();
    if (home) {
      overview(groups);
    } else {
      pager(groups);
    }
  });
  await parsed();
  if (!home) {
    contents();
    listings();
    options();
    pictures();
    land();
  }
  await index;
  land();
}
