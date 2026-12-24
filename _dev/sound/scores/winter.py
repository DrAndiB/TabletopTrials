"""The winter events: a skating waltz in A minor, 112 bpm, 3/4, 32 bars. A (the chip tune's 16 bars: celesta, second half with the
clarinet), a warmer middle in F and C (new, cello-ish clarinet low and kalimba), and the second half of A again. Original."""
from toyband import *
A_CH = ['Am', 'F', 'C', 'G', 'Am', 'Dm', 'E', 'E7', 'F', 'G', 'C', 'Am', 'Dm', 'G', 'C', 'E']; M_CH = ['F', 'C', 'Dm', 'Am', 'F', 'C', 'B7', 'E7']
A = T16(['E5:8 A5:4', 'C6:6 B5:2 A5:4', 'G5:8 E5:4', 'D5:12', 'C5:4 E5:4 A5:4', 'F5:8 D5:4', 'B4:4 E5:4 G#5:4', 'B5:12',
         'A5:8 C6:4', 'B5:6 A5:2 G5:4', 'E5:8 G5:4', 'A5:12', 'F5:4 E5:4 D5:4', 'B4:4 D5:4 G5:4', 'E5:6 D5:2 C5:4', 'B4:12'])
MID = ['A5:2 C6:1', 'G5:2 E5:1', 'F5:1 A5:1 D6:1', 'C6:2 A5:1', 'A5:1 G5:1 F5:1', 'E5:2 G5:1', 'F#5:1 D#5:1 B4:1', 'E5:2 r:1']
B = Band('winter', 112, 32, A_CH + M_CH + A_CH[8:], meter=3, target=-17, scale={9, 11, 0, 2, 4, 5, 7, 8, 6, 3}, seed=9)
cel = B.part('cel', 'basic:cel', -19.5, send=.24, width=.6); glk = B.part('glk', GLK, -27, send=.24, width=.5, pan=.3); cl = B.part('cl', 'muse:cl', -19.5, send=.2, width=.4, pan=.1); rec = B.part('rec', REC, -20, send=.24, width=.4)
bass = B.part('bass', 'muse:cb:pizz.', -19, send=.08, width=.4); piz = B.part('piz', 'muse:va:pizz.', -20, send=.14, width=.6, pan=-.2); kal = B.part('kal', KAL, -22, send=.2, width=.8, pan=-.35); dr = B.part('dr', 'kit:toy', -25, send=.12, width=.7)
MI = lambda b: 16 <= b < 24
B.tune(cel, 0, A, 92, legato=1.0); B.tune(cl, 8, A[8:], 88, shift=-12); B.tune(rec, 16, MID, 88); B.tune(cel, 24, A[8:], 94, legato=1.0); B.tune(glk, 24, A[8:], 84, shift=12); B.tune(cl, 24, A[8:], 86, shift=-12)
for t, d, sym in B.chords:
    b = int(t // 3); r = B.bass_root(sym, 40); v = voicing(sym, 62, 3)
    bass.add(t, .9, r, 92)
    for k in (1, 2):
        for m in v[-2:]: piz.add(t + k, .4, m, 80 if k == 1 else 72)
B.arp(kal, 72, step=.5, shape='updown', n=4, vel=72, only=lambda b: MI(b) or 8 <= b < 16)
for b in range(32):
    B.pattern(dr, b, 'x.....o.....', KICK, 74) if b % 2 == 0 else None; B.pattern(dr, b, '....x...x...', SLEIGH, 66); B.pattern(dr, b, 'x...........', TRI, 78) if b % 8 == 0 else None
if __name__ == '__main__': B.finish(lead=('cel', 'cl', 'rec', 'glk'), bus=bright)
