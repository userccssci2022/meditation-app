// Sound engine. Everything runs through one AudioContext:
//   ambience layers → drift → ambience bus → duck → under ┐
//   voice bus ─────────────────────────────────────┼→ master → limiter → out
//   bells · breath cues ───────────────────────────┘
// Recorded layers are never simply looped. Each has several half-minute chapters that play in a shuffled order, each entered at
// a random place, with equal-power crossfades scheduled on the audio clock. Only two chapters per layer are held in memory.
import { hash } from './hash.js';
import { plain } from './data/scripts.js';
import { S } from './store.js';
import { note } from './diary.js';

const BASE = new URL('../audio/', import.meta.url).href;
// chapters, crossfade, speed variation, sample rate kept in memory
const RECORDED = { rain: [5, 5, .03, 32000], ocean: [8, 6, .04, 24000], forest: [8, 6, .012, 32000], stream: [5, 5, .03, 32000], fire: [6, 4, .02, 32000], wind: [5, 7, .05, 24000], garden: [8, 5, .02, 32000], night: [6, 6, .01, 24000], pads: [7, 9, 0, 24000] };
const TRIM = { rain: 1.3, ocean: .95, forest: 1.05, stream: 1.2, fire: 1.15, wind: .95, garden: 1.05, bowls: .62, brown: .46, pink: .33, pads: 1.35, night: 1.25, thunder: .85 }, THUNDER = 6;
const FAR = 45 * 60; // how much sound is queued before the screen locks, in case the page is put to sleep: at least this much, and to the end of a session or a sleep timer
const rnd = (a, b) => a + Math.random() * (b - a);
const isIOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

let ctx = null, g = null, wanted = false, status = 'idle', stale = false, mending = null; // stale: it stopped, and asking it to go on did not help
const buffers = new Map(), loading = new Map(), layers = new Map();
const listeners = new Set();
export const VOICES = { studio: 'voice', studio2: 'voice2', studio3: 'voice3' }; // the third has no recordings yet: see tools/record-elevenlabs.py
const index = { voice: {}, voice2: {}, voice3: {} }, vdir = () => VOICES[S.settings.voiceSrc], voiceLen = (h) => index[vdir() || 'voice'][h] || index.voice[h];
const readIndex = (d) => fetch(`${BASE}${d}/index.json`).then((r) => r.json()).then((j) => { index[d] = j; }).catch(() => {});
export const voiceReady = Promise.all(Object.values(VOICES).map(readIndex));
/** Whether a voice has any recordings. One without them is not offered in Settings. */
export const hasVoice = (k) => Object.keys(index[VOICES[k]] || {}).length > 0;
export const onStatus = (f) => (listeners.add(f), () => listeners.delete(f));
const setStatus = (s) => { if (s !== status) { status = s; if (s !== 'idle') stale = s === 'blocked'; if (s === 'blocked') note('sound stopped by the phone'); listeners.forEach((f) => f(s)); } };
export const audioState = () => ({ status, state: ctx?.state, time: ctx?.currentTime ?? 0, layers: [...layers.keys()], get mb() { return [...new Set([...layers.values()].flatMap((l) => [...l.hold, ...l.plan.map((p) => p[1].buffer)]).concat([...buffers.values()], Object.values(noiseCache)))].reduce((a, b) => a + (b ? b.length * b.numberOfChannels * 4 / 1048576 : 0), 0); }, queued: Object.fromEntries([...layers].map(([k, l]) => [k, Math.round(l.next - ctx.currentTime)])) });
export const context = () => ctx;
export const tap = () => g?.limiter;

function build() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  ctx = new AC({ latencyHint: 'playback' });
  const n = (v = 1) => { const x = ctx.createGain(); x.gain.value = v; return x; };
  g = { master: n(S.settings.master), amb: n(1), duck: n(1), under: n(1), voice: n(1), bell: n(S.settings.chimeVol), hall: n(.25), cue: n(S.settings.chimeVol), send: n(1), sleep: n(1), limiter: ctx.createDynamicsCompressor() };
  Object.assign(g.limiter.threshold, { value: -8 }); g.limiter.knee.value = 6; g.limiter.ratio.value = 12; g.limiter.attack.value = .004; g.limiter.release.value = .22;
  const rev = ctx.createConvolver(); rev.buffer = impulse(3.4); const revOut = n(.5);
  g.amb.connect(g.duck); g.duck.connect(g.under); g.under.connect(g.sleep); g.sleep.connect(g.master); g.voice.connect(g.master); g.bell.connect(g.master); g.bell.connect(g.hall); g.hall.connect(g.send); g.cue.connect(g.master);
  g.send.connect(rev); rev.connect(revOut); revOut.connect(g.duck);
  g.master.connect(g.limiter); g.limiter.connect(ctx.destination);
  ctx.onstatechange = () => { note('sound ' + ctx.state); if (ctx.state === 'running') setStatus('running'); else if (ctx.state === 'interrupted' && wanted) setTimeout(() => { if (ctx.state === 'interrupted' && !document.hidden) ctx.resume().catch(() => {}); }, 400); }; // iOS: a call or Siri
  return ctx;
}
function impulse(sec) {
  const r = ctx.sampleRate, b = ctx.createBuffer(2, r * sec, r);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length, a = .5 * Math.pow(1 - t, 1.5) + .02; lp += a * ((Math.random() * 2 - 1) - lp); d[i] = lp * Math.pow(1 - t, 3.2) * Math.min(1, i / 400); } }
  return b;
}

