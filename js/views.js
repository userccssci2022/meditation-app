import { $, $$, esc, mins, secs, clock, toggle, stepper, range, choice, ruler, wireRuler, buzz, haptics, sheet, toast, confirmSheet, askName, sortable, moveItem } from './ui.js';
import { icon } from './scenes.js';
import { place, Place, skyIsDark } from './place.js';
import { Figure } from './figure.js';
import { guide, WORDS } from './guide.js';
import { EXERCISES, EX, sideCue, ROUTINES, AREAS } from './data/exercises.js';
import { MEDITATIONS, PATTERNS, SOUNDS, MIXES, FLOWS, customPhases } from './data/sessions.js';
import { PROGRAMMES, programme } from './data/programmes.js';
import { DAYS, calendarFile, isTime } from './remind.js';
import { suggest, NEEDS, TIMES } from './suggest.js';
import { fitRoutine, routineSeconds, breathAt, STAGE_NAMES } from './engine.js';
import { S, save, set, uid, isFav, toggleFav, week, streak, dayKey, exportData, importData, eraseAll, DRIFTS } from './store.js';
import * as A from './audio.js';
import * as Sleep from './sleep.js';
import { play, unfinished, settle, calm } from './player.js';

Place.mix = A.currentMix;
export const room = (fig, id = '') => `<div class="figwide fg room">${place('studio', { live: true })}<span ${id ? `id="${id}"` : `data-fig="${fig}"`}></span></div>`;
let goBack = (h) => go(h); export const setBack = (f) => { goBack = f; };
export const go = (h) => { location.hash = h; };
const allRoutines = () => [...S.routines, ...ROUTINES], routine = (id) => allRoutines().find((r) => r.id === id) || ROUTINES[0];
const allFlows = () => [...S.flows, ...FLOWS];
const heart = (id) => `<button class="ib heart" data-a="fav:${id}" aria-label="Favourite" aria-pressed="${isFav(id)}">${icon('heart')}</button>`;
const favAct = (id, b) => { const f = toggleFav(id); b.setAttribute('aria-pressed', f); toast(f ? 'Added to favourites' : 'Removed from favourites'); };
export const drawFigs = (el) => $$('[data-fig]', el).forEach((x) => { if (!x.firstChild) new Figure(x, x.dataset.fig); });
const PIC = { morning: 'side-bend', full: 'down-dog', neck: 'neck-side', back: 'cat-cow', hips: 'lunge-reach', hamstrings: 'half-split', calves: 'calf-wall', run: 'quad-stand', desk: 'chair-twist', sleep: 'legs-wall' };
const pic = (r) => PIC[r.id] || r.items[Math.min(r.items.length - 1, Math.floor(r.items.length * .55))]?.ex || 'sit';
const moves = (r) => `${mins(routineSeconds(r.items, r.trans ?? S.settings.trans))}, ${r.items.length} ${r.items.length === 1 ? 'move' : 'moves'}`;

// ---- turning saved things into playable sessions
export const phasesOf = (p, c = S.custom) => p === 'custom' ? customPhases(c) : PATTERNS[p].ph;
export const patternName = (p) => p === 'custom' ? 'Your pattern' : PATTERNS[p].name;
const stageOf = (s) => {
  if (s.t === 'stretch') { const items = s.ex ? s.ex.map((ex) => ({ ex, sec: EX[ex].d })) : routine(s.routine).items; return { t: 'stretch', routine: s.ex ? undefined : s.routine, items: fitRoutine(items, s.min * 60, S.settings.trans) }; }
  if (s.t === 'breath') return { t: 'breath', pattern: s.pattern, custom: s.pattern === 'custom' ? { ...(s.custom || S.custom) } : undefined, sec: s.min * 60 };
  if (s.t === 'sit') return { t: 'sit', kind: s.kind, sec: s.min * 60, bell: s.bell || 0, ...(s.turn === undefined ? {} : { turn: s.turn }) }; return { t: 'rest', sec: s.min * 60 };
};
export const playFlow = (f) => play({ name: f.name, stages: f.stages.map(stageOf), mix: f.mix, scene: f.scene || 'evening', ref: f.auto || f.prog ? undefined : 'f:' + f.id, prog: f.prog });
const playRoutine = (r) => play({ name: r.name, stages: [{ t: 'stretch', routine: r.id, items: r.items }], trans: r.trans, prep: r.prep, scene: r.scene || 'day', ref: 'r:' + r.id });
const playSit = (c, name, ref) => play({ name: name || MEDITATIONS[c.kind].name, stages: [{ t: 'sit', kind: c.kind, sec: c.min * 60, bell: c.bell }], prep: c.prep, mix: c.mix, scene: MEDITATIONS[c.kind].scene, ref: ref || 's:' + c.kind });
const playBreath = (p, m) => play({ name: patternName(p), stages: [stageOf({ t: 'breath', pattern: p, min: m })], scene: 'pond', ref: 'b:' + p });
const resolveRef = (id) => { // favourites are stored as short references
  const [k, v] = [id[0], id.slice(2)];
  if (k === 'f') { const f = allFlows().find((x) => x.id === v); return f && { name: f.name, sub: flowSub(f), scene: f.scene || 'evening', run: () => playFlow(f) }; }
  if (k === 'r') { const r = allRoutines().find((x) => x.id === v); return r && { name: r.name, sub: moves(r), fig: pic(r), run: () => playRoutine(r) }; }
  if (k === 's') { const m = MEDITATIONS[v]; return m && { name: m.name, sub: `Meditation, ${S.sit.min} min`, scene: m.scene, run: () => playSit({ ...S.sit, kind: v }) }; }
  if (k === 'p') { const p = S.sits.find((x) => x.id === v); return p && { name: p.name, sub: `${MEDITATIONS[p.kind].name}, ${p.min} min`, scene: MEDITATIONS[p.kind].scene, run: () => playSit(p, p.name, id) }; }
  if (k === 'b') return (v === 'custom' || PATTERNS[v]) && { name: patternName(v), sub: `Breathing, ${S.breath.min} min`, scene: 'pond', run: () => playBreath(v, S.breath.min) };
  if (k === 'x') return EX[v] && { name: EX[v].name, sub: EX[v].target, fig: v, run: () => exerciseSheet(v) };
};
const flowMin = (f) => f.stages.reduce((a, s) => a + s.min, 0), flowSub = (f) => `${flowMin(f)} min, ${f.stages.map((s) => STAGE_NAMES[s.t].toLowerCase()).join(', ')}`;
const thumb = (o) => o.fig ? `<span class="th fg" data-fig="${o.fig}"></span>` : `<span class="th">${place(o.scene)}</span>`;
const line = (o, act, extra = '') => `<div class="item"><button class="row" data-a="${act}">${thumb(o)}<span><b>${esc(o.name)}</b><small>${esc(o.sub)}</small></span></button>${extra}</div>`;
const parts = (f) => `<ol class="parts2">${f.stages.map((s) => `<li style="flex:${s.min + 2}" class="${s.t}"><b>${s.min}</b><span>${STAGE_NAMES[s.t]}</span></li>`).join('')}</ol>`;

/** Seven stems, one per day: each grows with the minutes practised. */
export function weekGrass(w) {
  const max = Math.max(20 * 60, ...w.map((d) => d.sec)); return `<div class="week" role="img" aria-label="This week: ${w.map((d) => `${d.date.toLocaleDateString('en', { weekday: 'long' })} ${Math.round(d.sec / 60)} minutes`).join(', ')}"><svg viewBox="0 0 350 104" aria-hidden="true">${w.map((d, i) => { const x = 25 + i * 50, h = d.sec ? 18 + 62 * Math.sqrt(d.sec / max) : 0, b = 84, l = (i % 2 ? 1 : -1) * 5; return (d.sec ? `<path class="stem" d="M${x} ${b}Q${x + l} ${b - h * .5} ${x} ${b - h}"/>` + [...Array(Math.max(1, Math.round(h / 17)))].map((_, k, a) => { const y = b - h * (k + 1) / a.length, s = k % 2 ? 1 : -1, z = 10 - k * .7; return `<path class="leaf" d="M${x + l * .5} ${y.toFixed(1)}q${s * z * .3} ${-z * .9} ${s * z * 1.25} ${-z}q${-s * z * .1} ${z * .95} ${-s * z * 1.25} ${z}Z"/>`; }).join('') : `<circle class="seed" cx="${x}" cy="${b - 1}" r="2"/>`) + `<text x="${x}" y="101" class="${d.today ? 'now' : ''}">${d.date.toLocaleDateString('en', { weekday: 'narrow' })}</text>`; }).join('')}<path class="soil" d="M4 86H346"/></svg></div>`;
}

// ================================================================ TODAY
const greet = () => { const h = new Date().getHours(); return h < 5 ? ['Still awake', 'f-night'] : h < 11 ? ['Good morning', 'f-morning'] : h < 17 ? ['Good afternoon', 'f-midday'] : h < 21 ? ['Good evening', 'f-evening'] : ['Good night', 'f-night']; };
let pick = null, mood = {}, aside = '', offer = null; const HOURS3 = 3 * 3600e3;
/** The programme day waiting for today, if there is one. */
const dueDay = () => { const g = S.prog, p = !g.paused && programme(g.active), at = p && g.at[g.active]; return p && at && at.n < p.days.length && at.done !== dayKey(Date.now()) ? dayFlow(p, at.n) : null; };
const dayFlow = (p, n) => ({ id: `g-${p.id}-${n}`, name: p.days[n].name, line: p.days[n].teach, over: `${p.name}, day ${n + 1} of ${p.days.length}`, scene: p.scene, mix: p.mix, stages: p.days[n].stages, prog: { id: p.id, day: n } });
function choose() { // the one session at the top of Today: a choice made here, then the answer to "how are you", then a programme, then the hour
  if (mood.at && Date.now() - mood.at > HOURS3) mood = {}; const f = allFlows().find((x) => x.id === pick); if (f) return f; if (mood.need) return suggest({ need: mood.need, min: mood.min || 10, hist: S.hist }); const due = dueDay(); if (due && aside !== due.id) return due;
  const g = FLOWS.find((x) => x.id === greet()[1]); return S.hist.some((h) => h.name === g.name && Date.now() - h.t < 2 * 864e5) ? suggest({ min: flowMin(g), hist: S.hist }) : g; // not the same thing two days running
}
const ask = () => mood.need && mood.min ? `<div class="ask"><div><button data-a="unmood" aria-label="Clear: ${NEEDS.find((x) => x[0] === mood.need)[1]}, ${mood.min} minutes">${NEEDS.find((x) => x[0] === mood.need)[1]}, ${mood.min} min${icon('close', 15)}</button></div></div>`
  : `<div class="ask" role="group" aria-label="${mood.need ? 'How long have you got?' : 'How are you?'}"><p>${mood.need ? 'How many minutes?' : 'How are you?'}</p><div>${mood.need ? TIMES.map((t) => `<button class="n" data-a="time:${t}" aria-label="${t} minutes">${t}</button>`).join('') : NEEDS.map(([k, l]) => `<button data-a="need:${k}">${l}</button>`).join('')}</div></div>`;
