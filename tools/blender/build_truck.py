"""
The goods truck (public/models/truck.glb), modelled: in place of the photo-built one, whose cab and load body tore up close.

  node tools/blender/truck_livery.mjs                                  # its paint: tools/blender/textures/truck_livery.jpg
  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/build_truck.py -- [--preview DIR]
  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/split_wheels.py -- truck
  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/make_lod.py -- truck 2500

A 5.6 m light truck of the kind every Indian town runs on: a flat-fronted cab over the front wheels (red, its windows
wound down, a board over the windscreen), and a load body of planks behind with painted sides, a tailgate that says
HORN OK PLEASE, rails over it and a tarpaulin rolled at the front. The bench seat, the dashboard and the wheel inside; a
chassis, axles, springs, the tank and battery box, mudflaps under. The wheels are the game's (split_wheels.py marks the
hubs). Frame: the game's, x to the truck's LEFT, y up, z FORWARD, metres; right-hand drive.
"""
import bpy, math, os, sys
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from kit import Build, material, preview as kit_preview  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PREVIEW = argv[argv.index('--preview') + 1] if '--preview' in argv else None
TEX = 2048

# the cab
CZ0, CZ1, CW, CY0, ROOF = 1.12, 2.82, 1.12, 0.62, 2.72
SLANT_Y0, SLANT_Y1, SLANT_Z1 = 1.55, 2.55, 2.62      # the windscreen leans back from y0 (at the cab's front) to y1
# the load body
BZ0, BZ1, BW, DECK, SIDE = -2.8, 1.02, 1.2, 1.12, 2.0
RAIL = 2.9
POSTS = [-2.78, -1.83, -0.88, 0.07, 0.98]
# the wheels (split_wheels.py)
WF, WR, WX, WRAD, ARCH = 1.66, -1.64, 0.92, 0.47, 0.54


def px(u, v):
    return (u / TEX, 1 - v / TEX)


def zf(y):
    """the cab front's z at height y"""
    if y <= SLANT_Y0:
        return CZ1
    return CZ1 - (CZ1 - SLANT_Z1) * min(1.0, (y - SLANT_Y0) / (SLANT_Y1 - SLANT_Y0)) - (0.02 if y > SLANT_Y1 else 0)


def flat(b, loops, place, mat, uvf=None, out=None):
    """a flat panel through 2D loops (the first the outline, the rest holes), placed by `place(a, c) -> (x, y, z)`"""
    pts = [p for lp in loops for p in lp]
    for t in tessellate_polygon([[Vector((a, c, 0)) for a, c in lp] for lp in loops]):
        q = [pts[i] for i in t]
        b.face([place(*p) for p in q], mat, [uvf(*p) for p in q] if uvf else None, out=out)


def rims(b, loop, place_out, place_in, mat):
    """the edge of an opening, from the outer face to the inner, facing into the opening"""
    n = len(loop)
    ca, cc = sum(p[0] for p in loop) / n, sum(p[1] for p in loop) / n
    for i in range(n):
        (a0, c0), (a1, c1) = loop[i], loop[(i + 1) % n]
        po0, po1, pi0, pi1 = place_out(a0, c0), place_out(a1, c1), place_in(a0, c0), place_in(a1, c1)
        mid = Vector(place_out((a0 + a1) / 2, (c0 + c1) / 2))
        cen = Vector(place_out(ca, cc))
        o = cen - mid
        b.face([po0, po1, pi1, pi0], mat, out=(o.x, o.y, o.z))


def arch_pts(zc, steps=14):
    t0 = math.asin((CY0 - WRAD) / ARCH)
    return [(zc + ARCH * math.cos(math.pi - t0 - (math.pi - 2 * t0) * i / steps), WRAD + ARCH * math.sin(math.pi - t0 - (math.pi - 2 * t0) * i / steps))
            for i in range(steps + 1)]


