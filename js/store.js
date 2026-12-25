// All personal data lives on this device: localStorage for speed, mirrored to IndexedDB so it survives if one is cleared.
import { EX } from './data/exercises.js';
import { DAYS, isTime } from './remind.js';
import { MEDITATIONS, PATTERNS, SOUNDS } from './data/sessions.js';
const KEY = 'still.v2';
export const DRIFTS = [0, 10, 20, 30, 45, 60]; // minutes that the sound goes on after a bedtime sitting, fading
export const DEFAULTS = {
  settings: { theme: 'sage', look: 'auto', voice: true, voiceVol: .9, voiceSrc: 'studio', master: .9, breathCue: 'bowl', breathVoice: false, guide: 'tide', chime: 'bowl', chimeVol: .8, prep: 8, trans: 7, battery: false, motion: 'auto', wake: true, goal: 5, autoSound: true, drift: 20, haptic: true, text: 'auto', skin: 'c', wear: 'theme', remindAt: '20:00', remindDays: 'all' },
  shape: {}, mix: {}, mixes: [], routines: [], flows: [], sits: [], favs: [], hist: [],
  sit: { kind: 'mindful', min: 10, bell: 0, prep: 10 }, breath: { pattern: 'gentle', min: 3 }, custom: { i: 4, h1: 0, o: 6, h2: 0 }, seen: {}, turns: {}, prog: { active: '', paused: false, at: {} }
};
const clone = (o) => JSON.parse(JSON.stringify(o));
const fill = (d) => { const o = clone(DEFAULTS); for (const k in d) o[k] = d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) && !['mix', 'shape'].includes(k) ? { ...o[k], ...d[k] } : d[k]; return o; };

/** Leaves out anything the screens could not draw: moves, sounds and patterns this version does not have, entries without a time. Returns how many parts went. */
function tidy(o) {
  let lost = 0; const obj = (x) => x && typeof x === 'object' && !Array.isArray(x), num = Number.isFinite, keep = (l, ok) => { const r = (Array.isArray(l) ? l : []).filter((x) => obj(x) && ok(x)); lost += (l?.length || 0) - r.length; return r; };
  const layers = (m) => { for (const k in m) if (!SOUNDS.some((s) => s[0] === k) || !num(m[k])) { delete m[k]; lost++; } return m; }, sit = (x) => Object.hasOwn(MEDITATIONS, x.kind) && num(x.min), breath = (x) => (x.pattern === 'custom' || Object.hasOwn(PATTERNS, x.pattern)) && num(x.min), move = (x) => Object.hasOwn(EX, x.ex) && num(x.sec);
  const stage = (s) => num(s.min) && ({ stretch: () => !s.ex || (Array.isArray(s.ex) && s.ex.length && s.ex.every((x) => Object.hasOwn(EX, x))), breath: () => breath(s), sit: () => sit(s), rest: () => true }[s.t]?.() ?? false);
  o.hist = keep(o.hist, (h) => num(h.t) && num(h.sec)); for (const h of o.hist) { if (!obj(h.by)) h.by = {}; if (![-1, 0, 1].includes(h.felt)) delete h.felt; }
  if (!isTime(o.settings.remindAt)) o.settings.remindAt = DEFAULTS.settings.remindAt; if (!DAYS.some((d) => d[0] === o.settings.remindDays)) o.settings.remindDays = 'all'; if (!DRIFTS.includes(o.settings.drift)) o.settings.drift = DEFAULTS.settings.drift;
  o.routines = keep(o.routines, (r) => { const n = r.items?.length; r.items = keep(r.items, move); return r.items.length || n === 0; });
  o.flows = keep(o.flows, (f) => { f.stages = keep(f.stages, stage); if (obj(f.mix)) layers(f.mix); else delete f.mix; return f.stages.length; });
  o.sits = keep(o.sits, (p) => { if (obj(p.mix)) layers(p.mix); else delete p.mix; return sit(p); }); o.mixes = keep(o.mixes, (m) => obj(m.layers) && Object.keys(layers(m.layers)).length);
  layers(o.mix); if (!sit(o.sit)) { o.sit = clone(DEFAULTS.sit); lost++; } if (!breath(o.breath)) { o.breath = clone(DEFAULTS.breath); lost++; }
  return lost;
}

const idb = () => new Promise((ok, no) => { const r = indexedDB.open('still', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const idbPut = async (v) => { try { const db = await idb(); db.transaction('kv', 'readwrite').objectStore('kv').put(v, KEY); } catch {} };
const idbGet = async () => { try { const db = await idb(); return await new Promise((ok) => { const r = db.transaction('kv').objectStore('kv').get(KEY); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }); } catch { return null; } };

export let S = fill({});
const subs = new Set();
export const onChange = (f) => (subs.add(f), () => subs.delete(f));

export async function load() {
  let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch {}
  let mirror = false; if (!raw) { raw = await idbGet(); mirror = !!raw; }
  S = fill(raw || {}); tidy(S); if (mirror) save();
  // Bring over sittings recorded by the first version of Still.
  if (!S.seen.v1) {
    try { const old = JSON.parse(localStorage.getItem('still.history.v1')) || []; for (const h of old) if (h.s && h.t) S.hist.push({ id: 'v1-' + h.t, t: h.t, sec: h.s, name: 'Sitting', by: { sit: h.s } }); S.hist.sort((a, b) => a.t - b.t); } catch {}
    S.seen.v1 = 1; save();
  }
  try { navigator.storage?.persist?.(); } catch {}
}
let idbT = 0;
export function save() {
  let ok = true; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { ok = false; }
  clearTimeout(idbT); idbT = setTimeout(() => idbPut(clone(S)), 300);
  subs.forEach((f) => f()); return ok;
}
export const set = (k, v) => { S.settings[k] = v; save(); };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const exportData = (at = Date.now()) => JSON.stringify({ app: 'still', v: 2, at: new Date(at).toISOString(), data: { ...S, seen: { ...S.seen, backup: at } } }, null, 1);
export function importData(text) {
  const j = JSON.parse(text), d = j.data;
  if (j.app !== 'still' || !d || typeof d !== 'object' || ['hist', 'routines', 'flows', 'sits', 'mixes', 'favs'].some((k) => d[k] !== undefined && !Array.isArray(d[k]))) throw new Error('not a Still backup');
  const o = fill(d), lost = tidy(o); S = o; save(); return lost;
}
export function eraseAll() { S = fill({ seen: { v1: 1 } }); try { localStorage.removeItem('still.history.v1'); localStorage.removeItem('still.live'); } catch {} save(); }

export const isFav = (id) => S.favs.includes(id);
export const toggleFav = (id) => { S.favs = isFav(id) ? S.favs.filter((x) => x !== id) : [...S.favs, id]; save(); return isFav(id); };

// ---- activity
export const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export function week(offset = 0) { // Monday first
  const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  return [...Array(7)].map((_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); const k = dayKey(x); const hs = S.hist.filter((h) => dayKey(h.t) === k); return { date: x, key: k, today: k === dayKey(Date.now()), sec: hs.reduce((a, h) => a + h.sec, 0), n: hs.length }; });
}
export function streak() {
  const days = new Set(S.hist.map((h) => dayKey(h.t))); const d = new Date(); d.setHours(12); let n = 0;
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); } return n;
}
