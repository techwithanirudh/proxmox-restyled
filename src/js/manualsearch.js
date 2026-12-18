// Search across the manual, which Proxmox's has none of. The pages are read from the server the first time it opens and kept for the tab.
import { icon } from "./dom.js";

const KEY = "pt-manual-text",
  LIMIT = 40;
const esc = (s) => s.replaceAll(/[&<>"]/g, (c) => `&#${c.codePointAt(0)};`);
const words = (s) => s.replaceAll(/\s+/g, " ").trim();

let entries,
  loading = false,
  box;

/** One entry per heading: [file, page, id, title, text]. A command's page repeats its chapter, so only its subcommands count. */
function readPage(html, page) {
  const doc = new DOMParser().parseFromString(html, "text/html"),
    out = [],
    chapter = page.file.startsWith("chapter-"),
    command = /\.[18]\.html$/.test(page.file);
  let entry = [page.file, page.label, "", page.title || page.label, ""],
    skip = false;
  out.push(entry);
  doc
    .querySelectorAll(
      "#content :is(h2,h3,h4,p,pre,dt,td.content,div.paragraph[id^=cli_])"
    )
    .forEach((el) => {
      const cli = el.tagName === "DIV";
      if (cli || /^H\d$/.test(el.tagName)) {
        skip = command && !cli;
        if (!skip) {
          entry = [
            page.file,
            page.label,
            el.id,
            words((cli ? (el.querySelector("strong") ?? el) : el).textContent),
            "",
          ];
          out.push(entry);
        }
      } else if (
        !skip &&
        (chapter || !command || entry[2]) &&
        !el.querySelector("p") &&
        !el.parentElement.matches("[id^=cli_]")
      ) {
        entry[4] += `${words(el.textContent)} `;
      }
    });
  return out;
}

async function load(onProgress) {
  const groups = JSON.parse(localStorage.getItem("pt-manual") ?? "[]"),
    pages = groups.flatMap((g) => g.pages);
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY));
    if (kept?.length) {
      entries = kept;
      return;
    }
  } catch {
    // unreadable: read the pages again
  }
  const found = [];
  let next = 0,
    done = 0;
  const work = async () => {
    while (next < pages.length) {
      const at = next;
      next += 1;
      const res = await fetch(`/pve-docs/${pages[at].file}`);
      found[at] = res.ok ? readPage(await res.text(), pages[at]) : [];
      done += 1;
      entries = found.flat();
      onProgress(done / pages.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, work));
  entries = found.flat();
  try {
    sessionStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    // no room: it is read again on the next page
  }
}

function search(query) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean),
    all = terms.join(" ");
  if (!terms.length) {
    return (entries ?? [])
      .filter((e) => !e[2] && e[0].startsWith("chapter-"))
      .map((e) => [e, 0]);
  }
  return (entries ?? [])
    .flatMap((e) => {
      const title = e[3].toLowerCase(),
        page = e[1].toLowerCase(),
        text = e[4].toLowerCase();
      let score = 0;
      for (const t of terms) {
        if (title.includes(t)) {
          score += 12;
        } else if (page.includes(t)) {
          score += 4;
        } else if (text.includes(t)) {
          score += 1;
        } else {
          return [];
        }
      }
      if (title === all) {
        score += 40;
      } else if (title.startsWith(all)) {
        score += 16;
      } else if (text.includes(all)) {
        score += 3;
      }
      return [[e, score + (e[2] ? 0 : 6) - title.length / 80]];
    })
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, LIMIT);
}

const marked = (text, terms) => {
  if (!terms.length) {
    return esc(text);
  }
  const at = new RegExp(
    `(${terms.map((t) => t.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)).join("|")})`,
    "gi"
  );
  return text
    .split(at)
    .map((part, i) => (i % 2 ? `<mark>${esc(part)}</mark>` : esc(part)))
    .join("");
};

function excerpt(text, terms) {
  const low = text.toLowerCase(),
    at = Math.min(
      ...terms.map((t) => low.indexOf(t)).filter((i) => i >= 0),
      text.length
    );
  const from = at === text.length || at < 60 ? 0 : text.indexOf(" ", at - 40);
  return (
    (from ? "… " : "") + text.slice(from, from + 160).replace(/ \S*$/, "")
  ).trim();
}

function build() {
  const el = document.createElement("dialog");
  el.className = "pt-find";
  el.setAttribute("aria-label", "Search the manual");
  el.innerHTML = `<div class="pt-ask">${icon("ph:magnifying-glass")}<input type="text" role="combobox" aria-expanded="true" aria-controls="pt-hits" aria-autocomplete="list" placeholder="Search the manual" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><div class="pt-read" hidden></div><div id="pt-hits" role="listbox"></div>`;
  document.body.append(el);
  const input = el.querySelector("input"),
    hits = el.querySelector("#pt-hits"),
    progress = el.querySelector(".pt-read");
  let on = 0;
  const mark = (at) => {
    const all = hits.children;
    if (!all.length || !all[0].matches("a")) {
      return;
    }
    all[on]?.setAttribute("aria-selected", "false");
    on = (at + all.length) % all.length;
    all[on].setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", all[on].id);
    all[on].scrollIntoView({ behavior: "instant", block: "nearest" });
  };
  const draw = () => {
    const terms = input.value.trim().split(/\s+/).filter(Boolean),
      found = search(input.value);
    on = 0;
    hits.innerHTML = found.length
      ? found
          .map(([[file, page, id, title, text]], i) => {
            const cli = id.startsWith("cli_");
            return `<a id="pt-hit-${i}" role="option" aria-selected="false" tabindex="-1" href="/pve-docs/${esc(file)}${id ? `#${esc(id)}` : ""}">${icon(cli ? "ph:terminal-window" : id ? "ph:hash" : "ph:file-text")}<span><b>${marked(title, terms)}</b>${id ? `<i>${esc(page)}</i>` : ""}${
              terms.length && text
                ? `<small>${marked(
                    excerpt(
                      text,
                      terms.map((t) => t.toLowerCase())
                    ),
                    terms
                  )}</small>`
                : ""
            }</span></a>`;
          })
          .join("")
      : loading
        ? ""
        : "<p>No matches</p>";
    mark(0);
  };
  input.addEventListener("input", draw);
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      mark(on + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      hits.querySelector("[aria-selected=true]")?.click();
    }
  });
  hits.addEventListener("pointermove", (e) => {
    const a = e.target.closest("a");
    if (a && a.getAttribute("aria-selected") !== "true") {
      mark([...hits.children].indexOf(a));
    }
  });
  el.addEventListener("click", (e) => {
    if (e.target === el || e.target.closest("a")) {
      el.close();
    }
  });
  el.draw = draw;
  el.progress = (part) => {
    progress.hidden = part >= 1;
    progress.style.setProperty("--part", part);
    draw();
  };
  return el;
}

export async function openFind() {
  box ??= build();
  if (!box.open) {
    box.showModal();
  }
  const input = box.querySelector("input");
  input.focus();
  input.select();
  if (!entries && !loading) {
    loading = true;
    box.progress(0.02);
    try {
      await load(box.progress);
    } catch (error) {
      console.warn("[Proxmox Restyled] manual search", error);
    }
    loading = false;
    box.progress(1);
  }
}
