# STILL

Stretching, breathing, meditation and ambient sound in one calm place. A Progressive Web App for iPhone: no account, no backend, no build step. Everything you save stays on your device.

- **Stretch**: 55 illustrated exercises, 10 routines, your own routines, a hands-free player with spoken guidance
- **Breathe**: gentle, extended exhale, equal, box and more, one that slows down as you go, or set every phase yourself
- **Today**: say how you are and how long you have, and it puts one session together from that, the hour and what you have done lately. Or just press Begin. One tap after a session says how you feel, and that tips later suggestions
- **Right now**: one tap on Today for panic, anger, or lying awake at night. It starts at once, with words that stay close
- **Programmes**: five optional short courses (learning to sit, hips and hamstrings, desk recovery, winding down, a week of kindness). A missed day waits for you
- **Reminder**: a repeating event for the phone's own calendar, since a web app without a server cannot ring
- **Meditate**: mindfulness, body scan, morning, evening, stress release, loving-kindness, walking and silent, from 1 minute up, or silence with no set end. If you sit on after the bell, that time can be added. Each guided kind has three scripts that take turns, spoken in full or with less guidance: only the main lines, a minute or more apart
- **Sound**: 13 layers you can blend, place around you (level, distance, left and right, variation: hold a layer), save as mixes and carry through any session. The timer fades to silence even with the screen locked
- **Yours**: colour theme, light or dark, text size, the figure's skin and clothes, two recorded voices, haptic taps
- **Sessions**: chain stretching, breathing, meditation and rest into one routine. The lock screen shows what is running and can pause it
- **Bedtime**: Evening quiet, Before bed and any session you mark for bedtime end in the dark without a bell, and the sound fades away over 20 minutes, or as long as you choose
- **Activity**: a week or a month at a glance, how each session left you, a line of your own about it if you like, and what you have most often felt better after

## Put it online

The whole folder is the website. Any static host with **HTTPS** works (offline use and Add to Home Screen need it).

**GitHub Pages**: repository → Settings → Pages → Deploy from a branch → choose the branch and `/ (root)` → Save. The address appears there after a minute or so. All paths are relative, so a sub-folder address is fine.

**Netlify, Cloudflare Pages or similar**: upload the folder. No build command; the publish directory is the root.

You can leave out `tools/`, `tests/` and the `.md` files. Keep `sw.js` and `manifest.webmanifest` at the top level next to `index.html`.

## Install on iPhone

1. Open the address in **Safari**.
2. Share → **Add to Home Screen** → Add.
3. Open STILL from the Home Screen while online and leave it open briefly. It saves the sounds and voice (about 28 MB; the lower voice or Luna adds about 15 MB the first time you choose it). Settings says "Everything is saved" when it can run offline.

The Home Screen app and the Safari tab may keep separate data. Use Settings → Your data to move it, and make a backup now and then, because clearing website data removes your history.

## What iPhone limits

- STILL asks the screen to stay awake during a session. Low Power Mode or an older iOS can refuse.
- Sound may keep playing with the screen locked, but iOS can stop any web app in the background, and a call or another app can interrupt it. STILL restarts the sound when you return, or asks for one tap.
- After the page has been frozen, a stretch waits for you, paused. A meditation keeps real time, and so does breathing while its sound is on.
- While the page is hidden STILL has at least 45 minutes of sound already queued, and enough to reach the end of a session or a sleep timer. If iOS lets it run on longer than that without waking the page, layers fade out until you return.
- A mix that you pause from the lock screen can be started again from there for ten minutes. After that iOS may put the app to sleep, and you have to open it.
- iOS can open a Home Screen app one status bar too short, with an empty strip under the tabs. STILL gets it to use the whole screen. If iOS keeps the strip all the same, the tabs move down towards it.
- Safari has no public vibration feature for web apps. The taps use a system switch on recent iOS versions and simply do nothing where that is not available.

## Run it locally

```
node tests/serve.js 8080     # then open http://localhost:8080
```

## Change it

Plain ES modules; nothing to compile. **After changing any app file, raise `VERSION` in `sw.js`**, or installed copies keep the old one. If you replace a sound but keep its file name, also raise the number in `MEDIA` there, and installed copies download all the sounds again.

| Where | What |
|---|---|
| `js/data/` | exercises, routines, poses, meditations, breathing patterns, sound mixes |
| `js/data/scripts.js` | the spoken meditations. A bar between spaces inside a line is a long pause |
| `js/data/programmes.js`, `js/suggest.js` | the courses, and how Today picks a session |
| `js/remind.js` | the calendar event behind Settings → Reminder |
| `js/engine.js` | turns a session into timed steps, driven by the clock |
| `js/audio.js`, `js/sleep.js` | sound layers, bells, voice, interruption recovery; the sleep timer and the fade at bedtime |
| `js/media.js` | what the lock screen shows and does |
| `js/diary.js` | notes on what the phone did with the sound and the screen, to copy from Settings → About STILL when something goes wrong on a real iPhone |
| `js/fill.js` | gets the whole height of the iPhone's screen for the Home Screen app |
| `js/player.js`, `js/views.js` | session player and the other screens |
| `js/figure.js`, `js/place.js`, `js/palette.js`, `js/guide.js`, `js/scenes.js` | drawn figure, living landscapes and their colours, breathing guide, icons |
| `js/store.js` | saved data (localStorage, copied to IndexedDB) |

If you change a spoken line and don't re-record it, that line uses the phone's own voice. `tools/list-lines.mjs`, `build-voice.py` (`SECOND=1` for the second voice) and `index-voice.sh` make the recordings. The third voice, Luna, is made by ElevenLabs with `tools/record-elevenlabs.py`, which explains how and costs credits. Settings offers her while `audio/voice3` has recordings. `tools/build-ambient.py` cuts the nature recordings into the chapters the app shuffles. `tools/find-repeats.py <file>` shows whether a long recording is really a short loop.

## Tests

```
node tests/engine.test.mjs           # timing of every routine, sitting and pattern
node tests/figure.test.mjs           # every movement: nothing through the floor, planted feet stay put, joints bend the right way
node tests/e2e.js [part,part]        # drives every screen, timer and saved item
node tests/audio.js <outdir>         # records and measures what the sound engine really plays
node tests/engine-audio.js [part,part] # all layers at full, a locked phone, the sleep timer, how sessions end, both voices
node tests/offline.js                # runs with the server gone, then takes an update
node tests/cover.js                  # every button on Today and the layout of every screen, upright and on its side, at three text sizes
node tests/contrast.js [theme …]     # measures every word and icon against the picture behind it, in every theme, light and dark
BROWSER=webkit node tests/e2e.js     # the same in Safari's engine; cover.js takes it too
node tests/shots.js <outdir> dark 375 667
```

All but the first two need Playwright with Chromium, or with WebKit where that is asked for. GitHub runs the timing, figure, screen, layout, contrast and offline tests on every pull request and on `main`, the screens and layout in both engines; the ones that measure sound are left to run by hand.

## Care

General wellness guidance, not medical advice. Stretch to mild tension, never pain. If a breathing pattern makes you light-headed, go back to normal breathing. Ask a clinician first if you are injured, pregnant or have a condition that affects movement or breathing.

Sound, voice and font sources are in [CREDITS.md](CREDITS.md).
