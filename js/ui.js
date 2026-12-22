import { icon } from './scenes.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clock = (s) => { s = Math.max(0, Math.ceil(s - 1e-3)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const mins = (s) => { const m = Math.max(1, Math.round(s / 60)); return `${m} min`; };
export const secs = (s) => s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s / 60} min`;

export const toggle = (act, on, label, note = '') => `<button class="row set" role="switch" aria-checked="${!!on}" data-a="${act}"><span><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span><i class="sw"></i></button>`;
export const stepper = (act, val, label, note = '') => `<div class="row set"><span><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span><span class="step"><button data-a="${act}:-1" aria-label="Less: ${label}">${icon('minus', 20)}</button><output>${val}</output><button data-a="${act}:1" aria-label="More: ${label}">${icon('plus', 20)}</button></span></div>`;
export const range = (act, val, label) => `<label class="row set"><span><b>${label}</b></span><input type="range" min="0" max="1" step=".01" value="${val}" data-i="${act}" style="--v:${val * 100}%"></label>`;
export const choice = (act, list, cur) => `<div class="choice" role="radiogroup">${list.map(([v, l]) => `<button role="radio" aria-checked="${String(v) === String(cur)}" data-a="${act}:${v}">${l}</button>`).join('')}</div>`;

/** Delegated events: data-a="name:arg" for taps, data-i="name" for inputs. */
export function wire(el, on) {
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || !el.contains(b) || b.dataset.dragged) return; const [n, ...a] = b.dataset.a.split(':'); if (on[n]) { e.stopPropagation(); on[n](a.join(':'), b, e); } });
  el.addEventListener('input', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; if (b.type === 'range') b.style.setProperty('--v', (b.value - b.min) / (b.max - b.min) * 100 + '%'); on[b.dataset.i]?.(b.value, b, e); });
}
let toastT = 0;
export function toast(msg, action) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action[0])}</button>` : ''}`; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), action ? 6000 : 2600);
  if (action) $('button', t).onclick = () => { t.classList.remove('on'); action[1](); };
}

/** Bottom sheet with drag-to-dismiss. render() → html; handlers get {close, redraw}. */
export function sheet({ render, on = {}, mount, tall = false, label = '', onClose }) {
  const w = document.createElement('div'); w.className = 'sheet' + (tall ? ' tall' : ''); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', label);
  w.innerHTML = `<div class="veil"></div><div class="panel"><div class="grab"><i></i><button class="x" aria-label="Close">${icon('close', 22)}</button></div><div class="body"></div></div>`; const body = $('.body', w), panel = $('.panel', w), prev = document.activeElement; let closed = false;
  const api = { el: body, close() { if (closed) return; closed = true; w.classList.remove('on'); onClose?.(); prev?.focus?.({ preventScroll: true }); setTimeout(() => w.remove(), 420); document.removeEventListener('keydown', key); }, redraw() { const y = body.scrollTop; body.innerHTML = render(); mount?.(body, api); body.scrollTop = y; } };
  const key = (e) => { if (e.key === 'Escape') api.close(); if (e.key === 'Tab') { const f = $$('button,input,[tabindex="0"]', panel).filter((x) => x.offsetParent); if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); } } };
  document.addEventListener('keydown', key);
  wire(body, Object.fromEntries(Object.entries(on).map(([k, f]) => [k, (a, b, e) => f(a, api, b, e)]))); $('.veil', w).onclick = api.close; $('.x', w).onclick = api.close;
  let y0 = null, dy = 0, t0 = 0; const g = $('.grab', w);
  g.addEventListener('pointerdown', (e) => { if (e.target.closest('.x')) return; y0 = e.clientY; t0 = e.timeStamp; dy = 0; g.setPointerCapture(e.pointerId); panel.style.transition = 'none'; });
  g.addEventListener('pointermove', (e) => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); panel.style.transform = `translateY(${dy}px)`; });
  const up = (e) => { if (y0 === null) return; y0 = null; panel.style.transition = ''; panel.style.transform = ''; if (dy > 110 || dy / Math.max(1, e.timeStamp - t0) > .6) api.close(); }; g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  $('#sheets').append(w); api.redraw(); requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add('on'))); $('.x', w).focus({ preventScroll: true }); return api;
}
export const confirmSheet = (title, text, yes, act) => sheet({ label: title, render: () => `<h2>${title}</h2><p class="lead">${text}</p><button class="btn warn" data-a="yes">${yes}</button><button class="btn ghost" data-a="no">Keep it</button>`, on: { yes: (_, s) => { s.close(); act(); }, no: (_, s) => s.close() } });
export const nameSheet = (title, value, done) => sheet({ label: title, render: () => `<h2>${title}</h2><input class="field" maxlength="40" value="${esc(value)}" aria-label="Name" enterkeyhint="done"><button class="btn" data-a="ok">Save</button>`, mount: (b, api) => { const i = $('input', b); i.onkeydown = (e) => { if (e.key === 'Enter') ok(api); }; }, on: { ok: (_, s) => ok(s) } });
const ok = (s) => { const v = $('input', s.el).value.trim(); if (!v) { $('input', s.el).focus(); return; } s.close(); pending?.(v); };
let pending = null; export const askName = (t, v, f) => { pending = f; nameSheet(t, v); };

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
