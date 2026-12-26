// node tests/contrast.js [theme …] — can every word and every icon be read? Each screen is photographed without its words, and each word is then compared with the picture that was behind it. The aim is 4.5 to 1, and 3 to 1 for large words and icons. All themes in both looks and with both breathing guides, on an iPhone with its safe areas, on a short one and on its side
const { chromium } = require('playwright'), serve = require('./serve');
const now = Date.parse('2026-12-22T15:00:00'), hist = [...Array(24)].map((_, i) => ({ id: 'h' + i, t: now - i * 1.3 * 864e5, sec: 600, name: i % 2 ? 'Body scan' : 'Full body reset', by: i % 2 ? { sit: 600 } : { stretch: 600 }, felt: 1, note: 'Rain on the roof', kinds: i % 2 ? ['body'] : [], routines: i % 2 ? [] : ['full'] }));
const PAGES = ['today', 'stretch', 'routine/neck', 'edit/neck', 'breathe', 'sit', 'sound', 'activity', 'settings', 'settings/look', 'settings/voice', 'settings/sessions', 'settings/data', 'build/f-midday'], KINDS = ['mindful', 'body', 'morning', 'evening', 'stress', 'kindness', 'walk', 'silent'];
const MARGIN = .1; // for the small differences between two computers

/** Every text and icon that can be seen now, with its colour, its opacity and its place. */
const words = () => {
  const out = [], top1 = document.querySelector('.sheet') || document.querySelector('#player'), front = (e) => !top1 || top1.contains(e) || e.closest('#toast.on');
  const add = (e, r, text, icon) => {
    const x = r.left + r.width / 2, y = r.top + r.height / 2; if (r.width < 3 || r.height < 3 || x < 0 || y < 0 || x > innerWidth || y > innerHeight || !front(e) || e.closest('[disabled],.ahead')) return; let o = 1;
    for (let n = e; n && n !== document.documentElement; n = n.parentElement) { const c = getComputedStyle(n), q = n.getBoundingClientRect(); if (c.visibility === 'hidden') return; o *= c.opacity; if (n !== e && c.overflowX !== 'visible' && (x < q.left || x > q.right || y < q.top || y > q.bottom)) return; } // scrolled out of its strip
    const c = getComputedStyle(e), hid = (t) => { for (; t && !t.contains(e) && !e.contains(t); t = t.parentElement) if (getComputedStyle(t).backgroundColor !== 'rgba(0, 0, 0, 0)') return true; }; if (o < .12 || [r.top + 1, y, r.bottom - 1].some((v) => hid(document.elementFromPoint(x, v)))) return; // under something else, or half under it, as a word at the edge of the tab bar is
    const size = parseFloat(c.fontSize); out.push({ text: text.trim().slice(0, 40), color: c.color, o, need: icon || size >= 24 || (size >= 18.66 && c.fontWeight >= 700) ? 3 : 4.5, r: [r.left, r.top, r.width, r.height] });
  };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), g = document.createRange(); for (let n; (n = w.nextNode());) if (n.data.trim() && !/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName)) { g.selectNodeContents(n); const r = g.getClientRects()[0]; if (r) add(n.parentElement, r, n.data); }
  for (const s of document.querySelectorAll('svg.ic')) add(s, s.getBoundingClientRect(), 'icon ' + (s.closest('button')?.ariaLabel || s.closest('button')?.innerText || ''), true); return out;
};
/** The middle contrast of each word with the pixels behind it. */
const compare = async ([png, list]) => {
  const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), cv = new OffscreenCanvas(im.width, im.height), x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  const lin = (v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, lum = (c) => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
  return list.map((w) => { const p = w.color.match(/[\d.]+/g).map(Number), srgb = w.color.startsWith('color('), c = srgb ? p.slice(-3 - w.color.includes('/')).slice(0, 3).map((v) => v * 255) : p.slice(0, 3), a = w.o * (srgb ? (w.color.includes('/') ? p.at(-1) : 1) : p[3] ?? 1), [l, t, wd, ht] = w.r.map(Math.round), L = Math.max(0, l), T = Math.max(0, t), d = x.getImageData(L, T, Math.max(1, Math.min(im.width - L, l + wd - L)), Math.max(1, Math.min(im.height - T, t + ht - T))).data, all = []; for (let i = 0; i < d.length; i += 28) { const b = [d[i], d[i + 1], d[i + 2]], f = lum(c.map((v, j) => v * a + b[j] * (1 - a))), g = lum(b); all.push((Math.max(f, g) + .05) / (Math.min(f, g) + .05)); } all.sort((m, n) => m - n); return all[all.length >> 1]; });
};

