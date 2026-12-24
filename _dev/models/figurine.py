"""The athletes: jointed wooden figurines. Every part sits at the origin of the joint that moves it (js/figurine.js has
the skeleton; the measures below are the same). Built facing +X, right side +Z, then turned to face +Z."""
from shapes import *
THIGH, SHIN, SOLE, UPPER, HEAD = 1.55, 1.45, .38, 1.2, 1.25
# paint: 200 shirt, 201 shorts, 202 trim, 203 skin, 204 hair, 205 trim as wool: the athlete's own colours, mixed in by js/figurine.js. Below 200: surface codes of js/models.js
W = (1, 1, 1)
MAT.update(shirt=(W, .46, 0, .35, 200), shirtm=(W, .60, 0, .12, 200), shorts=(W, .50, 0, .28, 201), trim=(W, .48, 0, .30, 202), trimw=(W, .92, 0, 0, 205), skin=(W, .42, 0, .45, 203), hair=(W, .36, 0, .45, 204), shell=(W, .20, 0, 1, 200), shellt=(W, .20, 0, 1, 202),
           white=((.95, .94, .91), .46, 0, .30, 0), sole=((.13, .125, .13), .72, 0, 0, 0), foam=((.93, .91, .87), .62, 0, .1, 0), lace=((.98, .97, .95), .7, 0, 0, 0), dark=((.09, .09, .10), .46, 0, .3, 0), strap=((.10, .10, .115), .62, 0, .05, 0),
           lens=((.98, .46, .08), .22, .30, .8, 0), lensb=((.10, .30, .62), .16, .35, .9, 0), pin=((.86, .67, .33), .26, 1, .3, 0), steel=((.80, .82, .85), .22, 1, 0, 0), wood=((.90, .74, .50), .44, 0, .45, 35), glove=((.12, .12, .14), .6, 0, .1, 0), zip=((.85, .86, .88), .3, .9, 0, 0))
azim = lambda x, z: np.arctan2(np.abs(z), x)      # direction around the head: 0 in front, pi behind
def headball(): return ghost([ball((0, 0, 0), HEAD, 'skin', 20, 14)])
def ripple(a): return (1 - np.abs(np.sin(a)) ** .7)      # rounded ridges with sharp grooves between them, 0 on the ridge, 1 in the groove


# ------------------------------------------------------------------ head and hair
def head():
    f = Field((-1.4, 1.6), (-1.35, 1.35), (-1.65, 1.65), .04); A = both(f); d = f.ball((0, 0, 0), HEAD)
    ear = smax(egg(A, (-.06, -.04, 1.22), (.25, .34, .20)), -egg(A, (.02, -.02, 1.45), (.15, .22, .12)), .06)
    d = smin(smin(d, ear, .06), egg(f, (1.25, -.03, 0), (.13, .125, .15)), .07)
    return front([solid(f, d, 'skin', 1150, longest=.45)] + ghost([ball((0, -1.25, 0), .42, 'skin', 12, 8), rbox((0, -2.3, 0), (1.9, 1.6, 2.4), .5, 'shirt')]))


# hairlines: height by direction
SHORT = ([0, .5, .78, 1.02, 1.22, 1.40, 1.62, 1.95, 2.25, 2.7, PI], [.60, .66, .48, .02, -.16, .10, .14, -.05, -.45, -.72, -.76])
def below(f, line): return np.interp(azim(f.X, f.Z), *line).astype(np.float32) - f.Y
def strands(f, pole, n, depth, twist=0.):      # combed grooves running away from a pole on the head
    M = align(pole); q = [f.X * M[0, i] + f.Y * M[1, i] + f.Z * M[2, i] for i in range(3)]; r = np.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2) + 1e-6; th = np.arccos(np.clip(q[1] / r, -1, 1)); a = np.arctan2(q[2], q[0]) + twist * th
    return depth * ripple(a * n / 2 + .55 * np.sin(a * 3 + 1) + .3 * np.sin(5 * a)) * np.clip((th - .12) / .35, 0, 1)
def hair(f, d, tris, g, sym=False, longest=.42):      # g: depth of the grooves, which are darker
    p = solid(f, d, 'hair', tris, sym=sym, longest=longest, hard=60); G = np.ascontiguousarray(np.broadcast_to(g, f.shape)).astype(np.float32)
    k = sample(G, f, p.V[p.F].reshape(-1, 3)) / float(G.max()); p.C = grey(1.0 - .42 * np.clip(k, 0, 1)).reshape(-1, 3, 3); return p
def hair_field(top=1.72): return Field((-1.75, 1.72), (-1.35, top), (-1.68, 1.68), .036)


def short():
    f = hair_field(); g = strands(f, (-.42, .86, .22), 26, .085, .55); d = egg(f, (-.03, .06, 0), (1.42, 1.44, 1.41)) + g
    tuft = smin(cap(f, (.55, 1.12, -.42), (1.12, .98, .12), .30, .22), cap(f, (1.12, .98, .12), (1.12, .78, .50), .22, .10), .12) + g * .8
    return front([hair(f, smax(smin(d, tuft, .16), below(f, SHORT), .07), 2500, g)] + headball())