def cab(b, g):
    arch = arch_pts(WF)
    side = [(CZ0, CY0)] + arch + [(CZ1, CY0), (CZ1, SLANT_Y0), (SLANT_Z1, SLANT_Y1), (SLANT_Z1 - 0.02, ROOF), (CZ0, ROOF)]
    win = [(2.42, 1.66), (1.5, 1.66), (1.5, 2.38), (zf(2.38) - 0.08, 2.38), (zf(1.7) - 0.1, 1.7)]   # wound down: no glass
    for sg in (1, -1):
        xo, xi = sg * CW, sg * (CW - 0.04)
        flat(b, [side, win], lambda z, y: (xo, y, z), 'cab', out=(sg, 0, 0))
        flat(b, [side, win], lambda z, y: (xi, y, z), 'inner', out=(-sg, 0, 0))
        rims(b, win, lambda z, y: (xo, y, z), lambda z, y: (xi, y, z), 'trim')
        # under the sills and round the arch: the wheel well, back to its inner wall
        for i in range(len(arch) - 1):
            (z0, y0), (z1, y1) = arch[i], arch[i + 1]
            b.face([(xo, y0, z0), (xo, y1, z1), (sg * 0.7, y1, z1), (sg * 0.7, y0, z0)], 'under', out=(0, WRAD - (y0 + y1) / 2, WF - (z0 + z1) / 2))
        flat(b, [[(z, y) for z, y in [(arch[0][0], CY0)] + arch + [(arch[-1][0], CY0)]]], lambda z, y: (sg * 0.7, y, z), 'under', out=(sg, 0, 0))
        for za, zb in ((CZ0, arch[0][0]), (arch[-1][0], CZ1)):
            b.face([(xo, CY0, za), (xo, CY0, zb), (sg * 0.7, CY0, zb), (sg * 0.7, CY0, za)], 'under', out=(0, -1, 0))
        # the stripes (yellow over white) along the cab's waist, the door's lettering, its shut lines and handle
        for y0, y1, m in ((1.42, 1.5, 'yellow'), (1.52, 1.555, 'white')):
            b.face([(sg * (CW + 0.003), y0, CZ0), (sg * (CW + 0.003), y0, zf(y0)), (sg * (CW + 0.003), y1, zf(y1)), (sg * (CW + 0.003), y1, CZ0)], m, out=(sg, 0, 0))
        z0, z1, y0, y1 = 1.52, 2.44, 1.06, 1.38
        if sg > 0:     # seen from the left, the front is to the viewer's left
            uvs = lambda z, y: px(1024 + (z1 - z) / (z1 - z0) * 1024, 1024 + (y1 - y) / (y1 - y0) * 512)
        else:
            uvs = lambda z, y: px(1024 + (z - z0) / (z1 - z0) * 1024, 1024 + (y1 - y) / (y1 - y0) * 512)
        q = [(z0, y0), (z1, y0), (z1, y1), (z0, y1)]
        b.face([(sg * (CW + 0.004), y, z) for z, y in q], 'body', [uvs(z, y) for z, y in q], out=(sg, 0, 0))
        for zl in (1.45, 2.5):
            b.box((sg * (CW + 0.004), 1.72, zl if zl < 2 else min(zl, zf(1.72) - 0.05)), (0.006, 1.4, 0.012), 'trim')
        b.box((sg * (CW + 0.012), 1.6, 1.62), (0.03, 0.04, 0.16), 'chrome')
        # the step, the mirror on its arm
        b.box((sg * (CW - 0.12), 0.5, 2.5), (0.28, 0.04, 0.34), 'trim')
        b.box((sg * (CW + 0.16), 2.28, 2.56), (0.34, 0.035, 0.035), 'trim')
        b.box((sg * (CW + 0.33), 2.02, 2.58), (0.05, 0.44, 0.22), 'trim')
        b.box((sg * (CW + 0.3), 2.02, 2.58), (0.012, 0.4, 0.18), 'chrome')
    # the front: below the windscreen, upright; the windscreen in its leaning panel; the roof
    flat(b, [[(-CW, CY0), (CW, CY0), (CW, SLANT_Y0), (-CW, SLANT_Y0)]], lambda x, y: (x, y, CZ1), 'cab', out=(0, 0, 1))
    hole_l = [(0.04, 1.64), (1.0, 1.64), (0.98, 2.46), (0.04, 2.46)]
    hole_r = [(-1.0, 1.64), (-0.04, 1.64), (-0.04, 2.46), (-0.98, 2.46)]
    up = [(-CW, SLANT_Y0), (CW, SLANT_Y0), (CW, SLANT_Y1), (CW, ROOF), (-CW, ROOF), (-CW, SLANT_Y1)]
    lean = SLANT_Y1 - SLANT_Y0, CZ1 - SLANT_Z1
    out = (0, lean[1], lean[0])
    flat(b, [up, hole_l, hole_r], lambda x, y: (x, y, zf(y)), 'cab', out=out)
    flat(b, [up, hole_l, hole_r], lambda x, y: (x, y, zf(y) - 0.04), 'inner', out=(0, -out[1], -out[2]))
    for h in (hole_l, hole_r):
        rims(b, h, lambda x, y: (x, y, zf(y)), lambda x, y: (x, y, zf(y) - 0.04), 'trim')
        g.face([(x, y, zf(y) - 0.012) for x, y in h], 'glass', out=out)
    flat(b, [[(-CW, CZ0), (CW, CZ0), (CW, SLANT_Z1 - 0.02), (-CW, SLANT_Z1 - 0.02)]], lambda x, z: (x, ROOF, z), 'cab', out=(0, 1, 0))
    flat(b, [[(-CW, CZ0), (CW, CZ0), (CW, SLANT_Z1 - 0.06), (-CW, SLANT_Z1 - 0.06)]], lambda x, z: (x, ROOF - 0.04, z), 'inner', out=(0, -1, 0))
    b.box((0, ROOF + 0.015, (CZ0 + SLANT_Z1) / 2), (2 * CW + 0.04, 0.03, SLANT_Z1 - CZ0 + 0.02), 'trim')     # the drip rail round the roof
    # the back of the cab, its little window
    back = [(-CW, CY0), (CW, CY0), (CW, ROOF), (-CW, ROOF)]
    bw = [(-0.42, 1.96), (0.42, 1.96), (0.42, 2.36), (-0.42, 2.36)]
    flat(b, [back, bw], lambda x, y: (x, y, CZ0), 'cab', out=(0, 0, -1))
    flat(b, [back, bw], lambda x, y: (x, y, CZ0 + 0.04), 'inner', out=(0, 0, 1))
    rims(b, bw, lambda x, y: (x, y, CZ0), lambda x, y: (x, y, CZ0 + 0.04), 'trim')
    g.face([(x, y, CZ0 + 0.02) for x, y in bw], 'glass', out=(0, 0, -1))
    # under: the floor of the cab between the wells, and the cab floor inside
    b.face([(-0.7, CY0, CZ0), (0.7, CY0, CZ0), (0.7, CY0, CZ1), (-0.7, CY0, CZ1)], 'under', out=(0, -1, 0))
    b.face([(-CW + 0.04, 1.05, CZ0 + 0.04), (CW - 0.04, 1.05, CZ0 + 0.04), (CW - 0.04, 1.05, CZ1 - 0.04), (-CW + 0.04, 1.05, CZ1 - 0.04)], 'floor', out=(0, 1, 0))
    for sg in (1, -1):      # the floor of the cab, between it and the arch, closed down to the sill
        b.face([(sg * (CW - 0.04), CY0, CZ0), (sg * (CW - 0.04), 1.05, CZ0), (sg * (CW - 0.04), 1.05, CZ1), (sg * (CW - 0.04), CY0, CZ1)], 'inner', out=(-sg, 0, 0))
    # the board over the windscreen (a visor), its lettering
    by0, by1 = 2.5, 2.78
    vz = lambda y: SLANT_Z1 + 0.06 + (y - by0) * 0.25
    q = [(-1.1, by0), (1.1, by0), (1.1, by1), (-1.1, by1)]
    b.face([(x, y, vz(y)) for x, y in q], 'body', [px((x + 1.1) / 2.2 * 1024, 1536 + (by1 - y) / (by1 - by0) * 168) for x, y in q], out=(0, -0.25, 1))
    b.face([(x, y, vz(y) - 0.02) for x, y in q], 'trim', out=(0, 0.25, -1))
    for sg in (1, -1):
        b.box((sg * 0.9, (ROOF + by0) / 2 + 0.03, SLANT_Z1 + 0.02), (0.04, 0.2, 0.1), 'trim')
    # the front's fittings: bumper, lamps, the grille, wipers
    b.box((0, 0.52, CZ1 + 0.07), (2.32, 0.24, 0.14), 'bumper')
    for sx in (1, -1):
        b.disc((sx * 0.82, 0.92, CZ1 + 0.015), 0.14, 0.03, 'z', 'chrome', 16)
        b.disc((sx * 0.82, 0.92, CZ1 + 0.03), 0.115, 0.02, 'z', 'lamp_head', 16)
        b.box((sx * 0.82, 1.15, CZ1 + 0.015), (0.18, 0.08, 0.03), 'lamp_amber')
        b.box((sx * 0.5, 1.7, zf(1.7) + 0.03), (0.6, 0.025, 0.02), 'trim')
    b.box((0, 1.08, CZ1 + 0.01), (1.12, 0.6, 0.02), 'trim')
    for k in range(6):
        b.box((0, 0.84 + k * 0.095, CZ1 + 0.025), (1.06, 0.03, 0.02), 'grille')
    b.box((0, 1.47, CZ1 + 0.01), (0.5, 0.08, 0.02), 'chrome')


