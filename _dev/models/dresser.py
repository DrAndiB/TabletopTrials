"""The dressing table: nesting dolls as spectators (size 10), the works of the music box, and what stands beside it. Faces +z,
stands on y = 0; 1 unit = 1 cm."""
from crowd import *
MAT.update(lac=(W, .18, 0, .9, 1), lacl=(W, .20, 0, .9, 2), lacw=((.98, .95, .88), .2, 0, .8, 0), face=((.97, .80, .68), .22, 0, .8, 0), hair=((.28, .15, .08), .3, 0, .7, 0), rosy=((.94, .45, .42), .3, 0, .6, 0), leafp=((.20, .50, .26), .25, 0, .7, 0), gold=((.93, .70, .32), .26, 1, .2, 0), brass3=((.86, .64, .28), .32, 1, .1, 0), steel=((.74, .76, .80), .22, 1, 0, 0), glassv=((.70, .52, .82), .06, 0, 1, 0), glassd=((.45, .26, .62), .06, 0, 1, 0), silkp=((.90, .55, .66), .5, 0, .2, 50),
           walnut=((.40, .23, .13), .35, 0, .5, 35), brist=((.95, .92, .84), .8, 0, 0, 0), silver=((.86, .87, .90), .2, 1, 0, 0), mir=((.80, .88, .94), .05, .9, 1, 0), lipr=((.80, .08, .16), .35, 0, .5, 0), rose_i=(W, .75, 0, .1, 1), rose_l=(W, .75, 0, .1, 2), stem=((.24, .44, .20), .6, 0, .1, 0), chinav=((.95, .94, .92), .16, 0, .9, 0), puff=((.98, .86, .88), .95, 0, 0, 33), glowg=((1, .78, .25), .22, .6, .6, 0))


def doll():      # nesting doll, 12.4 high: scarf and skirt in the instance's colour
    prof = [(0, 0), (0, 2.5), (.25, 2.8), (1.2, 3.2), (3.4, 3.62), (5.4, 3.35), (6.9, 2.62), (7.6, 2.38), (8.6, 2.62), (9.9, 2.72), (11.2, 2.2), (12.0, 1.2), (12.35, 0)]
    dense = np.interp(np.linspace(0, 1, 40), np.linspace(0, 1, len(prof)), [p[0] for p in prof]), np.interp(np.linspace(0, 1, 40), np.linspace(0, 1, len(prof)), [p[1] for p in prof]); body = lathe(list(zip(*dense)), 'lac', 34, 'y', angle=60)
    r = lambda y, z: np.sqrt(y * y + z * z); fc = inside((2.0, 9.3, 0), (2.2, 1.95, 1.75)); apron = lambda x, y, z: 1 - (z / (1.9 + .12 * (6 - y))) ** 2 - ((y - 3.2) / 3.4) ** 2
    p = areas(body, [(lambda x, y, z: .55 - y, 'lacl'), ([apron, lambda x, y, z: x - .4], 'lacw'), ([fc, lambda x, y, z: x - .6], 'hair'), ([inside((2.0, 9.05, 0), (2.2, 1.72, 1.50)), lambda x, y, z: x - .6, lambda x, y, z: 10.35 - y - 1.1 * (np.abs(z) * .55) ** 1.2], 'face'), (band(lambda x, y, z: y - 7.25, .22), 'lacl')])
    surf = lambda y, z: math.sqrt(max(.01, np.interp(y, [q[0] for q in prof], [q[1] for q in prof]) ** 2 - z * z)); out = p + [q for s in (-1, 1) for q in (ball((surf(9.25, .82) - .10, 9.25, s * .82), .30, 'eye', 10, 7, (.5, 1.1, 1)), ball((surf(9.35, .9) + .06, 9.38, s * .75), .09, 'spark', 5, 3), ball((surf(8.6, 1.15) - .08, 8.55, s * 1.12), .36, 'rosy', 9, 5, (.3, .8, 1)))]
    out += [tube([(surf(8.35, .5) + .02, 8.32 - .26 * math.sin(t), .45 * math.cos(t)) for t in np.linspace(.1, PI - .1, 7)], .075, 'rosy', 5)]
    for y, z, k in ((3.6, 0, 1.0), (2.1, .95, .7), (2.1, -.95, .7)):      # painted roses on the apron
        x = surf(y, z); n = np.array((x, 0, z)) / math.hypot(x, z); out += [ball((x - .05, y, z), .62 * k, 'rosy', 10, 6, (.35, 1, 1)), ball(tuple(np.array((x, y, z)) + n * .14), .30 * k, 'lac', 8, 5, (.6, 1, 1))] + [ball((surf(y - .62 * k, z + s * .75 * k) - .03, y - .62 * k, z + s * .75 * k), .32 * k, 'leafp', 7, 4, (.35, .6, 1.2)) for s in (-1, 1)]
    return front(out)
