"""The spectators, size 10: about ten units tall, standing on y = 0. Built facing +X, turned to face +Z.
Plush toys come as body and arms (the arms turn about the shoulders, at PIVOT); main colour from the instance."""
from shapes import *
W = (1, 1, 1); PIVOT = 5.0
MAT.update(fur=(W, .95, 0, 0, 41), furl=(W, .95, 0, 0, 42), furd=((.62, .60, .60), .95, 0, 0, 41), felt=((.9, .9, .9), .95, 0, 0, 33), pink=((.95, .62, .70), .95, 0, 0, 33), eye=((.03, .03, .035), .10, 0, 1, 0), nose=((.13, .08, .07), .35, 0, .5, 0), thread=((.16, .10, .09), .8, 0, 0, 0), satin=((.84, .14, .13), .36, 0, .3, 0), brass=((.90, .68, .30), .32, 1, .2, 0),
           any=(W, .22, 0, .9, 1), anym=(W, .45, 0, .2, 1), anyl=(W, .24, 0, .9, 2), beak=((.95, .46, .10), .30, 0, .7, 0), white=((.97, .96, .93), .35, 0, .5, 0), spark=((1, 1, 1), .2, 0, 1, 0), dough=(W, .86, 0, 0, 30), icing=((.98, .97, .94), .42, 0, .3, 31), candy=((.9, .2, .2), .16, 0, .9, 0),
           snow=((.96, .97, 1.0), .82, 0, 0, 31), coal=((.07, .07, .08), .6, 0, .2, 0), carrot=((.95, .47, .11), .55, 0, .1, 0), silk=((.10, .095, .115), .4, 0, .3, 0), knit=(W, .95, 0, 0, 47), twig=((.36, .24, .15), .85, 0, 0, 28), shell=(W, .55, 0, .1, 1), tin=(W, .34, .55, .3, 1), chrome=((.78, .80, .83), .28, .95, 0, 0), dark=((.10, .10, .12), .5, 0, .3, 0), screen=((.05, .14, .16), .15, .2, 1, 0), lamp=((.55, .95, 1), .5, 0, 0, 20),
           coat=((.12, .13, .165), .48, 0, .15, 0), bib=((.96, .95, .92), .5, 0, .1, 0), foot=((.95, .60, .16), .42, 0, .3, 0), cheek=((.96, .66, .62), .6, 0, 0, 0))
SEAM = lambda f, d, w=.05, depth=.12: np.maximum(d, -np.maximum(np.abs(f.Z) - w, -(d + depth)))
inside = lambda c, r: (lambda x, y, z: 1 - np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((np.abs(z) - c[2]) / r[2]) ** 2))


# ------------------------------------------------------------------ plush
def plush(shape, lights=(), tris=1000, tufts=300, box=((-3.9, 4.9), (-.2, 12), (-4.2, 4.2)), h=.12, seam=True):
    f = Field(*box, h); d = shape(f, both(f)); d = smax(SEAM(f, d) if seam else d, -f.Y, .3); p = cut_base(solid(f, d, 'fur', tris, longest=1.9), .02); parts = areas(p, lights); return parts + [fuzz(q, max(12, int(tufts * len(q.F) / sum(len(k.F) for k in parts))), .62, .10) for q in parts if q.mat[:3] == 'fur']
def seat(f, A, legs=True):      # belly and outstretched legs, common to most
    d = smin(egg(f, (0, 3.1, 0), (2.45, 3.05, 2.75)), egg(f, (.1, 1.9, 0), (2.7, 1.95, 2.95)), .8); return smin(d, smin(cap(A, (.8, 1.15, 1.75), (3.0, 1.15, 2.05), 1.12, 1.02), egg(A, (3.25, 1.25, 2.1), (.72, 1.28, 1.05)), .4), .35) if legs else d