const progLine = () => { const g = S.prog, p = programme(g.active), at = p && g.at[p.id]; if (!at) return { name: 'Programmes', sub: 'Short courses, from a week to three', scene: 'hills' }; const left = at.n < p.days.length; return { name: p.name, scene: p.scene, sub: !left ? 'Finished' : g.paused ? `Paused at day ${at.n + 1} of ${p.days.length}` : at.done === dayKey(Date.now()) ? `Day ${at.n} done. Next: ${p.days[at.n].name}` : `Day ${at.n + 1} of ${p.days.length}: ${p.days[at.n].name}` }; };
export const today = {
  render() {
    const [hi] = greet(), f = (offer = choose()), g = f.prog, w = week(), days = w.filter((d) => d.n).length, u = unfinished(), favs = S.favs.map((i) => [i, resolveRef(i)]).filter((x) => x[1]), day = new Date().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' });
    const quick = [['b:gentle', { name: 'Three quiet minutes', sub: 'Gentle breathing', scene: 'pond' }], ['r:desk', resolveRef('r:desk')], ['s:body', { name: 'Body scan', sub: 'Meditation, 10 min', scene: 'hills' }]];
    const sc = f.scene || 'evening'; return `<div class="hero ${skyIsDark(sc) ? 'night' : ''}">${place(sc, { live: true, wx: true })}<div class="scrim"></div><div class="herotop"><p>${day}</p><span><button class="ib" data-a="activity" aria-label="Activity">${icon('cal')}</button><button class="ib" data-a="settings" aria-label="Settings">${icon('gear')}</button></span></div><h1>${hi}</h1>${g ? '' : ask()}
    <div class="lead1">${g ? `<p class="over">${esc(f.over)}</p>` : ''}<h2>${esc(f.name)}</h2><p class="${g || f.auto ? 'say' : ''}">${esc(f.line || flowSub(f))}</p>${parts(f)}<button class="btn" data-a="begin">Begin<em>${flowMin(f)} min</em></button><div class="alt">${g ? '<button data-a="other">Something else</button><button data-a="prog">The programme</button>' : `<button data-a="choose">Choose another</button><button data-a="build:${f.id}">Adjust this one</button>`}</div></div></div><div class="paper">
    ${u ? `<section><h3>Unfinished</h3><div class="item"><button class="row" data-a="resume"><span class="th">${place(u.session.scene || 'evening')}</span><span><b>${esc(u.session.name)}</b><small>${clock(u.total - u.pos)} left</small></span></button><button class="ib" data-a="drop" aria-label="Dismiss">${icon('close', 20)}</button></div></section>` : ''}
    <section><h3>${favs.length ? 'Favourites' : 'Something shorter'}</h3>${(favs.length ? favs : quick).map(([i, o]) => line(o, (favs.length ? 'ref:' : 'quick:') + i)).join('')}</section>
    <section><h3>Day by day</h3>${line(progLine(), 'prog')}</section>
    <section class="wk"><h3>This week</h3>${weekGrass(w)}<p class="note">${days ? `${days} of ${S.settings.goal} days, ${mins(w.reduce((a, d) => a + d.sec, 0))} in all.` : 'Each session grows a stem.'}</p></section>${S.hist.length >= 10 && Date.now() - (S.seen.backup || S.hist[0].t) > 30 * 864e5 ? `<section class="bk"><p class="note">Your history lives only on this phone, and it has been a month since the last backup.</p><button class="text" data-a="backup">Back up now</button></section>` : ''}</div>`;
  },
  on: {
    backup: async () => { await backup(); redraw(true); }, activity: () => go('/activity'), settings: () => go('/settings'), begin: () => { const f = offer; mood = {}; playFlow(f); }, build: (id) => go('/build/' + id), ref: (i) => resolveRef(i).run(), drop: () => { const sec = settle(); redraw(); if (sec) toast(`${mins(sec)} kept in your history`); }, resume: () => { const u = unfinished(); if (u) play(u.session, { at: u.pos, credit: u.credit }); },
    need: (k) => { pick = null; mood = { need: k, at: Date.now() }; buzz(); redraw(); refocus('.ask button'); }, time: (t) => { mood.min = +t; buzz(); redraw(); refocus('.lead1 .btn'); }, unmood: () => { mood = {}; redraw(); refocus('.ask button'); }, other: () => { aside = offer.id; redraw(true); }, prog: () => go('/programme' + (S.prog.at[S.prog.active] ? '/' + S.prog.active : '')),
    quick: (i) => i === 'b:gentle' ? playBreath('gentle', 3) : i === 's:body' ? playSit({ ...S.sit, kind: 'body', min: 10 }) : resolveRef(i).run(),
    choose: () => sheet({ label: 'Combined sessions', tall: true, mount: drawFigs, render: () => `<h2>Combined sessions</h2><p class="lead">Stretching, breathing and sitting in one unbroken run.</p>${allFlows().map((f) => line({ name: f.name, sub: flowSub(f), scene: f.scene || 'evening' }, 'pick:' + f.id, heart('f:' + f.id))).join('')}<button class="btn ghost" data-a="new">${icon('plus', 20)} Build a new one</button>`, on: { pick: (id, s) => { pick = id; mood = {}; s.close(); redraw(); $('.view')?.scrollTo({ top: 0, behavior: 'smooth' }); }, new: (_, s) => { s.close(); go('/build/new'); }, fav: (id, s, b) => { favAct(id, b); redraw(); } } })
  }, mount: drawFigs
};
// ================================================================ PROGRAMMES
const place0 = (id) => S.prog.at[id];
export const programmeView = {
  render(id) {
    const p = programme(id), back = `<header class="top sub"><button class="ib" data-a="back" aria-label="Back">${icon('back')}</button></header>`;
    if (!p) return `${back}<header class="top"><h1>Programmes</h1><p>One session a day, each a little different from the last. Miss a day and it simply waits for you.</p></header><section class="progs">${PROGRAMMES.map((p) => { const at = place0(p.id); return `<button data-a="open:${p.id}">${place(p.scene)}<span><b>${p.name}</b><small>${p.line}</small><small>${at ? (at.n >= p.days.length ? 'Finished' : `Day ${at.n + 1} of ${p.days.length}${S.prog.active === p.id && !S.prog.paused ? '' : ', paused'}`) : `${p.days.length} days, ${Math.min(...p.days.map((d) => d.min))} to ${Math.max(...p.days.map((d) => d.min))} minutes`}</small></span></button>`; }).join('')}</section>`;
    const at = place0(id), on = at && S.prog.active === id && !S.prog.paused, end = at && at.n >= p.days.length, n = at ? Math.min(at.n, p.days.length - 1) : 0, d = p.days[n];
    return `${back}<header class="top"><h1>${p.name}</h1><p>${p.about}</p></header>${end ? '<p class="note">You have been through every day. Any of them is there to do again.</p>' : `<button class="btn" data-a="${at && !on ? 'resume' : on ? 'day:' + n : 'start'}">${at && !on ? `Carry on from day ${n + 1}` : `${at ? `Day ${n + 1}` : 'Start with day 1'}<em>${d.min} min</em>`}</button>`}
    ${at ? `<div class="alt">${on && !end ? '<button data-a="pause">Pause</button>' : ''}<button data-a="again">Start again</button><button data-a="leave">Leave</button></div>` : ''}
    <section class="days">${p.days.map((x, i) => `<button class="row" data-a="day:${i}" ${at && i === at.n ? 'aria-current="step"' : ''}><i class="${at && i < at.n ? 'done' : ''}">${at && i < at.n ? icon('check', 18) : i + 1}</i><span><b>${x.name}</b><small>${flowSub(x)}${at && i < at.n ? ', done' : ''}</small></span></button>`).join('')}</section>`;
  },
  on: {
    back: (_, __, ___, id) => goBack(id && !place0(id) ? '/programme' : '/today'), open: (id) => go('/programme/' + id), start: (_, __, ___, id) => { S.prog.at[id] = { n: 0, done: '' }; S.prog.active = id; S.prog.paused = false; pick = null; mood = {}; aside = ''; save(); dayRun(id, 0); redraw(true); }, resume: (_, __, ___, id) => { S.prog.active = id; S.prog.paused = false; pick = null; aside = ''; save(); redraw(true); toast('It will be on Today'); }, pause: () => { S.prog.paused = true; save(); redraw(true); toast('Paused. Your place is kept.'); },
    again: (_, __, ___, id) => confirmSheet('Start from day 1?', 'Your history stays as it is.', 'Start again', () => { S.prog.at[id] = { n: 0, done: '' }; S.prog.active = id; S.prog.paused = false; save(); redraw(); }), leave: (_, __, ___, id) => confirmSheet('Leave this programme?', 'Your place in it will be forgotten. Your history stays as it is.', 'Leave', () => { delete S.prog.at[id]; if (S.prog.active === id) { S.prog.active = ''; S.prog.paused = false; } save(); go('/today'); }), day: (n, _, __, id) => dayRun(id, +n)
  }
};
const dayRun = (id, n) => { const p = programme(id), f = dayFlow(p, n); sheet({ label: f.name, render: () => `<p class="over">${f.over}</p><h2>${f.name}</h2><p class="lead">${f.line}</p>${parts(f)}<button class="btn" data-a="go">Begin<em>${flowMin(f)} min</em></button>`, on: { go: (_, s) => { s.close(); playFlow(f); } } }); };
const refocus = (q) => $('.view:not(.bye) ' + q)?.focus({ preventScroll: true }); // the button that was pressed is gone, so a screen reader goes on from the next one
let redraw = () => {}; export const setRedraw = (f) => { redraw = f; };

