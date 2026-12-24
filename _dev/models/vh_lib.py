"""Tools for the Tabletop Turbo vehicles: solids from outlines, wheels, simple parts, occlusion baking, export.

Everything is written in the game's frame: X forward, Y up, Z to the right, in table units (a car is about 4.5 long).
A solid is a signed distance field on a regular grid: outlines drawn from the side, from above and from the front
are intersected with rounded edges, then cut and joined. OpenVDB turns it into a mesh, Blender's Decimate reduces it, and
the normals come from the field itself, so fillets stay smooth on few triangles.
Colour, roughness, metal, lacquer and occlusion are stored per vertex; there are no textures.
"""
import bpy, bmesh, gzip, json, math, os, struct
import numpy as np
import openvdb as vdb

PI, TAU = math.pi, math.tau
LOD = float(os.environ.get('VH_LOD', 1))      # share of the triangles asked for in solid(): lighter models for phones
DEBUG = False

# ------------------------------------------------------------------ materials: colour (sRGB), roughness, metal, lacquer, paint
# paint: 0 own colour, 1 times the player's colour, 2 times the player's dark shade, 3 lit lamp, 4 lit tail lamp
MAT = {
    'body':   ((1, 1, 1), .30, .10, 1, 1), 'dark':  ((1, 1, 1), .32, .10, 1, 2), 'metallic': ((1, 1, 1), .26, .50, 1, 1),
    'satin':  ((1, 1, 1), .55, .0, 0, 2), 'white': ((.96, .96, .94), .30, 0, 1, 0), 'cream': ((.90, .86, .76), .42, 0, .3, 0),
    'tire':   ((.105, .105, .112), .82, 0, 0, 0), 'rubber': ((.125, .125, .135), .62, 0, 0, 0), 'black': ((.085, .088, .095), .50, .05, .2, 0),
    'trim':   ((.055, .057, .062), .38, 0, .4, 0), 'cloth': ((.16, .165, .18), .9, 0, 0, 0), 'leather': ((.42, .24, .13), .55, 0, .1, 0),
    'glass':  ((.045, .075, .105), .06, .15, 1, 0), 'visor': ((.05, .055, .07), .06, .6, 1, 0),
    'chrome': ((.97, .97, .98), .09, 1, 0, 0), 'alu': ((.76, .77, .79), .38, .95, 0, 0), 'steel': ((.50, .51, .53), .34, .95, 0, 0),
    'rim':    ((.86, .87, .89), .22, 1, .3, 0), 'darkrim': ((.27, .28, .30), .32, .9, .3, 0), 'gold': ((.86, .64, .26), .26, 1, .3, 0),
    'head':   ((1, .97, .88), .15, 0, 1, 3), 'tail': ((.86, .07, .05), .22, 0, 1, 4), 'amber': ((1, .55, .08), .25, 0, 1, 4),
    'disc':   ((.62, .62, .64), .30, 1, 0, 0), 'caliper': ((.95, .75, .10), .35, 0, 1, 0), 'wood': ((.55, .33, .17), .45, 0, .6, 0),
    'amberpaint': ((1, .70, .12), .30, 0, 1, 0), 'orange': ((.95, .42, .08), .4, 0, .5, 0), 'panel': ((.06, .09, .22), .16, .3, 1, 0), 'red': ((.80, .10, .08), .35, 0, .8, 0),
}


# ------------------------------------------------------------------ outlines
def fillet(pts, r=.05, n=6, closed=True):
    """Round the corners of an outline [(a, b[, radius]), ...]."""
    P = [np.array(p[:2], float) for p in pts]; R = [p[2] if len(p) > 2 else r for p in pts]; m = len(P); out = []
    for i in range(m):
        q = P[i]
        if not closed and i in (0, m - 1): out.append(q); continue
        u, v = P[i - 1] - q, P[(i + 1) % m] - q; lu, lv = np.linalg.norm(u), np.linalg.norm(v); u, v = u / lu, v / lv
        half = math.acos(np.clip(u.dot(v), -1, 1)) / 2; c = min(R[i] / max(math.tan(half), 1e-3), lu * .49, lv * .49)
        if c < 1e-4 or half > PI / 2 - .01: out.append(q); continue
        A, B = q + u * c, q + v * c; k = max(2, min(n * 3, int(n * (PI - 2 * half)) + 2))
        for t in np.linspace(0, 1, k): out.append((1 - t) ** 2 * A + 2 * t * (1 - t) * q + t * t * B)
    return np.array(out)


