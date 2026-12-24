"""A small MusicXML writer for rock band + orchestra sketches, aimed at MuseScore 4 and Muse Sounds.

Music is given as events on a continuous timeline in quarter notes:
    ev(start, dur, pitches, **attrs)   pitches: MIDI numbers (sounding pitch), or drum names for the kit, [] for nothing
attrs: dyn='mf', art=['accent','staccato','strong-accent','tenuto'], tech='distortion' (staff text, turned into a
playing technique in the .mscz), wedge='<' / '>' / 'stop', trem=3 (single-note tremolo strokes), text='...' (plain text).
The writer splits notes at bar lines and into writable values, tying the pieces; rests fill the gaps.
"""
import math, re, zipfile, subprocess, shutil, os
from dataclasses import dataclass, field
from fractions import Fraction as F
from xml.sax.saxutils import escape

DIV = 12                                  # divisions per quarter: 16ths and 8th-note triplets
STEPS = ['C', 'C', 'D', 'D', 'E', 'F', 'F', 'G', 'G', 'A', 'A', 'B']
ALT_SHARP = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0]
FLAT = {1: ('D', -1), 3: ('E', -1), 6: ('G', -1), 8: ('A', -1), 10: ('B', -1)}
LETTERS = 'CDEFGAB'

# drum kit: name -> (GM note, display step, display octave, notehead)
KIT = {'kick': (36, 'F', 4, None), 'kick2': (35, 'E', 4, None), 'snare': (38, 'C', 5, None), 'rim': (37, 'C', 5, 'x'),
       'hat': (42, 'G', 5, 'x'), 'hato': (46, 'G', 5, 'circle-x'), 'hatp': (44, 'D', 4, 'x'), 'ride': (51, 'F', 5, 'x'),
       'bell': (53, 'F', 5, 'diamond'), 'crash': (49, 'A', 5, 'x'), 'crash2': (57, 'B', 5, 'x'), 'china': (52, 'C', 6, 'x'),
       'tom1': (50, 'E', 5, None), 'tom2': (48, 'D', 5, None), 'ftom': (43, 'A', 4, None), 'ftom2': (41, 'G', 4, None)}

# kind -> (part name, instrument-sound, clef (sign, line, octave change), transpose (diatonic, chromatic) or None, drums)
KIND = {
    'picc': ('Piccolo', 'wind.flutes.flute.piccolo', ('G', 2, 0), (7, 12)),
    'fl': ('Flutes', 'wind.flutes.flute', ('G', 2, 0), None),
    'ob': ('Oboes', 'wind.reed.oboe', ('G', 2, 0), None),
    'cl': ('Clarinets', 'wind.reed.clarinet.bflat', ('G', 2, 0), (-1, -2)),
    'bn': ('Bassoons', 'wind.reed.bassoon', ('F', 4, 0), None),
    'hn': ('Horns', 'brass.french-horn', ('G', 2, 0), (-4, -7)),
    'tpt': ('Trumpets', 'brass.trumpet.bflat', ('G', 2, 0), (-1, -2)),
    'tbn': ('Trombones', 'brass.trombone', ('F', 4, 0), None),
    'btbn': ('Bass Trombone', 'brass.trombone.bass', ('F', 4, 0), None),
    'tba': ('Tuba', 'brass.tuba', ('F', 4, 0), None),
    'timp': ('Timpani', 'drum.timpani', ('F', 4, 0), None),
    'glk': ('Glockenspiel', 'pitched-percussion.glockenspiel', ('G', 2, 0), (14, 24)),
    'cym': ('Crash Cymbals', 'metal.cymbal.crash', ('percussion', 3, 0), None),
    'bd': ('Bass Drum', 'drum.bass-drum', ('percussion', 3, 0), None),
    'tamt': ('Tam-tam', 'metal.tamtam', ('percussion', 3, 0), None),
    'pno': ('Piano', 'keyboard.piano', ('G', 2, 0), None),
    'sop': ('Sopranos', 'voice.soprano', ('G', 2, 0), None), 'alt': ('Altos', 'voice.alto', ('G', 2, 0), None),
    'ten': ('Tenors', 'voice.tenor', ('G', 2, -1), (-7, -12)), 'bas': ('Basses', 'voice.bass', ('F', 4, 0), None),
    'vn1': ('Violins 1', None, ('G', 2, 0), None), 'vn2': ('Violins 2', None, ('G', 2, 0), None),
    'va': ('Violas', None, ('C', 3, 0), None), 'vc': ('Violoncellos', None, ('F', 4, 0), None),
    'cb': ('Contrabasses', None, ('F', 4, 0), (-7, -12)),
    'egtr': ('Electric Guitar', 'pluck.guitar.electric', ('G', 2, -1), (-7, -12)),
    'egtr2': ('Electric Guitar 2', 'pluck.guitar.electric', ('G', 2, -1), (-7, -12)),
    'ebass': ('Electric Bass', 'pluck.bass.electric', ('F', 4, -1), (-7, -12)),
    'kit': ('Drumset', 'drum.group.set', ('percussion', 3, 0), None),
}
# single percussion parts: the drum note MuseScore's map uses (midi-unpitched is this + 1)
PERC = {'cym': 57, 'bd': 36, 'tamt': 52}