def quiff():
    f = hair_field(1.95); A = both(f); g = strands(f, (-1, .15, 0), 24, .08); d = egg(f, (-.04, .02, 0), (1.38, 1.40, 1.37)) + g * .8; line = (SHORT[0], [v + (.10 if 1.3 < t < 2 else 0) for t, v in zip(*SHORT)]); comb = .075 * ripple(f.Z * 9 + .4 * np.sin(f.X * 3))
    w = smin(cap(f, (1.02, .92, 0), (.42, 1.42, 0), .44, .40), cap(A, (.98, .92, .38), (.34, 1.30, .42), .32, .34), .22); w = smin(w, cap(f, (.42, 1.42, 0), (-.55, 1.22, 0), .40, .28), .2) + comb
    return front([hair(f, smin(smax(d, below(f, line), .06), smax(w, .56 - f.Y, .1), .10), 2500, np.maximum(g, comb * (f.Y > 1.05)), sym=True)] + headball())


def pony():      # combed back to the knot of a ponytail
    f = hair_field(); g = strands(f, (-1, .28, 0), 30, .07); d = egg(f, (-.02, .03, 0), (1.375, 1.39, 1.37)) + g; line = ([0, .6, .95, 1.2, 1.5, 2.0, 2.5, PI], [.64, .66, .40, .16, .12, -.10, -.42, -.55])
    return front([hair(f, smax(d, below(f, line), .06), 2000, g, sym=True)] + headball() + ghost([ball((-1.55, .42, 0), .4, 'hair', 10, 7)]))


def tail():      # its joint is the knot, at (-1.36, .40, 0) of the head
    f = Field((-1.35, .35), (-2.1, .45), (-.62, .62), .034); g = .06 * ripple(f.Z * 12 + .5 * np.sin(f.Y * 3)); d = chain(f, [(-.02, .02, 0, .20), (-.42, .06, 0, .34), (-.78, -.30, 0, .43), (-.88, -.85, 0, .40), (-.72, -1.35, 0, .27), (-.45, -1.78, 0, .05)], .12) + g
    tie = tube([(-.13 + .02 * math.cos(t), .03 + .25 * math.cos(t), .25 * math.sin(t)) for t in np.linspace(0, TAU, 15)[:-1]], .10, 'trimw', 7, True)
    return front([hair(f, d, 900, g, sym=True), tie] + ghost([ball((1.36, -.40, 0), HEAD + .1, 'skin', 18, 12)]))


def buns():      # parted in the middle
    f = hair_field(); g = .075 * ripple(np.arctan2(f.Y - .1, f.X + .1) * 14 + .4 * np.sin(f.Z * 4)) * np.clip(1 - np.maximum(np.abs(f.Z) - .75, 0) / .55, 0, 1); d = egg(f, (-.02, .03, 0), (1.385, 1.40, 1.375)) + g; d = smax(d, -np.maximum(np.abs(f.Z) - .035, -(d + .075)), .04)
    line = ([0, .5, .9, 1.2, 1.5, 2.0, 2.5, PI], [.70, .58, .34, .08, .06, -.14, -.46, -.58]); return front([hair(f, smax(d, below(f, line), .06), 2100, g, sym=True)] + headball() + ghost([ball((-.25, .95, s * .98), .5, 'hair', 10, 7) for s in (-1, 1)]))


def bun():      # coiled hair; its centre is the origin
    f = Field((-.7, .7), (-.7, .7), (-.7, .7), .032); n = np.array((-.18, .62, .76)); n /= np.linalg.norm(n); M = align(n); q = [f.X * M[0, i] + f.Y * M[1, i] + f.Z * M[2, i] for i in range(3)]; r = np.sqrt(q[0] ** 2 + q[2] ** 2)
    g = .075 * ripple(np.arctan2(q[2], q[0]) * 1.5 + r * 11 + q[1] * 2); d = (np.sqrt(r ** 2 + (q[1] / .86) ** 2) - .56) * .9 + g; tie = tube([M @ np.array((.40 * math.cos(t), -.34, .40 * math.sin(t))) for t in np.linspace(0, TAU, 17)[:-1]], .085, 'trimw', 6, True)
    return front([hair(f, d, 620, g), tie] + ghost([ball(tuple(-n * 1.42), 1.36, 'hair', 18, 12)]))


def bob():
    f = Field((-1.78, 1.75), (-1.35, 1.72), (-1.78, 1.78), .038); low = np.clip((.35 - f.Y) / 1.3, 0, 1); a = np.arctan2(f.Z, f.X); g = .08 * ripple(a * 15 + .6 * np.sin(a * 4)) * np.clip((1.36 - f.Y) / .5, 0, 1)
    d = egg(f, (-.05, .08, 0), (1.46, 1.42, 1.44)) + g - .16 * low * low; d = np.minimum(d, np.maximum(np.sqrt((f.X + .05) ** 2 + f.Z ** 2) - 1.42 - .10 * low + g, np.maximum(f.Y - .1, -.9 - f.Y)) + .02)
    line = ([0, .62, .80, .90, 1.05, 1.6, 2.2, PI], [.46, .52, .30, -.50, -.74, -.84, -.92, -.96]); d = smax(smax(d, below(f, line), .09), -f.ball((0, 0, 0), 1.20), .05)
    return front([hair(f, d, 2500, g, sym=True)] + headball())


