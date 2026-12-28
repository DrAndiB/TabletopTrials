"""Hats to win. The origin is the middle of the head (a ball of radius 1.25), facing +X, then turned to face +Z."""
from figurine import *
MAT.update(knit=(W, .95, 0, 0, 206), white2=((.97, .96, .93), .92, 0, 0, 46), cloth=((.97, .965, .95), .88, 0, 0, 0), paper=(W, .62, 0, .15, 0), felt=((.62, .40, .23), .92, 0, 0, 33), satin=((.80, .10, .12), .34, 0, .3, 0), silk=((.10, .095, .115), .26, 0, .5, 0), plush=((.97, .94, .90), .95, 0, 0, 33),
           iron=((.62, .65, .70), .42, .75, 0, 0), brass=((.86, .64, .28), .36, .9, .1, 0), horn=((.95, .90, .78), .42, 0, .4, 0), gold=((.98, .72, .22), .33, .9, .2, 0), velvet=((.60, .06, .14), .95, 0, 0, 33), gem=((.9, .1, .1), .06, 0, 1, 0), plas=((.9, .9, .9), .26, 0, .8, 0), eye=((.03, .03, .035), .08, 0, 1, 0))
PINK, YEL, MINT, SKY, RED, BLU, LILA = (.90, .38, .62), (1, .80, .24), (.44, .86, .60), (.50, .76, 1), (.87, .18, .15), (.16, .42, .86), (.76, .62, .95)
def pom(c, r, mat, c1=None, n=260): b = ball(c, r * .86, mat, 12, 8); b = b if c1 is None else col(b, c1); b.C = b.C if b.C is not None else np.tile(np.array(MAT[mat][0], float), (len(b.F), 3, 1)); return [b, fuzz(b, n, r * .5, .16, .55)]
SCALP = lambda: ghost([ball((0, .05, 0), 1.42, 'skin', 20, 14)])


def hat_party():
    n = 24; P = [(1.24, .86, PINK), (1.60, .70, WHITE), (1.74, .635, PINK), (2.14, .455, YEL), (2.28, .39, PINK), (2.62, .235, WHITE), (2.76, .17, PINK), (3.05, .03, PINK)]; out = [col(lathe([(a[0], a[1]), (b[0], b[1])], 'paper', n, 'y'), a[2]) for a, b in zip(P, P[1:])]
    dots = [(1.42, .3, MINT), (1.42, 1.5, SKY), (1.42, 2.7, YEL), (1.42, 3.9, MINT), (1.42, 5.1, SKY), (1.94, .9, WHITE), (1.94, 2.4, MINT), (1.94, 3.9, WHITE), (1.94, 5.4, SKY), (2.45, .2, YEL), (2.45, 2.2, MINT), (2.45, 4.2, SKY)]
    for y, a, c in dots: r = .86 - (y - 1.24) * .459; n_ = np.array((math.cos(a), .46, math.sin(a))); out.append(col(lathe([(0, .085), (.018, .075), (.024, 0)], 'paper', 9, 'y').moved(align(n_), (r * math.cos(a), y, r * math.sin(a))), c))
    frill = sheet([[((.84 + .16 * k + (.05 if i % 2 else -.03)) * math.cos(t), 1.24 - .10 * k + (.05 if i % 2 else 0) * k, (.84 + .16 * k + (.05 if i % 2 else -.03)) * math.sin(t)) for i, t in enumerate(np.linspace(0, TAU, 49))] for k in (0, 1)], 'paper'); out += [col(frill, WHITE)] + pom((0, 3.10, 0), .30, 'plush', YEL)
    return front(shift(out, (-.10, 0, 0), rot('z', .10)) + SCALP())
WHITE = (.97, .96, .93)


def hat_bobble():
    f = Field((-1.8, 1.8), (-.4, 2.3), (-1.8, 1.8), .045); a = np.arctan2(f.Z, f.X); d = smax(egg(f, (-.06, .10, 0), (1.56, 1.76, 1.53)) + .025 * np.cos(a * 22), .42 - f.Y, .06); d = np.maximum(d, -f.ball((0, 0, 0), 1.3)); p = solid(f, d, 'knit', 900, longest=.5)
    cuffs = lathe([(.20, 1.46), (.22, 1.60), (.34, 1.68), (.56, 1.68), (.68, 1.62), (.70, 1.50)], 'white2', 40, 'y').moved(np.eye(3), (-.05, 0, 0)); bands = areas(p, [(band(lambda x, y, z: y - 1.02, .11), 'white2')])
    return front(shift(bands + [cuffs] + pom((-.05, 2.10, 0), .50, 'plush', None, 420), (0, .10, 0), rot('z', .16)) + SCALP())


