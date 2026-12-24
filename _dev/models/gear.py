"""What the athletes use and what lies about on the courses. Real sizes (1 unit = 1 cm); lengths along X unless a comment
says otherwise, and the main colour mostly from the instance."""
from shapes import *
W = (1, 1, 1)
MAT.update(any=(W, .26, 0, .85, 1), anys=(W, .42, 0, .4, 1), anym=(W, .75, 0, 0, 1), anyl=(W, .30, 0, .7, 2), wood=((.88, .70, .46), .55, 0, .15, 35), woody=((.88, .70, .46), .55, 0, .15, 36), woodi=(W, .42, 0, .45, 44), woodiy=(W, .42, 0, .45, 48), bare=((.93, .76, .54), .7, 0, 0, 35), walnut=((.42, .24, .13), .38, 0, .5, 35),
           lead=((.17, .16, .17), .45, .1, 0, 0), alu=((.82, .84, .86), .30, 1, 0, 0), steel=((.70, .73, .77), .26, 1, 0, 0), blued=((.20, .22, .26), .30, .9, .2, 0), brass=((.90, .69, .33), .28, 1, .2, 0), rubber=((.95, .55, .62), .85, 0, 0, 0), rubberb=((.30, .45, .72), .85, 0, 0, 0), black=((.05, .05, .055), .30, 0, .7, 0), blackm=((.075, .075, .085), .65, 0, .1, 0), white=((.97, .96, .92), .30, 0, .7, 0), whitem=((.96, .94, .89), .75, 0, 0, 0),
           card=((.80, .62, .41), .92, 0, 0, 45), cardi=(W, .72, 0, .1, 1), page=((.95, .92, .84), .85, 0, 0, 0), cork=((.83, .62, .40), .85, 0, 0, 39), clay=(W, .62, 0, .1, 1), thread=(W, .8, 0, 0, 47), cloth=(W, .9, 0, 0, 51), clothw=((.97, .94, .88), .9, 0, 0, 50), clothm=((.58, .80, .72), .9, 0, 0, 50), felt=((.23, .50, .29), .95, 0, 0, 33), feltd=((.17, .41, .24), .95, 0, 0, 33), snow=((.97, .98, 1.0), .85, 0, 0, 31), cotton=((.97, .98, 1.0), .95, 0, 0, 33),
           chalk=(W, .95, 0, 0, 1), sugar=(W, .75, 0, 0, 32), soap=(W, .38, 0, .5, 1), red=((.87, .17, .14), .34, 0, .6, 0), gold=((.98, .76, .20), .34, 0, .5, 0), blue=((.20, .42, .82), .34, 0, .5, 0), latex=(W, .10, 0, 1, 1), bristle=((.97, .97, .98), .7, 0, 0, 0), strap=((.09, .09, .10), .7, 0, 0, 0), ribbonm=((.98, .95, .86), .40, 0, .3, 0), brick=((.67, .33, .24), .9, 0, 0, 26), tin=((.80, .82, .85), .32, .95, .1, 0), dough=((.80, .56, .30), .9, 0, 0, 30), choc=((.34, .19, .12), .6, 0, .2, 30))
hexa = lambda r: [(r * math.cos(k * PI / 3), r * math.sin(k * PI / 3)) for k in range(6)]


# ------------------------------------------------------------------ hall
def domino():      # stands on end, 0.9 x 4.8 x 2.4, middle at the origin, pips to both sides
    out = [rbox((0, 0, 0), (.9, 4.8, 2.4), .16, 'black')]; pips = [(1.2, 0), (1.85, .62), (.55, -.62)] + [(y, z) for y in (-.62, -1.85) for z in (-.62, .62)] + [(-1.235, 0)]
    for s in (-1, 1):
        for y, z in pips: out.append(lathe([(.445, .24), (.475, .17), (.48, 0)], 'white', 10, 'x', (0, y, z)).moved(np.diag([1., 1, 1]) if s > 0 else rot('y', PI)))
        out.append(rbox((s * .44, 0, 0), (.06, .07, 1.9), .02, 'brass'))
    return out + [ball((s * .43, 0, 0), .15, 'brass', 8, 4, (.6, 1, 1)) for s in (-1, 1)]