def mirrored(pts):
    """Outline (a, b >= 0) completed with its mirror image at -b."""
    return list(pts) + [(p[0], -p[1], *p[2:]) for p in reversed(pts) if abs(p[1]) > 1e-9]


def mf(pts):
    """The same for front outlines (z >= 0, y), mirrored to -z."""
    return list(pts) + [(-p[0], *p[1:]) for p in reversed(pts) if abs(p[0]) > 1e-9]


def rrect(cx, cy, a, b, r): return [(cx - a, cy - b, r), (cx + a, cy - b, r), (cx + a, cy + b, r), (cx - a, cy + b, r)]


def poly_sd(P, A, B):
    """Signed distance of points (A, B) to a closed polygon (negative inside)."""
    d = np.full(A.shape, 1e9, np.float32); s = np.ones(A.shape, bool); n = len(P)
    for i in range(n):
        p, q = P[i], P[i - 1]; e = q - p; wa, wb = A - p[0], B - p[1]; t = np.clip((wa * e[0] + wb * e[1]) / max(e.dot(e), 1e-12), 0, 1)
        d = np.minimum(d, (wa - e[0] * t) ** 2 + (wb - e[1] * t) ** 2); c1, c2, c3 = B >= p[1], B < q[1], e[0] * wb > e[1] * wa
        s ^= (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
    return np.where(s, 1, -1) * np.sqrt(d)


def smax(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k if k > 0 else 0; return np.maximum(a, b) + h * h * k * .25
def smin(a, b, k): return -smax(-a, -b, k)


class Field:
    """Grid over a box; X, Y, Z are broadcastable coordinate arrays."""
    def __init__(s, x, y, z, h=.0125):
        s.h = h; ax = [np.arange(math.floor(a / h) - 3, math.ceil(b / h) + 4) * h for a, b in (x, y, z)]
        s.ax = [a.astype(np.float32) for a in ax]; s.X, s.Y, s.Z = s.ax[0][:, None, None], s.ax[1][None, :, None], s.ax[2][None, None, :]; s.shape = tuple(len(a) for a in ax)

    def look(s, P, a, b):
        """Polygon distance at arbitrary coordinates, through a fine 2D table."""
        a, b = np.broadcast_arrays(a, b); h = s.h * .8; a0, b0 = a.min() - h, b.min() - h; na, nb = int((a.max() - a0) / h) + 3, int((b.max() - b0) / h) + 3
        T = poly_sd(P, *np.meshgrid(a0 + h * np.arange(na, dtype=np.float32), b0 + h * np.arange(nb, dtype=np.float32), indexing='ij')).astype(np.float32)
        u, v = (a - a0) / h, (b - b0) / h; i, j = u.astype(np.int32), v.astype(np.int32); u, v = u - i, v - j; T = T.ravel(); k = i * nb + j
        return ((T[k] * (1 - v) + T[k + 1] * v) * (1 - u) + (T[k + nb] * (1 - v) + T[k + nb + 1] * v) * u).astype(np.float32)

    def side(s, pts, r=.05, x=None, y=None): return s.look(fillet(pts, r), s.X if x is None else x, s.Y if y is None else y)
    def plan(s, pts, r=.05, x=None, z=None): return s.look(fillet(pts, r), s.X if x is None else x, s.Z if z is None else z)
    def front(s, pts, r=.05, z=None, y=None): return s.look(fillet(pts, r), s.Z if z is None else z, s.Y if y is None else y)      # outline as (z, y)
    def cyl_z(s, x, y, r): return np.sqrt((s.X - x) ** 2 + (s.Y - y) ** 2) - r
    def cyl_x(s, y, z, r): return np.sqrt((s.Y - y) ** 2 + (s.Z - z) ** 2) - r
    def cyl_y(s, x, z, r): return np.sqrt((s.X - x) ** 2 + (s.Z - z) ** 2) - r
    def ball(s, c, r, sc=(1, 1, 1)): return (np.sqrt(((s.X - c[0]) / sc[0]) ** 2 + ((s.Y - c[1]) / sc[1]) ** 2 + ((s.Z - c[2]) / sc[2]) ** 2) - r) * min(sc)
    def box(s, c, a, r=0., rot=0.):
        """Box with half sizes a and edge radius r, turned by rot about Z."""
        x, y, z = s.X - c[0], s.Y - c[1], s.Z - c[2]
        if rot: ca, sa = math.cos(rot), math.sin(rot); x, y = x * ca + y * sa, y * ca - x * sa
        q = [np.abs(v) - w + r for v, w in zip((x, y, z), a)]; return np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
    def seam(s, d, line, w=.013, depth=.03): return np.maximum(d, -np.maximum(np.abs(line) - w, -(d + depth)))      # panel gap where line = 0


# ------------------------------------------------------------------ parts
class Part:
    def __init__(s, V, F, N, mat, ao=1.): s.V, s.F, s.N, s.mat, s.ao = np.asarray(V, np.float64), np.asarray(F, np.int64), np.asarray(N, np.float64), mat, ao      # N per corner [faces, 3, 3]
    lit = 0.      # least occlusion value: for long faces whose corners are hidden inside other parts
    C = None      # own colours per corner [faces, 3, 3] (sRGB) in place of the material's
    def tint(s, fn): s.C = np.clip(fn(*s.V[s.F].reshape(-1, 3).T), 0, 1).reshape(-1, 3, 3); return s      # fn(x, y, z) -> colours [n, 3]
    def moved(s, M=np.eye(3), t=(0, 0, 0), mat=None):
        M = np.asarray(M, float); F, N = s.F, s.N @ np.linalg.inv(M); N = N / (np.linalg.norm(N, axis=2, keepdims=True) + 1e-12)
        C = s.C
        if np.linalg.det(M) < 0: F, N, C = F[:, ::-1], N[:, ::-1], None if C is None else C[:, ::-1]
        p = Part(s.V @ M.T + np.array(t, float), F, N, mat or s.mat, s.ao); p.C, p.lit = C, s.lit; return p


def rot(ax, a):
    c, s = math.cos(a), math.sin(a); return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax], float)