def arms(mat='fur', tip=None, r=.80, reach=2.4): f = Field((-1.4, 1.9), (-3.9, 1.2), (-4.7, 4.7), .11); A = both(f); d = smin(cap(A, (.0, -.15, 2.05), (.45, -reach, 3.15), r, r * .92), A_ball(A, (.55, -reach - .15, 3.25), r * 1.08), .3); p = solid(f, d, mat, 420, longest=1.7); q = areas(p, [(inside((1.25, -reach - .25, 3.0), (.55, .62, .70)), 'furl')] if tip is None else tip); return front(q + [fuzz(k, 45, .6, .10) for k in q if k.mat[:3] == 'fur'] + ghost([ball((0, -1.9, 0), 2.6, 'fur', 12, 8)]))
def A_ball(A, c, r): return egg(A, c, (r, r, r))
def eyes(x, y, z, r=.40, mat='eye'): return [q for s in (-1, 1) for q in (ball((x, y, s * z), r, mat, 11, 7, (.7, 1.05, 1)), ball((x + r * .62, y + r * .34, s * z + r * .24), r * .24, 'spark', 6, 4))]
def smile(x, y, w=.55, drop=.35): return [tube([(x + .02, y + .42, 0), (x + .05, y, 0)], .055, 'thread', 4)] + [tube([(x + .05, y, 0), (x + .02, y - drop, s * w * .55), (x - .16, y - drop * .7, s * w)], .055, 'thread', 4) for s in (-1, 1)]
def stitches(x, y, z, a, b): return [tube([(x, y + a * math.sin(t), z + b * math.cos(t)), (x + .08, y + a * .72 * math.sin(t), z + b * .72 * math.cos(t))], .05, 'thread', 3) for t in np.arange(7) / 7 * TAU]
def bowtie(x, y, c, k=1.): f = Field((-.4, .5), (-.9, .9), (-1.6, 1.6), .06); a = np.abs(f.Z); d = smax(np.abs(f.Y) - .16 - .52 * np.clip(a / 1.3, 0, 1) ** .8, np.sqrt(f.X ** 2 + (np.maximum(a - 1.1, 0)) ** 2) - .26, .15); p = col(solid(f, d + .05 * np.cos(f.Y * 9) * (a > .3), 'satin', 260, longest=.9), c); return shift([p, col(ball((.12, 0, 0), .30, 'satin', 9, 6, (.8, 1, .9)), c)], (x, y, 0), np.eye(3) * k)
def scarf(y, r, c, mat='felt', w=.45, tail=True):
    q = [col(hoop((.05, y, 0), r, r * 1.04, w, mat, 22, 8), c)]
    if tail: q += [col(tube([(r * .92, y - .05, .55), (r + .55, y - .9, .85), (r + .62, y - 2.1, 1.05)], [w * .9, w * 1.05, w * .9], mat, 8), c)]
    return q


def bear():
    def shape(f, A): d = smin(seat(f, A), egg(f, (.25, 7.35, 0), (2.25, 2.2, 2.5)), .45); d = smin(d, egg(f, (2.05, 6.75, 0), (1.05, .85, 1.12)), .3); return smin(d, smax(egg(A, (-.05, 9.05, 1.85), (.58, 1.0, 1.02)), -egg(A, (.62, 9.1, 1.9), (.42, .62, .62)), .2), .2)
    p = plush(shape, [(inside((2.2, 2.9, 0), (1.5, 2.2, 1.9)), 'furl'), (inside((2.6, 6.75, 0), (1.05, .98, 1.25)), 'furl'), (inside((.55, 9.1, 1.88), (.5, .68, .70)), 'furl'), (inside((4.0, 1.25, 2.1), (.55, .95, .78)), 'furl')])
    return front(p + eyes(2.32, 7.75, .95) + [ball((3.05, 7.15, 0), .38, 'nose', 11, 7, (.75, .8, 1.25))] + smile(3.05, 6.42) + [q for s in (-1, 1) for q in stitches(4.0, 1.25, s * 2.1, .92, .74)] + bowtie(2.25, 5.35, (.86, .16, .14)))
def bunny():
    def shape(f, A): d = smin(seat(f, A), egg(f, (.25, 7.2, 0), (2.15, 2.05, 2.25)), .45); d = smin(d, egg(A, (1.95, 6.6, .55), (.75, .62, .72)), .25); e = smin(chain(A, [(-.2, 8.6, .85, .55), (-.35, 10.4, 1.25, .78), (-.5, 12.3, 1.6, .60), (-.55, 13.2, 1.75, .20)], .4), 9 + 0 * f.X, .1); d = smin(d, smax(smax(e, np.abs(f.X + .35 + .06 * (f.Y - 9)) - .34, .25), -egg(A, (.25, 11.2, 1.38), (.45, 1.75, .45)), .12), .2); return smin(d, f.ball((-2.7, 2.0, 0), 1.05), .2)
    p = plush(shape, [(inside((2.2, 2.9, 0), (1.5, 2.1, 1.8)), 'furl'), (inside((2.3, 6.6, .5), (.8, .75, .95)), 'furl'), (inside((.05, 11.2, 1.38), (.4, 1.75, .5)), 'pink'), (inside((4.0, 1.25, 2.1), (.55, .95, .78)), 'furl')], box=((-4.2, 4.9), (-.2, 13.8), (-4.2, 4.2)))
    return front(p + eyes(2.12, 7.55, .95, .38) + [col(ball((2.62, 6.98, 0), .28, 'nose', 9, 6, (.7, .75, 1.2)), (.90, .42, .50))] + smile(2.66, 6.35, .45) + [rbox((2.62, 5.98, s * .17), (.14, .46, .30), .05, 'white') for s in (-1, 1)] + scarf(5.35, 1.85, (.20, .48, .86)) + [q for s in (-1, 1) for q in stitches(4.0, 1.25, s * 2.1, .92, .74)])
