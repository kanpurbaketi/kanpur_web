"""
The city buses (public/models/bus.glb, bus_green.glb), modelled: in place of the photo-built ones, whose torn surfaces
and smeared paint showed up close.

  node tools/blender/bus_livery.mjs                                   # their paint: tools/blender/textures/<name>_livery.jpg
  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/build_bus.py -- bus bus_green [--preview DIR]
  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/split_wheels.py -- bus bus_green
  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/make_lod.py -- bus 2500   (and bus_green)

The layout (tools/blender/bus_spec.json, shared with the paint): a 9.6 m front-engined city bus, the doors on the left,
a shell of panels with its windows and doors open through it (people show at the windows; half the windows slid open),
a crowned roof, seats down both sides, the driver's seat and dashboard on the right, rails; bumpers, lamps (lamp_*
materials glow at night), mirrors. Its body carries the painted livery (one texture); the wheels are the game's own
(split_wheels.py marks the hubs).
Frame: the game's, x to the bus's LEFT, y up, z FORWARD, metres (Blender: x, -z, y).
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector, Matrix
from mathutils.geometry import tessellate_polygon

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import B, hexcol, Build, material, preview as kit_preview  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index('--') + 1:]
PREVIEW = argv[argv.index('--preview') + 1] if '--preview' in argv else None
NAMES = [a for i, a in enumerate(argv) if not a.startswith('--') and (i == 0 or argv[i - 1] != '--preview')]
S = json.load(open(os.path.join(HERE, 'bus_spec.json')))
L, W = S['L'], S['W']
HL, HW = L / 2, W / 2
SKIRT, EAVE, CROWN, FLOOR = S['skirt'], S['eave'], S['crown'], S['floor']
T = S['tex']
SHELL = 0.04
Y0, Y1 = 0.3, 3.0


# ---------------------------------------------------------------- the body's paint: where a point falls on the sheet
def uv_side(left, z, y):
    u = (HL - z) / L if left else (z + HL) / L
    top = 0 if left else T['side']
    v = top + (1 - (y - Y0) / (Y1 - Y0)) * T['side']
    return (u, 1 - v / T['h'])


def uv_end(back, x, y):
    u = ((HW - x) / W * 0.5 + 0.5) if back else (x + HW) / W * 0.5
    v = 2 * T['side'] + (1 - (y - Y0) / (Y1 - Y0)) * T['end']
    return (u, 1 - v / T['h'])


# ---------------------------------------------------------------- the shell
def side_outline():
    """a side's edge, as (z, y) going round: the skirt with the wheel arches cut up into it, the back, the eave, the front"""
    pts = [(HL, SKIRT)]
    a, hy = S['wheel']['arch'], S['wheel']['r']
    for zc in (S['wheel']['front'], S['wheel']['rear']):
        pts.append((zc + a, SKIRT))
        for i in range(13):
            t = math.pi * i / 12
            pts.append((zc + a * math.cos(t), hy + a * math.sin(t)))
        pts.append((zc - a, SKIRT))
    pts += [(-HL, SKIRT), (-HL, EAVE), (HL, EAVE)]
    return pts


def holes_of(side):
    out = []
    y0, y1 = S['band']
    for z0, z1 in side['windows']:
        out.append(('win', [(z1, y0), (z0, y0), (z0, y1), (z1, y1)]))
    for z0, z1 in side['doors']:
        out.append(('door', [(z1, SKIRT + 0.14), (z0, SKIRT + 0.14), (z0, 2.55), (z1, 2.55)]))
    return out