MZ = np.diag([1., 1., -1.])


def sample(A, f, P):
    """Trilinear value of grid array A at points P."""
    q = np.stack([(P[:, i] - f.ax[i][0]) / f.h for i in range(3)], 1); q = np.clip(q, 0, np.array(A.shape) - 1.001); i = q.astype(int); t = q - i; out = 0
    for c in range(8): o = np.array([c >> 2 & 1, c >> 1 & 1, c & 1]); w = np.prod(np.where(o, t, 1 - t), 1); out = out + w * A[i[:, 0] + o[0], i[:, 1] + o[1], i[:, 2] + o[2]]
    return out


def bmesh_of(V, F): me = bpy.data.meshes.new('t'); me.from_pydata(np.asarray(V).tolist(), [], np.asarray(F).tolist()); return me


def solid(f, d, mat, tris, sym=True, longest=.30, hard=50, relax=4):
    """Mesh of the solid d < 0 with about so many triangles. sym: only the half Z > 0 is made, then mirrored. longest: edges above this are split."""
    tris = int(tris * LOD); longest = longest and longest / LOD ** .5
    h = f.h; d = np.ascontiguousarray(np.broadcast_to(d, f.shape)).astype(np.float32); G = np.gradient(d, h); half = sym and f.ax[2][0] < 0
    g = vdb.FloatGrid(1.); g.copyFromArray(np.clip(d, -4 * h, 4 * h)); P, T, Qd = g.convertToPolygons(isovalue=0., adaptivity=0.)
    if not len(P): raise SystemExit(f'empty solid ({mat})')
    P = P * h + np.array([f.ax[0][0], f.ax[1][0], f.ax[2][0]]); F = [np.asarray(T, int)] if len(T) else []
    if len(Qd): Qd = np.asarray(Qd, int); F += [Qd[:, [0, 1, 2]], Qd[:, [0, 2, 3]]]
    F = np.concatenate(F); grad = lambda X: np.stack([sample(k, f, X) for k in G], 1)
    def settle(X, n=2):
        for _ in range(n): g_ = grad(X); X = X - np.clip(sample(d, f, X), -h, h)[:, None] * g_ / np.maximum((g_ ** 2).sum(1), .2)[:, None]
        return X
    P = settle(P, 1); me = bmesh_of(P, F); ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob)
    if len(F) > tris: m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(F); m.use_collapse_triangulate = True
    me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bm = bmesh.new(); bm.from_mesh(me2); bpy.data.objects.remove(ob); [bpy.data.meshes.remove(k) for k in (me, me2)]
    def report(tag):
        if not DEBUG: return
        bm.verts.ensure_lookup_table(); bm.verts.index_update(); V = np.array([v.co[:] for v in bm.verts]); F = np.array([[v.index for v in k.verts[:3]] for k in bm.faces]); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); w = np.linalg.norm(fn, axis=1); q = grad(V[F].mean(1)); q /= np.linalg.norm(q, axis=1)[:, None] + 1e-9
        dev = np.degrees(np.arccos(np.clip(np.abs(np.sum(fn * q, 1)) / (w + 1e-12), 0, 1))); print(f'DBG {mat:8} {tag:12} faces {len(F):6} area off >10deg {w[dev > 10].sum() / w.sum():.4f} >30deg {w[dev > 30].sum() / w.sum():.4f} far {np.abs(sample(d, f, V)).max():.4f}')
    report('decimated')
    if half:      # cut at the middle, keep the right half; vertices close to the cut move onto it first, so no slivers appear
        for v in bm.verts:
            if abs(v.co.z) < .012: v.co.z = 0
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_inner=True); bmesh.ops.triangulate(bm, faces=bm.faces[:])
        flat0 = [k for k in bm.faces if all(abs(v.co.z) < 1e-6 for v in k.verts)]; bmesh.ops.delete(bm, geom=flat0, context='FACES'); report('cut')
    for it in range(4 if longest else 0):
        e = [e for e in bm.edges if e.calc_length() > longest]
        if not e: break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1); bmesh.ops.triangulate(bm, faces=[k for k in bm.faces if len(k.verts) > 3])
    report('split')
    for it in range(relax):      # turn edges on smooth ground towards better triangles, slide vertices along the surface
        bm.normal_update(); flat = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(9) < .10]
        if flat: bmesh.ops.beautify_fill(bm, faces=bm.faces[:], edges=flat, use_restrict_tag=False, method='ANGLE')
        report('beautify')
        bm.normal_update(); bm.verts.ensure_lookup_table(); V = np.array([v.co[:] for v in bm.verts]); nv = grad(V); nv /= np.linalg.norm(nv, axis=1)[:, None] + 1e-12; mean = V.copy(); ok = np.zeros(len(V), bool)
        for i, v in enumerate(bm.verts):
            if v.is_boundary or not v.link_faces: continue
            n_ = nv[i]
            if min(k.normal.x * n_[0] + k.normal.y * n_[1] + k.normal.z * n_[2] for k in v.link_faces) > .97: ok[i] = True; mean[i] = np.mean([e.other_vert(v).co[:] for e in v.link_edges], 0)
        D = (mean - V) * .4; D -= nv * np.sum(D * nv, 1)[:, None]; V = settle(V + D * ok[:, None])
        if half: V[np.array([v.is_boundary for v in bm.verts]), 2] = 0
        for v, c in zip(bm.verts, V.tolist()): v.co = c
        report('slide')
    bmesh.ops.dissolve_degenerate(bm, dist=1e-4, edges=bm.edges[:]); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.ensure_lookup_table(); bm.verts.index_update()
    V = np.array([v.co[:] for v in bm.verts]); F = np.array([[v.index for v in k.verts] for k in bm.faces]); bm.free()
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ar = np.linalg.norm(fn, axis=1); k = ar > 1e-10; F, fn = F[k], fn[k] / ar[k][:, None]
    # normals are read a little inside each face, so both sides of an edge keep their own; corners that agree are averaged
    c = V[F].mean(1)[:, None] - V[F]; ln = np.linalg.norm(c, axis=2, keepdims=True); X = V[F] + c / (ln + 1e-12) * np.minimum(1.8 * h, ln * .5); N = grad(settle(X.reshape(-1, 3), 1)).reshape(-1, 3, 3); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-12
    if (np.sum(fn * N.mean(1), 1) < 0).mean() > .5: F, fn, N = F[:, ::-1], -fn, N[:, ::-1]
    bad = np.einsum('ijk,ik->ij', N, fn) < math.cos(math.radians(hard)); N = np.where(bad[..., None], fn[:, None], N).reshape(-1, 3); own = F.ravel(); order = np.argsort(own, kind='stable'); mid = np.abs(V[:, 2]) < 1e-6; at = np.r_[0, np.flatnonzero(np.diff(own[order])) + 1, len(order)]
    wt = np.repeat(ar[k], 3) ** .5; out = N.copy(); cs = math.cos(math.radians(24))
    for i, j in zip(at, at[1:]):
        g_ = order[i:j]; left = list(g_[np.argsort(-wt[g_])])
        while left: q = np.array(left); m_ = N[q] @ N[q[0]] > cs; r_ = q[m_]; n_ = (N[r_] * wt[r_, None]).sum(0); n_[2] *= not (half and mid[own[r_[0]]] and abs(n_[2]) < .5 * np.linalg.norm(n_)); out[r_] = n_ / (np.linalg.norm(n_) + 1e-12); left = list(q[~m_])
    p = Part(V, F, out.reshape(-1, 3, 3), mat)
    if half: q = p.moved(MZ); p = Part(np.r_[p.V, q.V], np.r_[p.F, q.F + len(p.V)], np.r_[p.N, q.N], mat)
    return p


