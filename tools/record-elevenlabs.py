"""Records the third guidance voice with ElevenLabs. This costs credits, so without --go it only counts.
usage: node tools/list-lines.mjs > lines.json
       python3 tools/record-elevenlabs.py lines.json                                    how many characters are still to record
       python3 tools/record-elevenlabs.py lines.json --design brief.txt --sample <dir> --go   three new voices from a description, reading lines of the app; prints their ids
       python3 tools/record-elevenlabs.py lines.json --keep-voice <generated id> --design brief.txt --go   saves the one you like; prints the id for --voice
       python3 tools/record-elevenlabs.py lines.json --voice <id> --sample <dir> --go   six lines, to compare voices and models by ear
       python3 tools/record-elevenlabs.py lines.json --voice <id> --go                  everything still missing, into audio/voice3
Then run tools/index-voice.sh voice3, and the voice shows in Settings. The key is read from ELEVENLABS_API_KEY.
To record one line again, delete its clip in audio/voice3 and its raw speech (--keep), then run it once more.
The raw speech is kept, so levels and pauses can be changed without paying twice. Pauses are added here and cost nothing.
Use one voice, model and tone for all the lines, or they will not sound like the same person. The defaults are what was chosen by ear for Luna."""
import argparse, base64, hashlib, importlib.util, json, os, re, sys, time, urllib.error, urllib.request
import numpy as np
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('build_voice', os.path.join(HERE, 'build-voice.py')); B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)
SR, API = B.SR, os.environ.get('ELEVENLABS_API', 'https://api.elevenlabs.io')
SAMPLE = ['Ease in slowly.', 'Now the other side.', 'Let your shoulders soften, and your breath slow down.'] # and the three longest lines of the meditations
NO_SPEED = ('eleven_v3', 'eleven_v4') # these models have no speed setting
DESIGN = 'Now, find your seat, and settle. Let your shoulders soften, and your breath slow down. Ease in slowly. Keep breathing softly. A mild stretch is enough. And gently release.'
def ask(text, a):
    settings = {'stability': a.stability, 'similarity_boost': .75}
    if not a.model.startswith(NO_SPEED): settings['speed'] = a.speed
    return post(f'text-to-speech/{a.voice}?output_format=pcm_{SR}', {'text': f'{a.tone} {text}'.strip(), 'model_id': a.model, 'voice_settings': settings})
def post(path, body):
    req = urllib.request.Request(f'{API}/v1/{path}', json.dumps(body).encode(), {'xi-api-key': os.environ.get('ELEVENLABS_API_KEY', ''), 'content-type': 'application/json'})
    for wait in (2, 8, 30, None):
        try:
            with urllib.request.urlopen(req, timeout=120) as r: return r.read()
        except urllib.error.HTTPError as e:
            if wait is None or (e.code != 429 and e.code < 500): sys.exit(f'ElevenLabs answered {e.code}: {e.read().decode(errors="replace")[:400]}\nWhat was recorded so far is kept. Run the same command to go on.')
        except urllib.error.URLError as e:
            if wait is None: sys.exit(f'Could not reach ElevenLabs: {e.reason}')
        time.sleep(wait)
def design(a): # charged once for the text, whatever number of voices comes back
    brief = open(a.design).read().strip()
    if a.keep_voice: print('would save the voice') if not a.go else print('--voice', json.loads(post('text-to-voice', {'voice_name': 'STILL guidance', 'voice_description': brief, 'generated_voice_id': a.keep_voice}))['voice_id']); return
    print(f'{len(DESIGN)} characters to send for three voices')
    if not a.go: return
    if not a.sample: sys.exit('Say where the samples go with --sample')
    os.makedirs(a.sample, exist_ok=True)
    for n, v in enumerate(json.loads(post('text-to-voice/design', {'voice_description': brief, 'model_id': a.design_model, 'text': DESIGN}))['previews'], 1):
        with open(os.path.join(a.sample, f'voice-{n}.mp3'), 'wb') as o: o.write(base64.b64decode(v['audio_base_64']))
        print(f'voice-{n}.mp3', v['generated_voice_id'])
