// Full-screen session player: stretching, breathing, sitting and resting share one engine and one timeline.
import { $, $$, esc, clock, toast, mins, sheet, noteSheet, buzz } from './ui.js';
import { icon } from './scenes.js';
import { place, skyIsDark } from './place.js';
import { Figure } from './figure.js';
import { guide, WORDS } from './guide.js';
import { EX, sideCue } from './data/exercises.js';
import { MEDITATIONS, PATTERNS, PHRASES } from './data/sessions.js';
import { SCRIPTS, plain } from './data/scripts.js';
import { compile, Engine, goesOn, breathAt, planLines, STAGE_NAMES } from './engine.js';
import * as A from './audio.js';
import * as Sleep from './sleep.js';
import * as Media from './media.js';
import { note } from './diary.js';
import { S, save, set, uid, week, isFav, toggleFav, dayKey } from './store.js';
import { areasOf } from './suggest.js';
import { programme } from './data/programmes.js';
import { mixerSheet, weekGrass } from './views.js';

const FELT = [[1, 'Better'], [0, 'The same'], [-1, 'Worse']], SAY = { in: PHRASES.in, out: PHRASES.out, hold: PHRASES.hold, rest: PHRASES.restb }, STAY = 20; // minutes that a session's sound outlives it, if nobody comes back to end it
const sum = (credit) => Object.values(credit).reduce((a, b) => a + b, 0);
let P = null; // the live player
export const active = () => P;
export const calm = () => S.settings.motion === 'reduce' || (S.settings.motion === 'auto' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const spent = (sec) => { const n = Math.max(1, Math.round(sec / 60)); return `${n} ${n > 1 ? 'minutes' : 'minute'},<br>well spent.`; };
const LIVE = 'still.live';
const cutOff = () => { try { const l = JSON.parse(localStorage.getItem(LIVE)); return Array.isArray(l.session.stages) && [l.pos, l.total, l.at, ...Object.values(l.credit)].every(Number.isFinite) ? l : null; } catch { return null; } };
export const unfinished = () => { const l = cutOff(); return l && Date.now() - l.at < 3 * 3600e3 && l.pos > 15 && l.pos < l.total - 15 ? l : null; };
export const forget = () => localStorage.removeItem(LIVE);
/** A session that was cut off and will not be picked up again still counts for the time it ran. Returns the seconds kept. */
export function settle() { const l = cutOff(); if (P || !l) return 0; forget(); const r = record(l.session, l.credit, l.total, l.at); return r.entry ? r.sec : 0; }
/** Writes what was done into the history, on the day it was done; less than 45 seconds is not kept. */
function record(session, credit, total, at) {
  const sec = Math.round(sum(credit)), r = { sec }; if (sec < 45) return r; r.entry = { id: uid(), t: at, sec, name: session.name, by: Object.fromEntries(Object.entries(credit).filter((x) => x[1] >= 1).map(([k, v]) => [k, Math.round(v)])), ...about(session.stages, credit) }; S.hist.push(r.entry); S.hist.sort((a, b) => a.t - b.t);
  const g = session.prog, on = g && S.prog.at[g.id]; if (on && on.n === g.day && sec >= total * .5) { on.n++; on.done = dayKey(at); r.day = `Day ${g.day + 1} of ${programme(g.id).days.length} done`; } // half of it is enough to move on
  save(); return r;
}
function about(st, credit) { const o = {}; if (credit.stretch >= 60) { o.areas = areasOf(st.flatMap((s) => s.items || [])); o.routines = st.map((s) => s.routine).filter(Boolean); } if (credit.sit >= 60) o.kinds = [...new Set(st.filter((s) => s.t === 'sit').map((s) => s.kind))]; return o; }

const spoken = (s) => { const k = s.t === 'rest' ? 'rest' : s.t === 'sit' ? s.kind : ''; return SCRIPTS[k]?.length ? k : ''; };
const nextTurn = (k) => { const n = (S.turns[k] ?? -1) + 1; S.turns[k] = n % SCRIPTS[k].length; return S.turns[k]; };
export async function play(session, { at = 0, credit = null } = {}) {
  if (P) return; if (!credit) settle(); A.unlock(); const fading = Sleep.takeBack(); A.sessionAudio(true); A.loadBells();
  const lock = { starting: true }; P = lock; await Promise.race([Promise.all([A.voiceReady, A.mended()]), new Promise((r) => setTimeout(r, 1500))]);
  // Each guided sitting takes the next script of its kind. The turn is kept with the session, so picking up an unfinished one goes on with the same words.
  if (S.settings.voice && session.stages.some((s) => spoken(s) && s.turn === undefined)) { session = { ...session, stages: session.stages.map((s) => spoken(s) && s.turn === undefined ? { ...s, turn: nextTurn(spoken(s)) } : s) }; save(); }
  const plan = compile(session, { prep: session.prep ?? S.settings.prep, trans: session.trans ?? S.settings.trans, less: S.settings.guidance === 'less', len: A.spokenLength });
  const b = plan.steps.find((s) => s.type === 'breath'); if (b) await Promise.race([A.readyBreath(S.settings.breathCue, b.phases), new Promise((r) => setTimeout(r, 600))]); // so that the first breath starts on time
  P = new Player(session, plan, at, credit, fading);
}

const put = (e, t) => { t = String(t); if (e.textContent !== t) e.textContent = t; }; // five times a second, but the page only changes when the words do
class Player {
  constructor(session, plan, at, credit, fading) { // fading: what is playing is left over from a bedtime session, so it is not kept on
    this.session = session; this.plan = plan; this.open = plan.steps.some((s) => s.open); this.lines = planLines(plan); this.bells = []; this.lines2 = new Map(); this.cues = []; this.shown = 0; this.wasPlaying = A.playing() && !fading; this.startMix = A.currentMix(); this.hear();
    const mix = session.mix || (S.settings.autoSound && !this.wasPlaying && Object.keys(S.mix).length ? S.mix : null); if (mix) A.setMix(mix, 4); else if (fading) A.stopMix(4); // a session with a silence of its own stops what was playing
    this.el = document.createElement('section'); this.el.id = 'player'; this.el.setAttribute('aria-label', session.name); this.shell(); $('#app').append(this.el); $('#main').inert = true; $('#tabs').inert = true;
    requestAnimationFrame(() => requestAnimationFrame(() => this.el.classList.add('on'))); this.lastBack = document.activeElement;
    this.eng = new Engine(plan, { step: (s, why) => this.step(s, why), event: (e, s) => this.event(e, s), sync: (why) => this.sync(why), done: (c) => this.done(c), away: (s) => { note(`waited, the page had slept ${Math.round(s)} s`); this.paint(); this.caption('Waiting for you', 'Paused while the screen was away.'); } });
    A.preload(this.lines.slice(0, 6)); if (credit) Object.assign(this.eng.credit, credit); this.eng.start(at); this.tick = setInterval(() => this.beat(), 200); this.raf = requestAnimationFrame((t) => this.frame(t));
    this.vis = () => { if (!document.hidden) { this.touch(); this.wake(); this.beat(); this.greet(); this.longer(); } else this.snap(); if (this.plan.stages[this.eng.step?.stage]?.t === 'breath' && this.eng.state === 'running' && this.speaks()) this.sync('keep'); }; document.addEventListener('visibilitychange', this.vis); addEventListener('pagehide', this.hide = () => this.snap()); addEventListener('still:quiet', this.over = () => { this.wasPlaying = false; }); // the sleep timer has ended what was playing, so it does not come back
    this.offStatus = A.onStatus((s, id) => { if (s === 'blocked') $('.restore', this.el).hidden = this.mode === 'end'; if (s === 'running') { $('.restore', this.el).hidden = true; if (this.heardOn !== A.context() || this.slip() > .2) this.sync(); this.payOwed(); } if (s === 'missing') toast('That sound has not been saved for offline use yet.'); });
    this.key = (e) => { if (e.target.closest('input') || $('.sheet')) return; if (e.key === ' ') { e.preventDefault(); if (!e.target.closest('button')) this.toggle(); else e.target.click(); } if (e.key === 'ArrowRight' && !this.open) this.eng.next(); if (e.key === 'ArrowLeft' && !this.open) this.eng.prev(); if (e.key === 'Escape') this.leave(); }; document.addEventListener('keydown', this.key);
    this.media(); note(`started ${session.name}, ${Math.round(plan.total)} s${at ? `, from ${Math.round(at)} s` : ''}`);
  }
  /** With the breath's sound on, breathing can be followed with the screen off. */
  hear() { this.plan.heard = S.settings.breathCue !== 'off' || (this.speaks() && S.settings.voiceSrc !== 'device'); }
  speaks() { return S.settings.breathVoice && S.settings.voice; }
  shell() {
    this.el.innerHTML = `<div class="stage"></div><div class="dim${this.plan.asleep && !S.settings.battery ? ' dusk' : ''}" hidden></div>
    <header><button class="ib" data-p="leave" aria-label="${this.open ? 'Finish' : 'End session'}">${icon('close')}</button><div class="segs${this.open ? ' none' : ''}" aria-hidden="true">${this.plan.stages.map((s, i) => `<i style="flex:${this.plan.steps.filter((x) => x.stage === i).reduce((a, x) => a + x.dur, 0)}"><b></b></i>`).join('')}</div><button class="ib" data-p="voice" aria-label="Voice guidance" aria-pressed="${S.settings.voice}">${icon(S.settings.voice ? 'voice' : 'mute')}</button><button class="ib" data-p="mix" aria-label="Sounds">${icon('sound')}</button></header>
    <button class="restore pill" hidden data-p="restore">Tap to bring the sound back</button><p class="live sr" aria-live="polite"></p>
    <footer>${this.open ? '<i class="big"></i>' : `<button class="ib big" data-p="prev" aria-label="Back">${icon('prev', 28)}</button>`}<button class="go" data-p="toggle" aria-label="Pause">${icon('pause', 34)}</button>${this.open ? `<button class="ib big" data-p="leave" aria-label="Finish">${icon('check', 28)}</button>` : `<button class="ib big" data-p="next" aria-label="Next">${icon('next', 28)}</button>`}</footer>`;
    const on = { leave: () => this.leave(), voice: () => this.voice(), mix: () => this.mixer(), restore: () => A.restore().then(() => { this.offStatusOk = 1; $('.restore', this.el).hidden = true; this.sync(); }), prev: () => this.eng.prev(), next: () => this.eng.next(), toggle: () => this.toggle(), more: () => { this.eng.extend(15); this.paint(); }, done: () => this.close(), longer: () => this.addLonger(), note: (b) => noteSheet(this.entry.note || '', (v) => { const e = this.entry, m = $('.mine', this.el); if (v) e.note = v; else delete e.note; save(); m.textContent = v; m.hidden = !v; b.textContent = v ? 'Change the note' : 'Add a note'; }), hush: () => { A.stopMix(2.5); Sleep.takeBack(3); $('.fading', this.el).textContent = 'The sound is off.'; $('.btn', this.box).focus({ preventScroll: true }); }, felt: (b) => { const v = +b.dataset.v, e = this.entry; if (e.felt === v) delete e.felt; else e.felt = v; save(); buzz(); $$('.felt [data-v]', this.el).forEach((x) => x.setAttribute('aria-pressed', e.felt === +x.dataset.v)); }, fav: (b) => { const f = toggleFav(this.session.ref); b.setAttribute('aria-pressed', f); }, };
    this.el.addEventListener('click', (e) => { const wasDim = this.el.classList.contains('idle') || !$('.dim', this.el).hidden; this.touch(); const b = e.target.closest('[data-p]'); if (b && !(wasDim && b.dataset.p !== 'restore' && this.quiet())) on[b.dataset.p]?.(b); });
    this.el.addEventListener('pointerdown', () => { this.dimAt = Date.now(); }); // swipe the figure for the next or previous move
    let sx = null, sy = 0; this.el.addEventListener('touchstart', (e) => { const t = e.touches[0]; sx = e.target.closest('.room') && t.clientX > 26 && t.clientX < innerWidth - 26 ? t.clientX : null; sy = t.clientY; }, { passive: true }); this.el.addEventListener('touchmove', (e) => { if (sx !== null) { const d = e.touches[0].clientX - sx; $('.figbox', this.el)?.style.setProperty('transform', `translateX(${d * .55}px)`); } }, { passive: true });
    this.el.addEventListener('touchend', (e) => { if (sx === null) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null; const f = $('.figbox', this.el); if (f) { f.style.transition = 'transform .5s var(--spring)'; f.style.transform = ''; setTimeout(() => { f.style.transition = ''; }, 500); } if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) { buzz(); dx < 0 ? this.eng.next() : this.eng.prev(); } }, { passive: true }); this.dimAt = Date.now();
  }
  quiet() { return ['sit', 'rest', 'breath'].includes(this.eng.step?.type) && this.eng.state === 'running'; }
  touch() { this.dimAt = Date.now(); this.el.classList.remove('idle'); $('.dim', this.el).hidden = true; clearTimeout(this.duskT); if (this.asleep) this.duskT = setTimeout(() => { $('.dim', this.el).hidden = false; }, 25000); }
  voice() { set('voice', !S.settings.voice); const b = $('[data-p=voice]', this.el); b.innerHTML = icon(S.settings.voice ? 'voice' : 'mute'); b.setAttribute('aria-pressed', S.settings.voice); this.hear(); if (!S.settings.voice) { A.hush(); A.clearVoice(); } else this.sync(); toast(S.settings.voice ? 'Voice on' : 'Voice off. Cues still appear on screen.'); }
  toggle() { note(this.eng.state === 'running' ? 'paused' : 'resumed'); if (this.eng.state === 'running') { this.eng.pause(); A.hush(); } else { A.unlock(); A.sessionAudio(true); if (this.hushed) { if (!A.playing()) A.setMix(this.hushed, 1.5); this.hushed = null; } this.eng.resume(); this.wake(); } this.paint(); }

  // ---- step changes
  step(s, why) {
    this.stepAt = performance.now(); this.instr = -1; if (why === 'skip' || why === 'seek') A.hush();
    const mode = ['lead', 'gap', 'switch', 'move'].includes(s.type) && (s.type !== 'lead' || s.kind === 'stretch') ? 'move' : s.type === 'breath' || (s.type === 'lead' && s.kind === 'breath') ? 'breath' : 'sit'; const st = $('.stage', this.el);
    const sk = mode === 'sit' ? this.sceneOf(s) : ''; const key = mode + sk; if (this.key0 !== key) { this.key0 = key; this.build(mode, sk, st); }
    this.mode = mode; if (this.walking()) this.wakeOff(); else this.wake(); this.el.dataset.mode = mode; this.el.classList.toggle('onnight', mode === 'sit' && skyIsDark(sk)); if (!s.slower || why !== 'natural') this.touch();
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
    const f = $('.figbox', b); const fk = s.ex, was = this.fig; if (this.figEx !== fk || !this.fig || this.fig.el !== f) { this.fig?.stop(); f.animate?.([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: calm() ? 0 : 500, easing: 'ease-out' }); this.fig = new Figure(f, s.ex, { mirror: side === 1 }); this.figEx = fk; b.classList.toggle('mat0', (this.fig.spec.props || []).some((p) => p[0] === 'topmat')); } const on = was === this.fig && this.figSide === side; this.figSide = side; this.fig.setMirror(side === 1); // on: the same figure on the same side goes on from where it is
    const n = this.fig.J.length - 1, eco = S.settings.battery; if (calm()) { this.fig.stop(); this.fig.frame(live && !e.flow ? n : n); } else if (live && !e.flow) { this.fig.play('hold', { fps: eco ? 20 : 60, on }); if (eco) setTimeout(() => { if (this.fig?.mode === 'hold') this.fig.stop(); }, 3200); } else this.fig.play('demo', { fps: eco ? 20 : 60, on });
    const w = e.sides === 2 ? sideCue(e, side) : ''; $('.over', b).textContent = { lead: s.first ? 'Get ready' : 'Next, stretching', gap: 'Coming up', switch: 'Change sides', move: w || (e.flow ? 'Keep moving' : 'Hold') }[s.type]; $('h1', b).textContent = e.name; $('.live', this.el).textContent = `${$('.over', b).textContent}. ${e.name}`;
    const nx = this.plan.steps.slice(s.i + 1).find((x) => x.type === 'move' && x.ex !== s.ex && x.stage === s.stage) , ns = !nx && this.plan.stages[s.stage + 1], nu = $('.nextup', b);
    nu.innerHTML = live || s.type === 'switch' ? (nx ? `<div class="mini"></div><span>Next<b>${esc(EX[nx.ex].name)}</b></span>` : ns ? `<span>Next<b>${STAGE_NAMES[ns.t]}</b></span>` : '<span>Last one</span>') : ''; if (nx && $('.mini', nu)) new Figure($('.mini', nu), nx.ex); this.instruct(s, 0, true);
  }
  instruct(s, u, force) {
    const e = EX[s.ex], live = s.type === 'move', list = live ? (s.side ? [e.breath, ...e.steps] : [...e.steps, e.breath]) : [e.start], i = live ? Math.min(list.length - 1, Math.floor(u / Math.max(5, Math.min(9, s.dur / list.length)))) : 0; if (i === this.instr && !force) return; this.instr = i; this.fade($('.instr', this.box), list[i]);
  }
  fade(el, t) { if (!el || el.dataset.t === t) return; el.dataset.t = t; if (!el.textContent || calm()) { el.textContent = t; return; } el.style.opacity = 0; clearTimeout(el._f); el._f = setTimeout(() => { el.textContent = t; el.style.opacity = 1; }, 260); }
  set_breath(s) { const st = this.plan.stages[s.stage], p = PATTERNS[st.pattern]; this.bkey = -1; this.nextCue = -1; $('.foot', this.box).textContent = ''; if (s.type === 'lead') { $('h1', this.box).textContent = 'Settle in'; $('.live', this.el).textContent = 'Breathing. Settle in.'; this.flower.set(0, null, calm()); } this.pname = p?.name || 'Your pattern'; }
  set_sit(s) { const st = this.plan.stages[s.stage], m = MEDITATIONS[st.t === 'rest' ? 'rest' : st.kind]; $('.over', this.box).textContent = m.name; $('.live', this.el).textContent = m.name; if (s.type === 'lead') this.caption('', m.ready || (s.first ? 'Get comfortable. The bell will ring when we begin.' : 'Let yourself settle.')); else if (!s.events.length) this.caption('', ''); }
  caption(_, t, hold = 0) { if (this.mode !== 'sit') { if (this.mode === 'move') { this.fade($('.instr', this.box), t); this.instr = -2; } else $('.foot', this.box).textContent = t; return; } const c = $('.caption', this.box); this.fade(c, t); clearTimeout(this.capT); if (hold) this.capT = setTimeout(() => this.fade(c, ''), hold * 1000); }

  // ---- timed events
  event(e, s) { if (e.say) { const q = this.lines2.get(e); if (!q?.ok) { if (q) q.off = true; A.say(e.say); } if (this.mode === 'sit') this.caption('', plain(e.say), A.spokenLength(e.say) + 3.5); } if (e.bell === 'tick') A.bell('tick'); }
  /** How far the audio clock has moved against the session, since both were last lined up. */
  slip() { return A.context()?.state === 'running' ? Math.abs(A.audioState().time - this.eng.pos() - this.anchor) : 0; }
  sync(why) { // (re)build everything scheduled on the audio clock from the wall-clock position. 'keep' spares a line that is being spoken, and the sound of the breath
    const e = this.eng, on = goesOn(this.plan, e.step), now = A.audioState().time, over = e.state === 'done', keep = why === 'keep'; if (why === 'natural' && e.state === 'running' && e.idx <= this.aheadTo && this.slip() < .4) return; // already in place
    A.clearVoice(keep); for (const [x, q] of this.lines2) if (!keep || !q.ok || q.t > now) this.lines2.delete(x);
    const rung = this.bells.filter((b) => b && b.at <= now && now - b.at < 1), bell = (kind, due) => { let b = rung.find((x) => x.due === due); if (!b) { b = A.bell(kind, due - e.pos(), 1); if (b) { b.due = due; this.bells.push(b); } } return b; };
    this.bells.forEach((b) => { if (b.at > now + (over ? .6 : 0)) b.cancel(); }); this.bells = rung; if (!keep) { this.cues.forEach((c) => c.cancel()); this.cues = []; } this.nextCue = -1; this.aheadTo = -1; if (over) return; // a bell that has been struck, or is due as the session ends, rings out and is not struck again
    this.endBell = null; const p = e.pos(), all = this.plan.steps; if (e.state !== 'running') { if (e.state === 'paused') { this.tail(); Media.at(false, p, this.span()); } return; } this.anchor = now - p; this.heardOn = A.context();
    // What goes on by itself is written out to its end, and on through whatever follows that does too, in case the screen locks.
    for (let i = e.idx; i === e.idx || (on && goesOn(this.plan, all[i])); i++) {
      const s = all[i], u = p - s.t0; this.aheadTo = i;
      for (const b of s.bells || []) if (b.at > u - .3) bell(b.bell === 'start' ? 'bright' : 'interval', s.t0 + b.at);
      if (s.type === 'breath') { if (!keep) this.cues.push(A.breathLoop(S.settings.breathCue, s.phases, u, s.dur)); if (document.hidden && this.speaks()) this.sayAhead(s, u); }
      if (on && S.settings.voice) for (const x of s.events) if (x.say && x.at > u - .3 && !this.lines2.has(x)) this.lines2.set(x, A.queueVoice(x.say, x.at - u));
    }
    if (this.aheadTo === all.length - 1 && !this.plan.asleep) this.endBell = bell(S.settings.chime, e.total); this.tail(); Media.at(true, p, this.span());
  }
  span() { return this.open ? Infinity : this.eng.total; }
  /** What is chosen here also stays after the session, unless the session came with a sound of its own. */
  mixer() { const was = JSON.stringify(A.currentMix()); mixerSheet(() => { const now = A.currentMix(); if (!this.session.mix && JSON.stringify(now) !== was) this.startMix = now; this.tail(); }); }
  /** What becomes of the sound at the end. Bedtime lets it fade away slowly. Otherwise it stays for the end screen, but not all night if nobody comes back. */
  tail() {
    const e = this.eng, over = e.state === 'done' || this.mode === 'end', left = over ? 0 : e.total - e.pos(), m = this.plan.asleep ? S.settings.drift : STAY; if (over && Sleep.bySession()) return; A.reach(left + m * 60); // over: a phone picked up long after the end must not start the fade again
    if (A.playing() && (this.plan.asleep || !this.wasPlaying) && (!left || (e.state === 'running' && this.aheadTo === this.plan.steps.length - 1))) Sleep.after(left, m); else Sleep.takeBack();
  }
  /** The spoken cues of the rest of a breathing stage, for a page that may be asleep when they are due. */
  sayAhead(s, u) { for (let t = 0; t < s.dur - 1;) for (const [k, d] of s.phases) { if (t > u + .2 && d >= 2.4 && SAY[k]) this.lines2.set({}, A.queueVoice(SAY[k], t - u)); t += d; } }
  payOwed() { if (this.owed && Date.now() < this.owed) { A.bell(S.settings.chime, .1); } this.owed = 0; }

  beat() {
    this.eng.tick(); if (this.eng.state === 'done' || this.closed) return; if (this.aheadTo >= 0 && goesOn(this.plan, this.eng.step) && this.eng.state === 'running' && this.slip() > .4 && !A.midLine()) this.sync(); this.paint(); if (++this.shown % 25 === 0) this.snap();
    const idle = Date.now() - this.dimAt, eco = S.settings.battery; if (this.quiet()) { if (idle > 6500) this.el.classList.add('idle'); if (idle > (eco ? 15000 : this.plan.asleep ? 25000 : Infinity)) $('.dim', this.el).hidden = false; }
  }
  paint() {
    const e = this.eng, s = e?.step; if (!s) return; const p = e.pos(), u = p - s.t0, left = s.dur - u, b = this.box, run = e.state === 'running', g = $('.go', this.el);
    if (this.wasRun !== run) { this.wasRun = run; g.innerHTML = icon(run ? 'pause' : 'play', 34); g.setAttribute('aria-label', run ? 'Pause' : 'Resume'); this.el.classList.toggle('paused', !run); if (!run) this.fig?.stop(); else if (this.mode === 'move' && this.fig && !this.fig.raf) this.set_move(s); }
    $$('.segs b', this.el).forEach((x, i) => { const l = this.plan.steps.filter((y) => y.stage === i), a = l[0].t0, z = l.at(-1).t0 + l.at(-1).dur; const v = `scaleX(${Math.max(0, Math.min(1, (p - a) / (z - a))).toFixed(3)})`; if (x.dataset.v !== v) x.style.transform = x.dataset.v = v; });
    if (this.mode === 'move') { const n = Math.max(1, Math.ceil(left - .02)); put($('.num', b), n > 99 ? clock(n) : n); put($('.unit', b), s.type === 'move' ? '' : 'seconds'); $('.more', b).hidden = s.type !== 'move'; b.style.setProperty('--p', Math.min(1, u / s.dur)); b.classList.toggle('waiting', s.type !== 'move'); if (this.instr !== -2) this.instruct(s, u); }
    if (this.mode === 'breath') { put($('.foot', b), !run && e.state === 'paused' ? 'Paused' : s.type === 'lead' ? `Starting in ${Math.max(1, Math.ceil(left))}` : s.slower && u < s.cycle ? 'A little slower' : `${this.pname}  ·  ${clock(left + s.after)} left`); if (s.type === 'breath' && run) this.breathCues(s, u); }
    if (this.mode === 'sit') { put($('.num', b), s.type === 'lead' ? Math.max(1, Math.ceil(left)) : clock(s.open ? Math.floor(u + .02) : left)); this.moveLight(s, u); }
  }
  moveLight(s, u) { if (this.land) this.land.light = s.type === 'lead' ? 0 : s.open ? 1 - Math.exp(-u / 1800) : Math.min(1, u / s.dur); } // the sun or moon crosses the sky once per sitting, and ever more slowly when there is no set end
  breathCues(s, u) { // spoken by the page while it is awake; the sound of each breath runs on the audio clock by itself
    if (!this.speaks() || document.hidden) return; const c = breathAt(s.phases, s.cycle, u), say = (kind, dur, delay) => { if (dur >= 2.4 && SAY[kind]) setTimeout(() => { if (this.eng.state === 'running' && this.eng.step.type === 'breath' && !document.hidden) A.say(SAY[kind]); }, delay * 1000); }; if (this.bkey === -1) say(c.kind, c.dur, 0); this.bkey = c.key;
    if (c.left < 1.1 && this.nextCue !== c.key + 1 && u + c.left < s.dur - .5) { this.nextCue = c.key + 1; const n = s.phases[(c.i + 1) % s.phases.length]; say(n[0], n[1], c.left); }
  }
  frame(now) {
    const busy = this.mode === 'breath' && this.flower && !document.hidden; if (!busy) { this.raf = 0; clearTimeout(this.rest); this.rest = setTimeout(() => { if (P === this) this.raf = requestAnimationFrame((t) => this.frame(t)); }, 300); return; } this.raf = requestAnimationFrame((t) => this.frame(t)); if (now - (this.lastF || 0) < (S.settings.battery ? 70 : 30)) return; this.lastF = now; const e = this.eng, s = e.step; if (!s) return; const u = e.pos() - s.t0;
    if (s.type === 'lead') { this.flower.set(.05 + .04 * Math.sin(now / 900), null, calm()); $('.num', this.box).textContent = ''; return; }
    const c = breathAt(s.phases, s.cycle, u); this.flower.set(c.v, (u % s.cycle) / s.cycle, calm()); const w = WORDS[c.kind], h = $('h1', this.box); if (this.word !== c.key || h.textContent !== w) { this.word = c.key; h.textContent = w; if (!calm()) h.animate?.([{ opacity: 0 }, { opacity: 1 }], 350); } const n = c.dur >= 2 ? Math.max(1, Math.ceil(c.left - .02)) : ''; const el = $('.num', this.box); if (el.textContent !== String(n)) el.textContent = n;
  }

  // ---- endings
  done(credit) {
    clearInterval(this.tick); const at = this.eng.endedAt, running = A.context()?.state === 'running', rang = running && this.endBell?.at <= A.audioState().time + .6; if (!rang && !this.plan.asleep && S.settings.chime !== 'none') { this.owed = at + 60000; if (running) this.payOwed(); }
    note(`ended${Date.now() - at > 2000 ? `, seen ${Math.round((Date.now() - at) / 1000)} s later` : ''}, ${this.plan.asleep ? 'at bedtime' : rang ? 'bell rang' : 'bell owed'}`); this.log(credit, at); forget(); if (this.entry && !this.plan.asleep && this.eng.step.type === 'sit' && at === this.eng.base + this.eng.total * 1000) this.since = at; // it ran to its end, so whoever sits on after the bell may add that time if (this.plan.unsaid && Date.now() - at < 5000) this.bye = setTimeout(() => A.say(PHRASES.done), 3200); // sittings have closing words of their own, or none on purpose
    this.finish(credit, this.plan.asleep);
  }
  log(credit, at = Date.now()) { if (this.logged) return this.logged; const r = record(this.session, credit, this.eng.total, at); this.entry = r.entry; this.progDone = r.day; if (r.entry) this.logged = r.sec; return r.sec; }
  finish(credit, asleep = false) { // asleep: it ran to its end at bedtime, so the screen stays dark and the sound goes in its own time
    const sec = sum(credit), used = Object.entries(credit).filter((x) => x[1] >= 20), ref = this.session.ref, sk = asleep ? this.sceneOf(this.eng.step) : this.session.scene || 'evening'; this.fig?.stop(); this.wakeOff(); this.key0 = 'end'; this.mode = 'end'; $('.restore', this.el).hidden = true; this.asleep = asleep; this.touch(); this.tail(); Media.close(); if (asleep) A.sessionAudio(false);
    this.el.dataset.mode = 'end'; this.el.classList.remove('idle', 'paused'); this.el.classList.toggle('onnight', skyIsDark(sk)); if (asleep) Object.assign(this.el.dataset, { dark: 1, theme: S.settings.theme });
    const head = asleep ? '' : sec >= 45 ? spent(sec) : 'That was a short one.', felt = this.entry ? `<div class="felt" role="group" aria-label="How do you feel now?"><p>How do you feel now?${asleep ? '' : '<button class="text" data-p="note">Add a note</button>'}</p><div>${FELT.map(([v, l]) => `<button data-p="felt" data-v="${v}" aria-pressed="false">${l}</button>`).join('')}</div>${asleep ? '' : '<p class="mine" hidden></p>'}</div>` : '';
    const parts = used.length > 1 ? `<p class="parts">${used.map(([k, v]) => `<span><b>${Math.max(1, Math.round(v / 60))}</b> ${STAGE_NAMES[k].toLowerCase()}</span>`).join('')}</p>` : '', fade = asleep && A.playing() && Sleep.left() > 20 ? '<p class="fading"><span></span><button class="text" data-p="hush">Stop it now</button></p>' : '';
    const d = document.createElement('div'); d.className = 'scenebox end'; d.innerHTML = `${place(sk, { live: true, wx: true })}<div class="endinfo"><p class="over">${this.progDone || esc(this.session.name)}</p><h1>${head}</h1></div><div class="endpanel">${asleep ? fade + felt : `${parts}<p class="longer" hidden><button class="text" data-p="longer"></button></p>${felt}${weekGrass(week())}`}<div class="two"><button class="btn" data-p="done">Done</button>${ref ? `<button class="ib heart" data-p="fav" aria-label="Favourite" aria-pressed="${isFav(ref)}">${icon('heart')}</button>` : ''}</div></div>`;
    const st = $('.stage', this.el), old = st.lastElementChild; st.append(d); this.box = d; if (asleep) $('still-place', d).light = 1; this.greet(); if (this.since) { this.longer(); this.tick = setInterval(() => this.longer(), 5000); } if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 900); } $('.btn', d).focus({ preventScroll: true });
  }
  /** Offers the time since the bell, for whoever went on sitting. Nothing is added unasked, and after two hours it is no longer offered. */
  longer() { const p = $('.longer', this.box); if (!this.since || !p) return; const m = Math.floor((Date.now() - this.since) / 60000), b = $('button', p); p.hidden = m < 1 || m > 120; if (!p.hidden) put(b, `Still sitting? Add ${m} min since the bell`); this.extra = m * 60; }
  addLonger() {
    this.longer(); const e = this.entry, x = this.extra, p = $('.longer', this.box); if (!this.since || p.hidden) return; this.since = 0; e.sec += x; e.by.sit = (e.by.sit || 0) + x; save(); buzz(); note(`added ${x} s after the bell`);
    $('h1', this.box).innerHTML = spent(e.sec); p.textContent = `${mins(x)} added.`; $('.btn', this.box).focus({ preventScroll: true });
  }
  /** A bedtime session is often found again in the morning. */
  greet() { if (!this.asleep) return; const late = Date.now() - this.eng.endedAt > 3 * 3600e3, h = new Date().getHours(), n = Math.max(1, Math.round(Sleep.left() / 60)), f = $('.fading span', this.box); put($('h1', this.box), late && h > 4 && h < 12 ? 'Good morning.' : 'Good night.'); if (f) { if (A.playing()) put(f, `Fading out over ${n > 1 ? n + ' minutes' : 'a minute'}.`); else f.parentNode.remove(); } }
  leave() {
    if (this.mode === 'end') return this.close(); const was = this.eng.state === 'running'; if (was) { this.eng.pause(); A.hush(); this.paint(); }
    const c = this.eng.credit, sec = sum(c); let acted = false; sheet({ label: 'End session', render: () => `<h2>${this.open ? 'Finish here?' : 'End here?'}</h2><p class="lead">${sec >= 45 ? `${mins(sec)} so far will be kept in your history.` : 'Sessions under a minute are not recorded.'}</p>${this.open && sec >= 45 ? '<button class="btn" data-a="end">Finish</button><button class="btn ghost" data-a="stay">Keep going</button>' : '<button class="btn" data-a="stay">Keep going</button><button class="btn ghost" data-a="end">End session</button>'}`, on: { stay: (_, s) => s.close(), end: (_, s) => { acted = true; note('ended by hand'); s.close(); if (this.open && sec >= 45) { Sleep.takeBack(); this.eng.finish(); return; } this.eng.stop(); clearInterval(this.tick); const k = this.log(c); forget(); if (k >= 45) this.finish(c); else this.close(); } }, onClose: () => { if (!acted && was) { this.eng.resume(); this.paint(); } } });
  }
  snap() { const e = this.eng; if (!e || !['running', 'paused'].includes(e.state)) return; try { localStorage.setItem(LIVE, JSON.stringify({ session: this.session, pos: e.pos(), total: e.total, credit: e.credit, at: Date.now() })); } catch {} }
  close() {
    if (this.closed) return; this.closed = true; clearInterval(this.tick); cancelAnimationFrame(this.raf); for (const x of [this.capT, this.bye, this.duskT]) clearTimeout(x); this.fig?.stop(); this.eng.state = 'stopped'; this.sync(); A.hush(); A.reach(0);
    if (!this.asleep) { if (this.wasPlaying) A.setMix(this.startMix, 3); else A.stopMix(4); Sleep.takeBack(this.wasPlaying ? 0 : 5); } A.sessionAudio(false); this.offStatus(); this.wakeOff(); document.removeEventListener('visibilitychange', this.vis); removeEventListener('pagehide', this.hide); removeEventListener('still:quiet', this.over); document.removeEventListener('keydown', this.key); Media.close();
    this.el.classList.remove('on'); $('#main').inert = false; $('#tabs').inert = false; this.lastBack?.focus?.({ preventScroll: true }); setTimeout(() => { this.el.remove(); }, 480); P = null; dispatchEvent(new Event('still:closed'));
  }
  // ---- device
  walking() { return this.plan.stages[this.eng.step?.stage]?.kind === 'walk'; } // the phone is in a pocket, where a lit screen would only catch stray touches
  async wake() { const no = () => this.closed || this.mode === 'end' || this.walking(); if (!S.settings.wake || this.lock || this.asking || document.hidden || no()) return; this.asking = true; try { const l = await navigator.wakeLock.request('screen'); if (no()) l.release(); else { this.lock = l; l.addEventListener('release', () => { this.lock = null; }); } } catch (x) { note('screen would not stay on: ' + x?.name); if (!S.seen.wake) { S.seen.wake = 1; save(); toast('This device may let the screen sleep. Set Auto-Lock to Never for long sessions.'); } } this.asking = false; }
  wakeOff() { try { this.lock?.release(); } catch {} this.lock = null; }
  media() {
    const e = this.eng, is = (state) => P === this && e.state === state, skip = (k) => () => { if (P === this) e[k](); };
    // On screen, a pause leaves the background sound on. Out there, pause means silence.
    Media.open(this.session.name, { play: () => { if (is('paused')) this.toggle(); }, pause: () => { if (is('running')) { this.toggle(); this.hushed = A.currentMix(); A.stopMix(1.2); } }, ...(this.plan.steps.length > 2 ? { nexttrack: skip('next'), previoustrack: skip('prev') } : {}) }); Media.at(e.state === 'running', e.pos(), this.span()); // a single sitting has nowhere to skip to
  }
}
