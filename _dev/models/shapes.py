"""What the model scripts share on top of vh_lib.py: more shapes, colouring with crisp edges, several paints in one solid.

Conventions here: a model is built facing +X with Y up and Z to its right (so solids can be mirrored at Z = 0) and
turned at the end with `front()` so that it faces +Z like everything in the game. 1 unit = 1 cm.
"""
from vh_lib import *
import functools

RNG = np.random.default_rng(7); U = RNG.uniform
mix = lambda a, b, t: np.array(a, float)[None] * (1 - np.clip(t, 0, 1))[:, None] + np.array(b, float)[None] * np.clip(t, 0, 1)[:, None]
lay = lambda c, b, t: c * (1 - np.clip(t, 0, 1))[:, None] + np.array(b, float)[None] * np.clip(t, 0, 1)[:, None]
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
_W = [(RNG.normal(size=3) * f, U(0, TAU)) for f in (.5, .5, .8, .8, 1.3, 1.3, 2, 2)]
def wob(x, y, z, f=1.): return sum(np.sin((k[0] * x + k[1] * y + k[2] * z) * f + p) for k, p in _W) / 4      # smooth irregularity, about -1 to 1
def grey(k): return np.repeat(np.asarray(k, float)[:, None], 3, 1)


# ------------------------------------------------------------------ fields
class P3:      # a field with other coordinates, for mirrored or bent shapes
    def __init__(s, x, y, z): s.X, s.Y, s.Z = x, y, z
def cap(f, a, b, ra, rb=None):      # tapering bar between two points
    rb = ra if rb is None else rb; d = [b[i] - a[i] for i in range(3)]; t = np.clip(((f.X - a[0]) * d[0] + (f.Y - a[1]) * d[1] + (f.Z - a[2]) * d[2]) / sum(k * k for k in d), 0, 1); return np.sqrt((f.X - a[0] - t * d[0]) ** 2 + (f.Y - a[1] - t * d[1]) ** 2 + (f.Z - a[2] - t * d[2]) ** 2) - ra - (rb - ra) * t
def chain(f, P, k=1.): return functools.reduce(lambda u, v: smin(u, v, k), [cap(f, a[:3], b[:3], a[3], b[3]) for a, b in zip(P, P[1:])])
def egg(f, c, r):      # ellipsoid with half axes r
    q = np.sqrt(((f.X - c[0]) / r[0]) ** 2 + ((f.Y - c[1]) / r[1]) ** 2 + ((f.Z - c[2]) / r[2]) ** 2); g = np.sqrt(((f.X - c[0]) / r[0] ** 2) ** 2 + ((f.Y - c[1]) / r[1] ** 2) ** 2 + ((f.Z - c[2]) / r[2] ** 2) ** 2); return q * (q - 1) / np.maximum(g, 1e-6)
def turned(f, prof, ax=(0, 0)):      # solid of revolution about Y; profile (radius, y) from the bottom to the top
    P = [(0, prof[0][1])] + list(prof) + [(0, prof[-1][1])]; R = np.sqrt((f.X - ax[0]) ** 2 + (f.Z - ax[1]) ** 2); full = P + [(-a, *r) for a, *r in reversed(prof)]; return f.look(fillet(full, .03), R, f.Y)
def both(f): return P3(f.X, f.Y, np.abs(f.Z))


# ------------------------------------------------------------------ parts
def join(parts):      # one part out of several with the same material
    C = None if any(p.C is None for p in parts) else np.concatenate([p.C for p in parts]); F, off = [], 0
    for p in parts: F.append(p.F + off); off += len(p.V)
    q = Part(np.concatenate([p.V for p in parts]), np.concatenate(F), np.concatenate([p.N for p in parts]), parts[0].mat); q.C, q.lit = C, max(p.lit for p in parts); return q


