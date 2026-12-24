"""Room dressing from Tabletop Turbo: copies single models out of its model files into sets for the rooms here.
  python _dev/models/borrow.py <clone of the TabletopTurbo repo> [set ...]
Both games use the same file format (see write() in vh_lib.py). SETS: set -> {table: names, or name=new name, or name*scale}."""
import gzip, json, os, struct, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'models')
SETS = dict(
    toys=dict(toybox='teddy chest dollhouse marblerun spintop trex longneck loco coach micro boardbook slipper cone tree1', dollhouse='horse*3.6 jackbox*1.5 drum*2 globe*3.4'),
    kitchen=dict(butter='mixer bowl whisk pin eggbox flourbag timer cookie1 cookie2 woodspoon lemon lemonhalf rack butter', gingerbread='mug marsh stollen gumdrop house1 cake', breakfast='toast croissant egg salt pepper orange apple banana spoon strawberry knife=bknife', desk='book2=cookbook'),
    bath=dict(bathroom='shampoo bubbly bubblycap soap soapdish brush sponge pouf stackcup slipper0 slipper1 basket laundry roll frog tug foam0 foam1 foam2', watertable='yacht spade bucket seastar', garden='geranium pot can hosta'),
    garage=dict(workshop='hammer_h pliers_h wrench_h driver_v vise drill canshut cantip radio level pbrush_h spray oilcan muffs tapecase sockets glue mug=wmug plane cord strip', vinyl='crate'),
    attic=dict(dollhouse='trunk dummy lampold hatboxes rugroll lean0 lean1 lean2 clock*4.6 broom*4', vinyl='crate recbag', bowling='shoe'),
    xmas=dict(gingerbread='xmastree wreath nutcracker fir sleigh bauble1 bauble2 bauble3 bauble5 house2 church', desk='fanbase fanmotor rotor'),
)


def read(b):
    b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b; n = struct.unpack('<I', b[:4])[0]; return json.loads(b[4:4 + n]), b[4 + n:]


if __name__ == '__main__':
    repo, only = sys.argv[1], sys.argv[2:]
    for name, tables in SETS.items():
        if only and name not in only: continue
        head, blob, tris = dict(set=name, meshes={}), bytearray(), 0
        for table, names in tables.items():
            src, data = read(subprocess.run(['git', '-C', repo, 'show', f'origin/main:models/{table}.props'], capture_output=True, check=True).stdout)
            for n in names.split():
                n, _, k = n.partition('*'); n, _, new = n.partition('='); m = dict(src['meshes'][n]); size = dict(pos=8 * m['n'], nrm=4 * m['n'], col=4 * m['n'], mat=4 * m['n'], idx=3 * m['t'] * (4 if m.get('wide') else 2))
                for a, l in size.items(): o = m[a]; m[a] = len(blob); blob += data[o:o + l]; blob += b'\0' * (-len(blob) % 4)
                m['s'] *= float(k or 1); m.pop('first', None); head['meshes'][new or n] = m; tris += m['t']
        h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); out = gzip.compress(struct.pack('<I', len(h)) + h + bytes(blob), 9, mtime=0)
        open(os.path.join(OUT, name + '.props'), 'wb').write(out); print(f'{name}: {len(head["meshes"])} models, {tris} triangles, {len(out) // 1024} KB')