def cat():
    def shape(f, A): d = smin(seat(f, A), egg(f, (.25, 7.25, 0), (2.15, 2.0, 2.5)), .45); d = smin(d, egg(A, (2.0, 6.65, .50), (.70, .55, .66)), .22); e = smax(smax(smax((A.Z - 1.45) * .75 + (f.Y - 10.4) * .55, -(A.Z - 1.45) * .75 + (f.Y - 10.4) * .55, .1), np.abs(f.X) - .40, .2), 8.0 - f.Y, .1); d = smin(d, smax(e, -egg(A, (.45, 9.1, 1.45), (.30, .75, .5)), .1), .25); return smin(d, chain(f, [(-2.2, 1.0, .5, .55), (-3.0, 1.3, 2.4, .52), (-2.0, 1.1, 3.6, .50), (-.6, .8, 4.2, .42)], .3), .2)
    st = [(band(lambda x, y, z, k=k: x + .9 * (y - 8.6) * .25 - (.9 - 1.05 * k), .20) + [lambda x, y, z: y - 8.2], 'furd') for k in range(3)] + [(band(lambda x, y, z, k=k: y - (4.6 - 1.25 * k) - .18 * np.abs(z), .22) + [lambda x, y, z: -.7 - x], 'furd') for k in range(3)]
    p = plush(shape, st + [(inside((2.2, 2.9, 0), (1.5, 2.1, 1.7)), 'furl'), (inside((2.4, 6.6, .45), (.75, .72, .95)), 'furl'), (inside((.40, 9.05, 1.45), (.32, .72, .52)), 'pink'), (inside((4.0, 1.25, 2.1), (.55, .95, .78)), 'furl')], tris=1100, box=((-3.9, 4.9), (-.2, 11.2), (-5.0, 5.0)))
    w = [tube([(2.35, 6.65 + .22 * k, s * .75), (2.3, 6.7 + .5 * k, s * 2.0), (2.0, 6.6 + .7 * k, s * 2.9)], [.045, .035, .015], 'white', 3) for s in (-1, 1) for k in (-1, 0, 1)]; return front(p + eyes(2.10, 7.65, .98, .42) + [col(ball((2.66, 7.0, 0), .24, 'nose', 9, 6, (.7, .75, 1.2)), (.90, .42, .50))] + smile(2.70, 6.42, .5) + w + [col(hoop((.05, 5.35, 0), 1.75, 1.85, .26, 'satin', 22, 6), (.14, .55, .50)), ball((1.98, 5.05, 0), .42, 'brass', 11, 8)])
def elephant():
    def shape(f, A): d = smin(seat(f, A), egg(f, (.15, 7.3, 0), (2.3, 2.25, 2.35)), .45); d = smin(d, chain(f, [(1.7, 6.9, 0, .92), (2.9, 5.9, 0, .72), (3.45, 4.7, 0, .60), (4.15, 4.0, 0, .56), (4.75, 4.45, 0, .55)], .3) + .06 * np.cos((f.Y * .8 - f.X * .6) * 7), .35); ear = smax(egg(A, (-.55, 7.5, 3.35), (.62, 2.35, 1.75)), -egg(A, (.30, 7.4, 3.5), (.55, 1.8, 1.25)), .25); return smin(d, ear, .3)
    p = plush(shape, [(inside((2.2, 2.9, 0), (1.5, 2.1, 1.8)), 'furl'), (inside((.10, 7.45, 3.45), (.75, 1.9, 1.35)), 'furl')], tris=1200, box=((-3.9, 5.6), (-.2, 10.4), (-5.4, 5.4)))
    nails = [ball((3.92, .55 + .02 * k, s * (2.1 + .62 * k)), .27, 'white', 7, 5, (.5, 1, 1)) for s in (-1, 1) for k in (-1, 0, 1)]; return front(p + eyes(2.22, 7.95, 1.05, .36) + nails + bowtie(.4, 9.75, (.94, .42, .60), .85))
