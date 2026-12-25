// The sleep timer. There is one for the whole app: set by hand on the Sound screen, or by a session that leaves its sound to fade.
import * as A from './audio.js';
import { note } from './diary.js';
let from = 0, ends = 0, mins = 0, own = false; // own: a session set it, and may move it or take it back
const tell = () => dispatchEvent(new Event('still:mix')), put = (sec, m, session) => { from = Date.now(); ends = from + sec * 1000; mins = m; own = session; };
export const left = () => ends ? Math.max(0, (ends - Date.now()) / 1000) : 0;
/** The minutes chosen by hand, 0 when there are none. */
export const chosen = () => ends && !own ? mins : 0;
/** Set by a session, which has not taken it back. */
export const bySession = () => !!ends && own;
/** For the lock screen: how long the timer is, and how much of it has gone. */
export const span = () => ends ? { duration: (ends - from) / 1000, position: Math.min(ends - from, Date.now() - from) / 1000 } : null;
export function set(m) { A.unlock(); if (m) { put(m * 60, m, false); A.sleepIn(m * 60); } else { ends = 0; A.sleepOff(); } tell(); }
/** The sound stays as it is for `sec` seconds, then fades away over `m` minutes. A timer set by hand is left alone. */
export function after(sec, m) { if (ends && !own) return; const fade = Math.max(12, m * 60); put(sec + fade, m, true); A.sleepIn(sec + fade, fade); }
/** Another mix, chosen while the sound a session left is fading, would begin half gone. It gets the whole fade from here. */
export const again = () => { if (ends && own) mins ? after(0, mins) : takeBack(); };
/** Undoes `after`, and says if there was anything to undo. `wait`: the sound is being stopped and needs that many seconds to go. */
export function takeBack(wait = 0) { if (!ends || !own) return false; ends = 0; A.sleepOff(wait); return true; }
setInterval(() => { if (!ends || Date.now() < ends) return; note(`sound faded out, ${Math.round((Date.now() - ends) / 1000)} s after it was due`); ends = 0; if (A.playing()) A.stopMix(.5); A.sleepOff(2); tell(); dispatchEvent(new Event('still:quiet')); }, 1000);
