"""
Grown-up Ramu (Lallan, stage 2) without his shirt: his texture with the shirt painted out, for the bed scene on the
water tank (plans/11-stage2-lallan.md: the vest texture). The mesh keeps its shape; only the paint changes.

  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/make_vest.py
  -> assets/ramu_adult/ramu_adult_vest.png (full size) and public/models/looks/ramu_adult_vest.jpg (2048, the game's)

The texture is a generated atlas (pieces all over), so the shirt is found on the mesh, face by face:
  shirt   between the hem and the collar (0.455, lighter than the trousers, then 0.53 .. 0.835 of his height: the trousers below, the head above; the arms
          are out at shoulder height in the rest pose), and not his skin or his hair
  then    on the arms, the shoulder caps and the collar: skin (his forearms' own colour); on the body: an off-white vest
          (banyan). Either keeps the old paint's light and shade (its folds), scaled.
The faces are painted in UV space a little larger than they are, so no blue shows at the seams. The stored values are
edited as they are (Non-Color), and the result gets the same lift and the same box-filter down to 2048 as the rig's own
texture (build_ramu_rig.py toned), so the two match in the game.
"""
import os

import bpy
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'assets', 'ramu_adult', 'ramu_adult_rigged.fbx')
OUT_PNG = os.path.join(ROOT, 'assets', 'ramu_adult', 'ramu_adult_vest.png')
OUT_JPG = os.path.join(ROOT, 'public', 'models', 'looks', 'ramu_adult_vest.jpg')
VEST = np.array([0.74, 0.72, 0.66])
Z0, Z1 = 0.53, 0.835
HEM, HEM_L = 0.455, 0.16      # below Z0 down to the shirt's hem: only what is lighter than the trousers
BODY_LIFT = 0.92        # build_ramu_rig.py's
TEX = 2048
GROW = 2.5          # px each face is painted beyond its edges

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=SRC)
ob = next(o for o in bpy.data.objects if o.type == 'MESH')
me = ob.data
img = next(n.image for m in me.materials for n in m.node_tree.nodes if n.type == 'TEX_IMAGE')
img.colorspace_settings.name = 'Non-Color'          # the stored values, as they are
W, H = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)
print('texture', img.name, W, H)

# ---- per vertex: height (0 feet .. 1 top), side (x / height), and how much the arms, shoulders, neck move it
mw = ob.matrix_world
co = np.array([tuple(mw @ v.co) for v in me.vertices])
top = co[:, 2].max()
zn, xn = co[:, 2] / top, co[:, 0] / top
gid = {g.index: g.name.split(':')[-1] for g in ob.vertex_groups}
ARM = ('LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand')
nv = len(me.vertices)
armw, shw, neckw = np.zeros(nv), np.zeros(nv), np.zeros(nv)
for v in me.vertices:
    for g in v.groups:
        n = gid.get(g.group, '')
        if n in ARM or 'Index' in n:
            armw[v.index] += g.weight
        elif n.endswith('Shoulder'):
            shw[v.index] += g.weight
        elif n in ('Neck', 'Head'):
            neckw[v.index] += g.weight

uv = np.zeros(len(me.loops) * 2)
me.uv_layers.active.data.foreach_get('uv', uv)
uv = uv.reshape(-1, 2)


def sample(u, v):
    x = min(W - 1, max(0, int(u * W))); y = min(H - 1, max(0, int(v * H)))
    return px[y, x, :3]


lum = lambda c: 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def skinness(c):
    r, g, b = c
    return min(1, max(0, (r - b - 0.05) / 0.12)) * min(1, max(0, (0.82 - g / max(r, 1e-3)) / 0.08)) * (r > g) * (g > b)

# ---- classify the faces
shirt, skin_cols = [], []
for p in me.polygons:
    ls = list(p.loop_indices)
    vs = list(p.vertices)
    uvs = uv[ls]
    c = np.mean([sample(*t) for t in list(uvs) + [uvs.mean(0)]], axis=0)
    z = zn[vs].mean(); aw = armw[vs].mean()
    L = lum(c)
    sk = skinness(c)
    if aw > 0.6 and sk > 0.5 and L > 0.12:
        skin_cols.append(c)                              # a forearm's skin: the colour for the bare arms
    if (Z0 < z < Z1 and sk < 0.4 and L > 0.07) or (HEM < z <= Z0 and sk < 0.4 and L > HEM_L and aw < 0.3):
        shirt.append((p, c, L))
