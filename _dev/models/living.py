"""The living rooms and the hall: sofa, fireplace, lamps, plants, coats and boots, the dog. Everything faces +z and stands on
y = 0 unless a comment says otherwise; 1 unit = 1 cm."""
from shapes import *
W = (1, 1, 1)
MAT.update(cloth=(W, .88, 0, 0, 51), piping=((.80, .80, .80), .8, 0, 0, 51), cream=((.96, .92, .83), .9, 0, 0, 50), creamd=((.86, .74, .58), .9, 0, 0, 50), coral=((.85, .43, .32), .9, 0, 0, 50), wool=((.97, .95, .90), .95, 0, 0, 33), wooli=(W, .95, 0, 0, 47), oak=((.62, .42, .26), .45, 0, .3, 35), oaky=((.62, .42, .26), .45, 0, .3, 36), walnut=((.40, .25, .15), .40, 0, .45, 35), walnuty=((.40, .25, .15), .40, 0, .45, 36),
           brick=((.66, .33, .24), .92, 0, 0, 26), mortar=((.74, .69, .62), .95, 0, 0, 26), stone=((.55, .52, .50), .75, 0, 0, 26), soot=((.09, .075, .07), .98, 0, 0, 0), log=((.42, .28, .18), .95, 0, 0, 28), logend=((.82, .62, .40), .9, 0, 0, 0), iron=((.09, .09, .10), .55, .6, 0, 0), ember=((1, .32, .06), .85, 0, 0, 20), brass=((.90, .69, .33), .26, 1, .2, 0), steel=((.78, .80, .83), .28, 1, 0, 0),
           enamel=((.96, .95, .92), .30, 0, .6, 0), white=((.97, .96, .92), .35, 0, .5, 0), black=((.06, .06, .065), .35, 0, .5, 0), rubber=((.10, .095, .10), .75, 0, .1, 0), any=(W, .24, 0, .8, 1), anys=(W, .45, 0, .35, 1), red=((.85, .18, .14), .30, 0, .7, 0), redm=((.80, .16, .13), .85, 0, 0, 33),
           fir=((.13, .36, .19), .75, 0, 0, 37), shade=((1, .84, .58), .13, 0, 0, 20), bulb=((1, .90, .70), .9, 0, 0, 20), leaf=((.20, .48, .22), .42, 0, .3, 0), leafl=((.36, .62, .28), .45, 0, .25, 0), stem=((.34, .52, .24), .6, 0, .1, 0), earth=((.20, .13, .09), .98, 0, 0, 0), glaze=((.94, .93, .89), .22, 0, .8, 0),
           fur=((.80, .55, .30), .95, 0, 0, 33), furl=((.96, .89, .78), .95, 0, 0, 33), furd=((.46, .27, .15), .95, 0, 0, 33), nose=((.12, .085, .08), .28, 0, .7, 0), bed=((.22, .40, .70), .95, 0, 0, 50), berry=((.86, .14, .12), .16, 0, .9, 0), gold=((.96, .74, .25), .25, .5, .7, 0), dark=((.16, .17, .19), .45, 0, .3, 0), darkm=((.24, .25, .28), .35, 0, .4, 0), led=((.35, .95, .60), .8, 0, 0, 20),
           maple=((.88, .70, .46), .48, 0, .2, 35), mapley=((.88, .70, .46), .48, 0, .2, 36), cloth0=((.5, .5, .5), .8, 0, 0, 50), coir=((.70, .52, .31), 1, 0, 0, 33), coird=((.42, .27, .15), 1, 0, 0, 33))