def dino():
    def shape(f, A): d = smin(seat(f, A), chain(f, [(-.2, 4.6, 0, 2.0), (.1, 7.2, 0, 1.95)], .5), .5); d = smin(d, egg(f, (1.2, 7.25, 0), (2.3, 1.7, 1.95)), .5); d = smin(d, egg(f, (2.35, 6.75, 0), (1.35, 1.05, 1.55)), .3); d = smin(d, chain(f, [(-1.8, 1.7, 0, 1.45), (-3.6, 1.0, .3, .95), (-5.1, .7, 1.0, .35)], .5), .4); return smin(d, A_ball(A, (1.35, 8.55, .95), .62), .2)
    spots = [(inside(c, (r, r, r)), 'furd') for c, r in (((-1.4, 6.3, 1.5), .62), ((-.9, 3.6, 2.6), .75), ((-1.9, 2.4, 1.9), .55), ((-.6, 8.2, 1.4), .5), ((.2, 5.2, 2.0), .45))]
    p = plush(shape, spots + [(inside((2.1, 3.0, 0), (1.6, 2.6, 1.7)), 'furl')], tris=1200, tufts=120, box=((-5.8, 4.9), (-.2, 9.9), (-4.2, 4.2)), seam=False); sp = []
    for x, y, a, s in ((.1, 9.0, .1, .75), (-1.35, 8.55, .6, .95), (-2.05, 7.1, 1.15, 1.05), (-2.15, 5.5, 1.35, 1.1), (-2.55, 3.9, 1.1, 1.05), (-3.35, 2.6, .8, .85), (-4.3, 1.75, .5, .6)): sp.append(col(extr([(-.62 * s, -.35), (.62 * s, -.35), (.45 * s, .45 * s), (0, 1.25 * s), (-.45 * s, .45 * s)], -.17, .17, 'felt', ang=30), (.98, .62, .20)).moved(rot('z', a), (x, y, .3 * max(0, -3 - x))))
    return front(p + sp + eyes(1.88, 8.72, 1.0, .36) + [ball((3.62, 7.2, s * .5), .11, 'nose', 6, 4) for s in (-1, 1)] + [tube([(3.45 - .5 * (t / 1.3) ** 2, 6.42 + .35 * (t / 1.3) ** 2, t) for t in np.linspace(-1.25, 1.25, 9)], .06, 'thread', 4)])
def duckling():
    def shape(f, A): d = smin(seat(f, A, False), egg(f, (.15, 7.4, 0), (2.2, 2.15, 2.25)), .5); d = smin(d, cap(f, (-1.8, 2.6, 0), (-3.4, 4.0, 0), 1.1, .35), .5); return smin(d, chain(f, [(0, 9.3, 0, .35), (-.5, 10.1, 0, .30), (-1.1, 10.3, 0, .12)], .2), .2)
    p = plush(shape, [(inside((2.0, 3.0, 0), (1.6, 2.4, 1.9)), 'furl')], tris=900, box=((-4.2, 3.9), (-.2, 10.9), (-3.4, 3.4))); b = Field((1.4, 4.2), (6.0, 8.0), (-1.7, 1.7), .07); beak = smin(egg(b, (2.65, 7.12, 0), (1.25, .30, 1.15)), egg(b, (2.45, 6.72, 0), (.95, .26, .90)), .06); feet = Field((1.0, 4.9), (-.2, 1.3), (-3.6, 3.6), .09); Q = both(feet); web = smax(egg(Q, (2.9, .45, 1.75), (1.7, .52, 1.25)), -.05 - feet.Y, .1) + .10 * np.cos((Q.Z - 1.75) * 5.5) * np.clip((feet.X - 2.6) / 1.2, 0, 1)
    return front(p + [col(solid(b, beak, 'felt', 320, longest=1), MAT['beak'][0]), col(solid(feet, web, 'felt', 360, longest=1.2), MAT['beak'][0])] + eyes(2.02, 7.95, .95, .38) + scarf(5.45, 1.70, (.86, .20, .18), w=.34, tail=False) + [col(extr([(0, 1.5), (-1.3, 0), (1.3, 0)][::-1], -.12, .12, 'felt'), (.86, .20, .18)).moved(rot('y', PI / 2) @ rot('x', PI), (1.95, 5.45, 0))])