// ---- lifecycle and interruption recovery ---------------------------------
export function unlock() { // call from a tap
  if (!ctx) build(); if (!ctx) return null;
  if (stale) restore(); else if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}
let lastT = 0, stuck = 0;
setInterval(() => {
  if (!ctx || !wanted || document.hidden) { stuck = 0; lastT = ctx?.currentTime || 0; return; }
  if (ctx.state === 'running' && ctx.currentTime > lastT) { stuck = 0; setStatus('running'); }
  else { stuck++; if (stuck === 1) ctx.resume().catch(() => {}); if (stuck >= (lastT ? 2 : 4)) setStatus('blocked'); } // wireless headphones can take a while to begin
  lastT = ctx.currentTime;
}, 900);
/** After a call, Siri or another app took the audio session, and only from a tap. */
export const restore = () => mending ||= mend().finally(() => { mending = null; });
export const mended = () => mending;
async function mend() {
  if (!ctx) return unlock();
  const t0 = ctx.currentTime, nap = (ms) => new Promise((r) => setTimeout(r, ms)), go = () => Promise.race([ctx.resume(), nap(500)]).catch(() => {}); // iOS may leave the question open for ever
  await go(); await nap(160); if (!wanted) return ctx;
  if (ctx.state === 'running' && ctx.currentTime > t0) { setStatus('running'); keepAlive(true); return ctx; }
  const old = ctx, mix = Object.fromEntries([...layers].map(([k, l]) => [k, l.level])); layers.forEach((l) => l.kill()); layers.clear();
  try { old.onstatechange = null; old.close(); } catch {} note('sound made again');
  const left = sleepAt ? sleepAt - t0 : 0, need = until - t0; build(); stale = false; stuck = 0; await go(); setMix(mix, 1); if (left > 0) sleepIn(left, sleepFade); reach(need); keepAlive(true); setStatus('idle'); return ctx;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && wanted && ctx.state !== 'running') ctx.resume().catch(() => {}); });
document.addEventListener('pointerdown', () => { if (ctx && wanted && ctx.state !== 'running') ctx.resume().catch(() => {}); }, { passive: true });

// iOS: a near-silent looping element keeps the media session open while a session or a mix is playing.
let keep = null;
export function keepAlive(on) {
  if (!isIOS) return;
  if (!on) { keep?.pause(); return; }
  if (!keep) {
    const n = 8000, v = new DataView(new ArrayBuffer(44 + n * 2)), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, i % 2 ? 1 : -1, true);
    keep = new Audio(URL.createObjectURL(new Blob([v], { type: 'audio/wav' }))); keep.loop = true; keep.setAttribute('playsinline', ''); keep.onpause = () => { if (wanted) note('silent track paused by the phone'); };
  }
  keep.play().catch(() => {});
}
let holdSession = false;
const refresh = () => { wanted = holdSession || layers.size > 0; keepAlive(wanted); if (!wanted) setStatus('idle'); dispatchEvent(new Event('still:mix')); };
export const sessionAudio = (on) => { holdSession = on; refresh(); };

const decoders = {};
const decode = (data, rate) => { // decoding at a lower rate keeps less in memory; the source node brings it back up
  let c = ctx; if (rate && rate < ctx.sampleRate) try { c = decoders[rate] ||= new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, rate); } catch { c = ctx; }
  return new Promise((ok, no) => { const q = c.decodeAudioData(data, ok, no); q?.then?.(ok, no); });
};
async function load(path, rate) {
  if (buffers.has(path)) { const b = buffers.get(path); buffers.delete(path); buffers.set(path, b); return b; }
  if (loading.has(path)) return loading.get(path);
  const p = (async () => {
    const r = await fetch(BASE + path); if (!r.ok) throw new Error(path + ' ' + r.status);
    const a = await r.arrayBuffer(); const b = await decode(a, rate); if (!rate) buffers.set(path, b);
    if (path.startsWith('voice')) { const vs = [...buffers.keys()].filter((k) => k.startsWith('voice')); if (vs.length > 40) buffers.delete(vs[0]); }
    return b;
  })().finally(() => loading.delete(path));
  loading.set(path, p); return p;
}