def split(p, fn, others=()):
    """Cuts the triangles along the line fn(x, y, z) = 0, so that a colour can end there with a crisp edge. Edges that lie
    outside of every one of the others (where that function is negative at both ends) stay whole."""
    v = fn(*p.V.T); v = np.where(np.abs(v) < 1e-3, 0, v); near = np.array([o(*p.V.T) for o in others]) if others else None; S = v[p.F]; mixed = (S.min(1) < 0) & (S.max(1) > 0) & (np.ptp(S, 1) < 6); V, F, N, C, new = list(p.V), [], [], [], {}; keep = ~mixed
    for t in np.flatnonzero(mixed):
        poly, cuts = [], []
        for j in range(3):
            k = (j + 1) % 3; a, b = p.F[t, j], p.F[t, k]; poly.append((a, v[a], p.N[t, j], None if p.C is None else p.C[t, j]))
            if v[a] * v[b] < 0 and (near is None or (np.maximum(near[:, a], near[:, b]) > 0).all()):
                q = v[a] / (v[a] - v[b]); key = (min(a, b), max(a, b))
                if key not in new: new[key] = len(V); V.append(p.V[a] + q * (p.V[b] - p.V[a]))
                n = p.N[t, j] + q * (p.N[t, k] - p.N[t, j]); cuts.append(len(poly)); poly.append((new[key], 0., n / np.linalg.norm(n), None if p.C is None else p.C[t, j] + q * (p.C[t, k] - p.C[t, j])))
        if not cuts: keep[t] = True; continue
        parts = [[c for c in poly if c[1] * side >= 0] for side in (1, -1)] if len(cuts) + sum(c[1] == 0 for i, c in enumerate(poly) if i not in cuts) > 1 else [poly[cuts[0]:] + poly[:cuts[0]]]
        for r in parts:
            for i in range(1, len(r) - 1): T = (r[0], r[i], r[i + 1]); F.append([c[0] for c in T]); N.append([c[2] for c in T]); C.append([c[3] for c in T])
    q = Part(np.array(V), np.concatenate([p.F[keep], np.array(F, int).reshape(-1, 3)]), np.concatenate([p.N[keep], np.array(N, float).reshape(-1, 3, 3)]), p.mat); q.lit = p.lit
    if p.C is not None: q.C = np.concatenate([p.C[keep], np.array(C, float).reshape(-1, 3, 3)])
    return q


def take(p, k): q = Part(p.V, p.F[k], p.N[k], p.mat, p.ao); q.C = None if p.C is None else p.C[k]; q.lit = p.lit; return q
def areas(p, layers):
    """Areas in other materials, with crisp edges: [(fn, mat), ...], the later ones on top. An area is where fn(x, y, z) > 0, or where all of a list
    of functions are. Keep every function simple (a plane, a curve): the edge is found by interpolating it over the triangles."""
    layers = [(l[0] if isinstance(l[0], (list, tuple)) else [l[0]], l[1]) for l in layers]
    for fns, m in layers:
        for fn in fns: p = split(p, fn, [o for o in fns if o is not fn])
    x, y, z = p.V[p.F].mean(1).T; own = np.zeros(len(x), int)
    for i, (fns, m) in enumerate(layers): own[np.all([fn(x, y, z) > 0 for fn in fns], 0)] = i + 1
    out = []
    for i, m in enumerate([p.mat] + [l[1] for l in layers]):
        if (own == i).any(): q = take(p, own == i); q.mat = m; out.append(q)
    return out
def band(line, w): return [lambda x, y, z: w - line(x, y, z), lambda x, y, z: w + line(x, y, z)]      # the stripe of half width w along line = 0
def cut_base(p, y): return take(p, p.V[p.F][:, :, 1].max(1) > y)      # leaves out what lies in the ground
def shade(p, k): return p.tint(lambda x, y, z: grey(np.clip(k(x, y, z), 0, 1)) * np.array(MAT[p.mat][0]))      # own colour times k(x, y, z)
def col(p, c, k=None): c = np.array(c, float); return p.tint(lambda x, y, z: np.tile(c, (len(x), 1)) * (1 if k is None else k(x, y, z)[:, None]))
def facet(p, fn): c = p.V[p.F].mean(1); C = np.array([fn(*q) for q in c], float); p.C = np.repeat(C[:, None], 3, 1); return p      # one colour per triangle: crisp stripes
def ghost(parts):      # only darkens its neighbours in the occlusion, is not exported
    for p in parts: p.ghost = True
    return parts
def front(parts):      # +X becomes +Z
    out = []
    for p in parts: q = p.moved(rot('y', -PI / 2)); q.ghost = getattr(p, 'ghost', False); out.append(q)
    return out
def shift(parts, t, M=np.eye(3)): return [p.moved(M, t) for p in parts]
def mirror(parts): return [p.moved(MZ) for p in parts]
def align(n):      # turns +Y towards n
    n = np.asarray(n, float); n = n / np.linalg.norm(n); a = np.cross(n, [1, 0, 0] if abs(n[0]) < .9 else [0, 0, 1]); a /= np.linalg.norm(a); return np.stack([a, n, np.cross(a, n)], 1)