def wall(b, left, side, body, inner, trim, under):
    """one side: the panel with its openings, its inner face, and the rims through it"""
    sg = 1 if left else -1
    xo, xi = sg * HW, sg * (HW - SHELL)
    outline = side_outline()
    holes = holes_of(side)
    loops = [outline] + [h for _, h in holes]
    flat = [p for lp in loops for p in lp]
    tris = tessellate_polygon([[Vector((z, y, 0)) for z, y in lp] for lp in loops])
    for t in tris:
        pz = [flat[i] for i in t]
        b.face([(xo, y, z) for z, y in pz], body, [uv_side(left, z, y) for z, y in pz], out=(sg, 0, 0))
        b.face([(xi, y, z) for z, y in pz], inner, out=(-sg, 0, 0))
    # rims: round each opening (black rubber), and under the skirt and round the arches (the wheel wells, deeper)
    for kind, lp in holes:
        n = len(lp)
        cz = sum(p[0] for p in lp) / n
        cy = sum(p[1] for p in lp) / n
        for i in range(n):
            (z0, y0), (z1, y1) = lp[i], lp[(i + 1) % n]
            mz, my = (z0 + z1) / 2, (y0 + y1) / 2
            b.face([(xo, y0, z0), (xo, y1, z1), (xi, y1, z1), (xi, y0, z0)], trim, out=(0, cy - my, cz - mz))
    n = len(outline)
    for i in range(n):
        (z0, y0), (z1, y1) = outline[i], outline[(i + 1) % n]
        if y0 >= EAVE - 1e-6 and y1 >= EAVE - 1e-6:
            continue                                               # the eave: the roof meets it
        arch = y0 > SKIRT + 1e-4 or y1 > SKIRT + 1e-4
        if abs(z0) >= HL - 1e-6 and abs(z1) >= HL - 1e-6:
            continue                                               # the corners: the front and back panels close them
        deep = sg * (HW - 0.38) if arch else xi
        mz, my = (z0 + z1) / 2, (y0 + y1) / 2
        o = (0, -1, 0)
        if arch:
            zc = S['wheel']['front'] if abs(mz - S['wheel']['front']) < 1 else S['wheel']['rear']
            o = (0, S['wheel']['r'] - my, zc - mz)                 # into the arch, toward the hub
        b.face([(xo, y0, z0), (xo, y1, z1), (deep, y1, z1), (deep, y0, z0)], under, out=o)
    # the wheel wells' inner walls
    for zc in (S['wheel']['front'], S['wheel']['rear']):
        a, hy = S['wheel']['arch'], S['wheel']['r']
        pts = [(zc + a, SKIRT)] + [(zc + a * math.cos(math.pi * i / 12), hy + a * math.sin(math.pi * i / 12)) for i in range(13)] + [(zc - a, SKIRT)]
        b.face([(sg * (HW - 0.38), y, z) for z, y in pts], under, out=(sg, 0, 0))


def crown(x):
    return EAVE + (CROWN - EAVE) * (1 - (x / HW) ** 2)


def end_panel(b, back, body, inner, trim, glass_b, glass):
    """the front (or the back): the panel with its windscreen (or rear window), lamps and bumper go on it after"""
    sg = -1 if back else 1
    zo, zi = sg * HL, sg * (HL - SHELL)
    xs = [HW - W * i / 12 for i in range(13)]
    outline = [(-HW, SKIRT - 0.02), (HW, SKIRT - 0.02)] + [(x, crown(x)) for x in xs]
    holes = []
    if back:
        x0, x1, y0, y1 = S['rearWindow']
        holes.append([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
    else:
        x0, x1, y0, y1 = S['windscreen']
        holes.append([(x0, y0), (-0.03, y0), (-0.03, y1), (x0, y1)])
        holes.append([(0.03, y0), (x1, y0), (x1, y1), (0.03, y1)])
    loops = [outline] + holes
    flat = [p for lp in loops for p in lp]
    for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in lp] for lp in loops]):
        px = [flat[i] for i in t]
        b.face([(x, y, zo) for x, y in px], body, [uv_end(back, x, y) for x, y in px], out=(0, 0, sg))
        b.face([(x, y, zi) for x, y in px], inner, out=(0, 0, -sg))
    for lp in holes:
        n = len(lp)
        cx, cy = sum(p[0] for p in lp) / n, sum(p[1] for p in lp) / n
        for i in range(n):
            (x0, y0), (x1, y1) = lp[i], lp[(i + 1) % n]
            b.face([(x0, y0, zo), (x1, y1, zo), (x1, y1, zi), (x0, y0, zi)], trim, out=(cx - (x0 + x1) / 2, cy - (y0 + y1) / 2, 0))
        glass_b.face([(x, y, sg * (HL - 0.015)) for x, y in lp], glass, out=(0, 0, sg))