// ---- ambience ------------------------------------------------------------
const curve = (up) => Float32Array.from({ length: 65 }, (_, i) => Math.sin((up ? i / 64 : 1 - i / 64) * Math.PI / 2));
const UP = curve(true), DOWN = curve(false);
const shapeOf = (id) => ({ far: 0, pan: 0, life: .5, ...S.shape[id] });
class Layer {
  constructor(id, level) {
    this.id = id; this.level = level; this.nodes = new Set(); this.next = 0; this.dead = false; this.plan = []; this.hold = [];
    this.out = ctx.createGain(); this.out.gain.value = 0; this.drift = ctx.createGain(); this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.Q.value = .3; this.place = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    this.drift.connect(this.tone); this.tone.connect(this.place); this.place.connect(this.out); this.out.connect(g.amb); this.room = ctx.createGain(); this.room.gain.value = 0; this.place.connect(this.room);
    this.send = ctx.createGain(); this.send.gain.value = 0; this.send.connect(g.send); this.room.connect(this.send);
    this.shape(0); this.setLevel(level, 2.5);
    this.timer = setInterval(() => this.pump(), 2000);
    this.prepare().then(() => { if (!this.dead) { this.next = ctx.currentTime + (this.id === 'thunder' ? 1.5 : .05); this.nextDrip = ctx.currentTime + 2; this.nextWood = ctx.currentTime + rnd(7, 14); this.nextDrift = ctx.currentTime + 6; this.ready = true; this.pump(); } }).catch(() => { this.failed = true; listeners.forEach((f) => f('missing', id)); });
  }
  /** far: softer, duller and more reverberant. pan: left to right. life: how much it changes. */
  shape(t = .1) { const s = this.form = shapeOf(this.id), now = ctx.currentTime, to = (p, v) => (t ? p.setTargetAtTime(v, now, t) : (p.value = v)); to(this.tone.frequency, Math.min(ctx.sampleRate / 2.1, 20000 * Math.pow(.055, s.far))); to(this.room.gain, s.far * .9); if (this.place.pan) to(this.place.pan, s.pan * .85); if (t) this.setLevel(this.level, t * 3); }
  gainFor(l) { return Math.pow(l, 1.6) * (TRIM[this.id] || 1) * 2.1 * (1 - .4 * (this.form?.far || 0)); }
  setLevel(l, t = .25) { this.level = l; const now = ctx.currentTime, p = this.out.gain, s = this.send.gain, v = this.gainFor(l); p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); p.setTargetAtTime(v, now, t / 3); s.setTargetAtTime(v, now, t / 3); }
  async prepare() {
    const R = RECORDED[this.id]; if (R) { this.bag = []; this.hold = [await this.chapter()]; this.chapter().then((b) => { if (!this.dead) this.hold.push(b); }).catch(() => {}); }
    if (this.id === 'bowls') { const [low, high, deep, soft] = await Promise.all(['low', 'high', 'deep', 'soft'].map((k) => load(`ambient/bowl-${k}.mp3`))); this.bowls = [[low, [1, 1.125, 1.5], 1], [high, [.75, .667, 1], .6], [deep, [.952, 1.071], 1.1], [soft, [1.015, .761], .9]]; }
    if (this.id === 'thunder') { this.bag = []; this.hold = [await this.chapter()]; }
    if (this.id === 'brown' || this.id === 'pink') this.buf = noise(this.id);
  }
  async chapter() { // the next chapter from a shuffled bag, never the same one twice running
    const n = this.id === 'thunder' ? THUNDER : RECORDED[this.id][0]; if (!this.bag.length) { this.bag = [...Array(n).keys()].sort(() => Math.random() - .5); if (n > 1 && this.bag.at(-1) === this.lastCh) this.bag.unshift(this.bag.pop()); }
    const k = (this.lastCh = this.bag.pop()); return load(`ambient/${this.id}-${k + 1}.mp3`, RECORDED[this.id]?.[3] || 24000);
  }
  rotate() { if (this.turning || this.dead || this.hold.length < 2 && !this.fresh) { this.fresh = true; return; } this.turning = true; this.chapter().then((b) => { if (!this.dead) { this.hold.push(b); if (this.hold.length > 2) this.hold.shift(); this.played = Math.max(0, (this.played ?? 0) - 1); } }).catch(() => {}).finally(() => { this.turning = false; }); }
  track(n) { this.nodes.add(n); n.onended = () => { this.nodes.delete(n); try { n.disconnect(); } catch {} }; return n; }
  pump() {
    if (!this.ready || this.dead) return; const now = ctx.currentTime, hid = document.hidden, ahead = hid ? Math.max(now + FAR, sleepAt, until) : now + 32, near = now + (hid ? 240 : 32), life = this.form.life;
    if (this.next < now - .2) this.next = now + .05; this.plan = this.plan.filter((p) => p[0] > now - 60); // what has ended can go: a played recording is about 4 MB
    // slow, irregular swell so nothing sits perfectly still
    if (now > this.nextDrift) { const still = this.id === 'brown' || this.id === 'pink', k = life * (still ? .16 : .56); this.drift.gain.setTargetAtTime(rnd(1 - k, 1 + k * .28), now, 5); this.nextDrift = now + rnd(9, 20) * (1.4 - life * .8); }
    if (RECORDED[this.id]) while (this.next < ahead) this.passage();
    if (this.id === 'brown' || this.id === 'pink') { if (!this.loop) { const s = this.track(ctx.createBufferSource()); s.buffer = this.buf; s.loop = true; s.connect(this.drift); s.start(now, rnd(0, 8)); this.loop = s; } }
    if (this.id === 'bowls') while (this.next < ahead) { this.strike(this.next); this.next += rnd(9, 23) * (1.6 - life * 1.2); }
    if (this.id === 'thunder') while (this.next < ahead) this.roll();
    if (this.id === 'garden') {
      while (this.nextDrip < near) { this.drip(this.nextDrip); this.nextDrip += (Math.random() < .25 ? rnd(.18, .5) : rnd(1.2, 6)) * (1.6 - life * 1.2); }
      while (this.nextWood < ahead) { this.bamboo(this.nextWood); this.nextWood += rnd(26, 58) * (1.5 - life); }
    }
  }
  /** Back on screen: drop what was queued for a locked phone, so fresh chapters are used again. */
  wake() { const cut = ctx.currentTime + 34, late = this.plan.filter((p) => p[0] > cut); if (!late.length) return; this.next = Math.min(...late.map((p) => p[0])); late.forEach(([, n]) => { try { n.stop(); n.disconnect(); } catch {} this.nodes.delete(n); }); this.plan = this.plan.filter((p) => p[0] <= cut); if (this.nextWood > cut) this.nextWood = this.next + rnd(8, 30); }
  passage() {
    const [, xf, vary] = RECORDED[this.id], i = this.hold.length > 1 ? (this.pi = ((this.pi ?? 1) + 1) % 2) : 0, buf = this.hold[i], t = this.next, rate = rnd(1 - vary, 1 + vary), d = buf.duration / rate, seg = Math.min(d - .15, Math.max(xf * 2.4, d * rnd(.74, .97))), off = rnd(0, Math.max(0, d - seg - .1)) * rate;
    const s = this.track(ctx.createBufferSource()), a = ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate;
    a.gain.setValueAtTime(0, t); a.gain.setValueCurveAtTime(UP, t, xf); a.gain.setValueCurveAtTime(DOWN, t + seg - xf, xf - .01);
    s.connect(a); a.connect(this.drift); s.start(t, off); s.stop(t + seg + .05); this.next = t + seg - xf; this.plan.push([t, s]); if (!document.hidden) this.rotate();
  }
  roll() { const s = this.track(ctx.createBufferSource()), a = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(), t = this.next, r = rnd(.82, 1.04); s.buffer = this.hold[Math.floor(Math.random() * this.hold.length)]; s.playbackRate.value = r; a.gain.value = rnd(.45, 1); if (p.pan) p.pan.value = rnd(-.45, .45); s.connect(a); a.connect(p); p.connect(this.drift); s.start(t); this.plan.push([t, s]); this.next = t + s.buffer.duration / r + rnd(6, 46) * (1.7 - this.form.life * 1.4); if (!document.hidden) this.chapter().then((b) => { if (!this.dead) { this.hold.push(b); if (this.hold.length > 2) this.hold.shift(); } }).catch(() => {}); }
  strike(t) {
    let k; do k = Math.floor(rnd(0, 4)); while (k === this.lastBowl); this.lastBowl = k; const [buf, rates, v] = this.bowls[k], s = this.track(ctx.createBufferSource()), a = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    s.buffer = buf; s.playbackRate.value = rates[Math.floor(rnd(0, rates.length))]; this.plan.push([t, s]);
    a.gain.value = rnd(.3, .75) * v; if (p.pan) p.pan.value = rnd(-.5, .5);
    s.connect(a); a.connect(p); p.connect(this.drift); const sd = ctx.createGain(); sd.gain.value = .35; p.connect(sd); sd.connect(this.send); s.start(t);
  }
  drip(t) {
    const f = rnd(850, 2300), v = rnd(.02, .085), dur = rnd(.09, .4), o = this.track(ctx.createOscillator()), a = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    o.frequency.setValueAtTime(f * .82, t); o.frequency.exponentialRampToValueAtTime(f, t + .03); o.frequency.exponentialRampToValueAtTime(f * 1.03, t + dur);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + .004); a.gain.exponentialRampToValueAtTime(.0001, t + dur); if (p.pan) p.pan.value = rnd(-.7, .7);
    o.connect(a); a.connect(p); p.connect(this.drift); const s = ctx.createGain(); s.gain.value = 1.8; p.connect(s); s.connect(this.send); o.start(t); o.stop(t + dur + .02);
  }
  bamboo(t) { knock(t, .3, this.drift, this.send, (n) => this.track(n)); }
  stop(fade = 2) { this.dead = true; clearInterval(this.timer); this.setLevel(0, fade); setTimeout(() => this.kill(), fade * 1000 + 700); }
  kill() { this.dead = true; clearInterval(this.timer); this.nodes.forEach((n) => { try { n.stop(); } catch {} }); this.hold = []; this.plan = []; try { this.out.disconnect(); this.send.disconnect(); } catch {} }
}
const noiseCache = {};
function noise(kind) {
  if (noiseCache[kind]) return noiseCache[kind];
  const r = 32000, n = Math.floor(r * 17), x = Math.floor(r * 1.5), b = ctx.createBuffer(2, n, r);
  for (let c = 0; c < 2; c++) {
    const raw = new Float32Array(n + x); let a = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < raw.length; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') { a = (a + .02 * w) / 1.02; b0 = .97 * b0 + .03 * w; raw[i] = a * 2.5 + b0 * .16; } // the second term keeps it audible on a phone speaker
     
      else { b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .09; b6 = w * .115926; }
    }
    const d = b.getChannelData(c); // the tail is folded into the head, so the loop point is continuous
    for (let i = 0; i < n; i++) { if (i < x) { const q = i / x * Math.PI / 2; d[i] = raw[i] * Math.sin(q) + raw[n + i] * Math.cos(q); } else d[i] = raw[i]; }
  }
  return (noiseCache[kind] = b);
}
function knock(t, v, out, send, track = (n) => n) {
  for (const [f, d, a] of [[415, .11, 1], [1040, .055, .5], [2150, .02, .25]]) { const o = track(ctx.createOscillator()), e = ctx.createGain(); o.frequency.setValueAtTime(f * 1.06, t); o.frequency.exponentialRampToValueAtTime(f, t + .02); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * a, t + .002); e.gain.exponentialRampToValueAtTime(.0001, t + d * 2.2); o.connect(e); e.connect(out); if (send) e.connect(send); o.start(t); o.stop(t + d * 2.3); }
}
/** Many layers together would hit the limiter, so the whole ambience steps back as it fills up. */
function headroom() { if (!g) return; let p = 0; layers.forEach((l) => { p += (l.gainFor(l.level) * (l.id === 'pink' || l.id === 'brown' ? 2 : 1)) ** 2; }); g.amb.gain.setTargetAtTime(p > 1.6 ? Math.pow(1.6 / p, .42) : 1, ctx.currentTime, .5); }
export const setShape = (id) => { layers.get(id)?.shape(); headroom(); };
/** Silence in `sec` seconds; the fade takes the last `fade` of them. It is written on the audio clock, so it still happens when the page itself has been put to sleep. */
let sleepAt = 0, sleepFade = 0, until = 0;
export function sleepIn(sec, fade = Math.min(45, sec / 3)) {
  if (!g) return; const p = g.sleep.gain, now = ctx.currentTime, end = now + sec, at = (t) => Math.max(.0001, Math.min(1, (end - t) / fade)), rise = p.value < .9 ? 2.5 : .5; sleepAt = end; sleepFade = fade;
  p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); p.linearRampToValueAtTime(at(now + rise), now + rise); if (sec - fade > rise) p.setValueAtTime(1, end - fade); p.linearRampToValueAtTime(.0001, end);
}
/** Takes the fade back. Sound that goes on comes up gently. With `wait`, sound that is being stopped is let go first, or it would swell on its way out. */
export function sleepOff(wait = 0) { if (!g) return; const p = g.sleep.gain, now = ctx.currentTime; sleepAt = 0; if (p.value > .999) { p.cancelScheduledValues(now); p.setValueAtTime(1, now); return; } p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); if (wait) p.setValueAtTime(1, now + wait); else p.linearRampToValueAtTime(1, now + 2.5); }
/** A session says for how long it will want sound, so that enough is queued if the phone is locked. */
export const reach = (sec) => { until = sec > 0 && ctx ? ctx.currentTime + sec : 0; };
document.addEventListener('visibilitychange', () => { if (!ctx) return; layers.forEach((l) => { if (!document.hidden) l.wake(); l.pump(); }); });
export function setLevel(id, v, fade = .25) {
  if (!unlock()) return; const l = layers.get(id);
  if (v <= .005) { if (l) { layers.delete(id); l.stop(Math.max(fade, 1.2)); } } else if (l) l.setLevel(v, fade); else { if (!sleepAt && g.sleep.gain.value < .999) sleepOff(); layers.set(id, new Layer(id, v)); } headroom();
  refresh();
}
export function setMix(mix, fade = 2) { for (const id of [...layers.keys()]) if (!(mix[id] > .005)) setLevel(id, 0, fade); for (const id in mix) if (mix[id] > .005) setLevel(id, mix[id], fade); }
export const stopMix = (fade = 3) => setMix({}, fade);
export const playing = () => layers.size > 0;
export const currentMix = () => Object.fromEntries([...layers].map(([k, l]) => [k, l.level]));
export function setMaster(v) { if (g) g.master.gain.setTargetAtTime(v, ctx.currentTime, .08); }

