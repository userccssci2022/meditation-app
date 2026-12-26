// Session engine. A session (list of stages) is compiled to a flat list of timed steps.
// Position is always derived from the wall clock, never counted, so throttled timers or a sleeping screen cannot make it drift.
import { EX } from './data/exercises.js';
import { SCRIPTS } from './data/scripts.js';
import { MEDITATIONS, PATTERNS, PHRASES as P, customPhases } from './data/sessions.js';

const SWITCH = 5, LINK = 9, STAND = 20; // seconds to change sides, to change position, and to stand up and find room to walk
export const STAGE_NAMES = { stretch: 'Stretch', breath: 'Breathe', sit: 'Meditate', rest: 'Rest' };

/** Scale (and if necessary trim or repeat) a routine so it fills exactly `total` seconds, gaps included. */
export function fitRoutine(items, total, trans, lead = 0) {
  const cost = (l) => l.reduce((a, i, n) => a + (n ? trans : 0) + (EX[i.ex].sides === 2 ? SWITCH : 0), 0) + lead, holds = (l) => l.reduce((a, i) => a + i.sec * EX[i.ex].sides, 0);
  let list = items.map((i) => ({ ...i })); const room = () => total - cost(list);
  while (list.length > 1 && holds(list) * .68 > room()) list.splice(list.length > 2 ? 1 + ((list.length * 3) >> 2) % (list.length - 2) : 1, 1); // keep the opening and the ending
  const base = list.map((i) => ({ ...i })); let k = 0;
  while (holds(list) * 1.7 < room() && list.length < 60) list.push({ ...base[k++ % base.length] });
  const f = Math.max(.3, room() / holds(list)); list.forEach((i) => { i.sec = Math.max(10, Math.round(i.sec * f)); });
  let diff = total - cost(list) - holds(list); // settle the rounding on the last moves
  for (let n = list.length - 1, guard = 0; diff !== 0 && guard < 400; n = (n - 1 + list.length) % list.length, guard++) { const s = EX[list[n].ex].sides, d = Math.sign(diff); if (Math.abs(diff) < s) { if (list.every((x) => EX[x.ex].sides === 2)) break; continue; } if (list[n].sec + d < 10) continue; list[n].sec += d; diff -= d * s; }
  return list;
}
export const routineSeconds = (items, trans = 7) => items.reduce((a, i, n) => a + i.sec * EX[i.ex].sides + (EX[i.ex].sides === 2 ? SWITCH : 0) + (n ? trans : 0), 0);

/** Quiet kept between two spoken lines, in seconds: [opening, body, before the closing words and between them]. Longer sittings breathe more. */
const QUIET = [[5, 13, 7], [7, 20, 9], [8, 32, 10], [9, 45, 12]], SPARE = [9, 60, 12], NEAR = [3, 6, 4];
/** The words of one sitting. `turn` picks the script; lines are left out before the quiet between them gets shorter than QUIET. `drift`: nobody is called back at the end. `less`: only the main lines, with long quiet between them. */
export function sitEvents(kind, total, len, { voice = true, turn = 0, drift = false, less = false } = {}) {
  const all = SCRIPTS[kind] || []; if (!voice || !all.length) return [];
  const M = all[turn % all.length], lvl = M.near ? 4 : less || total <= 240 ? 1 : total < 570 ? 2 : total < 840 ? 3 : 4, [qo, qm, qc] = M.near ? NEAR : less ? SPARE : QUIET[lvl - 1], pick = (l) => l.filter((x) => x[0] <= lvl), ev = [];
  let t = 3; for (const [, s] of pick(M.open)) { ev.push({ at: t, say: s }); t += len(s) + qo; }
  const close = drift ? [] : pick(M.close), tail = []; let e = total - 6; for (let i = close.length - 1; i >= 0; i--) { e -= len(close[i][1]); tail.unshift({ at: e, say: close[i][1] }); e -= qc; }
  const a = t + (qm - qo) / 2, b = tail.length ? tail[0].at - qm : e; let mid = pick(M.mid).map(([p, f, s]) => ({ p, f, say: s, l: len(s) }));
  const need = () => mid.reduce((n, x) => n + x.l + qm, -qm); while (mid.length && need() > b - a) { const low = Math.max(...mid.map((x) => x.p)), c = mid.filter((x) => x.p === low); mid.splice(mid.indexOf(c[c.length >> 1]), 1); }
  let free = a; for (const x of mid) { x.at = Math.max(free, a + (b - a) * x.f); free = x.at + x.l + qm; }
  let lim = b; for (const x of [...mid].reverse()) { x.at = Math.min(x.at, lim - x.l); lim = x.at - qm; }
  ev.push(...mid.map(({ at, say }) => ({ at, say }))); const end = ev.length ? ev.at(-1).at + len(ev.at(-1).say) : 0; return ev.concat(tail.filter((x) => x.at > end + 3)); // a very short sitting keeps only the closing words that fit
}