// ================================================================ STRETCH
let area = 'neck', seg = 'routines';
const SPOTS = { whole: ['r', 15], neck: ['l', 28], spine: ['r', 42], hips: ['l', 55], legs: ['r', 68], calves: ['l', 84] };
export const stretch = {
  render() {
    const list = EXERCISES.filter((e) => area === 'all' || (area === 'fav' ? isFav('x:' + e.id) : e.area === area)), tile = (r) => `<button data-a="open:${r.id}"><span class="fg" data-fig="${pic(r)}"></span><b>${esc(r.name)}</b><small>${moves(r)}</small></button>`;
    return `<header class="top"><h1>Stretch</h1></header><div class="seg" role="tablist"><button role="tab" aria-selected="${seg === 'routines'}" data-a="seg:routines">Routines</button><button role="tab" aria-selected="${seg === 'moves'}" data-a="seg:moves">Moves</button></div>
    ${seg === 'routines' ? `${S.routines.length ? `<h3>Your routines</h3><div class="grid">${S.routines.map(tile).join('')}</div><h3>Ready made</h3>` : ''}<div class="grid">${ROUTINES.map(tile).join('')}</div><button class="btn ghost" data-a="new">${icon('plus', 20)} Make your own routine</button>`
    : `<div class="bodymap" role="group" aria-label="Choose a part of the body"><span class="man" data-fig="stand"></span>${AREAS.map(([k, l]) => { const [side, y] = SPOTS[k]; return `<button class="${side}" style="top:${y}%" data-a="area:${k}" aria-pressed="${k === area}"><span>${l}</span><i></i></button>`; }).join('')}${SPOTS[area] ? `<u style="top:${SPOTS[area][1]}%"></u>` : ''}</div>
      <div class="maphead"><h3>${area === 'all' ? `All ${EXERCISES.length} moves` : area === 'fav' ? 'Favourites' : AREAS.find((a) => a[0] === area)[1]}</h3><span><button data-a="area:all" aria-pressed="${area === 'all'}">All</button><button data-a="area:fav" aria-pressed="${area === 'fav'}">Favourites</button></span></div>
      <div class="grid">${list.map((e) => `<button data-a="ex:${e.id}"><span class="fg" data-fig="${e.id}"></span><b>${e.name}</b><small>${secs(e.d)}${e.sides === 2 ? ' each side' : ''}</small></button>`).join('') || '<p class="note">Tap the heart on any move to keep it here.</p>'}</div>`}`;
  },
  on: { open: (id) => go('/routine/' + id), new: () => go('/edit/new'), ex: (id) => exerciseSheet(id), area: (a) => { area = a; buzz(); redraw(true); }, seg: (v) => { seg = v; redraw(true); $('.view:not(.bye)').scrollTop = 0; } }, mount: drawFigs
};
export const routineView = {
  render(id) {
    const r = routine(id), own = S.routines.includes(r); return `<header class="top sub"><button class="ib" data-a="back" aria-label="Back">${icon('back')}</button>${heart('r:' + r.id)}</header>${room(pic(r))}<header class="top"><h1>${esc(r.name)}</h1><p>${esc(r.line || 'Your own routine')}</p></header>
    <button class="btn" data-a="play">Begin<em>${mins(routineSeconds(r.items, r.trans ?? S.settings.trans))}</em></button><div class="alt"><button data-a="edit">${own ? 'Edit' : 'Edit a copy'}</button>${own ? '<button data-a="del">Delete</button>' : ''}</div>
    <section>${r.items.map((i) => line({ name: EX[i.ex].name, sub: `${secs(i.sec)}${EX[i.ex].sides === 2 ? ' each side' : ''}`, fig: i.ex }, 'ex:' + i.ex)).join('')}</section>`;
  },
  on: { back: () => goBack('/stretch'), fav: favAct, play: (_, __, ___, id) => playRoutine(routine(id)), edit: (_, __, ___, id) => go('/edit/' + id), ex: (id) => exerciseSheet(id), del: (_, __, ___, id) => confirmSheet('Delete this routine?', 'Sessions that use it will fall back to Morning mobility.', 'Delete routine', () => { S.routines = S.routines.filter((r) => r.id !== id); S.favs = S.favs.filter((f) => f !== 'r:' + id); save(); go('/stretch'); }) }, mount: drawFigs
};
export function exerciseSheet(id) {
  const e = EX[id]; let left = false, mode = 'demo', fig = null; const n = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  const run = () => { const c = $('#cue'); if (c) c.textContent = sideCue(e, left); fig.setMirror(left); fig.stop(); if (mode === 'start') fig.frame(0); else if (mode === 'end' && !e.flow) fig.frame(fig.J.length - 1); else if (calm()) fig.frame(fig.J.length - 1); else fig.play('demo'); };
  sheet({ label: e.name, tall: true, onClose: () => fig?.stop(),
    render: () => `${room('', 'exfig')}<div class="figctl">${choice('mode', [['start', 'Start'], ['demo', 'Movement'], ...(e.flow ? [] : [['end', 'Hold']])], mode)}${e.sides === 2 ? choice('side', [['r', 'Right'], ['l', 'Left']], left ? 'l' : 'r') : ''}</div>
      <div class="exhead"><div><h2>${e.name}</h2><p class="lead">${e.target}</p></div>${heart('x:' + id)}</div>
      <p class="facts"><span>${secs(e.d)}${e.sides === 2 ? ' each side' : ''}</span><span>${e.flow ? 'Slow, continuous movement' : 'Still hold'}</span>${e.sides === 2 ? `<span id="cue">${sideCue(e, left)}</span>` : ''}</p>
      <h4>Starting position</h4><p>${e.start}</p><h4>Movement</h4><ol>${e.steps.map((x) => `<li>${x}</li>`).join('')}</ol><h4>Breath</h4><p>${e.breath}</p><h4>Make it easier</h4>${n(e.easier)}<h4>Common mistakes</h4>${n(e.mistakes)}<h4>Take care</h4><p>${e.safety}</p>
      <button class="btn" data-a="now">Do this now<em>${secs(e.d * e.sides)}</em></button><button class="btn ghost" data-a="add">Add to a routine</button>`,
    mount: (b) => { fig?.stop(); fig = new Figure($('#exfig', b), id); $('.room', b).classList.toggle('mat0', (fig.spec.props || []).some((p) => p[0] === 'topmat')); run(); },
    on: { mode: (m, s, b) => { mode = m; mark(b); run(); }, side: (v, s, b) => { left = v === 'l'; mark(b); run(); }, fav: (i, s, b) => favAct(i, b), now: (_, s) => { s.close(); play({ name: e.name, stages: [{ t: 'stretch', items: [{ ex: id, sec: e.d }] }], scene: 'day' }); },
      add: (_, s) => { if (!S.routines.length) { s.close(); draft = { id: uid(), name: 'My routine', items: [{ ex: id, sec: e.d }], trans: S.settings.trans, fresh: true }; go('/edit/draft'); return; } sheet({ label: 'Add to a routine', render: () => `<h2>Add to</h2>${S.routines.map((r) => `<button class="row" data-a="to:${r.id}"><span><b>${esc(r.name)}</b><small>${moves(r)}</small></span></button>`).join('')}`, on: { to: (rid, q) => { S.routines.find((r) => r.id === rid).items.push({ ex: id, sec: e.d }); save(); q.close(); toast('Added'); redraw(true); } } }); } } });
}
const mark = (b) => { $$('button', b.parentNode).forEach((x) => x.setAttribute('aria-checked', x === b)); };

// ---- routine editor
let draft = null;
export const routineEditor = {
  enter(id) { if (id === 'draft' && draft) return; const r = id !== 'new' && routine(id); draft = r ? { ...JSON.parse(JSON.stringify(r)), trans: r.trans ?? S.settings.trans } : { id: uid(), name: 'My routine', items: [], trans: S.settings.trans, fresh: true }; if (r && !S.routines.includes(r)) { draft.id = uid(); draft.name = r.name + ', mine'; draft.fresh = true; } },
  render() {
    return `<header class="top sub"><button class="ib" data-a="back" aria-label="Back">${icon('back')}</button><button class="text" data-a="save">Save</button></header><header class="top"><input class="title" data-i="name" value="${esc(draft.name)}" maxlength="40" aria-label="Routine name"><p id="sum">${draft.items.length ? moves(draft) : 'Add a few moves to begin.'}</p></header>
    <section id="list">${draft.items.map((i, n) => `<div class="edit" data-row="${n}"><button class="ib drag" aria-label="Reorder ${EX[i.ex].name}">${icon('drag')}</button><span class="th fg" data-fig="${i.ex}"></span><span class="nm"><b>${EX[i.ex].name}</b><span class="step"><button data-a="dec:${n}" aria-label="Shorter">${icon('minus', 18)}</button><output>${secs(i.sec)}${EX[i.ex].sides === 2 ? ' ×2' : ''}</output><button data-a="inc:${n}" aria-label="Longer">${icon('plus', 18)}</button></span></span><button class="ib" data-a="rm:${n}" aria-label="Remove ${EX[i.ex].name}">${icon('close', 20)}</button></div>`).join('')}</section>
    <button class="btn ghost" data-a="add">${icon('plus', 20)} Add moves</button><section>${stepper('trans', secs(draft.trans), 'Between moves', 'Time to change position')}</section><button class="btn" data-a="play" ${draft.items.length ? '' : 'disabled'}>Try it now</button>`;
  },
  mount(el) { drawFigs(el); sortable($('#list', el), (a, b) => { moveItem(draft.items, a, b); redraw(true); }); },
  on: {
    back: () => { const id = draft.id, had = S.routines.find((r) => r.id === id); if (draft.items.length && JSON.stringify(had && { ...had }) !== JSON.stringify(clean())) return sheet({ label: 'Unsaved changes', render: () => '<h2>Save your changes?</h2><button class="btn" data-a="s">Save</button><button class="btn ghost" data-a="d">Discard</button>', on: { s: (_, s) => { s.close(); store(); }, d: (_, s) => { s.close(); draft = null; go(had ? '/routine/' + id : '/stretch'); } } }); go(had ? '/routine/' + id : '/stretch'); },
    name: (v) => { draft.name = v; }, inc: (n) => { const i = draft.items[n]; i.sec = Math.min(300, i.sec + 5); redraw(true); }, dec: (n) => { const i = draft.items[n]; i.sec = Math.max(10, i.sec - 5); redraw(true); }, rm: (n) => { const [x] = draft.items.splice(n, 1); redraw(true); toast('Removed', ['Undo', () => { draft.items.splice(n, 0, x); redraw(true); }]); }, trans: (d) => { draft.trans = Math.max(0, Math.min(30, draft.trans + +d)); redraw(true); }, save: () => store(), play: () => playRoutine(clean()),
    add: () => { let q = '', n = 0; sheet({ label: 'Add moves', tall: true, onClose: () => redraw(true), mount: drawFigs, render: () => `<h2>Add moves</h2><input class="field" type="search" placeholder="Search by name or body part" data-i="q" value="${esc(q)}" aria-label="Search moves"><div id="res">${res(q)}</div>`, on: { q: (v, s) => { q = v; $('#res', s.el).innerHTML = res(q); drawFigs(s.el); }, pick: (id, s, b) => { draft.items.push({ ex: id, sec: EX[id].d }); n++; b.classList.add('done'); $('.tag', b).textContent = `Added${draft.items.filter((i) => i.ex === id).length > 1 ? ' ×' + draft.items.filter((i) => i.ex === id).length : ''}`; } } }); }
  }
};
const res = (q) => { q = q.trim().toLowerCase(); return AREAS.map(([k, l]) => { const es = EXERCISES.filter((e) => e.area === k && (!q || (e.name + e.target + l).toLowerCase().includes(q))); return es.length ? `<h3>${l}</h3>${es.map((e) => `<button class="row" data-a="pick:${e.id}"><span class="th fg" data-fig="${e.id}"></span><span><b>${e.name}</b><small>${e.target}</small></span><em class="tag"></em></button>`).join('')}` : ''; }).join('') || '<p class="note">No moves match that.</p>'; };
const clean = () => { const { fresh, area: _, ...r } = draft; return { ...r, name: draft.name.trim() || 'My routine' }; };
const store = () => { if (!draft.items.length) return toast('Add at least one move first'); const r = clean(), i = S.routines.findIndex((x) => x.id === r.id); if (!S.routines[i]) delete r.line; if (i < 0) S.routines.unshift(r); else S.routines[i] = r; save(); draft = null; toast('Routine saved'); go('/routine/' + r.id); };