def drum():      # the brass cylinder with its pins, radius 3, 22 long along x, middle at the origin: it turns
    out = [lathe([(-11.4, 0), (-11.4, .7), (-11, .7), (-11, 2.7), (-10.8, 3.0), (10.8, 3.0), (11, 2.7), (11, .7), (12.6, .7), (12.6, 0)], 'brass3', 36, 'x'), lathe([(11.2, 1.0), (11.2, 2.4), (11.9, 2.4), (11.9, 1.0)], 'steel', 18, 'x')]
    for k in range(120): x = -10.2 + 20.4 * ((k * 37) % 41) / 40; a = k * 2.39996; out.append(bx((0, 3.12, 0), (.14, .36, .14), 'steel', skip=('-y',)).moved(rot('x', a), (x, 0, 0)))
    return out
def comb():      # the steel comb, teeth towards -z, 21 wide
    out = [rbox((0, 0, 2.6), (22, .55, 2.6), .1, 'steel')] + [lathe([(.25, .7), (.55, .62), (.6, 0)], 'brass3', 12, 'y', (x, 0, 2.8)) for x in (-8, 0, 8)]
    return out + [bx((-10.2 + .51 * k, .05, .35 - .012 * k), (.36, .22, 2.6 + .024 * k), 'steel') for k in range(41)]
def crank():      # turns about the x axis at the origin, 6 long
    return [tube([(0, 0, 0), (3.0, 0, 0), (3.4, .4, 0), (3.4, 4.2, 0)], [.42, .42, .40, .36], 'brass3', 9, round_=.6), lathe([(3.4, .34), (3.6, .8), (4.6, 1.0), (6.2, .95), (6.8, .5), (6.85, 0)], 'lacw', 16, 'x', (0, 4.2, 0))]
def note():      # a golden note standing on y = 0, 3.6 high; seen from +z
    h = ball((0, 0, 0), .78, 'glowg', 14, 9, (1.28, .92, .8)).moved(rot('z', .42), (-.35, .78, 0)); return [h, tube([(.48, .95, 0), (.48, 3.55, 0)], .15, 'glowg', 7), tube([(.45, 3.5, 0), (.95, 2.95, 0), (1.45, 2.55, 0), (1.35, 1.95, 0)], [.24, .24, .17, .05], 'glowg', 7, round_=.3)]
def star():      # a fat five-pointed star, radius 1.9, middle at the origin, seen from +z
    P = [((1.9 if k % 2 == 0 else .86) * math.cos(PI / 2 + k * PI / 5), (1.9 if k % 2 == 0 else .86) * math.sin(PI / 2 + k * PI / 5)) for k in range(10)]; V = [(x, y, 0) for x, y in P] + [(0, 0, .72), (0, 0, -.72)]; F = [f for i in range(10) for j in [(i + 1) % 10] for f in ([i, j, 10], [j, i, 11])]; return [smooth_part(V, F, 'glowg', 5)]


def perfume():      # flacon with a rubber ball on a hose, 15 high
    out = [lathe([(0, 0), (0, 3.6), (.5, 4.4), (3.6, 5.2), (6.6, 4.2), (8.6, 2.0), (9.6, 1.5), (9.9, 1.5)], 'glassv', 8, 'y', angle=10), lathe([(.9, 0), (.9, 3.2), (3.6, 4.2), (5.6, 3.4), (5.6, 0)], 'glassd', 8, 'y', angle=10), lathe([(9.8, 1.9), (10.4, 2.0), (10.8, 1.6), (12.6, 1.3), (13.4, .9), (13.6, 0)], 'gold', 20, 'y'), tube([(0, 12.2, 0), (2.6, 12.2, 0)], .35, 'gold', 8)]
    return out + [tube([(-.9, 12.0, 0), (-3.4, 12.6, 0), (-6.2, 9.4, 0), (-7.4, 6.2, 0)], .42, 'silkp', 8, round_=2), ball((-8.0, 3.6, 0), 2.7, 'silkp', 18, 12, (.92, 1.12, .92)), ball((-8.1, .7, 0), .5, 'gold', 8, 6)]
