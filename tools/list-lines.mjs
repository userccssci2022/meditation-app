// Prints every line the app can speak as JSON {hash: {text, sit}}; input for build-voice.py. sit = a meditation line, which gets longer pauses.
import { EXERCISES } from '../js/data/exercises.js';
import { SCRIPTS } from '../js/data/scripts.js';
import { PHRASES } from '../js/data/sessions.js';
import { hash } from '../js/hash.js';
const t = new Map(Object.values(PHRASES).map((s) => [s, false]));
for (const e of EXERCISES) for (const s of [e.name + '.', e.say, e.breath]) t.set(s, false);
for (const m of Object.values(SCRIPTS).flat()) for (const s of [...m.open, ...m.close].map((l) => l[1]).concat(m.mid.map((l) => l[2]))) t.set(s, true);
console.log(JSON.stringify(Object.fromEntries([...t].map(([s, sit]) => [hash(s), { text: s, sit }])), null, 1));