/** A breathing stage in whole breaths. A pattern that slows down has a run for each pace, of up to a minute and a half, and spends what is left of the time on the last. */
function pacing(ph, paces = [], sec) {
  const all = [ph, ...paces], out = []; let left = sec;
  all.forEach((phases, i) => { const cycle = phases.reduce((a, p) => a + p[1], 0), last = i === all.length - 1, n = Math.round((last ? left : Math.min(90, sec / (all.length + 1))) / cycle); if (last && n < 1 && i) return; const dur = Math.max(1, n) * cycle; left -= dur; out.push({ phases, cycle, dur }); });
  return out;
}

/** Bedtime sessions end without a bell: Evening quiet by itself, others when `sleep` says so. */
export const endsAsleep = (session) => session.sleep ?? !!MEDITATIONS[session.stages.at(-1)?.kind]?.sleep;
/** o: {prep, trans, less, len(text) → seconds}. The plan also says how it ends: `asleep` lets you drift off; `unsaid` has had no closing words. */
export function compile(session, o = {}) {
  const { prep = 8, trans = 7, less = false, len = (t) => t.length * .075 } = o, asleep = endsAsleep(session), steps = []; const push = (s) => steps.push({ events: [], ...s });
  const seq = (ev, t, list) => { for (const s of list) { ev.push({ at: t, say: s }); t += len(s) + .45; } return t; };
  session.stages.forEach((st, si) => {
    const first = si === 0, type = st.t, walk = MEDITATIONS[st.kind]?.walk;
    const lead = first ? Math.max(prep, st.lead || 0) : walk ? STAND : LINK, toLine = { stretch: P.toStretch, breath: P.toBreath, sit: walk ? P.toWalk : P.toSit, rest: P.toRest }[type];
    const start = { type: 'lead', stage: si, dur: lead, first, kind: type, events: [] };
    let t = .5; if (!first) t = seq(start.events, .8, [toLine]);
    if (type === 'stretch') {
      const items = st.items.filter((i) => EX[i.ex]);
      if (lead > 0) { start.ex = items[0]?.ex; push(start); }
      items.forEach((it, i) => {
        const e = EX[it.ex], two = e.sides === 2;
        let gap = i === 0 ? steps[steps.length - 1] : null; const gapT = i === 0 ? lead : trans;
        if (i > 0 && trans > 0) { gap = { type: 'gap', stage: si, dur: trans, ex: it.ex, item: i, events: [] }; steps.push(gap); }
        const lines = [e.name + '.', ...(two ? [P.right] : []), e.say], own = []; let u = gapT > 0 ? (i === 0 ? t : 1.2) : .3;
        const spoken = []; for (const s of lines) { spoken.push({ at: u, say: s }); u += len(s) + .4; }
        for (const v of spoken) (v.at < gapT && gap ? gap.events : own).push(v.at < gapT && gap ? v : { at: v.at - gapT, say: v.say });
        for (let side = 0; side < e.sides; side++) {
          const ev = side === 0 ? own : []; const after = side === 0 ? Math.max(0, u - gapT) : 0;
          if (side === 1) push({ type: 'switch', stage: si, dur: SWITCH, ex: it.ex, side: 1, item: i, events: [{ at: .4, say: P.switch }] });
          ev.push({ at: 0, bell: 'tick' });
          if (it.sec >= 18) { const line = side === 0 ? e.breath : (i % 2 ? P.softly : P.less), at = Math.max(it.sec * .5, after + 3); if (at + len(line) < it.sec - 2.5) ev.push({ at, say: line }); }
          if (!e.flow && it.sec >= 15) ev.push({ at: it.sec - len(P.release) - .3, say: P.release });
          push({ type: 'move', stage: si, dur: it.sec, ex: it.ex, side, item: i, count: items.length, flow: !!e.flow, events: ev.sort((x, y) => x.at - y.at) });
        }
      });
    } else if (type === 'breath') {
      const ph = st.phases || (st.pattern === 'custom' ? customPhases(st.custom) : PATTERNS[st.pattern].ph), runs = pacing(ph, PATTERNS[st.pattern]?.paces, st.sec); let after = runs.reduce((a, r) => a + r.dur, 0);
      if (lead > 0) { if (t + len(P.follow) < lead + 1) seq(start.events, t, [P.follow]); push(start); }
      runs.forEach((r, i) => { after -= r.dur; push({ type: 'breath', stage: si, ...r, asked: st.sec, pattern: st.pattern, slower: i > 0, after }); });
    } else {
      if (lead > 0) push(start);
      const kind = type === 'rest' ? 'rest' : st.kind, ev = sitEvents(kind, st.sec, len, { voice: st.voice !== false, turn: st.turn, less, drift: asleep && si === session.stages.length - 1 && !MEDITATIONS[kind].sleep }), bells = []; if (type === 'sit' && !MEDITATIONS[kind].now) bells.push({ at: 0, bell: 'start' });
      if (st.bell) for (let b = st.bell * 60; b < st.sec - 5; b += st.bell * 60) bells.push({ at: b, bell: 'interval' });
      push({ type: type === 'rest' ? 'rest' : 'sit', stage: si, dur: st.sec, kind, scene: MEDITATIONS[kind].scene, events: ev, bells, ...(st.open ? { open: true } : {}) });
    }
  });
  let t = 0; steps.forEach((s, i) => { s.i = i; s.t0 = t; t += s.dur; });
  return { ...session, steps, total: t, asleep, unsaid: !asleep && ['stretch', 'breath'].includes(session.stages.at(-1)?.t) };
}