def interior(b):
    b.box((0, 1.46, 1.85), (1.9, 0.12, 0.46), 'seat')                      # the bench
    b.box((0, 1.86, 1.58), (1.9, 0.7, 0.1), 'seat')
    b.box((0.1, 1.25, 2.35), (0.62, 0.4, 0.7), 'inner')                     # the engine's cover between the seats
    b.box((0, 1.6, 2.66), (2.1, 0.26, 0.3), 'trim')                          # the dashboard
    b.disc((-0.55, 1.95, 2.42), 0.22, 0.03, 'z', 'trim', 16)                 # the wheel, its column
    b.box((-0.55, 1.75, 2.52), (0.06, 0.4, 0.06), 'trim')
    b.box((-0.2, 1.3, 2.2), (0.03, 0.4, 0.03), 'chrome')                     # the gear lever


def body(b):
    # the deck, its underside, the cross-members under it
    b.face([(-BW, DECK, BZ0), (BW, DECK, BZ0), (BW, DECK, BZ1), (-BW, DECK, BZ1)], 'wood', out=(0, 1, 0))
    b.face([(-BW, 1.0, BZ0), (BW, 1.0, BZ0), (BW, 1.0, BZ1), (-BW, 1.0, BZ1)], 'under', out=(0, -1, 0))
    z = BZ0 + 0.2
    while z < BZ1:
        b.box((0, 0.94, z), (2 * BW - 0.1, 0.12, 0.08), 'under')
        z += 0.55
    # the sides: painted outside, bare planks inside, a capping along the top
    for sg in (1, -1):
        left = sg > 0
        def uv(z, y, left=left):
            u = (BZ1 - z) / (BZ1 - BZ0) if left else (z - BZ0) / (BZ1 - BZ0)
            return px(u * 2048, (0 if left else 512) + (SIDE - y) / (SIDE - 1.0) * 512)
        q = [(BZ0, 1.0), (BZ1, 1.0), (BZ1, SIDE), (BZ0, SIDE)]
        b.face([(sg * BW, y, z) for z, y in q], 'body', [uv(z, y) for z, y in q], out=(sg, 0, 0))
        b.face([(sg * (BW - 0.04), y, z) for z, y in [(BZ0, DECK), (BZ1, DECK), (BZ1, SIDE), (BZ0, SIDE)]], 'wood', out=(-sg, 0, 0))
        b.box((sg * (BW - 0.02), SIDE + 0.015, (BZ0 + BZ1) / 2), (0.06, 0.03, BZ1 - BZ0), 'yellow')
        # the rails: posts, a rail along the top and halfway, hoops across
        for zp in POSTS:
            b.box((sg * (BW - 0.01), (SIDE + RAIL) / 2, zp), (0.05, RAIL - SIDE, 0.05), 'rail')
        for yr in (RAIL, (SIDE + RAIL) / 2):
            b.box((sg * (BW - 0.01), yr, (POSTS[0] + POSTS[-1]) / 2), (0.05, 0.05, POSTS[-1] - POSTS[0]), 'rail')
        # the rope hooks along the deck's edge
        for zh in (-2.3, -1.35, -0.4, 0.55):
            b.box((sg * (BW + 0.02), 1.05, zh), (0.03, 0.06, 0.06), 'trim')
    for zp in POSTS:
        b.box((0, RAIL, zp), (2 * BW - 0.02, 0.05, 0.05), 'rail')
    # the headboard, up over the cab's roof, and the tarpaulin rolled along its top
    hb = [(-BW, 1.0), (BW, 1.0), (BW, RAIL - 0.1), (-BW, RAIL - 0.1)]
    flat(b, [hb], lambda x, y: (x, y, BZ1), 'boardpaint', out=(0, 0, 1))
    flat(b, [hb], lambda x, y: (x, y, BZ1 - 0.04), 'wood', out=(0, 0, -1))
    b.box((0, RAIL - 0.1 + 0.015, BZ1 - 0.02), (2 * BW, 0.03, 0.06), 'yellow')
    b.disc((0, RAIL + 0.06, BZ1 - 0.22), 0.13, 2 * BW - 0.1, 'x', 'tarp', 12)
    # the tailgate
    q = [(BW, 1.0), (-BW, 1.0), (-BW, SIDE), (BW, SIDE)]
    b.face([(x, y, BZ0) for x, y in q], 'body', [px((BW - x) / (2 * BW) * 1024, 1024 + (SIDE - y) / (SIDE - 1.0) * 512) for x, y in q], out=(0, 0, -1))
    b.face([(x, y, BZ0 + 0.04) for x, y in [(BW, DECK), (-BW, DECK), (-BW, SIDE), (BW, SIDE)]], 'wood', out=(0, 0, 1))
    b.box((0, SIDE + 0.015, BZ0 + 0.02), (2 * BW, 0.03, 0.06), 'yellow')
    for sx in (1, -1):
        b.box((sx * 0.75, 1.5, BZ0 - 0.02), (0.06, 0.06, 0.04), 'chrome')    # its latches