def pencil(L, r, mat='any', eraser=True):      # along X, the tip at +x; the paint ends in the scallops that sharpening leaves
    a, b = -L / 2 + (.95 if eraser else 0), L / 2 - 3.3 * r; H = hexa(r); n = 6; out = []
    body = smooth_part([(x, y, z) for x in (a, b) for y, z in H], [f for i in range(6) for j in [(i + 1) % 6] for f in ([i, j, 6 + j], [i, 6 + j, 6 + i])], mat, 30); c = b + 0; q = body.V.copy(); body = Part(q, body.F[:, ::-1], body.N * 1, mat); fn = np.cross(q[body.F[:, 1]] - q[body.F[:, 0]], q[body.F[:, 2]] - q[body.F[:, 0]]); flip = (fn * np.c_[np.zeros(len(fn)), q[body.F].mean(1)[:, 1:]]).sum(1) < 0
    body.F[flip] = body.F[flip][:, ::-1]; body = smooth_part(body.V, body.F, mat, 30); out.append(body)
    ang = np.linspace(0, TAU, 25); rows = []      # the sharpened cone: starts in waves along the faces
    for t in (0, .34, .72): rows.append([(b - (1 - t) * .42 * r * 2.2 * (abs(math.sin(3 * k)) if t == 0 else 0) + t * 3.3 * r, (r * (1.0 if t == 0 else 1)) * (1 - t * .98) * math.cos(k), r * (1 - t * .98) * math.sin(k)) for k in ang])
    cone = grid_part(rows, 'bare', 60); tip = grid_part([rows[-1], [(L / 2, 0, 0)] * 25], 'lead', 60)
    for p in (cone, tip):
        f = np.cross(p.V[p.F[:, 1]] - p.V[p.F[:, 0]], p.V[p.F[:, 2]] - p.V[p.F[:, 0]]); m = p.V[p.F].mean(1); bad = (f * np.c_[np.zeros(len(f)) + .1, m[:, 1:]]).sum(1) < 0; F = p.F.copy(); F[bad] = F[bad][:, ::-1]; out.append(smooth_part(p.V, F, p.mat, 60))
    if eraser: out += [lathe([(-L / 2 + .42, r * .98), (-L / 2 + .46, r * 1.08), (-L / 2 + .60, r * 1.08), (-L / 2 + .64, r * 1.0), (-L / 2 + .74, r * 1.0), (-L / 2 + .78, r * 1.08), (-L / 2 + .94, r * 1.08), (-L / 2 + .98, r * .9)], 'alu', 12, 'x'), lathe([(-L / 2, 0), (-L / 2, r * .75), (-L / 2 + .1, r * .97), (-L / 2 + .46, r * .97)], 'rubber', 12, 'x')]
    else: out.append(lathe([(a - .001, 0), (a, r * .97)], 'bare', 6, 'x'))
    return out + [shade(lathe([(b - L * .22, r * .90), (b - L * .22, r * .94), (b - L * .20, r * .94), (b - L * .20, r * .90)], 'gold', 6, 'x'), lambda x, y, z: np.ones(len(x)))][:0]
