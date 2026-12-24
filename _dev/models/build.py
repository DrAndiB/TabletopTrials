"""Build one set of models:
  blender --background --factory-startup --python-exit-code 1 --python _dev/models/build.py -- <set> <work folder> [name,name]
Writes models/<set>.props for the game (with names given only pictures and no game file) and <work>/<set>.blend.
A set is a script next to this one with MODELS = {name: function returning parts} and optionally META."""
import importlib, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from shapes import *
a = sys.argv[sys.argv.index('--') + 1:]; name, work = a[0], a[1]; only = a[2].split(',') if len(a) > 2 else None
mod = importlib.import_module(name); meta = dict(getattr(mod, 'META', {})); reset(); bpy.context.scene.world.light_settings.distance = meta.pop('ao', 2.5); gap = meta.pop('gap', 16); res = {}; x = 0; total = 0
for n, fn in mod.MODELS.items():
    if only and n not in only: continue
    t0 = time.time(); parts = fn(); real = [p for p in parts if not getattr(p, 'ghost', False)]; parts = real + [p for p in parts if getattr(p, 'ghost', False)]      # the ghosts last, so their triangles fall off the end
    ob = obj(n, parts)
    for q in bpy.data.objects: q.hide_render = q != ob
    ao = bake_ao(ob); res[n] = pack(real, ao[:sum(len(p.F) for p in real)]); total += len(res[n]['idx'])
    if len(parts) > len(real): bpy.data.objects.remove(ob); ob = obj(n, real)
    print(f"BUILT {n:14}{len(res[n]['idx']):6} triangles {len(res[n]['pos']):6} vertices {time.time() - t0:.0f} s", flush=True)
if not only: print(f"WROTE {name}: {write(os.path.join(HERE, '..', '..', 'models', name + '.props'), res, dict(set=name, **meta)) / 1024:.0f} KB, {total} triangles")
for q in bpy.data.objects: q.hide_render = False; q.location.x = x; x += gap
os.makedirs(work, exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(work, name + '.blend'), compress=True)
