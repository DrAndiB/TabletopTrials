"""One kit for the later tables: write parts once, let each be played by the instrument that suits it, mix, check, encode.

  B = Band('robot', 140, 36, chart, target=-16.5)
  lead = B.part('lead', 'surge:Leads/Square', level=-18, send=.2);  B.tune(lead, 0, ['E5:.5 B4:.5 ...', ...])
  B.finish()                       (python scores/robot.py [--encode ../..])

Players: 'surge:<patch>' (surge.py), 'vcsl:<folder>[|regex]' (vcsl.py; + '~' lets notes ring), 'muse:<kind>[:tech]' and
'basic:<kind>[:tech]' (MuseScore 4 with Muse Sounds or its basic set, rx.py; 'muse:egtr#Electric SC - Clean' names the instrument), 'kit:<name>' (KITS: one-shots by GM number).
Tunes are 'pitch:beats' per bar, r = rest, + = chord, a trailing ' = short, a trailing ! = accent.
Everything else (arp, block, pad, bassline, pattern ...) comes from song.py. level = LUFS of the part before the bus.
"""
import hashlib, json, os, re, subprocess, sys, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import song, rx, surge, vcsl
from song import Song, midi, chord, voicing, db, eq, comp, KICK, KICK2, STICK, SNARE, CLAP, ESNARE, HAT, PHAT, OHAT, CRASH, RIDE, RBELL, TAMB, SPLASH, COWBELL, LTOM, MTOM, HTOM, LFTOM, SHAKER
from mus import wrap, SR
from musemix import lufs, phone, rms, FF, TAIL, PRE
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d

GM2KIT = {}
for _k, _v in rx.KIT.items(): GM2KIT.setdefault(_v[0], _k)
GM2KIT.update({39: 'snare', 40: 'snare', 45: 'tom2', 47: 'tom2', 48: 'tom2', 55: 'crash2', 59: 'ride'})
# kinds the basic set needs on top of rx's: name, MusicXML sound, clef, transposition
rx.KIND.update({'hp': ('Harp', 'pluck.harp', ('G', 2, 0), None), 'acc': ('Accordion', 'keyboard.accordion', ('G', 2, 0), None),
                'nylon': ('Classical Guitar', 'pluck.guitar.nylon-string', ('G', 2, -1), (-7, -12)), 'tri': ('Triangle', 'metal.triangle', ('percussion', 3, 0), None),
                'sd': ('Snare Drum', 'drum.snare-drum', ('percussion', 3, 0), None), 'mar': ('Marimba', 'pitched-percussion.marimba', ('G', 2, 0), None),
                'xyl': ('Xylophone', 'pitched-percussion.xylophone', ('G', 2, 0), (7, 12)), 'hpd': ('Harpsichord', 'keyboard.harpsichord', ('G', 2, 0), None),
                'organ': ('Organ', 'keyboard.organ', ('G', 2, 0), None), 'cel': ('Celesta', 'keyboard.celesta', ('G', 2, 0), None), 'vib': ('Vibraphone', 'pitched-percussion.vibraphone', ('G', 2, 0), None)})
