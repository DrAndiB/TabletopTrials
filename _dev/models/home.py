"""Bathroom, kitchen, playroom, garage: what Tabletop Turbo's rooms did not have. Everything faces +z and stands on y = 0 unless
a comment says otherwise; 1 unit = 1 cm."""
from living import *      # its materials and small helpers
MAT.update(gingf=((.90, .56, .28), .95, 0, 0, 33), gingd=((.72, .38, .16), .95, 0, 0, 33), cream_f=((.97, .90, .80), .95, 0, 0, 33), pink=((.92, .52, .56), .45, 0, .3, 0), iris=((.55, .76, .25), .12, 0, 1, 0), pupil=((.02, .02, .02), .10, 0, 1, 0), whisk=((.98, .96, .92), .6, 0, 0, 0),
           chrome=((.88, .90, .93), .12, 1, 0, 0), gold2=((.93, .74, .38), .22, 1, .2, 0), knitm=((.36, .62, .60), .95, 0, 0, 46), knitw=((.96, .93, .86), .95, 0, 0, 46), china=((.97, .96, .93), .16, 0, .9, 0), chinab=((.24, .44, .74), .16, 0, .9, 0), jamr=((.55, .03, .06), .10, 0, 1, 0), glassy=((.86, .93, .92), .08, 0, 1, 0), gingham=((.82, .15, .14), .9, 0, 0, 50), carton=((.97, .97, .97), .55, 0, .2, 0), cartonb=((.20, .48, .80), .55, 0, .2, 0), label=((.96, .92, .82), .8, 0, 0, 0),
           pear=((.72, .76, .24), .35, 0, .3, 0), applem=((.80, .14, .12), .25, 0, .6, 14), orange=((.96, .52, .10), .5, 0, .2, 11), wax=((.96, .93, .86), .5, 0, .2, 0), flame=((1, .72, .30), .95, 0, 0, 20), tealf=((.16, .52, .50), .42, 0, .4, 0), tyre=((.09, .09, .095), .85, 0, 0, 0), saddle=((.30, .17, .10), .5, 0, .2, 40), canvas=((.96, .91, .80), .9, 0, 0, 50), canvasr=((.86, .36, .26), .9, 0, 0, 50), pole=((.80, .60, .38), .6, 0, .1, 36), ironc=((.36, .55, .78), .9, 0, 0, 50), biscuit=((.84, .58, .32), .85, 0, 0, 30))


# ------------------------------------------------------------------ the cat, sitting, nose towards +x, 40 tall; head and eyes separate
def catbody():
    f = Field((-14, 13), (-.2, 28), (-12, 12), .42); A = both(f); d = smin(egg(f, (-2.5, 8.2, 0), (11.4, 8.4, 9.6)), chain(f, [(-1, 9, 0, 8.4), (1.2, 17, 0, 6.8), (3.0, 25, 0, 4.6)], 1), 3); d = smin(d, egg(A, (-1.5, 6.0, 6.8), (7.8, 6.0, 3.9)), 1.6); d = smin(d, cap(A, (4.4, 15, 2.6), (6.6, 2.6, 3.0), 2.5, 1.9), 1.6); d = smin(d, egg(A, (8.2, 1.5, 3.1), (3.0, 1.6, 2.1)), .7); d = smin(d, egg(A, (4.6, 1.5, 8.2), (4.0, 1.6, 2.0)), .8); d = smax(d, -f.Y, .4)
    p = areas(solid(f, d, 'gingf', 2400, longest=4), [(lambda x, y, z: 1 - np.sqrt(((x - 9.6) / 5.4) ** 2 + ((y - 17) / 8.2) ** 2 + (z / 3.9) ** 2), 'cream_f'), ([lambda x, y, z: x - 5.6, lambda x, y, z: 3.4 - y], 'cream_f')] + [(band(lambda x, y, z, k=k: y - k + .34 * (x + 6) + .10 * np.abs(z), .75) + [lambda x, y, z: 1.0 - x], 'gingd') for k in (9.5, 13.5, 17.5, 21.5)])
    return p + [fuzz(q, max(30, int(1300 * len(q.F) / 2400)), 1.5, .11) for q in p]