def smooth_part(V, F, mat, angle=38):
    """Plain mesh with normals smoothed across edges flatter than the angle."""
    V, F = np.asarray(V, float), np.asarray(F, int); key = np.unique(np.round(V, 6), axis=0, return_inverse=True)[1].ravel(); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); k = np.linalg.norm(fn, axis=1) > 1e-10; F, fn = F[k], fn[k]
    ar = np.linalg.norm(fn, axis=1); un = fn / ar[:, None]; ring = {}
    for i, t in enumerate(F):
        for v in t: ring.setdefault(key[v], []).append(i)
    N = np.zeros((len(F), 3, 3)); c = math.cos(math.radians(angle))
    for i, t in enumerate(F):
        for j, v in enumerate(t): r = np.array(ring[key[v]]); r = r[un[r] @ un[i] > c]; n = fn[r].sum(0); N[i, j] = n / np.linalg.norm(n)
    return Part(V, F, N, mat)


def grid_part(P, mat, angle=38, flip=False):
    P = np.asarray(P, float); m, n, _ = P.shape; i = np.arange((m - 1) * n).reshape(m - 1, n)[:, :-1].ravel(); a, b, c, d = i, i + 1, i + n + 1, i + n; F = np.r_[np.c_[a, b, c], np.c_[a, c, d]]; return smooth_part(P.reshape(-1, 3), F[:, ::-1] if flip else F, mat, angle)


