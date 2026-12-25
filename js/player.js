// Full-screen session player: stretching, breathing, sitting and resting share one engine and one timeline.
import { $, $$, esc, clock, toast, mins, sheet, buzz } from './ui.js';
import { icon } from './scenes.js';
import { place, skyIsDark } from './place.js';
import { Figure } from './figure.js';
import { guide, WORDS } from './guide.js';
import { EX } from './data/exercises.js';
import { MEDITATIONS, PATTERNS } from './data/sessions.js';
import { SCRIPTS, plain } from './data/scripts.js';
import { compile, Engine, goesOn, breathAt, planLines, STAGE_NAMES } from './engine.js';
import * as A from './audio.js';
import { S, save, set, uid, week, isFav, toggleFav, dayKey } from './store.js';
import { areasOf } from './suggest.js';
import { programme } from './data/programmes.js';
import { mixerSheet, weekGrass } from './views.js';

const FELT = [[1, 'Better'], [0, 'The same'], [-1, 'Worse']];
let P = null; // the live player
export const active = () => P;
export const calm = () => S.settings.motion === 'reduce' || (S.settings.motion === 'auto' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const LIVE = 'still.live';
export const unfinished = () => { try { const l = JSON.parse(localStorage.getItem(LIVE)); return l && Date.now() - l.at < 3 * 3600e3 && l.pos > 15 && l.pos < l.total - 15 ? l : null; } catch { return null; } };
export const forget = () => localStorage.removeItem(LIVE);

const spoken = (s) => { const k = s.t === 'rest' ? 'rest' : s.t === 'sit' ? s.kind : ''; return SCRIPTS[k]?.length ? k : ''; };
const nextTurn = (k) => { const n = (S.turns[k] ?? -1) + 1; S.turns[k] = n % SCRIPTS[k].length; return S.turns[k]; };
export async function play(session, { at = 0, credit = null } = {}) {
  if (P) return; A.unlock(); A.sessionAudio(true); A.loadBells();
  const lock = { starting: true }; P = lock; await Promise.race([A.voiceReady, new Promise((r) => setTimeout(r, 1500))]);
  // Each guided sitting takes the next script of its kind. The turn is kept with the session, so picking up an unfinished one goes on with the same words.
  if (S.settings.voice && session.stages.some((s) => spoken(s) && s.turn === undefined)) { session = { ...session, stages: session.stages.map((s) => spoken(s) && s.turn === undefined ? { ...s, turn: nextTurn(spoken(s)) } : s) }; save(); }
  const plan = compile(session, { prep: session.prep ?? S.settings.prep, trans: session.trans ?? S.settings.trans, len: A.spokenLength });
  P = new Player(session, plan, at, credit);
}

const put = (e, t) => { t = String(t); if (e.textContent !== t) e.textContent = t; }; // five times a second, but the page only changes when the words do
class Player {
  constructor(session, plan, at, credit) {
    this.session = session; this.plan = plan; this.lines = planLines(plan); this.bells = []; this.lines2 = new Map(); this.cues = []; this.shown = 0; this.wasPlaying = A.playing(); this.startMix = A.currentMix();
    const mix = session.mix || (S.settings.autoSound && !this.wasPlaying ? S.mix : null); if (mix && Object.keys(mix).length) A.setMix(mix, 4);
    this.el = document.createElement('section'); this.el.id = 'player'; this.el.setAttribute('aria-label', session.name); this.shell(); $('#app').append(this.el); $('#main').inert = true; $('#tabs').inert = true;
    requestAnimationFrame(() => requestAnimationFrame(() => this.el.classList.add('on'))); this.lastBack = document.activeElement;
    this.eng = new Engine(plan, { step: (s, why) => this.step(s, why), event: (e, s) => this.event(e, s), sync: (why) => this.sync(why), done: (c) => this.done(c), away: () => { this.paint(); this.caption('Waiting for you', 'Paused while the screen was away.'); } });
    A.preload(this.lines.slice(0, 6)); if (credit) Object.assign(this.eng.credit, credit); this.eng.start(at); this.tick = setInterval(() => this.beat(), 200); this.raf = requestAnimationFrame((t) => this.frame(t));
    this.wake(); this.vis = () => { if (!document.hidden) { this.wake(); this.beat(); } else this.snap(); }; document.addEventListener('visibilitychange', this.vis); addEventListener('pagehide', this.hide = () => this.snap());
    this.offStatus = A.onStatus((s, id) => { if (s === 'blocked') $('.restore', this.el).hidden = false; if (s === 'running') { $('.restore', this.el).hidden = true; this.sync(); this.payOwed(); } if (s === 'missing') toast('That sound has not been saved for offline use yet.'); });
    this.key = (e) => { if (e.target.closest('input') || $('.sheet')) return; if (e.key === ' ') { e.preventDefault(); if (!e.target.closest('button')) this.toggle(); else e.target.click(); } if (e.key === 'ArrowRight') this.eng.next(); if (e.key === 'ArrowLeft') this.eng.prev(); if (e.key === 'Escape') this.leave(); }; document.addEventListener('keydown', this.key);
    this.media();
  }
  shell() {
    this.el.innerHTML = `<div class="stage"></div><div class="dim" hidden></div>
    <header><button class="ib" data-p="leave" aria-label="End session">${icon('close')}</button><div class="segs" aria-hidden="true">${this.plan.stages.map((s, i) => `<i style="flex:${this.plan.steps.filter((x) => x.stage === i).reduce((a, x) => a + x.dur, 0)}"><b></b></i>`).join('')}</div><button class="ib" data-p="voice" aria-label="Voice guidance" aria-pressed="${S.settings.voice}">${icon(S.settings.voice ? 'voice' : 'mute')}</button><button class="ib" data-p="mix" aria-label="Sounds">${icon('sound')}</button></header>
    <button class="restore pill" hidden data-p="restore">Tap to bring the sound back</button><p class="live sr" aria-live="polite"></p>
    <footer><button class="ib big" data-p="prev" aria-label="Back">${icon('prev', 28)}</button><button class="go" data-p="toggle" aria-label="Pause">${icon('pause', 34)}</button><button class="ib big" data-p="next" aria-label="Next">${icon('next', 28)}</button></footer>`;
    const on = { leave: () => this.leave(), voice: () => this.voice(), mix: () => mixerSheet(), restore: () => A.restore().then(() => { this.offStatusOk = 1; $('.restore', this.el).hidden = true; this.sync(); }), prev: () => this.eng.prev(), next: () => this.eng.next(), toggle: () => this.toggle(), more: () => { this.eng.extend(15); this.paint(); }, done: () => this.close(), felt: (b) => { const v = +b.dataset.v, e = this.entry; if (e.felt === v) delete e.felt; else e.felt = v; save(); buzz(); $$('.felt button', this.el).forEach((x) => x.setAttribute('aria-pressed', e.felt === +x.dataset.v)); }, fav: (b) => { const f = toggleFav(this.session.ref); b.setAttribute('aria-pressed', f); }, again: () => { const s = this.session; this.close(true); setTimeout(() => play(s), 520); } };
    this.el.addEventListener('click', (e) => { const wasDim = this.el.classList.contains('idle') || !$('.dim', this.el).hidden; this.touch(); const b = e.target.closest('[data-p]'); if (b && !(wasDim && b.dataset.p !== 'restore' && this.quiet())) on[b.dataset.p]?.(b); });
    this.el.addEventListener('pointerdown', () => { this.dimAt = Date.now(); }); // swipe the figure for the next or previous move
    let sx = null, sy = 0; this.el.addEventListener('touchstart', (e) => { const t = e.touches[0]; sx = e.target.closest('.room') && t.clientX > 26 && t.clientX < innerWidth - 26 ? t.clientX : null; sy = t.clientY; }, { passive: true }); this.el.addEventListener('touchmove', (e) => { if (sx !== null) { const d = e.touches[0].clientX - sx; $('.figbox', this.el)?.style.setProperty('transform', `translateX(${d * .55}px)`); } }, { passive: true });
    this.el.addEventListener('touchend', (e) => { if (sx === null) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null; const f = $('.figbox', this.el); if (f) { f.style.transition = 'transform .5s var(--spring)'; f.style.transform = ''; setTimeout(() => { f.style.transition = ''; }, 500); } if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) { buzz(); dx < 0 ? this.eng.next() : this.eng.prev(); } }, { passive: true }); this.dimAt = Date.now();
  }
  quiet() { return ['sit', 'rest', 'breath'].includes(this.eng.step?.type) && this.eng.state === 'running'; }
  touch() { this.dimAt = Date.now(); this.el.classList.remove('idle'); $('.dim', this.el).hidden = true; }
  voice() { set('voice', !S.settings.voice); const b = $('[data-p=voice]', this.el); b.innerHTML = icon(S.settings.voice ? 'voice' : 'mute'); b.setAttribute('aria-pressed', S.settings.voice); if (!S.settings.voice) { A.hush(); A.clearVoice(); } else this.sync(); toast(S.settings.voice ? 'Voice on' : 'Voice off. Cues still appear on screen.'); }
  toggle() { if (this.eng.state === 'running') { this.eng.pause(); A.hush(); } else { A.unlock(); A.sessionAudio(true); this.eng.resume(); this.wake(); } this.paint(); }

  // ---- step changes
  step(s, why) {
    this.stepAt = performance.now(); this.instr = -1; if (why === 'skip' || why === 'seek') A.hush();
    const mode = ['lead', 'gap', 'switch', 'move'].includes(s.type) && (s.type !== 'lead' || s.kind === 'stretch') ? 'move' : s.type === 'breath' || (s.type === 'lead' && s.kind === 'breath') ? 'breath' : 'sit'; const st = $('.stage', this.el);
    const sk = mode === 'sit' ? this.sceneOf(s) : ''; const key = mode + sk; if (this.key0 !== key) { this.key0 = key; this.build(mode, sk, st); }
    this.mode = mode; this.el.dataset.mode = mode; this.el.classList.toggle('onnight', mode === 'sit' && skyIsDark(sk)); this.touch();
    this['set_' + mode](s); this.paint(); this.snap(); const at = this.eng?.idx ?? 0, up = this.plan.steps.slice(at, at + 5).flatMap((x) => x.events.filter((e) => e.say).map((e) => e.say)); A.preload(up.slice(0, 12));
  }
  sceneOf(s) { if (s.scene) return s.scene; const st = this.plan.stages[s.stage]; return MEDITATIONS[st.t === 'rest' ? 'rest' : st.kind || 'mindful'].scene; }
  build(mode, sk, st) {
    this.fig?.stop(); this.fig = null; const d = document.createElement('div'); d.className = 'scenebox ' + mode;
    d.innerHTML = mode === 'move' ? `<div class="figwrap room">${place('studio', { live: true })}<div class="figbox"></div><i class="hold"></i></div><div class="info"><p class="over"></p><h1></h1><p class="instr"></p></div><div class="count"><span class="num" role="timer"></span><span class="unit"></span><button class="more" data-p="more" hidden>+15 s</button></div><div class="nextup"></div>`
      : mode === 'breath' ? `<div class="full tidebox"></div><div class="bword"><h1></h1><span class="num"></span></div><p class="foot"></p>`
      : `${place(sk, { live: true, wx: true })}<div class="sitinfo"><p class="over"></p><span class="num" role="timer"></span></div><p class="caption"></p>`;
    const old = st.lastElementChild; st.append(d); if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 900); } this.box = d;
    if (mode === 'breath') this.flower = guide(S.settings.guide, $('.tidebox', d), $('.bword', d), { low: .7, high: .34 }); this.land = mode === 'sit' ? $('still-place', d) : null;
  }
  set_move(s) {
    const b = this.box, e = EX[s.ex], live = s.type === 'move', side = s.type === 'switch' ? 1 : s.side || 0; if (!e) return;
    const f = $('.figbox', b); const fk = s.ex; if (this.figEx !== fk || !this.fig || this.fig.el !== f) { this.fig?.stop(); f.animate?.([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: calm() ? 0 : 500, easing: 'ease-out' }); this.fig = new Figure(f, s.ex, { mirror: side === 1 }); this.figEx = fk; b.classList.toggle('mat0', (this.fig.spec.props || []).some((p) => p[0] === 'topmat')); } this.fig.setMirror(side === 1);
    const n = this.fig.J.length - 1, eco = S.settings.battery; if (calm()) { this.fig.stop(); this.fig.frame(live && !e.flow ? n : n); } else if (live && !e.flow) { this.fig.play('hold', { fps: eco ? 20 : 36 }); if (eco) setTimeout(() => { if (this.fig?.mode === 'hold') this.fig.stop(); }, 3200); } else this.fig.play('demo', { fps: eco ? 20 : 36 });
    const w = e.sides === 2 ? (side ? 'Left side' : 'Right side') : ''; $('.over', b).textContent = { lead: s.first ? 'Get ready' : 'Next, stretching', gap: 'Coming up', switch: 'Change sides', move: w || (e.flow ? 'Keep moving' : 'Hold') }[s.type]; $('h1', b).textContent = e.name; $('.live', this.el).textContent = `${$('.over', b).textContent}. ${e.name}`;
    const nx = this.plan.steps.slice(s.i + 1).find((x) => x.type === 'move' && x.ex !== s.ex && x.stage === s.stage) , ns = !nx && this.plan.stages[s.stage + 1], nu = $('.nextup', b);
    nu.innerHTML = live || s.type === 'switch' ? (nx ? `<div class="mini"></div><span>Next<b>${esc(EX[nx.ex].name)}</b></span>` : ns ? `<span>Next<b>${STAGE_NAMES[ns.t]}</b></span>` : '<span>Last one</span>') : ''; if (nx && $('.mini', nu)) new Figure($('.mini', nu), nx.ex); this.instruct(s, 0, true);
  }
  instruct(s, u, force) {
    const e = EX[s.ex], live = s.type === 'move', list = live ? (s.side ? [e.breath, ...e.steps] : [...e.steps, e.breath]) : [e.start], i = live ? Math.min(list.length - 1, Math.floor(u / Math.max(5, Math.min(9, s.dur / list.length)))) : 0; if (i === this.instr && !force) return; this.instr = i; this.fade($('.instr', this.box), list[i]);
  }
  fade(el, t) { if (!el || el.dataset.t === t) return; el.dataset.t = t; if (!el.textContent || calm()) { el.textContent = t; return; } el.style.opacity = 0; clearTimeout(el._f); el._f = setTimeout(() => { el.textContent = t; el.style.opacity = 1; }, 260); }
  set_breath(s) { const st = this.plan.stages[s.stage], p = PATTERNS[st.pattern]; this.bkey = -1; this.nextCue = -1; $('.foot', this.box).textContent = ''; if (s.type === 'lead') { $('h1', this.box).textContent = 'Settle in'; $('.live', this.el).textContent = 'Breathing. Settle in.'; this.flower.set(0, null, calm()); } this.pname = p?.name || 'Your pattern'; }
  set_sit(s) { const st = this.plan.stages[s.stage], m = MEDITATIONS[st.t === 'rest' ? 'rest' : st.kind]; $('.over', this.box).textContent = m.name; $('.live', this.el).textContent = m.name; if (s.type === 'lead') this.caption('', s.first ? 'Get comfortable. The bell will ring when we begin.' : 'Let yourself settle.'); else if (!s.events.length) this.caption('', ''); }
  caption(_, t, hold = 0) { if (this.mode !== 'sit') { if (this.mode === 'move') { this.fade($('.instr', this.box), t); this.instr = -2; } else $('.foot', this.box).textContent = t; return; } const c = $('.caption', this.box); this.fade(c, t); clearTimeout(this.capT); if (hold) this.capT = setTimeout(() => this.fade(c, ''), hold * 1000); }

  // ---- timed events
  event(e, s) { if (e.say) { const q = this.lines2.get(e); if (!q?.ok) { if (q) q.off = true; A.say(e.say); } if (this.mode === 'sit') this.caption('', plain(e.say), A.spokenLength(e.say) + 3.5); } if (e.bell === 'tick') A.bell('tick'); }
  /** How far the audio clock has moved against the session, since both were last lined up. */
  slip() { return A.context()?.state === 'running' ? Math.abs(A.audioState().time - this.eng.pos() - this.anchor) : 0; }
  sync(why) { // (re)build everything scheduled on the audio clock from the wall-clock position
    if (why === 'natural' && this.eng?.state === 'running' && this.eng.idx <= this.aheadTo && this.slip() < .4) return; // already in place
    A.clearVoice(); this.lines2.clear(); this.aheadTo = -1;
    this.bells.forEach((b) => b?.cancel()); this.bells = []; this.cues.forEach((c) => c?.cancel()); this.cues = []; this.nextCue = -1; this.endBell = null; const e = this.eng; if (!e || e.state !== 'running') return; const p = e.pos(), all = this.plan.steps, on = goesOn(this.plan, e.step); this.anchor = A.audioState().time - p;
    // A sitting is written out to its end, and on through any sitting or rest that follows, in case the screen locks.
    for (let i = e.idx; i === e.idx || (on && goesOn(this.plan, all[i])); i++) {
      const s = all[i], u = p - s.t0; this.aheadTo = i;
      for (const b of s.bells || []) if (b.at > u - .3) this.bells.push(A.bell(b.bell === 'start' ? 'bright' : 'interval', b.at - u, 1));
      if (on && S.settings.voice) for (const x of s.events) if (x.say && x.at > u - .3) this.lines2.set(x, A.queueVoice(x.say, x.at - u));
    }
    const left = e.total - p; if (this.aheadTo === all.length - 1) this.bells.push(this.endBell = A.bell(S.settings.chime, left, 1));
  }
  payOwed() { if (this.owed && Date.now() < this.owed) { A.bell(S.settings.chime, .1); } this.owed = 0; }

  beat() {
    this.eng.tick(); if (this.eng.state === 'done' || this.closed) return; if (this.aheadTo >= 0 && goesOn(this.plan, this.eng.step) && this.eng.state === 'running' && this.slip() > .4 && !A.midLine()) this.sync(); this.paint(); if (++this.shown % 25 === 0) this.snap();
    const idle = Date.now() - this.dimAt, eco = S.settings.battery; if (this.quiet()) { if (idle > 6500) this.el.classList.add('idle'); if (eco && idle > 15000) $('.dim', this.el).hidden = false; }
  }
  paint() {
    const e = this.eng, s = e?.step; if (!s) return; const p = e.pos(), u = p - s.t0, left = s.dur - u, b = this.box, run = e.state === 'running', g = $('.go', this.el);
    if (this.wasRun !== run) { this.wasRun = run; g.innerHTML = icon(run ? 'pause' : 'play', 34); g.setAttribute('aria-label', run ? 'Pause' : 'Resume'); this.el.classList.toggle('paused', !run); if (!run) this.fig?.stop(); else if (this.mode === 'move' && this.fig && !this.fig.raf) this.set_move(s); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = run ? 'playing' : 'paused'; }
    $$('.segs b', this.el).forEach((x, i) => { const l = this.plan.steps.filter((y) => y.stage === i), a = l[0].t0, z = l.at(-1).t0 + l.at(-1).dur; const v = `scaleX(${Math.max(0, Math.min(1, (p - a) / (z - a))).toFixed(3)})`; if (x.dataset.v !== v) x.style.transform = x.dataset.v = v; });
    if (this.mode === 'move') { const n = Math.max(1, Math.ceil(left - .02)); put($('.num', b), n > 99 ? clock(n) : n); put($('.unit', b), s.type === 'move' ? '' : 'seconds'); $('.more', b).hidden = s.type !== 'move'; b.style.setProperty('--p', Math.min(1, u / s.dur)); b.classList.toggle('waiting', s.type !== 'move'); if (this.instr !== -2) this.instruct(s, u); }
    if (this.mode === 'breath') { put($('.foot', b), !run && e.state === 'paused' ? 'Paused' : s.type === 'lead' ? `Starting in ${Math.max(1, Math.ceil(left))}` : `${this.pname}  ·  ${clock(left)} left`); if (s.type === 'breath' && run) this.breathCues(s, u); }
    if (this.mode === 'sit') { put($('.num', b), s.type === 'lead' ? Math.max(1, Math.ceil(left)) : clock(left)); this.moveLight(s, u); }
  }
  moveLight(s, u) { if (this.land) this.land.light = s.type === 'lead' ? 0 : Math.min(1, u / s.dur); } // the sun or moon crosses the sky once per sitting
  breathCues(s, u) {
    const c = breathAt(s.phases, s.cycle, u), end = s.dur; if (this.bkey === -1) this.sound(c, 0); this.bkey = c.key;
    if (c.left < 1.1 && this.nextCue !== c.key + 1 && u + c.left < end - .5) { this.nextCue = c.key + 1; const n = s.phases[(c.i + 1) % s.phases.length]; this.sound({ kind: n[0], dur: n[1], key: c.key + 1 }, c.left); }
  }
  sound(c, delay) { this.cues = this.cues.filter((x) => x && x.at > (A.audioState().time - 20)); const k = A.breathCue(S.settings.breathCue, c.kind, c.dur, delay); if (k) this.cues.push(k); if (S.settings.breathVoice && c.dur >= 2.4) { const w = { in: 'Breathe in.', out: 'Breathe out.', hold: 'Hold softly.', rest: 'Rest.' }[c.kind]; if (w) setTimeout(() => { if (this.eng.state === 'running' && this.eng.step.type === 'breath') A.say(w); }, delay * 1000); } }
  frame(now) {
    const busy = this.mode === 'breath' && this.flower && !document.hidden; if (!busy) { this.raf = 0; clearTimeout(this.rest); this.rest = setTimeout(() => { if (P === this) this.raf = requestAnimationFrame((t) => this.frame(t)); }, 300); return; } this.raf = requestAnimationFrame((t) => this.frame(t)); if (now - (this.lastF || 0) < (S.settings.battery ? 70 : 30)) return; this.lastF = now; const e = this.eng, s = e.step; if (!s) return; const u = e.pos() - s.t0;
    if (s.type === 'lead') { this.flower.set(.05 + .04 * Math.sin(now / 900), null, calm()); $('.num', this.box).textContent = ''; return; }
    const c = breathAt(s.phases, s.cycle, u); this.flower.set(c.v, (u % s.cycle) / s.cycle, calm()); const w = WORDS[c.kind], h = $('h1', this.box); if (this.word !== c.key || h.textContent !== w) { this.word = c.key; h.textContent = w; if (!calm()) h.animate?.([{ opacity: 0 }, { opacity: 1 }], 350); } const n = c.dur >= 2 ? Math.max(1, Math.ceil(c.left - .02)) : ''; const el = $('.num', this.box); if (el.textContent !== String(n)) el.textContent = n;
  }

  // ---- endings
  done(credit) {
    clearInterval(this.tick); const ok = this.endBell && A.context()?.state === 'running' && this.endBell.at <= A.audioState().time + .6 && this.endBell.at > A.audioState().time - 3; if (!ok && S.settings.chime !== 'none') { this.owed = Date.now() + 60000; if (A.context()?.state === 'running') this.payOwed(); }
    this.log(credit); forget(); setTimeout(() => A.say('Your session is complete. Take your time.'), 3200); this.finish(credit);
  }
  log(credit) { const sec = Math.round(Object.values(credit).reduce((a, b) => a + b, 0)); if (sec < 45 || this.logged) return sec; this.logged = true; S.hist.push(this.entry = { id: uid(), t: Date.now(), sec, name: this.session.name, by: Object.fromEntries(Object.entries(credit).filter((x) => x[1] >= 1).map(([k, v]) => [k, Math.round(v)])), ...this.about(credit) });
    const g = this.session.prog, at = g && S.prog.at[g.id]; if (at && at.n === g.day && sec >= this.eng.total * .5) { at.n++; at.done = dayKey(Date.now()); this.progDone = `Day ${g.day + 1} of ${programme(g.id).days.length} done`; } // half of it is enough to move on
    save(); return sec; }
  about(credit) { const st = this.plan.stages, o = {}; if (credit.stretch >= 60) { o.areas = areasOf(st.flatMap((s) => s.items || [])); o.routines = st.map((s) => s.routine).filter(Boolean); } if (credit.sit >= 60) o.kinds = [...new Set(st.filter((s) => s.t === 'sit').map((s) => s.kind))]; return o; }
  finish(credit) {
    const sec = Object.values(credit).reduce((a, b) => a + b, 0), used = Object.entries(credit).filter((x) => x[1] >= 20), ref = this.session.ref; this.fig?.stop(); this.wakeOff(); this.touch(); this.key0 = 'end'; this.mode = 'end'; this.el.dataset.mode = 'end'; this.el.classList.remove('idle', 'paused'); const sk = this.session.scene || 'evening'; this.el.classList.toggle('onnight', skyIsDark(sk));
    const d = document.createElement('div'); d.className = 'scenebox end'; d.innerHTML = `${place(sk, { live: true, wx: true })}<div class="endinfo"><p class="over">${this.progDone || esc(this.session.name)}</p><h1>${sec >= 45 ? `${Math.max(1, Math.round(sec / 60))} ${Math.round(sec / 60) > 1 ? 'minutes' : 'minute'},<br>well spent.` : 'That was a short one.'}</h1></div><div class="endpanel">${used.length > 1 ? `<p class="parts">${used.map(([k, v]) => `<span><b>${Math.max(1, Math.round(v / 60))}</b> ${STAGE_NAMES[k].toLowerCase()}</span>`).join('')}</p>` : ''}${this.entry ? `<div class="felt" role="group" aria-label="How do you feel now?"><p>How do you feel now?</p><div>${FELT.map(([v, l]) => `<button data-p="felt" data-v="${v}" aria-pressed="false">${l}</button>`).join('')}</div></div>` : ''}${weekGrass(week())}<div class="two"><button class="btn" data-p="done">Done</button>${ref ? `<button class="ib heart" data-p="fav" aria-label="Favourite" aria-pressed="${isFav(ref)}">${icon('heart')}</button>` : ''}</div></div>`;
    const st = $('.stage', this.el), old = st.lastElementChild; st.append(d); this.box = d; if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 900); } $('.btn', d).focus({ preventScroll: true });
  }
  leave() {
    if (this.mode === 'end') return this.close(); const was = this.eng.state === 'running'; if (was) { this.eng.pause(); A.hush(); this.paint(); }
    const c = this.eng.credit, sec = Object.values(c).reduce((a, b) => a + b, 0); let acted = false; sheet({ label: 'End session', render: () => `<h2>End here?</h2><p class="lead">${sec >= 45 ? `${mins(sec)} so far will be kept in your history.` : 'Sessions under a minute are not recorded.'}</p><button class="btn" data-a="stay">Keep going</button><button class="btn ghost" data-a="end">End session</button>`, on: { stay: (_, s) => s.close(), end: (_, s) => { acted = true; s.close(); this.eng.stop(); clearInterval(this.tick); const k = this.log(c); forget(); if (k >= 45) this.finish(c); else this.close(); } }, onClose: () => { if (!acted && was) { this.eng.resume(); this.paint(); } } });
  }
  snap() { const e = this.eng; if (!e || !['running', 'paused'].includes(e.state)) return; try { localStorage.setItem(LIVE, JSON.stringify({ session: this.session, pos: e.pos(), total: e.total, credit: e.credit, at: Date.now() })); } catch {} }
  close() {
    if (this.closed) return; this.closed = true; clearInterval(this.tick); cancelAnimationFrame(this.raf); clearTimeout(this.capT); this.fig?.stop(); this.eng.state = 'stopped'; this.sync(); A.hush(); if (this.wasPlaying) A.setMix(this.startMix, 3); else A.stopMix(4); A.sessionAudio(false); this.offStatus(); this.wakeOff(); document.removeEventListener('visibilitychange', this.vis); removeEventListener('pagehide', this.hide); document.removeEventListener('keydown', this.key); if ('mediaSession' in navigator) { navigator.mediaSession.playbackState = 'none'; }
    this.el.classList.remove('on'); $('#main').inert = false; $('#tabs').inert = false; this.lastBack?.focus?.({ preventScroll: true }); setTimeout(() => { this.el.remove(); }, 480); P = null; dispatchEvent(new Event('still:closed'));
  }
  // ---- device
  async wake() { if (!S.settings.wake || this.lock || this.mode === 'end' || document.hidden) return; try { const l = await navigator.wakeLock.request('screen'); if (this.closed) { l.release(); return; } this.lock = l; l.addEventListener('release', () => { this.lock = null; }); } catch { if (!S.seen.wake) { S.seen.wake = 1; save(); toast('This device may let the screen sleep. Set Auto-Lock to Never for long sessions.'); } } }
  wakeOff() { try { this.lock?.release(); } catch {} this.lock = null; }
  media() { if (!('mediaSession' in navigator)) return; try { navigator.mediaSession.metadata = new MediaMetadata({ title: this.session.name, artist: 'STILL', artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] }); const h = (n, f) => { try { navigator.mediaSession.setActionHandler(n, f); } catch {} }; h('play', () => { if (P === this && this.eng.state === 'paused') this.toggle(); }); h('pause', () => { if (P === this && this.eng.state === 'running') this.toggle(); }); h('nexttrack', () => P === this && this.eng.next()); h('previoustrack', () => P === this && this.eng.prev()); } catch {} }
}
