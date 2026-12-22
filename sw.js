// Offline support. Bump VERSION whenever a shell file changes. Media keeps its own cache, so updates stay small.
const VERSION = 'v24', SHELL = 'still-shell-' + VERSION, MEDIA = 'still-media-1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/grain.png', 'fonts/newsreader.woff2', 'fonts/newsreader-italic.woff2', 'fonts/instrument-sans.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.png',
  ...['main', 'ui', 'views', 'player', 'engine', 'audio', 'store', 'scenes', 'figure', 'guide', 'place', 'palette', 'hash', 'data/exercises', 'data/poses', 'data/sessions'].map((f) => `js/${f}.js`)];
const SOUND = ['bowl-low', 'bowl-high', 'rain', 'ocean', 'forest', 'stream', 'fire', 'wind', 'garden'].map((f) => `audio/ambient/${f}.mp3`), INDEX = 'audio/voice/index.json';
self.addEventListener('install', (e) => e.waitUntil(caches.open(SHELL).then((c) => c.addAll([...FILES, INDEX].map((u) => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== SHELL && k !== MEDIA) await caches.delete(k); await clients.claim(); })()));
let busy = false;
async function media() {
  if (busy) return; busy = true;
  try {
    const c = await caches.open(MEDIA), idx = await (await caches.match(INDEX) || await fetch(INDEX)).json(), all = [...SOUND, ...Object.keys(idx).map((h) => `audio/voice/${h}.mp3`)], abs = new Set(all.map((u) => new URL(u, self.registration.scope).href));
    const keys = await c.keys(), have = new Set(keys.map((r) => r.url)); for (const r of keys) if (!abs.has(r.url)) await c.delete(r); // clips no longer used
    const need = all.filter((u) => !have.has(new URL(u, self.registration.scope).href)); let n = all.length - need.length; const tell = async () => { for (const w of await clients.matchAll()) w.postMessage({ type: 'media', have: n, all: all.length }); }; await tell();
    const work = async () => { while (need.length) { const u = need.shift(); try { const r = await fetch(u); if (r.ok) { await c.put(u, r); n++; if (n % 6 === 0) await tell(); } } catch { need.length = 0; } } }; await Promise.all([work(), work(), work()]); await tell();
  } finally { busy = false; }
}
self.addEventListener('message', (e) => { if (e.data?.type === 'skip') self.skipWaiting(); if (e.data?.type === 'media') e.waitUntil(media()); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    if (u.pathname.endsWith('.mp3')) { const c = await caches.open(MEDIA), m = await c.match(u.href); if (m) return m; const r = await fetch(e.request); if (r.status === 200) e.waitUntil(c.put(u.href, r.clone())); return r; }
    const m = await (await caches.open(SHELL)).match(e.request, { ignoreSearch: true }); if (m) return m;
    try { return await fetch(e.request); } catch (err) { if (e.request.mode === 'navigate') return caches.match('index.html'); throw err; }
  })());
});
