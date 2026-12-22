// Guided scripts, breathing patterns, sounds and ready-made sessions.
// Scripts: open = spoken one after another at the start; mid = [priority, position 0..1, text]; close = spoken before the end.
// Priority 1 lines are kept in the shortest sittings, 2 from 5 min, 3 from 10 min, 4 from 15 min.
export const MEDITATIONS = {
  mindful: { name: 'Mindfulness', line: 'Rest attention on the breath', scene: 'pond', about: 'A plain sitting practice. Notice the breath, notice when the mind wanders, and come back.',
    open: [[1, 'Find a position that feels steady and comfortable.'], [1, 'Let your eyes close, or rest your gaze softly on the floor.'], [2, 'Let your hands be still, and your shoulders come down.'], [3, 'There is nothing to achieve here. You are simply spending some time with yourself.']],
    mid: [[1, .06, 'Notice that you are breathing. There is no need to change it.'], [2, .14, 'Find the place where the breath is easiest to feel. The nose, the chest, or the belly.'], [1, .24, 'Rest your attention there, one breath at a time.'], [3, .33, 'Follow one breath all the way in, and all the way out.'], [1, .44, 'When the mind wanders, that is not a mistake. Notice it, and come back.'], [4, .52, 'If it helps, quietly note where the mind went. Planning. Remembering. Then return.'], [2, .6, 'See if you can feel the small pause at the end of the breath.'], [3, .68, 'Let sounds come and go in the background.'], [2, .77, 'Begin again, with this breath.'], [4, .86, 'Notice how the body feels now. Nothing to fix.']],
    close: [[2, 'Widen your attention to the whole body, sitting here.'], [1, 'Begin to notice the room around you.'], [1, 'When you are ready, gently open your eyes.']] },
  body: { name: 'Body scan', line: 'Travel slowly from feet to crown', scene: 'hills', about: 'Move attention through the body, one area at a time. Good lying down or sitting.',
    open: [[1, 'Lie down, or sit in a way that lets your body feel supported.'], [1, 'Let your eyes close, and feel the places where your body meets the ground.'], [3, 'We will move slowly through the body. You only need to notice what is there.']],
    mid: [[1, .05, 'Bring your attention to your feet. The soles, the toes, the heels.'], [2, .14, 'Move up through your ankles and your lower legs. Notice warmth, or coolness, or nothing at all.'], [2, .23, 'Feel your knees, and the full weight of your thighs.'], [1, .32, 'Let your attention rest in your hips and pelvis. Let them be heavy.'], [3, .4, 'Notice your lower back. If there is tension, let the breath move around it.'], [1, .48, 'Feel your belly rise and fall.'], [2, .56, 'Move into your chest, and the space around your heart.'], [2, .64, 'Notice your hands. Each finger. Your palms.'], [3, .7, 'Travel up through your arms, and into your shoulders. Let them soften.'], [1, .77, 'Feel your neck and your jaw. Let the teeth part slightly.'], [2, .84, 'Soften around your eyes. Smooth the forehead.'], [4, .89, 'Rest your attention at the very top of your head.']],
    close: [[1, 'Now feel the whole body at once, breathing.'], [1, 'Gently move your fingers and your toes.'], [2, 'Take your time coming back.']] },
  morning: { name: 'Morning light', line: 'Wake up without rushing', scene: 'morning', about: 'A clear, upright sitting to set the tone for the day.',
    open: [[1, 'Good morning. Sit up in a way that feels awake, and at ease.'], [1, 'Take a slow breath in, and let it go.'], [2, 'Notice the light in the room, even through closed eyes.']],
    mid: [[1, .07, 'Feel how your body is this morning. Rested, or tired. Either is fine.'], [3, .16, 'Grow a little taller through the spine, without effort.'], [1, .25, 'Let each breath in be fresh. Let each breath out be easy.'], [2, .36, 'The day may already be calling. For now, let it wait.'], [3, .45, 'Come back to the feeling of breathing.'], [1, .54, 'Think of one thing you are looking forward to today, however small.'], [2, .64, 'Let that feeling settle somewhere in the body.'], [1, .74, 'Now choose one quality to carry with you. Patience, perhaps. Or steadiness.'], [4, .84, 'Picture one ordinary moment today, and see yourself meeting it with that quality.']],
    close: [[2, 'Let the breath become a little deeper.'], [1, 'Stretch in any way that feels good.'], [1, 'Open your eyes, and begin your day.']] },
  evening: { name: 'Evening quiet', line: 'Put the day down', scene: 'night', about: 'A slow, heavy practice for the end of the day.',
    open: [[1, 'The day is done. Let yourself arrive here.'], [1, 'Lie down or lean back, and close your eyes.'], [2, 'Let your breath out slowly, as if setting down something heavy.']],
    mid: [[1, .07, 'Feel the weight of your body, and let the ground take it.'], [2, .16, 'Let your forehead smooth. Let your jaw loosen.'], [1, .26, 'Look back over your day, gently, like turning the pages of a book.'], [3, .36, 'Notice one moment that went well. Let it stay for a breath or two.'], [2, .45, 'Notice anything unfinished. It can rest until tomorrow.'], [1, .55, 'Let each breath out be a little longer than the breath in.'], [3, .65, 'Your hands are heavy. Your legs are heavy.'], [2, .75, 'There is nowhere to be, and nothing to do.'], [4, .85, 'Let the breath grow quiet by itself.']],
    close: [[1, 'Stay here as long as you like.'], [1, 'If you are going to sleep, simply let the sound carry you.']] },
  stress: { name: 'Stress release', line: 'Unclench, one breath at a time', scene: 'reeds', about: 'Short tension-and-release cues with long breaths out. Useful when the day has wound you up.',
    open: [[1, 'Pause here. You do not need to solve anything for the next few minutes.'], [1, 'Feel both feet, or the surface beneath you. You are supported.'], [2, 'Take a breath in through the nose, and a slow breath out through the mouth.']],
    mid: [[1, .06, 'Notice where the tension is sitting. Shoulders, jaw, stomach, hands.'], [1, .15, 'Lift your shoulders toward your ears. Hold for a moment. And let them drop.'], [2, .24, 'Close your hands into soft fists. Then open them, and feel the difference.'], [1, .34, 'Breathe in gently. Breathe out as though through a straw.'], [3, .43, 'If a worry comes up, name it quietly, and let it stand to one side.'], [2, .52, 'Feel the breath move low in the belly.'], [1, .62, 'Ask yourself what is needed right now. Only right now.'], [4, .7, 'You can care about something, without carrying it in your body.'], [2, .79, 'Let your face be soft. Let your belly be soft.'], [3, .87, 'Notice any place that feels a little easier than before.']],
    close: [[2, 'Take one more long breath out.'], [1, 'Carry this slower pace into whatever comes next.'], [1, 'When you are ready, open your eyes.']] },
  silent: { name: 'Silent sitting', line: 'Only the bell, and the room', scene: 'stone', about: 'No words. A bell to begin, a bell to end, and interval bells if you want them.', open: [], mid: [], close: [] },
  rest: { name: 'Relaxation', line: 'Lie back and let go', scene: 'night', hidden: true, about: 'A short rest to finish.',
    open: [[1, 'Lie back, or lean into whatever is supporting you.'], [2, 'Let your arms and legs be heavy.']],
    mid: [[1, .2, 'There is nothing left to do.'], [1, .5, 'Let the ground hold you.'], [3, .75, 'Rest here, just as you are.']],
    close: [[1, 'Slowly, when you are ready, begin to move again.']] }
};