def pencil7(): return pencil(8.9, .38)
def javelin(): return pencil(12, .33)
def pole(): return [p.moved(rot('z', PI / 2), (0, 7.5, 0)) for p in pencil(15, .37, 'any', False)]      # stands on the floor, 15 tall, tip up
def coping(): f = pencil(290, .9, 'any', False); return f
def chalk(): return [lathe([(-2.1, 0), (-2.1, .40), (-2.02, .45), (1.7, .40), (1.95, .33), (2.05, .20), (2.08, 0)], 'chalk', 12, 'x')]
def chalkbox():      # open card box with a row of sticks, 11 x 3 x 6
    out = [rbox((0, .15, 0), (11, .3, 6), .1, 'cardi')] + [rbox((0, 1.3, s * 2.9), (11, 2.6, .22), .08, 'cardi') for s in (-1, 1)] + [rbox((s * 5.4, 1.3, 0), (.22, 2.6, 5.8), .08, 'cardi') for s in (-1, 1)] + [rbox((0, 1.35, 3.03), (7.4, 1.5, .06), .02, 'whitem')]
    cs = [(1, 1, 1), (1, .80, .86), (.78, .90, 1), (1, .95, .66), (.80, .94, .78)]; return out + [col(lathe([(.35, 0), (.35, .42), (2.8 + .25 * (k * 7 % 3), .40), (2.9 + .25 * (k * 7 % 3), 0)], 'whitem', 9, 'y', (-4.4 + (k % 9) * 1.1, 0, -1.9 + 1.25 * (k // 9))), cs[k * 3 % 5]) for k in range(36) if k % 7 != 4]
def stud(x, y, z, r=.25, h=.18, n=12): return lathe([(y - .02, r), (y + h * .8, r), (y + h, r * .85), (y + h, 0)], 'any', n, 'y', (x, 0, z))
def startblock(): return [rbox((0, 0, 0), (1.4, 1.2, 1.1), .06, 'any')] + [stud(s * .35, .6, t * .27, .2, .2, 10) for s in (-1, 1) for t in (-1, 1)]      # a little building brick, middle at the origin
def toybrick(): return [rbox((0, .85, 0), (2.6, 1.7, 3.6), .10, 'any', 2)] + [stud(a * .62, 1.7, b * 1.15, .42, .36, 14) for a in (-1, 1) for b in (-1, 0, 1)]
def woodblock(): return [rbox((0, 0, 0), (2.4, 2, 2.8), .16, 'woodi', 2)]
def crayon():      # lies along X, tip at +x; 9 long, r 0.45, rests on y = 0
    w = facet(lathe([(-3.9, .42), (-3.88, .455)] + [(x, .455) for x in (-3.3, -3.05, -2.8, -2.6, 1.6, 1.8, 2.05, 2.25)] + [(2.8, .455), (2.82, .42)], 'anym', 14, 'x'), lambda x, y, z: (.08,) * 3 if -3.3 < x < -3.05 or -2.8 < x < -2.6 or 1.6 < x < 1.8 or 2.05 < x < 2.25 else (1, 1, 1)); return [p.moved(np.eye(3), (0, .455, 0)) for p in (w, lathe([(-4.5, 0), (-4.5, .34), (-4.4, .41), (-3.9, .42)], 'anys', 14, 'x'), lathe([(2.8, .42), (3.5, .42), (3.65, .34), (4.38, .13), (4.48, .06), (4.5, 0)], 'anys', 14, 'x'))]


# ------------------------------------------------------------------ books
def booklie():      # lies flat: 23 x 2.6 x 17, spine at -x, on y = 0
    f = Field((-12, 12), (-.1, 2.8), (-9, 9), .16); t = 2.6; prof = [(-10.9, 0), (11.5, 0), (11.5, .26), (-10.2, .26), (-10.2, t - .26), (11.5, t - .26), (11.5, t), (-10.9, t), (-11.55, t * .72), (-11.7, t / 2), (-11.55, t * .28)]; V = [(x, y) for x, y in prof]
    cover = [bx((.3, .14, 0), (22.4, .28, 17), 'anys'), bx((.3, t - .14, 0), (22.4, .28, 17), 'anys')]; a = np.linspace(-PI / 2, PI / 2, 8); spine = grid_part([[(-10.8 - .85 * math.cos(k), t / 2 + t / 2 * math.sin(k), z) for z in (-8.5, 8.5)] for k in a], 'anys', 50); fn = np.cross(spine.V[spine.F[:, 1]] - spine.V[spine.F[:, 0]], spine.V[spine.F[:, 2]] - spine.V[spine.F[:, 0]]).sum(0)
    if fn[0] > 0: spine = grid_part([[(-10.8 - .85 * math.cos(k), t / 2 + t / 2 * math.sin(k), z) for z in (-8.5, 8.5)] for k in a], 'anys', 50, True)
    ends = [extr([(-10.8 - .8 * math.cos(k), t / 2 + (t / 2 - .02) * math.sin(k)) for k in a[::-1]] + [(-10.2, .02), (-10.2, t - .02)][::1], z - .02, z + .02, 'anys') for z in (-8.45, 8.45)]
    pages = bx((.2, t / 2, 0), (21.4, t - .5, 16.3), 'page', skip=('-y', '+y')); pages.lit = .55; lines = [bx((10.92, .45 + k * .28, 0), (.02, .035, 16.2), 'whitem', skip=('-x', '-y', '+y')) for k in range(7)]
    bands = [grid_part([[(-10.8 - .90 * math.cos(k), t / 2 + (t / 2 + .04) * math.sin(k), z) for z in (c - .22, c + .22)] for k in a], 'gold', 50, fn[0] > 0) for c in (-6.6, -5.7, 5.7, 6.6)]
    return cover + [spine, pages] + ends + [col(p, (.80, .77, .68)) for p in lines] + bands
def bookup():      # stands with its spine to +z: 4 wide (x), 24 high, 18 deep, on y = 0
    w, h, d = 4, 24, 18; a = np.linspace(0, PI, 9); mk = lambda y0, y1, g=0., m='anys': grid_part([[(-(w / 2 + g) * math.cos(k), y, d / 2 - .9 + (.9 + g) * math.sin(k)) for y in (y0, y1)] for k in a], m, 50)
    def out_(p): f = np.cross(p.V[p.F[:, 1]] - p.V[p.F[:, 0]], p.V[p.F[:, 2]] - p.V[p.F[:, 0]]).sum(0); return p if f[2] > 0 else Part(p.V, p.F[:, ::-1], -p.N[:, ::-1], p.mat)
    q = [bx((s * (w / 2 - .13), h / 2, -.45), (.26, h, d - .9), 'anys') for s in (-1, 1)] + [out_(mk(0, h)), bx((0, h / 2, -.6), (w - .5, h - .7, d - 1.6), 'page')]; q[-1].lit = .55
    q += [out_(mk(a_, b_, .05, 'gold')) for a_, b_ in ((2.2, 2.6), (3.1, 3.3), (h - 3.3, h - 3.1), (h - 2.6, h - 2.2))] + [out_(mk(12.5, 17.8, .04, 'whitem'))]; q.append(bx((0, h - .02, d / 2 - .55), (w - .1, .04, 1.0), 'anys', skip=('-y',))); return q


# ------------------------------------------------------------------ field events
def balloon():      # a drop shape with a knot, radius 4 or so, middle at the origin (the string is made by the game)
    p = lathe([(-5.35, 0), (-5.35, .62), (-5.15, .66), (-5.0, .26), (-4.75, .22), (-4.62, .50), (-4.3, 1.15), (-3.6, 2.15), (-2.5, 3.12), (-1.2, 3.80), (.2, 4.05), (1.6, 3.82), (2.8, 3.12), (3.6, 2.15), (4.05, 1.05), (4.18, 0)], 'latex', 26, 'y', angle=60); return [p, ring([(.24 * math.cos(t), -4.88 + .05 * math.sin(2 * t), .24 * math.sin(t)) for t in np.arange(8) / 8 * TAU], .11, 'latex', 6)]
def peg():      # clothes peg, jaws up at y = 0.4, 6.4 long, the bar goes through along z
    def leg(s): return smooth_part(*prism([(s * .16, -.2), (s * .16, .55), (s * .62, 1.0), (s * 1.0, .9), (s * 1.02, -4.0), (s * .82, -5.6), (s * .58, -5.6), (s * .30, -1.75), (s * .52, -1.45), (s * .52, -.95), (s * .22, -.7)], .55), 'woody', 25)
    return [leg(1), leg(-1)] + [ring([(.44 * math.cos(t), -1.2 + .44 * math.sin(t), z) for t in np.arange(10) / 10 * TAU], .075, 'steel', 5) for z in (-.42, -.21, 0, .21, .42)] + [tube([(-.98, -.35, s * .60), (-.40, -1.2, s * .62), (.40, -1.2, s * .62), (.98, -.35, s * .60)], .075, 'steel', 5) for s in (-1, 1)]
def prism(P, h):      # any outline (x, y) through z -h..h, for smooth_part
    from mathutils.geometry import tessellate_polygon
    from mathutils import Vector
    ar = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])); P = P if ar > 0 else P[::-1]; n = len(P); V = [(x, y, -h) for x, y in P] + [(x, y, h) for x, y in P]; F = []
    for i in range(n): j = (i + 1) % n; F += [[i, j, n + j], [i, n + j, n + i]]
    for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in P]]):
        a, b, c = t; o = (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[c][0] - P[a][0]) * (P[b][1] - P[a][1]); a, b, c = (a, b, c) if o > 0 else (a, c, b); F += [[c, b, a], [n + a, n + b, n + c]]
    return V, F