// ================================================================ BREATHE
let gd = null, fraf = 0; const LENGTHS = [...Array(60)].map((_, i) => i + 1).concat([65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120]);
const cueName = { bowl: 'Soft bowl', air: 'Air', off: 'No sound' };
export const breathe = {
  render() {
    const b = S.breath, p = b.pattern; return `<div class="full tidebox"></div><p class="bword" id="bw"></p><header class="top onfull"><h1>Breathe</h1>${heart('b:' + p)}</header>
    <div class="tabs2" role="radiogroup" aria-label="Breathing pattern">${[...Object.keys(PATTERNS), 'custom'].map((k) => `<button role="radio" aria-checked="${k === p}" data-a="pat:${k}">${patternName(k)}</button>`).join('')}</div><p class="about"><b>${patLine(p)}</b>${p === 'custom' ? 'Set each part to suit you.' : PATTERNS[p].about}</p>
    <div class="dock">${ruler('min', LENGTHS.slice(0, 30), b.min, 'Length')}<button class="btn" data-a="play">Begin<em>${b.min} min</em></button><button class="opts" data-a="opts"><span>${p === 'custom' ? 'Set your pattern' : [cueName[S.settings.breathCue], S.settings.breathVoice && S.settings.voice ? 'spoken cues' : ''].filter(Boolean).join(', ')}</span>${icon('gear', 20)}</button></div>`;
  },
  mount(el) {
    const w = $('#bw', el); gd = guide(S.settings.guide, $('.tidebox', el), w, innerHeight < 620 ? { low: .45, high: .37, r: .088 } : { low: .57, high: .42 }); cancelAnimationFrame(fraf); let last = '', lt = 0; wireRuler(el, (_, m) => { S.breath.min = m; save(); $('.btn em', el).textContent = m + ' min'; }); const on = $('.tabs2 [aria-checked=true]', el), t2 = $('.tabs2', el); t2.scrollLeft = on.offsetLeft - (t2.clientWidth - on.offsetWidth) / 2;
    const loop = (t) => { if (!w.isConnected) return; fraf = requestAnimationFrame(loop); if (document.hidden || $('#player') || t - lt < (S.settings.battery ? 90 : 31)) return; lt = t; const ph = phasesOf(S.breath.pattern), cyc = ph.reduce((a, x) => a + x[1], 0), u = t / 1000, c = breathAt(ph, cyc, u); gd.set(c.v, (u % cyc) / cyc, calm()); if (last !== c.kind) { last = c.kind; w.textContent = WORDS[c.kind]; } }; fraf = requestAnimationFrame(loop);
  },
  on: { play: () => playBreath(S.breath.pattern, S.breath.min), pat: (k) => { S.breath.pattern = k; save(); buzz(); redraw(true); if (k === 'custom') breathOptions(); }, fav: favAct, opts: () => breathOptions() }
};
const patLine = (k) => k === 'custom' ? phasesOf('custom').map((x, i) => { const w = { in: 'in ', out: 'out ', hold: 'hold ', rest: 'rest ' }[x[0]] + x[1]; return i ? w : w[0].toUpperCase() + w.slice(1); }).join(', ') : PATTERNS[k].line;
function breathOptions() {
  const again = (s) => { s.redraw(); redraw(true); };
  sheet({ label: 'Breathing options', render: () => { const c = S.custom, own = S.breath.pattern === 'custom'; return `<h2>${own ? 'Your pattern' : 'Breathing'}</h2>${own ? `<p class="lead">If you feel light-headed, stop and breathe normally.</p><div class="wavebig">${wave(phasesOf('custom'))}</div>${stepper('ci', c.i + ' s', 'Breathe in')}${stepper('ch1', c.h1 ? c.h1 + ' s' : 'None', 'Hold')}${stepper('co', c.o + ' s', 'Breathe out')}${stepper('ch2', c.h2 ? c.h2 + ' s' : 'None', 'Rest empty')}` : ''}<p class="lab">Sound with each breath</p>${choice('cue', [['bowl', 'Soft bowl'], ['air', 'Air'], ['off', 'None']], S.settings.breathCue)}<p class="lab">Guide</p>${choice('guide', [['tide', 'Tide'], ['leaves', 'Leaves']], S.settings.guide)}${toggle('bv', S.settings.breathVoice && S.settings.voice, 'Spoken cues', 'Says “breathe in” and “breathe out”')}`; },
    on: { cue: (v, s) => { set('breathCue', v); A.unlock(); A.breathCue(v, 'in', 4, .05); again(s); }, guide: (v, s) => { set('guide', v); again(s); }, bv: (_, s) => { const on = !(S.settings.breathVoice && S.settings.voice); set('breathVoice', on); if (on) set('voice', true); again(s); }, // they are part of the voice, so they need it on
      ci: (d, s) => { cust('i', d, 2, 12); again(s); }, ch1: (d, s) => { cust('h1', d, 0, 7); again(s); }, co: (d, s) => { cust('o', d, 2, 18); again(s); }, ch2: (d, s) => { cust('h2', d, 0, 5); again(s); } } });
}
const cust = (k, d, a, b) => { const v = S.custom[k] + +d; if (v > b && k[0] === 'h') toast('Longer holds are left out on purpose.'); S.custom[k] = Math.max(a, Math.min(b, v)); save(); };
const wave = (ph) => { const T = ph.reduce((a, p) => a + p[1], 0); let x = 2, y = 24, d = `M2 24`; for (const [, s, v] of ph) { const nx = x + s / T * 52, ny = 24 - v * 18; d += y === ny ? `L${nx.toFixed(1)} ${ny}` : `C${((x + nx) / 2).toFixed(1)} ${y} ${((x + nx) / 2).toFixed(1)} ${ny} ${nx.toFixed(1)} ${ny}`; x = nx; y = ny; } return `<svg viewBox="0 0 56 30"><path d="${d}"/></svg>`; };