// phases: [kind, seconds, fullness at the end 0..1]
export const PATTERNS = {
  gentle: { name: 'Gentle pace', line: 'In 4, out 6', about: 'About six breaths a minute. An easy place to start.', ph: [['in', 4, 1], ['out', 6, 0]] },
  extended: { name: 'Extended exhale', line: 'In 4, out 8', about: 'A long, unforced breath out. Shorten it if you run out of air.', ph: [['in', 4, 1], ['out', 8, 0]] },
  equal: { name: 'Equal breath', line: 'In 5, out 5', about: 'The same length in and out. Even and steady.', ph: [['in', 5, 1], ['out', 5, 0]] },
  box: { name: 'Box breath', line: 'In 4, hold 4, out 4, hold 4', about: 'Four equal sides. Keep the holds soft, and skip them if they feel like strain.', ph: [['in', 4, 1], ['hold', 4, 1], ['out', 4, 0], ['rest', 4, 0]] },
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
  { id: 'f-night', name: 'Before bed', line: 'Close to the floor, close to sleep', scene: 'night', mix: { rain: .35, brown: .2 }, stages: [{ t: 'stretch', min: 8, routine: 'sleep' }, { t: 'breath', min: 3, pattern: 'gentle' }, { t: 'sit', min: 5, kind: 'evening' }] }
];

export const PHRASES = {
  right: 'Right side.', left: 'Left side.', switch: 'Now the other side.', release: 'And gently release.', easy: 'Ease in slowly.', softly: 'Keep breathing softly.', less: 'A mild stretch is enough.',
  toStretch: 'Now, some gentle stretching.', toBreath: 'Now, let us breathe together.', toSit: 'Now, find your seat, and settle.', toRest: 'Now, lie back, and rest.',
  begin: 'Let us begin.', done: 'Your session is complete. Take your time.', in: 'Breathe in.', out: 'Breathe out.', hold: 'Hold softly.', sip: 'A little more.', restb: 'Rest.', follow: 'Follow the shape. Breathe only as deeply as is comfortable.', settle: 'Settle in.', sample: 'Let your shoulders soften, and your breath slow down.'
};