def claylump():      # modelling clay pressed round a ruler's foot, with finger dents; about 8 x 3 x 8
    f = Field((-4.8, 4.8), (-.3, 3.8), (-4.8, 4.8), .14); d = egg(f, (0, .6, 0), (4.0, 2.6, 3.9)) + .22 * wob(f.X, f.Y, f.Z, .9)
    for a, y in ((.4, 1.6), (1.5, 1.4), (2.6, 1.7), (3.7, 1.4), (4.9, 1.6), (5.8, 1.5)): d = smax(d, -f.ball((4.2 * math.cos(a), y + .8, 4.1 * math.sin(a)), 1.05), .5)
    return [cut_base(solid(f, smax(d, -f.Y, .2), 'clay', 520, sym=False, longest=1.2), .02)]
def pillow():      # the landing pillow, 36 x 8 x 32 with its top at y = 8, striped ticking
    f = Field((-19, 19), (-4.6, 4.6), (-17, 17), .34); q = cushion(f, 18, 16, 4.0) + .12 * wob(f.X, 0 * f.Y, f.Z, .35) * (np.abs(f.Y) > .6); p = solid(f, q, 'clothw', 900, sym=False, longest=5)
    p = areas(p, [(band(lambda x, y, z, k=k: z - k * 4.3, .85), 'clothm') for k in range(-3, 4)]); return [q.moved(np.eye(3), (0, 4.0, 0)) for q in p + [piping(18, 16, .32, 'clothm')]]