def arms_fur(): return arms()
def arms_wing(): f = Field((-1.6, 1.8), (-3.6, 1.0), (-4.4, 4.4), .11); A = both(f); d = smax(egg(A, (.1, -1.3, 2.75), (1.25, 2.05, .55)), 9 * 0 + -99, .1) + .06 * np.cos(f.X * 6) * np.clip((-1.6 - f.Y), 0, 1); p = solid(f, d, 'fur', 360, longest=1.7); return front([p, fuzz(p, 70, .6, .10)] + ghost([ball((0, -1.9, 0), 2.5, 'fur', 12, 8)]))


# ------------------------------------------------------------------ the bath, the kitchen, the snow
def rubberduck():
    f = Field((-7.2, 6.4), (-.2, 11.2), (-4.9, 4.9), .13); d = smin(egg(f, (-.2, 3.3, 0), (5.2, 3.4, 4.1)), cap(f, (-3.4, 4.4, 0), (-6.0, 6.7, 0), 1.7, .45), 1.2); d = smin(d, egg(f, (2.7, 7.7, 0), (2.65, 2.7, 2.6)), .9); d = smin(d, egg(both(f), (-.9, 4.0, 3.75), (2.7, 1.7, .75)), .3); d = smin(d, chain(both(f), [(-3.0, 4.6, 3.6, .55), (-4.1, 5.2, 3.5, .25)], .2), .3); p = cut_base(solid(f, smax(d, -f.Y, .5), 'any', 1300, longest=2.2), .02)
    b = Field((4.2, 7.6), (6.0, 8.4), (-1.7, 1.7), .07); beak = smin(egg(b, (5.65, 7.45, 0), (1.35, .38, 1.15)) - .18 * np.clip((b.X - 5.9), 0, 1), egg(b, (5.45, 6.95, 0), (1.0, .32, .92)), .06); E = [q for s in (-1, 1) for q in (ball((4.62, 8.65, s * 1.32), .50, 'eye', 11, 8, (.75, 1.1, 1)), ball((4.98, 8.92, s * 1.38), .15, 'spark', 6, 4))]
    return front([p, solid(b, beak, 'beak', 340, longest=1)] + E)


def ginger():
    f = Field((-1.4, 1.5), (-.1, 14), (-6.6, 6.6), .12); A = both(f); d2 = P3(0 * f.X, f.Y, A.Z); g = cap(d2, (0, 4.2, 0), (0, 6.9, 0), 2.1, 1.95); g = smin(g, cap(d2, (0, 2.6, 1.0), (0, 1.35, 2.35), 1.55, 1.30), .8); g = smin(g, cap(d2, (0, 7.2, 1.2), (0, 7.35, 4.7), 1.25, 1.20), .9); g = smin(g, np.sqrt((f.Y - 10.65) ** 2 + f.Z ** 2) - 2.65, .7)
    d = smax(g, np.abs(f.X) - .92, .8) + .05 * wob(f.X, f.Y, f.Z, .9); p = cut_base(solid(f, d, 'dough', 900, longest=1.6, sym=False), -.05); xf = .93; pipe = lambda P, r=.17: tube(P, r, 'icing', 6); zig = lambda a, b, n: pipe([(xf, a[0] + (b[0] - a[0]) * t + (.28 if k % 2 else -.28) * (abs(b[1] - a[1]) > abs(b[0] - a[0])), a[1] + (b[1] - a[1]) * t + (.28 if k % 2 else -.28) * (abs(b[1] - a[1]) <= abs(b[0] - a[0]))) for k, t in enumerate(np.linspace(0, 1, n))])
    out = [p] + [zig((6.5, s * 4.6), (8.25, s * 4.6), 7) for s in (-1, 1)] + [zig((1.75, s * 1.15), (1.35, s * 3.2), 7) for s in (-1, 1)] + [pipe([(xf - .02, 10.0 - .55 * math.cos(t), 1.15 * math.sin(t)) for t in np.linspace(-1.15, 1.15, 9)])] + [q for s in (-1, 1) for q in (ball((xf, 11.15, s * .92), .36, 'icing', 9, 6, (.6, 1, 1)), ball((xf + .20, 11.15, s * .90), .19, 'eye', 8, 5, (.6, 1, 1)), col(ball((xf - .08, 10.25, s * 1.65), .42, 'candy', 9, 5, (.35, 1, 1)), (.95, .55, .55)))]
    out += [pipe([(xf - .06, 12.35 + .30 * math.sin(k * PI / 2), z) for k, z in enumerate(np.linspace(-1.5, 1.5, 9))], .20)] + [col(ball((xf, y, 0), .46, 'candy', 11, 7, (.65, 1, 1)), c) for y, c in ((7.3, (.88, .14, .14)), (5.8, (.12, .62, .28)), (4.3, (.97, .74, .14)))]
    return front(out)


