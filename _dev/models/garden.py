"""The garden: what stands on the lawn, hangs on the washing line and lies on the picnic blanket. Everything faces +z and
stands on y = 0 unless a comment says otherwise; 1 unit = 1 cm. The gnomes are spectators, size 10 like those of crowd.py."""
from crowd import *
MAT.update(china=((.97, .96, .93), .16, 0, .9, 0), china_i=(W, .16, 0, .9, 1), tea=((.62, .27, .06), .08, 0, 1, 0), bag=((.94, .89, .79), .9, 0, 0, 50), bagd=((.66, .44, .25), .9, 0, 0, 50), paper=(W, .7, 0, .1, 1), string=((.96, .94, .88), .9, 0, 0, 0), stem=((.30, .52, .20), .6, 0, .1, 0), leaf=((.27, .52, .20), .6, 0, .1, 0), leafd=((.17, .38, .15), .7, 0, 0, 0), petal=((.98, .97, .93), .6, 0, .1, 0), petali=(W, .5, 0, .2, 1),
           petalil=(W, .5, 0, .2, 2), yolk=((.98, .74, .14), .7, 0, 0, 0), sun=((.99, .72, .08), .6, 0, .1, 0), seeds=((.26, .15, .08), .9, 0, 0, 39), cloth_i=(W, .92, 0, 0, 51), cloth_w=((.97, .96, .93), .92, 0, 0, 50), face=((.96, .76, .62), .5, 0, .2, 0), beard=((.96, .95, .92), .95, 0, 0, 33), boot=((.20, .13, .09), .5, 0, .3, 40), belt=((.14, .10, .08), .5, 0, .3, 40), brass2=((.90, .69, .33), .28, 1, .2, 0),
           bark=((.55, .38, .24), .8, 0, 0, 36), roof=((.72, .22, .16), .6, 0, .2, 0), hole=((.05, .04, .035), .9, 0, 0, 0), sky=((.42, .66, .82), .6, 0, .2, 0))


# ------------------------------------------------------------------ gnomes
def gnome():
    f = Field((-3.8, 4.2), (-.2, 10.6), (-4.4, 4.4), .13); A = both(f); d = smin(egg(f, (0, 3.7, 0), (2.85, 3.6, 3.05)), egg(f, (.15, 7.7, 0), (2.05, 2.05, 2.15)), .45); d = smin(d, smin(cap(A, (.1, 5.7, 2.3), (1.7, 3.9, 2.75), .85, .74), egg(A, (2.15, 3.75, 2.3), (.70, .66, .62)), .1), .15)
    p = areas(cut_base(solid(f, smax(d, -f.Y, .25), 'any', 1150, longest=1.7), .02), [(lambda x, y, z: y - 6.35, 'face'), ([lambda x, y, z: x - 1.62, lambda x, y, z: np.abs(z) - 1.4, lambda x, y, z: 4.55 - y, lambda x, y, z: y - 3.0], 'face')])
    b = Field((-.6, 4.2), (1.9, 8.2), (-2.6, 2.6), .11); q = smin(chain(b, [(1.1, 6.6, 0, 1.55), (2.05, 4.9, 0, 1.15), (2.45, 2.9, 0, .22)], .5), egg(both(b), (1.95, 7.0, .72), (.62, .42, .85)), .15) + .07 * np.cos(b.Z * 7 + b.Y * .8); beard = solid(b, q, 'beard', 420, longest=1.2)
    out = p + [beard, fuzz(beard, 170, .55, .13), ball((2.42, 7.72, 0), .62, 'cheek', 12, 8)] + eyes(1.86, 8.45, .82, .27) + [ball((1.72, 7.62, s * 1.42), .48, 'cheek', 9, 5, (.45, .8, 1)) for s in (-1, 1)]
    out += [hoop((0, 2.65, 0), 2.86, 3.04, .30, 'belt', 26, 6), rbox((2.86, 2.65, 0), (.30, 1.05, 1.25), .10, 'brass2')]
    return front(out + [ball((.75, .55, s * 1.45), 1.0, 'boot', 12, 7, (1.55, .72, 1.0)) for s in (-1, 1)])