/** Where a breath is at `t` seconds: phase, time left in it, fullness 0..1, cycle count. */
export function breathAt(phases, cycle, t) {
  const n = Math.floor(t / cycle + 1e-6); let u = Math.max(0, t - n * cycle), from = phases[phases.length - 1][2];
  for (let i = 0; i < phases.length; i++) { const [k, d, to] = phases[i]; if (u < d || i === phases.length - 1) { const x = Math.min(1, u / d), e = .5 - .5 * Math.cos(Math.PI * x); return { i, kind: k, left: d - u, dur: d, x, v: from + (to - from) * e, cycle: n, key: n * phases.length + i }; } u -= d; from = to; }
}

/** Sitting and resting, with the time to settle before them, go on by themselves when the page is frozen. So does breathing, as long as it can be `heard`. */
export const goesOn = (plan, s) => !!s && ['sit', 'rest', plan.heard && 'breath'].includes(plan.stages[s.stage].t);

export class Engine {
  /** hooks: step(step, why), event(ev, step, late), sync(), done(credit), away(seconds) ; clock: () => ms */
  constructor(plan, hooks, clock = () => Date.now()) { this.plan = plan; this.h = hooks; this.clock = clock; this.state = 'idle'; this.idx = -1; this.credit = { stretch: 0, breath: 0, sit: 0, rest: 0 }; }
  get total() { return this.plan.total; }
  get step() { return this.plan.steps[this.idx]; }
  pos() { return this.state === 'running' ? Math.min(this.total, (this.clock() - this.base) / 1000) : this.held || 0; }
  start(at = 0) { this.state = 'running'; this.base = this.clock() - at * 1000; this.last = at; this.idx = -1; this.fired = 0; this.tickAt = this.clock(); this.enter(at, 'start'); }
  find(p) { const s = this.plan.steps; let i = s.length - 1; while (i > 0 && s[i].t0 > p + 1e-6) i--; return i; }
  enter(p, why) {
    this.idx = this.find(p); const s = this.step, u = p - s.t0; this.fired = s.events.findIndex((e) => e.at >= u - (why === 'natural' || why === 'start' ? 1 : .05)); if (this.fired < 0) this.fired = s.events.length;
    this.h.step?.(s, why); this.h.sync?.(why);
  }
  tick() {
    if (this.state !== 'running') return; const now = this.clock(), gap = (now - this.tickAt) / 1000; this.tickAt = now;
    if (gap < -1) { this.base = now - this.last * 1000; this.h.sync?.(); return; } // the device clock was set back: carry on from the last position
    // The page was frozen (locked screen, app switched). Sitting time still counts; a stretch, or a breath without a sound, cannot be followed, so wait there.
    if (gap > 6 && this.step && !goesOn(this.plan, this.step)) { this.held = this.last; this.state = 'paused'; this.h.sync?.(); this.h.away?.(gap); return; }
    let p = this.pos();
    while (true) {
      const s = this.step, end = s.t0 + s.dur, q = Math.min(p, end), key = this.plan.stages[s.stage].t;
      if (q > this.last) { this.credit[key] += q - this.last; this.last = q; }
      while (this.fired < s.events.length && s.events[this.fired].at <= q - s.t0) { const ev = s.events[this.fired++]; if (q - s.t0 - ev.at < 2) this.h.event?.(ev, s); }
      if (p < end - 1e-6) break;
      if (this.idx === this.plan.steps.length - 1) { this.finish(this.base + this.total * 1000); return; }
      this.enter(end, 'natural');
      if (gap > 6 && !goesOn(this.plan, this.step)) { this.held = end; this.state = 'paused'; this.h.sync?.(); this.h.away?.(gap); return; }
    }
  }
  /** `at`: when it really ended, which may be long before a frozen page notices. */
  finish(at = this.clock()) { this.endedAt = at; this.held = this.total; this.state = 'done'; this.h.sync?.(); this.h.done?.(this.credit); }
  pause() { if (this.state !== 'running') return; this.tick(); if (this.state !== 'running') return; this.held = this.pos(); this.state = 'paused'; this.h.sync?.(); }
  resume() { if (this.state !== 'paused') return; this.base = this.clock() - this.held * 1000; this.last = this.held; this.tickAt = this.clock(); this.state = 'running'; this.h.sync?.(); }
  seek(p, why = 'seek') { p = Math.max(0, Math.min(this.total - .01, p)); this.last = p; if (this.state === 'running') { this.base = this.clock() - p * 1000; this.tickAt = this.clock(); } else this.held = p; this.enter(p, why); }
  next() { // skip to the next thing to do; from the preparation, begin right away
    const s = this.plan.steps; let i = this.idx + 1; while (s[i]?.slower) i++; if (i >= s.length) { this.finish(); return; } this.seek(s[i].t0, 'skip');
  }
  prev() { // restart this move, or go to the one before if it has only just begun
    const s = this.plan.steps, live = (x) => !['gap', 'switch', 'lead'].includes(x.type), whole = (i) => { while (s[i]?.slower) i--; return Math.max(0, i); }; let i = whole(this.idx); if (this.pos() - s[i].t0 < 3 || !live(s[i])) { i--; while (i > 0 && !live(s[i])) i--; } this.seek(s[whole(i)].t0, 'skip');
  }
  /** Stay in the current step longer; everything after it moves along. */
  extend(sec) { const s = this.step; if (!s || !['running', 'paused'].includes(this.state)) return; const u = this.pos() - s.t0; s.dur += sec; for (const e of s.events) if (e.at > u && e.at > s.dur - sec - 6) e.at += sec; for (const x of this.plan.steps) if (x.i > s.i) x.t0 += sec; this.plan.total += sec; this.h.sync?.(); }
  stop() { this.tick(); this.held = this.pos(); this.state = 'stopped'; this.h.sync?.(); return this.credit; }
}
/** Every line a plan will speak, in order. */
export const planLines = (plan) => plan.steps.flatMap((s) => s.events.filter((e) => e.say).map((e) => e.say));