def curly():
    f = Field((-1.95, 1.8), (-1.2, 2.0), (-1.95, 1.95), .04); d = None; n = 74; rg = np.random.default_rng(5)
    for k in range(n):
        y = 1 - 1.62 * (k + .5) / n; r = math.sqrt(max(0, 1 - y * y)); t = k * 2.39996; p = np.array([r * math.cos(t), y, r * math.sin(t)]) * 1.30 + rg.normal(size=3) * .05
        if p[1] < np.interp(abs(math.atan2(abs(p[2]), p[0])), *SHORT) + .16: continue
        q = f.ball(tuple(p), rg.uniform(.30, .40)); d = q if d is None else smin(d, q, .05)
    g = np.clip(.30 - (np.sqrt(f.X ** 2 + f.Y ** 2 + f.Z ** 2) - 1.28), 0, .3); return front([hair(f, d, 3000, g, longest=0)] + headball())


# ------------------------------------------------------------------ body: the origin is the joint of the spine
def torso_field(): return Field((-1.15, 1.2), (-.45, 2.4), (-1.3, 1.3), .036)
def body(f, w=0.):      # shoulders that rise to the neck; the lower edge hangs over the hips
    a = f.side([(-.80, -.30, .1), (.76, -.30, .1), (.82, .50, .5), (.90, 1.12, .5), (.80, 1.75, .4), (.50, 2.12, .2), (-.46, 2.14, .2), (-.78, 1.85, .4), (-.90, 1.25, .5), (-.82, .50, .5)], .3)
    b = f.front(mf([(.97, -.30, .1), (.93, .45, .5), (.99, 1.05, .5), (1.06, 1.58, .35), (.88, 1.98, .3), (.42, 2.16, .1)]), .3); d = smax(a, b, .6); return smin(d, turned(f, [(.70, 1.5), (.66, 1.85), (.50, 2.06), (.46, 2.13)], (.01, 0)), .25) - w
def neck(): return lathe([(1.86, .44), (2.02, .39), (2.28, .37), (2.44, .42), (2.44, 0)], 'skin', 18, 'y')
def collar(r, mat, rad=.085, y=2.115): return hoop((.02, y, 0), r, r, rad, mat, 24, 7, lambda t: -.05 * math.cos(t))
SIDES = lambda w: band(lambda x, y, z: x + .03, w) + [lambda x, y, z: np.abs(z) - .45]      # a stripe down each side
def groove(d, line, w=.018, depth=.02): return np.maximum(d, -np.maximum(np.abs(line) - w, -(d + depth)))


def torso_tee():
    f = torso_field(); d = body(f); a = np.arctan2(f.Z, f.X); d = d + .030 * np.sin(f.Y * 8.5 + 1.8 * np.cos(2 * a) + a) * np.clip((.85 - f.Y) / .6, 0, 1) + .022 * np.sin((f.Y - np.abs(f.Z) * .8) * 11) * np.clip((np.abs(f.Z) - .45) / .3, 0, 1) * np.clip((f.Y - .9) / .4, 0, 1)
    d = np.maximum(d, -np.maximum(egg(f, (0, -.34, 0), (.70, .22, .86)), f.Y - 9)); p = solid(f, groove(d, f.Y + .13), 'shirt', 1200, longest=.5, hard=55); return front(areas(p, [(SIDES(.135), 'trim')]) + [collar(.47, 'trim'), neck()])


def torso_suit():      # swimming: cut out around the neck and the arms
    f = torso_field(); p = solid(f, body(f, -.02), 'shirt', 1000, longest=.4, hard=55); neckline = lambda x, y, z: y - (1.60 - .10 * np.sign(-x) + 1.7 * z * z); arms = lambda x, y, z: np.abs(z) - .80 - .55 * np.maximum(0, 1.55 - y)
    return front(areas(p, [(band(lambda x, y, z: np.abs(z) - (.50 + .24 * np.sin((y - .1) * 1.5)), .10), 'trim'), (band(neckline, .035), 'trim'), (neckline, 'skin'), (arms, 'skin')]) + [neck()])


def torso_race():      # skating: a wedge of trim colour down each side, a zip
    f = torso_field(); d = body(f, -.01); d = np.maximum(d, -np.maximum(np.maximum(np.abs(f.Z) - .02, -(d + .025)), -f.X)); p = solid(f, d, 'shirt', 1000, longest=.5, hard=55); wedge = lambda x, y, z: np.abs(z) - (.92 - .42 * np.clip((y - .1) / 1.6, 0, 1.2))
    return front(areas(p, [(wedge, 'trim')]) + [collar(.46, 'shirt', .13, 2.12), neck(), bx((.93, 1.75, 0), (.05, .16, .07), 'zip')])