def hat_chef():
    f = Field((-1.75, 1.75), (1.0, 3.6), (-1.75, 1.75), .045); a = np.arctan2(f.Z, f.X); r = np.sqrt(f.X ** 2 + f.Z ** 2); lobes = .13 * np.abs(np.sin(a * 4.5)) ** .6 * np.clip(r / 1.0, 0, 1); d = smin(egg(f, (0, 2.75, 0), (1.42, .72, 1.42)) + .13 - lobes, cap(f, (0, 1.4, 0), (0, 2.3, 0), .92, 1.05), .2) + .02 * np.sin(a * 13 + 2 * r)
    d = smax(d, 1.5 - f.Y, .05); return front(shift([solid(f, d, 'cloth', 1500, sym=False, longest=.5), lathe([(1.0, .92), (1.0, 1.02), (1.70, 1.06), (1.74, 1.02), (1.74, .9)], 'cloth', 32, 'y')], (-.14, .02, 0), rot('z', .12)) + SCALP())


def hat_cowboy():
    n, rows = 44, []; prof = lambda t: (2.15 + .22 * abs(math.cos(t)), .62 * abs(math.sin(t)) ** 2.2)      # the brim curls up at the sides
    for k in (0, .25, .5, .75, 1):
        row = []
        for t in np.linspace(0, TAU, n + 1): R, up = prof(t); r = 1.02 + (R - 1.02) * k; row.append((r * math.cos(t) * 1.02, .98 + up * k ** 2 - .10 * k * abs(math.cos(t)), r * math.sin(t) * (1 - .16 * k * abs(math.sin(t)))))
        rows.append(row)
    low = [[(x, y - .09, z) for x, y, z in r] for r in rows]; brim = outward(rows, 'felt', (0, -9, 0)); under = outward(low, 'felt', (0, 9, 0)); edge = tube([(x, y - .045, z) for x, y, z in rows[-1][:-1]], .075, 'felt', 6, True)
    f = Field((-1.4, 1.4), (.8, 2.8), (-1.3, 1.3), .04); d = smax(egg(f, (0, 1.2, 0), (1.12, 1.35, 1.00)), .94 - f.Y, .04); d = smax(d, -egg(f, (.0, 2.75, 0), (.95, .55, .30)), .2); d = smax(d, -egg(both(f), (.75, 2.35, .80), (.55, .50, .35)), .2)
    b = lathe([(.98, 1.05), (1.0, 1.10), (1.24, 1.075), (1.26, 1.02)], 'satin', 30, 'y').moved(np.diag([1.03, 1, .95])); star = col(extr([((.17 if k % 2 == 0 else .075) * math.cos(PI / 2 + k * PI / 5), (.17 if k % 2 == 0 else .075) * math.sin(PI / 2 + k * PI / 5)) for k in range(10)], 0, .06, 'brass'), MAT['brass'][0]).moved(rot('y', PI / 2), (1.12, 1.14, 0))
    return front(shift([solid(f, d, 'felt', 700, longest=.5), brim, under, edge, b, star], (-.06, .10, 0), rot('z', .06)) + SCALP())


def hat_bunny():
    hoopb = tube([(-.05, 1.44 * math.cos(t) + .05, 1.44 * math.sin(t)) for t in np.linspace(-1.5, 1.5, 19)], .075, 'satin', 7); out = [col(hoopb, PINK)]
    for s in (-1, 1):
        f = Field((-.6, .6), (-.2, 2.7), (-.8, .8), .04); d = chain(f, [(0, 0, 0, .28), (-.02, .8, 0, .46), (-.05, 1.6, 0, .44), (-.12, 2.35, 0, .16)], .2) if s > 0 else chain(f, [(0, 0, 0, .28), (-.02, .75, 0, .46), (.06, 1.35, -.02, .46), (.30, 1.75, -.10, .30)], .2); d = smax(d, np.abs(f.X + .04 * f.Y - (0 if s > 0 else .20 * np.clip(f.Y - 1.0, 0, 1))) - .15, .12); inner = egg(f, (.24, 1.15, 0), (.20, .95, .26)); d = smax(d, -inner, .05)
        p = solid(f, d, 'plush', 560, sym=False, longest=.6); q = p.tint(lambda x, y, z: lay(np.tile(MAT['plush'][0], (len(x), 1)), (.96, .62, .72), (x > .02) * step(.30, .22, np.abs(z)) * step(.25, .5, y) * step(2.05, 1.8, y))); out += shift([q, fuzz(q, 260, .22, .12)], (-.05, 1.36, s * .58), rot('x', s * .20))
    return front(out + SCALP())


