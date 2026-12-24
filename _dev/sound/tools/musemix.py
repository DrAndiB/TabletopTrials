"""Mix for scores played by MuseScore (tools/rx.py): stems -> main loop and final-lap layer, each one loop + tail.

run(piece): piece has NAME, BPM, BARS, LEAD (empty bars in front), LOOP (s), OUT, and MIX:
  MIX = {'main': {stem: LUFS}, 'final': {stem: LUFS}, 'target': main LUFS, 'final_gain': dB}
Cuts the lead-in on the bar line, sets every stem to its level, runs both layers through the same bus, checks the
attack at 0, the seam between two passes and the balance on a phone speaker, and (--encode GAME) writes the mp3s.
"""
import os, re, subprocess, sys, numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt
from mus import comp, eq, db, wrap, SR
FF = os.environ.get('FFMPEG', 'ffmpeg')
TAIL = 3.0
PRE = .03   # sampled attacks start up to 28 ms ahead of the beat: the file starts this much before the bar line


def lufs(x):
    p = os.path.join(os.environ.get('TEMP', '.'), f'_lufs{os.getpid()}.wav'); sf.write(p, x.astype(np.float32), SR, subtype='FLOAT')
    r = subprocess.run([FF, '-hide_banner', '-nostats', '-i', p, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    os.remove(p); return float(re.search(r'I:\s+(-?[0-9.]+|-inf) LUFS', r[r.rfind('Summary'):])[1])


def phone(x):
    """a small mono speaker: nothing below ~400 Hz, little above 9 kHz"""
    return sosfilt(butter(2, 9000, fs=SR, output='sos'), sosfilt(butter(3, 420, 'highpass', fs=SR, output='sos'), x.mean(1)))


def rms(x): return 10 * np.log10(np.mean(np.square(x)) + 1e-12)


def load(P, stem):
    x, sr = sf.read(os.path.join(P.OUT, stem + '-raw.wav'), always_2d=True)
    if sr != SR: x = resample_poly(x, SR // 100, sr // 100, axis=0)
    a = round(P.LEAD * 3 * 60 / P.BPM * SR) if getattr(P, 'METER', 3) == 3 else round(P.LEAD * P.METER * 60 / P.BPM * SR)
    a -= round(PRE * SR); early = np.abs(x[:a]).max() / np.abs(x).max()
    n = round(P.LOOP * SR) + int(TAIL * SR); y = np.zeros((n, 2)); s = x[a:a + n]; y[:len(s)] = s
    y[-int(.8 * SR):] *= np.linspace(1, 0, int(.8 * SR))[:, None] ** 2
    print(f'  {stem:7} cut off before the start: {20 * np.log10(early + 1e-9):6.1f} dB of its peak')
    return y


def bus(x):
    """glue, then room for a phone: less below 300 Hz (engines and small speakers eat it), more around 2 kHz"""
    return eq(eq(comp(eq(x, 'highpass', 70), thr=-20, ratio=2.2, att=.012, rel=.16), 'lowshelf', 280, .7, -5), 'peak', 1900, .6, 3)


def run(P):
    n = round(P.LOOP * SR); M = P.MIX; lay = {}; parts = {}
    for k in ('main', 'final'):
        s = 0
        for stem, lv in M[k].items():
            x = load(P, stem)
            m = x.mean(1, keepdims=True); x = m + (x - m) * M.get('width', {}).get(stem, 1)   # Muse Sounds are so wide that a mono speaker loses 3 dB
            if stem in M.get('ride', {}):
                R = M['ride'][stem]; bar = n / P.BARS; at = [(b - 1) * bar for b, _ in R]
                t = np.arange(len(x)); q = np.zeros(len(x)) + R[0][1]
                for (_, g0), (_, g1), z in zip(R, R[1:], at[1:]): q += (g1 - g0) * np.clip((t - z) / (.05 * SR) + 1, 0, 1)
                x = x * db(q)[:, None]
            x = x * db(lv - lufs(x[:n])); parts[stem] = x; s = s + x
        lay[k] = bus(s)
    g = db(M['target'] - lufs(wrap(lay['main'], n))); main = lay['main'] * g; fin = lay['final'] * g * db(M.get('final_gain', 0))
    both = wrap(main + fin, n); pk = np.abs(main + fin).max(); assert pk < .98, pk
    w = lambda f, x: sf.write(os.path.join(P.OUT, f), x, SR, subtype='PCM_16')
    w('main.wav', main); w('final.wav', fin); w('preview-loop.wav', np.concatenate([wrap(main, n)] * 2)); w('preview-final.wav', both)
    L = wrap(main, n)
    print(f'loop {n / SR:.6f} s | main {lufs(L):.1f} LUFS, peak {20 * np.log10(np.abs(main).max()):.1f} | with final {lufs(both):.1f} LUFS, peak {20 * np.log10(pk):.1f}')
    bar = n / P.BARS; sec = lambda x, a, b: x[round((a - 1) * bar):round((b - 1) * bar)]
    row = lambda x, f: ' '.join(f'{f(sec(x, a, a + 8)):6.1f}' for a in range(1, P.BARS, 8))
    print('  8-bar sections, full range:    ', row(L, lufs), '| with final', row(both, lufs))
    print('  8-bar sections, phone speaker: ', row(L, lambda x: rms(phone(x))), '| with final', row(both, lambda x: rms(phone(x))))
    lead = parts[M['lead']]; rest = sum(parts[s] for s in M['main'] if s != M['lead']); bp = lambda x: sosfilt(butter(2, [500, 4000], 'bandpass', fs=SR, output='sos'), x.mean(1))
    print('  tune against the rest, 0.5-4 kHz:', row(np.stack([bp(lead), bp(rest)], 1), lambda x: rms(x[:, 0]) - rms(x[:, 1])), 'dB')
    fr = sum(parts[s] for s in M['final'])
    print('  tune against everything, final:  ', row(np.stack([bp(lead), bp(rest) + bp(fr) * db(M.get('final_gain', 0))], 1), lambda x: rms(x[:, 0]) - rms(x[:, 1])), 'dB')
    print('  lost on a mono speaker: main %.1f dB, with final %.1f dB' % tuple(rms(x.mean(1)) - rms(x) for x in (L, both)))
    # attack at 0, and the seam: the jump at the join against the jumps nearby
    a = np.abs(main[:SR // 2]).max(1); print(f'  first sound: {np.argmax(a > a.max() * .1) / SR * 1000:.0f} ms after the start of the file')
    for t, x in (('main', L), ('with final', both)):
        j = np.concatenate([x[-SR:], x[:SR]]); d = np.abs(np.diff(j, axis=0)).max(1)
        print(f'  seam {t}: step at the join {d[SR - 1]:.4f}, largest step within a second either side {d.max():.4f}; level before / after {rms(j[SR - 6000:SR]):.1f} / {rms(j[SR:SR + 6000]):.1f} dB')
    if '--encode' in sys.argv:
        d = os.path.join(sys.argv[sys.argv.index('--encode') + 1], 'audio', 'music')
        for f, o, k in (('main.wav', P.NAME + '.mp3', 128), ('final.wav', P.NAME + '-final.mp3', 96)):
            o = os.path.join(d, o); subprocess.run([FF, '-v', 'error', '-y', '-i', os.path.join(P.OUT, f), '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', f'{k}k', o], check=True)
            print('  wrote', o, os.path.getsize(o) // 1024, 'KB')
