// A short diary of what the phone did with the sound and the screen, to describe a fault that only happens on a real phone.
// It stays on this device. About STILL copies it when asked.
const KEY = 'still.diary', MOST = 250; let lines = [], due = 0, ver = ''; try { const l = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(l)) lines = l; } catch {}
const write = () => { clearTimeout(due); due = 0; try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch {} };
export function note(what) { lines.push([Date.now(), what]); if (lines.length > MOST) lines.splice(0, lines.length - MOST); if (document.hidden) write(); else due ||= setTimeout(write, 2000); }
export function clear() { lines = []; write(); }
/** The version in use on this phone, read from the name of its offline copy. A newer one that waits to be taken comes after it. */
export const version = async () => { try { ver = (await caches.keys()).map((k) => k.match(/^still-shell-v(.+)/)?.[1]).find(Boolean) || ''; } catch {} return ver; };
const at = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
/** The screen and the room that the phone gives the app. On the Home Screen also what js/fill.js goes by. */
const room = () => { const r = document.documentElement, app = r.dataset.app; return `${innerWidth} × ${innerHeight} of ${screen.width} × ${screen.height}, ${app || matchMedia('(display-mode: standalone)').matches ? 'Home Screen' : 'in the browser'}${app ? ` (${app}, outer ${outerHeight}, seen ${Math.round(visualViewport.height)}, root ${r.clientHeight}, page ${document.scrollingElement.scrollHeight}, top ${parseFloat(getComputedStyle(r).getPropertyValue('--st')) || 0})` : ''}`; };
/** Everything as text. `more`: lines to put above the diary. */
export const text = (more = []) => ['STILL, ' + (ver ? 'version ' + ver : 'not saved for offline use'), navigator.userAgent, room(), ...more, '', ...lines.map(([t, x]) => `${at(t)}  ${x}`)].join('\n');
/** Notes when the page goes away and comes back, whether the sound went on meanwhile, and faults. `sound`: () → {state, time}. */
export function start(sound) {
  let gone = null; const is = (s) => 'sound ' + (s.state || 'not started'); note('opened'); version();
  document.addEventListener('visibilitychange', () => { const s = sound(); if (document.hidden) { gone = [Date.now(), s.time]; note('screen away, ' + is(s)); } else if (gone) { note(`screen back after ${Math.round((Date.now() - gone[0]) / 1000)} s, ${is(s)}${s.state ? `, ran ${Math.round(s.time - gone[1])} s` : ''}`); gone = null; } });
  addEventListener('error', (e) => note(`fault: ${e.message} ${(e.filename || '').split('/').pop()}:${e.lineno || ''}`)); addEventListener('unhandledrejection', (e) => note(`fault: ${e.reason?.message || e.reason}`));
}