def rawfile(text, a): # a different voice, model or setting is a different recording
    return os.path.join(a.keep, hashlib.sha1(json.dumps([a.voice, a.model, a.stability, None if a.model.startswith(NO_SPEED) else a.speed, a.tone, text]).encode()).hexdigest() + '.pcm')
def speech(text, a):
    f = rawfile(text, a)
    if not os.path.exists(f):
        b = ask(text, a)
        with open(f + '.tmp', 'wb') as o: o.write(b)
        os.rename(f + '.tmp', f)
    return B.trim(np.fromfile(f, '<i2').astype(np.float64) / 32768)
def clip(l, a):
    if not l['sit']: return speech(l['text'], a)
    out = []
    for i, part in enumerate(l['text'].split(' | ')):
        if i: out.append(np.zeros(int(B.LONG * SR)))
        s, n = speech(part, a), len(re.findall(r'[.?!] ', part)) # the longest silences are taken for the full stops, and get the length of the other voices'
        for w, x, y in sorted(B.gaps(s)[:n], key=lambda g: -g[1]): m = (x + y) // 2; s = np.concatenate([s[:m], np.zeros(max(0, int(B.SENTENCE * SR) - (y - x))), s[m:]])
        out.append(s)
    return np.concatenate(out)
if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('lines'); p.add_argument('--voice'); p.add_argument('--model', default='eleven_v4'); p.add_argument('--tone', default='[calm] [softly]', help='a direction put before every line; charged like the words. Older models read it aloud: give them an empty one')
    p.add_argument('--speed', type=float, default=.85); p.add_argument('--stability', type=float, default=.8); p.add_argument('--sample', metavar='DIR'); p.add_argument('--go', action='store_true')
    p.add_argument('--design', metavar='BRIEF'); p.add_argument('--design-model', default='eleven_ttv_v3'); p.add_argument('--keep-voice', metavar='GENERATED_ID')
    p.add_argument('--limit', type=int, default=45000, help='stop before sending more characters than this'); p.add_argument('--keep', default=os.path.expanduser('~/.cache/still-elevenlabs')); a = p.parse_args()
    if a.design: design(a); sys.exit()
    lines, out = json.load(open(a.lines)), a.sample or os.path.join(HERE, '..', 'audio', 'voice3')
    if a.sample: longest = sorted((l['text'] for l in lines.values() if l['sit']), key=len)[-3:]; lines = {h: l for h, l in lines.items() if l['text'] in SAMPLE + longest}
    todo = {h: l for h, l in lines.items() if not os.path.exists(os.path.join(out, h + '.mp3'))}
    parts = [t for l in todo.values() for t in (l['text'].split(' | ') if l['sit'] else [l['text']]) if not (a.voice and os.path.exists(rawfile(t, a)))]; chars = sum(map(len, parts)) + len(parts) * (len(a.tone) + 1 if a.tone else 0)
    print(f'{len(todo)} of {len(lines)} lines to make, {chars} characters to send in {len(parts)} requests')
    if a.go:
        if not a.voice: sys.exit('Give the id of a voice with --voice')
        if chars > a.limit: sys.exit(f'That is more than --limit {a.limit}. Nothing was sent.')
        os.makedirs(out, exist_ok=True); os.makedirs(a.keep, exist_ok=True)
        for n, (h, l) in enumerate(todo.items(), 1): B.save(clip(l, a), os.path.join(out, h + '.mp3')); print(f'{n}/{len(todo)} {l["text"][:60]}', flush=True)
    if not a.sample and os.path.isdir(out): print('no longer spoken:', *[x for x in sorted(os.listdir(out)) if x.endswith('.mp3') and x[:-4] not in lines])
