// All personal data lives on this device: localStorage for speed, mirrored to IndexedDB so it survives if one is cleared.
import { EX } from './data/exercises.js';
import { DAYS, isTime } from './remind.js';
import { MEDITATIONS, PATTERNS, SOUNDS } from './data/sessions.js';
import { clear as clearDiary } from './diary.js';
const KEY = 'still.v2';
export const DRIFTS = [0, 10, 20, 30, 45, 60]; // minutes that the sound goes on after a bedtime sitting, fading
export const DEFAULTS = {
  settings: { theme: 'sage', look: 'auto', voice: true, guidance: 'full', voiceVol: .9, voiceSrc: 'studio3', master: .9, breathCue: 'bowl', breathVoice: false, guide: 'tide', chime: 'bowl', chimeVol: .8, prep: 8, trans: 7, battery: false, motion: 'auto', wake: true, goal: 5, autoSound: true, drift: 20, haptic: true, text: 'auto', skin: 'c', wear: 'theme', remindAt: '20:00', remindDays: 'all' },
  shape: {}, mix: {}, mixes: [], routines: [], flows: [], sits: [], favs: [], hist: [],
  sit: { kind: 'mindful', min: 10, bell: 0, prep: 10 }, breath: { pattern: 'gentle', min: 3 }, custom: { i: 4, h1: 0, o: 6, h2: 0 }, seen: { luna: 1 }, turns: {}, prog: { active: '', paused: false, at: {} }
};
const clone = (o) => JSON.parse(JSON.stringify(o));
const fill = (d) => { const o = clone(DEFAULTS); for (const k in d) o[k] = d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) && !['mix', 'shape'].includes(k) ? { ...o[k], ...d[k] } : d[k]; if (d.settings?.voiceSrc === 'studio' && !d.seen?.luna) o.settings.voiceSrc = 'studio3'; return o; }; // the higher voice was the default before Luna, and was saved whether or not it had been picked: it changes once

// ---- what may be stored. Anything else goes back to its default or is left out, so a damaged or foreign backup can never keep a screen from opening
const CHOICE = { theme: ['sage', 'clay', 'mist', 'stone'], look: ['auto', 'light', 'dark'], guidance: ['full', 'less'], voiceSrc: ['studio', 'studio2', 'studio3', 'device'], breathCue: ['bowl', 'air', 'off'], guide: ['tide', 'leaves'], chime: ['bowl', 'bright', 'temple', 'glass', 'wood', 'none'], motion: ['auto', 'reduce'], text: ['auto', '1', '1.12', '1.25'], skin: ['a', 'b', 'c', 'd', 'e'], wear: ['theme', 'sea', 'rust', 'plum', 'ink'], remindDays: DAYS.map((d) => d[0]), drift: DRIFTS };
const RANGE = { voiceVol: [0, 1], master: [0, 1], chimeVol: [0, 1], prep: [0, 120], trans: [0, 60], goal: [1, 7] };
const obj = (x) => x && typeof x === 'object' && !Array.isArray(x), within = (x, a, b) => Number.isFinite(x) && x >= a && x <= b, word = (x) => typeof x === 'string' && /^[\w:.-]{1,80}$/.test(x), own = Object.hasOwn;
const fits = (k, v) => CHOICE[k] ? CHOICE[k].some((x) => String(x) === String(v)) : RANGE[k] ? within(v, ...RANGE[k]) : k === 'remindAt' ? isTime(v) : typeof v === typeof DEFAULTS.settings[k];