rx.PERC.update({'tri': 81, 'sd': 38})
OUD, QANUN = 'vcsl:Strumstick/Finger', 'vcsl:Zithers/Dan Tranh/Normal'   # the nearest CC0 relatives of an oud and a qanun
# one-shot kits: GM number -> (Surge patch, note, seconds, level dB)
P3 = 'patches_3rdparty/'
F = 'patches_factory/Percussion/'
KITS = {
    # four on the floor: 909-style kick and snare, tight hats
    'club': {KICK: (F + 'Kick 909ish', 36, .3, 0), CLAP: (P3 + 'Emu/Drums/T8 Clap', 36, .25, -3), SNARE: (P3 + 'Emu/Drums/T9 Snare', 36, .22, -2), HAT: (P3 + 'Emu/Drums/Hat Closed', 36, .08, -10),
             OHAT: (P3 + 'Emu/Drums/Hat Open', 36, .3, -12), CRASH: (P3 + 'Emu/Drums/T8 Cymbal', 36, 1.4, -8), SHAKER: (P3 + 'Slowboat/Drums/Shakers', 48, .1, -12), COWBELL: (P3 + 'Cybersoda/Drums/Classic 808 Cowbell', 48, .3, -10),
             LTOM: (P3 + 'Slowboat/Drums/Toms Electric', 36, .3, -4), MTOM: (P3 + 'Slowboat/Drums/Toms Electric', 48, .3, -5), HTOM: (P3 + 'Slowboat/Drums/Toms Electric', 55, .3, -6), STICK: (P3 + 'TNMG/Percussion/Electro Rimshot', 60, .1, -8)},
    # eighties: a rounder kick, a long snare, big toms
    'wave': {KICK: (P3 + 'Slowboat/Drums/Kick Analog 2', 36, .35, 0), SNARE: (P3 + 'Malfunction/Drums/Snare Pure', 48, .5, -1), CLAP: (P3 + 'Emu/Drums/T8 Clap', 36, .25, -4), HAT: (P3 + 'Emu/Drums/Hat Closed', 48, .07, -11),
             OHAT: (P3 + 'Emu/Drums/Hat Open', 48, .3, -13), CRASH: (P3 + 'Emu/Drums/T8 Cymbal', 48, 1.6, -8), SHAKER: (P3 + 'Slowboat/Drums/Shakers', 48, .1, -13), LTOM: (P3 + 'Slowboat/Drums/Toms 1', 40, .5, -3), MTOM: (P3 + 'Slowboat/Drums/Toms 1', 48, .5, -4), HTOM: (P3 + 'Slowboat/Drums/Toms 1', 55, .5, -5)},
    # hands on skin: darbuka strokes (doum = kick, tek = snare, ka = rim, slap = mtom), tambourine, frame drums, finger cymbals
    'darb': {KICK: ('vcsl:Darbuka|_1_hit_vl2', 0, .45, 0), SNARE: ('vcsl:Darbuka|_2_hit_vl2', 0, .2, -5), STICK: ('vcsl:Darbuka|_3_hit_vl1', 0, .15, -8), MTOM: ('vcsl:Darbuka|_4_hit_vl2', 0, .2, -4), CLAP: ('vcsl:Struck Idiophones/Claps|Clap_rr', 0, .15, -6),
             LTOM: ('vcsl:Frame Drum|HDrumL_Hit_v3', 0, .6, 0), HTOM: ('vcsl:Frame Drum|HDrumS_Hit_v3', 0, .5, -3), TAMB: ('vcsl:Tambourine 1|Hit_v2', 0, .28, -9), SHAKER: ('vcsl:Tambourine 1|Shake', 0, .26, -13), CRASH: ('vcsl:Finger Cymbals', 0, 2.2, -13)},
    # the jungle: bass drum, congas, log drums, wood block, shaker
    'jungle': {KICK: ('vcsl:Bass Drum 1|v5', 0, .4, 0), SNARE: ('vcsl:Conga|Quinto_HitN_v3', 0, .3, -3), MTOM: ('vcsl:Conga|Conga_HitN_v3', 0, .3, -2), LTOM: ('vcsl:Conga|Tumba_HitN_v3', 0, .3, -1), HTOM: ('vcsl:Slit Drum|Hi_MedM_v3', 0, .35, -4),
               STICK: ('vcsl:Struck Idiophones/Woodblock|click_f', 0, .15, -9), SHAKER: ('vcsl:Shaker, Small|HighFaster_(Down|Up)', 0, .16, -12), CLAP: ('vcsl:Struck Idiophones/Claps|Clap_rr', 0, .15, -6), CRASH: ('vcsl:Suspended Cymbal 1', 0, 1.8, -9)},
}


def limit(x, over=11.0):
    L = lufs(x)
    if not np.isfinite(L): return x
    c = db(L + over); w = int(.004 * SR); pk = maximum_filter1d(np.abs(x).max(1), 2 * w + 1); g = np.minimum(1, c / np.maximum(pk, 1e-9))
    return x * uniform_filter1d(minimum_filter1d(g, int(.03 * SR)), int(.02 * SR))[:, None]