AX = {'x': lambda h, u, v: (h, u, v), 'y': lambda h, u, v: (v, h, u), 'z': lambda h, u, v: (u, v, h)}


def lathe(prof, mat, n=16, axis='z', c=(0, 0, 0), angle=38, a0=0., a1=TAU):
    """Turned part: profile [(along the axis, radius), ...], outside with rising height."""
    t = np.linspace(a0, a1, n + 1); return grid_part([np.stack(AX[axis](np.full(n + 1, h), r * np.cos(t), r * np.sin(t)), 1) + c for h, r in prof], mat, angle)


def disc(r, h, mat, n=14, axis='z', c=(0, 0, 0), bev=.012):
    """Short cylinder with bevelled edges, centred on c."""
    b = min(bev, h * .4, r * .4); return lathe([(-h / 2, 0), (-h / 2, r - b), (-h / 2 + b, r), (h / 2 - b, r), (h / 2, r - b), (h / 2, 0)], mat, n, axis, c)


def rbox(c, size, r, mat, seg=1, M=np.eye(3), taper=None):
    """Box with full sizes and rounded edges. taper: function applied to the points before turning."""
    a = np.array(size, float) / 2; r = min(r, a.min() * .98); q = a - r; V, F = [], []; off = 0
    t = np.concatenate([[-1 - math.tan(PI / 4 * (seg - k) / seg) for k in range(seg + 1)], [1 + math.tan(PI / 4 * k / seg) for k in range(seg + 1)]])      # below -1 and above 1 lies the rounding
    for ax in range(3):
        for sg in (-1, 1):
            u, v = np.meshgrid(t, t, indexing='ij'); co = [None] * 3; b, d = (ax + 1) % 3, (ax + 2) % 3; e = lambda w, i: np.sign(w) * q[i] + np.sign(w) * (np.abs(w) - 1) * r
            co[ax] = np.full(u.shape, sg * a[ax]); co[b], co[d] = e(u, b), e(v, d); p = np.stack(co, -1).reshape(-1, 3); core = np.clip(p, -q, q); w = p - core; p = core + r * w / (np.linalg.norm(w, axis=1)[:, None] + 1e-12)
            n = len(t); i = np.arange((n - 1) * n).reshape(n - 1, n)[:, :-1].ravel(); f = np.r_[np.c_[i, i + n, i + n + 1], np.c_[i, i + n + 1, i + 1]]; F.append((f if sg > 0 else f[:, ::-1]) + off); V.append(p); off += len(p)
    V = np.concatenate(V); V = taper(V) if taper else V; return smooth_part(V @ np.asarray(M).T + np.array(c, float), np.concatenate(F), mat, 60)