def cathead():      # turning point at the origin (the neck is 1 below)
    f = Field((-8.5, 10.5), (-7, 12), (-9.5, 9.5), .32); A = both(f); d = smin(egg(f, (0, .4, 0), (7.0, 6.4, 7.5)), egg(A, (5.2, -2.2, 1.5), (2.9, 2.2, 2.3)), 1.4); d = smin(d, egg(A, (3.0, -1.8, 4.2), (3.4, 3.2, 3.0)), 1.6); ear = smax(cap(A, (-1.2, 4.0, 4.2), (-1.6, 10.8, 5.6), 3.1, .35), np.abs(f.X + 1.0 - .12 * (f.Y - 4)) - 1.0, .7); d = smin(d, ear, .9); d = smax(d, -A_egg(A, (.4, 6.9, 4.8), (.9, 3.0, 1.55)), .3)
    p = areas(solid(f, d, 'gingf', 1700, longest=2.6), [(lambda x, y, z: 1 - np.sqrt(((x - 8.0) / 4.6) ** 2 + ((y + 3.4) / 3.3) ** 2 + (z / 4.7) ** 2), 'cream_f'), ([lambda x, y, z: y - 5.0, lambda x, y, z: x + .35, lambda x, y, z: 1.35 - np.abs(np.abs(z) - 4.8)], 'pink')] + [([lambda x, y, z: y - 3.2, lambda x, y, z: x + 3.0] + band(lambda x, y, z, k=k: z - k, .42), 'gingd') for k in (-1.9, 0, 1.9)])
    out = p + [fuzz(q, max(20, int(800 * len(q.F) / 1700)), 1.2, .10) for q in p if q.mat != 'pink'] + [ball((8.0, -1.2, 0), .85, 'pink', 10, 7, (.7, .75, 1.2)), tube([(8.1, -1.8, 0), (7.9, -3.0, 0)], .13, 'nose', 4)]
    for s in (-1, 1):
        out.append(tube([(7.9, -3.0, 0), (7.4, -3.7, s * 1.0), (6.5, -3.5, s * 2.1)], .13, 'nose', 4))
        for k in (-1, 0, 1): out.append(tube([(6.9, -2.2 + k * .5, s * 2.6), (6.6, -2.1 + k * 1.3, s * 6.2), (5.4, -2.4 + k * 2.4, s * 10.2)], [.09, .07, .03], 'whisk', 3))
    return out
def A_egg(f, c, r): return egg(f, c, r)
def cateyes():      # belongs to the head (same origin); squashed in y around y = 1.6 to blink
    out = []
    for s in (-1, 1): M = rot('y', -s * .42); c = (5.55, 1.6, s * 3.25); out += [q.moved(M, c) for q in (ball((0, 0, 0), 1.65, 'iris', 18, 12, (.62, 1.02, 1)), ball((.42, 0, 0), .95, 'pupil', 12, 10, (.75, 1.35, .42)), ball((1.0, .55, s * .42), .24, 'white', 6, 5), tube([(.62, 1.35 * math.sin(t) * .0 + 1.55 * math.sin(t), 1.62 * math.cos(t)) for t in np.linspace(.15, PI - .15, 9)], .16, 'nose', 4))]
    return out
def cattail(): return [q for p in areas(solid(*(lambda f: (f, cap(f, (0, 0, 0), (3.0, 0, 0), 2.0, 2.0)))(Field((-2.5, 5.5), (-2.4, 2.4), (-2.4, 2.4), .3)), 'gingf', 150, longest=0), [(band(lambda x, y, z: x - 1.5, .55), 'gingd')]) for q in (p, fuzz(p, 40, 1.3, .12))]      # one joint of the tail: 3 long, from the origin along +x