def gnome_hat():
    t = tube([(0, 8.75, 0), (-.05, 9.9, 0), (-.25, 11.6, 0), (-.7, 13.4, 0), (-1.5, 14.7, 0), (-2.35, 15.1, 0)], [2.32, 2.02, 1.42, .80, .34, .08], 'any', 22, round_=.6); return front([t, hoop((0, 8.85, 0), 2.20, 2.26, .34, 'any', 28, 7)])


# ------------------------------------------------------------------ tea
def teacup():      # cup and saucer: saucer radius 6.4, the rim of the cup at y = 6.6 with radius 4.3; the ring in the instance's colour
    s = [lathe([(0, 0), (0, 3.2), (.3, 3.4), (.35, 3.1), (.8, 4.9), (1.35, 6.2), (1.55, 6.4), (1.62, 6.3), (1.45, 6.0), (.95, 4.4), (.7, 2.6), (.7, 0)], 'china', 40, 'y'), hoop((0, 1.52, 0), 6.02, 6.02, .14, 'china_i', 40, 5)]
    c = [lathe([(.7, 0), (.7, 1.9), (1.0, 2.0), (1.1, 1.8), (1.6, 2.9), (2.8, 3.7), (4.6, 4.05), (6.4, 4.3), (6.6, 4.28), (6.6, 4.12), (4.6, 3.85), (2.8, 3.5)], 'china', 40, 'y'), lathe([(5.35, 3.97), (5.36, 3.0), (5.36, 0)], 'tea', 36, 'y'), hoop((0, 5.95, 0), 4.24, 4.24, .13, 'china_i', 40, 5)]
    c.append(tube([(3.9, 5.7, 0), (5.6, 6.0, 0), (6.5, 4.9, 0), (6.1, 3.4, 0), (3.6, 2.4, 0)], [.34, .32, .32, .32, .30], 'china', 9, round_=.9))
    for k in range(7): a = k * TAU / 7 + .3; c += [ball((4.0 * math.cos(a), 4.1, 4.0 * math.sin(a)), .55, 'china_i', 9, 5, (.5, 1, 1)).moved(np.eye(3))] if abs(math.sin(a)) > .25 or math.cos(a) < 0 else []
    return s + c
def teabag():      # hangs from the origin: 4.4 wide, 5.6 long, the string is made by the game
    f = Field((-1.6, 1.6), (-6.2, .4), (-2.8, 2.8), .11); q = np.maximum(np.abs(f.Z) - 2.1, np.abs(f.Y + 3.0) - 2.6); th = .95 * np.clip(-q / 1.2, 0, 1) ** .55 * (.75 + .35 * np.clip(-(f.Y + 1.2) / 3.5, 0, 1)); d = np.maximum(q, (np.abs(f.X + .06 * np.sin(f.Z * 3)) - .10 - th) * .7)
    p = solid(f, d, 'bag', 620, sym=False, longest=1.1).tint(lambda x, y, z: lay(np.tile(MAT['bag'][0], (len(x), 1)), (.50, .31, .15), .85 * step(-1.6, -3.4, y) * step(.05, .5, np.abs(x)))); return front([p, bx((.13, -.55, 0), (.10, .14, .9), 'steel2'), bx((-.13, -.55, 0), (.10, .14, .9), 'steel2')])
MAT.update(steel2=((.74, .76, .80), .3, 1, 0, 0))
def teatag():      # the paper tag: 2.4 x 2.6, hangs from the origin
    p = rbox((0, -1.35, 0), (.10, 2.6, 2.4), .04, 'paper'); return front([p, bx((0, -1.35, 0), (.13, 1.7, 1.55), 'cloth_w'), ball((0, -1.35, 0), .52, 'paper', 12, 4, (.18, 1, 1))])