// ---- bells and cues --------------------------------------------------------
export const CHIMES = [['bowl', 'Deep bowl'], ['bright', 'Small bowl'], ['temple', 'Temple bell'], ['glass', 'Glass chimes'], ['wood', 'Wood block'], ['none', 'Silence']];
export const loadBells = () => ctx && Promise.all([load('ambient/bowl-low.mp3'), load('ambient/bowl-high.mp3')]).catch(() => {});
const partials = (t, list, out, made, c = ctx) => list.forEach(([f, a, d, dl = 0]) => { const o = c.createOscillator(), e = c.createGain(); o.frequency.value = f; e.gain.setValueAtTime(0, t + dl); e.gain.linearRampToValueAtTime(a, t + dl + .008); e.gain.exponentialRampToValueAtTime(.0001, t + dl + d); o.connect(e); e.connect(out); o.start(t + dl); o.stop(t + dl + d + .05); made.push(o); });
/** The volume of bells and cues sits on their buses, so moving the slider also reaches a bell that is already waiting. */
export const setChimeVol = (v) => { if (g) for (const b of [g.bell, g.cue]) b.gain.setTargetAtTime(v, ctx.currentTime, .05); };
/** Schedules a bell on the audio clock. kind: a chime name, 'interval' or 'tick'. Returns {at, cancel()} */
export function bell(kind = 'bowl', delay = 0, vol = 1) {
  if (!ctx || kind === 'none') return null;
  const t = ctx.currentTime + Math.max(.02, delay), out = ctx.createGain(), made = []; out.gain.value = vol; out.connect(g.bell);
  const sample = (name, rate, v, dl = 0) => { const b = buffers.get(`ambient/${name}.mp3`); if (!b) return partials(t + dl, name === 'bowl-low' ? [[230, .22, 7], [231, .1, 7], [634, .09, 5], [1190, .03, 3]] : [[540, .14, 5], [541.6, .07, 5], [1490, .04, 3]], out, made); const s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; a.gain.value = v; s.connect(a); a.connect(out); s.start(t + dl); made.push(s); };
  if (kind === 'bowl') { sample('bowl-low', 1, .75); sample('bowl-high', .75, .16, .02); }
  if (kind === 'bright') sample('bowl-high', 1, .6);
  if (kind === 'temple') partials(t, [[174, .26, 9], [174.8, .13, 9], [348, .12, 6], [415, .1, 5], [523, .06, 4], [871, .035, 2.5], [1320, .015, 1.4]], out, made);
  if (kind === 'glass') partials(t, [[880, .11, 3], [2430, .018, 1], [1108.7, .1, 3, .28], [1318.5, .1, 3.4, .56], [1760, .07, 4, .92], [4840, .008, .8, .92]], out, made);
  if (kind === 'wood') { knock(t, .5, out); knock(t + .42, .38, out); }
  if (kind === 'interval') sample('bowl-high', 1, .3);
  if (kind === 'tick') sample('bowl-high', 1.5, .13);
  return { at: t, cancel() { if (ctx.currentTime < t) made.forEach((n) => { try { n.stop(); } catch {} }); out.disconnect(); } };
}
/** Draws the cue for one phase. style 'bowl': a soft struck tone. 'air': a breath of filtered noise that lasts the whole phase. */
function cue(c, style, phase, dur, t, out, made = []) {
  if (phase === 'hold' || phase === 'rest') return made; const up = phase !== 'out';
  if (style === 'bowl') { const f = up ? (phase === 'sip' ? 594 : 528) : 330; partials(t, [[f, .085, up ? 3.2 : 5.5], [f * 1.004, .045, up ? 3.2 : 5.5], [f * 2.76, .02, 1.8], [f * 5.4, .004, 1]], out, made, c); }
  else { const s = c.createBufferSource(), bp = c.createBiquadFilter(), a = c.createGain(), pk = up ? .55 : .5; s.buffer = noise('pink'); s.loop = true; bp.type = 'bandpass'; bp.Q.value = .9; bp.frequency.setValueAtTime(up ? 420 : 1000, t); bp.frequency.linearRampToValueAtTime(up ? 1250 : 340, t + dur); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(pk, t + dur * (up ? .6 : .22)); a.gain.linearRampToValueAtTime(0, t + dur * .98); s.connect(bp); bp.connect(a); a.connect(out); s.start(t, rnd(0, 5)); s.stop(t + dur); made.push(s); }
  return made;
}
export function breathCue(style, phase, dur, delay = 0) { if (ctx && style !== 'off') cue(ctx, style, phase, dur, ctx.currentTime + Math.max(.02, delay), g.cue); }
/** One round of a breathing pattern as a buffer that loops without a seam: what is still ringing from the round before is already in it. */
const rounds = new Map(), TAIL = 5.6;
function breathRound(style, phases) {
  const key = [style, ctx.sampleRate, ...phases.flat()].join(); if (rounds.has(key)) return rounds.get(key); const cyc = phases.reduce((a, p) => a + p[1], 0), n = 1 + Math.ceil(TAIL / cyc), r = ctx.sampleRate, len = Math.round(cyc * r), o = new OfflineAudioContext(1, len * n, r);
  for (let i = 0; i < n; i++) { let t = i * cyc; for (const [k, d] of phases) { cue(o, style, k, d, t, o.destination); t += d; } }
  const p = o.startRendering().then((b) => { const one = o.createBuffer(1, len, r); one.getChannelData(0).set(b.getChannelData(0).subarray(len * (n - 1))); return one; }); if (rounds.size > 5) rounds.clear(); rounds.set(key, p); return p;
}
export const readyBreath = async (style, phases) => { try { if (ctx && style !== 'off') await breathRound(style, phases); } catch {} };
/** The cues of a whole breathing stage of `dur` seconds, picked up `from` seconds in (negative: it starts that much later). They loop on the audio clock, so they go on when the phone is locked. */
export function breathLoop(style, phases, from, dur) {
  const q = { off: false, cancel() { q.off = true; if (q.src) { q.gain.gain.cancelScheduledValues(0); q.gain.gain.setTargetAtTime(0, ctx.currentTime, .03); try { q.src.stop(ctx.currentTime + .2); } catch {} } } }, c = ctx; if (!c || style === 'off') return q; const zero = c.currentTime - from, cyc = phases.reduce((a, p) => a + p[1], 0);
  breathRound(style, phases).then((b) => {
    const t = Math.max(zero, c.currentTime + .02), u = t - zero; if (q.off || c !== ctx || u > dur - .1) return; const s = q.src = c.createBufferSource(), a = q.gain = c.createGain(); s.buffer = b; s.loop = true;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(1, t + .012); a.gain.setValueAtTime(1, zero + dur - .06); a.gain.linearRampToValueAtTime(0, zero + dur - .01); s.connect(a); a.connect(g.cue); s.start(t, u % cyc); s.stop(zero + dur); q.at = t;
  }).catch(() => {}); return q;
}