# ------------------------------------------------------------------ bathroom
def clawfoot():      # claw foot of the tub: 13 high, the tub's side towards -z
    f = Field((-7, 7), (-.2, 14), (-7, 8), .3); A = P3(np.abs(f.X), f.Y, f.Z); d = chain(f, [(0, 12.5, -3, 3.6), (0, 9.5, 1.5, 3.2), (0, 6.0, 1.2, 2.2), (0, 3.2, .8, 1.9)], 1.2); d = smin(d, f.ball((0, 2.4, 1.4), 2.6), .8)
    for x, z in ((0, 4.2), (2.6, 3.0), (3.4, .6)): d = smin(d, chain(A, [(x * .5, 3.8, z * .5, 1.0), (x * 1.0, 2.6, z * 1.0 + .3, .95), (x * 1.05, .7, z * 1.05 + .8, .55)], .4), .35)
    d = smin(d, chain(A, [(3.2, 12.6, -2.6, 1.2), (4.8, 10.6, -1.4, 1.0), (3.8, 9.0, -.4, .9), (2.8, 9.8, .2, .7)], .4), .5); return [solid(f, smax(d, -f.Y, .3), 'gold2', 1300, sym=False, longest=2.5)]
def taps():      # bath mixer: stands on the rim at y = 0, spout towards +z, 26 high, 24 wide
    out = [tube([(0, 8, 0), (0, 20, 0), (0, 25.5, 3.5), (0, 25.5, 11), (0, 20.5, 14.5), (0, 18.5, 14.5)], [1.7, 1.7, 1.7, 1.7, 1.6, 1.7], 'chrome', 16, round_=4), lathe([(18.2, 1.3), (18.0, 1.9), (19.2, 2.0), (19.4, 1.6)], 'chrome', 16, 'y', (0, 0, 14.5)), tube([(-9, 8, 0), (9, 8, 0)], 1.8, 'chrome', 14)]
    for s, c in ((-1, 'red'), (1, 'chinab')):
        out += [lathe([(0, 0), (0, 3.2), (.6, 3.3), (1.3, 2.2), (6, 1.5), (9, 1.9), (10.6, 1.5), (12.4, 1.2)], 'chrome', 18, 'y', (s * 9, 0, 0)), ball((s * 9, 14.6, 0), 1.2, 'china', 12, 8), lathe([(15.2, .9), (15.75, .75), (15.8, 0)], c, 12, 'y', (s * 9, 0, 0))]
        for k in range(4): a = k * PI / 2 + .5; out += [tube([(s * 9, 13.4, 0), (s * 9 + 3.6 * math.cos(a), 13.4, 3.6 * math.sin(a))], [.75, .55], 'chrome', 8), ball((s * 9 + 3.9 * math.cos(a), 13.4, 3.9 * math.sin(a)), .95, 'china', 10, 7)]
    return out
def towel():      # hangs over a rail at the origin (rail along x), 34 wide, 40 down in front, 26 behind; instance colour
    g = []
    for s in np.linspace(0, 1, 34):
        L = 40 + 26 + PI * 1.4; u = s * L; y, z = (-(40 - u), 1.4) if u < 40 else (1.4 * math.sin((u - 40) / 1.4), 1.4 * math.cos((u - 40) / 1.4)) if u < 40 + PI * 1.4 else (-(u - 40 - PI * 1.4), -1.4); fold = min(1, max(0, -y / 12)); g.append([(x * (1 - .04 * fold), y, z + (.55 * math.sin(x * .55 + 1) + .25 * math.sin(x * 1.3)) * fold * (1 if z > 0 else -.4)) for x in np.linspace(-17, 17, 27)])
    out = []
    for p in twosided(g, 'towel', 60, .5): out += areas(p, [([lambda x, y, z: z] + band(lambda x, y, z, k=k: y + k, w), 'cream') for k, w in ((33.5, 1.5), (30.5, .5))])
    return out
MAT.update(towel=(W, .95, 0, 0, 41))


