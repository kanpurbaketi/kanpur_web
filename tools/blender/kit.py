"""
Shared by the scripted vehicles (build_bus.py, build_truck.py): faces gathered per object with per-face materials and
uvs, written in the game's frame (x to the vehicle's LEFT, y up, z FORWARD, metres; Blender: x, -z, y), and materials.
"""
import bpy, bmesh, math, os
from mathutils import Vector


def B(x, y, z):
    """game frame -> Blender"""
    return Vector((x, -z, y))


def hexcol(h, a=1.0):
    h = h.lstrip('#')
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (*lin, a)


class Build:
    """faces gathered per object, each with its material and uvs"""

    def __init__(self, mats):
        self.mats = mats
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('UVMap')

    def face(self, pts, mat, uvs=None, out=None):
        """a face through game-frame points; `out`: the way it must face (flipped to it)"""
        vs = [B(*p) for p in pts]
        if out is not None:
            n = (vs[1] - vs[0]).cross(vs[2] - vs[0])
            if n.length > 1e-9 and n.dot(B(*out) - B(0, 0, 0)) < 0:
                vs.reverse()
                if uvs:
                    uvs = list(reversed(uvs))
        f = self.bm.faces.new([self.bm.verts.new(v) for v in vs])
        f.material_index = self.mats.index(mat)
        for i, lp in enumerate(f.loops):
            lp[self.uv].uv = uvs[i] if uvs else (0.02, 0.02)
        return f

    def box(self, c, size, mat, rot_y=0.0):
        """an upright box: centre (x, y, z) and size (sx, sy, sz), game frame, turned rot_y about y"""
        cx, cy, cz = c
        sx, sy, sz = size[0] / 2, size[1] / 2, size[2] / 2
        cs, sn = math.cos(rot_y), math.sin(rot_y)
        P = lambda x, y, z: (cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs)
        for axis in range(3):
            for sg in (-1, 1):
                if axis == 0:
                    q = [P(sg * sx, -sy, -sz), P(sg * sx, sy, -sz), P(sg * sx, sy, sz), P(sg * sx, -sy, sz)]
                    o = (sg * cs, 0, -sg * sn)
                elif axis == 1:
                    q = [P(-sx, sg * sy, -sz), P(sx, sg * sy, -sz), P(sx, sg * sy, sz), P(-sx, sg * sy, sz)]
                    o = (0, sg, 0)
                else:
                    q = [P(-sx, -sy, sg * sz), P(sx, -sy, sg * sz), P(sx, sy, sg * sz), P(-sx, sy, sg * sz)]
                    o = (sg * sn, 0, sg * cs)
                self.face(q, mat, out=o)

    def disc(self, c, r, depth, axis, mat, seg=14):
        """a short cylinder (a lamp, a mirror): centre, radius, depth along `axis` ('x' or 'z')"""
        cx, cy, cz = c
        ring = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            ring.append((math.cos(a) * r, math.sin(a) * r))
        for sg in (-1, 1):
            if axis == 'z':
                pts = [(cx + u, cy + v, cz + sg * depth / 2) for u, v in ring]
                self.face(pts, mat, out=(0, 0, sg))
            else:
                pts = [(cx + sg * depth / 2, cy + v, cz + u) for u, v in ring]
                self.face(pts, mat, out=(sg, 0, 0))
        for i in range(seg):
            (u0, v0), (u1, v1) = ring[i], ring[(i + 1) % seg]
            if axis == 'z':
                q = [(cx + u0, cy + v0, cz - depth / 2), (cx + u1, cy + v1, cz - depth / 2), (cx + u1, cy + v1, cz + depth / 2), (cx + u0, cy + v0, cz + depth / 2)]
                o = ((u0 + u1) / 2, (v0 + v1) / 2, 0)
            else:
                q = [(cx - depth / 2, cy + v0, cz + u0), (cx - depth / 2, cy + v1, cz + u1), (cx + depth / 2, cy + v1, cz + u1), (cx + depth / 2, cy + v0, cz + u0)]
                o = (0, (v0 + v1) / 2, (u0 + u1) / 2)
            self.face(q, mat, out=o)

    def object(self, name):
        me = bpy.data.meshes.new(name)
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=1e-5)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(bpy.data.materials[m])
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        for p in me.polygons:
            p.use_smooth = False
        return ob


def material(name, col, rough=0.6, metal=0.0, image=None, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = hexcol(col)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if image:
        tex = m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(image)
        m.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    if alpha < 1:
        bsdf.inputs['Alpha'].default_value = alpha
        try:
            m.blend_method = 'BLEND'
        except Exception:
            pass
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
    return m




def preview(out, name, views, target=(0, 1.4, 0)):
    """renders of the scene from `views`: (tag, game-frame camera position)"""
    sc = bpy.context.scene
    os.makedirs(out, exist_ok=True)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3.5
    sun.rotation_euler = (0.8, 0.2, 0.9)
    sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    sc.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.58, 0.62, 1)
    sc.render.resolution_x, sc.render.resolution_y = 900, 560
    for tag, pos in views:
        cam.location = B(*pos)
        cam.rotation_euler = (B(*target) - B(*pos)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(out, f'{name}_{tag}.png')
        bpy.ops.render.render(write_still=True)