def hat_top():
    tubeh = lathe([(1.02, .96), (1.4, .93), (2.2, .95), (2.62, 1.06), (2.70, 1.03), (2.72, .94), (2.72, 0)], 'silk', 34, 'y', angle=45); band_ = lathe([(1.04, .97), (1.06, 1.0), (1.40, .965), (1.42, .93)], 'satin', 34, 'y'); rows = []
    for k in np.linspace(0, 1, 5): rows.append([((.94 + .66 * k) * math.cos(t) * 1.02, 1.03 + .20 * k ** 2 * abs(math.sin(t)) ** 1.5 - .05 * k * abs(math.cos(t)), (.94 + .66 * k) * math.sin(t)) for t in np.linspace(0, TAU, 37)])
    brim = outward(rows, 'silk', (0, -9, 0)); under = outward([[(x, y - .07, z) for x, y, z in r] for r in rows], 'silk', (0, 9, 0)); edge = tube([(x, y - .035, z) for x, y, z in rows[-1][:-1]], .06, 'silk', 6, True); feather = sheet([[(-.02 + .05 * j * j, 1.10 + 1.15 * t, 1.0 + .16 * t + .16 * j * math.sin(PI * min(1, t * 1.05 + .08)) ** .7) for j in (-1, 0, 1)] for t in np.linspace(0, 1, 8)], 'paper', up=(1, 0, 0)); back = sheet([[(-.04 + .05 * j * j, 1.10 + 1.15 * t, 1.0 + .16 * t + .16 * j * math.sin(PI * min(1, t * 1.05 + .08)) ** .7) for j in (-1, 0, 1)] for t in np.linspace(0, 1, 8)], 'paper', up=(-1, 0, 0))
    return front(shift([tubeh, band_, brim, under, edge, col(feather, YEL), col(back, YEL)], (-.10, .10, 0), rot('z', .10) @ rot('x', .10)) + SCALP())


def hat_propeller():
    cols = [RED, YEL, BLU, MINT, RED, YEL, BLU, MINT]; out = []
    for i in range(8):
        a0, a1 = i * PI / 4, (i + 1) * PI / 4; P = [(.52, 1.52), (.60, 1.53), (.90, 1.44), (1.18, 1.26), (1.40, 1.00), (1.56, .66), (1.64, .30), (1.66, 0)]; out.append(col(lathe(P, 'plas', 4, 'y', angle=40, a0=a0, a1=a1), cols[i])); out[-1].mat = 'paper'
    out += [tube([(r * math.cos(i * PI / 4), y, r * math.sin(i * PI / 4)) for y, r in ((.55, 1.545), (.90, 1.455), (1.18, 1.275), (1.40, 1.01), (1.57, .66), (1.66, .1))], .022, 'cloth', 4) for i in range(8)]; rows = []
    for k in np.linspace(0, 1, 5): rows.append([((1.42 + .92 * k * math.cos(t * .95) ** .5) * math.cos(t * (1 - .12 * k)), .60 - .16 * k * k, (1.42 + .50 * k) * math.sin(t * (1 - .25 * k))) for t in np.linspace(-1.05, 1.05, 15)])
    out += [col(outward(rows, 'paper', (0, -9, 0)), RED), col(outward([[(x, y - .06, z) for x, y, z in r] for r in rows], 'paper', (0, 9, 0)), (.10, .30, .66)), col(tube([(x, y - .03, z) for x, y, z in rows[-1]], .05, 'paper', 5), RED), lathe([(1.6, .09), (1.98, .06), (2.0, 0)], 'iron', 8, 'y')]
    for s in (-1, 1): b = [[(s * (.06 + .88 * t), 2.03 + .13 * j * (1 if s > 0 else -1), .20 * j * math.sin(PI * (.18 + .75 * t)) ** .6) for j in (-1, 0, 1)] for t in np.linspace(0, 1, 7)]; out += [col(sheet(b, 'plas', up=(0, 1, 0)), YEL), col(sheet(b, 'plas', up=(0, -1, 0)), YEL)]
    return front(shift(out + [col(ball((0, 2.05, 0), .15, 'plas', 10, 7), RED)], (0, .06, 0), rot('z', .12)) + SCALP())


