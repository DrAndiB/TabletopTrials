"""The freezer: ice lollies as spectators (size 10), what lies about in the snow, and the goal. Faces +z, stands on y = 0; 1 unit = 1 cm."""
from crowd import *
MAT.update(ice=(W, .16, 0, .8, 1), icel=(W, .20, 0, .7, 2), stick=((.90, .74, .52), .7, 0, 0, 36), tub=(W, .34, 0, .4, 1), tubw=((.96, .97, .98), .34, 0, .4, 0), berry=((.93, .42, .55), .5, 0, .3, 0), van=((.99, .92, .72), .5, 0, .3, 0), mintm=((.55, .86, .72), .5, 0, .3, 0), choc=((.30, .16, .09), .4, 0, .4, 0), waffle=((.86, .60, .30), .8, 0, 0, 12), waffled=((.70, .44, .20), .85, 0, 0, 12),
           foil=((.24, .56, .26), .32, .1, .6, 0), foild=((.95, .96, .93), .34, .1, .5, 0), pea=((.42, .70, .20), .4, 0, .3, 0), liq=((.045, .035, .04), .26, 0, .7, 0), red=((.86, .10, .12), .18, 0, .9, 0), sugarw=((.98, .97, .96), .18, 0, .9, 0))


def lolly():      # ice lolly with a face, on its stick; 13 high
    f = Field((-1.7, 1.7), (2.6, 13.4), (-3.4, 3.4), .11); up = np.maximum(np.abs(f.Y - 7.4) - 2.9, 0) * np.where(f.Y > 7.4, 1, 1.35); d = smax(np.sqrt(np.maximum(np.abs(f.Z) - 1.0, 0) ** 2 + up ** 2) - 1.9, np.abs(f.X) - 1.12, .7)
    p = areas(solid(f, d, 'ice', 900, longest=1.6), [(lambda x, y, z: y - 9.9 + .45 * np.sin(z * 2.3 + .6), 'icel')]); stick = rbox((0, 1.7, 0), (.42, 3.6, 1.35), .20, 'stick')
    face = eyes(1.02, 8.05, .92, .42) + [ball((1.03, 7.05, s * 1.62), .42, 'cheek', 9, 5, (.35, .8, 1)) for s in (-1, 1)] + [tube([(1.13, 7.0 - .55 * math.sin(t), .72 * math.cos(t)) for t in np.linspace(.15, PI - .15, 8)], .10, 'thread', 5)]
    return front(p + [stick] + face)
def tub():      # ice-cream tub, 26 x 13 x 18, the lid in the instance's colour
    out = [rbox((0, 5.6, 0), (24.5, 11.2, 16.5), 2.0, 'tubw', 3, taper=lambda V: V * np.stack([1 + (V[:, 1]) * .006, np.ones(len(V)), 1 + (V[:, 1]) * .008], 1)), rbox((0, 11.7, 0), (26.2, 2.0, 18.2), .8, 'tub', 2), rbox((0, 12.75, 0), (22, .4, 14), .2, 'tub', 2)]
    out += [rbox((0, 5.4, 8.42), (17, 7.4, .3), .14, 'tub')] + [ball((x, y, 8.6), r, m, 14, 8, (1, 1, .18)) for x, y, r, m in ((-3.0, 6.1, 1.9, 'berry'), (0, 7.2, 1.9, 'van'), (3.0, 6.1, 1.9, 'mintm'))] + [smooth_part([(-4.6, 5.0, 8.62), (4.6, 5.0, 8.62), (2.6, 2.4, 8.62), (-2.6, 2.4, 8.62)], [[0, 2, 1], [0, 3, 2]], 'waffle', 20)]; return out
def peabag():      # a bag of frozen peas lying on its back, 27 x 8 x 20
    f = Field((-14.5, 14.5), (-4.4, 5.4), (-10.8, 10.8), .32); q = cushion(f, 13.2, 9.6, 3.6, 8.) + .22 * wob(f.X, f.Y, f.Z, .75) * np.clip(1 - np.abs(f.X) / 13, 0, 1) - .14 * np.maximum(0, np.cos(f.X * 1.5) * np.cos(f.Z * 1.6)) * (f.Y > 0); p = areas(solid(f, q, 'foil', 1500, sym=False, longest=3), [([lambda x, y, z: 7.6 - np.abs(x), lambda x, y, z: 5.0 - np.abs(z), lambda x, y, z: y - .3], 'foild')])
    out = [k.moved(np.eye(3), (0, 3.7, 0)) for k in p]; out += [bx((s * 13.1, 3.8, 0), (1.5, .16, 18.6), 'foil') for s in (-1, 1)]; pod = [ball((x, 7.5 - .012 * x * x, z), 1.15, 'pea', 12, 8, (1, .75, 1)) for x, z in ((-3.4, .4), (-1.1, -.3), (1.2, -.3), (3.4, .4))]; return out + pod