def hairbrush():      # lies on its back, 23 long along x, the bristles up
    f = Field((-12.5, 12.5), (-.3, 2.6), (-3.9, 3.9), .2); d = smin(egg(f, (-6.2, 1.0, 0), (5.6, 1.05, 3.3)), chain(f, [(-1.4, 1.0, 0, .85), (4, 1.0, 0, 1.05), (11, 1.0, 0, .8)], 1), 1.2); out = [solid(f, smax(d, -f.Y, .3), 'walnut', 700, longest=2.6), ball((-6.2, 1.45, 0), 1, 'silkp', 20, 6, (4.4, .9, 2.5))]
    return out + [tube([(x, 2.1, z), (x + .1 * x / 9, 4.1, z * 1.08)], [.10, .06], 'brist', 4) for i in range(11) for j in range(7) for x, z in [(-9.6 + i * .68 + .3 * (j % 2), -1.75 + j * .58)] if ((x + 6.2) / 4.0) ** 2 + (z / 2.2) ** 2 < 1]
def lipstick(): return [lathe([(0, 0), (0, 1.15), (.1, 1.2), (4.0, 1.2), (4.1, 1.05), (4.1, .95)], 'lacw', 20, 'y'), lathe([(4.1, .98), (5.4, .98), (5.45, .85)], 'gold', 20, 'y'), lathe([(5.4, .8), (6.9, .8), (7.8, .62), (8.2, .3), (8.25, 0)], 'lipr', 16, 'y')]
def powder():      # an open tin of powder with a puff on it, radius 5
    out = [lathe([(0, 0), (0, 4.8), (.2, 5.0), (2.6, 5.0), (2.7, 4.8), (2.7, 4.5), (2.2, 4.4), (2.2, 0)], 'silver', 34, 'y'), hoop((0, 1.5, 0), 5.02, 5.02, .2, 'gold', 34, 5)]; b = ball((.4, 3.2, .3), 3.6, 'puff', 18, 9, (1, .42, 1)); return out + [b, fuzz(b, 300, .8, .14), ring([(.4 + 1.0 * math.cos(t), 4.7 + .35 * abs(math.sin(t)), .3 + .35 * math.sin(t)) for t in np.arange(12) / 12 * TAU], .16, 'silkp', 5)]
def roses():      # five roses in a little china vase, 25 high; blooms in the instance's colour
    out = [lathe([(0, 0), (0, 2.6), (.3, 2.8), (1.4, 3.6), (4.2, 4.1), (7.4, 3.0), (9.4, 1.9), (10.8, 2.4), (11.0, 2.3), (9.6, 1.6)], 'chinav', 28, 'y'), hoop((0, 4.2, 0), 4.06, 4.06, .18, 'gold', 28, 5), hoop((0, 10.7, 0), 2.38, 2.38, .16, 'gold', 24, 5)]
    for k, (a, d, h) in enumerate(((0, 0, 21.5), (.5, 4.6, 18.6), (1.9, 4.4, 19.4), (3.3, 4.7, 18.2), (4.7, 4.5, 19.0))):
        x, z = d * math.cos(a), d * math.sin(a); M = align((x * .10, 1, z * .10)); out.append(tube([(x * .1, 9.5, z * .1), (x * .55, 14, z * .55), (x, h - 1.4, z)], .26, 'stem', 5)); out += [lathe([(-1.7, 0), (-1.5, .9), (-.4, 1.9), (.9, 2.15), (1.5, 2.3), (1.35, 1.8), (.4, 1.45)], 'rose_i', 14, 'y').moved(M, (x, h, z)), lathe([(-.4, 1.2), (1.2, 1.55), (1.9, 1.7), (1.75, 1.3), (.8, .95)], 'rose_l', 12, 'y').moved(M @ rot('y', .5), (x, h, z)), ball((x, h + 1.1, z), 1.0, 'rose_i', 10, 7, (1, 1.05, 1))]
    for a, y in ((.1, 14), (1.2, 13), (2.6, 14.5), (3.9, 13.2), (5.3, 14.2)):
        P = [(1.0 * math.cos(a), y - 2, 1.0 * math.sin(a)), (3.6 * math.cos(a), y, 3.6 * math.sin(a)), (6.2 * math.cos(a), y - .3, 6.2 * math.sin(a))]; P = np.array(P); rows = [[p + np.array((-math.sin(a), 0, math.cos(a))) * w * s + np.array((0, -.2 * abs(s), 0)) for s in (-1, 0, 1)] for p, w in zip(P, (.3, 1.5, .1))]; out += [sheet(rows, 'leafp', up=(0, 1, 0)), sheet(rows, 'leafp', up=(0, -1, 0))]
    return out


MODELS = {k: globals()[k] for k in ('doll', 'drum', 'comb', 'crank', 'note', 'star', 'perfume', 'hairbrush', 'lipstick', 'powder', 'roses')}
META = dict(ao=4, gap=30)