def roof(b, roofm, inner):
    xs = [HW - W * i / 12 for i in range(13)]
    for i in range(12):
        xa, xb = xs[i], xs[i + 1]
        b.face([(xa, crown(xa), HL), (xb, crown(xb), HL), (xb, crown(xb), -HL), (xa, crown(xa), -HL)], roofm, out=(0, 1, 0))
        ya, yb = crown(xa) - SHELL, crown(xb) - SHELL
        b.face([(xa, ya, HL), (xb, yb, HL), (xb, yb, -HL), (xa, ya, -HL)], inner, out=(0, -1, 0))
    # two roof hatches and a rain gutter along each eave
    for z in (2.2, -1.6):
        b.box((0, crown(0) + 0.04, z), (0.7, 0.09, 0.75), roofm)
    for sg in (1, -1):
        b.box((sg * (HW + 0.015), EAVE - 0.02, 0), (0.04, 0.05, L), 'trim')


def interior(b, name, glass_b):
    """the floor, seats down both sides (clear of the doors), the driver's place, rails"""
    b.face([(HW - SHELL, FLOOR, HL - SHELL), (-HW + SHELL, FLOOR, HL - SHELL), (-HW + SHELL, FLOOR, -HL + SHELL), (HW - SHELL, FLOOR, -HL + SHELL)], 'floor', out=(0, 1, 0))
    b.face([(HW, SKIRT, HL), (-HW, SKIRT, HL), (-HW, SKIRT, -HL), (HW, SKIRT, -HL)], 'under', out=(0, -1, 0))
    doors = S['left']['doors']
    seat = 'seat'
    z = -HL + 0.55
    while z < 2.7:
        for sg in (1, -1):
            if sg > 0 and any(z0 - 0.35 < z < z1 + 0.35 for z0, z1 in doors):
                continue
            x = sg * 0.74
            b.box((x, 1.37, z), (0.86, 0.1, 0.44), seat)
            b.box((x, 1.72, z - 0.24), (0.86, 0.62, 0.07), seat)
            b.box((x, 1.16, z), (0.06, 0.38, 0.06), 'chrome')
            b.box((x, 2.05, z - 0.24), (0.86, 0.04, 0.04), 'chrome')            # the grab bar on the seat back
        z += 0.82
    # the driver: his seat, the engine's hump beside it, the dashboard, the wheel
    b.box((-0.82, 1.38, 3.82), (0.55, 0.1, 0.5), seat)
    b.box((-0.82, 1.75, 3.55), (0.55, 0.7, 0.08), seat)
    b.box((0.1, (FLOOR + 1.3) / 2, 3.95), (0.7, 1.3 - FLOOR, 0.9), 'inner')
    b.box((0, (FLOOR + 1.42) / 2, HL - 0.28), (W - 0.12, 1.42 - FLOOR, 0.45), 'trim')
    b.disc((-0.82, 1.72, 4.38), 0.23, 0.04, 'z', 'trim', 16)
    b.box((-0.82, 1.55, 4.45), (0.07, 0.35, 0.07), 'trim')
    # rails along the ceiling, poles by the doors, a step up at each
    for sg in (1, -1):
        b.box((sg * 0.42, 2.48, -0.6), (0.035, 0.035, L - 1.8), 'chrome')
    for z0, z1 in doors:
        for zp in (z0 + 0.06, z1 - 0.06):
            b.box((HW - 0.12, (FLOOR + 2.55) / 2, zp), (0.035, 2.55 - FLOOR, 0.035), 'chrome')
        b.box((HW - 0.25, (SKIRT + 0.14 + FLOOR) / 2, (z0 + z1) / 2), (0.4, FLOOR - SKIRT - 0.14, z1 - z0 - 0.04), 'floor')


def glazing(glass_b, side, left):
    """the side windows' glass: shut, or half of it slid open (the people at the window show)"""
    sg = 1 if left else -1
    x = sg * (HW - 0.02)
    y0, y1 = S['band']
    for i, (z0, z1) in enumerate(side['windows']):
        h = (i * 7 + (3 if left else 5)) % 10
        if h < 6:                                    # slid open: one pane over the other, half the window open
            zm = (z0 + z1) / 2
            za, zb = (z0, zm) if h % 2 else (zm, z1)
            glass_b.face([(x, y0, za), (x, y0, zb), (x, y1, zb), (x, y1, za)], 'glass', out=(sg, 0, 0))
            glass_b.face([(x - sg * 0.025, y0, za), (x - sg * 0.025, y0, zb), (x - sg * 0.025, y1, zb), (x - sg * 0.025, y1, za)], 'glass', out=(sg, 0, 0))
        else:
            glass_b.face([(x, y0, z0), (x, y0, z1), (x, y1, z1), (x, y1, z0)], 'glass', out=(sg, 0, 0))


