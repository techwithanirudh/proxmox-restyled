/* Runs in the browser tool. Takes jobs until time is up: opens a page, presses everything on it, looks at every dialog that appears. */
const T0 = Date.now(),
  left = () => LIMIT - (Date.now() - T0),
  say = (o) => console.log("OUT " + JSON.stringify(o));
const m = await openTab(BASE + "/pve-blank", { waitUntil: "domcontentloaded" });
await m.setViewportSize({ width: WIDE, height: WIDE > 1440 ? 1080 : 900 });
if (/Privacy error/.test(await m.title())) {
  await m.keyboard.type("thisisunsafe", { delay: 40 });
  await sleep(2500);
}
const ev = (f, a) => m.evaluate(f, a),
  shot = async (name) => {
    say({ shot: name });
    display(await m.screenshot({ type: "jpeg", quality: 70 }));
  };
const boot = async () => {
  await ev(
    ([b, a]) => (0, eval)(b)(a),
    [BOOT, ["#v1:0:18:4:::::::", MODE, US]]
  );
  await sleep(4500);
  for (let i = 0; i < 20; i++) {
    if (
      await ev(
        () =>
          !!window.Ext?.ComponentQuery?.query("pveResourceTree")[0]
            ?.getStore()
            .getRoot().childNodes.length
      )
    )
      break;
    if (
      i === 4 &&
      (await ev(() => !!window.Ext?.ComponentQuery?.query("loginwindow")[0]))
    ) {
      await m.fill('input[name="username"]', "root");
      await m.fill('input[name="password"]', PW);
      await m.keyboard.press("Enter");
    }
    await sleep(500);
  }
  await ev(
    ([p, a, c]) => {
      (0, eval)(p)({ free: false });
      const A = (0, eval)(a),
        K = (0, eval)(c);
      window.AUDIT = () => [
        ...A(),
        ...K(CR.win() ? ".x-window" : "body")
          .filter((x) => !/x-toolbar/.test(x.what))
          .map((x) => ({
            type: "clipped",
            what: x.what,
            text: x.text,
            note: `${x.cut} by ${x.by}`,
          })),
      ];
    },
    [PAGE, AUDIT, CLIP]
  );
  await sleep(800);
};
const click = async (p) => {
  await m.mouse.click(p.x, p.y);
  await sleep(260);
  await ev(() => CR.settle(2500));
};
let n = 0;
const tidy = async () => {
  for (let i = 0; i < 4; i++) {
    if (!(await ev(() => CR.wins().length + CR.menus().length))) return;
    await ev(() => CR.shut());
  }
};
// a dialog is open: look at it, open everything in it, then press its main button (the request itself is blocked) to see the error
const dialog = async (job, at) => {
  const key = await ev(() => {
      const x = CR.win();
      return (x.xtype || "") + "|" + x.title + "|" + (x === Ext.Msg);
    }),
    again = SEEN.has(key) && !/true$/.test(key);
  SEEN.add(key);
  const first = await ev(() => AUDIT());
  const id = `${job.k}--${n++}`;
  await shot(id);
  say({ job: job.k, at, dialog: key, found: first, shot: id });
  if (!again) {
    const deep = await ev(() => CR.dialog(AUDIT, true)).catch((e) => ({
      notes: [],
      err: String(e).slice(0, 300),
    }));
    if (deep) {
      say({
        job: job.k,
        at,
        inside: key,
        notes: deep.notes,
        skipped: deep.skipped,
        err: deep.err,
      });
      if (deep.notes.length) await shot(id + "-in");
    }
  }
  const s = await ev(() => CR.submit());
  if (s) {
    const before = await ev(() => CR.wins().length);
    await click(s);
    const after = await ev(() => ({
      n: CR.wins().length,
      found: AUDIT(),
      blocked: CR.blocked.splice(0),
      t: String(CR.win()?.title),
    }));
    say({
      job: job.k,
      at: at + " > submit",
      dialog: after.t,
      found: after.found,
      blocked: after.blocked,
      n: after.n,
    });
    if (after.n > before || after.found.length) await shot(id + "-sent");
  }
  const c = await ev(() => CR.close());
  if (c?.x) {
    await click(c);
  }
  await tidy();
};
const outcome = async (job, at, hash) => {
  const s = await ev(() => ({
    win: CR.wins().length,
    menu: CR.menus().length,
    hash: location.hash,
    opened: CR.opened.splice(0),
    blocked: CR.blocked.splice(0),
    errs: window.__errs.splice(0),
  }));
  if (s.errs.length || s.blocked.length || s.opened.length)
    say({ job: job.k, at, errs: s.errs, blocked: s.blocked, opened: s.opened });
  if (s.win) await dialog(job, at);
  else if (!s.menu) {
    const f = await ev(() => AUDIT());
    if (f.length) say({ job: job.k, at, found: f, page: true });
  }
  if (s.hash !== hash) {
    say({ job: job.k, at, moved: s.hash });
    return true;
  }
  return s.win ? "win" : s.menu ? "menu" : false;
};
const open = async (job) => {
  await ev((s) => (CR.shell = s), !!job.shell);
  await ev(([r, t]) => CR.go(r, t), [job.rid, job.tab]);
  return ev(() => location.hash);
};
const SEEN = new Set(),
  built = async () =>
    say({
      classes: await ev(() => {
        const l = [...CR.classes];
        CR.classes.clear();
        return l;
      }),
    });