def torso_jacket():      # quilted, with a zip and a stand-up collar
    f = torso_field(); a = np.arctan2(f.Z, f.X); q = .045 * np.abs(np.sin((f.Y - .12) * PI / .46)) ** .6; d = body(f, .015) - q * np.clip((f.Y - .05) / .2, 0, 1) * np.clip((1.95 - f.Y) / .2, 0, 1) + .012 * np.sin(a * 9 + f.Y * 5); d = np.maximum(d, -np.maximum(np.maximum(np.abs(f.Z) - .03, -(d + .04)), -f.X))
    yoke = lambda x, y, z: y - 1.50 + .10 * np.cos(np.arctan2(z, x)); p = solid(f, d, 'shirtm', 1700, longest=.5, hard=55); zipper = [tube([(.79, .02, 0), (.90, .55, 0), (.955, 1.10, 0), (.90, 1.55, 0), (.70, 1.95, 0)], .028, 'zip', 5), bx((.99, 1.42, 0), (.05, .20, .08), 'zip')]
    return front(areas(p, [(yoke, 'trim')]) + [collar(.52, 'shirtm', .17, 2.16), collar(.50, 'trim', .06, 2.32), neck(), hoop((-.01, -.22, 0), .80, .97, .085, 'trim', 26, 7)] + zipper)


def pelvis():
    f = Field((-1.05, 1.05), (-.85, .62), (-1.1, 1.1), .036); d = smin(egg(f, (-.01, -.16, 0), (.72, .46, .90)), egg(f, (0, .10, 0), (.62, .40, .76)), .2); d = smin(d, egg(both(f), (-.24, -.24, .38), (.52, .36, .42)), .15)
    p = solid(f, d, 'shorts', 560, longest=.5, hard=55); return front(areas(p, [(SIDES(.12), 'trim')]))
def cord(): return front([tube([(.66, -.24, s * .04), (.72, -.36, s * .12), (.62, -.56, s * .10)], .028, 'lace', 5) for s in (-1, 1)])


# ------------------------------------------------------------------ arms: the joint of the shoulder or elbow is the origin; right side
def pinhead(y, z, r=.10): return lathe([(0, r), (.03, r), (.045, r * .7), (.05, 0)], 'pin', 10, 'z', (0, y, z))
def limb(): return Field((-.6, .6), (-1.7, .62), (-.6, .6), .033)
def arm(): f = limb(); d = chain(f, [(0, 0, 0, .36), (.02, -.45, 0, .315), (0, -.95, 0, .265)], .1); return solid(f, smin(d, f.ball((0, -UPPER, 0), .30), .05), 'skin', 420, longest=.5)
def upper_tee():
    f = limb(); a = np.arctan2(f.Z, f.X); d = chain(f, [(0, .02, 0, .455), (0, -.30, .02, .44), (0, -.72, .03, .455)], .1) + .02 * np.sin(f.Y * 10 + 2 * a) * np.clip((-.1 - f.Y) / .3, 0, 1); d = smax(d, -.74 - f.Y, .03); d = np.maximum(d, -np.maximum(cap(f, (0, -.55, .02), (0, -1.2, .02), .35, .37), f.Y + .55)); p = solid(f, d, 'shirt', 460, sym=False, longest=.5)
    q = arm(); return front(areas(p, [(lambda x, y, z: -.60 - y, 'trim')]) + [take(q, q.V[q.F][:, :, 1].min(1) < -.55), pinhead(-UPPER, .285)])
def upper_naked(): return front([arm(), pinhead(-UPPER, .285), pinhead(0, .345)])
def upper_race(): f = limb(); d = smin(chain(f, [(0, 0, 0, .39), (.02, -.45, 0, .34), (0, -.95, 0, .30)], .1), f.ball((0, -UPPER, 0), .325), .05); return front(areas(solid(f, d, 'shirt', 420, longest=.5), [(stripe(.11), 'trim')]))
def upper_jacket():
    f = limb(); q = .05 * np.abs(np.sin((f.Y + .05) * PI / .42)) ** .6; d = smin(chain(f, [(0, 0, 0, .43), (.02, -.45, 0, .385), (0, -1.0, 0, .345)], .1), f.ball((0, -UPPER, 0), .36), .1) - q + .02; return front(areas(solid(f, d, 'shirtm', 640, longest=.5), [(lambda x, y, z: y + .22 + .2 * z, 'trim')]))


def fist(mat, r=1.):      # palm inwards (-Z), thumb in front
    f = Field((-.52, .56), (-1.72, -.70), (-.52, .52), .028); d = f.box((.01, -1.17, .015), (.285 * r, .29 * r, .205 * r), .17); d = smin(d, chain(f, [(.02, -1.40, .02, .19 * r), (.05, -1.40, -.17, .165 * r), (.05, -1.20, -.25, .13 * r)], .05), .08)
    for x in (-.135, .01, .155): d = np.maximum(d, -np.maximum(np.maximum(np.abs(f.X - x) - .016, -(d + .05)), f.Y + 1.12))
    d = smin(d, chain(f, [(.20, -.98, -.06, .115 * r), (.33, -1.14, -.13, .11 * r), (.27, -1.30, -.24, .095 * r)], .06), .035); d = smin(d, cap(f, (0, -.92, 0), (0, -1.05, 0), .20 * r, .22 * r), .1); return solid(f, d, mat, 560, sym=False, longest=.4, hard=60)