/** Makes everything in `o` something the screens can draw and the engine can play. Returns how many parts had to go. */
function tidy(o) {
  let lost = 0; const keep = (l, ok) => { const r = (Array.isArray(l) ? l : []).filter((x) => obj(x) && ok(x)); lost += (l?.length || 0) - r.length; return r; }, prune = (m, ok) => { for (const k in m) if (!ok(k, m[k])) { delete m[k]; lost++; } return m; };
  const optional = (x, k, ok) => { if (x[k] !== undefined && !ok(x[k])) delete x[k]; }, label = (x, name) => { if (!word(x.id)) x.id = uid(); if (typeof x.name !== 'string' || !x.name.trim()) x.name = name; optional(x, 'scene', word); optional(x, 'line', (l) => typeof l === 'string'); };
  const sound = (k) => SOUNDS.some((s) => s[0] === k), layers = (m) => prune(m, (k, v) => sound(k) && within(v, 0, 1)), shape = (m) => prune(m, (k, v) => sound(k) && obj(v) && Object.values(v).every((x) => within(x, -1, 1))), mix = (x) => { if (obj(x.mix)) layers(x.mix); else delete x.mix; };
  const mins = (x) => within(x.min, 1, 240), bell = (v) => v === 0 || within(v, 1, 240), pause = (v) => within(v, 0, 600), counts = (c) => { for (const k in DEFAULTS.custom) if (!within(c[k], k[0] === 'h' ? 0 : 1, 30)) c[k] = DEFAULTS.custom[k]; }; // a bell every 0 or -1 minutes, or a breath of no length, would never end
  const sit = (x) => own(MEDITATIONS, x.kind) && mins(x), breath = (x) => (x.pattern === 'custom' || own(PATTERNS, x.pattern)) && mins(x), move = (x) => own(EX, x.ex) && within(x.sec, 1, 3600);
  const yes = (v) => typeof v === 'boolean', STAGE = { stretch: (s) => mins(s) && (!s.ex || (Array.isArray(s.ex) && s.ex.length && s.ex.every((x) => own(EX, x)))), breath, sit, rest: mins }, stage = (s) => { optional(s, 'bell', bell); optional(s, 'turn', (v) => Number.isInteger(v) && v >= 0); optional(s, 'custom', obj); if (s.custom) counts(s.custom); return own(STAGE, s.t) && STAGE[s.t](s); };
  for (const k in DEFAULTS) if (obj(DEFAULTS[k]) && !obj(o[k])) { o[k] = clone(DEFAULTS[k]); lost++; } for (const k in DEFAULTS.settings) if (!fits(k, o.settings[k])) { o.settings[k] = DEFAULTS.settings[k]; lost++; }
  o.hist = keep(o.hist, (h) => within(h.t, 1, 8e15) && within(h.sec, 1, 86400)); for (const h of o.hist) { label(h, 'Practice'); if (!obj(h.by)) h.by = {}; prune(h.by, (k, v) => within(v, 0, 86400)); for (const k of ['areas', 'routines', 'kinds']) optional(h, k, (l) => Array.isArray(l) && l.every(word)); optional(h, 'felt', (v) => [-1, 0, 1].includes(v)); if (typeof h.note === 'string' && h.note.trim()) h.note = h.note.trim().slice(0, 140); else delete h.note; }
  o.routines = keep(o.routines, (r) => { const n = r.items?.length; r.items = keep(r.items, move); label(r, 'My routine'); optional(r, 'trans', pause); optional(r, 'prep', pause); return r.items.length || n === 0; });
  o.flows = keep(o.flows, (f) => { f.stages = keep(f.stages, stage); label(f, 'My session'); mix(f); optional(f, 'sleep', (v) => typeof v === 'boolean'); return f.stages.length; });
  o.sits = keep(o.sits, (p) => { label(p, 'My preset'); mix(p); optional(p, 'bell', bell); optional(p, 'prep', pause); optional(p, 'open', yes); return sit(p); }); o.mixes = keep(o.mixes, (m) => { label(m, 'My mix'); if (obj(m.shape)) shape(m.shape); else delete m.shape; return obj(m.layers) && Object.keys(layers(m.layers)).length; });
  const REF = { r: word, f: word, p: word, x: (v) => own(EX, v), s: (v) => own(MEDITATIONS, v), b: (v) => v === 'custom' || own(PATTERNS, v) }; o.favs = [...new Set(Array.isArray(o.favs) ? o.favs : [])].filter((i) => typeof i === 'string' && i[1] === ':' && own(REF, i[0]) && REF[i[0]](i.slice(2)));
  layers(o.mix); shape(o.shape); counts(o.custom); prune(o.turns, (k, v) => Number.isInteger(v) && v >= 0); optional(o.sit, 'open', yes); optional(o.seen, 'backup', (v) => within(v, 1, 8e15)); if (!sit(o.sit) || !bell(o.sit.bell) || !pause(o.sit.prep)) { o.sit = clone(DEFAULTS.sit); lost++; } if (!breath(o.breath)) { o.breath = clone(DEFAULTS.breath); lost++; }
  const g = o.prog; if (typeof g.active !== 'string') g.active = ''; g.paused = g.paused === true; if (!obj(g.at)) g.at = {}; prune(g.at, (k, v) => obj(v) && Number.isInteger(v.n) && v.n >= 0); for (const k in g.at) if (typeof g.at[k].done !== 'string') g.at[k].done = '';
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

// ---- what an editor holds and has not saved. It is written down when the app leaves the screen, because the phone may close it there
const WORK = 'still.work';
export const keepWork = (w) => { try { if (w) localStorage.setItem(WORK, JSON.stringify({ ...w, t: Date.now() })); else localStorage.removeItem(WORK); } catch {} };
/** The work kept within the last day, taken out of the store and made safe like everything else. */
export function keptWork() {
  let w = null; try { w = JSON.parse(localStorage.getItem(WORK)); } catch {} keepWork(); if (!obj(w) || !['routines', 'flows'].includes(w.on) || !(Math.abs(Date.now() - w.t) < 864e5)) return null;
  const o = fill({ [w.on]: [w.it] }); tidy(o); const it = o[w.on][0]; return it ? { on: w.on, id: w.id, at: w.at, home: w.home, it, was: w.changed === false ? JSON.stringify(it) : '' } : null;
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const exportData = (at = Date.now()) => JSON.stringify({ app: 'still', v: 2, at: new Date(at).toISOString(), data: { ...S, seen: { ...S.seen, backup: at } } }, null, 1);
let before = null; // what a restored backup took the place of
export function importData(text) {
  const j = JSON.parse(text), d = j.data;
  if (j.app !== 'still' || !d || typeof d !== 'object' || ['hist', 'routines', 'flows', 'sits', 'mixes', 'favs'].some((k) => d[k] !== undefined && !Array.isArray(d[k]))) throw new Error('not a Still backup');
  const o = fill(d), lost = tidy(o); before = S; S = o; save(); return lost;
}
export const undoImport = () => { if (before) { S = before; before = null; save(); } };
export function eraseAll() { S = fill({ seen: { v1: 1 } }); before = null; try { localStorage.removeItem('still.history.v1'); localStorage.removeItem('still.live'); } catch {} keepWork(); clearDiary(); save(); }

export const isFav = (id) => S.favs.includes(id);
export const toggleFav = (id) => { S.favs = isFav(id) ? S.favs.filter((x) => x !== id) : [...S.favs, id]; save(); return isFav(id); };

// ---- activity
export const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export function byDay() { const m = {}; for (const h of S.hist) { const d = (m[dayKey(h.t)] ||= { sec: 0, n: 0 }); d.sec += h.sec; d.n++; } return m; }
export function week(offset = 0, days = byDay()) { // Monday first
  const d = new Date(), now = dayKey(d); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  return [...Array(7)].map((_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); const k = dayKey(x); return { date: x, key: k, today: k === now, sec: 0, n: 0, ...days[k] }; });
}
/** One month, `offset` months from this one: its days, and how many places are empty before the first. */
export function month(offset = 0, days = byDay()) {
  const now = new Date(), first = new Date(now.getFullYear(), now.getMonth() + offset, 1, 12), today = dayKey(now), len = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return { first, lead: (first.getDay() + 6) % 7, days: [...Array(len)].map((_, i) => { const date = new Date(first); date.setDate(i + 1); const key = dayKey(date); return { date, key, today: key === today, ahead: date > now && key !== today, sec: 0, n: 0, ...days[key] }; }) };
}
export function streak() {
  const days = new Set(S.hist.map((h) => dayKey(h.t))); const d = new Date(); d.setHours(12); let n = 0;
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); } return n;
}