def snowman():
    f = Field((-4.8, 4.8), (-.2, 16.6), (-4.8, 4.8), .15); d = smin(egg(f, (0, 3.7, 0), (4.25, 4.0, 4.25)), f.ball((0, 9.1, 0), 3.2), .7); d = smin(d, f.ball((0, 13.45, 0), 2.45), .5) + .10 * wob(f.X, f.Y, f.Z, .8); p = cut_base(solid(f, smax(d, -f.Y, .5), 'snow', 1000, sym=False, longest=2.2), .02); out = [p]
    out += [lathe([(2.1, .50), (2.6, .46), (3.6, .28), (4.6, .07), (4.65, 0)], 'carrot', 10, 'x', (0, 13.3, 0)).moved(rot('z', .06), (0, .0, 0))] + [ball((2.18, 14.2, s * .86), .33, 'coal', 8, 6) for s in (-1, 1)] + [ball((2.36 - .32 * abs(k) * .5, 12.55 + .16 * k * k, k * .55), .17, 'coal', 6, 4) for k in (-2, -1, 0, 1, 2)] + [ball((x, y, 0), .38, 'coal', 8, 6) for x, y in ((3.12, 9.9), (3.18, 8.5), (3.95, 5.6))]
    hat = [lathe([(15.25, 1.45), (15.25, 2.45), (15.42, 2.52), (15.58, 2.42), (15.6, 1.62), (16.6, 1.56), (18.0, 1.72), (18.12, 1.6), (18.15, 0)], 'silk', 24, 'y'), col(lathe([(15.62, 1.66), (16.2, 1.62), (16.22, 1.55)], 'satin', 24, 'y'), (.80, .13, .13))]; out += [q.moved(rot('x', .09), (0, .1, -1.25)) for q in hat]
    for s in (-1, 1): out += [tube([(0, 9.7, s * 2.7), (.4, 10.9, s * 4.6), (.5, 12.2, s * 6.0)], [.24, .20, .10], 'twig', 6), tube([(.42, 11.2, s * 4.95), (.9, 11.6, s * 5.9)], [.13, .06], 'twig', 5), tube([(.45, 11.6, s * 5.35), (.2, 12.6, s * 5.3)], [.12, .05], 'twig', 5)]
    return front(out)
def snowman_scarf(): f = lambda t: (math.cos(t) * 2.35, 11.45 + .12 * math.sin(3 * t), math.sin(t) * 2.35); return front([tube([f(t) for t in np.linspace(0, TAU, 25)[:-1]], .72, 'knit', 8, True), tube([(2.35, 11.3, 1.0), (3.35, 9.8, 1.5), (3.45, 7.9, 1.9), (3.7, 6.8, 2.1)], [.62, .72, .72, .66], 'knit', 9)] + ghost([ball((0, 13.45, 0), 2.45, 'snow', 12, 8), ball((0, 9.1, 0), 3.2, 'snow', 12, 8)]))


def eggcup(): return front([lathe([(0, 0), (0, 2.7), (.25, 2.75), (.6, 2.5), (1.1, 1.5), (1.7, 1.05), (2.6, 1.15), (3.5, 2.0), (4.4, 2.85), (5.6, 3.15), (6.5, 3.12), (6.66, 3.0), (6.5, 2.88), (5.4, 2.8)], 'any', 26, 'y')] + [hoop((0, y, 0), r, r, .10, 'white', 26, 5) for y, r in ((5.6, 3.14), (.28, 2.74))] + ghost([ball((0, 8.3, 0), 2.7, 'shell', 14, 9, (1, 1.32, 1))]))
def egg_face():
    f = Field((-2.9, 2.9), (4.4, 12.2), (-2.9, 2.9), .10); k = 1 - .14 * np.clip((f.Y - 7.6) / 4, -.3, 1); d = egg(P3(f.X / k, f.Y, f.Z / k), (0, 8.1, 0), (2.72, 3.75, 2.72)) * .86; r = lambda y: 2.72 * (1 - .14 * max(-.3, min(1, (y - 7.6) / 4))) * math.sqrt(max(0, 1 - ((y - 8.1) / 3.75) ** 2)); at = lambda y, a, up=0.: ((r(y) + up) * math.cos(a), y, (r(y) + up) * math.sin(a))
    return front([solid(f, d, 'shell', 700, longest=1.3)] + [q for s in (-1, 1) for q in (ball(at(9.3, s * .36), .34, 'eye', 9, 6, (.6, 1.15, 1)), ball(at(9.42, s * .36 + .05, .20), .10, 'spark', 5, 3), ball(at(8.4, s * .62, -.02), .46, 'cheek', 9, 5, (.35, .8, 1)), tube([at(10.0 + .10 * math.cos(3 * u), s * .36 + u * .16, .03) for u in (-1, 0, 1)], .08, 'thread', 4))] + [tube([at(8.35 - .42 * math.cos(u * 1.35), u * .30, .03) for u in np.linspace(-1, 1, 7)], .09, 'thread', 5)] + ghost([lathe([(4.4, 2.85), (6.5, 3.12)], 'any', 20, 'y')]))
