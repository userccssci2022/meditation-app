// Meditations (their words are in scripts.js), breathing patterns, sounds and ready-made sessions.
export const MEDITATIONS = {
  mindful: { name: 'Mindfulness', line: 'The breath, listening, or counting', scene: 'pond', about: 'A plain sitting practice. Notice the breath, notice when the mind wanders, and come back.' },
  body: { name: 'Body scan', line: 'Travel slowly through the body', scene: 'hills', about: 'Move attention through the body, one area at a time. Good lying down or sitting.' },
  morning: { name: 'Morning light', line: 'Wake up without rushing', scene: 'morning', about: 'A clear, upright sitting to set the tone for the day.' },
  evening: { name: 'Evening quiet', line: 'Put the day down', scene: 'night', sleep: true, about: 'A slow, heavy practice for the end of the day. No bell at the end, so you can drift off.' },
  stress: { name: 'Stress release', line: 'Unclench, one breath at a time', scene: 'reeds', about: 'Tension and release, grounding, and long breaths out. Useful when the day has wound you up.' },
  kindness: { name: 'Loving-kindness', line: 'Good wishes, for others and for you', scene: 'evening', about: 'Quiet good wishes, for someone dear, for yourself, and for everyone else.' },
  walk: { name: 'Walking', line: 'Slow steps, there and back', scene: 'day', walk: true, ready: 'Find a clear path, ten steps or longer. You can lock the phone and put it in a pocket.', about: 'Slow steps on a short path, eyes open. Lock the phone, pocket it, and follow the voice.' },
  silent: { name: 'Silent sitting', line: 'Only the bell, and the room', scene: 'stone', about: 'No words, only bells. The options also let you sit with no set end.' },
  panic: { name: 'Riding out panic', now: 'Panicky', line: 'Feet on the floor, a long breath out', scene: 'pond', hidden: true, min: 4, mix: { stream: .25, brown: .15 }, ready: 'Stay where you are. Feel your feet on the floor.', about: '' },
  anger: { name: 'Cooling down', now: 'Angry', line: 'Before you say or send anything', scene: 'reeds', hidden: true, min: 4, mix: { rain: .35, brown: .15 }, ready: 'You do not have to answer anyone yet.', about: '' },
  awake: { name: 'Awake at night', now: 'Can’t sleep', line: 'Company in the dark, and no bell', scene: 'night', sleep: true, hidden: true, min: 10, mix: { rain: .25, brown: .25 }, ready: 'Put the phone down. The rest is spoken.', about: '' },
  rest: { name: 'Relaxation', line: 'Lie back and let go', scene: 'night', hidden: true, about: 'A short rest to finish.' }
};

/** Short help for a hard moment: a tap on Today starts it, with its own length and sound. */
export const NOW = Object.keys(MEDITATIONS).filter((k) => MEDITATIONS[k].now);
export const OPEN = 180; // minutes that a sitting with no set end may last, so that one that was forgotten does end

// phases: [kind, seconds, fullness at the end 0..1]. paces: what a pattern slows down to, one after another
const tide = ([i, o]) => [['in', i, 1], ['out', o, 0]];
export const PATTERNS = {
  gentle: { name: 'Gentle pace', line: 'In 4, out 6', about: 'About six breaths a minute. An easy place to start.', ph: [['in', 4, 1], ['out', 6, 0]] },
  extended: { name: 'Extended exhale', line: 'In 4, out 8', about: 'A long, unforced breath out. Shorten it if you run out of air.', ph: [['in', 4, 1], ['out', 8, 0]] },
  equal: { name: 'Equal breath', line: 'In 5, out 5', about: 'The same length in and out. Even and steady.', ph: [['in', 5, 1], ['out', 5, 0]] },
  box: { name: 'Box breath', line: 'In 4, hold 4, out 4, hold 4', about: 'Four equal sides. Keep the holds soft, and skip them if they feel like strain.', ph: [['in', 4, 1], ['hold', 4, 1], ['out', 4, 0], ['rest', 4, 0]] },
  ebb: { name: 'Ebbing tide', line: 'In 4, out 6, then slower', about: 'Starts at six breaths a minute and slows, little by little, to three. The last breaths are in 8, out 12.', ph: tide([4, 6]), paces: [[5, 8], [6, 9], [7, 11], [8, 12]].map(tide) },
  slow: { name: 'Slow tide', line: 'In 6, out 9', about: 'Four breaths a minute. For when the gentle pace feels quick.', ph: [['in', 6, 1], ['out', 9, 0]] },
  deep: { name: 'Deep tide', line: 'In 8, out 12', about: 'Three breaths a minute. Only if slower breathing is already comfortable.', ph: [['in', 8, 1], ['out', 12, 0]] },
  long: { name: 'Long tide', line: 'In 10, out 15', about: 'The slowest pattern here, for practised breathers.', ph: [['in', 10, 1], ['out', 15, 0]] },
  sigh: { name: 'Double inhale', line: 'In, a little more, long out 6', about: 'Two short breaths in through the nose and one long breath out.', ph: [['in', 1.5, .72], ['sip', 1.5, 1], ['out', 6, 0]] }
};
export const customPhases = (c) => [['in', c.i, 1], ['hold', c.h1, 1], ['out', c.o, 0], ['rest', c.h2, 0]].filter((p) => p[1] > 0);