def cuff(y0, y1, r, mat, bulge=.03): return lathe([(y0, r - .10), (y0, r), ((y0 + y1) / 2, r + bulge), (y1, r), (y1, r - .10)], mat, 16, 'y')
def forearm(mat='skin', w=0., tris=260): f = limb(); return solid(f, chain(f, [(0, 0, 0, .285 + w), (.01, -.32, 0, .285 + w), (0, -.80, 0, .215 + w), (0, -1.05, 0, .19 + w)], .1), mat, tris, longest=.45)
def fore_bare(): return front([forearm(), fist('skin')])
def fore_band(): return front([forearm(), fist('skin'), cuff(-.92, -.66, .265, 'trimw')])
def fore_race(): return front([forearm('shirt', .025), fist('glove', 1.04), cuff(-.96, -.82, .25, 'trim', .01)])
def fore_jacket(): f = limb(); d = chain(f, [(0, 0, 0, .345), (.01, -.34, 0, .345), (0, -.72, 0, .32)], .1) - .035 * np.abs(np.sin((f.Y + .12) * PI / .4)) ** .6 + .01; return front([solid(f, d, 'shirtm', 420, longest=.45), cuff(-.95, -.72, .335, 'trim'), fist('glove', 1.16), cuff(-1.02, -.90, .30, 'glove', .02)])


# ------------------------------------------------------------------ legs: the joint of the hip, knee or ankle is the origin; right side, the other leg is at -Z, so the inside is flat
def leg(): return Field((-.8, .8), (-2.05, .62), (-.62, .8), .036)
INNER = lambda f: -.492 - f.Z
stripe = lambda w, z0=0., tilt=0.: band(lambda x, y, z: x + tilt * y, w) + [lambda x, y, z: z - z0]
def thigh(f, w=0.): return np.maximum(chain(f, [(-.02, 0, 0, .47 + w), (0, -.55, 0, .43 + w), (0, -1.35, 0, .335 + w)], .1), INNER(f))
def knee(): return [ball((0, -THIGH, 0), .375, 'skin', 16, 11), pinhead(-THIGH, .355)]
def thigh_shorts():
    f = leg(); a = np.arctan2(f.Z, f.X); d = chain(f, [(-.02, 0, .02, .515), (0, -.40, .04, .545), (0, -.86, .06, .60)], .1) + .024 * np.sin(a * 6 + f.Y * 3) * np.clip((-.2 - f.Y) / .6, 0, 1); d = smax(d, -.84 - f.Y, .03); d = np.maximum(d, -np.maximum(cap(f, (0, -.62, .04), (0, -1.4, .06), .47, .52), f.Y + .60)); d = groove(np.maximum(d, INNER(f)), f.Y + .74)
    q = solid(f, thigh(f), 'skin', 420, sym=False, longest=.5); return front(areas(solid(f, d, 'shorts', 620, sym=False, longest=.5, hard=50), [(stripe(.12, .2), 'trim')]) + [take(q, q.V[q.F][:, :, 1].min(1) < -.60)] + knee())
def thigh_swim(): f = leg(); return front(areas(solid(f, thigh(f, .012), 'shorts', 420, sym=False, longest=.5), [(stripe(.14, .2), 'trim'), (lambda x, y, z: -.90 - y, 'skin'), (band(lambda x, y, z: y + .90, .035), 'trim')]) + knee())      # trunks to the middle of the thigh
def thigh_race(): f = leg(); d = np.maximum(smin(thigh(f, .03), f.ball((0, -THIGH, 0), .395), .08), INNER(f)); return front(areas(solid(f, d, 'shorts', 460, sym=False, longest=.5), [(stripe(.13, .1), 'trim')]))
def thigh_trousers():
    f = leg(); a = np.arctan2(f.Z, f.X); d = smin(chain(f, [(-.02, 0, .01, .52), (0, -.6, .03, .515), (0, -1.40, .02, .445)], .1), f.ball((0, -THIGH, 0), .455), .1) + .022 * np.sin(f.Y * 9 + 2 * a) * np.clip((-.9 - f.Y) / .4, 0, 1); return front(areas(solid(f, np.maximum(d, INNER(f)), 'shorts', 620, sym=False, longest=.5), [(stripe(.11, .1), 'trim')]))


def calf(f, w=0.): return chain(f, [(0, 0, 0, .335 + w), (-.05, -.42, 0, .345 + w), (0, -1.05, 0, .235 + w), (0, -1.5, 0, .22 + w)], .12)
def shin_sock():
    f = limb(); d = calf(f); p = solid(f, d, 'skin', 300, longest=.45); s = smax(np.maximum(d - .055 + .012 * np.cos(np.arctan2(f.Z, f.X) * 14), -1.6 - f.Y), f.Y + .73, .06)
    return front([take(p, p.V[p.F][:, :, 1].max(1) > -.86)] + areas(solid(f, s, 'white', 420, longest=.45), [(band(lambda x, y, z: y + .90, .05), 'trim'), (band(lambda x, y, z: y + 1.06, .035), 'trim')]))
def shin_bare(): f = limb(); return front([solid(f, calf(f), 'skin', 300, longest=.45), pinhead(-SHIN, .215, .07)])
def shin_race(): f = limb(); return front(areas(solid(f, calf(f, .04), 'shorts', 320, longest=.45), [(stripe(.11), 'trim')]))
def shin_trousers(): f = leg(); a = np.arctan2(f.Z, f.X); d = chain(f, [(0, 0, 0, .44), (-.03, -.5, 0, .42), (0, -1.30, 0, .43)], .12) + .03 * np.sin(f.Y * 10 + 2 * a) * np.clip((-.5 - f.Y) / .5, 0, 1); return front(areas(solid(f, smax(d, -1.32 - f.Y, .06), 'shorts', 480, sym=False, longest=.45), [(stripe(.10), 'trim'), (lambda x, y, z: -1.18 - y, 'trim')]))