skin = np.median(np.array(skin_cols), axis=0) if skin_cols else np.array([0.55, 0.38, 0.28])
skin = np.clip(skin * 1.08, 0, 1)                  # the forearms' median is in their shade: the upper arms, a little lighter
meanL = np.mean([s[2] for s in shirt])
print('shirt faces', len(shirt), 'skin', skin, 'mean lum', meanL)


def paint(tri, col, lo=0.7, hi=1.12):
    """fill a UV triangle (pixels), grown by GROW px about its middle"""
    t = tri * [W, H]
    m = t.mean(0)
    d = t - m
    L = np.linalg.norm(d, axis=1, keepdims=True) + 1e-6
    t = m + d * (1 + GROW / L)
    x0, y0 = np.floor(t.min(0)).astype(int)
    x1, y1 = np.ceil(t.max(0)).astype(int)
    x0, y0 = max(x0, 0), max(y0, 0)
    x1, y1 = min(x1, W - 1), min(y1, H - 1)
    if x1 < x0 or y1 < y0:
        return
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    (ax, ay), (bx, by), (cx, cy) = t
    den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(den) < 1e-9:
        return
    w0 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / den
    w1 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / den
    inside = (w0 >= 0) & (w1 >= 0) & (w0 + w1 <= 1)
    region = px[y0:y1 + 1, x0:x1 + 1, :3]
    old = px0[y0:y1 + 1, x0:x1 + 1, :3]
    # keep the light and shade: the old paint's brightness (as it was, not a neighbour's new paint) against the shirt's own
    shade = np.clip((0.299 * old[..., 0] + 0.587 * old[..., 1] + 0.114 * old[..., 2]) / meanL, lo, hi)
    region[inside] = (col[None, :] * shade[inside][:, None])
    px[y0:y1 + 1, x0:x1 + 1, :3] = region


n_skin = n_vest = 0
px0 = px.copy()
for p, c, L in shirt:
    vs = list(p.vertices)
    aw, sw, nw = armw[vs].mean(), shw[vs].mean(), neckw[vs].mean()
    bare = aw > 0.35 or nw > 0.3 or (sw > 0.4 and abs(xn[vs].mean()) > 0.085)
    col = skin if bare else VEST
    n_skin += bare; n_vest += not bare
    ls = list(p.loop_indices)
    tris = [(0, k, k + 1) for k in range(1, len(ls) - 1)]
    for a, b, d in tris:
        paint(uv[[ls[a], ls[b], ls[d]]], col, *((0.88, 1.06) if bare else (0.7, 1.12)))
print('painted: skin', n_skin, 'vest', n_vest)

out = bpy.data.images.new('vest', W, H, alpha=False)
out.colorspace_settings.name = 'Non-Color'
out.pixels.foreach_set(px.ravel())
out.filepath_raw = OUT_PNG
out.file_format = 'PNG'
out.save()
# as the rig's texture: box-filtered down, everything but the skin a little lighter
f = max(1, W // TEX)
small = px.reshape(H // f, f, W // f, f, 4).mean(axis=(1, 3)).reshape(-1, 4)
r, g, b = small[:, 0], small[:, 1], small[:, 2]
sk = np.clip((r - b - 0.05) / 0.12, 0, 1) * np.clip((0.82 - g / np.maximum(r, 1e-3)) / 0.08, 0, 1) * (r > g) * (g > b)
small[:, :3] = np.clip(np.power(small[:, :3], BODY_LIFT) * (1 - sk[:, None]) + small[:, :3] * sk[:, None], 0, 1)
jpg = bpy.data.images.new('vest_small', TEX, TEX, alpha=False)
jpg.colorspace_settings.name = 'Non-Color'
jpg.pixels.foreach_set(small.ravel())
jpg.filepath_raw = OUT_JPG
jpg.file_format = 'JPEG'
bpy.context.scene.render.image_settings.quality = 86
jpg.save()
print('->', OUT_PNG, OUT_JPG)
