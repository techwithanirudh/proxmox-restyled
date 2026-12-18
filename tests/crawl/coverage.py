"""coverage.py <sources-dir> <run...>: every window, page, table and field Proxmox defines, against what the crawl actually built"""
import re, sys, json, os, collections
H = os.path.dirname(os.path.abspath(__file__)); src, runs = sys.argv[1], sys.argv[2:]; parent, text = {}, ""
for f in ("proxmoxlib.js", "pvemanagerlib.js"):
    t = open(f"{src}/{f}").read()
    for part in re.split(r"(?m)^(?=Ext\.define\()", t)[1:]:
        n = re.match(r"Ext\.define\(\s*'([^']+)'", part); e = re.search(r"(?m)^ {4}extend: '([^']+)'", part); o = re.search(r"(?m)^ {4}override:", part)
        if n and not o: parent[n[1]] = (e[1] if e else "", (re.search(r"(?m)^ {4}(?:xtype|alias): \[?\s*'(?:widget\.)?([^']+)'", part) or [0, ""])[1], part.count("\n"))
def chain(c):
    while c in parent: yield c; c = parent[c][0]
    yield c
ui = lambda c: any(re.match(r"Ext\.(window|panel|form|grid|tree|tab|button|menu|container|Component|Img|toolbar|view|ux|chart|ProgressBar|draw|slider|selection|picker)", k) for k in chain(c))
seen = {k for r in runs for l in open(f"{H}/out/{r}/log.jsonl") for k in json.loads(l).get("classes", [])}
every = [c for c in parent if ui(c)]; miss = [c for c in every if c not in seen]; print(f"{len(every) - len(miss)} of {len(every)} built")
kind = lambda c: "window" if any("window" in k.lower() for k in chain(c)) else "table" if any(re.search("grid|tree", k, re.I) for k in chain(c)) else "other"
g = collections.defaultdict(list); [g[kind(c)].append(c) for c in miss]
for k, l in g.items(): print(f"\n{k} ({len(l)})"); print("  " + "\n  ".join(f"{c}  [{parent[c][1]}] < {parent[c][0]}" for c in sorted(l)))
