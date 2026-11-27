"""Bake the studio light onto the character (PRE_RENDER hook), export a light-weight glTF.

The posed character is joined into one mesh with a fresh UV atlas; Cycles bakes the diffuse
light of the two lamps, the rim and the walls into it (no glossy, no haze), and the result is
exported with a 2-bone head rig. In the browser it is drawn unlit with that texture, so it
looks like the Cycles frame while the head turns smoothly at full frame rate on any device.
"""
import os, sys, math, bpy, bmesh
from mathutils import Vector

scene = bpy.context.scene
OUT = os.environ["EXPORT"]
RES = int(os.environ.get("BAKE_RES", "4096"))

# volumes only add noise to a surface bake
for o in bpy.data.objects:
    if o.type == "VOLUME" or o.name in ("SetHaze",):
        o.hide_render = True
if scene.world and scene.world.node_tree:
    out = next((n for n in scene.world.node_tree.nodes if n.type == "OUTPUT_WORLD"), None)
    if out and out.inputs["Volume"].links:
        scene.world.node_tree.links.remove(out.inputs["Volume"].links[0])

dg = bpy.context.evaluated_depsgraph_get()
rig = bpy.data.objects["Boy"]
pivot = rig.matrix_world @ rig.pose.bones["head"].head
lo_z, hi_z = pivot.z - float(os.environ.get("NECK_BLEND", "0.05")), pivot.z + 0.035
# the eyes fill the sockets behind the (opaque) lenses; hidden, the empty sockets bake as dark rims
for o in bpy.data.objects:
    if o.name.startswith("Grey Simple"):
        o.hide_render = False
char = [o for o in bpy.data.objects if o.get("hero_char") and o.type == "MESH" and not o.hide_render]
parts = []
for o in char:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=False, depsgraph=dg)
    me.transform(o.matrix_world)
    nb = bpy.data.objects.new("bk_" + o.name, me)
    scene.collection.objects.link(nb)
    parts.append(nb)
    o.hide_render = True          # the baked copy stands in for it from here on
# join into one
for o in bpy.context.selected_objects: o.select_set(False)
for p in parts: p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
body = bpy.context.view_layer.objects.active
body.name = "Hero"
# fresh atlas UV
me = body.data
while me.uv_layers:
    me.uv_layers.remove(me.uv_layers[0])
me.uv_layers.new(name="bake")
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(float(os.environ.get("UV_ANGLE", "80"))), island_margin=0.003, area_weight=0.0, correct_aspect=True, scale_to_bounds=True)
bpy.ops.object.mode_set(mode="OBJECT")
print("faces", len(me.polygons))

# Three bakes, combined without noise: the lamps' DIRECT light (clean: lights are sampled
# directly), the surface colour, and the bounced light reduced to one even ambient colour
# (indirect light is what speckled the shadowed areas: sockets, ears, under the chin).
import numpy as np
def new_img(name):
    return bpy.data.images.new(name, RES, RES, alpha=False, float_buffer=True)
def target(img):
    for m in me.materials:
        if not m or not m.node_tree:
            continue
        n = m.node_tree.nodes.get("BakeTarget")
        if not n:
            n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.name = "BakeTarget"
        n.image = img
        for x in m.node_tree.nodes: x.select = False
        n.select = True
        m.node_tree.nodes.active = n
def px(img):
    a = np.empty(RES * RES * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(-1, 4)

scene.render.engine = "CYCLES"
scene.cycles.use_denoising = False
scene.render.bake.margin = 12
for o in bpy.context.selected_objects: o.select_set(False)
body.select_set(True)
bpy.context.view_layer.objects.active = body

alb = new_img("Albedo"); target(alb)
scene.cycles.samples = 16
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"}, margin=12, use_clear=True)
ind = new_img("Indirect"); target(ind)
scene.cycles.samples = 32
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"INDIRECT"}, margin=12, use_clear=True)
img = new_img("HeroBake"); target(img)
scene.cycles.samples = int(os.environ.get("BAKE_SAMPLES", "128"))
bpy.ops.object.bake(type="COMBINED", pass_filter={"DIRECT", "DIFFUSE", "EMIT"}, margin=12, use_clear=True)
A, I, D = px(alb), px(ind), px(img)
valid = A[:, :3].sum(1) > 0.03
amb = (I[valid, :3].sum(0) / np.maximum(A[valid, :3].sum(0), 1e-6)) * float(os.environ.get("AMB_K", "1.0"))
print("ambient", amb)
out_ = D.copy()
out_[:, :3] = D[:, :3] + A[:, :3] * amb
img.pixels.foreach_set(out_.ravel())
print("baked")

# save through the scene's view transform (AgX, as the frames), so the browser shows it as is
png = OUT.rsplit(".", 1)[0] + "_bake.png"
img.save_render(png, scene=scene)
print("saved", png)
# denoise-ish: a light median to tame bake noise
try:
    from PIL import Image, ImageFilter
except ImportError:
    Image = None

# rig + weights
ad = bpy.data.armatures.new("HeadRig")
arm = bpy.data.objects.new("HeadRig", ad)
scene.collection.objects.link(arm)
for o in bpy.context.selected_objects: o.select_set(False)
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
r = ad.edit_bones.new("root"); r.head = (0, pivot.y, lo_z - 0.4); r.tail = (0, pivot.y, lo_z)
h = ad.edit_bones.new("head"); h.head = pivot; h.tail = pivot + Vector((0, 0, 0.18)); h.parent = r
bpy.ops.object.mode_set(mode="OBJECT")
vr, vh = body.vertex_groups.new(name="root"), body.vertex_groups.new(name="head")
for v in me.vertices:
    t = min(max((v.co.z - lo_z) / (hi_z - lo_z), 0.0), 1.0)
    w = t * t * (3 - 2 * t)
    if w > 0: vh.add([v.index], w, "REPLACE")
    if w < 1: vr.add([v.index], 1 - w, "REPLACE")
mod = body.modifiers.new("Armature", "ARMATURE"); mod.object = arm
body.parent = arm
# one simple material with the baked image, so the exporter writes only what the page uses
bm = bpy.data.materials.new("Baked")
bm.use_nodes = True
tn = bm.node_tree.nodes.new("ShaderNodeTexImage")
tn.image = bpy.data.images.load(png)
bm.node_tree.links.new(tn.outputs["Color"], bm.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
me.materials.clear()
me.materials.append(bm)
cam = scene.camera
for o in bpy.data.objects:
    o.select_set(o in (body, arm, cam))
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_skins=True,
                          export_cameras=True, export_lights=False, export_yup=True, export_animations=False,
                          export_image_format="JPEG", export_jpeg_quality=90)
print("EXPORTED", OUT, "pivot", tuple(round(c, 3) for c in pivot))
sys.exit(0)
