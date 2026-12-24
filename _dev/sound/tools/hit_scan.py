"""List the separate hits in raw recordings, to choose takes for hits.py by numbers.
usage: python -E -P hit_scan.py raw/hits/ID.mp3 [...]    onset, level, length to -20 dB, brightness, background noise"""
import sys, os, subprocess, json, numpy as np
FF = os.environ.get('FFMPEG', 'ffmpeg'); SR = 44100
def load(p):
    r = subprocess.run([FF, '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).astype(np.float64)
def env(x, ms=2):
    w = max(1, int(ms / 1000 * SR)); return np.sqrt(np.convolve(x * x, np.ones(w) / w, 'same') + 1e-14)
def onsets(x, rise=12, gap=0.12, floor=-38):
    """Moments where the 2 ms level jumps `rise` dB over the loudest of the 10-40 ms before."""
    e = 20 * np.log10(env(x)); e -= e.max(); hop = 44; E = e[::hop]; out = []; last = -9
    for i in range(45, len(E) - 5):
        if E[i] > floor and E[i:i + 5].max() - E[max(0, i - 40):i - 5].max() > rise and (i - last) * hop / SR > gap:
            k = i + int(np.argmax(E[i:i + 12])); out.append((i * hop, k * hop, E[k])); last = i
    return out
def describe(x, a, n):
    seg = x[a:min(len(x), a + n)]
    e = 20 * np.log10(env(seg)); pk = int(np.argmax(e)); below = np.flatnonzero(e[pk:] < e[pk] - 20); d20 = (below[0] if len(below) else len(seg) - pk) / SR
    w = seg[:int(0.12 * SR)]; S = np.abs(np.fft.rfft(w * np.hanning(len(w)), 8192)) ** 2; f = np.fft.rfftfreq(8192, 1 / SR)
    pre = x[max(0, a - int(0.05 * SR)):max(1, a - int(0.005 * SR))]
    return dict(t=round(a / SR, 3), pk=round(20 * np.log10(np.abs(seg).max() + 1e-9), 1), d20=round(d20, 3), cen=int((S * f).sum() / S.sum()), low=round(float(S[f < 250].sum() / S.sum()), 2), snr=round(float(20 * np.log10(env(seg).max() / (np.sqrt((pre ** 2).mean()) + 1e-7))), 0))
if __name__ == '__main__':
    for p in sys.argv[1:]:
        x = load(p); sid = os.path.splitext(os.path.basename(p))[0]
        try: ti = json.load(open(p[:-4] + '.json', encoding='utf-8'))['title'][:60]
        except Exception: ti = ''
        O = onsets(x); print(f'## {sid} {ti}  {len(x) / SR:.1f}s, {len(O)} hits')
        for k, (i, j, _) in enumerate(O[:26]):
            nxt = O[k + 1][0] if k + 1 < len(O) else len(x); d = describe(x, i, min(nxt - i, SR))
            print(f"  {d['t']:7.3f}  pk {d['pk']:6.1f}  d20 {d['d20']*1000:4.0f} ms  centre {d['cen']:5d} Hz  low {d['low']:.2f}  snr {d['snr']:3.0f}  free {(nxt - i) / SR:.2f}")