def sheet(P, mat, tint=None, up=(0, 1, 0), angle=70):      # one-sided thin surface, front towards `up`
    p = grid_part(P, mat, angle); n = np.cross(p.V[p.F[:, 1]] - p.V[p.F[:, 0]], p.V[p.F[:, 2]] - p.V[p.F[:, 0]]).sum(0)
    if n @ np.array(up, float) < 0: p = grid_part(P, mat, angle, True)
    p.lit = .25
    if tint is not None: t = np.asarray(tint, float).reshape(-1, 3); p.C = np.clip(t[p.F], 0, 1)
    return p


def bx(c, size, mat, M=np.eye(3), skip=()):      # plain box, 12 triangles; skip: faces left out, e.g. '-y'
    P = []; a = np.array(size, float) / 2
    for ax in range(3):
        for sg in (-1, 1):
            if f"{'-' if sg < 0 else '+'}{'xyz'[ax]}" in skip: continue
            n = np.zeros(3); n[ax] = sg; u = np.roll([1., 0, 0], ax + 1); v = np.cross(n, u); q = np.array([n + i * u + j * v for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]) * a; P.append(Part(q, [[0, 1, 2], [0, 2, 3]], np.tile(n, (2, 3, 1)), mat))
    return join(P).moved(M, c)


def extr(P, z0, z1, mat, c=None, ang=20):      # flat convex outline (x, y), anticlockwise, from z0 to z1
    n = len(P); m = np.mean(P, 0); V = [(x, y, z0) for x, y in P] + [(x, y, z1) for x, y in P] + [(*m, z0), (*m, z1)]; F = []
    for i in range(n): j = (i + 1) % n; F += [[i, j, n + j], [i, n + j, n + i], [2 * n + 1, n + i, n + j], [2 * n, j, i]]
    p = smooth_part(V, F, mat, ang); p.lit = .5; return p if c is None else col(p, c)


def fuzz(p, n, size, w=.075, lean=.95, k=(.88, 1.12), where=None):      # short tufts lying on a part, in its colours; they break up the smooth outline
    V = p.V[p.F]; a = np.linalg.norm(np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]), axis=1)
    if where is not None: a = a * where(*V.mean(1).T)
    i = RNG.choice(len(a), n, p=a / a.sum()); b = RNG.dirichlet((1, 1, 1), n)[..., None]; P = (V[i] * b).sum(1); N = (p.N[i] * b).sum(1); N /= np.linalg.norm(N, axis=1)[:, None]; C = (p.C[i] * b).sum(1) if p.C is not None else np.tile(MAT[p.mat][0], (n, 1))
    t = RNG.normal(size=(n, 3)) * .6 + np.array([0, -.5, 0]); t -= N * (t * N).sum(1)[:, None]; t /= np.linalg.norm(t, axis=1)[:, None]; d = N * (1.25 - lean) + t * lean; s = size * RNG.uniform(.7, 1.3, n)[:, None]; e = np.cross(t, N) * w * s; Q = np.stack([P - e - N * .12 * s, P + e - N * .12 * s, P + d * s], 1); F = np.arange(3 * n).reshape(-1, 3); fn = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]); bad = (fn * N).sum(1) < 0; F[bad] = F[bad][:, ::-1]
    q = Part(Q.reshape(-1, 3), F, np.repeat(N[:, None], 3, 1), p.mat); kk = np.array([k[0], k[0], k[1]]); q.C = np.clip(C[:, None] * np.where(bad[:, None], kk[::-1], kk)[..., None], 0, 1); q.lit = .45; return q


def ring(pts, r, mat, n=7): return tube(pts, r, mat, n, True)
def hoop(c, rx, rz, r, mat, n=28, m=7, y=lambda t: 0): return tube([(c[0] + rx * math.cos(t), c[1] + y(t), c[2] + rz * math.sin(t)) for t in np.linspace(0, TAU, n + 1)[:-1]], r, mat, m, True)


# ------------------------------------------------------------------ soft furnishings
def cushion(f, a, b, h, n=6.):      # field of a stuffed cushion lying flat, middle at the origin: full in the middle, thin at the seam
    s = ((np.abs(f.X) / a) ** n + (np.abs(f.Z) / b) ** n) ** (1 / n); return np.maximum((np.abs(f.Y) - h * (.07 + .93 * np.clip(1 - s ** 2.6, 0, 1) ** .52)) * .6, (s - 1) * min(a, b) * .8)
def piping(a, b, r, mat, n=6., m=56): e = 2 / n; return ring([(a * np.sign(math.cos(t)) * abs(math.cos(t)) ** e, 0, b * np.sign(math.sin(t)) * abs(math.sin(t)) ** e) for t in np.arange(m) / m * TAU], r, mat, 6)
