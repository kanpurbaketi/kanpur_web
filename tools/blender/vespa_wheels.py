"""
The old scooter's wheels from the Vespa model (assets/common_assets/vespa.zip: "Worn Out Old School Vespa" by
Jakob_Forseth, CC-BY-4.0), in place of the scan's: the scan's wheels are lumps cut out of its mesh (split_wheels.py), half
of a tyre with bits of the mudguard; the Vespa's are modelled, tyre, rim, screws and bolts.

  unzip assets/common_assets/vespa.zip -d <dir>
  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/vespa_wheels.py -- <dir>/scene.gltf [--preview DIR]

Run after split_wheels.py scooter (it needs the wheel_f and wheel_r nodes it makes; run split_wheels again and the
Vespa's wheels are merged back into the body and cut out again, so run this after it every time). Each Vespa wheel is
joined into one mesh, its hub at the origin, scaled to the scooter's wheel (the node's r, and its width a little more
than to scale: the scooter's tyres are fat), its colours baked from the Vespa's 4k texture sets into one 512 px texture.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
argv = sys.argv[sys.argv.index('--') + 1:]
SRC = argv[0]
PREVIEW = argv[argv.index('--preview') + 1] if '--preview' in argv else None
OUT = os.path.join(ROOT, 'public', 'models', 'scooter.glb')
TEX = 1024
GONE = 1.22          # the scan's tyre reaches this far out of the wheel's radius
SIDE = 0.09          # and this far out to either side of its tread (the scan's tyre leans out)


def wheel(root_name, label):
    """the Vespa's wheel under `root_name`, as one mesh in a new object: hub at the origin, axle along x, radius 1"""
    root = bpy.data.objects[root_name]
    obs = [o for o in root.children_recursive if o.type == 'MESH']
    bm = bmesh.new()
    mats = []
    for o in obs:
        me = o.data.copy()
        me.transform(o.matrix_world)
        # the materials, in one list
        remap = []
        for m in me.materials:
            if m not in mats:
                mats.append(m)
            remap.append(mats.index(m))
        for p in me.polygons:
            p.material_index = remap[p.material_index] if remap else 0
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    lo = Vector((min(v.co[i] for v in bm.verts) for i in range(3)))
    hi = Vector((max(v.co[i] for v in bm.verts) for i in range(3)))
    c = (lo + hi) / 2
    r = max(hi.y - lo.y, hi.z - lo.z) / 2
    bmesh.ops.translate(bm, vec=-c, verts=bm.verts)
    bmesh.ops.scale(bm, vec=Vector((1 / r, 1 / r, 1 / r)), verts=bm.verts)
    me = bpy.data.meshes.new('vespa_' + label)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new('vespa_' + label, me)
    ob['wr0'] = (hi.x - lo.x) / r                 # its width, in radii
    bpy.context.scene.collection.objects.link(ob)
    print('VESPA', label, 'faces', len(me.polygons), 'width/r', round((hi.x - lo.x) / r, 3))
    return ob