def boxf(f, c, s, r):      # field of a rounded box
    q = [np.abs(v - m) - a / 2 + r for v, m, a in zip((f.X, f.Y, f.Z), c, s)]; return np.sqrt(sum(np.maximum(k, 0) ** 2 for k in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
def outward(rows, mat, angle=60, centre=None):      # a grid around the Y axis (or a centre) with its front to the outside
    p = grid_part(rows, mat, angle); f = np.cross(p.V[p.F[:, 1]] - p.V[p.F[:, 0]], p.V[p.F[:, 2]] - p.V[p.F[:, 0]]); m = p.V[p.F].mean(1) - (0 if centre is None else np.array(centre)); m = m * [1, 0, 1] if centre is None else m
    return p if (f * m).sum() > 0 else grid_part(rows, mat, angle, True)
def twosided(rows, mat, angle=60, lit=.4):
    out = [grid_part(rows, mat, angle), grid_part(rows, mat, angle, True)]
    for p in out: p.lit = lit
    return out
FLIPX = np.diag([-1., 1, 1])


# ------------------------------------------------------------------ living room
def sofa():      # 264 wide, seat top at y = 42.5, arms (24 wide, flat) at 59, back at 84; from z = -36 to 40
    f = Field((-134, 134), (2, 88), (-38, 42), 1.5); A = P3(np.abs(f.X), f.Y, f.Z); base = boxf(f, (0, 18, 0), (246, 26, 72), 5); arm = boxf(A, (120, 32, 1), (24, 54, 74), 7); back = boxf(P3(f.X, f.Y, f.Z + .12 * (f.Y - 30)), (0, 54, -20), (240, 60, 20), 8); tufts = [(x * 25 + (12.5 if y == 72 else 0), y) for y in (58, 72) for x in range(-4, 5)]
    for x, y in tufts: back = back + 1.5 * np.exp(-((f.X - x) ** 2 + (f.Y - y) ** 2) / 20) * (f.Z > -24)
    out = [solid(f, smin(smin(base, back, 3), arm, 2.5), 'cloth', 4600, sym=False, longest=30)]; out[0].lit = .16; g = Field((-2, 110), (28, 46), (-20, 42), .9)
    c = boxf(g, (54, 35.5, 10), (106.5, 13, 60), 4.5) - .9 * np.clip(1 - ((g.X - 54) / 54) ** 2, 0, 1) * np.clip(1 - ((g.Z - 10) / 30) ** 2, 0, 1) * (g.Y > 36); seat = solid(g, c, 'cloth', 900, sym=False, longest=20); out += [seat, seat.moved(FLIPX)]
    edge = lambda y: ring([(54 + 51.6 * np.sign(math.cos(t)) * abs(math.cos(t)) ** .2, y, 10 + 28.6 * np.sign(math.sin(t)) * abs(math.sin(t)) ** .2) for t in np.arange(40) / 40 * TAU], .55, 'piping', 5); e = [edge(39.6), edge(31.4)]; out += e + [p.moved(FLIPX) for p in e]
    out += [ball((x, y, -10.6 - .12 * (y - 30)), 1.3, 'piping', 8, 5, (1, 1, .5)) for x, y in tufts if abs(x) < 106]
    return out + [lathe([(0, 0), (0, 1.5), (.4, 1.9), (6, 3.0), (7, 3.0)], 'walnuty', 14, 'y', (sx * 122, 0, sz)) for sx in (-1, 1) for sz in (-30, 32)]
def cushion40():      # scatter cushion, lying flat with its middle at the origin: 40 x 13 x 40
    f = Field((-21, 21), (-7.5, 7.5), (-21, 21), .42); d = cushion(f, 20, 20, 6.8) + .9 * np.exp(-(f.X ** 2 + f.Z ** 2) / 7) + .10 * wob(f.X, f.Y, f.Z, .3); return [solid(f, d, 'cloth', 900, sym=False, longest=5), piping(20, 20, .42, 'piping'), ball((0, 5.7, 0), .9, 'piping', 10, 5, (1, .5, 1))]
def blanket():      # folded wool blanket, 26 x 6 x 40, with fringes at the front
    out = []
    for k in range(3):
        f = Field((-14, 14), (-.2, 3), (-21, 21), .3); p = solid(f, boxf(f, (.2 * k, 1.1, .3 * (k % 2)), (25.6 - .5 * k, 2.15, 39.4 - .6 * k), 1.0) + .10 * wob(f.X, f.Y, f.Z, .35), 'coral', 500, sym=False, longest=7)
        out += [q.moved(np.eye(3), (0, k * 2.0, 0)) for q in areas(p, [(band(lambda x, y, z, c=c: z - c, .9), 'cream') for c in (-15, -11.5, 11.5, 15)] + [(band(lambda x, y, z: x - 8.5, .8), 'cream')])]
    return out + [tube([(x, 5.2, 19.6), (x + .1, 4.6, 20.4), (x + .2 * math.sin(x), 3.0, 20.9)], [.16, .2, .28], 'cream', 5) for x in np.arange(-12, 12.5, 1.2)]
def coffeetable():      # 112 x 22 x 40, rounded top
    f = Field((-58, 58), (17, 23), (-22, 22), .55); d = smax(((np.abs(f.X) / 56) ** 5 + (np.abs(f.Z) / 20) ** 5) ** .2 * 20 - 20, np.abs(f.Y - 20.2) - 1.75, 1.6); out = [solid(f, d, 'oak', 900, longest=12), rbox((0, 17.2, 0), (92, 3.4, 27), .5, 'oak')]; out[1].lit = .3
    return out + [lathe([(0, 1.1), (.3, 1.3), (17.5, 2.4), (18.6, 2.4)], 'oaky', 14, 'y').moved(rot('z', sx * .10) @ rot('x', -sz * .10), (sx * 47, 0, sz * 14.5)) for sx in (-1, 1) for sz in (-1, 1)]
def fireplace():      # 110 wide, 91 high with the mantel, 20 deep, its back at z = 0; opening 55 x 47
    w, h, ow, oh = 110, 86, 55, 47.3; rows = 14; bh = h / rows; c = [(.66, .33, .24), (.72, .38, .28), (.60, .29, .21), (.70, .42, .31)]
    out = [bx((s * (ow / 2 + (w - ow) / 4), h / 2, 6.6), ((w - ow) / 2 - .6, h - .4, 13), 'mortar', skip=('-y', '-z')) for s in (-1, 1)] + [bx((0, oh + (h - oh) / 2, 6.6), (ow, h - oh - .4, 13), 'mortar', skip=('-z',))]; arch = int(oh / bh)
    for k in range(rows):
        y = (k + .5) * bh; xs = np.arange(-w / 2, w / 2 + .1, 13.75) + (6.875 if k % 2 else 0); cuts = sorted(set([-w / 2, w / 2] + [x for x in xs if -w / 2 < x < w / 2] + ([-ow / 2, ow / 2] if k <= arch else [])))
        for a, b in zip(cuts, cuts[1:]):
            if b - a < 1.2 or k <= arch and abs(a + b) / 2 < ow / 2: continue
            out.append(col(rbox(((a + b) / 2, y, 7 + U(-.15, .15)), (b - a - .7, bh - .7, 14), .45, 'brick'), np.array(c[int(RNG.integers(4))]) * U(.88, 1.08)))
    for k in range(17): out.append(col(rbox(((k - 8) * ow / 17, arch * bh + bh * .5, 7.6), (ow / 17 - .5, bh - .3, 14.8), .4, 'brick'), np.array(c[k % 4]) * .95))      # bricks on end over the opening
    out += [bx((0, oh / 2, 1), (ow + 2, oh + 6, 1.6), 'soot'), bx((-ow / 2 + .2, oh / 2, 7), (.6, oh, 13), 'soot'), bx((ow / 2 - .2, oh / 2, 7), (.6, oh, 13), 'soot'), rbox((0, 1.1, 14), (ow + 18, 2.2, 28), .5, 'stone'), rbox((0, h + 1.0, 8.6), (w + 6, 2.2, 18), .6, 'walnut'), rbox((0, h + 3.6, 9.5), (w + 16, 3.0, 21), .8, 'walnut', 2)]
    for x, z, y, L, a in ((0, 6.5, 5.4, 34, .05), (1, 11.5, 5.2, 32, -.07), (-2, 9.0, 10.2, 28, .16)):
        M = rot('y', a); parts = [lathe([(-L / 2, 2.5), (-L / 2 + .3, 2.85), (-L * .2, 3.0), (L * .25, 2.8), (L / 2 - .3, 2.9), (L / 2, 2.5)], 'log', 11, 'x'), lathe([(L / 2, 2.5), (L / 2 + .05, 1.5), (L / 2, 0)], 'logend', 11, 'x'), lathe([(-L / 2, 0), (-L / 2 - .05, 1.5), (-L / 2, 2.5)], 'logend', 11, 'x')]
        out += [q.moved(M, (x, y, z)) for q in parts] + [tube([(x - L * .32, y + 1.6, z + 2.2), (x, y + 1.0, z + 2.75), (x + L * .3, y + 1.5, z + 2.3)], [.2, .7, .2], 'ember', 5)]
    for x in (-15, 15): out += [tube([(x, 2.2, 15), (x, 9, 15.4)], .8, 'iron', 7), ball((x, 10, 15.4), 1.5, 'brass', 12, 8), tube([(x, 2.6, 15), (x, 2.6, 4)], .7, 'iron', 6)]
    return out + [ball((U(-18, 18), 2.4, U(5, 13)), U(.6, 1.2), 'ember', 6, 4, (1, .6, 1)) for _ in range(9)]
def stocking():      # hangs from y = 0 down to -23, toe towards +x
    f = Field((-5, 11), (-24, 1), (-4, 4), .3); d = smin(cap(f, (0, -2, 0), (.3, -15, 0), 3.4, 3.2), cap(f, (.6, -18, 0), (6.4, -19.4, 0), 3.5, 3.0), 2.5); d = smax(np.maximum(d, np.abs(f.Z) * .9 - 2.4 + .02 * f.X), f.Y + .8, .4); p = areas(solid(f, d, 'wooli', 700, longest=2.5), [(lambda x, y, z: x - 5.2 - .5 * (y + 19), 'wool'), (lambda x, y, z: 2.6 - np.sqrt((x + 1.9) ** 2 + (y + 18.8) ** 2), 'wool')])
    g = Field((-5, 5), (-5, 1), (-4, 4), .28); c = smax(np.sqrt((g.X / 4.4) ** 2 + (g.Z / 3.1) ** 2) * 3.1 - 3.1, np.abs(g.Y + 1.7) - 1.7, 1.2) + .12 * wob(g.X, g.Y, g.Z, 1.6); cuff = solid(g, c, 'wool', 420, sym=False, longest=1.6); return p + [cuff, fuzz(cuff, 120, .9, .16), tube([(-3.6, -.6, 0), (-4.4, 1.2, 0), (-3.4, 1.6, 0), (-3.2, -.4, 0)], .3, 'redm', 5)]
def garland():      # fir garland along x, 124 long, hanging in three swags from y = 0, with berries, baubles and lights
    P = [(x, -4.6 * max(0, math.sin(PI * ((x + 62) % 41.34) / 41.34)) ** .8, .9) for x in np.linspace(-62, 62, 61)]; t = tube(P, 1.5, 'fir', 7); out = [t]; V = t.V[t.F].mean(1); n = 1700; i = RNG.integers(len(V), size=n)
    d = t.N[i].mean(1) + RNG.normal(size=(n, 3)) * .45; d /= np.linalg.norm(d, axis=1)[:, None]; s = np.cross(d, RNG.normal(size=(n, 3))); s /= np.linalg.norm(s, axis=1)[:, None]; L = RNG.uniform(1.6, 2.7, n)[:, None]; Q = np.stack([V[i] - s * .17, V[i] + s * .17, V[i] + d * L], 1); F = np.arange(3 * n).reshape(-1, 3); C = np.clip(np.array(MAT['fir'][0]) * RNG.uniform(.75, 1.45, n)[:, None, None] * np.array([.8, .8, 1.3])[None, :, None], 0, 1)
    for g in (F, F[:, ::-1]): q = Part(Q.reshape(-1, 3), g, np.repeat(d[:, None], 3, 1), 'fir'); q.C, q.lit = C if g is F else C[:, ::-1], .55; out.append(q)
    for k, (x, y, z) in enumerate(P[2:-2:4]): out += [ball((x, y - 1.0, z + 1.7), .62, 'berry', 9, 6), ball((x + 1.0, y - .2, z + 1.8), .5, 'berry', 8, 5)] if k % 3 else [ball((x, y - 1.0, z + 1.7), 1.5, 'gold', 13, 9)]
    return out + [ball((x, y + .5, z + 1.9), .42, 'bulb', 7, 5) for x, y, z in P[4:-3:4]]
def floorlamp():      # 134 high, linen shade lit from inside
    t = np.linspace(0, TAU, 41); rows = [np.stack([(r + .18 * np.cos(20 * t)) * np.cos(t), np.full(41, y), (r + .18 * np.cos(20 * t)) * np.sin(t)], 1) for y, r in ((112, 17.2), (118, 15.9), (128, 13.6), (134, 12.2))]
    return twosided(rows, 'shade') + [hoop((0, y, 0), r, r, .45, 'brass', 40, 5) for y, r in ((112, 17.3), (134, 12.3))] + [lathe([(0, 0), (0, 12), (.6, 12.6), (1.6, 12), (2.4, 5), (3.6, 1.6), (4.2, 1.1)], 'brass', 32, 'y'), lathe([(3, .95), (60, .95), (60.3, 1.5), (61.6, 1.5), (61.9, .95), (116, .95), (116.4, 2.0), (121, 2.0)], 'brass', 12, 'y'), ball((0, 124, 0), 3.4, 'bulb', 12, 8), tube([(2, 121, 0), (3.2, 114, 0), (3.2, 106, 0)], .12, 'brass', 4), ball((3.2, 105.4, 0), .7, 'brass', 8, 6)]
def leafshape(L, wd, cuts=5):      # a cheese-plant leaf along x, as a grid with notches at its edges
    rows = []; n, m = 25, 7
    for i in range(n):
        u = i / (n - 1); half = wd * max(0, math.sin(PI * u ** .62)) ** .75; notch = 1 - .62 * max(0, math.cos(u * cuts * TAU)) ** 6 * (.18 < u < .92); r = []
        for j in range(m): v = j / (m - 1) * 2 - 1; a = abs(v); r.append((L * u - .30 * wd * a ** 1.5 * (1 - u) ** 2 - .18 * wd * a * u, .13 * wd * a ** 1.4 - .006 * (L * u) ** 1.6, half * v * (notch if a > .5 else 1 if a < .34 else .5 + .5 * notch)))
        rows.append(r)
    return rows
def monstera():      # cheese plant in a glazed pot, about 95 high
    out = [lathe([(0, 0), (0, 9), (.6, 9.6), (17, 12.2), (19, 12.6), (20.4, 12.4), (20.4, 11.2), (17.6, 10.8)], 'glaze', 32, 'y'), lathe([(17.6, 11), (17.9, 0)], 'earth', 24, 'y'), lathe([(.0, 11.4), (.5, 13.4), (1.6, 14.4), (1.4, 13.6), (.4, 11.4)], 'glaze', 32, 'y')]
    for k in range(13):
        a = k * 2.4 + .3; h = 34 + (k * 17 % 40); reach = 15 + (k * 7 % 14); L = 24 + (k * 5 % 9); tip = np.array([math.cos(a) * reach, 18 + h, math.sin(a) * reach]); out.append(tube([(math.cos(a) * 2, 17, math.sin(a) * 2), (math.cos(a) * reach * .45, 18 + h * .62, math.sin(a) * reach * .45), tuple(tip)], [.75, .55, .35], 'stem', 6, round_=8))
        M = rot('y', -a + (.25 if k % 2 else -.2)) @ rot('z', -.50 - .15 * (k % 3)) @ rot('x', .25 * (-1) ** k)
        for p in twosided(leafshape(L, L * .47), 'leafl' if k % 4 == 0 else 'leaf', 60, .3): p.tint(lambda x, y, z, m=p.mat: np.array(MAT[m][0]) * (1.0 + .30 * (np.abs(z) < .35) + .10 * np.cos(x * 1.9))[:, None]); out.append(p.moved(M, tip + M @ np.array([-1.5, 0, 0])))
    return out
def curtain():      # 26 x 150, gathered folds, its middle at the origin; instance colour
    rows = []
    for y in np.linspace(-75, 75, 14): k = np.clip((75 - y) / 40, 0, 1); rows.append([(x * (1 - .05 * k), y, 1.9 * math.sin(x * 1.21 + .25 * math.sin(y * .05)) * (.72 + .28 * k) + .35 * math.sin(x * 2.6 + y * .03)) for x in np.linspace(-13, 13, 53)])
    return twosided(rows, 'cloth') + [rbox((0, 73.6, 0), (26, 1.0, 4.6), .4, 'cloth')] + [ring([(x + 1.15 * math.cos(t), 76.3 + 1.6 * math.sin(t), 0) for t in np.arange(10) / 10 * TAU], .22, 'brass', 5) for x in np.arange(-11.7, 12, 5.2)]


# ------------------------------------------------------------------ the dog, fast asleep (its parts move): nose towards +x, about 30 long
def dogbed():
    p = Field((-22, 22), (-.3, 10), (-20, 20), .42); r = np.sqrt((p.X / 1.08) ** 2 + p.Z ** 2); t = np.arctan2(p.Z, p.X); d = np.sqrt((r - 15) ** 2 + ((p.Y - 4.4) * 1.05) ** 2) - 4.5 + .35 * np.cos(t * 11) * np.clip((r - 12) / 4, 0, 1); f = Field((-16, 16), (-.2, 4.6), (-15, 15), .4)
    return [solid(p, smax(d, -p.Y, .8), 'bed', 1300, sym=False, longest=5), solid(f, smax(np.sqrt((f.X / 1.06) ** 2 + f.Z ** 2) - 14.4, np.abs(f.Y - 1.8) - 1.8, 1.2) + .16 * wob(f.X, f.Y, f.Z, .6), 'wool', 500, sym=False, longest=6)]
def dogbody():
    f = Field((-18, 16), (1.5, 16), (-9, 12), .36); d = smin(smin(egg(f, (-1.5, 7.6, -.5), (12.6, 6.4, 8.2)), egg(f, (-9.2, 7.4, 3.2), (6.4, 5.4, 6.2)), 1.6), egg(f, (4.5, 7.6, -1.2), (6.4, 5.2, 6.0)), 1.6); d = smin(d, chain(f, [(6.5, 4.4, 5.6, 2.2), (11.5, 3.8, 6.6, 1.9), (13.0, 3.7, 6.4, 2.0)], .8), 1.2); d = smin(d, chain(f, [(7.5, 4.4, -.6, 2.2), (12.0, 3.9, .0, 1.95)], .8), 1.2); d = smin(d, chain(f, [(-6.0, 4.2, 8.2, 2.2), (.5, 3.8, 9.0, 1.9)], .8), 1.4)
    p = areas(solid(f, d, 'fur', 1900, sym=False, longest=3.2), [(lambda x, y, z: x - 11.0, 'furl'), (lambda x, y, z: 3.6 - np.sqrt((x - .8) ** 2 + (y - 3.8) ** 2 + (z - 9) ** 2), 'furl'), (lambda x, y, z: 1 - np.sqrt(((x + 3) / 4.8) ** 2 + ((y - 13.5) / 3) ** 2 + ((z + 1) / 3.6) ** 2), 'furd'), (lambda x, y, z: 1 - np.sqrt(((x + 11) / 3.0) ** 2 + ((y - 12) / 3) ** 2 + ((z - 3) / 3.0) ** 2), 'furd')]); return p + [fuzz(q, max(20, int(900 * len(q.F) / 1900)), 1.5, .11) for q in p]
def doghead():      # turning point at the origin
    f = Field((-7, 11), (-6, 7), (-7, 7), .26); d = smin(egg(f, (0, .3, 0), (5.3, 4.5, 4.7)), egg(f, (5.2, -1.3, 0), (4.0, 2.35, 2.6)), 1.6); d = smin(d, egg(both(f), (1.6, 1.7, 2.0), (2.0, 1.4, 1.5)), .8); p = areas(solid(f, d, 'fur', 1100, longest=2.4), [(lambda x, y, z: x - 4.0 - .45 * np.abs(z) - .25 * y, 'furl'), ([lambda x, y, z: .85 - np.abs(z) + .05 * x, lambda x, y, z: x + 1.5, lambda x, y, z: y - .5], 'furl')])
    lids = [tube([(3.1 + .22 * math.cos(t), 1.75 - .75 * math.sin(t), s * (3.05 + .95 * math.cos(t))) for t in np.linspace(.35, PI - .35, 6)], .19, 'nose', 5) for s in (-1, 1)]; return p + [fuzz(q, 260 if q.mat == 'fur' else 90, 1.1, .10) for q in p] + lids + [ball((8.9, -.4, 0), 1.25, 'nose', 12, 8, (.8, .8, 1.15)), tube([(8.9, -1.4, 0), (8.6, -2.5, 0)], .13, 'nose', 4)] + [tube([(8.6, -2.5, 0), (7.6, -2.95, s * 1.1), (6.2, -2.6, s * 1.9)], .13, 'nose', 4) for s in (-1, 1)]
def dogear():      # hangs from the origin
    f = Field((-3, 3), (-7.5, 1.4), (-2, 2), .22); d = smax(egg(f, (0, -2.9, 0), (2.5, 3.9, 1.5)), np.abs(f.Z - .1 * f.X) - .75, .6); p = solid(f, d, 'furd', 360, sym=False, longest=2); return [p, fuzz(p, 130, 1.1, .11)]
def dogtail(): f = Field((-2.2, 14), (-2.6, 3.4), (-2.4, 2.4), .24); p = areas(solid(f, chain(f, [(0, 0, 0, 1.75), (4.5, -.1, .2, 1.75), (9, .3, 0, 1.4), (12, 1.0, 0, .55)], .6), 'fur', 420, sym=False, longest=2.2), [(lambda x, y, z: x - 9.2, 'furl')]); return p + [fuzz(q, 110, 1.5, .11) for q in p]


# ------------------------------------------------------------------ hall
def coat():      # a child's parka on a hook at the origin, 56 long, instance colour
    f = Field((-20, 20), (-58, 3), (-6, 7), .55); A = P3(np.abs(f.X), f.Y, f.Z); w = 11.5 + .045 * (-f.Y - 8); d = smax(np.abs(f.X) - w - .3 * np.sin(f.Y * .33), np.abs(f.Z) - 3.1 - .55 * np.cos(f.X * .85) * np.clip((-f.Y - 14) / 25, 0, 1), 2.6); d = smax(smax(d, f.Y + 3.5 + .32 * np.abs(f.X), 2.5), -56 - f.Y, 1.2)
    d = smin(d, chain(A, [(10.5, -8, 0, 3.6), (14.8, -22, .6, 3.5), (15.4, -40, .8, 3.2)], 1), 1.0); d = smin(d, smax(egg(f, (0, -3.5, -.2), (8.4, 6.6, 4.8)), -egg(f, (0, -1.8, 3.4), (5.4, 5.2, 3.6)), .8), 1.4); p = areas(solid(f, d, 'cloth', 2400, sym=False, longest=6), [(band(lambda x, y, z: y + 52.2, .9), 'creamd'), ([lambda x, y, z: np.abs(x) - 9, lambda x, y, z: y + 43.5, lambda x, y, z: -40.8 - y], 'creamd')])
    g = Field((-9, 9), (-11, 7), (-1, 7), .4); G = P3(np.abs(g.X), g.Y, g.Z); fur = solid(g, chain(G, [(0, 2.6, 2.2, 1.2), (5.0, .8, 3.0, 1.3), (6.4, -4.0, 3.6, 1.2), (3.0, -8.6, 4.2, .9)], .4), 'wool', 420, longest=2.4); out = p + [fur, fuzz(fur, 260, 1.7, .11), rbox((0, -32, 4.0), (.9, 45, .5), .2, 'creamd'), tube([(0, 2.5, -1), (0, 1.0, -1.2)], .25, 'creamd', 4)]
    for y in (-15, -24, -33, -42): out += [tube([(-2.6, y, 4.3), (2.4, y, 4.6)], .28, 'creamd', 5), lathe([(-1.5, .3), (-1.2, .62), (1.2, .62), (1.5, .3)], 'mapley', 8, 'y', (0, y, 4.9))]
    for s in (-1, 1): out += [rbox((s * 6.6, -40, 3.9), (7.0, 8.5, .9), .4, 'cloth', 2), rbox((s * 6.6, -36.4, 4.2), (7.4, 2.4, .8), .35, 'cloth', 2)]
    return out
def scarf():      # long striped scarf over a hook at the origin
    out = []
    for x, L, a in ((-2.2, 58, .03), (2.6, 46, -.05)):
        g = [[(x + v * 3.0 * (.55 + .45 * min(1, u * 6)) + a * u * L, -u * L, (1.5 if x > 0 else .4) + .5 * math.sin(v * 5 + u * 7)) for v in np.linspace(-1, 1, 9)] for u in np.linspace(0, 1, 27)]
        out += [q for p in twosided(g, 'wooli', 60, .5) for q in areas(p, [(band(lambda x_, y, z, c=c: y + c, 1.5), 'wool') for c in np.arange(6, L, 7.4)])] + [tube([(x + a * L + v, -L, 1), (x + a * L + v * 1.1, -L - 2.6, 1.2)], [.2, .28], 'wool', 4) for v in np.arange(-2.7, 2.8, .9)]
    return out + [ball((0, .2, .8), 2.9, 'wooli', 12, 8, (1.35, .8, .7))]
def hookrail():      # 120 long, middle at the origin, against the wall at z = 0
    out = [rbox((0, 0, 1.1), (120, 6, 2.2), .7, 'oak', 2)]
    for x in range(-50, 51, 20): out += [lathe([(0, 1.7), (.4, 1.7), (.8, 1.0)], 'brass', 12, 'z', (x, 0, 2.2)), tube([(x, .2, 2.4), (x, 1.4, 5.5), (x, 3.0, 6.4)], .5, 'brass', 7, round_=1.4), ball((x, 3.3, 6.5), .85, 'brass', 10, 7), tube([(x, -.5, 2.4), (x, -2.2, 4.0), (x, -1.4, 5.0)], .42, 'brass', 6, round_=1), ball((x, -1.2, 5.1), .65, 'brass', 8, 6)]
    return out
def welly():      # one boot, toe towards +x, 27 high; instance colour
    f = Field((-7.5, 15), (-.2, 28.5), (-6.5, 6.5), .34); r = np.sqrt((f.X + .3) ** 2 * .92 + f.Z ** 2); leg = smax(r - 5.0 - .022 * f.Y, f.Y - 27.4, .5); foot = smax(chain(f, [(-1.2, 4.0, 0, 4.6), (4.5, 3.8, 0, 4.5), (9.6, 2.9, 0, 4.3)], 1), -f.Y + .1, 1); d = smax(smin(leg, foot, 3.2), -np.maximum(r - 4.55 - .022 * f.Y, 9 - f.Y), .2)
    return areas(solid(f, d, 'any', 1200, longest=4), [(lambda x, y, z: 1.6 - y, 'rubber'), (lambda x, y, z: x - 11.0 + .25 * y, 'rubber'), (band(lambda x, y, z: y - 25.6, .75), 'white')]) + [rbox((-2, .55, 0), (8.6, 1.1, 8.4), .5, 'rubber'), rbox((7.0, .45, 0), (10.4, .9, 8.6), .45, 'rubber')]
def trainer():      # one shoe, toe towards +x, 17 long; instance colour with a white sole
    f = Field((-9, 9.5), (.4, 10), (-4.4, 4.4), .2); wd = 3.0 + .45 * np.clip((f.X - 1) / 4, 0, 1) - .3 * np.clip((-f.X - 5) / 3, 0, 1); top = 8.2 - 4.6 * np.clip((f.X + 2.4) / 6.5, 0, 1) ** .8 + .5 * np.clip((-f.X - 5) / 3, 0, 1); d = smax(smax(np.abs(f.Z) - wd + .16 * np.clip(f.Y - 2, 0, 9), f.Y - top, 1.5), smax(np.abs(f.X) - 8.4, 1.2 - f.Y, .4), 1.6); d = smax(d, -smax(smax(np.abs(f.Z) - 1.75, np.abs(f.X + 4.0) - 3.2, 1.2), 4.4 - f.Y, .4), .35)
    side = lambda x, y, z: np.abs(z) - 1.2; p = areas(solid(f, d, 'anys', 900, longest=2.4), [(lambda x, y, z: x - 6.2 + .3 * y, 'white')] + [([side] + band(lambda x, y, z, c=c: x + .9 * (y - 3.4) + c, .42), 'white') for c in (1.2, -.7)])
    g = Field((-9.5, 10), (-.1, 2.6), (-4.6, 4.6), .16); s = smax(smax(np.abs(g.Z) - (3.35 + .45 * np.clip((g.X - 1) / 4, 0, 1)), np.abs(g.X) - 8.9, 2.4), np.abs(g.Y - 1.1) - 1.1, .35); return p + areas(solid(g, s, 'white', 500, longest=2.6), [(band(lambda x, y, z: y - 1.3, .16), 'rubber')]) + [tube([(x, 6.77 - .62 * x, -1.7), (x + .1, 7.17 - .62 * x, 0), (x, 6.77 - .62 * x, 1.7)], .22, 'white', 5) for x in (-.8, .5, 1.8, 3.0)]
def umbrellas():      # a stand with two umbrellas, 88 high
    out = [lathe([(0, 0), (0, 11), (.6, 11.6), (1.4, 11.2), (44, 11.6), (45.2, 12.2), (46, 11.6), (45.4, 10.8), (3, 10.4)], 'glaze', 30, 'y')]; t = np.linspace(0, TAU, 33)
    for x, z, a, c in ((-4, 1, .10, (.86, .20, .17)), (4.4, -2, -.12, (.16, .36, .62))):
        g = [np.stack([(r * (1 + .16 * np.cos(8 * t + y * .12))) * np.cos(t), np.full(33, y), (r * (1 + .16 * np.cos(8 * t + y * .12))) * np.sin(t)], 1) for y, r in ((3, .5), (12, 1.6), (38, 3.0), (58, 3.4), (63, 2.6), (66, .8))]
        out += [q.moved(rot('z', a), (x, 1.5, z)) for q in (col(outward(g, 'cloth0'), c), tube([(0, 65, 0), (0, 84, 0), (1.6, 87.5, 0), (4.6, 87.5, 0), (6.0, 84.5, 0), (5.6, 82.2, 0)], .85, 'oaky', 8, round_=2.2), tube([(0, 1.0, 0), (0, 4, 0)], .4, 'steel', 6), ring([(3.5 * math.cos(k), 50, 3.5 * math.sin(k)) for k in np.arange(14) / 14 * TAU], .35, 'black', 5))]
    return out
def radiator():      # column radiator, 56 x 36 x 8, stands at the wall
    f = Field((-3.3, 3.3), (-2.4, 2.4), (-4.6, 4.6), .25); q = solid(f, egg(f, (0, 0, 0), (2.9, 2.0, 4.2)), 'enamel', 150, longest=0); out = [q.moved(np.eye(3), ((k - 4) * 6.0, y, 0)) for k in range(9) for y in (5.2, 33.8)] + [tube([((k - 4) * 6.0, 5.5, z), ((k - 4) * 6.0, 33.5, z)], 1.18, 'enamel', 8) for k in range(9) for z in (-2.2, 0, 2.2)]
    for p in out: p.lit = max(p.lit, .4)
    return out + [rbox((s * 24, 2.0, 0), (2, 4, 5), .7, 'enamel') for s in (-1, 1)] + [tube([(28, 5.2, 0), (32, 5.2, 0), (32, 0, 0)], .85, 'steel', 8, round_=1.5), lathe([(5.4, 1.6), (6, 2.1), (11.4, 1.9), (12, 1.3), (12, 0)], 'white', 14, 'y', (32, 0, 0))]
def console():      # hall table with drawers, 90 x 42 x 26
    out = [rbox((0, 40.6, 0), (90, 2.8, 26), .8, 'oak', 2), rbox((0, 33.4, 0), (84, 11.6, 23), .4, 'oak'), rbox((0, 9.2, 0), (82, 1.8, 20), .5, 'oak')] + [rbox((s * 40.5, 19.8, z), (3.6, 39.6, 3.6), .5, 'oaky') for s in (-1, 1) for z in (-10, 10)]
    for x in (-27.4, 0, 27.4): out += [rbox((x, 33.2, 11.9), (25, 9.4, 1.2), .4, 'oak'), lathe([(0, .7), (.9, .6), (1.6, 1.3), (2.3, 1.2), (2.6, 0)], 'brass', 12, 'z', (x, 33.2, 12.5))]
    return out
def vacuum():      # robot vacuum, radius 9, heading +x
    out = [lathe([(.7, 0), (.7, 8.2), (1.1, 8.9), (2.9, 9.0), (3.5, 8.6), (3.65, 7.9), (3.6, 7.6)], 'dark', 44, 'y'), lathe([(3.6, 7.6), (3.75, 7.4), (3.75, 0)], 'darkm', 40, 'y'), lathe([(3.7, 2.4), (4.9, 2.4), (5.15, 2.1), (5.2, 0)], 'dark', 24, 'y', (-1.5, 0, 0)), hoop((-1.5, 4.4, 0), 2.44, 2.44, .10, 'brass', 24, 4), hoop((0, 3.74, 0), 6.6, 6.6, .09, 'steel', 36, 4)]
    out.append(outward([[(r * math.cos(a), y, r * math.sin(a)) for a in np.linspace(-1.35, 1.35, 22)] for y, r in ((1.0, 9.05), (1.2, 9.45), (2.6, 9.45), (2.85, 9.05))], 'black', 50))
    return out + [rbox((4.6, 3.78, z), (1.5, .16, .9), .07, m) for z, m in ((-1.1, 'steel'), (0, 'led'), (1.1, 'steel'))] + [disc(1.7, 1.2, 'rubber', 12, 'z', (0, 1.25, s * 6.6)) for s in (-1, 1)] + [tube([(6.6, .35, 5.6), (6.6 + 3.2 * math.cos(a), .2, 5.6 + 3.2 * math.sin(a))], [.22, .06], 'white', 4) for a in (.2, 2.3, 4.4)]
def xylophone():      # 27 long along x, eight bars, two beaters
    cs = [(.87, .20, .16), (.94, .48, .14), (.96, .76, .16), (.45, .74, .26), (.16, .62, .34), (.18, .50, .85), (.40, .32, .76), (.82, .32, .60)]; out = [rbox((0, 1.25, s * 3.7), (27.4, 2.5, 1.5), .3, 'maple', M=rot('y', s * .07)) for s in (-1, 1)] + [rbox((s * 12.6, .9, 0), (1.4, 1.6, 7.6), .3, 'maple') for s in (-1, 1)]
    for k, c in enumerate(cs): x = -11.4 + k * 3.25; L = 14.2 - k * .95; out += [col(rbox((x, 3.0, 0), (2.7, .75, L), .22, 'any'), c)] + [ball((x, 3.42, s * (L / 2 - 1.5)), .36, 'steel', 8, 4, (1, .5, 1)) for s in (-1, 1)]
    for a, z, c in ((.35, 1.2, (.87, .20, .16)), (.1, -1.8, (.18, .50, .85))): M = rot('y', a); out += [tube([(-7, 3.75, 0), (8, 4.2, 0)], .28, 'maple', 7).moved(M, (0, 0, z)), col(ball((8.6, 4.25, 0), .85, 'any', 12, 8), c).moved(M, (0, 0, z))]
    return out
def stripeball():      # rubber ball, radius 11, middle at the origin
    cs = [(.87, .20, .16), (.98, .97, .94), (.16, .42, .86), (.98, .97, .94), (.96, .76, .16), (.98, .97, .94), (.16, .64, .34), (.98, .97, .94)]; return [facet(ball((0, 0, 0), 11, 'any', 48, 24), lambda x, y, z: cs[int((math.atan2(z, x) / TAU + 1) * 8 % 8)])] + [ball((0, s * 10.9, 0), 1.5, 'red', 14, 5, (1, .25, 1)) for s in (-1, 1)]
def doormat():      # coir mat 50 x 26
    f = Field((-26, 26), (-.2, 2.2), (-14, 14), .35); p = solid(f, boxf(f, (0, .8, 0), (50, 1.6, 26), .6) + .10 * wob(f.X, f.Y, f.Z, 1.6), 'coir', 900, sym=False, longest=6); return areas(p, [(lambda x, y, z: np.maximum(np.abs(x) - 22.6, np.abs(z) - 10.6), 'coird')])


MODELS = {k: globals()[k] for k in ('sofa', 'cushion40', 'blanket', 'coffeetable', 'fireplace', 'stocking', 'garland', 'floorlamp', 'monstera', 'curtain', 'dogbed', 'dogbody', 'doghead', 'dogear', 'dogtail', 'coat', 'scarf', 'hookrail', 'welly', 'trainer', 'umbrellas', 'radiator', 'console', 'vacuum', 'xylophone', 'stripeball', 'doormat')}
META = dict(ao=9, gap=60)
