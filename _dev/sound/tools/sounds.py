"""Build every recorded sound of the game except the music: python -E tools/sounds.py GAME_DIR [fx inst loops amb credits]

  audio/fx.mp3          one mono file with all short sounds; the cuts go to js/data/sounds.js
  audio/inst.mp3        single notes of four instruments (VCSL, CC0) that the game plays itself
  audio/loops/*.mp3     skates, skis, brush, wind ...: each a seamless loop stored twice (any window of one length is seamless)
  audio/amb/*.mp3       one background per room: loop + 2 s, the game crossfades the copies
  js/data/sounds.js     the numbers for js/samples.js
Sources: raw/<group>/<id>.mp3 from Freesound (CC0 only, fetch with fs_search.py), and vcsl: files.
A take is (source, start in s, length in s); by default it is cut at the very start of the hit near that time.
"""
import glob, json, os, re, subprocess, sys, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy.signal import butter, sosfilt
from scipy.ndimage import uniform_filter1d
from hit_scan import load, env, SR, FF
import vcsl
LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = 'vcsl:'

# hp / lp: filters in Hz; soften: dB by which peaks are rounded off; free: keep the take as cut (sounds that swell)
FX = {
    'step': dict(soften=2, hp=250, takes=[(640602, t, .1) for t in (2.728, 3.731, 4.669, 6.351, 7.117, 7.924)]),
    'soft': dict(soften=3, hp=150, lp=3500, takes=[(392587, .671, .16), (392587, 2.286, .14), (392587, 3.885, .14)]),
    'tumble': dict(soften=2, hp=200, takes=[(475273, 12.130, .45), (475273, 4.097, .42), (475273, 8.122, .42), (475273, 10.104, .4)]),
    'domino': dict(soften=3, hp=250, lp=9000, takes=[(439454, .10, .55), (439454, 1.2, .5), (326470, .518, .7)]),
    'splash': dict(soften=2, hp=120, takes=[(637823, .551, 1.9), (398039, .178, 1.4)]),
    'splish': dict(soften=3, hp=200, takes=[(390391, 2.538, .5), (390391, 8.237, .36), (390391, 8.605, .6), (390391, 15.480, .6)]),
    'bubbles': dict(free=1, hp=200, takes=[(539823, .3, 1.1), (539823, 1.7, 1.1), (539823, 3.1, 1.1)]),
    'whistle': dict(free=1, hp=600, takes=[(538422, .02, .45)]),
    'whistleLong': dict(free=1, hp=600, takes=[(V + 'Edge-blown Aerophones/Ball Whistle|Short', 0, .8)]),
    'pop': dict(soften=5, hp=180, takes=[(415125, 0, .32), (563197, .02, .3), (178475, .08, .085)]),
    'twang': dict(soften=2, hp=120, takes=[(873217, .03, 1.1), (478730, .04, 1.2)]),
    'boing': dict(free=1, hp=150, takes=[(543641, .14, .75)]),
    'cork': dict(soften=2, hp=250, takes=[(622150, .116, .24), (757257, .035, .2), (202230, .195, .3)]),
    'cap': dict(soften=4, hp=500, lp=9000, takes=[(578870, .261, .5), (578870, 6.040, .45), (578870, 9.391, .45), (816751, .273, .5)]),
    'pillow': dict(soften=2, hp=70, takes=[(108521, 2.760, .5), (449443, 1.460, .4), (449443, 9.412, .4), (582114, .198, .5)]),
    'dart': dict(soften=2, hp=120, takes=[(540132, .365, .35), (540132, 2.269, .35), (62455, 6.841, .4)]),
    'whoosh': dict(free=1, hp=150, takes=[(427979, t - .12, .55) for t in (.285, 1.327, 2.330, 4.701, 9.205, 11.442)]),
    'coin': dict(soften=2, hp=400, takes=[(63524, .199, .8)]),
    'pen': dict(soften=2, hp=250, takes=[(321487, .02, .5)]),
    'popper': dict(soften=3, hp=120, takes=[(26349, .065, .45)]),
    'card': dict(soften=2, hp=250, takes=[(84322, .498, .32)]),
    'tape': dict(soften=2, hp=300, takes=[(140461, .02, .4), (121199, .01, .2)]),
    'click': dict(soften=4, hp=400, takes=[(V + 'Struck Idiophones/Woodblock|wood_click_mp', 0, .09)]),
    'block': dict(soften=3, hp=300, takes=[(V + 'Struck Idiophones/Woodblock|wood_click_f_rr1', 0, .2)]),
    'skate': dict(free=1, hp=300, takes=[(593623, .12, .85), (593623, 2.03, .8), (593623, 3.2, .95), (593623, 4.7, .8), (593623, 6.0, .62)]),
    'ski': dict(free=1, hp=250, takes=[(394003, t, .68) for t in (.32, 1.36, 2.30, 3.40, 4.48, 5.56)]),
    'crunch': dict(free=1, hp=120, takes=[(613849, .02, .42), (613849, 1.9, .36), (613849, 2.77, .4)]),
}
# Loops: steady stretches of a recording joined by crossfades, `over` on top (level in dB)
LOOPS = {
    'skate': dict(segs=[(379329, .6, 2.2), (379329, 5.3, 2.0)], xf=.2, hp=250, lp=9000),
    'ski': dict(segs=[(379331, 1.2, .66), (592379, .55, .7), (592379, 3.95, .9), (379331, 5.12, .4)], xf=.12, hp=250, lp=8000),
    'board': dict(segs=[(680075, 15.0, 2.3), (680075, 20.7, 1.3)], xf=.2, hp=200, lp=8000),
    'sled': dict(segs=[(718116, 22.0, 3.4)], xf=.25, hp=140, lp=6500),
    'slide': dict(segs=[(641391, 4.62, .6)], over=(432422, 8.93, .55, -9), xf=.1, hp=300, lp=9000),
    'brush': dict(segs=[(119129, 4.62, 2.6)], xf=.08, hp=400, lp=9000, keep=1),
    'wind': dict(segs=[(454092, 8.0, 6.0)], xf=.8, hp=120, lp=5000),
    'fan': dict(segs=[(573692, 14.0, 4.0)], xf=.5, hp=90, lp=4000),
    'water': dict(segs=[(438845, 22.2, 5.2)], xf=.4, hp=200, lp=8000, ride=.5),
}
# Rooms: beds [(source, start or None = the calmest stretch, level dB, hp, lp)], shots [(source, start, length, at s, level dB, pan)]; lufs: steady hiss and clocks lower
T = 40; XF = 2
AMB = {
    'hall': dict(lufs=-31, beds=[(608154, None, 0, 150, 9000)], shots=[]),
    'bathroom': dict(beds=[(641338, None, 0, 120, 9000)], loop=24, shots=[(543465, 7.2, 3.2, 12, -8, .4), (539823, .3, 1.2, 6, -8, -.3)]),
    'bedroom': dict(lufs=-29, beds=[(196267, None, -3, 80, 5000), (491754, None, -6, 1500, 8000)], shots=[(539823, .3, 1.2, 7, -3, -.3), (539823, 3.1, 1.2, 21, -3, -.3), (539823, 1.7, 1.2, 33, -5, -.2)]),
    'living': dict(lufs=-30, beds=[(211192, None, 0, 80, 7000)], shots=[(346319, .65, 2.1, 14, -8, -.5)]),
    'playroom': dict(lufs=-29, beds=[(196267, None, -2, 80, 6000)], shots=[(118816, None, 4, 9, 0, .5), (376195, None, 2.5, 27, -4, -.5), (V + 'Edge-blown Aerophones/Train Whistle, Toy|TrainMed_Short', 0, 1.0, 19, -5, .6)]),
    'december': dict(lufs=-30, beds=[(211192, None, -1, 80, 7000), (187292, None, -5, 80, 2500)], shots=[(V + 'Struck Idiophones/Sleigh Bells', 0, 1.0, 17, -12, -.6), (V + 'Struck Idiophones/Sleigh Bells', 0, 1.0, 17.4, -14, -.6), (V + 'Struck Idiophones/Sleigh Bells', 0, 1.0, 17.8, -15, -.6)]),
    'kitchenNight': dict(lufs=-30, beds=[(338115, None, 0, 60, 3500), (211192, None, -4, 600, 8000)], shots=[]),
    'kitchen': dict(lufs=-29, beds=[(473723, None, -2, 120, 7000), (608154, None, -4, 800, 8000)], loop=26, shots=[(665189, None, 2.2, 8, -4, .4), (565723, None, 1.6, 19, -7, -.4)]),
    'attic': dict(lufs=-30, beds=[(187292, None, 0, 70, 3000)], shots=[(397620, None, 2.6, 9, -2, .5), (346140, None, 2.2, 24, -4, -.5)]),
    'garage': dict(lufs=-32, beds=[(451174, None, 0, 70, 3000)], shots=[]),
    'fireside': dict(lufs=-29, beds=[(484338, None, 0, 120, 9000), (211192, None, -9, 600, 8000)], shots=[]),
}
# Instruments: folder, regex, MIDI notes to keep (nearest sample is used), seconds
INST = {
    'xyl': ('Struck Idiophones/Xylophone', None, (72, 77, 82, 87, 92, 97), .7),
    'glk': ('Struck Idiophones/Glockenspiel', None, (79, 86, 93, 100), 1.3),
    'rec': ('Edge-blown Aerophones/Baroque Soprano Recorder/Staccato', None, (72, 76, 80, 84, 88, 92), .32),
    'mar': ('Struck Idiophones/Marimba', 'med', (41, 47, 53, 59, 65), .6),
}