def egg_cosy(): f = Field((-3.4, 3.4), (8.6, 15.6), (-3.4, 3.4), .11); a = np.arctan2(f.Z, f.X); d = smax(egg(f, (0, 9.6, 0), (2.95, 3.6, 2.95)) + .05 * np.cos(a * 24), 9.75 - f.Y, .1); d = np.maximum(d, -egg(f, (0, 8.6, 0), (2.62, 3.6, 2.62))); b = ball((0, 13.55, 0), .85, 'knit', 11, 8); return front([solid(f, d, 'knit', 620, longest=1.3), hoop((0, 9.95, 0), 2.92, 2.92, .36, 'felt', 26, 7), b, fuzz(b, 160, .5, .16, .55)])


# ------------------------------------------------------------------ the garage and the cold
def robot():
    out = [rbox((0, 6.7, 0), (3.9, 5.6, 5.3), .55, 'tin', 2), lathe([(9.4, 1.5), (9.7, 1.75), (10.0, 1.5)], 'chrome', 18, 'y'), rbox((0, 11.45, 0), (3.5, 3.0, 4.2), .65, 'tin', 2), rbox((0, 3.75, 0), (3.3, .5, 4.6), .2, 'chrome')]
    out += [rbox((1.82, 11.75, 0), (.35, 1.25, 3.3), .15, 'screen')] + [lathe([(1.9, .50), (2.15, .50), (2.2, .40), (2.2, 0)], 'lamp', 14, 'x', (0, 11.8, s * .85)) for s in (-1, 1)] + [tube([(1.80, 10.55, z) for z in (-1.1, 1.1)], .09, 'chrome', 5)] + [bx((1.82, 10.55, z), (.16, .55, .10), 'chrome') for z in np.linspace(-1.0, 1.0, 6)]
    out += [rbox((1.95, 7.5, 0), (.25, 2.6, 3.9), .10, 'chrome'), lathe([(2.05, .78), (2.18, .78), (2.22, .66), (2.12, .62), (2.12, 0)], 'white', 18, 'x', (0, 7.8, 1.0)), tube([(2.18, 7.8, 1.0), (2.18, 8.3, 1.3)], .06, 'satin', 4)] + [col(lathe([(2.05, .28), (2.3, .26), (2.36, 0)], 'candy', 10, 'x', (0, y, z)), c) for y, z, c in ((8.35, -.4, (.90, .15, .12)), (8.35, -1.2, (.98, .78, .15)), (7.5, -.4, (.15, .65, .30)), (7.5, -1.2, (.15, .45, .90)))] + [bx((2.1, 6.55, z), (.14, .30, .34), 'dark') for z in np.linspace(-1.4, 1.4, 6)]
    for s in (-1, 1):
        out += [ball((0, 8.6, s * 3.0), .75, 'chrome', 12, 8)] + [lathe([(-.16, .50), (0, .62), (.16, .50)], 'dark', 12, 'y', (.12 * k, 8.0 - .46 * k, s * (3.35 + .05 * k))) for k in range(4)] + [lathe([(4.6, .55), (4.75, .74), (6.2, .74), (6.35, .55)], 'tin', 12, 'y', (.5, 0, s * 3.55))] + [tube([(.5, 4.7, s * 3.55), (.5 + k * .55, 4.3, s * 3.55), (.5 + k * .55, 3.75, s * 3.55), (.5 + k * .20, 3.4, s * 3.55)], .20, 'chrome', 6) for k in (-1, 1)]
        out += [lathe([(1.0, .62), (3.5, .62)], 'dark', 12, 'y', (0, 0, s * 1.35))] + [hoop((0, y, s * 1.35), .66, .66, .12, 'chrome', 14, 5) for y in (1.5, 2.1, 2.7)] + [rbox((.45, .55, s * 1.4), (3.4, 1.1, 2.1), .4, 'tin', 2), lathe([(1.95, .42), (2.25, .42), (2.32, .32), (2.32, 0)], 'chrome', 12, 'z', (0, 11.4, 0)).moved(np.diag([1, 1, s]))]
    key = [tube([(-1.95, 7.2, 0), (-3.0, 7.2, 0)], .20, 'brass', 8)] + [tube([(-3.0 - .15 * k, 7.2 + s * (.75 + .60 * math.sin(t)), .60 * math.cos(t)) for t in np.linspace(0, TAU, 13)[:-1]], .16, 'brass', 6, True) for s in (-1, 1) for k in (0,)]; return front(out + key + [tube([(0, 12.9, 0), (0, 16.4, 0)], .13, 'chrome', 6), lathe([(12.85, 1.2), (13.2, 1.05), (13.4, .5), (13.45, 0)], 'chrome', 18, 'y')])