// ================================================================ SIT
const driftStep = () => stepper('drift', S.settings.drift ? `${S.settings.drift} min` : 'None', 'Fade to sleep', 'The sound goes on after Evening quiet'), drift = (d) => set('drift', DRIFTS[Math.max(0, Math.min(DRIFTS.length - 1, DRIFTS.indexOf(S.settings.drift) + +d))]);
const KINDS = Object.entries(MEDITATIONS).filter(([, x]) => !x.hidden);
const sitLine = () => { const c = S.sit; return [c.prep ? `${secs(c.prep)} to settle` : 'No settling time', c.bell ? `bell every ${c.bell} min` : 'no interval bell', ...(c.kind === 'silent' ? [] : [S.settings.voice ? 'voice on' : 'voice off'])].join(', '); };
export const sit = {
  render() {
    const c = S.sit, m = MEDITATIONS[c.kind], ix = KINDS.findIndex((x) => x[0] === c.kind); return `<div class="full ${skyIsDark(m.scene) ? 'night' : ''}">${place(m.scene, { live: true, wx: true })}<div class="scrim"></div></div><header class="top onfull"><h1>Meditate</h1>${heart('s:' + c.kind)}</header>
    <div class="pager" role="radiogroup" aria-label="Meditation">${KINDS.map(([k, x]) => `<button role="radio" aria-checked="${k === c.kind}" data-a="kind:${k}"><b>${x.name}</b><span>${x.about}</span></button>`).join('')}</div><div class="dots" aria-hidden="true">${KINDS.map((_, i) => `<i class="${i === ix ? 'on' : ''}"></i>`).join('')}</div>
    <div class="dock">${ruler('min', LENGTHS, c.min, 'Length')}<button class="btn" data-a="play">Begin<em>${c.min} min</em></button><button class="opts" data-a="opts"><span>${sitLine()}</span>${icon('gear', 20)}</button></div>`;
  },
  mount(el) {
    const r = $('.pager', el), w = () => r.clientWidth, at = () => KINDS.findIndex((x) => x[0] === S.sit.kind); r.scrollLeft = at() * w(); requestAnimationFrame(() => { r.scrollLeft = at() * w(); }); wireRuler(el, (_, m) => { S.sit.min = m; save(); $('.btn em', el).textContent = m + ' min'; });
    let hot = false; setTimeout(() => { hot = true; }, 120); r.addEventListener('scroll', () => { if (!hot || !r.isConnected || !w()) return; const i = Math.round(r.scrollLeft / w()), k = KINDS[Math.max(0, Math.min(KINDS.length - 1, i))][0]; if (k !== S.sit.kind) sitShow(el, k); }, { passive: true });
  },
  on: { kind: (k, b) => { const el = b.closest('.view'), r = $('.pager', el), i = KINDS.findIndex((x) => x[0] === k); r.scrollTo({ left: i * r.clientWidth, behavior: 'instant' }); if (k !== S.sit.kind) sitShow(el, k); }, fav: favAct, play: () => playSit(S.sit), opts: () => sitOptions() }
};
function sitShow(el, k) { // the landscape cross-fades while the words follow the finger
  S.sit.kind = k; save(); buzz(); const m = MEDITATIONS[k], full = $('.full', el), old = $$('still-place', full); $$('.pager button', el).forEach((b) => b.setAttribute('aria-checked', b.dataset.a === 'kind:' + k)); $$('.dots i', el).forEach((d, i) => d.classList.toggle('on', KINDS[i][0] === k)); $('.scrim', full).insertAdjacentHTML('beforebegin', place(m.scene, { live: true, wx: true })); full.classList.toggle('night', skyIsDark(m.scene)); const h = $('.heart', el); h.dataset.a = 'fav:s:' + k; h.setAttribute('aria-pressed', isFav('s:' + k)); $('.opts', el).firstChild.textContent = sitLine(); old.at(-1)?.previousElementSibling?.remove(); setTimeout(() => old.forEach((o) => o.remove()), 620);
}
function sitOptions() {
  const again = (s) => { s.redraw(); redraw(true); }, step = (k, l) => (d, s) => { S.sit[k] = l[Math.max(0, Math.min(l.length - 1, l.indexOf(S.sit[k]) + +d))]; save(); again(s); };
  sheet({ label: 'Meditation options', render: () => { const c = S.sit; return `<h2>This sitting</h2>${stepper('prep', c.prep ? secs(c.prep) : 'None', 'Time to settle', 'Before the first bell')}${stepper('bell', c.bell ? `Every ${c.bell} min` : 'Off', 'Interval bell')}${c.kind !== 'silent' ? toggle('voice', S.settings.voice, 'Voice guidance') : ''}${MEDITATIONS[c.kind].sleep ? driftStep() : ''}<button class="row set" data-a="mix"><span><b>Background sound</b><small>${mixName(A.currentMix())}</small></span>${icon('chev', 20)}</button><button class="btn ghost" data-a="keep">Save as a preset</button>${S.sits.length ? `<h3>Your presets</h3>${S.sits.map((p) => line({ name: p.name, sub: `${MEDITATIONS[p.kind].name}, ${p.min} min${p.bell ? `, bell every ${p.bell}` : ''}${p.mix && Object.keys(p.mix).length ? ', ' + mixName(p.mix).toLowerCase() : ''}`, scene: MEDITATIONS[p.kind].scene }, 'preset:' + p.id, heart('p:' + p.id) + `<button class="ib" data-a="rm:${p.id}" aria-label="Delete ${esc(p.name)}">${icon('trash', 20)}</button>`)).join('')}` : ''}`; },
    on: { prep: step('prep', [0, 5, 10, 20, 30, 60, 120]), bell: step('bell', [0, 1, 2, 3, 5, 10, 15]), drift: (d, s) => { drift(d); again(s); }, voice: (_, s) => { set('voice', !S.settings.voice); again(s); }, fav: (id, s, b) => favAct(id, b), mix: (_, s) => mixerSheet(() => again(s)), keep: (_, s) => askName('Name this preset', `${MEDITATIONS[S.sit.kind].name}, ${S.sit.min} min`, (n) => { S.sits.unshift({ ...S.sit, id: uid(), name: n, mix: A.currentMix() }); save(); toast('Preset saved'); again(s); }),
      preset: (id, s) => { const p = S.sits.find((x) => x.id === id); s.close(); playSit(p, p.name, 'p:' + id); }, rm: (id, s) => { const i = S.sits.findIndex((x) => x.id === id), [p] = S.sits.splice(i, 1); save(); again(s); toast('Preset deleted', ['Undo', () => { S.sits.splice(i, 0, p); save(); again(s); }]); } } });
}

