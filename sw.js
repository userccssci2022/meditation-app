// Offline support. Bump VERSION whenever a shell file changes. Media keeps its own cache, so updates stay small.
const VERSION = 'v39', SHELL = 'still-shell-' + VERSION, MEDIA = 'still-media-2', isMedia = (k) => k.startsWith('still-media-'); // sounds from an older number stay until all the new ones are here
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/grain.png', 'fonts/newsreader.woff2', 'fonts/newsreader-italic.woff2', 'fonts/instrument-sans.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.png',
  ...['main', 'ui', 'views', 'player', 'engine', 'audio', 'sleep', 'media', 'diary', 'fill', 'store', 'scenes', 'figure', 'guide', 'place', 'palette', 'hash', 'data/exercises', 'data/poses', 'suggest', 'remind', 'data/sessions', 'data/scripts', 'data/programmes'].map((f) => `js/${f}.js`)];
const CHAPTERS = { rain: 5, ocean: 8, forest: 8, stream: 5, fire: 6, wind: 5, garden: 8, night: 6, thunder: 6, pads: 7 }, SOUND = ['bowl-low', 'bowl-high', 'bowl-deep', 'bowl-soft', ...Object.entries(CHAPTERS).flatMap(([k, n]) => [...Array(n)].map((_, i) => `${k}-${i + 1}`))].map((f) => `audio/ambient/${f}.mp3`), INDEX = 'audio/voice/index.json', EXTRA = ['voice2', 'voice3'], indexOf = (d) => `audio/${d}/index.json`;
self.addEventListener('install', (e) => e.waitUntil(caches.open(SHELL).then((c) => c.addAll([...FILES, INDEX, ...EXTRA.map(indexOf)].map((u) => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== SHELL && !isMedia(k)) await caches.delete(k); await clients.claim(); })()));
let busy = false;
async function media(chosen) { // the other voices are only saved once they have been chosen
  if (busy) return; busy = true;
  try {
    const c = await caches.open(MEDIA), read = async (u, d) => Object.keys(await (await caches.match(u) || await fetch(u)).json()).map((h) => `audio/${d}/${h}.mp3`), all = [...SOUND, ...await read(INDEX, 'voice'), ...(EXTRA.includes(chosen) ? await read(indexOf(chosen), chosen) : [])], abs = new Set(all.map((u) => new URL(u, self.registration.scope).href));
    const keys = await c.keys(), have = new Set(keys.map((r) => r.url)); for (const r of keys) if (!abs.has(r.url)) await c.delete(r); // clips no longer used
    const need = all.filter((u) => !have.has(new URL(u, self.registration.scope).href)); let n = all.length - need.length; const tell = async () => { for (const w of await clients.matchAll()) w.postMessage({ type: 'media', have: n, all: all.length }); }; await tell();
    const work = async () => { while (need.length) { const u = need.shift(); try { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) { await c.put(u, r); n++; if (n % 6 === 0) await tell(); } } catch { need.length = 0; } } }; await Promise.all([work(), work(), work()]); await tell(); if (n === all.length) for (const k of await caches.keys()) if (isMedia(k) && k !== MEDIA) await caches.delete(k);
  } finally { busy = false; }
}
self.addEventListener('message', (e) => { if (e.data?.type === 'skip') self.skipWaiting(); if (e.data?.type === 'media') e.waitUntil(media(e.data.voice || (e.data.second && 'voice2'))); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    if (u.pathname.endsWith('.mp3')) { const c = await caches.open(MEDIA), m = await c.match(u.href); if (m) return m; try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.status === 200) e.waitUntil(c.put(u.href, r.clone())); return r; } catch (err) { const old = await caches.match(u.href); if (old) return old; throw err; } }
    const m = await (await caches.open(SHELL)).match(e.request, { ignoreSearch: true }); if (m) return m;
    try { return await fetch(e.request); } catch (err) { if (e.request.mode === 'navigate') return caches.match('index.html'); throw err; }
  })());
});