@dataclass
class Ev:
    start: F
    dur: F
    pitches: list
    attrs: dict = field(default_factory=dict)


def ev(start, dur, pitches=(), **attrs):
    p = list(pitches) if isinstance(pitches, (list, tuple)) else [pitches]
    return Ev(F(start).limit_denominator(48), F(dur).limit_denominator(48), p, attrs)


@dataclass
class Part:
    kind: str
    events: list = field(default_factory=list)
    name: str = None
    def add(self, *a, **k): self.events.append(ev(*a, **k)); return self


@dataclass
class Score:
    title: str
    bars: list                                   # [(num, den)] per bar
    tempi: list                                  # [(start quarter, bpm per quarter)]
    parts: list
    flats: bool = False


def spell(m, flats):
    pc, octv = m % 12, m // 12 - 1
    if flats and pc in FLAT: step, alt = FLAT[pc]
    else: step, alt = STEPS[pc], ALT_SHARP[pc]
    return step, alt, octv


def transpose_spelled(step, alt, octv, midi, diatonic, chromatic):
    """written = sounding - interval"""
    i = LETTERS.index(step) - diatonic; o = octv + math.floor(i / 7); i %= 7
    target = midi - chromatic; nat = (o + 1) * 12 + [0, 2, 4, 5, 7, 9, 11][i]
    return LETTERS[i], target - nat, o


TYPES = [(F(4), 'whole', 0), (F(3), 'half', 1), (F(2), 'half', 0), (F(3, 2), 'quarter', 1), (F(1), 'quarter', 0),
         (F(3, 4), 'eighth', 1), (F(1, 2), 'eighth', 0), (F(3, 8), '16th', 1), (F(1, 4), '16th', 0), (F(1, 8), '32nd', 0)]
TRIP = [(F(2, 3), 'quarter'), (F(1, 3), 'eighth'), (F(1, 6), '16th')]


def pieces(start, dur, bar_start):
    """split a span inside one bar into writable values, aligned to beats where possible"""
    out = []; t = start; end = start + dur
    while t < end:
        rem = end - t; pos = t - bar_start
        for v, name, dots in TYPES:
            if v <= rem and (pos % min(v, F(1)) == 0 or v < 1):
                out.append((t, v, name, dots, None)); t += v; break
        else:
            for v, name in TRIP:
                if v <= rem + F(1, 1000):
                    out.append((t, v, name, 0, 'trip')); t += v; break
            else: raise ValueError(f'cannot write {rem} at {t}')
    return out