def matchbox():      # the tray half pushed out along x: 4 x 1.2 x 3 on the floor
    return [q.moved(np.eye(3), (0, 0, 0)) for q in [rbox((-.2, 1.15, 0), (3.6, .1, 3.0), .03, 'blue'), rbox((-.2, .05, 0), (3.6, .1, 3.0), .03, 'blue')] + [rbox((-.2, .6, s * 1.46), (3.6, 1.2, .08), .03, 'striker') for s in (-1, 1)] + [rbox((.5, .12, 0), (3.9, .1, 2.76), .03, 'card'), rbox((2.42, .58, 0), (.1, 1.0, 2.76), .03, 'card')] + [rbox((.5, .58, s * 1.34), (3.9, 1.0, .09), .03, 'card') for s in (-1, 1)] + [rbox((-.2, 1.21, 0), (2.6, .02, 2.1), .008, 'gold'), ball((-.2, 1.2, 0), .72, 'red', 14, 4, (1, .05, 1))]]
def eraser():      # 2.4 x 1.6 x 5, two colours on a slant, on the floor
    p = areas(rbox((0, .8, 0), (2.4, 1.6, 5), .28, 'rubber', 2), [(lambda x, y, z: z - .9 - .5 * (y - .8), 'rubberb')]); return p + [col(rbox((0, 1.6, -.6), (1.3, .03, 1.5), .012, 'whitem'), (.86, .42, .50))]


# ------------------------------------------------------------------ winter
def cap():      # crown cap, radius 1.6, 0.62 high: paint from the instance, the flag goes on top
    n = 42; prof = [(.62, 0), (.62, 1.36), (.58, 1.44), (.44, 1.50), (.22, 1.545), (0, 1.60)]; rows = []
    for y, r in prof: k = np.linspace(0, TAU, n * 2 + 1); a = .075 * np.clip((.60 - y) / .5, 0, 1); rows.append(np.stack([(r + a * np.cos(21 * k)) * np.cos(k), np.full(len(k), y), (r + a * np.cos(21 * k)) * np.sin(k)], 1))
    p = grid_part(rows, 'capm', 40); f = np.cross(p.V[p.F[:, 1]] - p.V[p.F[:, 0]], p.V[p.F[:, 2]] - p.V[p.F[:, 0]]); m = p.V[p.F].mean(1)
    if (f * (m - np.array([0, .1, 0]))).sum() < 0: p = grid_part(rows, 'capm', 40, True)
    return [p, lathe([(.02, 1.50), (.40, 1.36), (.40, 0)], 'tin', 28, 'y', angle=30).moved(np.diag([1., -1, 1]), (0, .44, 0))]
MAT.update(striker=((.40, .22, .18), .9, 0, 0, 0))
MAT.update(capm=(W, .28, .45, .8, 1))
def toothbrush():      # along +y for sweeping: the handle at the bottom, bristles at the far end towards +z
    f = Field((-.6, .6), (-.2, 7.0), (-.6, .6), .035); d = chain(f, [(0, .25, 0, .25), (0, 1.6, .04, .31), (0, 2.9, -.05, .24), (0, 4.4, .06, .15), (0, 5.3, 0, .17)], .1); d = smin(d, smax(egg(f, (0, 5.9, 0), (.36, .85, .5)), np.abs(f.Z) - .15, .08), .12); b = []
    for i in range(5):
        for j in range(3): h = .62 + .08 * ((i + j) % 2); b.append(col(rbox(((j - 1) * .21, 5.36 + i * .27, .12 + h / 2), (.17, .21, h), .03, 'bristle'), (.98, .98, 1) if (i + j) % 3 else (.35, .72, .92)))
    return areas(solid(f, d, 'any', 420, longest=.7), [(lambda x, y, z: .19 - np.sqrt(np.maximum((np.abs(x) - 0) ** 2 + (np.maximum(np.abs(y - 1.5) - .95, 0)) ** 2, 0)) - 5 * (z < 0), 'white')]) + b