# ------------------------------------------------------------------ kitchen
def teapot():      # in its knitted cosy, 26 wide, 21 high, spout towards +x
    f = Field((-9.5, 9.5), (2, 20), (-9.5, 9.5), .4); r = np.sqrt(f.X ** 2 + f.Z ** 2); d = smax(egg(f, (0, 8.6, 0), (9.0, 9.4, 9.0)), 2.6 - f.Y, .8); cosy = areas(solid(f, d, 'knitm', 1300, longest=2.6), [(band(lambda x, y, z, k=k: y - k, .75), 'knitw') for k in (5.2, 8.2, 11.2)])
    out = cosy + [ball((0, 19.0, 0), 2.1, 'knitw', 14, 10), lathe([(0, 0), (0, 5.2), (.5, 5.4), (1.0, 5.0), (2.4, 7.4), (3.2, 8.3)], 'china', 28, 'y'), tube([(7.6, 6.2, 0), (11, 7.6, 0), (12.6, 11.2, 0), (14.6, 13.4, 0)], [2.3, 1.7, 1.2, 1.05], 'china', 12, round_=2), tube([(-8.0, 12.6, 0), (-11.8, 13.2, 0), (-13.4, 9.8, 0), (-11.4, 6.0, 0), (-8.0, 5.4, 0)], .95, 'china', 9, round_=2), hoop((0, 2.9, 0), 7.9, 7.9, .3, 'chinab', 28, 5)]
    pom = out[len(cosy)]; return out + [fuzz(pom, 160, .9, .16)]
def toastrack():      # chrome rack along x: 20 x 9 x 10 with room for four slices
    out = [tube([(-9, 1.6, s * 3.6), (9, 1.6, s * 3.6)], .32, 'chrome', 7) for s in (-1, 1)] + [ball((x, .7, z), .7, 'chrome', 10, 7) for x in (-8, 8) for z in (-3.6, 3.6)] + [tube([(x, 1.2, z), (x, .9, z)], .3, 'chrome', 6) for x in (-8, 8) for z in (-3.6, 3.6)]
    return out + [tube([(x, 1.6, -3.6)] + [(x, 5.4 + 3.6 * math.sin(t), -3.6 * math.cos(t)) for t in np.linspace(0, PI, 9)] + [(x, 1.6, 3.6)], .28, 'chrome', 6) for x in (-8, -4, 0, 4, 8)] + [ring([(0, 10.6 + 1.5 * math.sin(t), 1.5 * math.cos(t)) for t in np.arange(14) / 14 * TAU], .28, 'chrome', 6)]
def jam():      # jam jar with a gingham cover, 9.5 high, a spoon handle beside the label
    k = np.linspace(0, TAU, 65); rows = [np.stack([(r + a * np.cos(10 * k)) * np.cos(k), np.full(65, y), (r + a * np.cos(10 * k)) * np.sin(k)], 1) for y, r, a in ((6.7, 4.5, .42), (7.5, 3.75, .12), (8.1, 3.3, 0), (9.0, 3.3, 0), (9.35, 3.0, 0), (9.4, .02, 0))]
    out = [lathe([(0, 0), (0, 2.7), (.3, 3.2), (5.6, 3.2), (6.4, 2.95), (7.0, 2.8)], 'jamr', 28, 'y'), hoop((0, 7.75, 0), 3.55, 3.55, .16, 'cream', 26, 5)]; cov = outward(rows, 'gingham', 70); cov.lit = .4
    return out + areas(cov, [(band(lambda x, y, z, k=k: x - k, .32), 'cream') for k in (-3, -1.5, 0, 1.5, 3)] + [(band(lambda x, y, z, k=k: z - k, .32), 'cream') for k in (-3, -1.5, 0, 1.5, 3)]) + [grid_part([[(3.26 * math.sin(a), y, 3.26 * math.cos(a)) for a in np.linspace(-.75, .75, 9)] for y in (1.6, 5.2)], 'label', 60)]
def milk():      # one litre carton with a folded top: 7 x 24 x 7
    b = [bx((0, 9.6, 0), (7, 19.2, 7), 'carton', skip=('+y',)), grid_part([[(-3.5, 19.2, 3.5), (3.5, 19.2, 3.5)], [(-3.5, 22.6, .15), (3.5, 22.6, .15)]], 'carton', 20), grid_part([[(-3.5, 22.6, -.15), (3.5, 22.6, -.15)], [(-3.5, 19.2, -3.5), (3.5, 19.2, -3.5)]], 'carton', 20), bx((0, 23.5, 0), (7, 1.9, .3), 'cartonb')]
    for s in (-1, 1): b.append(smooth_part([(s * 3.5, 19.2, 3.5), (s * 3.5, 19.2, -3.5), (s * 2.0, 22.4, 0)], [[0, 1, 2] if s > 0 else [0, 2, 1]], 'carton', 20))
    waves = [bx((0, 4.2, 0), (7.06, 8.4, 7.06), 'cartonb', skip=('+y', '-y')), bx((0, 17.6, 0), (7.06, 1.2, 7.06), 'cartonb', skip=('+y', '-y'))]; cap_ = lathe([(0, 1.35), (.9, 1.35), (1.0, 1.15), (1.0, 0)], 'red', 18, 'y').moved(rot('x', PI / 2 - .78), (0, 20.8, 1.95)); return b + waves + [cap_, ball((0, 12.6, 3.42), 2.4, 'red', 20, 4, (1, 1, .06))]