def write(score, path):
    bar_starts = [F(0)]
    for n, d in score.bars: bar_starts.append(bar_starts[-1] + F(4 * n, d))
    total = bar_starts[-1]
    pl, body = [], []
    for pi, part in enumerate(score.parts):
        pid = f'P{pi + 1}'
        name, sound, clef, tr = KIND[part.kind][:4]; name = part.name or name
        drums = part.kind == 'kit'; perc = part.kind in PERC
        insts = ''
        if drums:
            used = sorted({p for e in part.events for p in e.pitches}, key=lambda k: KIT[k][0])
            for k in used: insts += f'<score-instrument id="{pid}-{k}"><instrument-name>{k}</instrument-name><instrument-sound>{sound}</instrument-sound></score-instrument>'
            insts += ''.join(f'<midi-instrument id="{pid}-{k}"><midi-channel>10</midi-channel><midi-unpitched>{KIT[k][0] + 1}</midi-unpitched></midi-instrument>' for k in used)
        else:
            snd = f'<instrument-sound>{sound}</instrument-sound>' if sound else ''
            insts = f'<score-instrument id="{pid}-I1"><instrument-name>{escape(name)}</instrument-name>{snd}</score-instrument>'
            if perc: insts += f'<midi-instrument id="{pid}-I1"><midi-channel>10</midi-channel><midi-unpitched>{PERC[part.kind] + 1}</midi-unpitched></midi-instrument>'
        pl.append(f'<score-part id="{pid}"><part-name>{escape(name)}</part-name>{insts}</score-part>')
        evs = sorted(part.events, key=lambda e: e.start)
        meas = []
        for bi, (num, den) in enumerate(score.bars):
            b0, b1 = bar_starts[bi], bar_starts[bi + 1]
            x = [f'<measure number="{bi + 1}">']
            if bi == 0 or score.bars[bi - 1] != (num, den) or bi == 0:
                attr = f'<attributes>' + (f'<divisions>{DIV}</divisions><key><fifths>0</fifths></key>' if bi == 0 else '') + f'<time><beats>{num}</beats><beat-type>{den}</beat-type></time>'
                if bi == 0:
                    s, l, oc = clef
                    attr += f'<clef><sign>{s}</sign>' + (f'<line>{l}</line>' if s != 'percussion' else '') + (f'<clef-octave-change>{oc}</clef-octave-change>' if oc else '') + '</clef>'
                    if tr: attr += f'<transpose><diatonic>{tr[0]}</diatonic><chromatic>{tr[1]}</chromatic></transpose>'
                attr += '</attributes>'
                x.append(attr)
            if pi == 0:
                for t, bpm in score.tempi:
                    if b0 <= t < b1:
                        off = int((t - b0) * DIV)
                        x.append(f'<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>{bpm:g}</per-minute></metronome></direction-type>'
                                 + (f'<offset>{off}</offset>' if off else '') + f'<sound tempo="{bpm:g}"/></direction>')
            # notes in this bar
            cur = b0
            inbar = [e for e in evs if e.start < b1 and e.start + e.dur > b0]
            for e in inbar:
                s = max(e.start, b0); en = min(e.start + e.dur, b1)
                if s < cur: continue                                  # overlapping events in one part are not supported
                if s > cur:
                    for t, v, nm, dots, tp in pieces(cur, s - cur, b0): x.append(note_xml(None, v, nm, dots, tp, part, pid, score, {}))
                first_piece = True
                ps = pieces(s, en - s, b0)
                for k, (t, v, nm, dots, tp) in enumerate(ps):
                    a = dict(e.attrs) if (first_piece and s == e.start) else {}
                    tie_start = (k < len(ps) - 1) or (en < e.start + e.dur)
                    tie_stop = (k > 0) or (s > e.start)
                    if first_piece and s == e.start: x.extend(directions(a))
                    if e.attrs.get('trem'): a['trem'] = e.attrs['trem']
                    x.append(note_xml(e.pitches, v, nm, dots, tp, part, pid, score, a, tie_start, tie_stop))
                    first_piece = False
                if en == e.start + e.dur and e.attrs.get('wedge_end'):
                    x.append('<direction><direction-type><wedge type="stop"/></direction-type></direction>')
                cur = en
            if cur < b1:
                if cur == b0 and not inbar:
                    x.append(f'<note><rest measure="yes"/><duration>{int((b1 - b0) * DIV)}</duration><voice>1</voice></note>')
                else:
                    for t, v, nm, dots, tp in pieces(cur, b1 - cur, b0): x.append(note_xml(None, v, nm, dots, tp, part, pid, score, {}))
            x.append('</measure>')
            meas.append(''.join(x))
        body.append(f'<part id="{pid}">' + '\n'.join(meas) + '</part>')
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n'
           f'<score-partwise version="4.0"><work><work-title>{escape(score.title)}</work-title></work><part-list>{"".join(pl)}</part-list>\n' + '\n'.join(body) + '</score-partwise>')
    open(path, 'w', encoding='utf-8').write(xml)