(async () => {
  const s = await serve(0), u = `http://localhost:${s.address().port}/`, b = await chromium.launch(), bad = new Map(), jobs = [], pick = process.argv.slice(2), themes = pick.length ? pick : ['sage', 'clay', 'mist', 'stone']; let screens = 0, seen = 0;
  const visit = async ({ theme, look, guide, w = 393, h = 852, safe = [59, 34], hour = 15 }, name, go) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, serviceWorkers: 'block' }), p = await c.newPage(), eye = await c.newPage(); await p.clock.install({ time: now + (hour - 15) * 36e5 });
    await p.addInitScript(([settings, hist]) => { Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => Object.assign(new EventTarget(), { release: async () => {} }) } }); localStorage['still.v2'] = JSON.stringify({ settings: { ...settings, prep: 5 }, hist, seen: { v1: 1, backup: Date.now() }, prog: { active: 'learn', paused: false, at: {} } }); }, [{ theme, look, guide }, hist]);
    await p.goto(u); await p.waitForFunction(() => document.body.classList.contains('ready')); await p.addStyleTag({ content: `:root{--st:${safe[0]}px!important;--sb:${safe[1]}px!important}` }); await p.clock.runFor(900);
    const at = async (x) => { await p.evaluate((x) => { location.hash = '#/' + x; }, x); await p.clock.runFor(900); await p.waitForTimeout(50); }, run = async (sec) => { for (let t = 0; t < sec; t += 2) await p.clock.fastForward(2000); await p.clock.runFor(400); }, tap = async (q) => { await p.evaluate((q) => document.querySelector(q)?.click(), q); await p.clock.runFor(1200); await p.waitForTimeout(50); }, wake = async () => { await p.evaluate(() => document.querySelector('#player').click()); await p.clock.runFor(700); };
    const look1 = async (what) => {
      await p.evaluate(() => { for (const a of document.getAnimations()) try { a.finish(); } catch {} }); const list = await p.evaluate(words), css = await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important}*{color:transparent!important;-webkit-text-fill-color:transparent!important}svg.ic{visibility:hidden!important}' }), png = (await p.screenshot()).toString('base64'); await css.evaluate((e) => e.remove()); const got = await eye.evaluate(compare, [png, list]); screens++; seen += list.length;
      list.forEach((x, i) => { if (got[i] < x.need - MARGIN) { const k = `“${x.text}” on ${what}`, l = bad.get(k) || bad.set(k, []).get(k); l.push(`${got[i].toFixed(2)} ${name}`); } });
    };
    await go({ p, at, run, tap, wake, look: look1 }); await c.close();
  };
  const PLAY = '.view:not(.bye) [data-a=play]';
  const pages = (list) => async ({ p, at, look }) => { for (const x of list) { await at(x); await look(x); if (/today|routine|activity|build|sessions|voice/.test(x)) { await p.evaluate(() => { const v = document.querySelector('.view:not(.bye)'); v.scrollTop = v.scrollHeight; }); await p.clock.runFor(300); await look(x + ', lower half'); } } };
  const breath = async ({ p, at, run, tap, wake, look }) => { await at('breathe'); for (let i = 0; i < 4; i++) { await look('breathe'); await p.clock.runFor(1500); } await tap(PLAY); await look('the breath about to start'); await run(8); await wake(); await look('a breath'); await run(6); await wake(); await look('a breath'); await run(190); await p.clock.runFor(1500); await look('the end of a session'); };
  const sits = (kinds) => async ({ at, run, tap, wake, look }) => { for (const k of kinds) { await at('sit'); await tap(`.view:not(.bye) [data-a="kind:${k}"]`); await look('meditate, ' + k); if (k === 'silent') { for (const q of ['.v-sit [data-a=opts]', '.sheet [data-a=open]', '.sheet .x']) await tap(q); await look('meditate, no set end'); } await tap(PLAY); await run(24); await wake(); await look('a sitting, ' + k); await wake(); for (const q of ['[data-p=leave]', '.sheet [data-a=end]', '[data-p=done]']) await tap(q); } };
  const moves = async ({ at, run, tap, look }) => { await at('routine/neck'); await tap(PLAY); await look('a stretch about to start'); await run(16); await look('a stretch'); };
  const job = (o, what) => jobs.push([o, [o.theme, o.look, o.guide === 'leaves' && 'leaves', o.w && `${o.w} by ${o.h}`, o.hour && o.hour + ' h'].filter(Boolean).join(' '), what]);
  for (const theme of themes) {
    for (const look of ['light', 'dark']) { job({ theme, look }, pages(PAGES)); job({ theme, look }, breath); job({ theme, look, guide: 'leaves' }, breath); job({ theme, look }, sits(KINDS.slice(0, 4))); job({ theme, look }, sits(KINDS.slice(4))); job({ theme, look }, moves); }
    for (const [w, h, safe] of [[375, 667, [20, 0]], [844, 390, [0, 21]]]) { job({ theme, look: 'light', w, h, safe }, pages(['today', 'sound', 'sit'])); job({ theme, look: 'light', w, h, safe }, breath); job({ theme, look: 'light', guide: 'leaves', w, h, safe }, breath); job({ theme, look: 'light', w, h, safe }, sits(['body', 'stress', 'walk', 'silent'])); }
  }
  for (const hour of [6, 19, 22]) job({ theme: themes[0], look: 'light', hour }, pages(['today', 'sound', 'sit']));
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await visit(...jobs.shift()); }));
  for (const [k, l] of [...bad].sort((a, c) => parseFloat(a[1][0]) - parseFloat(c[1][0]))) console.log('hard to read:', k, '·', l.slice(0, 4).join(', ') + (l.length > 4 ? `, and ${l.length - 4} more` : ''));
  console.log(`${seen} words and icons on ${screens} screens, ${bad.size} hard to read`); await b.close(); s.close(); process.exit(bad.size ? 1 : 0);
})();
