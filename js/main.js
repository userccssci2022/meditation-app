import { $, $$, wire, toast } from './ui.js';
import { icon } from './scenes.js';
import { load, S, onChange } from './store.js';
import * as V from './views.js';
import * as Media from './media.js';
import * as Diary from './diary.js';
import * as Fill from './fill.js';
import { audioState, onStatus, restore, VOICES } from './audio.js';
import { active, unfinished, settle } from './player.js';

const TABS = [['today', 'Today'], ['stretch', 'Stretch'], ['breathe', 'Breathe'], ['sit', 'Meditate'], ['sound', 'Sound']];
const IC = { today: 'today', stretch: 'move', breathe: 'breathe', sit: 'sit', sound: 'sound' };
const ROUTES = { today: [V.today, 'today'], stretch: [V.stretch, 'stretch'], routine: [V.routineView, 'stretch'], edit: [V.routineEditor, 'stretch'], breathe: [V.breathe, 'breathe'], sit: [V.sit, 'sit'], sound: [V.sound, 'sound'], build: [V.builder, 'today'], activity: [V.activity, 'today'], settings: [V.settings, 'today'], programme: [V.programmeView, 'today'] };
let cur = null; const scrolls = {}, DEPTH = { routine: 1, activity: 1, settings: 1, programme: 1, build: 1, edit: 2 };

function show() {
  const [, name = 'today', arg = ''] = (location.hash || '#/today').slice(1).split('/'), [view, tab] = ROUTES[name] || ROUTES.today, key = name + arg;
  const here = location.hash || '#/today', depth = (DEPTH[name] || 0) + (['settings', 'programme'].includes(name) && arg ? 1 : 0), dir = cur ? Math.sign(depth - cur.depth) : 0; try { if (!history.state) history.replaceState({ from: cur?.here || '' }, ''); } catch {} document.body.dataset.dir = dir > 0 ? 'in' : dir < 0 ? 'out' : '';
  const moved = !!cur; if (cur) { scrolls[cur.key] = cur.el.scrollTop; const o = cur.el; o.classList.add('bye'); o.inert = true; setTimeout(() => o.remove(), dir ? 400 : 260); }
  $$('.sheet').forEach((s) => $('.x', s).click()); cur?.view.leave?.();
  const el = document.createElement('div'); el.className = 'view v-' + name; document.body.dataset.full = ['sit', 'breathe'].includes(name) ? '1' : ''; $('#main').append(el); cur = { el, view, arg, key, name, depth, here };
  view.enter?.(arg); wire(el, Object.fromEntries(Object.entries(view.on).map(([k, f]) => [k, (a, b, e) => f(a, b, e, arg)]))); draw(); if (['today', 'stretch', 'sound'].includes(name)) el.scrollTop = scrolls[key] || 0;
  const a = document.activeElement, h = $('h1', el); if (moved && h && (a === document.body || a.closest('.bye, .sheet'))) { h.tabIndex = -1; h.focus({ preventScroll: true }); } // what was tapped has gone, so a screen reader goes on from the new page's name
  $$('#tabs button').forEach((b) => { if (b.dataset.t === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); document.title = name === 'today' ? 'STILL' : `${name[0].toUpperCase() + name.slice(1)} · STILL`;
}
function draw(turned) { // turned: the phone was, so the strips look for their choice again
  const { el, view, arg } = cur, y = el.scrollTop, xs = $$('.tabs2, .mixes', el).map((x) => x.scrollLeft), a = document.activeElement, act = el.contains(a) ? a.dataset.a : null, lab = a?.getAttribute?.('aria-label'); el.innerHTML = view.render(arg); view.mount?.(el, arg); el.scrollTop = y; if (turned !== true) $$('.tabs2, .mixes', el).forEach((x, i) => { if (i in xs) x.scrollLeft = xs[i]; }); // a new page has already brought its choice into view
  if (act) { const n = $$('[data-a]', el).find((x) => x.dataset.a === act && (!lab || x.getAttribute('aria-label') === lab)); n?.focus({ preventScroll: true }); }
}
// Back returns through the real history, so the edge swipe and the button agree. Each page keeps the one it was opened from: where that is not the target, the target takes this page's place. So it does at a second tap that comes before the first has done anything.
let tried = null; V.setBack((h) => { if (history.state?.from === '#' + h && tried !== cur) { tried = cur; history.back(); } else { history.replaceState(history.state, '', '#' + h); show(); } });
V.setRedraw(() => cur && draw());

// ---- offline: the shell is cached on install, then sounds and voice are saved in the background
let off = { have: 0, all: 0 }; const offText = () => { const e = $('#off'); if (e) e.textContent = !('serviceWorker' in navigator) ? 'This browser cannot save the app for offline use.' : off.all && off.have >= off.all ? 'Everything is saved. STILL works without a connection.' : off.all ? `Saving for offline use: ${Math.round(off.have / off.all * 100)}%` : 'Getting ready to save sounds and voice.'; };
async function offline() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const had = !!navigator.serviceWorker.controller, reg = await navigator.serviceWorker.register('sw.js'); navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.type === 'media') { off = e.data; offText(); } });
    const ask = () => navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ type: 'media', voice: VOICES[S.settings.voiceSrc] })); setTimeout(ask, 1500); addEventListener('still:offline?', () => { offText(); ask(); }); addEventListener('online', ask);
    // A new version is offered as soon as it is here, but never during a session. After that it waits in Settings.
    const take = () => { Diary.note('update taken'); reg.waiting?.postMessage({ type: 'skip' }); }, fresh = () => { if (!reg.waiting || !navigator.serviceWorker.controller) return; V.setUpdate(take); if (active()) addEventListener('still:closed', fresh, { once: true }); else if ($('#toast.on button')) setTimeout(fresh, 7000); else toast('A new version is ready', ['Update', take]); }; fresh(); reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', fresh)); let re = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !re && !$('#player')) { re = true; location.reload(); } });
    const look = () => { if (!document.hidden) reg.update().catch(() => {}); }; if (had) look(); document.addEventListener('visibilitychange', look); // Safari does not ask past its own cache by itself when the app opens
  } catch {}
}

(async () => {
  Diary.start(audioState); Fill.start(); onStatus((s) => { const t = $('#toast'), m = 'The sound has stopped.'; if (s === 'blocked' && !$('#player')) toast(m, ['Bring it back', restore]); if (s === 'running' && t.textContent.startsWith(m)) t.classList.remove('on'); }); // a session has its own button for this
  await load(); if (!unfinished()) settle(); V.resume(); Media.start((mix) => V.mixName(mix)); V.applyLook(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { V.applyLook(); cur && draw(); }); matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', V.applyLook); V.sideways.addEventListener('change', () => ['breathe', 'sit', 'sound'].includes(cur?.name) && draw(true)); // the other pages only change their layout, and drawing one again would end the typing of a name
  $('#tabs').innerHTML = TABS.map(([k, l]) => `<button data-t="${k}">${icon(IC[k], 26)}<span>${l}</span></button>`).join('');
  $('#tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (location.hash === '#/' + b.dataset.t || (!location.hash && b.dataset.t === 'today')) cur.el.scrollTo({ top: 0, behavior: 'smooth' }); else V.go('/' + b.dataset.t); };
  addEventListener('hashchange', show); addEventListener('still:closed', () => cur && draw()); show(); document.body.classList.add('ready'); offline(); navigator.storage?.persist?.().catch(() => {});
  // a new day or a new hour changes what Today suggests, and which day Activity marks
  let seen = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - seen > 9e5 && ['today', 'activity'].includes(cur.name) && !$('#player')) draw(); seen = Date.now(); });
})();