def hat_viking():
    dome = lathe([(.40, 1.52), (.55, 1.53), (.90, 1.44), (1.20, 1.25), (1.44, .98), (1.62, .62), (1.70, .28), (1.72, 0)], 'iron', 36, 'y', angle=40); rim = lathe([(.34, 1.50), (.36, 1.60), (.62, 1.60), (.64, 1.52)], 'brass', 36, 'y'); out = [dome, rim]
    for r in (0, PI / 2): out.append(outward([[((1.55 * math.cos(t) + 0) * math.cos(r) - w * math.sin(r), .20 + 1.56 * math.sin(t) * .99, 1.55 * math.cos(t) * math.sin(r) + w * math.cos(r)) for w in (-.13, 0, .13)] for t in np.linspace(.28, PI - .28, 21)], 'brass'))
    out += [ball((1.60 * math.cos(t), .49, 1.60 * math.sin(t)), .055, 'iron', 7, 5) for t in np.arange(16) / 16 * TAU + .1] + [lathe([(1.70, .22), (1.80, .18), (1.98, .05), (2.0, 0)], 'brass', 12, 'y')]
    for s in (-1, 1):
        P = [(0, .90, s * 1.30), (0, 1.06, s * 1.85), (0, 1.46, s * 2.28), (0, 2.02, s * 2.36), (.06, 2.52, s * 2.10)]; h = tube(P, [.40, .36, .29, .19, .03], 'horn', 12, round_=.5); out += [h.tint(lambda x, y, z: mix((.97, .93, .82), (.42, .30, .20), step(1.9, 2.5, y)) * (1 - .10 * (np.sin(y * 13 + np.abs(z) * 6) > .4))[:, None]), lathe([(1.18, .30), (1.20, .46), (1.36, .46), (1.40, .38)], 'brass', 14, 'z').moved(np.diag([1, 1, s]), (0, .88, 0))]
    return front(shift(out, (-.04, .06, 0), rot('z', .10)) + SCALP())


def hat_unicorn():
    out = [col(tube([(-.05, 1.44 * math.cos(t) + .05, 1.44 * math.sin(t)) for t in np.linspace(-1.5, 1.5, 19)], .075, 'satin', 7), LILA)]; P = []
    for t in np.linspace(0, 1, 60): a = t * TAU * 4.5; r = .34 * (1 - t) + .015; P.append((r * .62 * math.cos(a), t * 2.0, r * .62 * math.sin(a)))
    horn = [lathe([(0, .36), (.6, .26), (1.3, .13), (2.0, .02), (2.02, 0)], 'gold', 16, 'y'), tube(P, [.115, .07, .02], 'gold', 6)]; out += shift(horn, (.50, 1.25, 0), rot('z', -.30))
    for s in (-1, 1): f = Field((-.4, .4), (-.2, 1.1), (-.5, .5), .035); d = smax(chain(f, [(0, 0, 0, .22), (0, .4, 0, .27), (0, .85, 0, .04)], .1), np.abs(f.X) - .11, .08); d = smax(d, -egg(f, (.16, .38, 0), (.13, .36, .14)), .04); q = solid(f, d, 'plush', 300, longest=.4).tint(lambda x, y, z: lay(np.tile(MAT['plush'][0], (len(x), 1)), (.96, .66, .78), (x > .02) * step(.17, .10, np.abs(z)))); out += shift([q], (-.02, 1.36, s * .66), rot('x', s * .35))
    curls = [(.78, 1.42, .20, .30, PINK), (.40, 1.62, -.16, .34, LILA), (0, 1.72, .18, .36, SKY), (-.42, 1.66, -.14, .38, PINK), (-.82, 1.46, .16, .38, YEL), (-1.18, 1.14, -.12, .38, LILA), (-1.42, .74, .12, .38, SKY), (-1.56, .30, -.10, .36, PINK), (-1.60, -.14, .10, .33, MINT), (-1.60, -.56, -.06, .28, LILA)]
    for x, y, z, r, c in curls: f = Field((-r - .1, r + .1), (-r - .1, r + .1), (-r - .1, r + .1), .035); q = np.sqrt(f.X ** 2 + f.Y ** 2); d = np.sqrt(q ** 2 + (f.Z / .9) ** 2) - r + .05 * ripple(np.arctan2(f.Y, f.X) + q * 13); out.append(col(solid(f, d, 'cloth', 220, sym=False, longest=.5), c).moved(np.eye(3), (x, y, z)))
    return front(out + SCALP())