PLAN = mirrored([(-.44, 0, .1), (-.42, .24, .16), (0, .27, .3), (.45, .385, .3), (.86, .31, .3), (1.04, 0, .2)])
def foot_field(top=.42): return Field((-.62, 1.2), (-.46, top), (-.58, .58), .029)
def laces(x0, y0, dy, w=.13): return [tube([(x0 + .11 * k, y0 - dy * k, -w), (x0 + .03 + .11 * k, y0 + .05 - dy * k, 0), (x0 + .11 * k, y0 - dy * k, w)], .026, 'lace', 5) for k in range(4)]
def foot_shoe():
    f = foot_field(); pl = f.plan(PLAN, .1); top = f.side([(-.42, -.5), (-.44, .10, .1), (-.36, .24, .06), (.10, .20, .08), (.30, .04, .2), (.62, -.10, .3), (.98, -.18, .15), (1.06, -.5)], .05); up = smax(smax(pl + .035, top, .16), -.16 - f.Y, .02); up = smax(up, -cap(f, (0, .1, 0), (0, .6, 0), .235, .25), .05); up = smin(up, f.box((.20, .19, 0), (.045, .16, .13), .04, -.55), .03)
    bars = [(band(lambda x, y, z, k=k: x + .55 * y - .06 - .17 * k, .045) + [lambda x, y, z: np.abs(z) - .13], 'trim') for k in range(3)]; upper = areas(solid(f, up, 'white', 560, longest=.45, hard=55), bars + [([lambda x, y, z: -.29 - x, lambda x, y, z: y + .02], 'trim')])
    s = smax(smax(pl - .012, f.Y + .13 - .06 * np.clip((f.X - .55) / .5, 0, 1), .05), -.40 - f.Y + .05 * np.clip((f.X - .6) / .45, 0, 1) ** 2, .05); sole = areas(solid(f, s, 'foam', 420, longest=.45, hard=50), [(lambda x, y, z: -.295 + .04 * np.clip((x - .6) / .45, 0, 1) - y, 'sole')])
    bows = [tube([(.25, .20, 0), (.24, .25, s * .12), (.30, .22, s * .20), (.27, .19, s * .06)], .022, 'lace', 4) for s in (-1, 1)]; return front(upper + sole + laces(.27, .115, .085) + bows + [hoop((0, .20, 0), .245, .235, .04, 'white', 18, 6, lambda t: .03 * math.cos(2 * t))])
def foot_bare():
    f = foot_field(); d = chain(f, [(0, .05, 0, .24), (.05, -.12, 0, .25), (.48, -.23, .02, .23)], .15); d = smin(d, egg(f, (-.20, -.20, 0), (.22, .19, .21)), .12); d = smin(d, egg(f, (.55, -.25, .01), (.30, .15, .32)), .1)
    for i, z in enumerate((-.23, -.08, .05, .165, .26)): d = smin(d, egg(f, (.86 - .045 * i - .02 * i * (i > 2), -.27, z), (.13, .10 - .008 * i, (.095, .068, .064, .06, .056)[i])), .025)
    return front([solid(f, smax(d, -.38 - f.Y, .04), 'skin', 680, sym=False, longest=.4)])
def foot_boot():
    f = foot_field(.85); pl = f.plan(PLAN, .1); d = smax(smax(pl - .03, f.side([(-.50, -.5), (-.50, .5), (-.44, .74), (.34, .74), (.38, .30, .2), (.62, .10, .3), (1.06, -.05, .2), (1.10, -.5)], .06), .16), -.24 - f.Y, .02); s = smax(smax(pl - .055, f.Y + .20, .04), -.40 - f.Y, .04)
    straps = [rbox((x, y, 0), (l, .11, w), .05, 'trim') for x, y, l, w in ((.06, .58, .72, .84), (.10, .34, .72, .84), (.58, .04, .34, .80))]; return front([solid(f, d, 'dark', 560, longest=.45), solid(f, s, 'sole', 280, longest=.45), cuff(.64, .86, .43, 'trimw', .03)] + straps + [bx((.26, y, .43), (.16, .07, .03), 'steel') for y in (.58, .34)])
def foot_skate():
    f = foot_field(.75); pl = f.plan(PLAN, .1); d = smax(smax(pl, f.side([(-.46, -.5), (-.47, .3), (-.42, .56), (.26, .50), (.30, .22, .2), (.58, .02, .3), (1.0, -.13, .2), (1.04, -.5)], .06), .16), -.36 - f.Y, .04); bars = [(band(lambda x, y, z, k=k: x + .5 * y - .10 - .22 * k, .055) + [lambda x, y, z: np.abs(z) - .15], 'trim') for k in range(3)]; p = areas(solid(f, d, 'dark', 560, longest=.45), bars + [(lambda x, y, z: y - .42, 'trim')])
    cups = [lathe([(-.60, .06), (-.58, .11), (-.44, .13), (-.36, .24)], 'steel', 12, 'y', (x, 0, 0)) for x in (-.18, .66)]; blade = extr([(-1.10, -.80), (-1.04, -.83), (1.92, -.83), (2.04, -.77), (2.02, -.60), (-1.10, -.60)], -.028, .028, 'steel')
    return front(p + laces(.31, .27, .10, .14) + cups + [tube([(-1.10, -.60, 0), (2.0, -.60, 0)], .065, 'steel', 8), blade] + [ball((x, -.60, 0), .075, 'trim', 8, 6) for x in (-1.10, 2.0)])


