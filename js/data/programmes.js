// Optional courses of a few days or weeks. Each day has its own session and one short thing to know. A missed day simply waits.
// A day: [title, teaching point, ...stages]. Stretches name their moves; the holds are fitted to the minutes.
const st = (min, ...ex) => ({ t: 'stretch', min, ex }), br = (min, pattern = 'gentle') => ({ t: 'breath', min, pattern }), si = (min, kind, turn) => ({ t: 'sit', min, kind, turn }), quiet = (min, bell = 0) => ({ t: 'sit', min, kind: 'silent', bell }), re = (min) => ({ t: 'rest', min });
export const PROGRAMMES = [
  { id: 'learn', name: 'Learning to sit', line: 'Meditation from the beginning', scene: 'pond', mix: { stream: .3, pads: .15 },
    about: 'From three minutes to twelve. You try each way of paying attention once or twice, then choose the one that suits you.',
    days: [
      ['Three minutes', 'Any position will do, as long as you can stay in it without effort. A chair is as good as a cushion.', si(3, 'mindful', 0)],
      ['A place to rest', 'The breath can be felt in the nose, the chest or the belly. Pick whichever is clearest for you, and use the same one each time.', si(5, 'mindful', 0)],
      ['Coming back', 'Your mind will wander. Noticing that it has is the exercise, in the way that lifting is the exercise with a weight.', br(2), si(5, 'mindful', 0)],
      ['Listening', 'You can rest attention on sound instead of breath. Some people find it easier, because sounds arrive by themselves.', si(6, 'mindful', 1)],
      ['Counting', 'Counting to five gives a busy mind a small job. If you find yourself at twelve, you have noticed something. Start again at one.', si(6, 'mindful', 2)],
      ['The body first', 'A stiff body makes a restless sitting. A few minutes of movement beforehand is a fair trade.', st(3, 'shoulder-rolls', 'cat-cow', 'hip-circles', 'child'), si(6, 'mindful', 1)],
      ['Feet to crown', 'In a body scan you only notice. Feeling nothing in a place is a perfectly good answer.', si(8, 'body', 0)],
      ['Halfway', 'There is no such thing as a bad sitting. A noisy one still counts, and is often the one that teaches you something.', br(2), si(8, 'mindful', 2)],
      ['When something is on your mind', 'You do not have to push a worry away. Giving it a short name is often enough to loosen it.', si(8, 'stress', 2)],
      ['Ten minutes', 'If your legs go numb or something hurts, move. Do it slowly, notice the moving, and settle again.', si(10, 'mindful', 0)],
      ['Weight and touch', 'Sensation is always happening now, which makes it a dependable thing to come back to.', si(10, 'body', 2)],
      ['Less to follow', 'Today a bell takes the place of the voice. When you hear it, check where your attention is.', br(2), quiet(8, 2)],
      ['Your own way', 'Breath, sound, counting or the body. Use the one you liked best, without anyone telling you how.', quiet(10, 5)],
      ['A habit', 'Same place, same time, and short enough that you never argue with it. That is most of what keeps a practice going.', si(12, 'mindful', 1)]
    ] },
  { id: 'hips', name: 'Easier hips and hamstrings', line: 'Three weeks of patient stretching', scene: 'hills', mix: { forest: .35, wind: .15 },
    about: 'Three weeks, from about seven minutes to fourteen, with a light day every fourth session or so. Stay at a mild stretch throughout. Range comes from coming back often, not from pushing.',
    days: [
      ['Where you are', 'Notice how far each side goes today, and leave it at that. Left and right are rarely the same.', st(7, 'hip-circles', 'adductor-rock', 'half-split', 'figure-four', 'butterfly', 'legs-wall')],
      ['Warm first', 'Muscles stretch more comfortably when they are warm. After a walk or a shower is a good time.', st(7, 'march', 'leg-swings', 'lunge-reach', 'half-split', 'ham-strap')],
      ['Three out of ten', 'Aim for a stretch you would call three out of ten. If you hold your breath or grit your teeth, ease off.', st(8, 'cat-cow', 'hip-circles', 'hip-flexor', 'half-split', 'butterfly', 'head-to-knee')],
      ['Light day', 'Rest days are when the body adapts. This one is on the floor, and slow.', st(6, 'pelvic-tilt', 'cat-cow', 'knee-chest', 'happy-baby', 'legs-wall'), br(2)],
      ['Hinge at the hips', 'For the hamstrings, tip forward from the hips with a long back. Rounding down moves the stretch into the spine.', st(8, 'march', 'roll-down', 'leg-swings', 'half-split', 'down-dog', 'ham-strap')],
      ['Front of the hip', 'Tuck your tailbone slightly under before you lean into a lunge. The stretch arrives sooner, and your back stays out of it.', st(8, 'hip-circles', 'bridge', 'hip-flexor', 'lunge-reach', 'quad-stand', 'child')],
      ['One week', 'You may not see a change yet. It usually feels easier before it looks any different.', st(8, 'adductor-rock', 'lunge-reach', 'half-split', 'figure-four', 'butterfly', 'legs-wall')],
      ['A little longer', 'The holds grow this week. If a hold feels long, soften it and keep breathing.', st(9, 'hip-circles', 'side-lunge', 'hip-flexor', 'half-split', 'head-to-knee', 'happy-baby')],
      ['Breathing out', 'Let the breath out be slow, and allow the stretch to settle while it leaves. There is no need to push further.', st(9, 'cat-cow', 'adductor-rock', 'half-split', 'butterfly', 'ham-strap', 'supine-twist', 'child')],
      ['Outer hip', 'In figure four, keep the foot gently flexed. If you feel it in the knee, make the shape smaller.', st(9, 'leg-swings', 'hip-circles', 'chair-four', 'outer-hip', 'figure-four', 'supine-twist')],
      ['Light day', 'Move as though through warm water today.', st(7, 'cat-cow', 'child', 'happy-baby', 'supine-twist', 'legs-wall'), br(3)],
      ['Bent knees are fine', 'A slightly bent knee takes the pull off the back of the joint and puts it in the muscle, where you want it.', st(10, 'march', 'roll-down', 'leg-swings', 'half-split', 'down-dog', 'head-to-knee', 'ham-strap')],
      ['Side to side', 'Hips move in every direction, though most days they only go forward and back.', st(10, 'hip-circles', 'side-lunge', 'adductor-rock', 'lunge-reach', 'butterfly', 'outer-hip', 'happy-baby', 'supine-twist')],
      ['Two weeks', 'Think back to the first day. What do you notice on the stairs, or tying your shoes?', st(10, 'march', 'leg-swings', 'lunge-reach', 'half-split', 'figure-four', 'butterfly', 'legs-wall')],
      ['Joining up', 'This week the pieces come together. Move between shapes as slowly as you hold them.', st(11, 'cat-cow', 'hip-circles', 'hip-flexor', 'half-split', 'down-dog', 'figure-four', 'ham-strap', 'child')],
      ['The tighter side', 'If one side is stiffer, give it no more force than the other, only more patience.', st(11, 'leg-swings', 'side-lunge', 'hip-flexor', 'outer-hip', 'head-to-knee', 'figure-four', 'happy-baby')],
      ['Light day', 'Supported and quiet. Let the wall do the work.', st(7, 'pelvic-tilt', 'knees-chest', 'happy-baby', 'supine-twist', 'legs-wall'), re(3)],
      ['Strength helps', 'A stretch lasts better in a muscle that is also used. The bridge and the squat are here for that reason.', st(12, 'march', 'squat', 'bridge', 'lunge-reach', 'side-lunge', 'down-dog', 'ham-strap', 'butterfly', 'legs-wall')],
      ['Without a mirror', 'Go by feeling today, and not by how far you get.', st(12, 'hip-circles', 'adductor-rock', 'hip-flexor', 'half-split', 'figure-four', 'head-to-knee', 'butterfly', 'supine-twist')],
      ['The whole line', 'Calves, hamstrings, hips and back work as one long line. When one part eases, the next often follows.', st(13, 'march', 'calf-wall', 'down-dog', 'half-split', 'hip-flexor', 'butterfly', 'ham-strap', 'figure-four', 'child')],
      ['Three weeks', 'Two or three sessions a week is plenty to keep what you have. Choose the moves you missed least and drop them.', st(14, 'hip-circles', 'leg-swings', 'lunge-reach', 'side-lunge', 'half-split', 'figure-four', 'butterfly', 'ham-strap', 'legs-wall')]
    ] },
  { id: 'desk', name: 'Undoing the desk', line: 'Ten short breaks from the chair', scene: 'reeds', mix: { rain: .3, brown: .15 },
    about: 'Ten breaks of five to eight minutes that need little more than a chair and a wall. Good in the middle of a working day.',
    days: [
      ['Shoulders down', 'Check your shoulders now. If they dropped as you read this, you have found today’s reason.', st(5, 'shoulder-rolls', 'neck-side', 'scap-squeeze', 'chair-cat', 'chair-fold')],
      ['The other direction', 'You have spent hours folded forward. Today mostly goes the other way.', st(5, 'clasp-back', 'arm-circles', 'doorway', 'chair-cat', 'chair-twist')],
      ['Wrists and forearms', 'Typing is small work, repeated thousands of times. Forearms like a break as much as shoulders do.', st(5, 'arm-circles', 'forearm', 'triceps', 'shoulder-rolls', 'scap-squeeze')],
      ['Your eyes too', 'Look at something far away for a few breaths before you begin. Then let your neck follow.', st(4, 'shoulder-rolls', 'neck-turn', 'chin-tuck', 'levator'), br(2)],
      ['Stand for this one', 'Changing position matters more than finding the perfect one. The best posture is often the next one.', st(6, 'march', 'side-bend', 'arm-circles', 'calf-wall', 'wall-slide')],
      ['Halfway', 'Put tomorrow’s break in your calendar now. A break that has a time is much more likely to happen.', st(6, 'neck-side', 'cross-body', 'chair-cat', 'chair-four', 'chin-tuck')],
      ['Hips that have been sitting', 'The front of the hip stays short in a chair. A few slow lunges remind it that there is more room.', st(7, 'hip-circles', 'march', 'lunge-reach', 'quad-stand', 'chair-four', 'chair-fold')],
      ['A quieter head', 'Sometimes it is the mind that needs to stand up and stretch.', st(4, 'shoulder-rolls', 'chair-cat', 'chair-twist', 'chair-fold'), si(4, 'stress', 0)],
      ['Upper back', 'When the upper back moves, the neck has less to do.', st(7, 'chair-cat', 'levator', 'wall-slide', 'doorway', 'scap-squeeze', 'chair-twist', 'arm-circles')],
      ['Keep two', 'Choose two moves from these ten days, and leave the rest. Two that you do will beat ten that you know.', st(6, 'shoulder-rolls', 'neck-side', 'chair-twist', 'clasp-back', 'chair-cat', 'chair-fold'), br(2)]
    ] },
  { id: 'night', name: 'A softer landing', line: 'Seven evenings of winding down', scene: 'night', sleep: true, mix: { night: .3, pads: .2 },
    about: 'A week of slower evenings, each about ten to fifteen minutes. Do it close to bedtime, with the lights already low.',
    days: [
      ['Lower the lights', 'Dim the room before you begin. It tells the rest of the evening what is coming.', st(4, 'neck-turn', 'child', 'cat-cow', 'knees-chest'), si(5, 'evening', 0)],
      ['Put the phone down first', 'Start this session, then lay the phone face down. Everything from here on is spoken.', st(5, 'butterfly', 'child', 'supine-twist', 'knees-chest'), br(3), re(3)],
      ['A longer breath out', 'Let the breath out take its time. If you run short of air, make it shorter. Comfort comes first.', st(4, 'shoulder-rolls', 'child', 'happy-baby', 'knees-chest'), br(4, 'extended'), si(4, 'evening', 1)],
      ['Leave tomorrow on paper', 'If tomorrow keeps talking, write down three lines before you start. The list will remember for you.', st(5, 'thread', 'child', 'knees-chest', 'legs-wall'), si(7, 'evening', 2)],
      ['Heavy', 'You cannot make yourself fall asleep. You can lie down and let yourself be heavy, and that is worth having either way.', br(3), si(10, 'body', 1)],
      ['The same order', 'Repeat your evening in the same order, and each step starts to announce the next.', st(6, 'child', 'thread', 'knees-chest', 'happy-baby', 'legs-wall'), br(3), si(5, 'evening', 1)],
      ['Your own version', 'Which evening worked best? That one can be your routine now. You will find its parts under Choose another.', st(6, 'butterfly', 'child', 'supine-twist', 'happy-baby', 'legs-wall'), br(3, 'extended'), si(6, 'evening', 0)]
    ] },
  { id: 'kind', name: 'A kinder week', line: 'Seven days of small good wishes', scene: 'evening', mix: { fire: .3, pads: .15 },
    about: 'A week of loving-kindness, from five minutes to twelve. All you do is wish people well, silently, beginning with someone who makes it easy.',
    days: [
      ['Someone easy', 'Begin with a person, or an animal, who makes you smile without trying. This is easiest to learn where it already comes naturally.', si(5, 'kindness', 0)],
      ['No feeling required', 'You may feel warm, or nothing at all. The practice is the wishing. What you feel while you do it is up to the day.', br(2), si(5, 'kindness', 0)],
      ['Your turn', 'Being kind to yourself can feel strange. Try the voice you would use with a friend who has had a long day.', si(7, 'kindness', 1)],
      ['Shoulders first', 'It is hard to wish anyone well with your shoulders up by your ears. Loosen them, and then begin.', st(4, 'shoulder-rolls', 'neck-side', 'cat-cow', 'child'), si(5, 'kindness', 1)],
      ['On foot', 'As you walk today, wish the people you pass a good day, without a word. Nobody will know, and that is half the pleasure.', si(8, 'walk', 1)],
      ['Someone who tries your patience', 'Choose someone mildly annoying, and not the hardest person you know. Wishing them well does not mean agreeing with them.', si(10, 'kindness', 2)],
      ['One to keep', 'Pick the wish you liked best this week. It fits into a queue, a red light, or the last minute before you fall asleep.', br(2), si(10, 'kindness', 0)]
    ] }
].map((p) => ({ ...p, days: p.days.map(([name, teach, ...stages]) => ({ name, teach, stages, min: stages.reduce((a, s) => a + s.min, 0) })) }));
export const programme = (id) => PROGRAMMES.find((p) => p.id === id);