// ---- voice -----------------------------------------------------------------
let current = null, duckT = 0;
const duck = (on) => { if (!g) return; const p = g.duck.gain, now = ctx.currentTime; p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); p.setTargetAtTime(on ? .42 : 1, now, on ? .16 : .6); };
export const spokenLength = (t) => voiceLen(hash(t)) || Math.max(1.2, t.length * .075);
export const preload = (texts) => { const d = vdir(); if (ctx && d) for (const t of texts) { const h = hash(t); if (index[d][h]) load(`${d}/${h}.mp3`).catch(() => {}); } };
export async function say(text, { force = false } = {}) {
  if (!force && !S.settings.voice) return; if (!ctx) return; hush(true);
  const token = (current = { text }), h = hash(text);
  for (const d of new Set([vdir(), vdir() && 'voice'])) if (d && index[d][h]) {
    try {
      const b = await load(`${d}/${h}.mp3`); if (current !== token || (!force && !S.settings.voice)) return;
      const s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = b; a.gain.value = Math.pow(S.settings.voiceVol, 1.4) * 1.9; s.connect(a); a.connect(g.voice); const sd = ctx.createGain(); sd.gain.value = .05; a.connect(sd); sd.connect(g.send);
      token.src = s; token.gain = a; duck(true); clearTimeout(duckT); s.onended = () => { if (current === token) { current = null; duck(false); } }; s.start(); return;
    } catch { /* not cached and offline: fall through to the first voice, then the device voice */ }
  }
  if (!('speechSynthesis' in window) || current !== token) return;
  const u = new SpeechSynthesisUtterance(plain(text)); const vs = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en')); u.voice = vs.find((v) => /(Ava|Samantha|Serena|Zoe|Allison|Susan)/.test(v.name) && /premium|enhanced/i.test(v.name + v.voiceURI)) || vs.find((v) => /Samantha|Serena|Karen/.test(v.name)) || vs[0] || null;
  u.lang = u.voice?.lang || 'en-US'; u.rate = .86; u.pitch = .96; u.volume = S.settings.voiceVol; duck(true); u.onend = u.onerror = () => { if (current === token) { current = null; duck(false); } }; token.tts = true; speechSynthesis.speak(u);
}
/** Guidance for a sitting is written on the audio clock, like its bells, so it is still heard when the page is put to sleep.
 *  Returns {ok}: true once the line is in place. If it never is (no recording, not saved yet), the caller says it on time instead. */