// ================================================================ SOUND
const same = (a, b) => { const k = Object.keys(a), l = Object.keys(b); return k.length === l.length && k.every((x) => Math.abs((b[x] || 0) - a[x]) < .02); };
const allMixes = () => [...S.mixes, ...MIXES];
export const mixName = (m) => { const k = Object.keys(m || {}); if (!k.length) return 'None'; const f = allMixes().find((x) => same(x.layers, m)); return f ? f.name : k.map((x) => SOUNDS.find((s) => s[0] === x)[1]).join(', '); };
const timerText = () => Sleep.left() ? clock(Sleep.left()) : 'Timer'; setInterval(() => { const e = $('#slp'); if (e) e.textContent = timerText(); }, 1000); addEventListener('still:quiet', () => redraw(true));
const pct = (v) => v ? Math.round(v * 100) : '';
const layersHTML = () => { const cur = A.currentMix(); return SOUNDS.map(([id, n, , short]) => { const v = cur[id] || 0; return `<div class="layer ${v ? 'on' : ''}" style="--l:${v}" data-l="${id}" role="slider" aria-orientation="vertical" tabindex="0" aria-label="${n}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(v * 100)}"><i></i>${icon(id, 26)}<b>${short}</b><output>${pct(v)}</output></div>`; }).join(''); };
function wireLayers(el, after) { // tap to switch a layer, push up or down to set its level
  const remember = () => { S.mix = A.currentMix(); save(); after?.(); }; const put = (r, v, done) => { v = Math.max(0, Math.min(1, v)); const was = +r.getAttribute('aria-valuenow'), now = Math.round(v * 100); r.style.setProperty('--l', v); r.classList.toggle('on', v > 0); r.setAttribute('aria-valuenow', now); $('output', r).textContent = pct(v); if (Math.floor(was / 10) !== Math.floor(now / 10)) buzz(); A.setLevel(r.dataset.l, v, done ? .4 : .12); if (done) remember(); };
  $$('.layer', el).forEach((r) => {
    let y0 = null, v0 = 0, drag = false, held = 0; const val = () => +r.getAttribute('aria-valuenow') / 100;
    r.addEventListener('pointerdown', (e) => { y0 = e.clientY; v0 = val(); drag = false; r.setPointerCapture(e.pointerId); held = setTimeout(() => { if (y0 === null || drag) return; y0 = null; buzz(); if (!val()) put(r, S.seen['v_' + r.dataset.l] || .5, true); shapeSheet(r.dataset.l, (v) => put(r, v)); }, 480); }); r.addEventListener('pointermove', (e) => { if (y0 === null) return; const d = y0 - e.clientY; if (!drag && Math.abs(d) > 6) { drag = true; clearTimeout(held); r.classList.add('drag2'); } if (drag) put(r, Math.max(.02, v0 + d / 150)); });
    const up = (e) => { clearTimeout(held); if (y0 === null) return; y0 = null; r.classList.remove('drag2'); if (drag) put(r, val() < .04 ? 0 : val(), true); else if (e.type === 'pointerup') { buzz(); put(r, val() ? 0 : (S.seen['v_' + r.dataset.l] || .5), true); } if (val()) { S.seen['v_' + r.dataset.l] = val(); if (!S.seen.shape) { S.seen.shape = 1; toast('Hold a sound to set its distance and position'); } } }; r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up);
    r.addEventListener('keydown', (e) => { const d = { ArrowRight: .05, ArrowUp: .05, ArrowLeft: -.05, ArrowDown: -.05 }[e.key]; if (d) { e.preventDefault(); put(r, Math.round((val() + d) * 100) / 100, true); } if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); put(r, val() ? 0 : .5, true); } }); r.addEventListener('contextmenu', (e) => e.preventDefault());
  });
}
const shaped = (id) => ({ far: 0, pan: 0, life: .5, ...S.shape[id] });
const slide = (act, v, label, a, b) => `<div class="fader"><p class="lab">${label}</p><input type="range" min="0" max="1" step=".01" value="${v}" data-i="${act}" aria-label="${label}" style="--v:${v * 100}%"><p class="ends"><span>${a}</span><span>${b}</span></p></div>`;
/** One sound, placed in the room around you. */
function shapeSheet(id, put) {
  const [, n, d] = SOUNDS.find((x) => x[0] === id), keep = (k, v) => { S.shape[id] = { ...shaped(id), [k]: v }; save(); A.setShape(id); dot(); }; let el = null; const dot = () => { const s = shaped(id), i = $('.where i', el); i.style.left = 50 + s.pan * 41 + '%'; i.style.top = 74 - s.far * 60 + '%'; i.style.transform = `translate(-50%,-50%) scale(${1.15 - s.far * .55})`; };
  sheet({ label: n, render: () => { const s = shaped(id); return `<h2>${n}</h2><p class="lead">${d}</p><div class="where" role="img" aria-label="Where the sound sits around you"><span></span><span></span><span></span><b></b><i>${icon(id, 24)}</i></div>${slide('lvl', A.currentMix()[id] || 0, 'Level', 'Quiet', 'Loud')}${slide('far', s.far, 'Distance', 'Close', 'Far away')}${slide('pan', (s.pan + 1) / 2, 'Position', 'Left', 'Right')}${['brown', 'pink'].includes(id) ? '' : slide('life', s.life, 'Variation', 'Steady', 'Changing')}<button class="btn ghost" data-a="reset">Back to how it was recorded</button>`; },
    mount: (b) => { el = b; dot(); const w = $('.where', b), move = (e) => { const q = w.getBoundingClientRect(), x = Math.max(-1, Math.min(1, ((e.clientX - q.left) / q.width - .5) / .41)), y = Math.max(0, Math.min(1, (.74 - (e.clientY - q.top) / q.height) / .6)); S.shape[id] = { ...shaped(id), pan: Math.abs(x) < .06 ? 0 : x, far: y }; A.setShape(id); dot(); for (const [k, v] of [['far', y], ['pan', (x + 1) / 2]]) { const r = $(`[data-i=${k}]`, b); r.value = v; r.style.setProperty('--v', v * 100 + '%'); } }; w.onpointerdown = (e) => { w.setPointerCapture(e.pointerId); move(e); w.onpointermove = move; }; w.onpointerup = w.onpointercancel = () => { w.onpointermove = null; save(); }; w.ontouchmove = (e) => e.preventDefault(); w.classList.add('fader'); },
    on: { lvl: (v) => put(Math.max(.02, +v)), far: (v) => keep('far', +v), pan: (v) => keep('pan', Math.abs(v - .5) < .03 ? 0 : v * 2 - 1), life: (v) => keep('life', +v), reset: (_, s) => { delete S.shape[id]; save(); A.setShape(id); s.redraw(); } }, onClose: () => { S.mix = A.currentMix(); save(); redraw(true); } });
}
const mixesHTML = () => { const cur = A.currentMix(); return `<div class="mixes">${allMixes().map((m) => `<button data-a="mix:${m.id}" aria-pressed="${same(m.layers, cur)}">${esc(m.name)}</button>`).join('')}</div>`; };
const centreMix = (el) => { const r = $('.mixes', el), b = r && $('[aria-pressed=true]', r); if (b) r.scrollLeft += b.getBoundingClientRect().left - r.getBoundingClientRect().left - (r.clientWidth - b.offsetWidth) / 2; };
const markMixes = (el) => $$('.mixes button', el).forEach((b) => b.setAttribute('aria-pressed', same(allMixes().find((m) => m.id === b.dataset.a.slice(4))?.layers || {}, A.currentMix())));
const loadMix = (id) => { const m = allMixes().find((x) => x.id === id), on = same(m.layers, A.currentMix()); if (!on && m.shape) for (const k in m.layers) { if (m.shape[k]) S.shape[k] = { ...m.shape[k] }; else delete S.shape[k]; A.setShape(k); } A.setMix(on ? {} : m.layers, 2.5); if (!on) { S.mix = { ...m.layers }; save(); } };
const saveMix = (after) => { const cur = A.currentMix(); if (!Object.keys(cur).length) return toast('Turn on a sound first'); askName('Name this mix', 'My mix', (n) => { S.mixes.unshift({ id: uid(), name: n, layers: cur, shape: Object.fromEntries(Object.keys(cur).filter((k) => S.shape[k]).map((k) => [k, { ...S.shape[k] }])) }); save(); toast('Mix saved'); after(); }); };
// The loudest natural sound decides where you are.
const WHERE = { ocean: 'evening', night: 'night', forest: 'day', stream: 'pond', garden: 'pond', wind: 'reeds', fire: 'night', bowls: 'stone', rain: 'hills', thunder: 'hills' };
const whereNow = () => { const m = Object.entries(A.currentMix()).filter((x) => WHERE[x[0]]).sort((a, b) => b[1] - a[1])[0]; return m ? WHERE[m[0]] : greet()[1].replace('f-', '').replace('midday', 'day'); };
const goWhere = (el) => { const box = $('.sky', el), k = whereNow(), cur = $$('still-place', box).at(-1); if (!box || cur.getAttribute('kind') === k) return; $('.scrim', box).insertAdjacentHTML('beforebegin', place(k, { live: true, wx: true })); box.classList.toggle('night', skyIsDark(k)); setTimeout(() => $$('still-place', box).slice(0, -1).forEach((x) => x.remove()), 900); };
export const sound = {
  render() {
    const on = A.playing(), k = whereNow(); return `<div class="sky ${skyIsDark(k) ? 'night' : ''}">${place(k, { live: true, wx: true })}<div class="scrim"></div><header class="top"><h1>Sound</h1><button class="ib" data-a="quiet" aria-label="Show only the landscape">${icon('full')}</button></header>${mixesHTML()}</div>
    <div class="layers">${layersHTML()}<button class="tile" data-a="mixes">${icon('mixes', 26)}<b>Mixes</b></button><button class="tile" data-a="timer">${icon('timer', 26)}<b id="slp">${timerText()}</b></button><button class="tile" data-a="stop" id="stopb">${icon(on ? 'stop' : 'play', 26)}<b>${on ? 'Stop' : 'Play'}</b></button></div>`;
  },
  mount(el) { const sync = () => { markMixes(el); const on = A.playing(); $('#stopb', el).innerHTML = `${icon(on ? 'stop' : 'play', 26)}<b>${on ? 'Stop' : 'Play'}</b>`; goWhere(el); }; wireLayers(el, sync); centreMix(el); },
  on: {
    mix: (id) => { loadMix(id); redraw(true); centreMix($('.view:not(.bye)')); }, mixes: () => mixesSheet(), timer: () => timerSheet(), quiet: () => listen(),
    stop: () => { if (A.playing()) A.stopMix(2.5); else { const m = Object.keys(S.mix).length ? S.mix : MIXES[0].layers; A.setMix(m, 2.5); S.mix = { ...m }; save(); } redraw(true); }
  }
};
function mixesSheet() {
  const again = (s) => { s.redraw(); redraw(true); };
  sheet({ label: 'Mixes', tall: true, render: () => `<h2>Mixes</h2>${range('master', S.settings.master, 'Overall volume')}<button class="btn ghost" data-a="keep">${icon('plus', 20)} Save what is playing</button>${A.playing() ? `<h3>Playing now</h3>${Object.keys(A.currentMix()).map((k) => `<button class="row pick" data-a="shape:${k}"><span><b>${SOUNDS.find((x) => x[0] === k)[1]}</b><small>Level, distance and position</small></span>${icon('chev', 20)}</button>`).join('')}` : ''}${S.mixes.length ? `<h3>Your mixes</h3>${S.mixes.map((m) => `<div class="item"><button class="row" data-a="mix:${m.id}"><span><b>${esc(m.name)}</b><small>${mixDesc(m)}</small></span></button><button class="ib" data-a="rm:${m.id}" aria-label="Delete ${esc(m.name)}">${icon('trash', 20)}</button></div>`).join('')}` : ''}<h3>Ready made</h3>${MIXES.map((m) => `<button class="row pick" data-a="mix:${m.id}"><span><b>${esc(m.name)}</b><small>${mixDesc(m)}</small></span>${same(m.layers, A.currentMix()) ? icon('check', 22) : ''}</button>`).join('')}`,
    on: { shape: (id, s) => { s.close(); shapeSheet(id, (v) => A.setLevel(id, v, .12)); }, mix: (id, s) => { loadMix(id); again(s); }, keep: (_, s) => saveMix(() => again(s)), master: (v) => { S.settings.master = +v; A.setMaster(+v); save(); }, rm: (id, s) => { const i = S.mixes.findIndex((x) => x.id === id), [m] = S.mixes.splice(i, 1); save(); again(s); toast('Mix deleted', ['Undo', () => { S.mixes.splice(i, 0, m); save(); again(s); }]); } } });
}
function timerSheet() { sheet({ label: 'Sleep timer', render: () => `<h2>Sleep timer</h2><p class="lead">Everything fades out slowly at the end.</p>${choice('sleep', [[0, 'Off'], [15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [90, '1½ hours']], Sleep.chosen())}`, on: { sleep: (m, s) => { Sleep.set(+m); s.close(); redraw(true); if (+m) toast(A.playing() ? `Fading out in ${m} minutes` : 'Timer set. Turn on a sound to use it.'); } } }); }
/** Only the landscape and the sound. Any tap brings the controls back. */
function listen() { const v = $('.view:not(.bye)'); v.classList.add('listen'); document.body.classList.add('listening'); const off = (e) => { e.preventDefault(); e.stopPropagation(); v.classList.remove('listen'); document.body.classList.remove('listening'); v.removeEventListener('click', off, true); }; setTimeout(() => v.addEventListener('click', off, true), 50); }
const mixDesc = (m) => Object.entries(m.layers).map(([k, v]) => `${SOUNDS.find((s) => s[0] === k)[1]} ${Math.round(v * 100)}`).join(', ');
export function mixerSheet(after) { sheet({ label: 'Sounds', tall: true, onClose: () => after?.(), render: () => `<h2>Sounds</h2>${mixesHTML()}<div class="layers">${layersHTML()}</div>${range('voiceVol', S.settings.voiceVol, 'Voice')}${range('chimeVol', S.settings.chimeVol, 'Bells and cues')}`, mount: (b) => { centreMix(b); wireLayers(b, () => markMixes(b)); }, on: { mix: (id, s) => { loadMix(id); s.redraw(); }, voiceVol: (v) => { set('voiceVol', +v); A.setVoiceVol(+v); }, chimeVol: (v) => chimeVol(+v) } }); }
const chimeVol = (v) => { set('chimeVol', v); A.setChimeVol(v); };