def robot_lamp(): return front([ball((0, 16.9, 0), .72, 'shell', 14, 10)])


def penguin():
    f = Field((-3.9, 4.2), (-.2, 13.6), (-5.2, 5.2), .13); A = both(f); d = smin(egg(f, (0, 5.5, 0), (3.35, 5.0, 3.55)), egg(f, (.25, 10.6, 0), (2.45, 2.55, 2.5)), .9); d = smin(d, smax(egg(P3(f.X, (f.Y - 6.2) * .96 + (A.Z - 3.7) * .28, (A.Z - 3.7) * .96 - (f.Y - 6.2) * .28), (-.2, 0, 0), (1.35, 2.75, .48)), -99, .1), .25); d = smin(d, cap(f, (-2.4, 1.6, 0), (-3.7, .6, 0), .9, .3), .5)
    p = cut_base(solid(f, smax(d, -.35 - f.Y, .3), 'coat', 1200, longest=1.9), -.2); front_ = lambda x, y, z: x - .55 - .55 * np.abs(z) + np.where(y > 8.7, -.05, .15); belly = inside((3.0, 4.9, 0), (3.2, 4.4, 2.75)); mask = inside((2.3, 10.4, .85), (1.7, 1.55, 1.35))
    parts = areas(p, [([belly, lambda x, y, z: x - .3], 'bib'), ([mask, lambda x, y, z: x - .5], 'bib')]); beak = lathe([(2.3, .62), (2.7, .52), (3.5, .24), (4.0, .04), (4.02, 0)], 'foot', 10, 'x').moved(np.diag([1, .72, 1.05]), (0, 10.25, 0)); q = Field((-.6, 3.9), (-.2, 1.2), (-3.2, 3.2), .09); Q = both(q); web = smax(egg(Q, (1.7, .35, 1.55), (1.9, .50, 1.20)), -.0 - q.Y, .1) + .10 * np.cos((Q.Z - 1.55) * 5.6) * np.clip((q.X - 1.6) / 1.2, 0, 1)
    return front(parts + [beak, solid(q, web, 'foot', 360, longest=1.2)] + eyes(2.45, 11.15, .98, .34) + [ball((2.35, 10.15, s * 1.45), .42, 'cheek', 9, 5, (.4, .8, 1)) for s in (-1, 1)])
def penguin_hat():
    f = Field((-3.2, 3.4), (10.6, 15.2), (-3.2, 3.2), .10); a = np.arctan2(f.Z, f.X - .2); d = smax(egg(f, (.2, 11.2, 0), (2.72, 3.0, 2.76)) + .045 * np.cos(a * 24), 11.55 - f.Y, .1); d = np.maximum(d, -egg(f, (.2, 10.6, 0), (2.4, 2.9, 2.45))); b = ball((.2, 14.45, 0), .85, 'felt', 11, 8); return front([solid(f, d, 'knit', 560, longest=1.3), hoop((.2, 11.75, 0), 2.68, 2.72, .36, 'felt', 26, 7), b, fuzz(b, 160, .5, .16, .55)])


MODELS = {k: globals()[k] for k in ('bear', 'bunny', 'cat', 'elephant', 'dino', 'duckling', 'arms_fur', 'arms_wing', 'rubberduck', 'ginger', 'snowman', 'snowman_scarf', 'eggcup', 'egg_face', 'egg_cosy', 'robot', 'robot_lamp', 'penguin', 'penguin_hat')}
META = dict(ao=5, gap=16)