def room(sec=1.4, rt=1.0, seed=4):
    r = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR; ir = r.standard_normal((n, 2)) * np.exp(-6.91 * t / rt)[:, None]; ir[:int(.012 * SR)] = 0
    ir = sosfilt(butter(2, [250, 5500], 'bandpass', fs=SR, output='sos'), ir, axis=0); return ir / np.sqrt((ir ** 2).sum(0)).max()


class BPart:
    def __init__(s, band, name, player, level, final, send, width, pan, bus, **kw):
        s.band, s.name, s.player, s.level, s.final, s.send, s.width, s.pan, s.fx, s.kw = band, name, player, level, final, send, width, pan, bus, kw
        s.notes = []; s.arts = {}; s.ch = 9 if player.startswith(('kit', 'muse:kit', 'basic:kit')) or player.split(':')[1] in rx.PERC else 0; s.ride = []
    def add(s, beat, dur, m, vel, art=()):
        s.notes.append((float(beat), float(dur), int(m), max(1, min(127, int(vel)))))
        if art: s.arts[(round(float(beat) * 12), int(m))] = list(art)


class Band(Song):
    def __init__(s, name, bpm, bars, chart, meter=4, target=-16.0, final_up=1.0, seed=1, scale=None):
        super().__init__(name, bpm, bars, meter, TAIL, seed); s.set_chart(chart); s.target, s.final_up = target, final_up
        if scale: s.scale = scale

    def part(s, name, player, level, final=False, send=.12, width=1.0, pan=0.0, fx=None, **kw):
        P = BPart(s, name, player, level, final, send, width, pan, fx, **kw); (s.fin if final else s.main)[name] = P; return P

    def tune(s, part, bar, bars, vel=92, shift=0, legato=.95):
        """bars of text from bar (0-based); part may be a list to double"""
        for P in (part if isinstance(part, (list, tuple)) else [part]):
            for i, txt in enumerate(bars):
                t = (bar + i) * s.meter; 
                for tok in (txt or f'r:{s.meter}').split():
                    p, d = tok.split(':'); mk = re.search(r"['!]*$", d)[0]; d = float(d[:len(d) - len(mk)])
                    if p != 'r':
                        for q in p.split('+'): P.add(t, d * (.5 if "'" in mk else legato), midi(q) + shift, vel + (12 if '!' in mk else 0), (['staccato'] if "'" in mk else []) + (['accent'] if '!' in mk else []))
                    t += d
                assert abs(t - (bar + i + 1) * s.meter) < 1e-6, (P.name, bar + i, txt, t - (bar + i) * s.meter)

    def bassline(s, part, *a, **k):
        """song.py's bass lines; its flat seventh becomes the sixth where the key has no flat seventh"""
        super().bassline(part, *a, **k)
        for i, (t, d, m, v) in enumerate(part.notes):
            r, q = chord(s.chord_at(t))[:2]
            if (m - r) % 12 == 10 and m % 12 not in s.scale and 10 not in [x % 12 for x in q]: part.notes[i] = (t, d, m - 1, v)

    def comp_(s, part, pat, center, n=3, vel=80, length=None, only=None, sub=4):
        """chords on a rhythm string, 'x' hit, 'o' softer; the length runs to the next sign unless given"""
        for b in range(s.bars):
            if only and not only(b): continue
            for i, c in enumerate(pat):
                if c in '.-': continue
                t = b * s.meter + i / sub; j = i + 1
                while j < len(pat) and pat[j] == '.': j += 1
                for m in voicing(s.chord_at(t), center, n): part.add(t, length or (j - i) / sub * .92, m, vel if c == 'x' else vel * .72)

    def drums(s, part, bars, **rows):
        """drums(kit, range(0, 8), kick='x...x...', snare='....x...')"""
        N = dict(kick=KICK, snare=SNARE, clap=CLAP, hat=HAT, ohat=OHAT, crash=CRASH, ride=RIDE, tamb=TAMB, shaker=SHAKER, rim=STICK, cow=COWBELL, ltom=LTOM, mtom=MTOM, htom=HTOM)
        V = dict(kick=108, snare=100, clap=96, hat=72, ohat=76, crash=92, ride=76, tamb=74, shaker=66, rim=80, cow=78, ltom=98, mtom=96, htom=94)
        for b in bars:
            for k, pat in rows.items():
                sub = len(pat) / s.meter
                for i, c in enumerate(pat):
                    if c in '.-': continue
                    part.add(b * s.meter + i / sub, .2, N.get(k, k), V.get(k, 90) * {'x': 1, 'o': .6, 'X': 1.15}[c])

    # ------------------------------------------------------------ players
    def play(s, P):
        kind, _, arg = P.player.partition(':'); n = s.n + round(PRE * SR); key = hashlib.sha1(json.dumps([P.player, sorted(P.notes), sorted((k, v) for k, v in P.arts.items()), s.bpm, s.bars, s.meter, P.kw, KITS.get(arg)], default=str).encode()).hexdigest()[:14]
        d = os.path.join(s.out, 'parts'); os.makedirs(d, exist_ok=True); w = os.path.join(d, P.name + '.wav'); kf = w[:-4] + '.key'
        if os.path.exists(w) and os.path.exists(kf) and open(kf).read() == key: return sf.read(w, always_2d=True)[0]
        beats = s.end; notes = sorted(P.notes)
        if kind == 'surge':
            x = surge.play(arg, [(a, l, m, v) for a, l, m, v in notes], s.bpm, beats, tail=TAIL, pre=PRE, **P.kw)
        elif kind == 'vcsl':
            f, _, rgx = arg.partition('|'); ring = f.endswith('~'); x = np.zeros((n, 2)); y = vcsl.play(f.rstrip('~'), notes, s.bpm, s.n, only=rgx or None, ring=ring, **P.kw); x[round(PRE * SR):] = y
        elif kind == 'kit': x = s.kit(KITS[arg], notes, n)
        elif kind in ('muse', 'basic'): x = s.muse(P, kind, arg, notes, n)
        else: raise ValueError(P.player)
        y = np.zeros((n, 2)); y[:min(n, len(x))] = x[:n]; sf.write(w, y.astype(np.float32), SR, subtype='FLOAT'); open(kf, 'w').write(key); return y

    def kit(s, K, notes, n):
        x = np.zeros((n + SR, 2)); shots = {}
        for a, _, m, v in notes:
            if m not in shots:
                pt, nt, sec, lv = K[m]
                if pt.startswith('vcsl:'):
                    f, _, r = pt[5:].partition('|'); y = [vcsl.wav(q)[:int(sec * SR)] for q in vcsl.files(f, r or None)]
                else: y = [surge.play(pt, [(0, sec * .9, nt, 110)], 60, sec, tail=.1)]
                sh = []
                for q in y:
                    q = q.copy(); k = np.abs(q).max(1); i = int(np.argmax(k > k.max() * .02)); q = q[max(0, i - 20):int(i + sec * SR)]; w = min(len(q), int(.25 * sec * SR)); q[-w:] *= np.linspace(1, 0, w)[:, None]; sh.append(q / (np.abs(q).max() + 1e-9) * .5 * db(lv))
                shots[m] = [sh, 0]
            sh, c = shots[m]; q = sh[c % len(sh)]; shots[m][1] += 1; i = round(PRE * SR) + max(0, int(a * s.beat * SR)); e = min(len(x), i + len(q)); x[i:e] += q[:e - i] * (v / 100) ** 1.6
        return x[:n]

    def muse(s, P, kind, arg, notes, n):
        arg, _, sound = arg.partition('#'); k, _, tech = arg.partition(':'); LEAD = 2; g = {}; perc = k in rx.PERC; q = lambda v: round(v * 12) / 12
        for a, l, m, v in notes: g.setdefault(round(a * 12), []).append((l, m, v))
        ts = sorted(g); part = rx.Part(k); cur = None
        for i, t in enumerate(ts):
            L = g[t]; l = max(x[0] for x in L); v = np.mean([x[2] for x in L]); nx = (ts[i + 1] if i + 1 < len(ts) else s.end * 12) - t
            art = P.arts.get((t, L[0][1]), []); l = round(l * 12) * 2 if 'staccato' in art else round(l * 12 / .95 / 3) * 3 or 3
            if nx % 3 or t % 3: l = min(l, nx)                                 # triplets
            dyn = next(q for lim, q in ((45, 'p'), (62, 'mp'), (82, 'mf'), (100, 'f'), (200, 'ff')) if v < lim); a = {}
            if dyn != cur: a['dyn'] = cur = dyn
            if i == 0 and tech: a['tech'] = tech
            if art: a['art'] = art
            ps = sorted({x[1] for x in L}); ps = [60] if perc else [GM2KIT[p] for p in ps] if k == 'kit' else ps
            part.add(rx.F(t, 12) + LEAD * s.meter, rx.F(max(1, min(l, nx)), 12), ps, **a)
        sc = rx.Score(s.name, [(s.meter, 4)] * (LEAD + s.bars + 2), [(0, s.bpm)], [part], flats=getattr(s, 'flats', False)); d = os.path.join(s.out, 'ms'); rx.render(sc, d, P.name, 'Muse Sounds' if kind == 'muse' else 'MuseScore Basic', sound=sound or None)
        import mido
        got = []; t = 0
        for m in mido.MidiFile(os.path.join(d, P.name + '.mid')):
            t += m.time
            if m.type == 'note_on' and m.velocity: got.append((t, m.note))
        exp = [(float(e.start) * s.beat, rx.PERC[k] if perc else rx.KIT[p][0] if k == 'kit' else p) for e in part.events for p in e.pitches]; miss = 0
        for t, p in exp:
            h = next((x for x in got if x[1] == p and abs(x[0] - t) < .03), None)
            if h: got.remove(h)
            else: miss += 1
        print(f'  {P.name}: {len(exp)} notes written, {miss} missing from the render', flush=True); s.miss = getattr(s, 'miss', 0) + miss
        x, sr = sf.read(os.path.join(d, P.name + '-raw.wav'), always_2d=True)
        if sr != SR: x = surge_resample(x, sr)
        a = round((LEAD * s.meter * s.beat - PRE) * SR); return x[a:a + n]

    # ------------------------------------------------------------ mix
    def layer(s, parts):
        n = s.n + round(PRE * SR); dry, wet, solo = np.zeros((n, 2)), np.zeros((n, 2)), {}
        for P in parts.values():
            if not P.notes: continue
            x = s.play(P); m = x.mean(1, keepdims=True); x = m + (x - m) * P.width
            if P.fx: x = P.fx(x)
            l = lufs(x[:s.n_loop])
            if not np.isfinite(l): print('  SILENT:', P.name); continue
            x = x * db(P.level - l)
            for a, b, g in P.ride:                                             # (first bar, last bar + 1, dB)
                i, j = round(a * s.meter * s.beat * SR), round(b * s.meter * s.beat * SR); x[i:j] *= db(g)
            t = (P.pan + 1) * np.pi / 4; x = x * np.array([np.cos(t), np.sin(t)]) * 2 ** .5; dry += x; wet += x * P.send; solo[P.name] = x
        return dry + fftconvolve(wet, room(), axes=0)[:n] * .5, solo

    def finish(s, lead=None, bus=None):
        bad = s.check_key(getattr(s, 'scale', set(range(12))))
        main, so = s.layer(s.main); fin, sf_ = s.layer(s.fin); n = s.n_loop; pre = round(PRE * SR)
        bus = bus or (lambda x: eq(eq(comp(eq(x, 'highpass', 55), thr=-20, ratio=2.2, att=.012, rel=.15), 'lowshelf', 250, .7, -3), 'peak', 2000, .6, 1.5))
        end = np.ones(len(main)); k = int(.8 * SR); end[-k:] = np.linspace(1, 0, k) ** 2
        cut = lambda x: (bus(x) * end[:, None])[:n + int(TAIL * SR)]
        main = limit(cut(main)); main *= db(s.target - lufs(wrap(main, n))); fin = limit(cut(fin)) if sf_ else np.zeros_like(main)
        if sf_:                                                                # the layer as loud as it takes to lift the whole by final_up
            fin *= db(s.target - 3 - lufs(wrap(fin, n))); lo, hi = -15, 10
            for _ in range(7):
                g = (lo + hi) / 2; u = lufs(wrap(main + fin * db(g), n)) - s.target; lo, hi = (g, hi) if u < s.final_up else (lo, g)
            fin *= db((lo + hi) / 2)
        pk = np.abs(main + fin).max(); os.makedirs(s.out, exist_ok=True); w = lambda f, x: sf.write(os.path.join(s.out, f), x, SR, subtype='PCM_16')
        L, both = wrap(main, n), wrap(main + fin, n); w('main.wav', main * min(1, .97 / pk)); w('final.wav', fin * min(1, .97 / pk)); w('preview-loop.wav', np.concatenate([L] * 2) * min(1, .9 / pk)); w('preview-final.wav', both * min(1, .9 / pk))
        print(f'{s.name}: loop {n / SR:.6f} s | main {lufs(L):.1f} LUFS | with final {lufs(both):.1f} | peak {20 * np.log10(pk):.1f} dBFS' + ('  TOO HOT, scaled' if pk > .97 else ''))
        bar = n / s.bars; secs = [(a, min(a + 4, s.bars)) for a in range(0, s.bars, 4)]; sec = lambda x, a, b: x[round(a * bar):round(b * bar)]; row = lambda x, f: ' '.join(f'{f(sec(x, a, b)):5.1f}' for a, b in secs)
        print('  every 4 bars, LUFS:', row(L, lufs), '| final', row(both, lufs)); print('  phone speaker, dB:', row(L, lambda x: rms(phone(x))), '| final', row(both, lambda x: rms(phone(x))))
        if lead:
            bp = lambda x: sosfilt(butter(2, [500, 4000], 'bandpass', fs=SR, output='sos'), x.mean(1)); ld = bp(sum(so[k] for k in lead)); rs = bp(sum(v for k, v in so.items() if k not in lead)); print('  tune against the rest:', row(np.stack([ld, rs], 1), lambda x: rms(x[:, 0]) - rms(x[:, 1])))
        F = np.abs(np.fft.rfft(L.mean(1))) ** 2; fr = np.fft.rfftfreq(n, 1 / SR); bl = lambda a, b: 10 * np.log10(F[(fr >= a) & (fr < b)].sum() / F.sum()); ed = np.concatenate([L[-SR:], L[:SR]]); d = np.abs(np.diff(ed, axis=0)).max(1)
        print(f'  bands <300 {bl(20, 300):.1f}, .3-1k {bl(300, 1000):.1f}, 1-4k {bl(1000, 4000):.1f}, >4k {bl(4000, 16000):.1f} | mono loss {rms(L.mean(1)) - rms(L):.1f} dB | seam step {d[SR - 1]:.3f} (largest nearby {d.max():.3f}) | off-key {len(bad)} | missing {getattr(s, "miss", 0)}')
        if '--encode' in sys.argv:
            d = os.path.join(sys.argv[sys.argv.index('--encode') + 1], 'audio', 'music')
            for f, o, k in (('main.wav', s.name + '.mp3', 96), ('final.wav', s.name + '-final.mp3', 96)):
                if f == 'final.wav' and not sf_: continue
                o = os.path.join(d, o); subprocess.run([FF, '-v', 'error', '-y', '-i', os.path.join(s.out, f), '-c:a', 'libmp3lame', '-map_metadata', '-1', '-b:a', f'{k}k', o], check=True); print('  wrote', os.path.basename(o), os.path.getsize(o) // 1024, 'KB')
        return round(n / SR, 6)


def surge_resample(x, sr):
    from scipy.signal import resample_poly
    return resample_poly(x, SR // 100, sr // 100, axis=0)
