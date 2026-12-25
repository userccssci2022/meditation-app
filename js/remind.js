// A practice reminder as a repeating calendar event. A web app cannot ring by itself without a server, but the phone's calendar can.
export const DAYS = [['all', 'Every day', 'every day'], ['work', 'Weekdays', 'every weekday'], ['end', 'Weekends', 'every weekend']];
const ON = { all: [0, 1, 2, 3, 4, 5, 6], work: [1, 2, 3, 4, 5], end: [6, 0] }, BY = { work: 'MO,TU,WE,TH,FR', end: 'SA,SU' };
const two = (n) => String(n).padStart(2, '0'), local = (d) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T${two(d.getHours())}${two(d.getMinutes())}00`;
export const isTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
/** The next moment the reminder is due, strictly after `now`. */
export function firstTime(time, days, now = Date.now()) { const [h, m] = time.split(':').map(Number), d = new Date(now); d.setHours(h, m, 0, 0); while (d.getTime() <= now || !ON[days].includes(d.getDay())) { d.setDate(d.getDate() + 1); d.setHours(h, m, 0, 0); } return d; }
/** Times carry no zone, so the reminder stays at the same hour when you travel or the clocks change. */
export function calendarFile(time, days, now = Date.now()) {
  const a = firstTime(time, days, now), b = new Date(a.getTime() + 10 * 60000), stamp = new Date(now).toISOString().replace(/[-:]|\.\d+/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//STILL//Practice reminder//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', 'UID:practice-reminder@still', `SEQUENCE:${Math.floor(now / 60000)}`, `DTSTAMP:${stamp}`, `DTSTART:${local(a)}`, `DTEND:${local(b)}`, `RRULE:${BY[days] ? `FREQ=WEEKLY;BYDAY=${BY[days]}` : 'FREQ=DAILY'}`, 'SUMMARY:A quiet moment with STILL', 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:A quiet moment with STILL', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