def tube(path, r, mat, n=8, closed=False, round_=None, caps=True):
    """Round bar along points; corners are rounded with radius round_."""
    P = np.array(path, float)
    if round_:
        out = [P[0]]
        for a, q, b in zip(P, P[1:], P[2:]):
            u, v = a - q, b - q; lu, lv = np.linalg.norm(u), np.linalg.norm(v); c = min(round_, lu * .48, lv * .48); A, B = q + u / lu * c, q + v / lv * c; out += [(1 - t) ** 2 * A + 2 * t * (1 - t) * q + t * t * B for t in np.linspace(0, 1, 4)]
        P = np.array(out + [P[-1]])
    if closed: P = np.r_[P, P[:1]]
    T = np.gradient(P, axis=0)
    if closed: T[0] = T[-1] = P[1] - P[-2]
    T /= np.linalg.norm(T, axis=1)[:, None]; a = np.cross(T[0], [0, 1, 0] if abs(T[0][1]) < .9 else [1, 0, 0]); g = np.linspace(0, TAU, n + 1); rows = []; R = np.full(len(P), r) if np.isscalar(r) else np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(r)), r)
    for p, t, k in zip(P, T, R): a = a - t * a.dot(t); a /= np.linalg.norm(a); b = np.cross(t, a); rows.append(p + k * (np.outer(np.cos(g), a) + np.outer(np.sin(g), b)))
    if caps and not closed: rows = [np.tile(P[0], (n + 1, 1))] + rows + [np.tile(P[-1], (n + 1, 1))]
    return grid_part(rows, mat, 50)