def jar():      # biscuit jar of white and blue china, 28 high, with a lid
    return [lathe([(0, 0), (0, 7.5), (.8, 8.2), (6, 9.8), (14, 10.2), (19, 9.0), (21, 7.6), (21.6, 7.8), (22, 7.4)], 'china', 36, 'y'), lathe([(21.6, 8.2), (22.2, 8.5), (22.8, 8.2), (25, 5.2), (26, 2.0), (26.4, 1.2)], 'china', 36, 'y'), ball((0, 27.4, 0), 1.7, 'chinab', 14, 10)] + [hoop((0, y, 0), r, r, .3, 'chinab', 36, 5) for y, r in ((2.4, 8.95), (17.2, 9.75), (22.3, 8.5))] + [q for k in range(9) for a in [k * TAU / 9] for q in (ball((10.0 * math.cos(a), 10, 10.0 * math.sin(a)), 1.35, 'chinab', 10, 6, (.35, 1, 1)) if False else lathe([(0, 1.5), (.16, 1.1), (.2, 0)], 'chinab', 10, 'x').moved(rot('y', -a), (10.05 * math.cos(a), 10.5, 10.05 * math.sin(a))),)]
def fruitbowl():      # wooden bowl full of fruit, radius 14, 17 high
    out = [lathe([(0, 0), (0, 5.4), (.7, 5.8), (1.2, 5.2), (3.0, 9.4), (6.2, 12.8), (8.6, 14.0), (9.0, 13.8), (8.8, 13.3), (6.0, 11.4), (3.6, 7.0), (3.0, 0)], 'walnut', 40, 'y')]
    def apple(c, m, r, a): s = lathe([(-r * .82, 0), (-r * .92, r * .30), (-r * .55, r * .82), (0, r), (r * .5, r * .90), (r * .82, r * .55), (r * .84, r * .25), (r * .66, 0)], m, 20, 'y', angle=60); M = rot('z', a) @ rot('x', a * .7); return [s.moved(M, c), tube([(0, r * .66, 0), (.15, r * 1.12, .1)], [.14, .2], 'log', 5).moved(M, c)]
    for c, m, r, a in (((-5.6, 9.6, 3.6), 'applem', 4.0, .4), ((4.4, 9.8, 5.0), 'orange', 4.1, .2), ((6.4, 9.4, -3.8), 'applem', 3.8, -.5), ((-2.6, 9.8, -6.2), 'orange', 4.2, .9), ((.4, 14.2, .4), 'pear', 3.9, .3)): out += apple(c, m, r, a)
    for k in range(3): t = np.linspace(-1.05, 1.05, 9); out.append(tube([(9.5 * math.sin(a) - 1, 13.0 + 3.6 * math.cos(a) + k * .7 - 1.4, -3.6 + k * 2.5 + .5 * math.cos(a)) for a in t], [.5, 1.25, 1.65, 1.8, 1.8, 1.75, 1.6, 1.2, .45], 'ban', 9))
    return out
MAT.update(ban=((.96, .80, .22), .42, 0, .2, 13))
def candle():      # candle in a brass chamberstick, flame lit, 19 high
    return [lathe([(0, 0), (0, 5.6), (.3, 6.2), (1.3, 6.8), (1.5, 6.6), (.8, 5.6), (.7, 2.2), (1.2, 1.7), (4.2, 1.7), (4.6, 2.2), (4.7, 1.4)], 'gold2', 30, 'y'), lathe([(4.2, 1.25), (13.6, 1.25), (14.0, 1.05), (13.8, .5), (13.8, 0)], 'wax', 18, 'y'), tube([(1.2, 13.4, .2), (1.32, 12.0, .25), (1.3, 10.6, .25)], [.2, .28, .34], 'wax', 6), tube([(0, 13.7, 0), (.05, 14.9, 0)], .1, 'nose', 5), lathe([(14.3, 0), (14.5, .42), (15.2, .72), (16.4, .45), (17.8, .08), (18.0, 0)], 'flame', 12, 'y'), ring([(-8.2 + 1.9 * math.cos(t), 1.8 + 1.9 * math.sin(t), 0) for t in np.arange(14) / 14 * TAU], .4, 'gold2', 7)]


