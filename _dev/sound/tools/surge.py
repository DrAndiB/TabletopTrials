"""Surge XT (a real synthesiser, https://surge-synthesizer.github.io) played from Python through pedalboard.

  notes = [(beat, beats, midi or [midi...], velocity 1-127), ...]
  x = play('Leads/Classic Lead 1', notes, bpm, beats, tail=3)      -> stereo array at 44.1 kHz

Patches are Surge's own factory patches (or 'patches_3rdparty/...'). Free-running oscillators make two renders differ, so
render() keeps each part as a WAV and only plays it again when the notes or the patch change.
Needs the portable Surge XT 1.3.4 in ~/tools/surge-xt (or SURGE=folder) and pip install pedalboard mido.
"""
import glob, hashlib, json, os, struct, numpy as np, soundfile as sf
from mido import Message
SR = 44100
ROOT = os.environ.get('SURGE', os.path.expanduser('~/tools/surge-xt/Surge Synth Team'))
_p = None


def plugin():
    global _p
    if _p is None:
        import pedalboard
        _p = pedalboard.load_plugin(os.path.join(ROOT, 'Surge XT.vst3', 'Contents', 'x86_64-win', 'Surge XT.vst3'))
    return _p


def path_of(patch):
    base = os.path.join(ROOT, 'SurgeXTData'); p = os.path.join(base, *(patch if patch.startswith('patches_') else 'patches_factory/' + patch).split('/')) + '.fxp'
    assert os.path.exists(p), p
    return p


def load_patch(pl, path):
    """pedalboard refuses .fxp files, so the patch replaces the 'Comp' chunk of the plug-in's saved state"""
    f = open(path, 'rb').read(); assert f[:4] == b'CcnK' and f[8:12] == b'FPCh', 'not an .fxp patch: ' + path
    patch = f[60:60 + struct.unpack('>i', f[56:60])[0]]
    d = pl.preset_data; off = struct.unpack('<q', d[40:48])[0]; n = struct.unpack('<i', d[off + 4:off + 8])[0]; body, index = b'', b''
    for i in range(n):
        e = off + 8 + i * 20; key = d[e:e + 4]; start, size = struct.unpack('<qq', d[e + 4:e + 20])
        chunk = patch if key == b'Comp' else d[start:start + size]
        index += key + struct.pack('<qq', 48 + len(body), len(chunk)); body += chunk
    pl.preset_data = d[:40] + struct.pack('<q', 48 + len(body)) + body + b'List' + struct.pack('<i', n) + index


def play(patch, notes, bpm, beats, tail=3.0, pre=0.0, params=None):
    """pre: seconds of silence in front (for patches that need to breathe in)"""
    pl = plugin(); load_patch(pl, path_of(patch)); b = 60 / bpm; msgs = []
    for at, d, ps, v in notes:
        for p in (ps if isinstance(ps, (list, tuple)) else [ps]):
            t = pre + at * b
            msgs += [(t, 1, Message('note_on', note=int(p), velocity=int(v), time=t)), (t + max(.02, d * b - .004), 0, Message('note_off', note=int(p), time=t + max(.02, d * b - .004)))]
    msgs = [m for *_, m in sorted(msgs, key=lambda m: m[:2])]
    pl([], duration=0.2, sample_rate=SR, reset=True)   # the new patch settles
    for k, v in (params or {}).items(): setattr(pl, k, v)
    x = pl(msgs, duration=pre + beats * b + tail, sample_rate=SR, reset=True)
    return np.asarray(x, dtype=np.float64).T


def render(out, patch, notes, bpm, beats, **kw):
    """play(), kept as a WAV"""
    key = hashlib.sha1(json.dumps([patch, notes, bpm, beats, kw], default=float).encode()).hexdigest()[:16]; j = out + '.json'
    if os.path.exists(out) and os.path.exists(j) and json.load(open(j))['key'] == key: return sf.read(out, always_2d=True)[0]
    x = play(patch, notes, bpm, beats, **kw); os.makedirs(os.path.dirname(out), exist_ok=True)
    sf.write(out, x.astype(np.float32), SR, subtype='FLOAT'); json.dump({'key': key, 'patch': patch}, open(j, 'w')); return x