// ================================================================ SESSION BUILDER
let flow = null;
export const builder = {
  enter(id) { const f = allFlows().find((x) => x.id === id) || (offer?.id === id ? offer : null); flow = f ? JSON.parse(JSON.stringify(f)) : { id: uid(), name: 'My session', scene: 'evening', stages: [{ t: 'stretch', min: 8, routine: 'full' }, { t: 'breath', min: 3, pattern: 'gentle' }, { t: 'sit', min: 10, kind: 'mindful', bell: 0 }, { t: 'rest', min: 2 }], mix: undefined }; if (f && !S.flows.includes(f)) { flow.id = uid(); flow.name = f.name; delete flow.auto; } },
  render() {
    const what = (s) => s.t === 'stretch' ? routine(s.routine).name : s.t === 'breath' ? patternName(s.pattern) : s.t === 'sit' ? MEDITATIONS[s.kind].name + (s.bell ? `, bell every ${s.bell} min` : '') : 'Lie back and let go', own = S.flows.some((f) => f.id === flow.id);
    return `<header class="top sub"><button class="ib" data-a="back" aria-label="Back">${icon('back')}</button><button class="text" data-a="save">Save</button></header><header class="top"><input class="title" data-i="name" value="${esc(flow.name)}" maxlength="40" aria-label="Session name"><p>${flowMin(flow)} minutes, one stage flowing into the next.</p></header>${flow.stages.length ? parts(flow) : ''}
    <section id="list">${flow.stages.map((s, n) => `<div class="edit stage-${s.t}" data-row="${n}"><button class="ib drag" aria-label="Reorder ${STAGE_NAMES[s.t]}">${icon('drag')}</button><button class="nm" data-a="cfg:${n}" ${s.t === 'rest' ? 'disabled' : ''}><b>${STAGE_NAMES[s.t]}</b><small>${esc(what(s))}${s.t === 'rest' ? '' : icon('chev', 15)}</small></button><span class="step"><button data-a="dec:${n}" aria-label="Less ${STAGE_NAMES[s.t]}">${icon('minus', 18)}</button><output>${s.min}<small> min</small></output><button data-a="inc:${n}" aria-label="More ${STAGE_NAMES[s.t]}">${icon('plus', 18)}</button></span><button class="ib" data-a="rm:${n}" aria-label="Remove ${STAGE_NAMES[s.t]}">${icon('close', 20)}</button></div>`).join('')}</section>
    <p class="lab">Add a stage</p><div class="choice adds">${Object.entries(STAGE_NAMES).map(([k, l]) => `<button data-a="add:${k}">${l}</button>`).join('')}</div>
    <section><button class="row set" data-a="snd"><span><b>Sound</b><small>${flow.mix ? mixName(flow.mix) : 'Whatever was playing last'}</small></span>${icon('chev', 20)}</button></section><button class="btn" data-a="play" ${flow.stages.length ? '' : 'disabled'}>Begin<em>${flowMin(flow)} min</em></button>${own ? '<div class="alt"><button data-a="del">Delete this session</button></div>' : ''}`;
  },
  mount(el) { sortable($('#list', el), (a, b) => { moveItem(flow.stages, a, b); redraw(true); }); },
  on: {
    back: () => goBack('/today'), name: (v) => { flow.name = v; }, inc: (n) => { const s = flow.stages[n]; s.min = Math.min(s.t === 'sit' ? 90 : 45, s.min + 1); redraw(true); }, dec: (n) => { const s = flow.stages[n]; s.min = Math.max(s.t === 'stretch' ? 2 : 1, s.min - 1); redraw(true); }, rm: (n) => { const [x] = flow.stages.splice(n, 1); redraw(true); toast('Removed', ['Undo', () => { flow.stages.splice(n, 0, x); redraw(true); }]); },
    add: (t) => { flow.stages.push({ stretch: { t, min: 5, routine: 'morning' }, breath: { t, min: 3, pattern: 'gentle' }, sit: { t, min: 5, kind: 'mindful', bell: 0 }, rest: { t, min: 2 } }[t]); redraw(true); },
    cfg: (n) => { const s = flow.stages[n], opts = s.t === 'stretch' ? allRoutines().map((r) => [r.id, r.name, r.line || moves(r)]) : s.t === 'breath' ? [...Object.keys(PATTERNS), 'custom'].map((k) => [k, patternName(k), PATTERNS[k]?.line || 'From the Breathe screen']) : Object.entries(MEDITATIONS).filter((x) => !x[1].hidden).map(([k, m]) => [k, m.name, m.line]), key = { stretch: 'routine', breath: 'pattern', sit: 'kind' }[s.t];
      sheet({ label: STAGE_NAMES[s.t], tall: true, onClose: () => redraw(true), render: () => `<h2>${STAGE_NAMES[s.t]}</h2>${s.t === 'stretch' ? '<p class="lead">Holds are lengthened or shortened to fit your minutes.</p>' : ''}${s.t === 'sit' ? `<p class="lab">Interval bell</p>${choice('bell', [[0, 'Off'], [2, '2 min'], [5, '5 min'], [10, '10 min']], s.bell || 0)}` : ''}${opts.map(([k, a, b]) => `<button class="row pick" aria-pressed="${s[key] === k}" data-a="set:${k}"><span><b>${esc(a)}</b><small>${esc(b)}</small></span>${s[key] === k ? icon('check', 22) : ''}</button>`).join('')}`, on: { set: (k, q) => { s[key] = k; if (k === 'custom') s.custom = { ...S.custom }; q.close(); }, bell: (b, q) => { s.bell = +b; q.redraw(); } } }); },
    snd: () => sheet({ label: 'Session sound', render: () => `<h2>Sound</h2>${[['', 'Whatever was playing last', ''], ['none', 'Silence', ''], ...allMixes().map((m) => [m.id, m.name, mixDesc(m)])].map(([k, a, b]) => `<button class="row pick" data-a="set:${k}"><span><b>${esc(a)}</b>${b ? `<small>${b}</small>` : ''}</span></button>`).join('')}`, on: { set: (k, q) => { flow.mix = k === '' ? undefined : k === 'none' ? {} : { ...allMixes().find((m) => m.id === k).layers }; q.close(); redraw(true); } } }),
    save: () => { if (!flow.stages.length) return toast('Add at least one stage first'); flow.name = flow.name.trim() || 'My session'; delete flow.line; const sc = flow.stages.findLast?.((s) => s.t === 'sit'); if (sc) flow.scene = MEDITATIONS[sc.kind].scene; const i = S.flows.findIndex((f) => f.id === flow.id), c = JSON.parse(JSON.stringify(flow)); if (i < 0) S.flows.unshift(c); else S.flows[i] = c; save(); pick = flow.id; toast('Session saved'); go('/today'); }, play: () => playFlow(flow),
    del: () => confirmSheet('Delete this session?', 'Your history stays as it is.', 'Delete session', () => { S.flows = S.flows.filter((f) => f.id !== flow.id); S.favs = S.favs.filter((x) => x !== 'f:' + flow.id); save(); pick = null; go('/today'); })
  }
};

// ================================================================ ACTIVITY
let wo = 0;
export const activity = {
  enter() { wo = 0; },
  render() {
    const w = week(wo), tot = w.reduce((a, d) => a + d.sec, 0), days = w.filter((d) => d.n).length, by = {}, st = streak(), t0 = new Date(w[0].date).setHours(0, 0, 0, 0), t1 = t0 + 7 * 864e5 + 36e5; S.hist.forEach((h) => { if (h.t >= t0 && dayKey(h.t) && w.some((d) => d.key === dayKey(h.t))) for (const k in h.by) by[k] = (by[k] || 0) + h.by[k]; });
    const groups = []; [...S.hist].reverse().slice(0, 120).forEach((h) => { const k = dayKey(h.t); if (groups.at(-1)?.k !== k) groups.push({ k, t: h.t, l: [] }); groups.at(-1).l.push(h); });
    return `<header class="top sub"><button class="ib" data-a="back" aria-label="Back">${icon('back')}</button></header><header class="top"><h1>Activity</h1><p>${days >= S.settings.goal ? 'Your week is full. Anything more is a bonus.' : `${days} of ${S.settings.goal} days ${wo ? 'that week' : 'this week'}.`}${st > 1 && !wo ? ` ${st} days in a row.` : ''}</p></header>
    <div class="wknav"><button class="ib" data-a="wk:-1" aria-label="Earlier week">${icon('back', 20)}</button><span>${wo ? `${w[0].date.toLocaleDateString('en', { day: 'numeric', month: 'short' })} to ${w[6].date.toLocaleDateString('en', { day: 'numeric', month: 'short' })}` : 'This week'}</span><button class="ib" data-a="wk:1" aria-label="Later week" ${wo >= 0 ? 'disabled' : ''}>${icon('chev', 20)}</button></div>${weekGrass(w)}
    <p class="sums"><span><b>${Math.round(tot / 60)}</b>minutes</span>${Object.entries(by).map(([k, v]) => `<span><b>${Math.max(1, Math.round(v / 60))}</b>${STAGE_NAMES[k].toLowerCase()}</span>`).join('')}</p>
    <section>${stepper('goal', `${S.settings.goal} days`, 'Weekly aim')}</section><section><h3>History</h3>${groups.map((g) => `<h4>${new Date(g.t).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}</h4>${g.l.map((h) => `<div class="item"><div class="row"><span><b>${esc(h.name)}</b><small>${new Date(h.t).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}, ${mins(h.sec)}${{ 1: ', felt better', 0: ', felt the same', '-1': ', felt worse' }[h.felt] || ''}</small></span></div><button class="ib" data-a="rm:${h.id}" aria-label="Delete entry">${icon('trash', 20)}</button></div>`).join('')}`).join('') || '<p class="note">Your sessions will be listed here.</p>'}</section>`;
  },
  on: { back: () => goBack('/today'), wk: (d) => { wo = Math.min(0, wo + +d); redraw(true); }, goal: (d) => { set('goal', Math.max(1, Math.min(7, S.settings.goal + +d))); redraw(true); }, rm: (id) => { const i = S.hist.findIndex((h) => h.id === id), [x] = S.hist.splice(i, 1); save(); redraw(true); toast('Entry deleted', ['Undo', () => { S.hist.splice(i, 0, x); save(); redraw(true); }]); } }
};