# ------------------------------------------------------------------ playroom and study
def tent():      # tipi of striped canvas on four poles: 90 wide, 122 high, the opening towards +z
    n = 4; R = 45; top = 98; cor = [(R * math.cos(PI / 4 + k * PI / 2), R * math.sin(PI / 4 + k * PI / 2)) for k in range(4)]; tip = lambda x, z, y: (x * (1 - y / 104), y, z * (1 - y / 104)); out = []
    for k, (x, z) in enumerate(cor): a = np.array([x * 1.02, 0, z * 1.02]); b = np.array([-x * .19, 122, -z * .19]); out.append(tube([tuple(a), tuple(b)], 1.15, 'pole', 8))
    def side(a, b, u0, u1, y0=0.6, y1=top):      # the cloth between two poles, sagging a little inwards
        g = []
        for v in np.linspace(0, 1, 9):
            y = y0 + (y1 - y0) * v; r = []
            for u in np.linspace(u0, u1, 9): p = np.array(tip(a[0], a[1], y)) * (1 - u) + np.array(tip(b[0], b[1], y)) * u; s = 1 - .05 * math.sin(PI * u) * (1 - v * .4) + .012 * math.sin(u * 17 + v * 3) * (1 - v); r.append((p[0] * s, y, p[2] * s))
            g.append(r)
        return twosided(g, 'canvas', 60, .5)
    st = lambda parts: [q for p in parts for q in areas(p, [(band(lambda x, y, z, c=c: y - c, 3.0), 'canvasr') for c in (12, 32, 52, 72, 90)])]
    for a, b in ((cor[1], cor[2]), (cor[2], cor[3]), (cor[3], cor[0])): out += st(side(a, b, 0, 1))
    A, B = cor[1], cor[0]; out += st(side(A, B, 0, .20, y1=60) + side(A, B, .80, 1, y1=60) + side(A, B, 0, 1, y0=60))
    out += [tube([(x * (1 - 60 / 104) * .62, 58.5, z * (1 - 60 / 104) * 1.0 + .2) for x, z in ((A[0], A[1]), (B[0], B[1]))], .5, 'cream', 5)]; f = Field((-34, 34), (-.2, 5), (-32, 34), 1.1); return out + [solid(f, boxf(f, (0, 2, 0), (62, 4.2, 58), 2.0) + .25 * wob(f.X, f.Y, f.Z, .15), 'cream', 400, sym=False, longest=14), tube([(-8.6, 98, -8.6), (8.6, 98.8, 8.6)], .4, 'canvasr', 5), tube([(8.6, 98, -8.6), (-8.6, 98.8, 8.6)], .4, 'canvasr', 5)]
def desklamp():      # enamelled lamp on a jointed arm, base at the origin, 44 high, its head leaning towards +x
    M = rot('z', -.95); head = [lathe([(0, 1.6), (1.6, 2.6), (3.0, 3.4), (9.5, 8.0), (10.0, 8.0), (9.6, 7.5), (3.2, 2.8), (3.0, 0)], 'tealf', 30, 'y', angle=30).moved(np.diag([1., -1, 1])), ball((0, -6.2, 0), 2.7, 'bulb', 14, 10), lathe([(-1.6, 1.0), (0, 1.6)], 'chrome', 14, 'y').moved(np.diag([1., -1, 1]))]
    head = [Part(p.V, p.F[:, ::-1], p.N, p.mat) if p.mat in ('tealf', 'chrome') else p for p in head]
    return [q.moved(M, (17, 40.5, 0)) for q in head] + [lathe([(0, 0), (0, 8.4), (.6, 9), (1.8, 8.6), (2.6, 3), (3.4, 1.8)], 'tealf', 32, 'y'), tube([(0, 2.6, 0), (-7, 23, 0)], .75, 'chrome', 8), tube([(-7, 23, 0), (15.4, 41.4, 0)], .75, 'chrome', 8)] + [disc(1.7, 2.4, 'tealf', 16, 'z', c) for c in ((-7, 23, 0), (15.6, 41.4, 0), (0, 3.6, 0))] + [tube([(1.0, 4.5, 1.1), (-5.6, 22.2, 1.1)], .22, 'chrome', 5), tube([(-5.2, 25.6, 1.1), (12.8, 40.4, 1.1)], .22, 'chrome', 5)]