def bake(ob, label):
    """its own UVs and a TEX px colour texture baked from the Vespa's materials; one plain material using it"""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 4
    sc.cycles.device = 'CPU'
    me = ob.data
    src_uv = me.uv_layers[0]
    src_name = src_uv.name
    new_uv = me.uv_layers.new(name='bake')
    me.uv_layers.active = new_uv
    print('VESPA uv', [u.name for u in me.uv_layers])
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new('vespa_wheel_' + label, TEX, TEX)
    # each source material samples its own texture through the original UVs, bakes into img through the new ones
    for m in me.materials:
        nt = m.node_tree
        for n in nt.nodes:
            if n.type == 'TEX_IMAGE':
                uvn = nt.nodes.new('ShaderNodeUVMap')
                uvn.uv_map = src_name
                nt.links.new(uvn.outputs['UV'], n.inputs['Vector'])
        out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
        bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        em = nt.nodes.new('ShaderNodeEmission')
        base = bsdf.inputs['Base Color']
        if base.links:
            nt.links.new(base.links[0].from_socket, em.inputs['Color'])
        else:
            em.inputs['Color'].default_value = base.default_value
        nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = img
        nt.nodes.active = t
    me.uv_layers.active = me.uv_layers['bake']
    me.uv_layers['bake'].active_render = True
    sc.render.bake.margin = 4
    bpy.ops.object.bake(type='EMIT')
    # the baked texture is the wheel's only one
    mat = bpy.data.materials.new('scooter_wheel')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = img
    nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.6
    bsdf.inputs['Metallic'].default_value = 0.25
    me.materials.clear()
    me.materials.append(mat)
    for p in me.polygons:
        p.material_index = 0
    me.uv_layers.remove(me.uv_layers[src_name])
    img.file_format = 'JPEG'
    img.filepath_raw = os.path.join(bpy.app.tempdir, 'scooter_wheel.jpg')
    img.save()
    img.pack()


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC)
    # the front one, for both (the two are the same wheel): one texture
    f = wheel('F_Wheel_low', 'f')
    bake(f, 'f')
    # fewer faces: 10.8k is a lot for a wheel 43 cm across
    dec = f.modifiers.new('dec', 'DECIMATE')
    dec.ratio = 0.35
    bpy.context.view_layer.objects.active = f
    bpy.ops.object.modifier_apply(modifier='dec')
    print('VESPA wheel faces', len(f.data.polygons))
    rw = bpy.data.objects.new('vespa_r', f.data)
    rw['wr0'] = f['wr0']
    bpy.context.scene.collection.objects.link(rw)
    made = {'f': f, 'r': rw}
    # the Vespa itself goes; its wheels stay
    keep = set(made.values())
    for o in list(bpy.data.objects):
        if o not in keep:
            bpy.data.objects.remove(o, do_unlink=True)
    for ob in keep:
        ob.hide_render = True
    bpy.ops.import_scene.gltf(filepath=OUT)
    others = [o for o in bpy.data.objects if o.type == 'MESH' and o.name in ('scooter', 'wheel_bars')]
    for label, src in made.items():
        node = bpy.data.objects.get('wheel_' + label)
        # what is left of the scan's tyre round it (the bulge past the cut, and bits the bars took as the fork's): gone
        # too, the mudguard and the cowl kept
        for body in (others if node is not None else []):
            hub = body.matrix_world.inverted() @ node.matrix_world.translation
            r, w = node['r'], node['w']
            bm = bmesh.new()
            bm.from_mesh(body.data)
            # (above the hub only what is inside the tyre itself: the mudguard's skirts come down beside it)
            out_to = lambda v: r * (GONE if v.co.z < hub.z + r * 0.45 else 1.04)
            gone = [f for f in bm.faces if all(abs(v.co.x - hub.x) < w / 2 + SIDE and (v.co.y - hub.y) ** 2 + (v.co.z - hub.z) ** 2 < out_to(v) ** 2 for v in f.verts)]
            bmesh.ops.delete(bm, geom=gone, context='FACES')
            bm.to_mesh(body.data)
            bm.free()
            print('VESPA scan tyre faces gone', label, body.name, len(gone))
        if node is None:
            raise SystemExit(f'scooter.glb has no wheel_{label}: run split_wheels.py scooter first')
        r, w = node['r'], node['w']
        me = src.data.copy()
        # radius r; the width to scale x1.35 (the scan's tyres are fat ones), but not past the node's width
        wr = min(w / (src['wr0'] * r), 1.35)
        me.transform(Matrix.Diagonal((r * wr, r, r, 1)))
        me.name = 'wheel_' + label
        if node.type == 'MESH':
            old = node.data
            node.data = me
            bpy.data.meshes.remove(old)
        else:
            ob = bpy.data.objects.new('wheel_' + label, me)
            for k in ('r', 'w', 'steer'):
                ob[k] = node[k]
            ob.matrix_world = node.matrix_world.copy()
            ob.parent = node.parent
            ob.matrix_world = node.matrix_world.copy()
            bpy.context.scene.collection.objects.link(ob)
            bpy.data.objects.remove(node, do_unlink=True)
            node = ob
        node['make'] = 0
        print('VESPA put', label, 'r', round(r, 3), 'w', round(w, 3))
    for ob in made.values():
        bpy.data.objects.remove(ob, do_unlink=True)
    if PREVIEW:
        preview()
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_apply=True, export_animations=False,
                              export_extras=True, export_image_format='AUTO', export_materials='EXPORT')
    print('VESPA exported', round(os.path.getsize(OUT) / 1e3), 'kB')


def preview():
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.world = bpy.data.worlds.new('w')
    sc.world.color = (0.8, 0.8, 0.8)
    sc.render.resolution_x, sc.render.resolution_y = 900, 600
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 4
    sun.rotation_euler = (0.7, 0.2, 0.8)
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens = 50
    for tag, loc, look in (('side', (2.6, -0.1, 0.5), (0, -0.1, 0.4)), ('front', (1.1, -1.9, 0.55), (0, -0.6, 0.25)),
                           ('close', (0.75, -1.05, 0.35), (0, -0.68, 0.22))):
        cam.location = loc
        d = Vector(look) - Vector(loc)
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(PREVIEW, f'vespa_wheels_{tag}.png')
        bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)
    bpy.data.objects.remove(sun, do_unlink=True)


main()
