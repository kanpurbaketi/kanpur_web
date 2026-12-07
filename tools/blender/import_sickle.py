"""
The sickle (stage 3: the man in the road swings it; Srinivas throws it back) from the user's download
(assets/common_assets/sickle: an OBJ and PBR textures) to public/models/sickle.glb:
scaled to a real one's length (0.42 m, the handle's end to the blade's back), the middle of the grip at the origin, the
handle along z and the blade on toward -z, flat in the xz plane, its edge curving out toward +x; the textures cut to 512 px.

  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/import_sickle.py
"""
import bpy, os, mathutils

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'assets/common_assets/sickle')
OUT = os.path.join(ROOT, 'public/models/sickle.glb')
LENGTH = 0.42

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=os.path.join(SRC, 'source/Sickle.obj'))
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.context.view_layer.objects.active = objs[0]
for o in objs: o.select_set(True)
if len(objs) > 1: bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
vs = [v.co.copy() for v in ob.data.vertices]
lo = mathutils.Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
hi = mathutils.Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
print('SICKLE bounds', lo, hi)
ext = hi - lo
axis = max(range(3), key=lambda i: ext[i])
s = LENGTH / ext[axis]
grip = mathutils.Vector((0, 1.3, 0))           # (the OBJ's handle runs z -7..4.4: Blender's y +7..-4.4)
for v in ob.data.vertices: v.co = (v.co - grip) * s
ob.data.update()

def img(name, size=512, data=False):
    im = bpy.data.images.load(os.path.join(SRC, 'textures', name))
    im.scale(size, size)
    if data: im.colorspace_settings.name = 'Non-Color'
    return im

mat = bpy.data.materials.new('sickle'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
t = nt.nodes.new('ShaderNodeTexImage'); t.image = img('Sickle_Albedo.tga.png'); nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
m = nt.nodes.new('ShaderNodeTexImage'); m.image = img('Sickle_Metallic.tga.png', data=True)
sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(m.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Red'], bsdf.inputs['Metallic'])
bsdf.inputs['Roughness'].default_value = 0.55
n = nt.nodes.new('ShaderNodeTexImage'); n.image = img('Sickle_Normal.tga.png', data=True)
nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
ob.data.materials.clear(); ob.data.materials.append(mat)
ob.name = 'sickle'
print('SICKLE axis', axis, 'scale', s, 'tris', sum(len(p.vertices) - 2 for p in ob.data.polygons))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_image_format='JPEG', export_yup=True)
