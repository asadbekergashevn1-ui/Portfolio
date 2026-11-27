"""Split the hero into what moves and what does not (PRE_RENDER hook, after clouds_set.py).

MODE3D=export  -> hero3d.glb: the posed character baked to a mesh with a tiny two-bone rig
                  (root + head, so the browser can turn the head towards the cursor), both
                  lamp heads (pivot + yoke + barrel + doors), the camera. Then exit, no render.
MODE3D=plate   -> the background plate: sky, floor, smoke, rail and carriages, lit by the sky
                  and the rim only; character and lamp heads hidden (they are drawn live).
"""
import os, sys, math, bpy
from mathutils import Vector

MODE = os.environ.get("MODE3D", "plate")
scene = bpy.context.scene
lamp_roots = [o for o in bpy.data.objects if o.name in ("KeyPivot", "FillPivot")]
lamp_parts = [c for r in lamp_roots for c in r.children_recursive]

if MODE == "plate":
    keep_lamps = os.environ.get("KEEP_LAMPS") == "1"   # baked-character page: lamps stay in the plate, lit
    for o in bpy.data.objects:
        if o.get("hero_char") or (o in lamp_parts and not keep_lamps):
            o.hide_render = True
    for o in bpy.data.objects:
        if o.type == "LIGHT" and o.name in ("KeyL", "FillL") and not keep_lamps:
            o.data.energy = 0.0           # the live lamps light the live character
    print("plate mode: character and lamp heads hidden")

elif MODE == "export":
    dg = bpy.context.evaluated_depsgraph_get()
    rig = bpy.data.objects["Boy"]
    hb = rig.pose.bones["head"]
    pivot = rig.matrix_world @ hb.head                     # neck top: the head turns about this
    chin = pivot.z
    lo_z, hi_z = chin - float(os.environ.get("NECK_BLEND", "0.05")), chin + 0.035
    char = [o for o in bpy.data.objects if o.get("hero_char") and o.type == "MESH" and not o.hide_render]
    baked = []
    for o in char:
        oe = o.evaluated_get(dg)
        me = bpy.data.meshes.new_from_object(oe, preserve_all_data_layers=False, depsgraph=dg)
        me.transform(o.matrix_world)
        nb = bpy.data.objects.new("char_" + o.name.replace(" ", "_"), me)
        scene.collection.objects.link(nb)
        baked.append(nb)
    # two-bone rig
    ad = bpy.data.armatures.new("HeadRig")
    arm = bpy.data.objects.new("HeadRig", ad)
    scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    for o in bpy.context.selected_objects: o.select_set(False)
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    r = ad.edit_bones.new("root"); r.head = (0, pivot.y, lo_z - 0.4); r.tail = (0, pivot.y, lo_z)
    h = ad.edit_bones.new("head"); h.head = pivot; h.tail = pivot + Vector((0, 0, 0.18)); h.parent = r
    bpy.ops.object.mode_set(mode="OBJECT")
    glasses = os.environ.get("GLASSES_NAMES", "")
    for nb in baked:
        vr, vh = nb.vertex_groups.new(name="root"), nb.vertex_groups.new(name="head")
        for v in nb.data.vertices:
            t = min(max((v.co.z - lo_z) / (hi_z - lo_z), 0.0), 1.0)
            w = t * t * (3 - 2 * t)
            if w > 0: vh.add([v.index], w, "REPLACE")
            if w < 1: vr.add([v.index], 1 - w, "REPLACE")
        m = nb.modifiers.new("Armature", "ARMATURE"); m.object = arm
        nb.parent = arm
    cam = scene.camera
    keep = set(baked) | {arm, cam} | set(lamp_roots) | set(lamp_parts)
    if os.environ.get("LAMPS_ONLY") == "1":          # just the two lamp heads and the camera
        keep = {cam} | set(lamp_roots) | set(lamp_parts)
    keep = {o for o in keep if o.type != "LIGHT"}
    for o in bpy.data.objects:
        o.select_set(o in keep)
    out = os.environ["EXPORT"]
    bpy.ops.export_scene.gltf(filepath=out, export_format=os.environ.get("GLTF_FORMAT", "GLB"), use_selection=True,
                              export_apply=False, export_skins=True, export_cameras=True,
                              export_lights=False, export_yup=True, export_animations=False,
                              export_image_format="WEBP" if os.environ.get("WEBP") else "AUTO")
    print("EXPORTED", out, "pivot", tuple(round(c, 3) for c in pivot), "verts", sum(len(b.data.vertices) for b in baked))
    sys.exit(0)