def hat_duck():
    f = Field((-1.6, 1.8), (.9, 3.6), (-1.1, 1.1), .042); d = smin(egg(f, (-.05, 1.82, 0), (1.12, .62, .84)), cap(f, (-.75, 1.95, 0), (-1.30, 2.42, 0), .34, .10), .25); d = smin(d, egg(f, (.50, 2.72, 0), (.56, .56, .54)), .16); d = smin(d, egg(both(f), (-.12, 1.92, .78), (.62, .34, .16)), .06); d = smax(d, -f.ball((0, .02, 0), 1.36), .05)
    b = Field((.7, 1.7), (2.2, 3.0), (-.5, .5), .03); beak = smin(egg(b, (1.10, 2.62, 0), (.34, .085, .30)), egg(b, (1.08, 2.50, 0), (.26, .07, .24)), .02); out = [col(solid(f, d, 'plas', 1000, longest=.5), YEL), col(solid(b, beak, 'plas', 260, longest=.4), (.95, .48, .12))] + [q for s in (-1, 1) for q in (ball((.90, 2.84, s * .30), .12, 'eye', 10, 7), ball((.985, 2.88, s * .315), .035, 'cloth', 6, 4))]
    return front(shift(out, (-.08, -.02, 0)) + SCALP())


def hat_crown():
    n = 72; pk = lambda t: .5 + .5 * math.cos(8 * t); outer, inner = [], []
    for y0, r0 in ((0, 1.03), (.10, 1.05), (.45, 1.09), (1, 1.18)): outer.append([(r0 * math.cos(t), 1.05 + (y0 if y0 < 1 else .62 + .52 * pk(t) ** 1.6), r0 * math.sin(t)) for t in np.linspace(0, TAU, n + 1)])
    inner = [[(x * .955, y, z * .955) for x, y, z in r] for r in outer]; g = outward(outer, 'gold'); inn = outward(inner, 'gold'); inn = Part(inn.V, inn.F[:, ::-1], -inn.N[:, ::-1], 'gold'); lip = grid_part([outer[-1], inner[-1]], 'gold', 60); lip2 = grid_part([inner[-1], outer[-1]], 'gold', 60); lip = lip if (np.cross(lip.V[lip.F[:, 1]] - lip.V[lip.F[:, 0]], lip.V[lip.F[:, 2]] - lip.V[lip.F[:, 0]])[:, 1]).sum() > 0 else lip2
    out = [g, inn, lip, hoop((0, 1.09, 0), 1.06, 1.06, .055, 'gold', 40, 6), hoop((0, 1.46, 0), 1.11, 1.11, .035, 'gold', 40, 5), ball((0, 1.02, 0), .98, 'velvet', 18, 8, (1, .72, 1), lo=0)] + [ball((1.18 * math.cos(t), 2.25, 1.18 * math.sin(t)), .10, 'gold', 9, 6) for t in np.arange(8) / 8 * TAU]
    for i, t in enumerate(np.arange(8) / 8 * TAU): c = [(.88, .06, .10), (.08, .28, .86), (.06, .62, .30), (.72, .12, .62)][i % 4]; out.append(col(lathe([(0, .15), (.06, .13), (.10, .06), (.11, 0)], 'gem', 8, 'y', angle=20).moved(align((math.cos(t), 0, math.sin(t))) @ np.diag([1, 1, 1.25]), (1.075 * math.cos(t), 1.275, 1.075 * math.sin(t))), c))
    return front(shift(out, (-.08, .12, 0), rot('z', .08)) + SCALP())