def stepstool():      # wooden stool with two steps, 40 x 44 x 34, the lower step towards +z
    out = [rbox((0, 42.6, -7), (40, 2.8, 20), .9, 'maple', 2), rbox((0, 21.4, 9), (38, 2.6, 16), .8, 'maple', 2)]
    for s in (-1, 1): out += [extr([(-16, 0), (-11, 0), (-9.2, 9), (4, 9), (8, 0), (15.5, 0), (15.5, 20.2), (2.5, 20.2), (2.5, 41.4), (-15, 41.4)][::1], -1.1, 1.1, 'mapley') if False else p for p in [smooth_part(*prism2([(-16, 0), (-11, 0), (-9.2, 9), (4, 9), (8, 0), (15.5, 0), (15.5, 20.2), (2.5, 20.2), (2.5, 41.4), (-15, 41.4)], 1.1), 'mapley', 25).moved(rot('y', -PI / 2), (s * 16.5, 0, 0))]]
    return out + [rbox((0, 11, -9), (32, 4, 1.6), .4, 'maple')]
def prism2(P, h):
    from mathutils.geometry import tessellate_polygon
    from mathutils import Vector
    n = len(P); V = [(x, y, -h) for x, y in P] + [(x, y, h) for x, y in P]; F = []
    ar = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))
    for i in range(n): j = (i + 1) % n; F += [[i, j, n + j], [i, n + j, n + i]] if ar > 0 else [[j, i, n + i], [j, n + i, n + j]]
    for a, b, c in tessellate_polygon([[Vector((x, y, 0)) for x, y in P]]):
        o = (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[c][0] - P[a][0]) * (P[b][1] - P[a][1]); a, b, c = (a, b, c) if o > 0 else (a, c, b); F += [[c, b, a], [n + a, n + b, n + c]]
    return V, F
def ironingboard():      # 122 long along x, its top at y = 82
    f = Field((-63, 63), (77, 84), (-18, 18), .7); w = 15 - 9.5 * np.clip((f.X - 20) / 41, 0, 1) ** 2; d = smax(smax(np.abs(f.Z) - w, np.abs(f.X) - 60, 6), np.abs(f.Y - 80.4) - 1.6, 1.0); out = [solid(f, d, 'ironc', 700, longest=14), rbox((0, 78.2, 0), (108, 1.0, 14), .3, 'steel')]
    for z in (-6, 6): out += [tube([(-42, 1.2, z * 1.6), (34, 77.5, z)], 1.1, 'white', 8), tube([(40, 1.2, z * 1.6), (-34, 77.5, z)], 1.1, 'white', 8)]
    return out + [tube([(x, 1.2, -15), (x, 1.2, 15)], 1.2, 'white', 8) for x in (-42, 40)] + [lathe([(-1.6, 1.0), (-1.4, 1.7), (1.4, 1.7), (1.6, 1.0)], 'black', 12, 'z', (x, 1.7, z)) for x in (-42, 40) for z in (-15, 15)]