# ------------------------------------------------------------------ flowers
def leafy(P, w, mat='leaf', up=(0, 1, 0)):      # a leaf along the points P, w wide in the middle, seen from both sides
    P = np.array(P, float); t = np.linspace(0, 1, len(P)); T = np.gradient(P, axis=0); side = np.cross(T, up); side /= np.linalg.norm(side, axis=1)[:, None] + 1e-9; h = w / 2 * np.sin(PI * np.clip(t * .94 + .06, 0, 1)) ** .8; rows = [[p - s * k, p + np.array((0, -.18 * k, 0)), p + s * k] for p, s, k in zip(P, side, h)]
    return [sheet(rows, mat, up=up), sheet(rows, mat, up=tuple(-np.array(up, float)))]
def daisy():      # 9 high
    out = [tube([(0, 0, 0), (.25, 3, 0), (.1, 6, .1), (.45, 8.2, 0)], .16, 'stem', 5)] + leafy([(0, .3, 0), (1.3, 1.6, .5), (2.7, 1.9, 1.0)], .9) + leafy([(0, .3, 0), (-1.2, 1.5, -.7), (-2.3, 1.5, -1.5)], .9); M = rot('z', -.55); c = np.array((.45, 8.3, 0))
    for k in range(11): a = k * TAU / 11; out.append(ball((0, 0, 0), 1, 'petal', 6, 3, (.95, .12, .38)).moved(M @ rot('y', a), c + M @ np.array((1.35 * math.cos(a), .06, -1.35 * math.sin(a)))))
    return front(out + [ball((0, 0, 0), .72, 'yolk', 10, 5, (1, .55, 1)).moved(M, c)])
def tulip():      # 14 high, the bloom in the instance's colour
    out = [tube([(0, 0, 0), (.2, 4.5, .1), (0, 9.8, 0)], .24, 'stem', 6)] + leafy([(0, .2, 0), (1.3, 3.4, .5), (2.0, 7.0, .8), (3.2, 9.0, 1.1)], 1.7) + leafy([(0, .2, 0), (-1.4, 3.0, -.6), (-2.6, 6.0, -1.0), (-3.6, 6.9, -1.4)], 1.7)
    for k in range(6): a = k * TAU / 6; r = .95 if k % 2 else .80; out.append(ball((0, 0, 0), 1, 'petalil' if k % 2 else 'petali', 8, 5, (.55, 2.1, 1.0)).moved(rot('y', a) @ rot('z', -.10), (r * math.cos(a), 11.7, -r * math.sin(a))))
    return front(out)
def sunflower():      # 46 high
    M = rot('z', -1.05); c = np.array((1.9, 41.5, 0)); out = [tube([(0, 0, 0), (.6, 14, .3), (-.2, 28, 0), (.3, 38, 0), (1.7, 41.2, 0)], .62, 'stem', 7, round_=2)]
    for y, a in ((10, .4), (17, 3.4), (24, 1.7), (31, 4.6)): out += leafy([(0, y, 0), (3.2 * math.cos(a), y + 2.4, 3.2 * math.sin(a)), (6.4 * math.cos(a), y + 1.8, 6.4 * math.sin(a)), (9.0 * math.cos(a), y - .8, 9.0 * math.sin(a))], 5.6)
    for ring_, n, r in ((0, 15, 5.9), (1, 15, 5.2)):
        for k in range(n): a = (k + .5 * ring_) * TAU / n; out.append(ball((0, 0, 0), 1, 'sun', 6, 3, (2.5, .16, .92)).moved(M @ rot('y', a) @ rot('z', .16 + .2 * ring_), c + M @ np.array((r * math.cos(a), .3 * ring_, -r * math.sin(a)))))
    return front(out + [ball((0, 0, 0), 4.0, 'seeds', 20, 6, (1, .30, 1)).moved(M, c)])
def bush():      # a clipped piece of hedge, 46 x 34 x 26, middle of its foot at the origin
    f = Field((-25, 25), (-1, 36), (-15, 15), .9); d = np.sqrt(np.maximum(np.abs(f.X) - 18, 0) ** 2 + np.maximum(np.abs(f.Y - 15) - 13.5, 0) ** 2 + np.maximum(np.abs(f.Z) - 8, 0) ** 2) - 4.6 + 1.1 * wob(f.X, f.Y, f.Z, .30)
    p = cut_base(solid(f, d, 'leafd', 700, sym=False, longest=7), -.5); out = [p]
    for m, n, s in (('leafd', 620, 2.6), ('leaf', 900, 2.3)): t = fuzz(p, n, s, .34, .55); t.C = None; t.mat = m; out.append(t)
    return out