_c = {}
def raw(s, ch=1):
    k = (s, ch)
    if k in _c: return _c[k]
    if isinstance(s, str) and s.startswith(V): f, _, r = s[5:].partition('|'); x = vcsl.wav(vcsl.files(f, r or None)[0]); x = x if ch == 2 else x.mean(1)
    else:
        p = next(iter(glob.glob(os.path.join(LAB, 'raw', '*', f'{s}.mp3'))))
        r = subprocess.run([FF, '-v', 'error', '-i', p, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(r, np.float32).astype(np.float64); x = x.reshape(-1, 2) if ch == 2 else x
    _c[k] = x; return x
def hp(x, f, n=2): return sosfilt(butter(n, f, 'highpass', fs=SR, output='sos'), x, axis=0)
def lp(x, f, n=2): return sosfilt(butter(n, f, 'lowpass', fs=SR, output='sos'), x, axis=0)
def loud(x):
    """energy (dB) weighted roughly as the ear does, and as a phone speaker plays it: 250 Hz high-pass, +4 dB above 1.5 kHz"""
    y = hp(x, 250); y = y + .58 * hp(y, 1500, 1); return 10 * np.log10((y ** 2).sum() / SR + 1e-12)
def cut(s, t, d, free):
    x = raw(s)
    if free: y = x[int(t * SR):int((t + d) * SR)].copy(); n = int(.03 * SR); y[:n] *= np.linspace(0, 1, n)
    else:
        a = max(0, int((t - .012) * SR)); s = x[a:a + int(.045 * SR)]; e = np.abs(s); a = max(0, a + int(np.flatnonzero(e > e.max() * .05)[0]) - 40)
        y = x[a:a + int(d * SR)].copy(); y[:30] *= np.linspace(0, 1, 30)
    n = int(len(y) * (.35 if free else .45)); y[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2; return y
def even(y, q):
    if q < 1: c = np.abs(y).max() * q ** (1 / 3); y = np.tanh(y / c * 1.2) * c / 1.2
    return y * 10 ** (-loud(y) / 20)
def mp3(x, out, kbps):
    os.makedirs(os.path.dirname(out), exist_ok=True); tmp = out + '.tmp.wav'; sf.write(tmp, x.astype(np.float32), SR, subtype='FLOAT'); ch = 1 if x.ndim == 1 else 2
    subprocess.run([FF, '-v', 'error', '-y', '-i', tmp, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-ac', str(ch), out], check=True); os.remove(tmp)
    print(f'  {os.path.basename(out)}: {os.path.getsize(out) / 1024:.0f} KB, {len(x) / SR:.2f} s', flush=True)

def fx():
    pos = .2; out = [np.zeros(int(.2 * SR))]; D = {}
    for k, s in FX.items():
        ys = [hp(cut(*t, s.get('free')), s['hp']) for t in s['takes']]
        if 'lp' in s: ys = [lp(y, s['lp']) for y in ys]
        q = 10 ** (-s.get('soften', 0) / 20)
        for i in range(4): ys = [even(y, q if i < 3 else 1) for y in ys]
        m = max(np.abs(y).max() for y in ys); ys = [y * .8 / m for y in ys]; cuts = []
        for y in ys: cuts.append([round(pos, 3), round(len(y) / SR, 3)]); g = int(.1 * SR); out += [y, np.zeros(g)]; pos += (len(y) + g) / SR
        D[k] = dict(loud=round(loud(ys[0]), 1), cuts=cuts); print(f'  {k:12s} loud {D[k]["loud"]:6.1f} dB, {len(cuts)} takes')
    return D, np.concatenate(out)

def inst():
    pos = .1; out = [np.zeros(int(.1 * SR))]; D = {}
    for k, (f, rgx, keep, sec) in INST.items():
        S = vcsl.inst(f, rgx); have = sorted(S); rows = []
        for m in keep:
            n = min(have, key=lambda h: abs(h - m)); L = S[n]; x, true = L[sorted(L)[len(L) // 2]][0]
            if any(abs(r[0] - true) < .3 for r in rows): continue
            y = x[:int(sec * SR)].mean(1); w = int(len(y) * .5); y = y.copy(); y[-w:] *= np.cos(np.linspace(0, np.pi / 2, w)) ** 2; y = hp(y, 100); y = y * 10 ** (-loud(y) / 20); rows.append([round(float(true), 2), y])
        mx = max(np.abs(r[1]).max() for r in rows); L = []
        for true, y in rows: y = y * .8 / mx; L.append([true, round(pos, 3), round(len(y) / SR, 3)]); g = int(.08 * SR); out += [y, np.zeros(g)]; pos += (len(y) + g) / SR
        D[k] = dict(loud=round(loud(rows[0][1] * .8 / mx), 1), notes=L); print(' ', k, [r[0] for r in L], D[k]['loud'])
    return D, np.concatenate(out)

def flat(y, sec=.12):
    """level ridden flat over sec, and single crackles rounded off"""
    e = np.sqrt(uniform_filter1d(y ** 2, int(sec * SR), mode='reflect') + 1e-12); y = y / e * .1; return np.tanh(y / .4) * .4
def loops(game):
    D = {}
    for name, S in LOOPS.items():
        n = int(S['xf'] * SR); fi = np.sin(np.linspace(0, np.pi / 2, n)); fo = fi[::-1]; f = (lambda y: y * .1 / np.sqrt((y ** 2).mean())) if S.get('keep') else (lambda y: flat(y, S.get('ride', .12)))
        segs = [f(hp(raw(s), S['hp'], 4)[int(a * SR):int((a + d) * SR)]) for s, a, d in S['segs']]; y = segs[0]
        for q in segs[1:]: y = np.concatenate([y[:-n], y[-n:] * fo + q[:n] * fi, q[n:]])
        if 'over' in S:
            s, a, d, lv = S['over']; z = flat(hp(raw(s), S['hp'], 4)[int(a * SR):int((a + d) * SR)]); y = y + np.tile(z, len(y) // len(z) + 1)[:len(y)] * 10 ** (lv / 20)
        L = len(y) - n; loop = y[:L].copy(); loop[:n] = y[:n] * fi + y[L:] * fo
        e = env(np.tile(loop, 2), 80)[SR // 8:-SR // 8]; loop = lp(np.tile(loop, 3), S['lp'])[L:]; loop *= .1 / np.sqrt((loop ** 2).mean()); pk = np.abs(loop).max(); loop *= min(1, .9 / pk)
        D[name] = dict(loop=round(L / SR, 6), loud=round(loud(loop[:L]) - 10 * np.log10(L / SR), 1)); print(f'  {name}: loop {L / SR:.3f} s, level swing {20 * np.log10(e.max() / e.min()):.1f} dB, loud {D[name]["loud"]}/s')
        mp3(loop, os.path.join(game, f'audio/loops/{name}.mp3'), 80)
    return D

def calm(x, n):
    """start of the calmest n samples: no spikes, little swing"""
    m = x.mean(1); w = int(.4 * SR); hop = SR // 2; c = np.concatenate([[0], np.cumsum(m ** 2)]); idx = np.arange(0, len(m) - w, hop); e = 10 * np.log10((c[idx + w] - c[idx]) / w + 1e-12); pk = np.array([20 * np.log10(np.abs(m[i:i + w]).max() + 1e-9) for i in idx]); k = n // hop; best = (1e9, 0)
    for s in range(0, max(1, len(idx) - k)):
        E = e[s:s + k]; best = min(best, ((pk[s:s + k] - np.median(E)).max() * .5 + E.std() + .02 * (np.percentile(e, 90) - E.mean()), s * hop))
    return best[1]
def loudest(x, n):
    c = np.concatenate([[0], np.cumsum(x.mean(1) ** 2)]); hop = SR // 10; i = np.arange(0, max(1, len(x) - n), hop); return int(i[np.argmax(c[np.minimum(i + n, len(x))] - c[i])])
def rel(x): return 10 * np.log10((hp(x, 200) ** 2).mean() + 1e-12)
def amb(game):
    from musemix import lufs
    D = {}
    for room, S in AMB.items():
        t = S.get('loop', T); n = int((t + XF) * SR); y = np.zeros((n, 2))
        for s, a, lv, h, l in S['beds']:
            x = lp(hp(raw(s, 2), h), l)
            if len(x) < n: k = int(1.5 * SR); r = np.linspace(0, 1, k)[:, None] ** .5; z = x                       # too short: joined to itself
            while len(x) < n: x = np.concatenate([x[:-k], x[-k:] * r[::-1] + z[:k] * r, z[k:]])
            i = calm(x, n) if a is None else int(a * SR); b = x[i:i + n]; y[:len(b)] += b * 10 ** ((-40 + lv - rel(b)) / 20)
        for s, a, d, at, lv, pan in S['shots']:
            x = hp(raw(s, 2), 200); m = int(d * SR); i = loudest(x, m) if a is None else int(a * SR); b = x[i:i + m].copy(); f = min(int(.25 * SR), len(b) // 4); b[:f // 8] *= np.linspace(0, 1, f // 8)[:, None]; b[-f:] *= np.linspace(1, 0, f)[:, None]
            b = b.mean(1, keepdims=True) * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]); j = int(at * SR); y[j:j + len(b)] += b * 10 ** ((-36 + lv - rel(b)) / 20)
        L = lufs(y); y *= 10 ** ((S.get('lufs', -26) - L) / 20); pk = np.abs(y).max(); y = np.tanh(y / .7) * .7 if pk > .7 else y
        D[room] = dict(loop=t, xf=XF); print(f'  {room}: peak {20 * np.log10(pk):.1f} dB'); mp3(y, os.path.join(game, f'audio/amb/{room}.mp3'), 64)
    return D

def credits(game):
    meta = {str(json.load(open(f, encoding='utf-8'))['id']): json.load(open(f, encoding='utf-8')) for f in glob.glob(os.path.join(LAB, 'raw', '*', '*.json'))}
    use = {'fx.mp3': [t[0] for s in FX.values() for t in s['takes']], **{f'loops/{k}.mp3': [x[0] for x in s['segs']] + ([s['over'][0]] if 'over' in s else []) for k, s in LOOPS.items()}, **{f'amb/{k}.mp3': [b[0] for b in s['beds']] + [b[0] for b in s['shots']] for k, s in AMB.items()}}
    out = ['# Sound credits', '', 'Recordings: Freesound previews released under CC0 1.0 (public domain dedication), and samples of the Versilian Community', 'Sample Library (CC0 1.0, https://github.com/sgossner/VCSL). Credit is not required by the licence; it is given here with', 'thanks. Edited (cut, looped, filtered, levelled) for Tabletop Trials.', '']
    for f, ids in use.items():
        out.append(f'- `{f}`')
        for i in dict.fromkeys(map(str, ids)):
            if i.startswith(V): out.append(f'  - VCSL: {i[5:].split("|")[0]}'); continue
            d = meta[i]; assert 'publicdomain/zero' in d['license'], i
            t = re.sub(r' by [^ ]+$', '', re.sub(r'^Freesound - ', '', d['title'])); out.append(f"  - {t} by {d['user']} — {d['url']} ({d['license']})")
    out += ['- `inst.mp3`', '  - VCSL: ' + ', '.join(v[0] for v in INST.values()), '', '# Music credits', '', 'All music is original, composed for Tabletop Trials. Played by MuseScore 4 (https://musescore.org) with Muse Sounds', '(https://www.musehub.com) and its basic sound set, and with instruments of the Versilian Community Sample Library. The', 'footsteps in the sprint play the galop from Jacques Offenbach\'s "Orpheus in the Underworld" (1858, public domain).', '']
    open(os.path.join(game, 'audio', 'CREDITS.md'), 'w', encoding='utf-8', newline='\n').write('\n'.join(out)); print('  CREDITS.md', len(use) + 1, 'files')

if __name__ == '__main__':
    game = sys.argv[1]; what = sys.argv[2:] or ['fx', 'inst', 'loops', 'amb', 'credits']; js = os.path.join(game, 'js/data/sounds.js')
    D = json.loads(re.search(r'export default (.*);', open(js, encoding='utf-8').read(), re.S)[1]) if os.path.exists(js) else {}
    for w in what:
        print(w, flush=True)
        if w == 'fx': D['fx'], x = fx(); mp3(x, os.path.join(game, 'audio/fx.mp3'), 96)
        if w == 'inst': D['inst'], x = inst(); mp3(x, os.path.join(game, 'audio/inst.mp3'), 96)
        if w == 'loops': D['loops'] = loops(game)
        if w == 'amb': D['amb'] = amb(game)
        if w == 'credits': credits(game)
    body = '{\n' + ',\n'.join(f'  "{a}": {{\n' + ',\n'.join(f'    "{k}": {json.dumps(v)}' for k, v in b.items()) + '\n  }' for a, b in D.items()) + '\n}'
    open(js, 'w', encoding='utf-8', newline='\n').write('// Written by _dev/sound/tools/sounds.py: do not edit by hand. Times in seconds; loud: dB, as a phone speaker plays it.\nexport default ' + body + ';\n')