def hat_wreath():      # daisies and buttercups on a ring of leaves
    r = np.random.default_rng(5); out = [col(hoop((0, .86, 0), 1.24, 1.24, .13, 'cloth', 36, 7), (.22, .46, .18))]
    for i, t in enumerate(np.linspace(0, TAU, 30, endpoint=False)):      # leaves, up and down in turn
        a = t + .06; up = .55 if i % 2 else -.45; d = np.array((math.cos(a), up, math.sin(a))); leaf = col(ball((0, .26, 0), .30, 'cloth', 7, 4, (.42, 1, .16)), [(.30, .58, .22), (.22, .48, .20), (.40, .66, .26)][i % 3]); out.append(leaf.moved(align(d), (1.24 * math.cos(a), .86, 1.24 * math.sin(a))))
    for i, t in enumerate(np.linspace(0, TAU, 9, endpoint=False)):
        big = i % 3 != 1; R = .38 if big else .27; c = WHITE if i % 3 == 0 else YEL if i % 3 == 1 else PINK; d = align((math.cos(t), .62, math.sin(t))); at = np.array((1.33 * math.cos(t), 1.00, 1.33 * math.sin(t)))
        for k in range(9): b = k / 9 * TAU; out.append(col(ball((R * .62 * math.cos(b), .05, R * .62 * math.sin(b)), R * .40, 'cloth', 6, 4, (1, .32, 1)), c).moved(d, at))
        out.append(col(ball((0, .07, 0), R * .38, 'plush', 9, 6, (1, .7, 1)), (.95, .62, .10) if c != YEL else (.80, .40, .08)).moved(d, at))
    return front(shift(out, (-.06, .04, 0), rot('z', .10)) + SCALP())