def peas():      # a few that have escaped: 9 across
    return [ball((x, .62, z), .62, 'pea', 10, 7) for x, z in ((0, 0), (1.5, .6), (-1.3, 1.1), (.4, -1.6), (2.7, -1.2), (-2.9, -.6), (-1.0, 3.0), (3.6, 1.7))]
def cornet():      # an ice-cream cone lying on its side, 17 long along x
    c = facet(lathe([(-9, 0), (-8.8, .35), (2.6, 2.75), (2.9, 2.95), (3.4, 2.95), (3.4, 2.6)], 'waffle', 22, 'x', angle=30), lambda x, y, z: MAT['waffle'][0]); ribs = []
    for s in (-1, 1):
        for k in range(5): ribs.append(tube([(-8.4 + 11 * t, (.40 + 2.32 * t) * math.cos(a), (.40 + 2.32 * t) * math.sin(a)) for t in np.linspace(.04, 1, 12) for a in [s * t * 2.2 + k * TAU / 5]], .13, 'waffled', 4))
    f = Field((1.5, 9.5), (-4.2, 4.2), (-4.2, 4.2), .2); d = smin(f.ball((5.0, 0, 0), 3.35), np.sqrt((np.sqrt(f.Y ** 2 + f.Z ** 2) - 2.7) ** 2 + (f.X - 3.4) ** 2) - .65, .3) + .12 * wob(f.X, f.Y, f.Z, 1.4); return shift([c] + ribs + [solid(f, d, 'berry', 700, sym=False, longest=1.6), ball((8.35, .4, .3), .8, 'red', 12, 8)], (0, 2.95, 0))
def drift():      # a heap of frost, 34 x 9 x 18, to lie along the walls
    f = Field((-18, 18), (-.6, 10), (-10, 10), .42); d = smin(egg(f, (-5, 0, 0), (11, 7.4, 7.6)), smin(egg(f, (7, 0, 1), (9, 5.4, 6.6)), egg(f, (0, 0, 3), (14, 3.2, 6)), 2), 2) + .35 * wob(f.X, f.Y, f.Z, .5); return [cut_base(solid(f, smax(d, -.3 - f.Y, .2), 'snow', 620, sym=False, longest=4), -.2)]
def liquorice():      # a wheel of liquorice: the puck, radius 1.7, .95 high
    out = [lathe([(0, 0), (0, 1.5), (.12, 1.66), (.83, 1.66), (.95, 1.5), (.95, 0)], 'liq', 26, 'y', angle=40)]; P = [((.18 + 1.42 * t) * math.cos(t * TAU * 3.2), .93, (.18 + 1.42 * t) * math.sin(t * TAU * 3.2)) for t in np.linspace(0, 1, 70)]; return out + [tube(P, .15, 'liq', 5)]
def goal():      # the goal: sugar canes, opening 26 wide and 11 high towards +z, 9 deep; its line at z = 0
    def dense(P, n=.42):
        out = []
        for a, b in zip(P, P[1:]): a, b = np.array(a, float), np.array(b, float); k = max(2, int(np.linalg.norm(b - a) / n)); out += [tuple(a + (b - a) * i / k) for i in range(k)]
        return out + [P[-1]]
    front_ = dense([(-13.7, 0, 0), (-13.7, 9.6, 0), (-13.4, 10.9, 0), (-12.2, 11.7, 0), (12.2, 11.7, 0), (13.4, 10.9, 0), (13.7, 9.6, 0), (13.7, 0, 0)]); back = dense([(-13.7, .4, 0), (-12.2, .4, -9), (12.2, .4, -9), (13.7, .4, 0)]); return cane(front_) + cane(back, .5)
def cane(P, r=.72):      # a stick of sugar cane along points close together, with red stripes winding round it
    p = tube(P, r, 'sugarw', 14); ax = np.array(P, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ax, axis=0), axis=1))]; c = p.V[p.F].mean(1); i = np.argmin(((c[:, None] - ax[None]) ** 2).sum(-1), 1); T = np.gradient(ax, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    u = T[i]; w = c - ax[i]; s = L[i] + (w * u).sum(1); v = np.cross(u, [0, 0, 1.]); bad = np.linalg.norm(v, axis=1) < .3; v[bad] = np.cross(u[bad], [0, 1., 0]); v /= np.linalg.norm(v, axis=1)[:, None]; on = np.sin(s * 2.0 + np.arctan2((w * np.cross(u, v)).sum(1), (w * v).sum(1))) > .1; q = take(p, on); q.mat = 'red'; return [take(p, ~on), q]


MODELS = {k: globals()[k] for k in ('lolly', 'tub', 'peabag', 'peas', 'cornet', 'drift', 'liquorice', 'goal')}
META = dict(ao=4, gap=40)