# ------------------------------------------------------------------ what they wear and carry
def ski():      # a craft stick with its tip bent up, a painted stripe and a binding; the foot stands at x = 0
    xs = np.linspace(-3.9, 5.7, 27); y0 = -SOLE + .02; lift = lambda x: .9 * max(0, (x - 4.1) / 1.6) ** 2; half = lambda x: .39 * math.sqrt(max(.001, 1 - max(0, (abs(x - .9) - 4.42) / .385) ** 2)); rows = []
    for x in xs: h, k = y0 + lift(x), half(x); e = min(.035, k * .5); rows.append([(x, h - .16, -k), (x, h - .035, -k), (x, h, -k + e), (x, h, k - e), (x, h - .035, k), (x, h - .16, k), (x, h - .16, -k)])
    p = grid_part(rows, 'wood', 50); n = np.cross(p.V[p.F[:, 1]] - p.V[p.F[:, 0]], p.V[p.F[:, 2]] - p.V[p.F[:, 0]]); c = p.V[p.F].mean(1); mid = np.array([y0 + lift(x) - .08 for x in c[:, 0]]); p = p if (n[:, 1] * (c[:, 1] - mid)).sum() > 0 else grid_part(rows, 'wood', 50, True)
    parts = areas(p, [(band(lambda x, y, z: z, .10) + [lambda x, y, z: np.abs(x - .3) - 1.6], 'shirt'), (lambda x, y, z: x - 4.55, 'trim'), (band(lambda x, y, z: x - 4.3, .07), 'trim')]); return front(parts + [rbox((.98, y0 + .07, 0), (.26, .16, .66), .05, 'dark'), rbox((-.46, y0 + .08, 0), (.22, .18, .56), .05, 'dark'), rbox((.30, y0 + .02, 0), (1.5, .06, .50), .025, 'steel')])


def sweatband():
    b = lathe([(-.15, 1.355), (-.13, 1.44), (-.05, 1.475), (.05, 1.475), (.13, 1.44), (.15, 1.355)], 'trimw', 34, 'y'); ends = [tube([(-1.44, .02, 0), (-1.62, -.12, s * .16), (-1.70, -.40, s * .30), (-1.66, -.72, s * .36)], [.09, .12, .11, .06], 'trimw', 6) for s in (-1, 1)]
    return front(shift([b, ball((-1.50, 0, 0), .17, 'trimw', 9, 7)] + ends, (-.02, .40, 0), rot('z', .20)) + headball())


def outward(rows, mat, about=(0, 0, 0)):      # surface patch with its front away from a point
    p = grid_part(rows, mat, 60); n = np.cross(p.V[p.F[:, 1]] - p.V[p.F[:, 0]], p.V[p.F[:, 2]] - p.V[p.F[:, 0]]); return p if (n * (p.V[p.F].mean(1) - np.array(about))).sum() > 0 else grid_part(rows, mat, 60, True)
def goggles(r, y):      # pushed up onto the forehead of a shell of radius r; the strap runs round the back
    e0 = math.asin(min(.95, (y - .1) / r))
    def at(a, e, up): t, k, q = a * .80, e0 + e * .215 * (1 - .28 * a ** 4) + (.10 * math.exp(-(a * 5) ** 2) * -e if e < 0 else 0), r + up; return (q * math.cos(k) * math.cos(t) - .06, q * math.sin(k) + .10, (q - .07) * math.cos(k) * math.sin(t))
    A, E = np.linspace(-1, 1, 15), np.linspace(-1, 1, 7); lens = outward([[at(a, e, .14 - .05 * a * a - .03 * e * e) for a in A] for e in E], 'lens'); lo, hi = lens.V[:, 1].min(), lens.V[:, 1].max(); lens = lens.tint(lambda x, y, z: mix((1.0, .62, .10), (.88, .16, .42), step(lo, hi, y)))
    edge = [(a, -1) for a in A] + [(1, e) for e in E[1:-1]] + [(a, 1) for a in A[::-1]] + [(-1, e) for e in E[::-1][1:-1]]; frame = tube([at(a * 1.03, e * 1.08, .055) for a, e in edge], .085, 'strap', 7, True); rows = []
    for t in np.linspace(.78, TAU - .78, 27): b = min(t, TAU - t); h = r * math.sin(e0) + .12 - .62 * (max(0, b - .8) / (PI - .8)) ** 1.2; q = math.sqrt(max(.2, (r + .035) ** 2 - (h - .1) ** 2)); rows.append([(q * math.cos(t) - .06, h + k, (q - .06) * math.sin(t)) for k in (-.13, 0, .13)])
    return [lens, frame] + areas(outward(rows, 'strap'), [(lambda x, y, z: .035 - np.abs(np.mod(np.arctan2(z, x) * 6, 1) - .5) * .2, 'trim')])