def hat_pirate():      # a black hat with the brim turned up front and back, a gold edge, a skull that smiles
    n = 60; prof = lambda t: (1.52 + .55 * abs(math.sin(t)) ** 3, .98 * (1 - abs(math.sin(t)) ** 2.4) + .10); rows = []
    for k in (0, .3, .6, .85, 1):
        row = []
        for t in np.linspace(0, TAU, n + 1): R, up = prof(t); r = 1.06 + (R - 1.06) * k ** .8; row.append((r * math.cos(t) * (1 - .10 * k), .92 + up * k ** 1.5, r * math.sin(t)))
        rows.append(row)
    low = [[(x * 1.05, y - .03, z * 1.03) for x, y, z in q] for q in rows]; brim = col(outward(rows, 'felt', (0, -9, 0)), (.10, .10, .13)); under = col(outward(low, 'felt', (0, 9, 0)), (.10, .10, .13)); edge = tube([((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2) for a, b in zip(rows[-1][:-1], low[-1][:-1])], .085, 'gold', 7, True)
    f = Field((-1.4, 1.4), (.7, 2.5), (-1.4, 1.4), .045); crown = col(solid(f, smax(egg(f, (0, .98, 0), (1.12, 1.12, 1.16)), .9 - f.Y, .05), 'felt', 600, longest=.5), (.12, .12, .15))
    x = 1.52; bone = lambda a, b: col(tube([a, b], .055, 'plas', 7), WHITE); skull = [col(ball((x, 1.66, 0), .25, 'plas', 14, 10, (.45, 1, 1)), WHITE), col(rbox((x + .01, 1.44, 0), (.16, .16, .26), .05, 'plas'), WHITE)] + [ball((x + .10, 1.67, s * .10), .062, 'eye', 9, 6, (.6, 1, 1)) for s in (-1, 1)] + [tube([(x + .115, 1.50 - .03 * math.cos(u), .09 * math.sin(u)) for u in np.linspace(-1.3, 1.3, 7)], .014, 'eye', 5)] + [bone((x + .02, 1.36, -.36), (x + .02, 1.60, .36)), bone((x + .02, 1.60, -.36), (x + .02, 1.36, .36))]
    return front(shift([crown, brim, under, edge] + skull, (-.06, .08, 0), rot('z', .10)) + SCALP())


def hat_wizard():      # tall, blue, bent at the top, with stars and a moon
    axis = [((-.02 * h - .10 * max(0, h - 1.5) ** 1.8), 1.0 + h, .05 * max(0, h - 1.4) ** 2) for h in np.linspace(0, 3.1, 26)]; rad = lambda h: 1.10 * (1 - h / 3.2) ** .86 + .045 * math.sin(h * 7.0) * (h < 2.6); rows = []
    for (x, y, z), h in zip(axis, np.linspace(0, 3.1, 26)): R = max(.05, rad(h)); rows.append([(x + R * math.cos(t), y, z + R * math.sin(t)) for t in np.linspace(0, TAU, 37)])
    NAVY = (.17, .20, .52); cone = col(outward(rows, 'felt', (-.1, 2, 0)), NAVY); tip = col(ball(axis[-1], .11, 'felt', 9, 6), NAVY); k_ = [(1.0, 0), (1.45, -.04), (1.85, .02), (2.12, .12)]
    brim = [[(r * math.cos(t), 1.04 + y + .06 * math.sin(3 * t) * (r > 1.4), r * math.sin(t)) for t in np.linspace(0, TAU, 49)] for r, y in k_]; low = [[(x, y - .08, z) for x, y, z in r] for r in brim]
    out = [cone, tip, col(outward(brim, 'felt', (0, -9, 0)), NAVY), col(outward(low, 'felt', (0, 9, 0)), NAVY), col(tube([(x, y - .04, z) for x, y, z in brim[-1][:-1]], .07, 'felt', 6, True), NAVY), lathe([(1.02, 1.10), (1.04, 1.16), (1.27, 1.09), (1.29, 1.02)], 'gold', 34, 'y')]
    pts = lambda R: [((R if k % 2 == 0 else R * .44) * math.cos(PI / 2 + k * PI / 5), (R if k % 2 == 0 else R * .44) * math.sin(PI / 2 + k * PI / 5)) for k in range(10)]
    for h, t, R in ((.72, .15, .24), (.62, 1.35, .17), (.95, 2.4, .22), (.65, 3.6, .20), (.80, 5.1, .22), (1.55, .75, .15), (1.60, 5.75, .17), (1.55, 3.0, .15), (2.15, .1, .12)):
        i = int(round(h / 3.1 * 25)); (x, y, z), q = axis[i], rad(h) + .015; out.append(extr(pts(R), 0, .05, 'gold').moved(rot('y', PI / 2 - t) @ rot('x', -.36), (x + q * math.cos(t), y, z + q * math.sin(t))))
    return front(shift(out, (-.10, 0, 0), rot('z', .12)) + SCALP())


def hat_teapot():      # the best hat there is: blue and white china, lid, spout and handle
    BLUE = (.20, .42, .82); f = Field((-1.4, 1.4), (.9, 3.2), (-1.4, 1.4), .045); pot = col(solid(f, smax(egg(f, (0, 2.02, 0), (1.20, .98, 1.20)), 1.24 - f.Y, .06), 'plas', 900, longest=.5), (.98, .98, .97))
    bands = [lathe([(1.18, .60), (1.18, .84), (1.26, .88), (1.32, .82)], 'plas', 34, 'y'), hoop((0, 2.02, 0), 1.205, 1.205, .035, 'plas', 40, 6), hoop((0, 2.84, 0), .66, .66, .05, 'plas', 34, 6)]
    dots = [ball((1.17 * math.cos(t), 2.32, 1.17 * math.sin(t)), .10, 'plas', 9, 6) for t in np.arange(12) / 12 * TAU + .13] + [ball((1.15 * math.cos(t), 1.70, 1.15 * math.sin(t)), .10, 'plas', 9, 6) for t in np.arange(12) / 12 * TAU]
    lid = [col(lathe([(2.82, .62), (2.90, .62), (3.02, .42), (3.08, .14), (3.10, 0)], 'plas', 30, 'y'), (.98, .98, .97)), col(ball((0, 3.20, 0), .16, 'plas', 12, 8), BLUE)]
    spout = tube([(0, 1.75, -1.05), (0, 1.85, -1.42), (0, 2.20, -1.62), (0, 2.62, -1.78), (0, 2.76, -1.94)], [.30, .25, .19, .15, .15], 'plas', 12); handle = tube([(0, 2.52, 1.02), (0, 2.66, 1.44), (0, 2.42, 1.80), (0, 1.94, 1.78), (0, 1.62, 1.40), (0, 1.60, 1.06)], .12, 'plas', 9)
    return front(shift([pot] + [col(b, BLUE) for b in bands + dots] + lid + [col(spout, (.98, .98, .97)), col(handle, BLUE)], (-.06, -.02, 0), rot('z', .07)) + SCALP())


MODELS = {k: fn for k, fn in list(globals().items()) if k.startswith('hat_')}
META = dict(ao=1.4, gap=6)