def sled():      # bobsled along +x, runners on y = 0; the shell in the instance's colour
    f = Field((-5.6, 7.2), (-.2, 4.4), (-2.6, 2.6), .10); u = np.clip((f.X + 5) / 11.4, 0, 1); hw = 1.95 - 1.25 * np.clip((f.X - 2.2) / 4.2, 0, 1) ** 1.7; top = 2.75 + .55 * np.clip((-f.X - 1.5) / 3, 0, 1) - 1.35 * np.clip((f.X - 1.5) / 5, 0, 1) ** 1.6
    d = smax(smax(np.abs(f.Z) - hw, f.Y - top, .7), np.maximum(-(f.Y - .55 - .55 * np.clip((f.X - 3.5) / 3, 0, 1) ** 2), np.maximum(f.X - 6.6, -4.9 - f.X)), .5)
    pit = smax(smax(np.abs(f.Z) - 1.42, np.abs(f.X + 1.1) - 3.15, .8), 1.15 - f.Y, .3); d = smax(d, -pit, .18); p = solid(f, d, 'any', 1500, longest=1.4)
    out = areas(p, [([lambda x, y, z: smax_(np.abs(z) - 1.36, np.abs(x + 1.1) - 3.05), lambda x, y, z: 1.0 - np.abs(0 * x)], 'any')][:0] or [(band(lambda x, y, z: y - 1.62 - .10 * x, .17) + [lambda x, y, z: np.abs(z) - .75 + .3 * (x > 4)], 'white'), (band(lambda x, y, z: z, .32) + [lambda x, y, z: x - 2.45], 'white')])
    out += [rbox((-3.2, 2.1, 0), (.45, 1.5, 2.5), .18, 'strap', 2), rbox((-1.1, 1.22, 0), (5.6, .2, 2.5), .08, 'strap')]
    for s in (-1, 1): out += [tube([(-5.2, .55, s * 1.55), (-4.9, .16, s * 1.55), (4.2, .16, s * 1.40), (5.6, .40, s * 1.15), (6.2, .95, s * .85)], .14, 'steel', 7, round_=.8), rbox((-3.4, .55, s * 1.48), (.5, .7, .22), .08, 'steel'), rbox((2.6, .55, s * 1.38), (.5, .7, .22), .08, 'steel'), tube([(-4.7, 3.15, s * 1.6), (-5.15, 3.25, s * 1.55), (-5.15, 3.3, 0)], .13, 'steel', 6)]
    return out
def smax_(a, b): return np.maximum(a, b)
def reel():      # cotton reel standing up, thread in the instance's colour
    n = 20; end = lambda y, s: lathe([(y, .32), (y, 1.35), (y + .10, 1.5), (y + .34, 1.5), (y + .44, 1.35), (y + .44, .32)], 'woody', n, 'y'); w = lathe([(.44, 1.05)] + [(.50 + k * .125, 1.16 + (.05 if k % 2 else 0) + .10 * math.sin(k * .22)) for k in range(16)] + [(2.42, 1.05)], 'thread', n, 'y', angle=20); return [end(0, 1), end(2.40, 1), w, lathe([(.0, .32), (2.84, .32)], 'black', 10, 'y').moved(np.diag([-1., 1, 1]))]
def marble():      # glass marble with a coloured twist, on y = 0
    out = [ball((0, 1.5, 0), 1.5, 'latex', 22, 14)]; return [p.tint(lambda x, y, z: mix((1, 1, 1), (.98, .98, .98), 0 * x) * np.where(np.sin(np.arctan2(z, x) * 3 + (y - 1.5) * 1.9)[:, None] > .55, 1.0, np.where(np.sin(np.arctan2(z, x) * 3 + (y - 1.5) * 1.9 + 1.2)[:, None] > .62, .28, .62))) for p in out]
