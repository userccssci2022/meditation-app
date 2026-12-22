"""Pre-renders the guidance voice with Kokoro-82M (Apache-2.0).
usage: node tools/list-lines.mjs > lines.json && python3 tools/build-voice.py lines.json kokoro-v1.0.onnx voices-v1.0.bin [shard shards]
Only missing clips are rendered. Then run tools/index-voice.sh."""
import json, os, subprocess, sys
import numpy as np
from kokoro_onnx import Kokoro
import onnxruntime as ort
VOICE, FOLDER = ('am_michael', 'voice2') if os.environ.get('SECOND') else ('af_heart', 'voice')
OUT = os.path.join(os.path.dirname(__file__), '..', 'audio', FOLDER)
lines = json.load(open(sys.argv[1])); shard, shards = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (0, 1)
so = ort.SessionOptions(); so.intra_op_num_threads = max(1, os.cpu_count() // shards)
k = Kokoro.from_session(ort.InferenceSession(sys.argv[2], so), sys.argv[3])
for n, (h, text) in enumerate(lines.items()):
    f = os.path.join(OUT, h + '.mp3')
    if n % shards != shard or os.path.exists(f): continue
    a, sr = k.create(text.replace('Child’s', "Child's"), voice=VOICE, speed=0.82)
    on = np.where(np.abs(a) > 0.004)[0]; a = a[max(0, on[0] - 1200):on[-1] + 4800]
    rms = np.sqrt(np.mean(a[np.abs(a) > 0.01] ** 2)); a = np.clip(a * (0.09 / rms), -.97, .97)
    a[:480] *= np.linspace(0, 1, 480); a[-2400:] *= np.linspace(1, 0, 2400)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', 'highpass=f=70,equalizer=f=6500:t=q:w=1:g=-2', '-c:a', 'libmp3lame', '-b:a', '56k', f + '.tmp.mp3'], input=a.astype('<f4').tobytes(), check=True)
    os.rename(f + '.tmp.mp3', f)
