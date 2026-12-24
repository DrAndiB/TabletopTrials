"""The summer events: a sunny toy march in C, 128 bpm, 32 bars. A (the chip tune's 16 bars: piccolo, second half with the
glockenspiel), a trio in F for the clarinet (new), and the second half of A again. Original."""
from toyband import *
A_CH = ['C', 'Am', 'F', 'G', 'C', 'Em', 'F G', 'C', 'F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'G7']; T_CH = ['F', 'C', 'F', 'Bb', 'Gm', 'C', 'F Dm', 'G']
A = T16(['E5:4 G5:2 E5:2 C5:4 G4:4', 'A4:2 C5:2 E5:4 D5:2 C5:2 A4:4', 'F4:4 A4:2 C5:2 F5:6 E5:2', 'D5:4 B4:2 G4:2 D5:8',
         'E5:2 E5:2 G5:4 C6:4 B5:2 A5:2', 'G5:4 E5:2 B4:2 E5:8', 'F5:2 E5:2 D5:2 C5:2 D5:2 E5:2 F5:2 D5:2', 'C5:12 R:4',
         'A5:4 G5:2 F5:2 C5:4 F5:4', 'G5:6 F5:2 E5:4 D5:4', 'E5:2 G5:2 B5:4 G5:2 E5:2 B4:4', 'C5:2 E5:2 A5:4 G5:2 E5:2 C5:4',
         'D5:4 F5:4 A5:4 F5:4', 'G5:6 A5:2 B5:4 G5:4', 'C6:4 G5:4 E5:4 G5:4', 'F5:2 E5:2 D5:2 B4:2 G4:4 R:4'])
TRIO = ['C5:2 F5:1 A5:1', 'G5:3 E5:1', 'F5:1 A5:1 C6:1 A5:1', 'Bb5:3 D5:1', 'D5:1 G5:1 Bb5:1 G5:1', 'E5:1.5 F5:.5 G5:1 C5:1', 'A5:1 G5:.5 F5:.5 D5:1 F5:1', 'G5:2 B4:1 D5:1']
B = Band('summer', 128, 32, A_CH + T_CH + A_CH[8:], target=-17, scale={0, 2, 4, 5, 7, 9, 11, 10}, seed=7)
picc = B.part('picc', REC, -19.5, send=.2, width=.4, pan=.1); xyl = B.part('xyl', XYL, -21, send=.12, width=.5, pan=-.15); glk = B.part('glk', GLK, -27, send=.2, width=.5, pan=.3); cl = B.part('cl', 'muse:cl', -19, send=.16, width=.4)
tba = B.part('tba', 'muse:tba', -21, send=.08, width=.4); hn = B.part('hn', 'muse:hn', -25, send=.14, width=.5, pan=-.2); strum = B.part('strum', STRUM, -25, send=.08, width=.8, pan=.3); dr = B.part('dr', 'kit:toy', -21.5, send=.08, width=.7)
TR = lambda b: 16 <= b < 24
B.tune(picc, 0, A, 92, legato=.88); B.tune(xyl, 8, crisp(A[8:]), 88); B.tune(glk, 24, crisp(A[8:]), 84, shift=12); B.tune(cl, 16, TRIO, 92, legato=.95); B.tune(picc, 24, A[8:], 94, legato=.88); B.tune(xyl, 24, crisp(A[8:]), 88)
for t, d, sym in B.chords:
    b = int(t // 4); r = B.bass_root(sym, 41); f = r + 7 if r + 7 < 53 else r - 5; v = voicing(sym, 60, 3)
    for k in range(int(d)):
        tba.add(t + k, .5, r if k % 2 == 0 else f, 90 if k % 2 == 0 else 78, ['staccato'])
        for m in v[-2:]: hn.add(t + k + .5, .25, m, 72, ['staccato'])
B.comp_(strum, '..x...x...x...x.', 67, 4, 82, length=.2, only=lambda b: not TR(b)); B.comp_(strum, 'x...o...x...o...', 67, 4, 78, length=.8, only=TR)
for b in range(32):
    if not TR(b): B.pattern(dr, b, 'x...o...x...o...', KICK, 92); B.pattern(dr, b, '..x...x...x...xx' if b % 4 == 3 else '..x...x...x...x.', SNARE, 76)
    else: B.pattern(dr, b, 'x.......x.......', KICK, 80); B.pattern(dr, b, '....x.......x...', TAMB, 62); B.pattern(dr, b, 'xoxoxoxoxoxoxoxo', SHAKER, 50)
    if b >= 8 and not TR(b): B.pattern(dr, b, '....x.......x...', TAMB, 68)
    if b in (0, 8, 16, 24): B.pattern(dr, b, 'x...............', TRI, 88)
    if b in (7, 15, 23, 31): B.pattern(dr, b, '........x.xxx.x.', SNARE, 74)
if __name__ == '__main__': B.finish(lead=('picc', 'xyl', 'cl', 'glk'), bus=bright)