def directions(a):
    out = []
    if a.get('dyn'): out.append(f'<direction placement="below"><direction-type><dynamics><{a["dyn"]}/></dynamics></direction-type></direction>')
    if a.get('wedge') in ('<', '>'): out.append(f'<direction placement="below"><direction-type><wedge type="{"crescendo" if a["wedge"] == "<" else "diminuendo"}"/></direction-type></direction>')
    if a.get('wedge') == 'stop': out.append('<direction><direction-type><wedge type="stop"/></direction-type></direction>')
    for key in ('tech', 'text'):
        if a.get(key): out.append(f'<direction placement="above"><direction-type><words>{escape(a[key])}</words></direction-type></direction>')
    return out


def note_xml(pitches, v, nm, dots, tp, part, pid, score, a, tie_start=False, tie_stop=False):
    d = int(v * DIV)
    tm = '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' if tp else ''
    dot = '<dot/>' * dots
    if not pitches:
        return f'<note><rest/><duration>{d}</duration><voice>1</voice><type>{nm}</type>{dot}{tm}</note>'
    out = []
    tr = KIND[part.kind][3]
    for i, p in enumerate(pitches):
        chord = '<chord/>' if i else ''
        if part.kind == 'kit':
            gm, st, oc, head = KIT[p]
            pitch = f'<unpitched><display-step>{st}</display-step><display-octave>{oc}</display-octave></unpitched>'
            inst = f'<instrument id="{pid}-{p}"/>'; nh = f'<notehead>{head}</notehead>' if head else ''
        elif part.kind in PERC:
            pitch = '<unpitched><display-step>C</display-step><display-octave>5</display-octave></unpitched>'; inst = f'<instrument id="{pid}-I1"/>'; nh = ''
        else:
            step, alt, octv = spell(p, score.flats)
            if tr: step, alt, octv = transpose_spelled(step, alt, octv, p, *tr)
            pitch = f'<pitch><step>{step}</step>' + (f'<alter>{alt}</alter>' if alt else '') + f'<octave>{octv}</octave></pitch>'; inst = ''; nh = ''
        ties = ('<tie type="stop"/>' if tie_stop else '') + ('<tie type="start"/>' if tie_start else '')
        nots = []
        if tie_stop: nots.append('<tied type="stop"/>')
        if tie_start: nots.append('<tied type="start"/>')
        if i == 0:
            arts = ''.join(f'<{x}/>' for x in a.get('art', []))
            if arts: nots.append(f'<articulations>{arts}</articulations>')
            if a.get('trem'): nots.append(f'<ornaments><tremolo type="single">{a["trem"]}</tremolo></ornaments>')
            if a.get('fermata'): nots.append('<fermata/>')
        notations = f'<notations>{"".join(nots)}</notations>' if nots else ''
        stem = '<stem>up</stem>' if part.kind == 'kit' else ''
        out.append(f'<note>{chord}{pitch}<duration>{d}</duration>{ties}{inst}<voice>1</voice><type>{nm}</type>{dot}{tm}{stem}{nh}{notations}</note>')
    return ''.join(out)


# ------------------------------------------------------------------ MuseScore
MS = os.environ.get('MUSESCORE', r'C:\Program Files\MuseScore 4\bin\MuseScore4.exe')
TECH = {'distortion': 'distortion', 'dist.': 'distortion', 'overdrive': 'overdrive', 'clean': 'natural', 'pizz.': 'pizzicato', 'arco': 'natural',
        'harmonics': 'harmonics', 'con sord.': 'mute', 'senza sord.': 'open', 'trem.': 'tremolo', 'normal': 'natural'}


def ms(*args, timeout=3600):
    r = subprocess.run([MS, *map(str, args)], capture_output=True, text=True, timeout=timeout)
    if r.returncode != 0: print(r.stdout[-1500:], r.stderr[-1500:]); raise SystemExit(f'MuseScore failed: {args}')