def helmet():
    line = ([0, .8, 1.05, 1.5, 2.0, 2.6, PI], [.62, .58, .10, -.42, -.55, -.78, -.82]); f = Field((-1.72, 1.75), (-1.1, 1.9), (-1.7, 1.7), .038); out = egg(f, (-.06, .10, 0), (1.52, 1.50, 1.45)); d = smin(out, smax(egg(f, (-.06, .10, 0), (1.62, 1.60, 1.45)), np.abs(f.Z) - .24, .08), .06); d = smax(smax(d, below(f, line), .06), -f.ball((0, 0, 0), 1.27), .03)
    for t, z in ((.95, .55), (1.75, .60)): vent = f.box((math.cos(t) * 1.4, math.sin(t) * 1.4 + .1, 0), (.34, .3, 9), .1, t - PI / 2); d = smax(d, -np.maximum(np.maximum(vent, np.abs(np.abs(f.Z) - z) - .085), -(out + .12)), .03)
    edge = lambda t: (lambda h: (1.44 * math.sqrt(1 - ((h - .1) / 1.5) ** 2) * math.cos(t) - .06, h + .015, 1.39 * math.sqrt(1 - ((h - .1) / 1.5) ** 2) * math.sin(t)))(float(np.interp(abs(t), *line))); rim = tube([edge(t) for t in np.linspace(-PI, PI, 41)[:-1]], .06, 'strap', 6, True)
    return front(areas(solid(f, d, 'shell', 1500, longest=.5, hard=55), [(band(lambda x, y, z: z, .24) + [lambda x, y, z: y + .55 + .9 * (x > 0)], 'shellt')]) + [rim] + goggles(1.52, .86) + headball())
def hood():      # skating: the hood of the suit, and glasses
    f = Field((-1.6, 1.6), (-1.35, 1.6), (-1.6, 1.6), .038); d = smax(egg(f, (-.03, .03, 0), (1.36, 1.38, 1.36)), below(f, ([0, .75, 1.0, 1.25, PI], [.70, .55, -.10, -1.2, -1.3])), .05); p = solid(f, smax(d, -f.ball((0, 0, 0), 1.24), .03), 'shirt', 1000, longest=.5, hard=55)
    return front(areas(p, [(band(lambda x, y, z: z, .20), 'trim')]) + goggles(1.37, .74) + headball())
def swimcap():
    f = Field((-1.6, 1.6), (-1.1, 1.65), (-1.6, 1.6), .038); a = np.arctan2(f.Z, f.X); d = egg(f, (-.02, .05, 0), (1.345, 1.40, 1.335)) + .012 * np.sin(a * 7 + 2 * f.Y) * np.clip((.9 - f.Y) / .5, 0, 1); d = groove(d, f.Z, .014); d = smax(smax(d, below(f, ([0, .8, 1.2, 1.6, 2.2, PI], [.60, .52, .16, .08, -.35, -.62])), .05), -f.ball((0, 0, 0), 1.24), .03)
    out = areas(solid(f, d, 'shell', 1000, longest=.5, hard=55), [(band(lambda x, y, z: np.abs(z) - .42, .11), 'shellt')]); r, e = 1.36, .56
    for s in (-1, 1):
        c = np.array((r * math.cos(e) * math.cos(.36), r * math.sin(e) + .05, s * r * math.cos(e) * math.sin(.36))); M = align(c) @ np.diag([.72, 1, 1]); out += shift([lathe([(-.06, .30), (.10, .32), (.13, .27)], 'strap', 16, 'y'), lathe([(.10, .285), (.145, .17), (.16, 0)], 'lensb', 16, 'y')], c, M)
    def at(t): k = e * (1 - .9 * (min(t, TAU - t) - .55) / 2.6); return ((r + .02) * math.cos(t) * math.cos(k), .05 + (r + .02) * math.sin(k), r * math.sin(t) * math.cos(k))
    return front(out + [tube([at(t) for t in np.linspace(.62, TAU - .62, 25)], .045, 'strap', 6), tube([(1.20, .80, -.18), (1.24, .83, 0), (1.20, .80, .18)], .035, 'strap', 5)] + headball())


MODELS = {k: globals()[k] for k in ('head', 'short', 'quiff', 'pony', 'tail', 'buns', 'bob', 'curly', 'torso_tee', 'torso_suit', 'torso_race', 'torso_jacket', 'pelvis', 'cord', 'foot_shoe', 'foot_bare', 'foot_boot', 'foot_skate', 'ski', 'sweatband', 'helmet', 'hood', 'swimcap')}
def left(fn):
    def made():
        out = []
        for p in fn(): q = p.moved(np.diag([-1., 1., 1.])); q.ghost = getattr(p, 'ghost', False); out.append(q)
        return out
    return made
for fn in (bun, upper_tee, upper_naked, upper_race, upper_jacket, fore_bare, fore_band, fore_race, fore_jacket, thigh_shorts, thigh_swim, thigh_race, thigh_trousers, shin_sock, shin_bare, shin_race, shin_trousers): MODELS[fn.__name__ + 'R'] = fn; MODELS[fn.__name__ + 'L'] = left(fn)
META = dict(ao=1.1, gap=5)
