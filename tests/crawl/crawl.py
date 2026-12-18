"""crawl.py <run> [light|dark] [only-regex]: presses everything in Proxmox with the userscript on, on a TEST server (PT_HOST, PT_PW file).
Requests that would change something are blocked, so it can press Remove. Results go to crawl/out/<run>/ and it picks up where it stopped."""
import json, subprocess, base64, sys, os, re, threading, time, collections
H = os.path.dirname(os.path.abspath(__file__)); U = os.path.dirname(os.path.dirname(H))
run, mode, only = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "light"), (sys.argv[3] if len(sys.argv) > 3 else "")
out = f"{H}/out/{run}"; os.makedirs(out, exist_ok=True); log = open(f"{out}/log.jsonl", "a"); lock = threading.Lock()
pw = open(os.environ["PT_PW"]).read().strip(); read = lambda p: open(p).read()
const = {"BASE": "https://" + os.environ["PT_HOST"] + ":8006", "MODE": mode, "STATE": os.environ.get("PT_STATE", ""), "WIDE": int(os.environ.get("PT_WIDE", "1440")), "PW": pw, "US": read(U + "/dist/proxmox-restyled.user.js"), "BOOT": read(U + "/tests/parity/boot.js"), "CLIP": read(U + "/tests/parity/clip.js"), "PAGE": read(H + "/page.js"), "AUDIT": read(H + "/audit.js")}

def repl(code, title="Proxmox crawl"):
    r = subprocess.run(["aside", "repl", "--json", "--agent", "claude-code", "--title", title, code], capture_output=True, text=True)
    try: d = json.loads(r.stdout)["run"]
    except Exception: return [{"fatal": (r.stdout[-500:] + r.stderr[-500:]).replace(pw, "***")}]
    res, cur = [], "x"
    for p in d["content"]:
        if p.get("type") == "image": open(f"{out}/{cur}.jpg", "wb").write(base64.b64decode(p["data"])); continue
        for l in (p.get("text") or "").splitlines():
            if not l.startswith("OUT "): continue
            try: o = json.loads(l[4:])
            except Exception: res.append({"fatal": "cut line " + l[:200]}); continue
            if list(o) == ["shot"]: cur = re.sub(r"[^\w.-]+", "_", o["shot"])
            else: res.append(o)
    if d.get("error"): res.append({"fatal": str(d["error"]).replace(pw, "***")[:600]})
    return res

def program(jobs, limit=86000):
    return "".join(f"const {k}={json.dumps(v)};" for k, v in const.items()) + f"const LIMIT={limit},JOBS={json.dumps(jobs)};" + read(H + "/driver.js")

def discover():
    js = read(H + "/driver.js").split("const SEEN")[0].replace("const open =", "const open_ =")
    res = repl("".join(f"const {k}={json.dumps(v)};" for k, v in const.items()) + "const LIMIT=90000;" + js + """await boot();
      const t=await ev(()=>CR.tree()),o=[];for(const [id,type,status] of t){if(/^(root)$/.test(id)&&0)continue;try{await ev(r=>CR.go(r),id);await sleep(1100);o.push({rid:id,type,status,tabs:await ev(()=>CR.tabs())})}catch(e){o.push({rid:id,type,status,err:String(e).slice(0,200)})}}say({nodes:o});await closeTab(m)""")
    nodes = next((r["nodes"] for r in res if "nodes" in r), None)
    if not nodes: raise SystemExit(res)
    return nodes

if __name__ == "__main__":
    qf = f"{out}/queue.json"
    if os.path.exists(qf): queue = json.load(open(qf))
    else:
        nodes = discover(); json.dump(nodes, open(f"{out}/nodes.json", "w"), indent=1)
        queue = [{"k": re.sub(r"[^\w.-]+", "_", f"{n['rid']}--{t}"), "rid": n["rid"], "tab": t} | ({"head": 1} if i == 0 else {}) for n in nodes for i, t in enumerate(n.get("tabs", []))]
        queue.insert(0, {"k": "shell", "rid": "root", "tab": nodes[0]["tabs"][0], "shell": 1})
    if only: queue = [j for j in queue if re.search(only, j["k"])]
    json.dump(queue, open(qf, "w")); print(len(queue), "pages to do", flush=True); busy = []; total = len(queue); fails = collections.Counter()
    def worker(w):
        time.sleep(w * 4)
        while True:
            with lock:
                if not queue and not busy: return
                jobs = [queue.pop(0) for _ in range(min(4, len(queue)))]; busy.extend(jobs)
            if not jobs: time.sleep(3); continue
            t = time.time(); res = repl(program(jobs)); back = [r["more"] for r in res if "more" in r]
            if any("fatal" in r for r in res): # the rest of the batch never reported
                said = {r["done"] for r in res if "done" in r} | {b["k"] for b in back}; back += [{**j, "tries": j.get("tries", 0) + 1} for j in jobs if j["k"] not in said]
            with lock:
                for r in res:
                    if "more" not in r: log.write(json.dumps(r) + "\n")
                log.flush(); [busy.remove(j) for j in jobs]; gave = [b for b in back if b.get("tries", 0) > 2]; back = [b for b in back if b.get("tries", 0) <= 2]
                for g in gave: log.write(json.dumps({"job": g["k"], "gave_up": g}) + "\n")
                queue[:0] = [b for b in back if b.get("from")]; queue.extend(b for b in back if not b.get("from")); json.dump(queue + busy, open(qf, "w"))
                print(f"[{w}] {time.time()-t:.0f}s did {sum('done' in r for r in res)}, {len(queue)} left", *[r["fatal"][:200] for r in res if "fatal" in r], flush=True)
    ts = [threading.Thread(target=worker, args=(i,)) for i in range(int(os.environ.get("PT_WORKERS", "3")))]; [t.start() for t in ts]; [t.join() for t in ts]
