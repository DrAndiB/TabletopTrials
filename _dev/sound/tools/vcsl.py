"""Plays the Versilian Community Sample Library (CC0, https://github.com/sgossner/VCSL): real instruments, note by note.

  inst('Strumstick/Finger')            fetches a folder once (to ~/tools/vcsl), finds each sample's pitch
  play(folder, notes, bpm, n, ...)     notes = [(beat, beats, midi, velocity)] -> stereo at 44.1 kHz, n samples long
"""
import os, re, urllib.parse, urllib.request, numpy as np, soundfile as sf
from scipy.signal import resample_poly
SR = 44100
ROOT = os.path.expanduser('~/tools/vcsl'); RAW = 'https://raw.githubusercontent.com/sgossner/VCSL/master/'
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
_tree = None; _inst = {}


def tree():
    global _tree
    if _tree is None:
        import json
        p = os.path.join(ROOT, 'tree.json')
        if not os.path.exists(p):
            os.makedirs(ROOT, exist_ok=True); urllib.request.urlretrieve('https://api.github.com/repos/sgossner/VCSL/git/trees/master?recursive=1', p)
        _tree = [t['path'] for t in json.load(open(p, encoding='utf-8'))['tree'] if t['type'] == 'blob' and t['path'].lower().endswith('.wav')]
    return _tree


def files(folder, only=None):
    """the folder's samples as local paths, downloaded when missing; only = regex on the file name"""
    L = [p for p in tree() if ('/' + folder.strip('/') + '/') in '/' + p and (not only or re.search(only, os.path.basename(p)))]
    assert L, ('nothing in VCSL matches', folder, only)
    out = []
    for p in L:
        q = os.path.join(ROOT, *p.split('/'))
        if not os.path.exists(q): os.makedirs(os.path.dirname(q), exist_ok=True); urllib.request.urlretrieve(RAW + urllib.parse.quote(p), q + '.part'); os.replace(q + '.part', q)
        out.append(q)
    return out


def wav(p):
    x, sr = sf.read(p, always_2d=True)
    if sr != SR: x = resample_poly(x, SR // 100, sr // 100, axis=0)
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    x = x[:, :2]; a = np.abs(x).max(1); i = int(np.argmax(a > a.max() * .03)); i = max(0, i - 60); x = x[i:].copy(); x[:40] *= np.linspace(0, 1, 40)[:, None]
    return x


def f0(x, guess):
    """fundamental in Hz: strongest harmonic comb between two octaves below and above a guess"""
    m = x[int(.06 * SR):int(.06 * SR) + 32768].mean(1); m = m * np.hanning(len(m)); F = np.abs(np.fft.rfft(m, 1 << 18)); fr = SR / (1 << 18)
    best = (-1, guess)
    for st in np.arange(-24.5, 24.5, .05):
        f = guess * 2 ** (st / 12)
        if f < 40 or f > 5000: continue
        s = sum(F[int(round(f * k / fr))] / k ** .5 for k in range(1, 7) if f * k < 9000) - .6 * sum(F[int(round(f * (k - .5) / fr))] for k in range(1, 5))
        if s > best[0]: best = (s, f)
    return best[1]


def inst(folder, only=None):
    """{midi: {velocity layer: [(samples, true midi pitch), ...]}}"""
    key = (folder, only)
    if key in _inst: return _inst[key]
    S = []
    for p in files(folder, only):
        b = os.path.basename(p)[:-4]; m = re.findall(r'(?:^|[_\- ])([A-G])(#|b)?(-?\d)(?=$|[_\- ])', b)
        if not m: continue
        s, a, o = m[-1]; nm = 12 * (int(o) + 1) + PC[s] + {'#': 1, 'b': -1, '': 0}[a]
        v = re.search(r'(?:vl|v|_)(\d)(?:_|$)', b); dy = re.search(r'[_\- ](pp|mp|mf|ff|p|f)(?=[_\- \d]|$)', b)
        lay = int(v[1]) if v else ({'pp': 1, 'p': 1, 'mp': 2, 'mf': 2, 'f': 3, 'ff': 4}[dy[1]] if dy else 1)
        x = wav(p); S.append((nm, lay, x, 69 + 12 * np.log2(f0(x, 440 * 2 ** ((nm - 69) / 12)) / 440)))
    off = 12 * round(float(np.median([t - nm for nm, _, _, t in S])) / 12)     # the library's octave names differ
    out = {}
    for nm, lay, x, t in S:
        nm += off
        if abs(t - nm) > .6: t = nm                                           # not a clear reading: trust the name
        out.setdefault(nm, {}).setdefault(lay, []).append((x, t))
    print(f'  vcsl {folder}: {len(S)} samples, {min(out)}..{max(out)}, octave shift {off // 12:+d}')
    _inst[key] = out; return out


def play(folder, notes, bpm, n, only=None, release=.12, ring=False, seed=1):
    """ring: let plucked notes sound on until the same string (pitch) is struck again"""
    I = inst(folder, only); keys = sorted(I); y = np.zeros((n + SR, 2)); rng = np.random.default_rng(seed); last = {}
    for at, d, p, v in sorted(notes):
        k = min(keys, key=lambda q: (abs(q - p), q)); L = sorted(I[k]); lay = L[min(len(L) - 1, int(v / 128 * len(L)))]
        c = I[k][lay]; j = (last.get(k, -1) + 1) % len(c); last[k] = j; x, t = c[j]
        r = 2 ** ((p - t) / 12); m = int(len(x) / r); q = np.arange(m) * r
        dur = min(m, int((d * 60 / bpm + (2.5 if ring else 0) + release) * SR)); q = q[:dur]; i = q.astype(int); f = (q - i)[:, None]; i2 = np.minimum(i + 1, len(x) - 1)
        s = x[i] * (1 - f) + x[i2] * f; w = min(dur, int(release * SR) if not ring else int(.6 * SR)); s[-w:] *= np.cos(np.linspace(0, np.pi / 2, w))[:, None] ** 2
        pk = np.abs(x).max(); a = max(0, int((at * 60 / bpm) * SR)); g = (v / 100) ** 1.4 / pk * .3 * rng.uniform(.94, 1.0); e = min(len(y), a + len(s)); y[a:e] += s[:e - a] * g
    return y[:n]
