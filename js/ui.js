import { icon } from './scenes.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clock = (s) => { s = Math.max(0, Math.ceil(s - 1e-3)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const mins = (s) => { const m = Math.max(1, Math.round(s / 60)); return `${m} min`; };
/** Dates and times the way this phone writes them, in English like everything else here. */
const LANG = /^en\b/.test(navigator.language) ? navigator.language : 'en-GB';
export const date = (t, o) => new Date(t).toLocaleDateString(LANG, o), time = (t) => new Date(t).toLocaleTimeString(LANG, { hour: 'numeric', minute: '2-digit' });
export const secs = (s) => s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s / 60} min`;

export const toggle = (act, on, label, note = '') => `<button class="row set" role="switch" aria-checked="${!!on}" data-a="${act}"><span><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span><i class="sw"></i></button>`;
export const stepper = (act, val, label, note = '') => `<div class="row set"><span><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span><span class="step"><button data-a="${act}:-1" aria-label="Less: ${label}">${icon('minus', 20)}</button><output>${val}</output><button data-a="${act}:1" aria-label="More: ${label}">${icon('plus', 20)}</button></span></div>`;
export const range = (act, val, label) => `<label class="row set"><span><b>${label}</b></span><input type="range" min="0" max="1" step=".01" value="${val}" data-i="${act}" style="--v:${val * 100}%"></label>`;
/** A dial that scrolls with the thumb, one notch per value. --n gives the strip its exact width: Safari adds up percentage padding wrongly, and the last notches would be out of reach. */
export const ruler = (act, list, cur, label, unit = 'min') => `<div class="ruler" role="slider" tabindex="0" aria-label="${label}" aria-valuemin="${list[0]}" aria-valuemax="${list.at(-1)}" aria-valuenow="${cur}" aria-valuetext="${cur} minutes" data-r="${act}"><output>${cur}</output><small>${unit}</small><div class="rs" tabindex="-1"><div class="rt" style="--n:${list.length}">${list.map((v) => `<i data-m="${v}" class="${v % 5 && v > 3 ? '' : v % 5 ? 'mid' : 'big'}">${v % 5 ? '' : `<b>${v}</b>`}</i>`).join('')}</div></div></div>`;
const NOTCH = 13;
export function wireRuler(el, onChange) {
  $$('.ruler', el).forEach((r) => { const sc = $('.rs', r), ticks = $$('i', sc), list = ticks.map((t) => +t.dataset.m), out = $('output', r); let cur = +r.getAttribute('aria-valuenow'), hot = false;
    const show = (v) => { if (v === cur) return; cur = v; out.textContent = v; r.setAttribute('aria-valuenow', v); r.setAttribute('aria-valuetext', v + ' minutes'); buzz(); onChange(r.dataset.r, v); }, to = (v, smooth) => sc.scrollTo({ left: list.indexOf(v) * NOTCH, behavior: smooth ? 'smooth' : 'instant' });
    const near = (v) => list.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); to(near(cur)); if (!list.includes(cur)) out.textContent = cur; requestAnimationFrame(() => { to(near(cur)); setTimeout(() => { hot = true; }, 60); });
    sc.addEventListener('scroll', () => { if (hot && sc.isConnected) show(list[Math.max(0, Math.min(list.length - 1, Math.round(sc.scrollLeft / NOTCH)))]); }, { passive: true });
    r.addEventListener('click', (e) => { const x = e.clientX - sc.getBoundingClientRect().left - sc.clientWidth / 2, t = e.target.closest('[data-m]'), v = t ? +t.dataset.m : list[Math.max(0, Math.min(list.length - 1, Math.round((sc.scrollLeft + x) / NOTCH)))]; to(v, !calmUI()); show(v); });
    r.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]; if (!d) return; e.preventDefault(); const v = list[Math.max(0, Math.min(list.length - 1, list.indexOf(near(cur)) + d))]; to(v); show(v); }); });
}
export const calmUI = () => document.documentElement.dataset.calm === '1';
/** A light tap in the hand where the browser offers one: vibration on Android, the switch control's own tick on recent iOS. */
let tapEl = null; export const haptics = { on: true };
export function buzz() { if (!haptics.on) return; try { if (navigator.vibrate) { navigator.vibrate(4); return; } if (!tapEl) { tapEl = document.createElement('label'); tapEl.setAttribute('aria-hidden', 'true'); tapEl.style.cssText = 'position:fixed;left:-99px;opacity:0;pointer-events:none'; tapEl.innerHTML = '<input type="checkbox" switch tabindex="-1">'; document.body.append(tapEl); } tapEl.click(); } catch {} }
export const choice = (act, list, cur) => `<div class="choice" role="radiogroup">${list.map(([v, l]) => `<button role="radio" aria-checked="${String(v) === String(cur)}" data-a="${act}:${v}">${l}</button>`).join('')}</div>`;

/** Delegated events: data-a="name:arg" for taps, data-i="name" for inputs. */
export function wire(el, on) {
  const act = (b, e) => { if (b.matches('.btn,.heart,.step button,[role=radio],[role=switch],[role=tab]')) buzz(); const [n, ...a] = b.dataset.a.split(':'); if (on[n]) { e.stopPropagation(); on[n](a.join(':'), b, e); } }; let held = null;
  el.addEventListener('pointerdown', (e) => { // a stepper that is held goes on by itself, faster after a while. Each step draws the page again, so the button is looked up by its name
    held = null; const b = e.target.closest('.step button'), name = b?.dataset.a; if (!b || e.button) return; let n = 0, t = 0, over = false;
    const step = () => { const x = $$('.step button', el).find((y) => y.dataset.a === name); if (!x || !el.isConnected) return off(); held = name; act(x, e); if (!over) t = setTimeout(step, ++n < 8 ? 140 : 90); }, moved = (m) => { if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) > 26) off(); };
    const off = () => { over = true; clearTimeout(t); for (const k of ENDS) removeEventListener(k, off); removeEventListener('pointermove', moved); };
    for (const k of ENDS) addEventListener(k, off); addEventListener('pointermove', moved); for (const k of ['touchend', 'touchcancel']) b.addEventListener(k, off); t = setTimeout(step, 450); // a finger's own events go to the button it came down on, even when that has left the page
  });
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || !el.contains(b) || b.dataset.dragged) return; if (held === b.dataset.a && e.detail) { held = null; return; } act(b, e); }); // the tap that ends a long press is not one more step
  el.addEventListener('input', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; if (b.type === 'range') b.style.setProperty('--v', (b.value - b.min) / (b.max - b.min) * 100 + '%'); on[b.dataset.i]?.(b.value, b, e); });
}
const ENDS = ['pointerup', 'pointercancel', 'blur', 'visibilitychange'];
let toastT = 0;
export function toast(msg, action) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action[0])}</button>` : ''}`; t.classList.add('on'); t.onclick = () => t.classList.remove('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), action ? 6000 : 2600);
  if (action) $('button', t).onclick = () => { t.classList.remove('on'); action[1](); };
}

/** Bottom sheet with drag-to-dismiss. render() → html; handlers get {close, redraw}. */
export function sheet({ render, on = {}, mount, tall = false, label = '', onClose }) {
  $('#toast').classList.remove('on'); // a message about what came before would lie over the new sheet's buttons
  const w = document.createElement('div'); w.className = 'sheet' + (tall ? ' tall' : ''); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', label);
  w.innerHTML = `<div class="veil"></div><div class="panel"><div class="grab"><i></i><button class="x" aria-label="Close">${icon('close', 22)}</button></div><div class="body"></div></div>`; const body = $('.body', w), panel = $('.panel', w), prev = document.activeElement; let closed = false;
  const api = { el: body, close() { if (closed) return; closed = true; w.classList.remove('on'); onClose?.(); prev?.focus?.({ preventScroll: true }); setTimeout(() => w.remove(), 420); document.removeEventListener('keydown', key); }, redraw() { const y = body.scrollTop; body.innerHTML = render(); mount?.(body, api); body.scrollTop = y; } };
  const key = (e) => { if (e.key === 'Escape') api.close(); if (e.key === 'Tab') { const f = $$('button,input,[tabindex="0"]', panel).filter((x) => x.offsetParent); if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); } } };
  document.addEventListener('keydown', key);
  wire(body, Object.fromEntries(Object.entries(on).map(([k, f]) => [k, (a, b, e) => f(a, api, b, e)]))); $('.veil', w).onclick = api.close; $('.x', w).onclick = api.close;
  let y0 = null, dy = 0, t0 = 0; const g = $('.grab', w);
  g.addEventListener('pointerdown', (e) => { if (e.target.closest('.x')) return; y0 = e.clientY; t0 = e.timeStamp; dy = 0; g.setPointerCapture(e.pointerId); panel.style.transition = 'none'; });
  g.addEventListener('pointermove', (e) => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); panel.style.transform = `translateY(${dy}px)`; });
  const up = (e) => { if (y0 === null) return; y0 = null; panel.style.transition = ''; panel.style.transform = ''; if (dy > 110 || dy > 24 && dy / Math.max(1, e.timeStamp - t0) > .6) api.close(); }; g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  // the content pulls the sheet down too, once it is scrolled to the top
  let tx = 0, ty = null, pull = false; body.addEventListener('touchstart', (e) => { ty = body.scrollTop <= 0 && e.touches.length === 1 && !e.target.closest('input,.layer,.ruler,.drag,.mixes,.fader') ? e.touches[0].clientY : null; tx = e.touches[0].clientX; pull = false; t0 = e.timeStamp; }, { passive: true });
  body.addEventListener('touchmove', (e) => { if (ty === null) return; const d = e.touches[0].clientY - ty; if (!pull) { if (d < -4 || Math.abs(e.touches[0].clientX - tx) > 14) { ty = null; return; } if (d < 7) return; pull = true; panel.style.transition = 'none'; } if (e.cancelable) e.preventDefault(); y0 = 0; dy = Math.max(0, d - 7); panel.style.transform = `translateY(${dy}px)`; }, { passive: false });
  for (const n of ['touchend', 'touchcancel']) body.addEventListener(n, (e) => { if (pull) up(e); ty = null; pull = false; });
  $('#sheets').append(w); api.redraw(); requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add('on'))); $('.x', w).focus({ preventScroll: true }); return api;
}
export const confirmSheet = (title, text, yes, act) => sheet({ label: title, render: () => `<h2>${title}</h2><p class="lead">${text}</p><button class="btn warn" data-a="yes">${yes}</button><button class="btn ghost" data-a="no">Keep it</button>`, on: { yes: (_, s) => { s.close(); act(); }, no: (_, s) => s.close() } });
export const nameSheet = (title, value, done) => sheet({ label: title, render: () => `<h2>${title}</h2><input class="field" maxlength="40" value="${esc(value)}" aria-label="Name" enterkeyhint="done"><button class="btn" data-a="ok">Save</button>`, mount: (b, api) => { const i = $('input', b); i.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) ok(api); }; }, on: { ok: (_, s) => ok(s) } });
const ok = (s) => { const v = $('input', s.el).value.trim(); if (!v) { $('input', s.el).focus(); return; } s.close(); pending?.(v); };
let pending = null; export const askName = (t, v, f) => { pending = f; nameSheet(t, v); };

/** One line about a session. Left empty, it takes the note away. */
export const NOTE = 140;
export function noteSheet(value, done) { const keep = (s) => { const v = $('input', s.el).value.trim().slice(0, NOTE).trim(); s.close(); done(v); }; return sheet({ label: 'Note', render: () => `<h2>A line about it</h2><p class="lead">For yourself, to read again in Activity.</p><input class="field" maxlength="${NOTE}" value="${esc(value)}" placeholder="What did you notice?" aria-label="Note" enterkeyhint="done" autocapitalize="sentences"><button class="btn" data-a="ok">Save</button>`, mount: (b, api) => { $('input', b).onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) keep(api); }; }, on: { ok: (_, s) => keep(s) } }); }
/** Drag to reorder: rows carry data-row, handles .drag. Arrow keys work on a focused handle. */
export function sortable(list, commit) {
  const rows = () => $$('[data-row]', list);
  list.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.drag'); if (!h) return; e.preventDefault(); const row = h.closest('[data-row]'), all = rows(), from = all.indexOf(row), tops = all.map((r) => r.offsetTop + r.offsetHeight / 2), H = row.offsetHeight, y0 = e.clientY, sc = list.closest('.body, .view'), s0 = sc?.scrollTop || 0; let to = from; h.setPointerCapture(e.pointerId); row.classList.add('lift');
    const move = (ev) => { if (sc) { const b = sc.getBoundingClientRect(); if (ev.clientY > b.bottom - 90) sc.scrollTop += 7; if (ev.clientY < b.top + 70) sc.scrollTop -= 7; } const d = ev.clientY - y0 + ((sc?.scrollTop || 0) - s0), mid = tops[from] + d; to = tops.filter((t, i) => i !== from && t < mid).length; row.style.transform = `translateY(${d}px) scale(1.015)`; all.forEach((r, i) => { if (i !== from) r.style.transform = i > from && i <= to ? `translateY(${-H}px)` : i < from && i >= to ? `translateY(${H}px)` : ''; }); };
    const end = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', end); h.removeEventListener('pointercancel', end); all.forEach((r) => { r.style.transform = ''; r.classList.remove('lift'); }); if (to !== from) commit(from, to); }; h.addEventListener('pointermove', move); h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
  });
  list.addEventListener('keydown', (e) => { const h = e.target.closest('.drag'); if (!h || !['ArrowUp', 'ArrowDown'].includes(e.key)) return; e.preventDefault(); const i = rows().indexOf(h.closest('[data-row]')), j = i + (e.key === 'ArrowUp' ? -1 : 1); if (j >= 0 && j < rows().length) { commit(i, j); $$('.drag', list)[j]?.focus(); } });
}
export const moveItem = (a, from, to) => { const [x] = a.splice(from, 1); a.splice(to, 0, x); };