const queued = new Set();
export function queueVoice(text, delay) {
  const q = { ok: false, off: false }, c = ctx, h = hash(text); queued.add(q); if (!c) return q; const at = c.currentTime + delay;
  (async () => {
    for (const d of new Set([vdir(), vdir() && 'voice'])) if (d && index[d][h]) {
      let b; try { b = await load(`${d}/${h}.mp3`); } catch { continue; }
      if (q.off || c !== ctx || c.currentTime > at + .3) return;
      const t = Math.max(at, c.currentTime + .02), s = c.createBufferSource(), a = c.createGain(), sd = c.createGain(), p = g.under.gain; s.buffer = b; a.gain.value = Math.pow(S.settings.voiceVol, 1.4) * 1.9; sd.gain.value = .05; s.connect(a); a.connect(g.voice); a.connect(sd); sd.connect(g.send);
      p.setTargetAtTime(.42, t, .16); p.setTargetAtTime(1, t + b.duration, .6); s.onended = () => queued.delete(q); s.start(t); q.src = s; q.gain = a; q.t = t; q.end = t + b.duration; q.ok = true; return;
    }
  })();
  return q;
}
export const midLine = () => !!ctx && [...queued].some((q) => q.ok && ctx.currentTime >= q.t && ctx.currentTime < q.end);
/** Takes back the lines still waiting. One that is being spoken is cut too, unless `spare` is set. */
export function clearVoice(spare) {
  if (!queued.size) return; const now = ctx?.currentTime || 0; let end = 0;
  queued.forEach((q) => { if (spare && q.ok && q.t <= now && q.end > now) { end = q.end; return; } q.off = true; queued.delete(q); if (q.src) { q.gain.gain.setTargetAtTime(0, now, .04); try { q.src.stop(now + .25); } catch {} } });
  if (g) { const p = g.under.gain; p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); p.setTargetAtTime(1, Math.max(now, end), .6); }
}
export function hush(quick) {
  if (!current) return; const c = current; current = null;
  if (c.src) { const now = ctx.currentTime; c.gain.gain.setTargetAtTime(0, now, .04); try { c.src.stop(now + .25); } catch {} } if (c.tts) speechSynthesis.cancel(); if (!quick) duck(false);
}
export const setVoiceVol = (v) => { queued.forEach((q) => q.gain?.gain.setTargetAtTime(Math.pow(v, 1.4) * 1.9, ctx.currentTime, .05)); if (current?.gain) current.gain.gain.setTargetAtTime(Math.pow(v, 1.4) * 1.9, ctx.currentTime, .05); };
export const isSpeaking = () => !!current;