def ball(c, r, mat, n=16, m=10, sc=(1, 1, 1), lo=-PI / 2, hi=PI / 2):
    t = np.linspace(lo, hi, m + 1); p = lathe([(math.sin(k) * r, max(math.cos(k), 0) * r) for k in t], mat, n, 'y'); return p.moved(np.diag(np.array(sc, float)), c)


def patch(c, r, target, down=(0, -1, 0), up=(1, 0, 0), lift=.007, n=26, rings=4):
    """Round decal over the target parts: points, normals, UVs. It lies on a smooth surface fitted to what is under it, so it bridges
    panel gaps. down: direction of projection, up: where the top of the picture points."""
    from mathutils.bvhtree import BVHTree
    d, u = np.array(down, float), np.array(up, float); right = np.cross(d, u); V = np.concatenate([p.V for p in target]); F = []; off = 0; c = np.array(c, float)
    for p in target: F.append(p.F + off); off += len(p.V)
    tr = BVHTree.FromPolygons(V.tolist(), np.concatenate(F).tolist()); g = np.linspace(-r, r, 17); q = np.array([(x, y) for x in g for y in g if x * x + y * y <= r * r * 1.01]); hits = []
    for x, y in q:
        o = c + right * x + u * y - d * 3; h = tr.ray_cast(o.tolist(), d.tolist())
        if h[0]: hits.append((x, y, 3 - h[3]))      # height above c, against the direction of projection
    H = np.array(hits); B = lambda x, y: np.stack([np.ones_like(x), x, y, x * x, x * y, y * y], -1); A = B(H[:, 0], H[:, 1]); w = np.ones(len(H))
    for _ in range(12): k = np.linalg.lstsq(A * w[:, None], H[:, 2] * w, rcond=None)[0]; e = H[:, 2] - A @ k; w = np.where(e < -.006, .05, 1) / np.maximum(np.abs(e), .004) ** .5      # points down in a gap hardly count
    e = H[:, 2] - A @ k; up_ = np.sort(e)[int(len(e) * .985)] + lift; P, N, U = [], [], []
    for i in range(rings + 1):
        for t in np.linspace(0, TAU, n + 1): x, y = r * i / rings * math.cos(t), r * i / rings * math.sin(t); z = B(np.array(x), np.array(y)) @ k + up_; P.append(c + right * x + u * y - d * z); m = -d - right * (k[1] + 2 * k[3] * x + k[4] * y) - u * (k[2] + k[4] * x + 2 * k[5] * y); N.append(m / np.linalg.norm(m)); U.append((.5 + x / r / 2, .5 + y / r / 2))
    P, N = np.array(P), np.array(N); i = np.arange(rings * (n + 1)).reshape(rings, n + 1)[:, :-1].ravel(); m = n + 1; F = np.r_[np.c_[i, i + m, i + m + 1], np.c_[i, i + m + 1, i + 1]]
    f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); ar = np.linalg.norm(f, axis=1); F = F[ar > 1e-10] if (f @ -d).sum() > 0 else F[ar > 1e-10][:, ::-1]; return P, N, np.array(U), F


# ------------------------------------------------------------------ scene, occlusion, export
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.use_denoising = False; s.world = bpy.data.worlds.new('w'); s.world.light_settings.distance = .8


def obj(name, parts):
    """Blender object (Z up) from parts, with corner normals and a corner colour layer for the occlusion."""
    V = np.concatenate([p.V for p in parts]); F, off = [], 0
    for p in parts: F.append(p.F + off); off += len(p.V)
    F = np.concatenate(F); N = np.concatenate([p.N for p in parts]).reshape(-1, 3); me = bmesh_of(np.c_[V[:, 0], -V[:, 2], V[:, 1]], F); me.name = name; me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.normals_split_custom_set(np.c_[N[:, 0], -N[:, 2], N[:, 1]].tolist())
    names = list(dict.fromkeys(p.mat for p in parts)); [me.materials.append(viewmat(m)) for m in names]; me.polygons.foreach_set('material_index', np.concatenate([np.full(len(p.F), names.index(p.mat), np.int32) for p in parts])); me.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER'); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob


def viewmat(name):
    m = bpy.data.materials.get(name)
    if m: return m
    (c, r, k, coat, paint) = MAT[name]; c = {1: (.85, .20, .16), 2: (.56, .09, .07)}.get(paint, c); m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[v ** 2.2 for v in c], 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = k; b.inputs['Coat Weight'].default_value = coat; m.diffuse_color = (*[v ** 2.2 for v in c], 1); return m


def bake_ao(ob, samples=96):
    s = bpy.context.scene; s.cycles.samples = samples; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; ob.data.color_attributes.active_color = ob.data.color_attributes['ao']
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); a = np.empty(len(ob.data.loops) * 4, np.float32); ob.data.color_attributes['ao'].data.foreach_get('color', a); return a.reshape(-1, 3, 4)[..., 0]


def pack(parts, ao):
    """Welded vertex arrays of a list of parts; triangles that no light reaches are left out."""
    F0 = 0; P, N, C, M, A = [], [], [], [], []; first_part = 0
    for p in parts:
        a = np.maximum(ao[F0:F0 + len(p.F)], p.lit); F0 += len(p.F); keep = a.max(1) > .012; a = np.clip(a[keep], 0, 1) ** .8 * p.ao; f, n = p.F[keep], p.N[keep]; first_part = first_part or len(f); (c, r, m, coat, paint) = MAT[p.mat]
        # one occlusion value per vertex and normal, averaged over its corners
        P.append(p.V[f].reshape(-1, 3)); N.append(n.reshape(-1, 3)); A.append(a.reshape(-1)); C.append(np.tile([*c, paint / 255], (f.size, 1)) if p.C is None else np.c_[p.C[keep].reshape(-1, 3), np.full(f.size, paint / 255)]); M.append(np.tile([r, m, coat], (f.size, 1)))
    P, N, C, M, A = (np.concatenate(k) for k in (P, N, C, M, A)); key = np.c_[np.round(P, 4), np.round(N, 2), np.round(C, 3), np.round(M, 3)]; _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); cnt = np.bincount(inv); ao = np.bincount(inv, A) / cnt
    return dict(pos=P[first], nrm=N[first], col=C[first], mat=np.c_[M[first], ao], idx=inv.reshape(-1, 3), first=first_part)


def write(path, meshes, meta):
    """Binary file: JSON header (length first), then the arrays, all gzipped. The loader is js/carmodels.js."""
    head, blob = dict(meta, meshes={}), bytearray()
    def put(a): o = len(blob); blob.extend(a.tobytes()); blob.extend(b'\0' * (-len(blob) % 4)); return o
    for name, m in meshes.items():
        s = float(np.abs(m['pos']).max()); n = len(m['pos']); ix = m['idx']
        used, first = np.unique(ix.ravel(), return_index=True); order = used[np.argsort(first)]; new = np.zeros(n, int); n = len(order); new[order] = np.arange(n); ix = new[ix]; q = {k: v[order] for k, v in m.items() if k not in ('idx', 'first')}      # in order of use, for the vertex cache
        i16 = lambda a: np.round(a * 32767).astype('<i2'); e = dict(n=n, t=len(ix), s=s, pos=put(np.c_[i16(q['pos'] / s), np.zeros(n, '<i2')]), nrm=put(np.c_[np.round(np.clip(q['nrm'], -1, 1) * 127), np.zeros(n)].astype('i1')))
        if 'uv' in q: e['uv'] = put(np.round(q['uv'] * 65535).astype('<u2'))
        else: e['col'] = put(np.round(np.clip(q['col'], 0, 1) * 255).astype('u1')); e['mat'] = put(np.round(np.clip(q['mat'], 0, 1) * 255).astype('u1'))
        e['wide'] = n > 65535; e.update({'first': m['first']} if 'first' in m else {}); e['idx'] = put(ix.astype('<u4' if e['wide'] else '<u2')); head['meshes'][name] = e
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); data = gzip.compress(struct.pack('<I', len(h)) + h + bytes(blob), 9, mtime=0); open(path, 'wb').write(data); return len(data)