// ================================================================ SETTINGS
export const THEMES = [['sage', 'Sage', '#71856A', '#F4EFE4'], ['clay', 'Clay', '#A9694A', '#F6EDE3'], ['mist', 'Mist', '#5F7F86', '#EFEFE8'], ['stone', 'Stone', '#6B665C', '#F1EEE7']];
export const SKINS = [['a', '#F0CBAE'], ['b', '#E3B08A'], ['c', '#D9A57F'], ['d', '#A66F4B'], ['e', '#6F4630']], WEAR = [['theme', 'Match the theme', ''], ['sea', 'Sea blue', '#4F6C84'], ['rust', 'Rust', '#9A5638'], ['plum', 'Plum', '#75505F'], ['ink', 'Charcoal', '#4A4B48']];
const shades = ['Lightest', 'Light', 'Medium', 'Deep', 'Deepest'];
const siri = (s) => { const [h, m] = s.remindAt.split(':').map(Number); return `“Remind me ${DAYS.find((d) => d[0] === s.remindDays)[2]} at ${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'a.m.' : 'p.m.'} to take a quiet moment.”`; };
const PAGES = { // one row each on the first page, with what is chosen now; the controls are a tap further in
  look: ['Look', (s) => [THEMES.find((x) => x[0] === s.theme)[1], { auto: 'automatic', light: 'light', dark: 'dark' }[s.look], { 1.12: 'large text', 1.25: 'larger text' }[s.text]].filter(Boolean).join(', '),
    (s) => `<section><div class="themes" role="radiogroup" aria-label="Colour theme">${THEMES.map(([k, n, a, b]) => `<button role="radio" aria-checked="${k === s.theme}" data-a="theme:${k}"><i style="background:linear-gradient(135deg,${b} 50%,${a} 50%)"></i>${n}</button>`).join('')}</div>${choice('look', [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']], s.look)}${toggle('motion', s.motion === 'reduce', 'Reduce motion', 'Your iPhone setting is always followed')}<p class="lab">Text size</p>${choice('text', [['auto', 'Auto'], ['1', 'Standard'], ['1.12', 'Large'], ['1.25', 'Larger']], s.text)}</section>
    <section class="who"><h3>The figure</h3><div class="figpick"><span data-fig="lunge-reach"></span><div><p class="lab">Skin</p><div class="dots5" role="radiogroup" aria-label="Skin tone">${SKINS.map(([k, c], i) => `<button role="radio" aria-checked="${k === s.skin}" aria-label="${shades[i]}" data-a="skin:${k}"><i style="background:${c}"></i></button>`).join('')}</div><p class="lab">Clothes</p><div class="dots5" role="radiogroup" aria-label="Clothes">${WEAR.map(([k, n, c]) => `<button role="radio" aria-checked="${k === s.wear}" aria-label="${n}" data-a="wear:${k}"><i style="background:${c || 'var(--acc)'}"></i></button>`).join('')}</div></div></div></section>`],
  voice: ['Voice and bells', (s) => `${s.voice ? { studio: 'Higher voice', studio2: 'Lower voice', device: 'This phone’s voice' }[s.voiceSrc] : 'No voice'}, ${(A.CHIMES.find((x) => x[0] === s.chime)?.[1] || '').toLowerCase()} at the end`,
    (s) => `<section>${toggle('voice', s.voice, 'Spoken guidance', 'Names, instructions and breathing cues')}${range('voiceVol', s.voiceVol, 'Voice volume')}<p class="lab">Which voice</p>${choice('voiceSrc', [['studio', 'Higher'], ['studio2', 'Lower'], ['device', 'This phone']], s.voiceSrc)}<button class="btn ghost" data-a="sample">Hear a sample</button></section>
    <section><h3>Bells</h3><p class="lab">When a session ends</p>${choice('chime', A.CHIMES, s.chime)}${range('chimeVol', s.chimeVol, 'Bell volume')}</section>`],
  sessions: ['During a session', (s) => [s.prep ? `${secs(s.prep)} to prepare` : 'No preparation', s.wake ? 'screen stays on' : '', s.battery ? 'battery saving' : ''].filter(Boolean).join(', '),
    (s) => `<section>${stepper('prep', s.prep ? secs(s.prep) : 'None', 'Preparation', 'Before a session starts')}${stepper('trans', s.trans ? secs(s.trans) : 'None', 'Between stretches', 'Time to change position')}${toggle('autoSound', s.autoSound, 'Bring back my last mix', 'Starts with every session')}${driftStep()}${toggle('wake', s.wake, 'Keep the screen on', 'During sessions, where the phone allows it')}${toggle('haptic', s.haptic, 'Touch feedback', 'A light tap in the hand, where the phone allows it')}${toggle('battery', s.battery, 'Battery saving', 'Calmer animation, and a dark screen while you sit')}</section>`],
  remind: ['Reminder', () => 'Through your phone’s calendar',
    (s) => `<section><p class="note">STILL cannot ring by itself, so your phone’s calendar does it. This adds one repeating event with an alert.</p><label class="row set"><span><b>Time</b></span><input class="time" type="time" value="${s.remindAt}" data-i="remindAt" required></label>${choice('remindDays', DAYS.map((d) => d.slice(0, 2)), s.remindDays)}<button class="btn" data-a="remind">Add to calendar</button></section>
    <section><h3>Or ask Siri</h3><p class="note" id="siri">${siri(s)}</p></section><section><h3>To change or stop it</h3><p class="note">Delete the event in your calendar, then add a new one here if you want another time. STILL cannot see or remove it.</p></section>`],
  data: ['Your data', () => S.seen.backup ? `Last backup ${new Date(S.seen.backup).toLocaleDateString('en', { day: 'numeric', month: 'long' })}` : 'Back up or restore',
    () => `<section><p class="note">Everything stays on this iPhone. Removing the app from the Home Screen can remove it too, so keep a backup now and then.</p><div class="two"><button class="btn ghost" data-a="export">Back up</button><button class="btn ghost" data-a="import">Restore</button></div><input type="file" id="imp" accept="application/json,.json" hidden></section><section><h3>Start again</h3><p class="note">Removes your history, routines, mixes and settings from this device.</p><div class="alt"><button data-a="erase">Erase everything</button></div></section>`],
  about: ['About STILL', () => 'Care, credits', () => `<section><p class="note">STILL offers general wellness guidance, not medical advice. If you are injured, pregnant, recovering from surgery, or have a heart, lung, eye or balance condition, check with a professional first. Stop if anything hurts or makes you dizzy.</p><div class="alt"><button data-a="credits">Sound and type credits</button></div></section>`]
};
export const settings = {
  render(id) {
    const s = S.settings, pg = PAGES[id], back = `<header class="top sub"><button class="ib" data-a="back" aria-label="Back">${icon('back')}</button></header>`; if (pg) return `${back}<header class="top"><h1>${pg[0]}</h1></header>${pg[2](s)}`;
    return `${back}<header class="top"><h1>Settings</h1></header><section class="rows">${Object.entries(PAGES).map(([k, [n, sub]]) => `<button class="row set" data-a="page:${k}"><span><b>${n}</b><small>${esc(sub(s))}</small></span>${icon('chev', 20)}</button>`).join('')}</section><p class="note" id="off">Checking what is saved…</p>`;
  },
  mount(el) { drawFigs(el); if ($('#imp', el)) $('#imp', el).onchange = async (e) => { try { const lost = importData(await e.target.files[0].text()); applyLook(); toast(lost ? 'Backup restored, without the parts this version does not know' : 'Backup restored'); redraw(); } catch { toast('That file is not a STILL backup.'); } }; dispatchEvent(new Event('still:offline?')); },
  on: {
    back: (_, __, ___, id) => goBack(id ? '/settings' : '/today'), page: (k) => go('/settings/' + k), theme: (k) => { set('theme', k); applyLook(); redraw(true); }, look: (k) => { set('look', k); applyLook(); redraw(true); }, motion: () => { set('motion', S.settings.motion === 'reduce' ? 'auto' : 'reduce'); applyLook(); redraw(true); }, voice: () => tog('voice'), autoSound: () => tog('autoSound'), wake: () => tog('wake'), battery: () => { tog('battery'); applyLook(); }, haptic: () => { tog('haptic'); applyLook(); buzz(); }, text: (v) => { set('text', v); applyLook(); redraw(true); }, skin: (v) => { set('skin', v); applyLook(); redraw(true); }, wear: (v) => { set('wear', v); applyLook(); redraw(true); }, voiceVol: (v) => { set('voiceVol', +v); A.setVoiceVol(+v); }, chimeVol: (v) => chimeVol(+v), voiceSrc: (v) => { set('voiceSrc', v); redraw(true); sample(); }, sample: () => sample(), chime: async (k) => { set('chime', k); redraw(true); A.unlock(); await A.loadBells(); ding?.cancel(); ding = A.bell(k, .05); },
    prep: (d) => { const l = [0, 5, 8, 10, 15, 20, 30, 60]; set('prep', l[Math.max(0, Math.min(l.length - 1, l.indexOf(S.settings.prep) + +d))]); redraw(true); }, trans: (d) => { set('trans', Math.max(0, Math.min(30, S.settings.trans + +d))); redraw(true); }, drift: (d) => { drift(d); redraw(true); },
    remindAt: (v) => { if (isTime(v)) { set('remindAt', v); $('#siri').textContent = siri(S.settings); } }, remindDays: (v) => { set('remindDays', v); redraw(true); }, remind: () => addReminder(),
    export: () => backup(), import: () => $('#imp').click(),
    erase: () => confirmSheet('Erase everything?', 'History, routines, presets, mixes and settings will be removed from this device. This cannot be undone.', 'Erase', () => { eraseAll(); applyLook(); A.stopMix(1); toast('Erased'); go('/today'); }),
    credits: () => sheet({ label: 'Credits', tall: true, render: () => `<h2>Credits</h2><p class="lead">Field recordings and bowls are Creative Commons Zero releases from Freesound.</p><ul class="cred"><li>Rain: rasunter255</li><li>Ocean: nyoz, jackmichaelking</li><li>Forest: keng-wai-chane-chick-te, nickmaysoundmusic</li><li>Stream: TRP</li><li>Fire: HECKFRICKER, FunWithSound</li><li>Wind: Danjocross</li><li>Japanese garden: keithpeter, RytmenPinnen, TheWandermiles</li><li>Summer night: ES335-001, AnthonyRamirez</li><li>Thunder: jgrzinich, fran_marenco</li><li>Bowls: SamuelGremaud, itabitencourt, brodjaman</li></ul><p>Noise, pads, bamboo, water drips and most bells are synthesised in the app. Both guidance voices were rendered with Kokoro-82M (Apache 2.0); they are synthetic. Type is Newsreader and Instrument Sans (SIL Open Font License).</p>` })
  }
};
/** Hands the event to the phone. The Home Screen app cannot open a calendar file itself, so there it goes through the share sheet; Safari opens it directly. */
async function addReminder() {
  const f = new File([calendarFile(S.settings.remindAt, S.settings.remindDays)], 'still-reminder.ics', { type: 'text/calendar' }), home = navigator.standalone === true;
  if (home && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  if (home) return toast('This phone will not pass the event on. Asking Siri works too.');
  const url = URL.createObjectURL(f); setTimeout(() => URL.revokeObjectURL(url), 60000); if (navigator.standalone === false) { location.href = url; return; } const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); toast('Open the downloaded file to add it');
}
async function backup() { const at = Date.now(), done = () => { S.seen.backup = at; save(); }, n = `still-backup-${new Date().toISOString().slice(0, 10)}.json`, f = new File([exportData(at)], n, { type: 'application/json' }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); done(); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = n; a.click(); done(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
let ding = null; const tog = (k) => { set(k, !S.settings[k]); redraw(true); }; const sample = () => { A.unlock(); A.say('Let your shoulders soften, and your breath slow down.', { force: true }); };
// The size chosen in the phone's own text settings, within what the layouts can hold
function phoneText() { if (!CSS.supports('font', '-apple-system-body')) return 1; const e = document.createElement('i'); e.style.cssText = 'font:-apple-system-body;position:absolute;visibility:hidden'; document.body.append(e); const k = parseFloat(getComputedStyle(e).fontSize) / 17; e.remove(); return Math.max(1, Math.min(1.25, k)) || 1; }
export function applyLook() {
  const d = document.documentElement, s = S.settings, dark = s.look === 'dark' || (s.look === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); d.dataset.theme = s.theme; d.dataset.dark = dark ? '1' : '0'; d.dataset.calm = calm() ? '1' : '0'; d.dataset.eco = s.battery ? '1' : '0'; haptics.on = s.haptic; d.style.setProperty('--ts', s.text === 'auto' ? phoneText() : s.text); const sk = SKINS.find((x) => x[0] === s.skin), we = WEAR.find((x) => x[0] === s.wear); d.style.setProperty('--skin', sk[1]); if (we[2]) d.style.setProperty('--wear', we[2]); else d.style.removeProperty('--wear'); const bg = getComputedStyle(d).getPropertyValue('--bg').trim(); $('meta[name=theme-color]').content = bg;
}