# ------------------------------------------------------------------ garage
def bike():      # child's bicycle seen from the side: along x, 118 long, 78 high, front wheel at +x; instance colour frame
    R = 22; out = []; H = 23.2
    for X in (-36, 36):
        out += [ring([(X + (R - 1.2) * math.cos(t), H + (R - 1.2) * math.sin(t), 0) for t in np.arange(44) / 44 * TAU], 1.9, 'tyre', 10), ring([(X + (R - 3.2) * math.cos(t), H + (R - 3.2) * math.sin(t), 0) for t in np.arange(36) / 36 * TAU], .75, 'chrome', 6), lathe([(-3.2, .5), (-3.0, 1.5), (-1.6, 1.3), (1.6, 1.3), (3.0, 1.5), (3.2, .5)], 'chrome', 12, 'z', (X, H, 0))]
        out += [tube([(X + 1.0 * math.cos(a + (.5 if k % 2 else -.5)), H + 1.0 * math.sin(a + (.5 if k % 2 else -.5)), 1.5 * (-1) ** k), (X + (R - 3.4) * math.cos(a), H + (R - 3.4) * math.sin(a), 0)], .13, 'chrome', 3, caps=False) for k in range(16) for a in [k * TAU / 16]]
    bb = (-6, 19, 0); st = (-14, 47, 0); ht = (23, 52, 0); hb = (26, 43, 0)
    out += [tube([bb, st, (-15.4, 53, 0)], 1.35, 'any', 10), tube([st, ht], 1.35, 'any', 10), tube([bb, hb], 1.6, 'any', 10), tube([(22, 56, 0), (27, 40, 0)], 1.7, 'any', 12)] + [tube([(-36, H, z), (bb[0], bb[1], z * .5)], .8, 'any', 8) for z in (-3.6, 3.6)] + [tube([(-36, H, z), (st[0], st[1] - 1, z * .3)], .75, 'any', 8) for z in (-3.6, 3.6)] + [tube([(27, 40, z * .6), (31, 32, z), (36, H, z)], [1.1, 1.0, .8], 'any', 8, round_=3) for z in (-3.6, 3.6)]
    out += [tube([(21.4, 58, 0), (19.6, 65, 0)], 1.0, 'chrome', 8), tube([(12, 69, -20), (18, 69, -12), (20.5, 65.5, -4), (20.5, 65.5, 4), (18, 69, 12), (12, 69, 20)], 1.0, 'chrome', 9, round_=4)] + [tube([(12.6, 69, s * 18), (5.5, 68.6, s * 21.5)], 1.6, 'red', 10) for s in (-1, 1)] + [ball((16.8, 70.6, 9), 2.0, 'chrome', 14, 8, (1, .7, 1))]
    f = Field((-29, -3), (52, 60), (-9, 9), .4); w = 8 - 6.0 * np.clip((f.X + 22) / 12, 0, 1) ** .8; d = smax(smax(np.abs(f.Z) - w, np.abs(f.X + 16) - 11.5, 3), np.abs(f.Y - 55.6 - .5 * np.cos((f.X + 16) * .25)) - 1.6, 1.4); out.append(solid(f, d, 'saddle', 420, longest=4))
    out += [disc(6.0, .5, 'chrome', 26, 'z', (bb[0], bb[1], 3.2)), disc(2.6, .6, 'chrome', 16, 'z', (-36, H, 3.2)), tube([(-6, 25.0, 3.2), (-36, 25.8, 3.2)], .35, 'black', 5), tube([(-6, 13.0, 3.2), (-36, 20.6, 3.2)], .35, 'black', 5)]
    for s in (-1, 1): out += [tube([(bb[0], bb[1], s * 4), (bb[0] + s * 9, bb[1] - s * 8, s * 5)], .85, 'chrome', 7), rbox((bb[0] + s * 9.5, bb[1] - s * 8.4, s * 9), (7, 1.7, 6), .5, 'rubber')]
    mud = lambda X, a0, a1: [grid_part([[(X + (R + r) * math.cos(a), H + (R + r) * math.sin(a), z) for a in np.linspace(a0, a1, 18)] for r, z in ((1.6, -3.0), (2.6, 0), (1.6, 3.0))], 'any', 50, fl) for fl in (False, True)]; return out + mud(-36, .55, 2.9) + mud(36, .35, 1.9) + [tube([(-10, 12, -5), (-15, 1, -14)], .8, 'chrome', 7)]


MODELS = {k: globals()[k] for k in ('catbody', 'cathead', 'cateyes', 'cattail', 'clawfoot', 'taps', 'towel', 'teapot', 'toastrack', 'jam', 'milk', 'jar', 'fruitbowl', 'candle', 'tent', 'desklamp', 'stepstool', 'ironingboard', 'bike')}
META = dict(ao=7, gap=60)
