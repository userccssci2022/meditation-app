// Prints every line the app can speak as JSON {hash: text}; input for build-voice.py
import { EXERCISES } from '../js/data/exercises.js';
import { MEDITATIONS, PHRASES } from '../js/data/sessions.js';
import { hash } from '../js/hash.js';
const t = new Set(Object.values(PHRASES));
for (const e of EXERCISES) { t.add(e.name + '.'); t.add(e.say); t.add(e.breath); }
for (const m of Object.values(MEDITATIONS)) { m.open.concat(m.close).forEach((l) => t.add(l[1])); m.mid.forEach((l) => t.add(l[2])); }
console.log(JSON.stringify(Object.fromEntries([...t].map((s) => [hash(s), s])), null, 1));