# ------------------------------------------------------------------ the washing
def shirt():      # T-shirt, hangs by its shoulders from a line at the origin (line along x): 26 wide with sleeves, 27 long
    f = Field((-14, 14), (-28, 1.4), (-2, 2), .34); X = np.abs(f.X); body = np.maximum(X - 8.2 - .02 * -f.Y, np.maximum(-27 - f.Y, f.Y - .5)); sl = np.maximum(np.abs((X - 9) * .55 + (f.Y + 4.2) * .84) - 3.7, np.maximum(X - 13.2, 5 - X)); neck = np.sqrt(f.X ** 2 + (f.Y - 1.6) ** 2) - 3.7
    d2 = np.maximum(np.minimum(body, sl), -neck); bend = .55 * np.sin(f.X * .62 + .5) * np.clip(-f.Y / 14, 0, 1) + .22 * np.sin(f.X * 1.5 + f.Y * .2); d = np.maximum(d2, np.abs(f.Z - bend) - .30); p = solid(f, d, 'cloth_i', 1100, sym=False, longest=3)
    return areas(p, [(band(lambda x, y, z: y + 12.5, 1.5), 'cloth_w'), (band(lambda x, y, z: y + 17.5, 1.5), 'cloth_w')])
def sock():      # hangs by its cuff: 13 long, the foot towards +x
    f = Field((-2.4, 6.8), (-14.2, .8), (-1.4, 1.4), .16); d = np.maximum(chain(P3(f.X, f.Y, 0 * f.Z), [(0, .5, 0, 1.75), (0, -8.8, 0, 1.75), (.4, -11.2, 0, 2.0), (4.6, -12.0, 0, 1.55)], .5), np.maximum(np.abs(f.Z + .15 * np.sin(f.Y * .8)) - .42, f.Y - .3)); p = solid(f, d, 'knit', 520, sym=False, longest=1.6)
    return areas(p, [(band(lambda x, y, z, k=k: y + k, .55), 'beard') for k in (2.2, 4.6, 7.0)] + [(lambda x, y, z: x + .35 * y - .4, 'beard')])
def birdhouse():      # 17 high, 13 deep, hangs with its back at z = 0
    b = [rbox((0, 7, 5), (11, 12, 10), .3, 'sky'), smooth_part(*prism_z([(-5.5, 12.9), (5.5, 12.9), (0, 17.2)], .1, 9.9), 'sky', 20), lathe([(0, 1.9), (.12, 1.7), (.14, 0)], 'hole', 20, 'z', (0, 8.4, 9.95)), hoop_z((0, 8.4, 10.05), 1.95, .28, 'cloth_w'), tube([(0, 4.7, 9.6), (0, 4.7, 12.4)], .38, 'bark', 8)]
    for s in (-1, 1): b.append(rbox((s * 3.5, 15.4, 5), (9.4, .9, 13), .25, 'roof', M=rot('z', -s * .66)))
    return b
def hoop_z(c, r, w, mat, n=24): return ring([(c[0] + r * math.cos(t), c[1] + r * math.sin(t), c[2]) for t in np.arange(n) / n * TAU], w, mat, 6)
def prism_z(P, z0, z1): n = len(P); V = [(x, y, z0) for x, y in P] + [(x, y, z1) for x, y in P]; F = [[0, 2, 1], [n, n + 1, n + 2]] + [f for i in range(n) for j in [(i + 1) % n] for f in ([i, j, n + j], [i, n + j, n + i])]; return V, F


MODELS = {k: globals()[k] for k in ('gnome', 'gnome_hat', 'teacup', 'teabag', 'teatag', 'daisy', 'tulip', 'sunflower', 'bush', 'shirt', 'sock', 'birdhouse')}
META = dict(ao=4, gap=40)
