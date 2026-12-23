#!/usr/bin/env python3
"""Cuts the CC0 field recordings listed in CREDITS.md into short matched chapters, and renders the pads.
usage: build-ambient.py <dir with Freesound originals as ID.ogg> [layer ...]   (needs ffmpeg and numpy)
Each layer is several chapters of about half a minute. The app plays them in a shuffled order, cross-faded."""
import sys, subprocess, re, pathlib, numpy as np
from concurrent.futures import ThreadPoolExecutor as Pool
SRC = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(__file__).resolve().parent.parent / 'audio/ambient'; SR = 44100; LEN = 27
# layer: (target loudness LUFS, peak limit, [(source, start second, filters)])
CUTS = {
  'rain': (-25, .7, [('416227', s, 'highpass=f=140,lowpass=f=13000') for s in (2, 29, 56, 83, 110)]),
  'ocean': (-24, .8, [('615750', s, 'highpass=f=45,equalizer=f=5000:t=q:w=.8:g=-2') for s in (12, 38, 62, 86, 104)] + [('610325', s, 'highpass=f=45') for s in (4, 32, 60)]),
  'forest': (-25, .7, [('396338', s, 'highpass=f=420:p=2,highpass=f=300') for s in (4, 32, 60, 88, 118)] + [('523372', s, 'highpass=f=350:p=2') for s in (30, 58, 88)]),
  'stream': (-25, .7, [('567730', s, 'highpass=f=130,equalizer=f=350:t=q:w=1:g=2') for s in (3, 31, 59, 87, 115)]),
  'wind': (-25, .7, [('w579250', s, 'highpass=f=90') for s in (6, 36, 64, 92, 122)]),
  'garden': (-25, .7, [('107226', s, 'highpass=f=170,stereotools=slev=1.9') for s in (1, 28)] + [('102189', s, 'highpass=f=170,stereotools=slev=1.9') for s in (12, 86, 160, 234, 332)] + [('611000', 1.7, 'highpass=f=300:p=2,highpass=f=300:p=2,treble=f=5000:g=4')]),
  'night': (-27, .6, [('440574', s, 'highpass=f=250,equalizer=f=4500:t=q:w=1:g=-4,lowpass=f=11000') for s in (4, 60, 130)] + [('425425', s, 'highpass=f=250,lowpass=f=11000') for s in (6, 45, 90)]),
}
MONO = {'611000'} # recorded with one microphone
RATE = {n: (60, 24000) for n in ('ocean', 'wind', 'night', 'pads')} # the app decodes these at 24 kHz, so nothing above that is worth storing
THUNDER = [('574696', 11, 20), ('574696', 47, 13), ('574696', 95, 18), ('574696', 167, 15), ('796529', 12, 20), ('796529', 113, 22)]
FIRE = [('729396', 3), ('729396', 38), ('729396', 92), ('588401', 58), ('588401', 100), ('588401', 20)]
def ff(*a, inp=None): return subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, a)], input=inp, capture_output=True, check=True).stdout
def read(src, start, n, af='anull'): return np.frombuffer(ff('-ss', start, '-t', n, '-i', SRC / f'{src}.ogg', '-af', af, '-ac', 2, '-ar', SR, '-f', 'f32le', '-'), np.float32).reshape(-1, 2).astype(np.float64)
def lufs(x): e = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode(); return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1])
def limit(x, top, rel=.08):
    """Look-ahead limiter: rounds off sharp cracks without pumping the bed underneath."""
    n = int(.004 * SR); p = np.abs(x).max(1); w = np.lib.stride_tricks.sliding_window_view(np.pad(p, (n, n)), 2 * n + 1).max(1); g = np.minimum(1, top / np.maximum(w, 1e-9)); k = np.exp(-1 / (rel * SR)); o = np.empty_like(g); c = 1.
    for i, v in enumerate(g): c = v if v < c else v + (c - v) * k; o[i] = c
    o = np.convolve(np.pad(o, (n // 2, n - n // 2 - 1), 'edge'), np.ones(n) / n, 'valid'); return x * o[:len(x), None]
def widen(x):
    """Gives a one-microphone recording some width: a short diffuse copy, opposite in each ear, so it still sums to the original."""
    m = x.mean(1); rng = np.random.default_rng(7); n = int(.018 * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / n * 4); ir /= np.sqrt((ir ** 2).sum()); N = len(m) + n; d = np.fft.irfft(np.fft.rfft(m, N) * np.fft.rfft(ir, N), N)[:len(m)]; d = band(np.stack([d, d], 1), 500, 15000)[:, 0] * .55; return np.stack([m + d, m - d], 1)
def write(name, x, target, top, kb=80, ch=2, rate=32000):
    kb, rate = RATE.get(name.split('-')[0], (kb, rate))
    if target is not None:
        for _ in range(2): x = x * 10 ** ((target - lufs(x)) / 20); x = limit(x, top)
    ff('-f', 'f32le', '-ar', SR, '-ac', 2, '-i', '-', '-ar', rate, '-ac', ch, '-c:a', 'libmp3lame', '-b:a', f'{kb}k', OUT / f'{name}.mp3', inp=x.astype(np.float32).tobytes()); print(f'{name}: {len(x)/SR:.0f}s peak {np.abs(x).max():.2f}', flush=True)
def band(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR); X = np.fft.rfft(x, axis=0); m = 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4); return np.fft.irfft(X * m[:, None], len(x), axis=0)
def slow(rng, n, sec, lo, hi): k = int(n / SR / sec) + 3; y = rng.uniform(lo, hi, k); t = np.arange(n) / SR / sec; i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f); return y[i] * (1 - f) + y[i + 1] * f
def fade(x, a, b): n, m = int(a * SR), int(b * SR); x = x.copy(); x[:n] *= (np.sin(np.linspace(0, np.pi / 2, n)) ** 2)[:, None]; x[-m:] *= (np.cos(np.linspace(0, np.pi / 2, m)) ** 2)[:, None]; return x
def fire(i):
    src, s = FIRE[i]; x = read(src, s, LEN, 'highpass=f=120'); med = np.median([np.std(x[a:a + SR]) for a in range(0, len(x) - SR, SR)]); x = limit(x, med * 10 ** (25 / 20), .03); rng = np.random.default_rng(i); n = len(x)
    low = band(rng.standard_normal((n, 2)), 70, 260); low /= low.std(); low *= (slow(rng, n, .16, .3, 1) * slow(rng, n, 2.6, .5, 1.1))[:, None]   # the flutter of the flame, which the microphones missed
    write(f'fire-{i+1}', x + low * med * 1.5, -26, .6)
def thunder(i): src, s, n = THUNDER[i]; x = read(src, s, n, 'highpass=f=38,lowpass=f=5000'); write(f'thunder-{i+1}', fade(x, 2.2, 6), -20, .75, 48, 2, 24000)
CHORDS = [(73.4, 110, 220, 293.7, 370, 440), (98, 146.8, 246.9, 293.7, 370, 587.3), (61.7, 123.5, 185, 293.7, 440, 554.4), (82.4, 164.8, 246.9, 329.6, 370, 493.9), (110, 164.8, 220, 277.2, 329.6, 493.9), (73.4, 146.8, 185, 277.2, 329.6, 440), (98, 196, 220, 293.7, 440, 493.9)]
def pads(i):
    """Six voices a chord, each a small ensemble whose partials swell on their own, through a long dark hall."""
    rng = np.random.default_rng(40 + i); n = int((LEN + 3) * SR); t = np.arange(n) / SR; x = np.zeros((n, 2))
    for v, f in enumerate(CHORDS[i]):
        for _ in range(3):
            pan = rng.uniform(.15, .85); L, R = np.cos(pan * np.pi / 2), np.sin(pan * np.pi / 2); det = 1 + rng.normal(0, .0016); ph = 2 * np.pi * np.cumsum(f * det * (1 + .0009 * np.sin(2 * np.pi * rng.uniform(.07, .16) * t + rng.uniform(0, 6)))) / SR
            for h in range(1, 9):
                if f * h > 5200: break
                a = h ** -(1.75 - .25 * np.sin(t / (LEN + 3) * np.pi)) * slow(rng, n, rng.uniform(3.5, 7), .15, 1); y = np.sin(h * ph + rng.uniform(0, 6)) * a * (.9, .8, .7, .55, .42, .26)[v]; x[:, 0] += y * L; x[:, 1] += y * R
        air = band(rng.standard_normal((n, 2)), f * 1.98, f * 2.02); x += air / air.std() * .05 * slow(rng, n, 5, .1, 1)[:, None]
    m = int(5.5 * SR); ir = rng.standard_normal((m, 2)) * np.exp(-np.arange(m) / SR * 1.25)[:, None]; ir = band(ir, 140, 2600); ir[:int(.02 * SR)] *= np.linspace(0, 1, int(.02 * SR))[:, None]; ir /= np.sqrt((ir ** 2).sum(0)); N = n + m; wet = np.fft.irfft(np.fft.rfft(x, N, axis=0) * np.fft.rfft(ir, N, axis=0), N, axis=0)[:n]
    y = x * .45 + wet * .75; y = np.tanh(y / y.std() * .32); write(f'pads-{i+1}', y[3 * SR:], -25, .6)
BOWLS = [('deep', '204915', 60.62, 26, 'highpass=f=85:p=2,lowpass=f=5000,volume=1dB'), ('soft', '518704', 8.17, 26, 'highpass=f=60,lowpass=f=6000,volume=-4dB'), ('low', '518705', 8.20, 24, 'highpass=f=50,lowpass=f=6000,volume=-3dB'), ('high', '727511', 69.86, 20, 'highpass=f=200,lowpass=f=6000,volume=17dB')]
def bowl(b): n, src, s, d, af = b; ff('-ss', s, '-t', d, '-i', SRC / f'{src}.ogg', '-af', f'{af},afade=t=in:d=0.004,afade=t=out:st={d-9}:d=9:curve=qsin,alimiter=limit=0.8:level=false', '-ar', SR, '-ac', 1, '-c:a', 'libmp3lame', '-b:a', '80k', OUT / f'bowl-{n}.mp3')
def cut(name, i): tgt, top, L = CUTS[name]; src, s, af = L[i]; x = read(src, s, LEN, af); write(f'{name}-{i+1}', widen(x) if src in MONO else x, tgt, top)
if __name__ == '__main__':
    only = sys.argv[2:]; J = [(cut, n, i) for n, c in CUTS.items() for i in range(len(c[2])) if not only or n in only]
    for n, f, k in (('fire', fire, len(FIRE)), ('thunder', thunder, len(THUNDER)), ('pads', pads, len(CHORDS))): J += [(f, i) for i in range(k)] if not only or n in only else []
    if not only or 'bowls' in only: J += [(bowl, b) for b in BOWLS]
    for r in Pool(4).map(lambda j: j[0](*j[1:]), J): pass