def fittings(b):
    """bumpers, lamps, plate lamps, mirrors, wipers, the exhaust, the chassis under it"""
    for sg in (1, -1):
        z = sg * (HL + 0.07)
        b.box((0, 0.52, z), (W + 0.06, 0.28, 0.14), 'trim')
    # headlamps in chrome rings, indicators beside them; tail lamps, a reversing lamp
    for sx in (1, -1):
        b.disc((sx * 0.86, 0.93, HL + 0.025), 0.15, 0.03, 'z', 'chrome')
        b.disc((sx * 0.86, 0.93, HL + 0.045), 0.12, 0.03, 'z', 'lamp_head')
        b.box((sx * 1.12, 0.93, HL + 0.03), (0.14, 0.1, 0.04), 'lamp_amber')
        b.box((sx * 1.0, 0.98, -HL - 0.03), (0.22, 0.26, 0.05), 'lamp_tail')
        b.box((sx * 1.0, 0.8, -HL - 0.03), (0.22, 0.08, 0.05), 'lamp_amber')
        # mirrors on arms out from the front corners
        b.box((sx * (HW + 0.15), 2.32, HL - 0.15), (0.32, 0.04, 0.04), 'trim')
        b.box((sx * (HW + 0.3), 2.12, HL - 0.15), (0.05, 0.42, 0.22), 'trim')
        b.box((sx * 0.5, 1.45, HL + 0.02), (0.6, 0.03, 0.025), 'trim', rot_y=0.0)     # the wipers, parked
    b.box((0, 2.66, HL + 0.012), (2.0, 0.24, 0.02), 'trim')                          # the destination board's glass
    # under it: the chassis rails, the fuel tank, the silencer and its pipe out at the back
    for sx in (1, -1):
        b.box((sx * 0.45, 0.33, 0.2), (0.12, 0.18, L - 1.0), 'under')
    b.box((-0.78, 0.42, 0.6), (0.4, 0.3, 0.75), 'under')
    b.box((-0.55, 0.36, -HL + 0.4), (0.1, 0.1, 0.8), 'under')


def build(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    liv = S['liveries'][name]
    tex = os.path.join(HERE, 'textures', f'{name}_livery.jpg')
    material('body', liv['base'], 0.55, 0.0, tex)
    material('inner', '#9aa4a6', 0.85)
    material('floor', '#2d2b28', 0.9)
    material('seat', '#3a557f' if name == 'bus' else '#7a2c2a', 0.6)
    material('trim', '#151515', 0.6)
    material('chrome', '#b6b6b4', 0.32, 0.85)
    material('under', '#1c1b1a', 0.9)
    material('roof', liv['roof'], 0.8)
    material('glass', '#8ea2ab', 0.08, 0.0, None, 0.28)
    material('lamp_head', '#efede4', 0.15)
    material('lamp_tail', '#a5170f', 0.25)
    material('lamp_amber', '#d9821c', 0.25)
    b = Build(['body', 'inner', 'floor', 'seat', 'trim', 'chrome', 'under', 'roof', 'lamp_head', 'lamp_tail', 'lamp_amber'])
    g = Build(['glass'])
    wall(b, True, S['left'], 'body', 'inner', 'trim', 'under')
    wall(b, False, S['right'], 'body', 'inner', 'trim', 'under')
    end_panel(b, False, 'body', 'inner', 'trim', g, 'glass')
    end_panel(b, True, 'body', 'inner', 'trim', g, 'glass')
    roof(b, 'roof', 'inner')
    interior(b, name, g)
    glazing(g, S['left'], True)
    glazing(g, S['right'], False)
    fittings(b)
    body = b.object(name)
    gl = g.object(name + '_glass')
    out = os.path.join(ROOT, 'public', 'models', name + '.glb')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format='JPEG',
                              export_jpeg_quality=88, export_apply=True, export_extras=True)
    print('BUS', name, len(body.data.polygons), 'faces,', len(gl.data.polygons), 'glass ->', out)
    if PREVIEW:
        preview(name)


def preview(name):
    kit_preview(PREVIEW, name, (('left', (9, 2.2, 7)), ('right', (-9, 2.0, -5)), ('front', (3, 1.8, 11))))


for n in NAMES:
    build(n)
