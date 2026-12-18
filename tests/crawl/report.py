"""report.py <run> [-v]: what the crawl found, grouped so one cause is one line"""
import json, sys, os, collections, re
H = os.path.dirname(os.path.abspath(__file__)); run = sys.argv[1]; v = "-v" in sys.argv; rows = [json.loads(l) for l in open(f"{H}/out/{run}/log.jsonl")]
c, ex = collections.Counter(), collections.defaultdict(list); n = collections.Counter(); seen = set()
for r in rows:
    n["pages"] += bool(r.get("page") and r.get("at") == "page"); n["presses"] += bool("at" in r and not r.get("page") and "inside" not in r); n["dialogs"] += "dialog" in r and "submit" not in r["at"]; n["done"] += "done" in r
    if "dialog" in r: seen.add(re.sub(r"<[^>]+>|\d+", "", r["dialog"]))
    n["requests held back"] += len(r.get("blocked") or [])
    for k in ("crash", "err", "gave_up", "skipped", "gone", "fatal"):
        if r.get(k): key = (k, re.sub(r"\d+", "#", str(r[k]))[:160], ""); c[key] += 1; ex[key].append((r.get("job"), r.get("at"), "", ""))
    f = [(r.get("at"), x) for x in r.get("found") or []] + [(f"{r['at']} / {q['at']}", x) for q in r.get("notes") or [] for x in q["found"]] + [(r.get("at"), {"type": "error", "what": "", "text": "", "note": e}) for e in r.get("errs") or []]
    for at, x in f:
        what = re.sub(r"-?\d{2,}", "#", re.sub(r"\.x-(grid-item-(alt|over|focused|selected)|btn-over|boundlist-(selected|item-over)|item-selected)", "", x["what"]))
        key = (x["type"], what, re.sub(r"\d+", "#", x["note"])[:150] if x["type"] == "error" else x["text"][:26] if x["type"] not in ("corner", "stock-colour") else ""); c[key] += 1; ex[key].append((r.get("job"), at, x["note"][:110], r.get("shot", "")))
print(dict(n), len(seen), "different dialogs")
for key, k in sorted(c.items(), key=lambda t: (t[0][0], -t[1])):
    print(f"{k:4} {key[0]:13} {key[1]} «{key[2]}»"); [print("        ", *map(str, e)) for e in (ex[key][:4] if v else ex[key][:1])]