// id, name, description, short name for the mixer
export const SOUNDS = [
  ['rain', 'Rain', 'Soft rain on open ground', 'Rain'], ['ocean', 'Ocean waves', 'Slow swell breaking on a rocky shore', 'Waves'], ['stream', 'Mountain stream', 'A brook over stones', 'Stream'], ['thunder', 'Distant thunder', 'Far off, minutes apart', 'Thunder'],
  ['forest', 'Forest', 'Birdsong between the trees', 'Forest'], ['wind', 'Wind', 'Wind through cottonwoods', 'Wind'], ['night', 'Summer night', 'Crickets across a field', 'Night'], ['fire', 'Fireplace', 'Low flame and small cracks', 'Fire'],
  ['garden', 'Japanese garden', 'Water spout, dripping basin, bamboo', 'Garden'], ['bowls', 'Singing bowls', 'Struck now and then, never on a beat', 'Bowls'], ['pads', 'Atmospheric pads', 'Slow chords that drift', 'Pads'], ['brown', 'Brown noise', 'Deep and even', 'Brown'], ['pink', 'Pink noise', 'Balanced, like distant rain', 'Pink']
];
export const MIXES = [
  { id: 'm-rain', name: 'Rain at the window', layers: { rain: .6, brown: .22 } },
  { id: 'm-shore', name: 'Evening shore', layers: { ocean: .6, pads: .25 } },
  { id: 'm-garden', name: 'Temple garden', layers: { garden: .6, bowls: .35, wind: .15 } },
  { id: 'm-storm', name: 'Storm passing', layers: { rain: .5, thunder: .55, wind: .25 } },
  { id: 'm-field', name: 'Summer field', layers: { night: .5, wind: .2, pads: .15 } },
  { id: 'm-cabin', name: 'Cabin', layers: { fire: .6, wind: .3 } },
  { id: 'm-valley', name: 'Valley morning', layers: { forest: .5, stream: .4 } }
];

// Ready-made combined sessions. Minutes per stage.
export const FLOWS = [
  { id: 'f-morning', name: 'Slow start', line: 'Wake the body, then the mind', scene: 'morning', mix: { forest: .4, stream: .25 }, stages: [{ t: 'stretch', min: 6, routine: 'morning' }, { t: 'breath', min: 2, pattern: 'equal' }, { t: 'sit', min: 5, kind: 'morning' }] },
  { id: 'f-midday', name: 'Desk to calm', line: 'A pause in the middle of things', scene: 'reeds', mix: { rain: .35, pads: .2 }, stages: [{ t: 'stretch', min: 5, routine: 'desk' }, { t: 'breath', min: 3, pattern: 'gentle' }] },
  { id: 'f-evening', name: 'The long exhale', line: 'Stretch, breathe, sit, rest', scene: 'evening', mix: { ocean: .4, pads: .22 }, stages: [{ t: 'stretch', min: 8, routine: 'full' }, { t: 'breath', min: 3, pattern: 'extended' }, { t: 'sit', min: 10, kind: 'mindful' }, { t: 'rest', min: 2 }] },
  { id: 'f-night', name: 'Before bed', line: 'Close to the floor, close to sleep', scene: 'night', sleep: true, mix: { rain: .35, brown: .2 }, stages: [{ t: 'stretch', min: 8, routine: 'sleep' }, { t: 'breath', min: 3, pattern: 'gentle' }, { t: 'sit', min: 5, kind: 'evening' }] }
];

export const PHRASES = {
  right: 'Right side.', left: 'Left side.', switch: 'Now the other side.', release: 'And gently release.', easy: 'Ease in slowly.', softly: 'Keep breathing softly.', less: 'A mild stretch is enough.',
  toStretch: 'Now, some gentle stretching.', toBreath: 'Now, let us breathe together.', toSit: 'Now, find your seat, and settle.', toWalk: 'Now, stand up, and find a little room to walk.', toRest: 'Now, lie back, and rest.',
  begin: 'Let us begin.', done: 'Your session is complete. Take your time.', in: 'Breathe in.', out: 'Breathe out.', hold: 'Hold softly.', sip: 'A little more.', restb: 'Rest.', follow: 'Follow the shape. Breathe only as deeply as is comfortable.', settle: 'Settle in.', sample: 'Let your shoulders soften, and your breath slow down.'
};