await boot();
let at = 0;
// slow: what a page looks like while it waits. fail: what it looks like when Proxmox answers with an error.
if (STATE) {
  for (; at < JOBS.length; at++) {
    const job = JOBS[at];
    if (left() < 14000) break;
    try {
      await ev(
        (s) =>
          Object.assign(
            CR.net,
            s === "slow" ? { delay: 3500 } : { fail: true }
          ),
        STATE
      );
      await ev(([r, t]) => CR.go(r, t, true), [job.rid, job.tab]);
      if (STATE === "slow") {
        for (const ms of [120, 900]) {
          await sleep(ms);
          const found = await ev(() => AUDIT()),
            k = `${job.k}-${ms}`;
          await shot(k);
          say({ job: job.k, at: "page", page: true, found, shot: k });
        }
      } else {
        await ev(() => CR.settle(3000));
        const found = await ev(() => AUDIT());
        await shot(job.k);
        say({ job: job.k, at: "page", page: true, found, shot: job.k });
      }
      await ev(() => Object.assign(CR.net, { delay: 0, fail: false }));
      await tidy();
      await ev(() => CR.settle(4500));
      say({ done: job.k });
    } catch (e) {
      say({
        job: job.k,
        crash: String(e.stack || e)
          .replaceAll(PW, "***")
          .slice(0, 400),
      });
      say({ more: { ...job, tries: (job.tries ?? 0) + 1 } });
      await boot().catch(() => {});
    }
  }
} else
  for (; at < JOBS.length; at++) {
    const job = JOBS[at];
    if (left() < 22000) break;
    try {
      let hash = await open(job);
      if (!job.from) {
        const found = await ev(() => AUDIT());
        await shot(job.k);
        say({ job: job.k, page: true, at: "page", found });
      }
      // what can be pressed: with nothing selected, then with each kind of row selected
      const plan = [];
      await ev(() => CR.unpick());
      await sleep(150);
      const base = (await ev(() => CR.list())).filter(
        (c) => !c.dis && (job.head || !c.head)
      );
      base.forEach((c) => plan.push({ ...c, sel: null }));
      const rows = await ev(() => CR.rows()),
        had = new Set(base.map((c) => c.t + c.n));
      for (let g = 0; g < rows.length; g++) {
        const total = rows[g].n,
          list = rows[g].prop
            ? [...Array(Math.min(total, 30)).keys()]
            : total
              ? [...new Set([0, total - 1])]
              : [];
        const known = new Set();
        for (const i of list) {
          const name = await ev(([g, i]) => CR.pick(g, i), [g, i]);
          if (name === null) continue;
          for (const c of await ev(() => CR.list()))
            if (
              !c.dis &&
              !c.head &&
              (!had.has(c.t + c.n) || (rows[g].prop && /edit/i.test(c.t))) &&
              (rows[g].prop
                ? /edit/i.test(c.t) || !known.has(c.t + c.n)
                : !known.has(c.t + c.n))
            ) {
              known.add(c.t + c.n);
              plan.push({ ...c, sel: [g, i], name });
            }
        }
      }
      if (!job.from)
        say({
          job: job.k,
          plan: plan.length,
          buttons: plan.map((p) => p.t + (p.name ? ` @${p.name}` : "")),
        });
      await ev(() => CR.unpick());
      let i = job.from ?? 0,
        stop = false;
      for (; i < plan.length; i++) {
        if (left() < 16000) {
          stop = true;
          break;
        }
        const p = plan[i],
          lab = p.t + (p.name ? ` @${p.name}` : "");
        const press = async () => {
          if (p.sel) await ev(([g, r]) => CR.pick(g, r), p.sel);
          else await ev(() => CR.unpick());
          const q = await ev(([t, n]) => CR.find(t, n), [p.t, p.n]);
          if (!q || q.dis) return null;
          await click(q);
          return true;
        };
        if (!(await press())) {
          say({ job: job.k, at: lab, gone: true });
          continue;
        }
        let r = await outcome(job, lab, hash);
        if (r === "menu") {
          const items = await ev(() => CR.items()),
            found = await ev(() => AUDIT()),
            id = `${job.k}--menu${n++}`;
          await shot(id);
          say({ job: job.k, at: lab, menu: items, found, shot: id });
          for (let k = job.item ?? 0; k < items.length; k++) {
            const it = items[k];
            if (it.dis) continue;
            if (left() < 16000) {
              job.item = k;
              stop = true;
              break;
            }
            await tidy();
            await press();
            const q = await ev((t) => CR.item(t), it.t);
            if (!q) {
              say({ job: job.k, at: `${lab} > ${it.t}`, gone: true });
              continue;
            }
            await click(q);
            r = await outcome(job, `${lab} > ${it.t}`, hash);
            if (r === true) hash = await open(job);
          }
          if (stop) break;
          job.item = 0;
          await tidy();
        } else if (r === true) hash = await open(job);
      }
      if (!stop)
        for (const sp of await ev(() => CR.spots())) {
          if (left() < 16000) break;
          await tidy();
          const rc = async () => {
            const at = await ev((s) => CR.spot(s), sp);
            if (!at) return false;
            await m.mouse.click(at.x, at.y, { button: "right" });
            await sleep(350);
            return true;
          };
          if (!(await rc())) continue;
          const items = await ev(() => CR.items());
          if (!items.length) {
            const r = await outcome(job, sp.t, hash);
            if (r === true) hash = await open(job);
            continue;
          }
          const id = `${job.k}--ctx${n++}`;
          await shot(id);
          say({
            job: job.k,
            at: sp.t,
            menu: items,
            found: await ev(() => AUDIT()),
            shot: id,
          });
          for (const it of items) {
            if (it.dis || left() < 14000) continue;
            await tidy();
            await rc();
            const q = await ev((t) => CR.item(t), it.t);
            if (!q) {
              say({ job: job.k, at: `${sp.t} > ${it.t}`, gone: true });
              continue;
            }
            await click(q);
            if ((await outcome(job, `${sp.t} > ${it.t}`, hash)) === true)
              hash = await open(job);
          }
        }
      await tidy();
      if (stop) {
        say({ more: { ...job, from: i } });
        continue;
      }
      say({ done: job.k });
    } catch (e) {
      say({
        job: job.k,
        crash: (e.name + ": " + e.message + " " + String(e.stack || ""))
          .replaceAll(PW, "***")
          .slice(0, 500),
      });
      say({ more: { ...job, tries: (job.tries ?? 0) + 1 } });
      await boot().catch(() => {});
    }
  }
await built().catch(() => {});
JOBS.slice(at).forEach((j) => say({ more: j }));
await closeTab(m);
