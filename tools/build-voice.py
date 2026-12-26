"""Pre-renders the guidance voice with Kokoro-82M (Apache-2.0).
usage: node tools/list-lines.mjs > lines.json && python3 tools/build-voice.py lines.json kokoro-v1.0.onnx voices-v1.0.bin [shard shards]
SECOND=1 renders the second voice. KEEP=<dir> keeps the uncompressed speech there and reuses it, to try other bit rates without speaking again. Only missing clips are rendered; clips no longer spoken are listed at the end. Then run tools/index-voice.sh.
Meditation lines are spoken a sentence at a time, with a real pause after each full stop and a long one at " | ".
On its own the model often opens a line of a few words with a small "uh" ("Uh, seated twist"), so those are spoken after another sentence, which is then cut off."""
import json, os, re, subprocess, sys
import numpy as np
VOICE, FOLDER = ('am_michael', 'voice2') if os.environ.get('SECOND') else ('af_heart', 'voice')
OUT = os.environ.get('OUT') or os.path.join(os.path.dirname(__file__), '..', 'audio', FOLDER)
SENTENCE, LIST, LONG, LEVEL, KBPS = 1.25, .75, 3.4, -22.7, 40
LEAD, SHORT = 'Here is the next one. ', 8 # words
def trim(a, pre=.03, post=.16): on = np.where(np.abs(a) > .004)[0]; return a[max(0, on[0] - int(pre * SR)):on[-1] + int(post * SR)]
def gaps(a): # silent stretches inside the audio, longest first
    n = SR // 100; e = np.abs(a[:len(a) // n * n]).reshape(-1, n).max(1) < .012; out, s = [], None
    for i, q in enumerate([*e, False]):
        if q and s is None: s = i
        if not q and s is not None: out.append((i - s, s * n, i * n)); s = None
    return sorted((g for g in out if g[1] > 0 and g[2] < len(a) - n), reverse=True)
def chunks(text): # sentences; very short ones stay together, because the model needs some context to say them well
    out = []
    for s in re.split(r'(?<=[.?!]) ', text):
        if out and (len(s.split()) < 4 or len(out[-1][-1].split()) < 4) : out[-1].append(s)
        else: out.append([s])
    return out
def speak(k, text, speed):
    say = lambda t, s: k.create(t.replace('’', "'").replace('-', ' '), voice=VOICE, speed=s)[0].astype(np.float64)
    if len(text.split()) >= SHORT: return trim(say(text, speed))
    a = say(LEAD + text, speed * .95); n, s, e = max(g for g in gaps(a) if .9 * SR < g[1] < 2 * SR); assert n >= 20, (text, n) # a little slower, because the model hurries what follows
    return trim(a[(s + e) // 2:])
def line(k, text):
    parts = []
    for i, part in enumerate(text.split(' | ')):
        if i: parts.append(np.zeros(int(LONG * SR)))
        for j, c in enumerate(chunks(part)):
            if j: parts.append(np.zeros(int(SENTENCE * SR)))
            a = speak(k, ' '.join(c), .8)
            for w, s, e in sorted(gaps(a)[:len(c) - 1], key=lambda g: -g[1]): # stretch the pauses at the full stops inside
                m = (s + e) // 2; a = np.concatenate([a[:m], np.zeros(max(0, int(LIST * SR) - (e - s))), a[m:]])
            f = SR // 100; a[:f] *= np.linspace(0, 1, f); a[-4 * f:] *= np.linspace(1, 0, 4 * f); parts.append(a)
    return np.concatenate(parts)
def lufs(a):
    e = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'apad=pad_dur=0.5,ebur128', '-f', 'null', '-'], input=a.astype('<f4').tobytes(), capture_output=True).stderr.decode(); return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1])
SR = 24000
def save(a, f): # one loudness for every clip, then the file
    a = np.concatenate([a, np.zeros(SR // 20)])
    g = 10 ** ((LEVEL - lufs(a)) / 20); a = a * g; p = np.abs(a).max(); a = np.tanh(a / .9) * .9 if p > .9 else a
    a[:240] *= np.linspace(0, 1, 240); a[-1200:] *= np.linspace(1, 0, 1200)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'highpass=f=70,equalizer=f=6500:t=q:w=1:g=-2', '-c:a', 'libmp3lame', '-abr', '1', '-b:a', f'{KBPS}k', f + '.tmp.mp3'], input=a.astype('<f4').tobytes(), check=True); os.rename(f + '.tmp.mp3', f)
if __name__ == '__main__':
    from kokoro_onnx import Kokoro
    import onnxruntime as ort
    os.makedirs(OUT, exist_ok=True); lines = json.load(open(sys.argv[1])); shard, shards = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (0, 1)
    so = ort.SessionOptions(); so.intra_op_num_threads = max(1, os.cpu_count() // shards); k = Kokoro.from_session(ort.InferenceSession(sys.argv[2], so), sys.argv[3])
    for n, (h, l) in enumerate(lines.items()):
        f = os.path.join(OUT, h + '.mp3')
        if n % shards != shard or os.path.exists(f): continue
        raw = os.environ.get('KEEP') and os.path.join(os.environ['KEEP'], f'{VOICE}-{h}.npy')
        if raw and os.path.exists(raw): a = np.load(raw).astype(np.float64)
        else:
            a = line(k, l['text']) if l['sit'] else speak(k, l['text'], .82)
            if raw: np.save(raw, a.astype(np.float32))
        save(a, f)
    if shard == 0: print('no longer spoken:', *[x for x in sorted(os.listdir(OUT)) if x.endswith('.mp3') and x[:-4] not in lines])