def fix_mscz(path):
    """staff texts that name a technique become playing techniques; fermatas get no extra time; flute/alto ids that lack Muse Sounds renamed"""
    z = zipfile.ZipFile(path); files = {n: z.read(n) for n in z.namelist()}; z.close()
    name = next(n for n in files if n.endswith('.mscx')); s = files[name].decode('utf-8')
    n_tech = 0
    def tech(m):
        nonlocal n_tech
        inner, text = m.group(1), m.group(2)
        plain = re.sub('<[^>]+>', '', text).strip().lower()
        tt = TECH.get(plain)
        if not tt: return m.group(0)
        n_tech += 1
        return f'<PlayTechAnnotation>{inner}<playTechType>{tt}</playTechType>\n<text>{text}</text>\n</PlayTechAnnotation>'
    s = re.sub(r'<StaffText>(.*?)<text>(.*?)</text>\s*</StaffText>', tech, s, flags=re.S)
    s = re.sub(r'<timeStretch>[0-9.]+</timeStretch>', '<timeStretch>1</timeStretch>', s)
    s = s.replace('<Instrument id="traverso">', '<Instrument id="flute">').replace('<Instrument id="contralto">', '<Instrument id="alto">')
    files[name] = s.encode('utf-8')
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        for n, b in files.items(): z.writestr(n, b)
    return n_tech


def choose(mscz, name):
    """play the score's one part with a certain Muse Sounds instrument ('Electric SC - Clean'), where MuseScore would take another by itself:
    the choice is written into the file the way the mixer saves it. The names and numbers come from the Muse Sounds folder."""
    import json, sqlite3
    root = open(os.path.expandvars(r'%LOCALAPPDATA%\MuseSampler\.config'), encoding='utf-8').read().strip()
    db = sqlite3.connect('file:' + os.path.join(root, '.instruments').replace(os.sep, '/') + '?mode=ro', uri=True)
    row = db.execute('select i.id, p.name from instruments i join packages p on p.key = i.package_key where i.name = ?', (name,)).fetchone(); db.close()
    assert row, f'no Muse Sounds instrument called {name}'
    z = zipfile.ZipFile(mscz); f = {n: z.read(n) for n in z.namelist()}; z.close()
    iid = re.search(r'<Instrument id="([^"]+)"', f[next(n for n in f if n.endswith('.mscx'))].decode('utf-8'))[1]
    a = json.loads(f['audiosettings.json']); uid, pack = row; cat = pack.split(' Vol')[0].replace('Muse ', '')
    a['tracks'] = [{'instrumentId': iid, 'partId': '1', 'soloMuteState': {'mute': False, 'solo': False}, 'out': {'auxSends': [], 'balance': 0, 'fxChain': {}, 'volumeDb': 0},
                    'in': {'unitConfiguration': {}, 'resourceMeta': {'id': f'{cat}\\{name}\\{uid}', 'type': 'muse_sampler_sound_pack', 'vendor': 'MuseSounds', 'hasNativeEditorSupport': False,
                           'attributes': {'museCategory': cat, 'musePack': pack, 'museName': name, 'museUID': str(uid)}}}}]
    f['audiosettings.json'] = json.dumps(a).encode('utf-8')
    with zipfile.ZipFile(mscz, 'w', zipfile.ZIP_DEFLATED) as z:
        for n, b in f.items(): z.writestr(n, b)


def render(score, out_dir, stem, profile='Muse Sounds', audio=True, sound=None):
    os.makedirs(out_dir, exist_ok=True)
    xml = os.path.join(out_dir, stem + '.musicxml'); write(score, xml)
    mscz = os.path.join(out_dir, stem + '.mscz'); ms('-o', mscz, xml)
    n = fix_mscz(mscz)
    ms('-o', os.path.join(out_dir, stem + '.mid'), mscz)
    if audio and sound: choose(mscz, sound); ms('-o', os.path.join(out_dir, stem + '-raw.wav'), mscz)   # (a profile on the command line would undo it)
    elif audio: ms('-o', os.path.join(out_dir, stem + '-raw.wav'), '--sound-profile', profile, mscz)
    return n