def snowboard():      # along x, 9.6 long, middle at the origin; the rider stands on y = 0.25
    n = 33; xs = np.linspace(-4.8, 4.8, n); w = lambda x: (1.16 - .20 * (1 - (x / 3.6) ** 2) * (abs(x) < 3.6)) * (1 - np.clip((abs(x) - 3.3) / 1.52, 0, 1) ** 2.4) ** .5; lift = lambda x: 1.0 * np.clip((abs(x) - 3.3) / 1.5, 0, 1) ** 2; sec = [(-1, 0), (-.94, .5), (.94, .5), (1, 0), (.94, -.5), (-.94, -.5), (-1, 0)]
    rows = [[(x, lift(x) + b * .26 + .09, max(w(x), .02) * a) for a, b in sec] for x in xs]; p = grid_part(rows, 'anys', 40); f = np.cross(p.V[p.F[:, 1]] - p.V[p.F[:, 0]], p.V[p.F[:, 2]] - p.V[p.F[:, 0]]); m = p.V[p.F].mean(1); m = np.c_[0 * m[:, 0], m[:, 1] - np.array([lift(x) for x in m[:, 0]]) - .09, m[:, 2]]
    if (f * m).sum() < 0: p = grid_part(rows, 'anys', 40, True)
    top = lambda x, y, z: y - np.array([lift(k) for k in x]) - .11; q = areas(p, [(lambda x, y, z: .10 - np.abs(y - np.interp(np.abs(x), xs[n // 2:], [lift(k) for k in xs[n // 2:]]) - .09), 'bare')]); out = []
    for k in q:
        if k.mat != 'anys': out.append(k); continue
        out += areas(k, [([lambda x, y, z: y - np.interp(np.abs(x), xs[n // 2:], [lift(j) for j in xs[n // 2:]]) - .1] + band(lambda x, y, z, c=c: x + .7 * z - c, .26), 'white') for c in (-3.3, -2.5, 2.5, 3.3)] + [([lambda x, y, z: y - .1, lambda x, y, z: .52 - np.sqrt(x ** 2 + z ** 2)], 'gold')])
    for s in (-1, 1): X = s * 1.45; out += [rbox((X, .28, 0), (1.3, .10, 1.7), .04, 'strap'), rbox((X, .62, -.86), (1.0, .72, .12), .05, 'strap', 2), rbox((X, .40, .80), (1.1, .22, .16), .05, 'strap')]
    return out
def corkgun():      # along +x at the shoulder: stock behind, the cork in the muzzle on a string
    f = Field((-3.2, 2.2), (-1.7, .8), (-.5, .5), .045); st = f.side([(-3.0, .06), (-3.0, -1.25), (-2.65, -1.28), (-1.2, -.62), (.0, -.42), (1.9, -.32), (2.0, .02), (-.9, .16), (-1.5, .02)], .10); d = smax(st, np.abs(f.Z) - .24 - .05 * np.cos(f.X * 1.4), .16); out = [solid(f, d, 'walnut', 380, longest=1.1)]
    out += [lathe([(-.95, 0), (-.95, .23), (3.2, .22), (3.25, .27), (3.45, .27), (3.5, .22), (4.35, .22), (4.4, .28), (4.62, .28), (4.62, .16), (4.4, .16)], 'blued', 14, 'x', (0, .22, 0)), lathe([(4.45, 0), (4.45, .155), (4.75, .175), (5.05, .20), (5.12, .16), (5.12, 0)], 'cork', 12, 'x', (0, .22, 0)), rbox((4.3, .54, 0), (.10, .18, .06), .02, 'brass'), rbox((-.3, .50, 0), (.5, .10, .20), .03, 'brass'), tube([(-.75, -.36, 0), (-.72, -.86, 0), (-.05, -.86, 0), (-.02, -.36, 0)], .05, 'brass', 5, round_=.3), tube([(-.42, -.40, 0), (-.36, -.70, 0)], .05, 'blued', 5), tube([(4.95, .06, 0), (4.6, -.55, .1), (3.9, -.80, .1), (3.3, -.50, .05), (3.0, 0, 0)], .035, 'whitem', 4)]
    return out + [rbox((-3.02, -.60, 0), (.12, 1.30, .44), .05, 'red')]
def fir(seed=0):      # felt fir tree on a wooden stand, 27 tall, snow on the branches
    out = [lathe([(0, 0), (0, 3.6), (.25, 3.9), (1.0, 3.9), (1.25, 3.5), (1.3, 1.0)], 'woody', 18, 'y'), lathe([(1.2, 1.35), (6, 1.15)], 'woody', 10, 'y')]; n = 40
    for i, (y, r, h) in enumerate(((5.0, 9.0, 10.5), (11.2, 7.3, 9.6), (17.0, 5.4, 9.8))):
        t = np.linspace(0, TAU, n + 1); wave = lambda k: 1 + .10 * np.cos(9 * t + i + seed) * k; rows = [np.stack([.6 * np.cos(t), np.full(n + 1, y + 1.4), .6 * np.sin(t)], 1)]
        for u, rr, yy in ((0, .94, .55), (0, 1.0, .1), (0, 1.0, .35), (.25, .80, 2.4), (.55, .50, 5.2), (.85, .18, 8.6), (1, .02, h)): k = 1 - min(1, yy / 3.5); R = r * rr * wave(k); rows.append(np.stack([R * np.cos(t), y + yy * (h / 10) - .55 * np.cos(9 * t + i + seed) * k, R * np.sin(t)], 1))
        p = grid_part(rows, 'felt' if i % 2 == 0 else 'feltd', 50); f = np.cross(p.V[p.F[:, 1]] - p.V[p.F[:, 0]], p.V[p.F[:, 2]] - p.V[p.F[:, 0]]); m = p.V[p.F].mean(1) - np.array([0, y + 2.6, 0])
        if (f * m).sum() < 0: p = grid_part(rows, p.mat, 50, True)
        out += areas(p, [(lambda x, y_, z, y0=y, r0=r, i=i: (y_ - y0 - 5.0) + 1.1 * np.cos(9 * np.arctan2(z, x) + i + seed + .6) - .25 * np.sqrt(x * x + z * z) * 0, 'snow')])
    return out + [ball((0, 27.2, 0), .95, 'gold', 10, 7)]
def cottonball():      # a tuft of cotton wool, radius 1
    f = Field((-1.35, 1.35), (-1.2, 1.2), (-1.35, 1.35), .07); d = f.ball((0, 0, 0), .80)
    for k in range(9): a, b = k * 2.4, math.asin(-.8 + 1.7 * k / 8); d = smin(d, f.ball((.52 * math.cos(a) * math.cos(b), .46 * math.sin(b), .52 * math.sin(a) * math.cos(b)), .46), .22)
    return [solid(f, d, 'cotton', 170, sym=False, longest=0)]
def soapbar():      # 6.5 x 2.2 x 5, on y = 0, a hollow pressed into the top
    f = Field((-3.5, 3.5), (-.1, 2.4), (-2.8, 2.8), .08); q = lambda a, b, r: np.sqrt(np.maximum(np.abs(f.X) - a + r, 0) ** 2 + np.maximum(np.abs(f.Z) - b + r, 0) ** 2) - r; d = smax(q(3.2, 2.45, 1.5), np.abs(f.Y - 1.1) - 1.08, .9); d = smax(d, -smax(q(2.35, 1.65, 1.1), 1.98 - f.Y, .12), .12); return [solid(f, d, 'soap', 620, longest=1.3)]
def bead(): return [lathe([(-.78, .20), (-.80, .34), (-.55, .66), (-.2, .84), (.2, .84), (.55, .66), (.80, .34), (.78, .20)], 'any', 14, 'x')]
def sweet():      # wrapped boiled sweet, 4 long, on y = 0; the paper in the instance's colour
    f = Field((-2.3, 2.3), (-.1, 2.1), (-1.2, 1.2), .06); a = np.abs(f.X); d = egg(f, (0, .92, 0), (1.12, .88, .92)); r = np.sqrt((f.Y - .92) ** 2 + f.Z ** 2); t = np.arctan2(f.Y - .92, f.Z); wing = np.maximum(np.abs(a - 1.55) - .55, r - .16 - .62 * np.clip((a - 1.0) / 1.0, 0, 1) - .07 * np.cos(t * 9)); wing = np.maximum(wing, .0 + np.abs(f.Z * .3 + .10 * np.cos(f.Y * 7)) - .16); d = smin(d, wing, .12); p = solid(f, d, 'any', 520, sym=False, longest=.9)
    return areas(p, [(band(lambda x, y, z, k=k: x - .5 * k + .25 * z, .10), 'white') for k in (-1, 0, 1)])
def sugar(): return [rbox((0, .75, 0), (1.5, 1.5, 1.5), .10, 'sugar', 2)]
def gift():      # 6 x 1 x 6 with ribbons all the way (scaled to its height) and no bow: figures stand on it
    out = [rbox((0, .5, 0), (6, 1, 6), .06, 'anys')]; return out + [rbox((0, .5, 0), (6.1, 1.012, .95), .05, 'ribbonm'), rbox((0, .5, 0), (.95, 1.012, 6.1), .05, 'ribbonm')]
def bow():      # ribbon bow, about 6 wide, on y = 0
    out = []
    for a in (.4, 1.55, 2.7, 3.7, 4.9, 5.9): M = rot('y', a); P = [(0, .3, 0), (1.0, 1.4, 0), (2.4, 1.7, 0), (3.0, .9, 0), (2.2, .35, 0), (.4, .2, 0)]; s = np.array(P); g = [[(x, y, z) for z in (-.55, .55)] for x, y, _ in s]; q = grid_part(g, 'ribbonm', 70); out += [q.moved(M), grid_part(g, 'ribbonm', 70, True).moved(M)]
    return out + [ball((0, .7, 0), .7, 'ribbonm', 10, 6)]
def paintbox(): return [rbox((0, .5, 0), (6, 1, 6), .10, 'cardi')]


MODELS = {k: globals()[k] for k in ('domino', 'pencil7', 'javelin', 'pole', 'coping', 'chalk', 'chalkbox', 'startblock', 'toybrick', 'woodblock', 'crayon', 'booklie', 'bookup', 'balloon', 'peg', 'claylump', 'pillow', 'matchbox', 'eraser', 'cap', 'toothbrush', 'sled', 'reel', 'marble', 'snowboard', 'corkgun', 'fir', 'cottonball', 'soapbar', 'bead', 'sweet', 'sugar', 'gift', 'bow')}
META = dict(ao=2.2, gap=16)
