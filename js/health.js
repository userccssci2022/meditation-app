// Sessions in Apple Health. A web app cannot write there, but a shortcut can: STILL hands it two lines of text, when the session began and when it ended.
export const SHORTCUT = 'STILL to Health';
const CALM = ['breath', 'sit', 'rest'], two = (n) => String(n).padStart(2, '0');
/** 24-hour local time without a zone, which Shortcuts reads the same way whatever the phone's language or clock. */
const stamp = (t) => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; };
/** Seconds of a history entry that are mindful minutes: breathing, sitting and resting. Stretching is not. */
export const calmSec = (h) => CALM.reduce((a, k) => a + (h.by?.[k] || 0), 0);
export const counts = (h) => !!h && calmSec(h) >= 60;
/** What the shortcut is given. Pauses are left out and the calm part comes last, so the time is counted back from the end. */
export const lines = (h) => `${stamp(h.t - calmSec(h) * 1000)}\n${stamp(h.t)}`;
export const link = (h) => `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT)}&input=text&text=${encodeURIComponent(lines(h))}`;