def chassis(b):
    for sx in (1, -1):
        b.box((sx * 0.45, 0.7, -0.05), (0.1, 0.2, 5.5), 'under')
        for za in (WF, WR):
            b.box((sx * 0.72, WRAD + 0.17, za), (0.08, 0.06, 1.1), 'under')     # leaf springs
    for za in (WF, WR):
        b.box((0, WRAD, za), (2 * WX - 0.25, 0.1, 0.1), 'under')
    b.box((0, WRAD, WR), (0.36, 0.3, 0.3), 'under')                               # the differential
    b.box((0, 0.68, -0.2), (0.12, 0.12, 2.9), 'under')                            # the propeller shaft
    b.box((-0.86, 0.72, 0.35), (0.34, 0.36, 0.8), 'tank')                         # the diesel tank (the right side)
    b.box((0.86, 0.72, 0.4), (0.32, 0.3, 0.45), 'trim')                           # the battery box
    b.box((0.75, 0.62, -0.2), (0.1, 0.1, 1.2), 'chrome')                          # the silencer
    # behind: the under-run bar, the lamps on their brackets, the mudflaps
    b.box((0, 0.58, BZ0 + 0.04), (2.0, 0.12, 0.1), 'bumper')
    for sx in (1, -1):
        b.box((sx * 0.97, 0.84, BZ0 - 0.0), (0.3, 0.22, 0.06), 'trim')
        b.box((sx * 0.97, 0.84, BZ0 - 0.035), (0.2, 0.14, 0.02), 'lamp_tail')
        b.box((sx * 0.97, 0.7, BZ0 - 0.035), (0.2, 0.05, 0.02), 'lamp_amber')
        q = [(-0.19, 0.3), (0.19, 0.3), (0.19, 0.95), (-0.19, 0.95)]
        zq = WR - 0.62
        uvq = lambda a, y: px(1024 + (0.19 - a) / 0.38 * 256, 1536 + (0.95 - y) / 0.65 * 384)
        b.face([(sx * WX + a, y, zq) for a, y in q], 'body', [uvq(a, y) for a, y in q], out=(0, 0, -1))
        b.face([(sx * WX + a, y, zq + 0.01) for a, y in q], 'mudflap', out=(0, 0, 1))
        # the rear mudguards, over the wheels, under the deck
        b.box((sx * WX, 0.98, WR), (0.36, 0.03, 1.1), 'mudflap')


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex = os.path.join(HERE, 'textures', 'truck_livery.jpg')
    material('body', '#ffffff', 0.6, 0.0, tex)
    material('cab', '#b3261c', 0.5, 0.05)
    material('inner', '#8f8a80', 0.85)
    material('floor', '#2b2926', 0.9)
    material('seat', '#5b3a29', 0.65)
    material('trim', '#161616', 0.6)
    material('chrome', '#b6b6b4', 0.32, 0.85)
    material('under', '#1c1b1a', 0.9)
    material('wood', '#7a5a3a', 0.85)
    material('rail', '#b8321f', 0.55)
    material('yellow', '#d9a826', 0.55)
    material('white', '#e2ddd0', 0.55)
    material('boardpaint', '#2a6f86', 0.6)
    material('bumper', '#2a2a2a', 0.6, 0.2)
    material('grille', '#6e706f', 0.45, 0.6)
    material('tank', '#6f7275', 0.5, 0.5)
    material('tarp', '#4a5d6e', 0.9)
    material('mudflap', '#121212', 0.85)
    material('glass', '#8ea2ab', 0.08, 0.0, None, 0.28)
    material('lamp_head', '#efede4', 0.15)
    material('lamp_tail', '#a5170f', 0.25)
    material('lamp_amber', '#d9821c', 0.25)
    b = Build(['body', 'cab', 'inner', 'floor', 'seat', 'trim', 'chrome', 'under', 'wood', 'rail', 'yellow', 'white', 'boardpaint',
               'bumper', 'grille', 'tank', 'tarp', 'mudflap', 'lamp_head', 'lamp_tail', 'lamp_amber'])
    g = Build(['glass'])
    cab(b, g)
    interior(b)
    body(b)
    chassis(b)
    ob = b.object('truck')
    gl = g.object('truck_glass')
    out = os.path.join(ROOT, 'public', 'models', 'truck.glb')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format='JPEG',
                              export_jpeg_quality=88, export_apply=True, export_extras=True)
    print('TRUCK', len(ob.data.polygons), 'faces,', len(gl.data.polygons), 'glass ->', out)
    if PREVIEW:
        kit_preview(PREVIEW, 'truck', (('front', (4.5, 2.2, 7.5)), ('rear', (-4, 2.4, -7.5)), ('left', (7, 2, 0.5)), ('right', (-7, 2.0, 1.5))))


build()
