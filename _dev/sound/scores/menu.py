"""Menu theme: a bouncy toy-box tune in G, 118 bpm, 32 bars. A (the chip tune's melody, xylophone), A again with recorder and
glockenspiel, B new (clarinet, answered by the xylophone), C new and calmer (recorder over plucked chords), back to A. Original."""
from toyband import *
A_CH, B_CH, C_CH = ['G', 'C', 'D', 'G', 'Em', 'C', 'D', 'G'], ['Em', 'Bm', 'C', 'G', 'Am', 'D', 'G C', 'D'], ['C', 'D', 'Bm', 'Em', 'C', 'D', 'G', 'D7']
A = T16(['D5:2 G5:2 B5:4 A5:2 G5:2 D5:4', 'E5:4 G5:4 C6:6 B5:2', 'A5:4 F#5:2 D5:2 A5:4 F#5:4', 'G5:8 R:8',
         'B5:4 G5:2 E5:2 B5:4 G5:4', 'C6:6 B5:2 A5:4 G5:4', 'F#5:2 G5:2 A5:2 F#5:2 D5:4 F#5:4', 'G5:12 R:4'])
Bt = ['E5:1 G5:.5 B5:.5 G5:1 E5:1', 'F#5:1 D5:.5 F#5:.5 B4:2', 'C5:.5 E5:.5 G5:1 E5:.5 C5:.5 E5:1', 'D5:2 r:2',
      'E5:1 C5:.5 E5:.5 A5:1 G5:1', 'F#5:.5 E5:.5 D5:1 A5:1 F#5:1', 'G5:.5 A5:.5 B5:.5 G5:.5 C6:1 B5:.5 A5:.5', 'A5:3 r:1']
ANS = ['r:4', "r:2 F#5:.5' B5:.5' D6:.5' B5:.5'", 'r:4', "r:2 G5:.5' B5:.5' D6:.5' B5:.5'", 'r:4', 'r:4', 'r:4', "r:2 D6:.5' C6:.5' A5:.5' F#5:.5'"]
C = ['E5:2 G5:2', 'F#5:2 A5:2', 'D5:2 F#5:1 B5:1', 'G5:3 r:1', 'E5:1.5 G5:.5 C6:2', 'A5:1.5 B5:.5 C6:1 A5:1', 'B5:2 G5:2', 'A5:3 r:1']
CNT = ['B4:2 D5:2', 'E5:2 C5:2', 'D5:2 F#5:2', 'D5:1 B4:1 G4:2', 'G4:2 B4:2', 'E5:2 C5:2', 'A4:2 C5:2', 'B4:3 r:1']   # under the second A
G = {7, 9, 11, 0, 2, 4, 6}
B = Band('menu', 118, 32, A_CH * 2 + B_CH + C_CH, target=-17, scale=G, seed=5)
SEC = lambda b: 'AABC'[b // 8] + str(b // 8)
xyl = B.part('xyl', XYL, -18, send=.14, width=.5, pan=-.1); rec = B.part('rec', REC, -20.5, send=.22, width=.4, pan=.1); glk = B.part('glk', GLK, -27, send=.2, width=.5, pan=.3)
cl = B.part('cl', 'muse:cl', -19, send=.16, width=.4); bass = B.part('bass', 'muse:cb:pizz.', -20.5, send=.06, width=.4); bn = B.part('bn', 'muse:bn', -25, send=.1, width=.4, pan=-.25)
strum = B.part('strum', STRUM, -24, send=.08, width=.8, pan=.3); kal = B.part('kal', KAL, -25, send=.16, width=.8, pan=-.35); dr = B.part('dr', 'kit:toy', -21.5, send=.08, width=.7)
B.tune(xyl, 0, crisp(A), 96); B.tune(rec, 8, A, 90, legato=.9); B.tune(glk, 8, crisp(A), 84, shift=12); B.tune(cl, 8, CNT, 74); B.tune(cl, 16, Bt, 92, legato=.9); B.tune(xyl, 16, ANS, 90); B.tune(rec, 24, C, 92)
B.comp_(strum, 'x...o.x...x.o.x.', 64, 4, 84, length=.35, only=lambda b: SEC(b)[0] in 'AB'); B.comp_(strum, 'x.......x.......', 64, 4, 80, length=1.6, only=lambda b: SEC(b)[0] == 'C')
B.arp(kal, 72, step=.5, shape='updown', n=4, vel=74, only=lambda b: SEC(b) in ('B2', 'C3'))
for t, d, sym in B.chords:
    r = B.bass_root(sym, 38); f = r + 7 if r + 7 < 50 else r - 5
    for k in range(int(d)): bass.add(t + k, .45 if SEC(int(t // 4))[0] != 'C' else .9, r if k % 2 == 0 else f, 92 if k % 2 == 0 else 80)
    if SEC(int(t // 4)) in ('A1', 'B2') and d == 4:
        for k in (.5, 1.5, 2.5, 3.5): bn.add(t + k, .25, r + 12, 78, ['staccato'])
for b in range(32):
    s = SEC(b)
    if s != 'C3':
        B.pattern(dr, b, 'x.......x.x.....', KICK, 94); B.pattern(dr, b, '....x.......x...', STICK if s == 'A0' else CLAP, 78); B.pattern(dr, b, 'xoxoxoxoxoxoxoxo', SHAKER, 62)
    else: B.pattern(dr, b, 'x...............', KICK, 80); B.pattern(dr, b, '..x...x...x...x.', SHAKER, 54); B.pattern(dr, b, '........x.......', TRI, 70)
    if s[0] == 'B': B.pattern(dr, b, '..x..x....x..x..', STICK, 60)
    if b in (7, 15, 23): B.pattern(dr, b, '........x.x.xxxx', SNARE, 74)
    if b in (8, 16, 24): B.pattern(dr, b, 'x...............', TRI, 90)
    if b == 31: B.pattern(dr, b, 'x...x...x.x.xxxx', SNARE, 70)
if __name__ == '__main__': B.finish(lead=('xyl', 'rec', 'cl', 'glk'), bus=bright)
