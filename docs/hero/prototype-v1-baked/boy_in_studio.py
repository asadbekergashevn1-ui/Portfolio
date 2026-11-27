"""Place the downloaded BlenderKit character ("Boy", Fasolka 3D, Royalty Free) in the Hero
studio and render it under the two lamps — an evaluation render, not a final asset.

    bpyenv/bin/python blender/boy_in_studio.py <boy.blend> <out.png>
env: OUTFIT=asis|black, plus the hero_scene.py variables (SAMPLES, RES, SHOT, ...)
"""
import os, sys, math
import bpy
from mathutils import Vector

src, out = sys.argv[-2], sys.argv[-1]
bpy.context.preferences.filepaths.use_scripts_auto_execute = False
bpy.ops.wm.open_mainfile(filepath=src, load_ui=False, use_scripts=False)

# rig widgets are only viewport handles; drop them so they never render
for o in [o for o in bpy.data.objects if o.name.startswith("WGT-")]:
    bpy.data.objects.remove(o, do_unlink=True)
rig = bpy.data.objects["Boy"]

def world_bbox(names):
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for n in names:
        o = bpy.data.objects[n].evaluated_get(dg)
        pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    return Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))), Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))

# ---- pose: arms down beside the body, chin lifted ("looking slightly up")
from mathutils import Quaternion
pb = rig.pose.bones

def tip(name):
    bpy.context.view_layer.update()
    b = pb[name]
    return rig.matrix_world @ b.tail

def try_rotations(bone, axes, angle, score):
    """Rotate `bone` about each local axis by ±angle and keep the one that scores lowest."""
    best = None
    for ax in axes:
        for sgn in (1, -1):
            pb[bone].rotation_mode = "QUATERNION"
            pb[bone].rotation_quaternion = Quaternion(ax, sgn * angle)
            v = score()
            if best is None or v < best[0]:
                best = (v, ax, sgn)
    pb[bone].rotation_quaternion = Quaternion(best[1], best[2] * angle)
    return best

AXES = [Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))]
for side in ("L", "R"):
    pb[f"upper_arm_parent.{side}"]["IK_FK"] = 1.0          # drive the arm with FK
    try_rotations(f"upper_arm_fk.{side}", AXES, math.radians(72), lambda: tip(f"hand_fk.{side}").z)
    # a slight, natural elbow bend: whichever way brings the hand forward (-y)
    try_rotations(f"forearm_fk.{side}", AXES, math.radians(12), lambda: tip(f"hand_fk.{side}").y)
bpy.context.view_layer.update()

def eyes_z():
    bpy.context.view_layer.update()
    lo, hi = world_bbox(["Grey Simple.001", "Grey Simple.002"])
    return (lo + hi).z / 2

base = eyes_z()
# chin up: the rotation that raises the eyes slightly while the face tilts back
try_rotations("head", AXES[:1] + AXES[2:], math.radians(11), lambda: -(eyes_z() - base) + abs(tip("head").x) * 4)
# HEAD_YAW / HEAD_PITCH (degrees): extra turn of the head for the cursor frames. Applied about
# the neck pivot in armature space before the glasses are fitted, so they follow it.
_yaw, _pitch = math.radians(float(os.environ.get("HEAD_YAW", "0"))), math.radians(float(os.environ.get("HEAD_PITCH", "0")))
if _yaw or _pitch:
    from mathutils import Matrix
    bpy.context.view_layer.update()
    h = pb["head"].head.copy()
    R = Matrix.Rotation(_yaw, 4, "Z") @ Matrix.Rotation(_pitch, 4, "X")    # +pitch looks up
    pb["head"].matrix = Matrix.Translation(h) @ R @ Matrix.Translation(-h) @ pb["head"].matrix
    bpy.context.view_layer.update()
# ---- a slight smile: mouth corners up and out, cheeks lifted a touch (armature space)
SMILE = float(os.environ.get("SMILE", "1"))
def nudge(name, d):
    if name in pb:
        m = pb[name].matrix.copy()
        m.translation += Vector(d) * SMILE
        pb[name].matrix = m
        bpy.context.view_layer.update()
for side, sx in (("L", 1), ("R", -1)):
    nudge(f"lips.{side}", (0.0075 * sx, 0.002, 0.0105))
    nudge(f"cheek.B.{side}.001", (0.002 * sx, -0.001, 0.0045))
bpy.context.view_layer.update()
eyes_lo, eyes_hi = world_bbox(["Grey Simple.001", "Grey Simple.002"])
hair_lo, hair_hi = world_bbox(["boy hairstyle"])
eye = (eyes_lo + eyes_hi) / 2
top = hair_hi.z
print("eye", tuple(round(v, 3) for v in eye), "hair top", round(top, 3))

# Scale so hair-top-to-eye matches the studio's head (≈0.17 m), then put the eyes where
# both lamps aim. The studio is built around that point.
k = 0.17 / max(top - eye.z, 1e-3)
rig.scale = (k, k, k)
bpy.context.view_layer.update()
eyes_lo, eyes_hi = world_bbox(["Grey Simple.001", "Grey Simple.002"])
eye = (eyes_lo + eyes_hi) / 2
rig.location += Vector((0, 0, 1.635)) - Vector((eye.x, eye.y + 0.05, eye.z))
bpy.context.view_layer.update()

if os.environ.get("OUTFIT") == "black":
    # a quick read of the agreed wardrobe: black top, dark trousers, no chest strap
    def recolor(mat, rgb, rough):
        m = bpy.data.materials.get(mat)
        if not m or not m.node_tree:
            return
        for n in m.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                for l in list(n.inputs["Base Color"].links):
                    m.node_tree.links.remove(l)
                n.inputs["Base Color"].default_value = (*rgb, 1)
                n.inputs["Roughness"].default_value = rough
                # no sheen / spec glare: black cloth must stay black when a lamp hits it
                for k, v in (("Sheen Weight", 0.0), ("Specular IOR Level", 0.25), ("Coat Weight", 0.0)):
                    if k in n.inputs:
                        for l in list(n.inputs[k].links):
                            m.node_tree.links.remove(l)
                        n.inputs[k].default_value = v
    recolor("Boy.002", (0.014, 0.015, 0.017), 0.86)   # shirt
    recolor("Boy.005", (0.020, 0.021, 0.024), 0.8)    # trousers
    for n in ("Boy belt", "Boy triangular buckle"):
        o = bpy.data.objects.get(n)
        if o:
            o.hide_render = True
            for c in o.children_recursive:
                c.hide_render = True

# ---- hair: its own near-black material (the asset shares one atlas material with the skin)
hair = bpy.data.objects["boy hairstyle"]
hm = bpy.data.materials.new("HairDark")
hm.use_nodes = True
hb = hm.node_tree.nodes["Principled BSDF"]
hb.inputs["Base Color"].default_value = (0.011, 0.009, 0.008, 1)
hb.inputs["Roughness"].default_value = 0.5
# no sheen: with Cycles' white sheen tint it read as grey-white hair under the key lamp
for k, v in (("Sheen Weight", 0.0), ("Specular IOR Level", 0.3), ("Coat Weight", 0.0)):
    if k in hb.inputs:
        hb.inputs[k].default_value = v
hair.data.materials.clear()
hair.data.materials.append(hm)

# ---- glasses (Blendkit "Sunglasses", aviator, by Deep Sea, Royalty Free)
GLASSES = os.environ.get("GLASSES")
if GLASSES:
    with bpy.data.libraries.load(GLASSES, link=False) as (src_data, dst):
        dst.objects = list(src_data.objects)
    gl_objs = [o for o in dst.objects if o is not None]
    for o in gl_objs:
        bpy.context.scene.collection.objects.link(o)
    root = next(o for o in gl_objs if o.type == "EMPTY" and o.parent is None)
    meshes = [o for o in gl_objs if o.type == "MESH"]
    bpy.context.view_layer.update()
    lens = next(o for o in meshes if any(m and m.name.lower().startswith("glass") for m in o.data.materials))

    def bbox_of(objs):
        pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        return lo, hi

    l_lo, l_hi = bbox_of([lens])
    g_w = l_hi.x - l_lo.x                                  # lens span, edge to edge
    eL_lo, eL_hi = world_bbox(["Grey Simple.001"])
    eR_lo, eR_hi = world_bbox(["Grey Simple.002"])
    e_lo = Vector((min(eL_lo.x, eR_lo.x), min(eL_lo.y, eR_lo.y), min(eL_lo.z, eR_lo.z)))
    e_hi = Vector((max(eL_hi.x, eR_hi.x), max(eL_hi.y, eR_hi.y), max(eL_hi.z, eR_hi.z)))
    eye_w = eL_hi.x - eL_lo.x
    target_w = (e_hi.x - e_lo.x) + 0.9 * eye_w             # both eyes covered with a margin
    sc = target_w / g_w
    root.scale = (sc, sc, sc)
    bpy.context.view_layer.update()
    # lens centre to the eyes' centre, just in front of them; follow the lifted chin
    head_q = (rig.matrix_world @ pb["head"].matrix).to_quaternion() @ (rig.matrix_world @ rig.data.bones["head"].matrix_local).to_quaternion().inverted()
    root.rotation_mode = "QUATERNION"
    root.rotation_quaternion = head_q
    bpy.context.view_layer.update()
    l_lo, l_hi = bbox_of([lens])
    lens_c = Vector(((l_lo.x + l_hi.x) / 2, l_hi.y, (l_lo.z + l_hi.z) / 2))
    eye_c = Vector(((e_lo.x + e_hi.x) / 2, e_lo.y - 0.18 * eye_w, (e_lo.z + e_hi.z) / 2 + 0.06 * eye_w))
    root.location += eye_c - lens_c
    bpy.context.view_layer.update()
    print("glasses scale", round(sc, 3), "eye width", round(eye_w, 4))
    # "qora ko'zoynak": solid black lenses — opaque, nothing of the eyes shows through;
    # only a glossy clear-coat picks up the two studio lamps as reflections
    black = bpy.data.materials.new("LensBlack")
    black.use_nodes = True
    bs = black.node_tree.nodes["Principled BSDF"]
    for k, v in (("Base Color", (0.002, 0.002, 0.0025, 1)), ("Roughness", 0.06), ("Metallic", 0.0),
                 ("Transmission Weight", 0.0), ("Alpha", 1.0), ("Specular IOR Level", 0.6),
                 ("Coat Weight", 1.0), ("Coat Roughness", 0.015), ("Coat IOR", 1.6)):
        if k in bs.inputs:
            bs.inputs[k].default_value = v
    for o in meshes:
        for i, m in enumerate(o.data.materials):
            if m and m.name.lower().startswith("glass"):
                o.data.materials[i] = black
    # the eyes sit right behind the lenses: hide them so no light can leak through either
    for o in bpy.data.objects:
        if o.name.startswith("Grey Simple"):
            o.hide_render = True

# ---- framing: waist up, large; the head starts where the headline band ends (~38 % down)
WIDEN = float(os.environ.get("WIDEN", "1.12"))   # a fuller build, as Asad asked
rig.scale = (rig.scale.x * WIDEN, rig.scale.y * WIDEN ** 0.5, rig.scale.z)
bpy.context.view_layer.update()
waist_lo, waist_hi = world_bbox(["Boy belt  waist"])
hair_lo, hair_hi = world_bbox(["boy hairstyle"])
bottom = waist_lo.z + 0.02                       # the belt sits just under the frame edge
# BOTTOM_UP: crop higher up the body (towards the chest) so the figure is larger without
# his head climbing into the headline (Asad: "avatar kattaroq")
waist_z = bottom                                 # smoke stays at the waist whatever the crop
bottom += float(os.environ.get("BOTTOM_UP", "0")) * (hair_hi.z - bottom)
top_of_hair = hair_hi.z
H = (top_of_hair - bottom) / float(os.environ.get("HEAD_TOP", "0.64"))
LENS = 50.0
tan_v = (36.0 * 9 / 16 / 2) / LENS               # sensor 36 mm wide, 16:9 frame
cam_z = bottom + H / 2
dist = (H / 2) / tan_v
os.environ.update(CAM_LOC=f"0,{-dist:.4f},{cam_z:.4f}", CAM_LOOK=f"0,0,{cam_z:.4f}", CAM_LENS=str(LENS))
# lamps in the top corners of that frame, a little in front of the subject
ry = -min(0.30, dist * 0.15)
half_h = (dist + ry) * tan_v
half_w = half_h * 16 / 9
os.environ.update(RAIL_Y=f"{ry:.4f}", RAIL_Z=f"{cam_z + half_h * 0.97:.4f}", KEY_X=f"{-half_w * 0.86:.4f}", FILL_X=f"{half_w * 0.87:.4f}", RAIL_LEN=f"{half_w * 2.4:.4f}", LAMP_SCALE=os.environ.get("LAMP_SCALE", "0.5"))
print("frame H", round(H, 3), "dist", round(dist, 3), "cam_z", round(cam_z, 3))

# everything loaded so far is the character (body, hair, clothes, glasses): tag it for MATTE=1
for o in bpy.data.objects:
    o["hero_char"] = 1

# ---- ground smoke under the frame (Blendkit "Ground Smoke Static", BleachedBroccoli Medvešek,
# Royalty Free): a low VDB carpet stretched across the bottom of the shot, the waist sinks into it
SMOKE = os.environ.get("SMOKE")
if SMOKE:
    with bpy.data.libraries.load(SMOKE, link=False) as (src, dst):
        dst.objects = [n for n in src.objects if n == "Ground Smoke"]
    sm = dst.objects[0]
    bpy.context.scene.collection.objects.link(sm)
    sm.parent = None
    # the cache sits next to the asset's .blend; append rebases relative paths, so set it absolute
    sm.data.filepath = os.path.join(os.path.dirname(os.path.abspath(SMOKE)), "caches", "Ground Smoke.vdb")
    # In the asset's own world space the smoke is a long S-shaped carpet: x -8.5..8.7,
    # y -13.9..15.4, dense from the floor to z ~4 (wisps to ~6.7). Turn it 90 degrees so the
    # long side runs across the frame, then squash it into a low band under the waist.
    from mathutils import Matrix
    M0 = sm.matrix_world.copy()
    sm.parent = None
    span_x = 2 * half_w * float(os.environ.get("SMOKE_W", "2.6"))     # across the frame
    # keep it shallow and close: a carpet seen from eye level that runs far back rises on screen
    # to the horizon (chin height), so it only spans from in front of the waist to just behind
    y0, y1 = -dist * float(os.environ.get("SMOKE_FRONT", "0.45")), float(os.environ.get("SMOKE_BACK", "0.35"))
    k = float(os.environ.get("SMOKE_K", "0.12"))                      # height scale
    zf = waist_z - H * float(os.environ.get("SMOKE_SINK", "0.25"))
    S = Matrix.Diagonal((span_x / 29.3, (y1 - y0) / 17.2, k, 1))
    sm.matrix_world = (Matrix.Translation((0, (y0 + y1) / 2, zf)) @ S @ Matrix.Rotation(math.radians(90), 4, "Z")
                       @ Matrix.Translation((-0.1, -0.75, 0)) @ M0)
    # own shader: pale grey smoke from the VDB's density grid, scattering forward so the
    # backlight below makes its edges glow (the asset's shader rendered it as a dark bank)
    vm = bpy.data.materials.new("SmokePale")
    vm.use_nodes = True
    nt = vm.node_tree
    nt.nodes.clear()
    attr = nt.nodes.new("ShaderNodeAttribute"); attr.attribute_name = "density"
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = float(os.environ.get("SMOKE_D", "6.0"))
    pv = nt.nodes.new("ShaderNodeVolumePrincipled")
    pv.inputs["Color"].default_value = (0.78, 0.8, 0.84, 1)
    pv.inputs["Anisotropy"].default_value = float(os.environ.get("SMOKE_G", "0.35"))
    outn = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(attr.outputs["Fac"], mul.inputs[0])
    nt.links.new(mul.outputs[0], pv.inputs["Density"])
    nt.links.new(pv.outputs[0], outn.inputs["Volume"])
    sm.data.materials.clear()
    sm.data.materials.append(vm)
    sm.hide_render = False
    # backlight the carpet: a long, low area light behind the waist shines through the smoke
    # towards the camera, so it glows pale at its edges instead of sitting as a dark bank
    SL = float(os.environ.get("SMOKE_LIGHT", "40"))
    if SL > 0:
        ld = bpy.data.lights.new("SmokeBack", "AREA")
        ld.shape = "RECTANGLE"
        ld.size, ld.size_y = span_x * 0.9, 0.25
        ld.energy = SL
        ld.color = (0.82, 0.88, 1.0)
        lo_ = bpy.data.objects.new("SmokeBack", ld)
        bpy.context.scene.collection.objects.link(lo_)
        lo_.location = (0, y1 + 0.35, zf + 0.02)
        lo_.rotation_euler = (math.radians(-80), 0, 0)    # faces -y, tipped slightly up
        lo_.visible_camera = False
        lo_.visible_glossy = False
    bpy.context.view_layer.update()
    print("smoke file", sm.data.filepath, os.path.exists(bpy.path.abspath(sm.data.filepath)), "grids", sm.data.grids.load(), len(sm.data.grids), sm.data.grids.error_message)
    print("smoke bbox", [tuple(round(c, 2) for c in (sm.matrix_world @ Vector(v))) for v in (sm.bound_box[0], sm.bound_box[6])])
    print("smoke floor", round(zf, 3), "dense top", round(zf + 4 * k, 3), "frame bottom", round(bottom, 3))

# ---- side walls (Blendkit "Classic Wall Panels", ibotpl, Royalty Free): one paneled wall on
# each side of the set, running from just behind the lamps to the cyclorama, so the frame
# reads as a room and its outer thirds are not empty
WALLS = os.environ.get("WALLS")
if WALLS:
    with bpy.data.libraries.load(WALLS, link=False) as (src, dst):
        dst.objects = [n for n in src.objects if n == "Classic Wall Panels"]
    proto = dst.objects[0]
    unit = 3.6 / 8                                       # the array repeats a 0.45 m module
    length = float(os.environ.get("WALL_LEN", "6.0"))
    for m in proto.modifiers:
        if m.type == "ARRAY":
            m.count = math.ceil(length / unit)
    # paint: charcoal satin, so the mouldings catch the lamps as thin highlights
    tone = tuple(float(v) for v in os.environ.get("WALL_RGB", "0.035,0.036,0.04").split(","))
    for mt in proto.data.materials:
        for n in mt.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                for l in list(n.inputs["Base Color"].links):
                    mt.node_tree.links.remove(l)
                n.inputs["Base Color"].default_value = (*tone, 1)
    WX = float(os.environ.get("WALL_X", "1.25"))
    rows = int(os.environ.get("WALL_ROWS", "4"))         # 0.984 m per row
    y_from = float(os.environ.get("WALL_Y0", "-1.2"))
    for side, ang in ((-1, 90), (1, -90)):
        for r in range(rows):
            o = proto.copy()
            bpy.context.scene.collection.objects.link(o)
            o.rotation_euler = (0, 0, math.radians(ang))
            # +90: local x -> +y, panel front (-y) -> +x (faces the set); -90 mirrors it
            o.location = (side * WX, y_from if side < 0 else y_from + unit * math.ceil(length / unit), r * 0.984)
    print("walls at x", WX, "rows", rows)

# ---- something on the back wall (BACK=panels|slats|window), behind the character
BACK = os.environ.get("BACK", "")
def box(name, size, loc, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = name
    o.scale = size
    o.location = loc
    o.rotation_euler = rot
    o.data.materials.append(material)
    return o
if BACK == "panels" and WALLS:
    # the same moulded panels carried across the back: the set becomes one panelled room
    n = math.ceil(2 * 2.6 / unit)
    for r in range(4):
        o = proto.copy()
        bpy.context.scene.collection.objects.link(o)
        o.modifiers["Array"].count = n if "Array" in o.modifiers else n
        o.location = (-2.6, 4.15, r * 0.984)
elif BACK == "wash":
    # night mode: a soft coloured wash on the back wall behind him, so the black shirt and
    # dark hair read as a silhouette against it (Asad: visible colours behind the avatar)
    col = tuple(float(v) for v in os.environ.get("WASH_RGB", "0.22,0.42,1.0").split(","))
    ld = bpy.data.lights.new("Wash", "AREA"); ld.shape = "RECTANGLE"
    ld.size, ld.size_y = 3.2, 0.4
    ld.energy = float(os.environ.get("BACK_E", "160")); ld.color = col
    lo_ = bpy.data.objects.new("Wash", ld); bpy.context.scene.collection.objects.link(lo_)
    lo_.location = (0, 3.85, 0.05)
    lo_.rotation_euler = (math.radians(125), 0, 0)     # at the foot of the wall, grazing up it
    lo_.visible_camera = False
    if os.environ.get("WASH2"):
        c2 = tuple(float(v) for v in os.environ["WASH2"].split(","))
        l2 = bpy.data.lights.new("Wash2", "SPOT"); l2.energy = float(os.environ.get("BACK_E2", "120")); l2.color = c2
        l2.spot_size = math.radians(50); l2.spot_blend = 1.0
        o2 = bpy.data.objects.new("Wash2", l2); bpy.context.scene.collection.objects.link(o2)
        o2.location = (0, 1.5, 3.4)
        o2.rotation_euler = (Vector((0, 4.2, 2.3)) - o2.location).to_track_quat("-Z", "Y").to_euler()
elif BACK == "window":
    # a tall steel window in the back wall, cool daylight behind frosted glass, through haze
    glow = bpy.data.materials.new("WindowGlow"); glow.use_nodes = True
    gb = glow.node_tree.nodes["Principled BSDF"]
    gb.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1)
    gb.inputs["Emission Color"].default_value = (0.62, 0.72, 0.9, 1)
    gb.inputs["Emission Strength"].default_value = float(os.environ.get("BACK_E", "1.2"))
    steel = bpy.data.materials.new("Steel"); steel.use_nodes = True
    sb = steel.node_tree.nodes["Principled BSDF"]
    sb.inputs["Base Color"].default_value = (0.01, 0.01, 0.011, 1); sb.inputs["Roughness"].default_value = 0.4
    ww, wh, wz = 2.4, 2.6, 0.9
    box("WinGlass", (ww, 0.02, wh), (0, 4.17, wz + wh / 2), glow)
    for i in range(5):                                   # vertical mullions
        x = -ww / 2 + i * ww / 4
        box(f"MulV{i}", (0.05, 0.06, wh + 0.05), (x, 4.12, wz + wh / 2), steel)
    for j in range(5):                                   # horizontal mullions
        z = wz + j * wh / 4
        box(f"MulH{j}", (ww + 0.05, 0.06, 0.045), (0, 4.12, z), steel)
elif BACK == "slats":
    # venetian-blind light: a warm spot from high camera-right, cut by slats into diagonal bars
    blk = bpy.data.materials.new("Slat"); blk.use_nodes = True
    blk.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0, 0, 0, 1)
    ld = bpy.data.lights.new("Blind", "SPOT"); ld.energy = float(os.environ.get("BACK_E", "900"))
    ld.spot_size = math.radians(40); ld.spot_blend = 0.3; ld.shadow_soft_size = 0.02
    ld.color = (1.0, 0.86, 0.7)
    lo_ = bpy.data.objects.new("Blind", ld); bpy.context.scene.collection.objects.link(lo_)
    src = Vector((2.6, 0.6, 3.6)); dst = Vector((-0.6, 4.2, 1.9))
    lo_.location = src
    lo_.rotation_euler = (dst - src).to_track_quat("-Z", "Y").to_euler()
    d = (dst - src).normalized()
    c = src + d * 0.9
    for i in range(-7, 8):
        o = box(f"Slat{i}", (0.9, 0.9, 0.018), c + Vector((0, 0, i * 0.045)), blk)
        o.rotation_euler = (dst - src).to_track_quat("-Z", "Y").to_euler()
        o.rotation_euler.x += math.radians(0)
        o.location = c + o.matrix_world.to_3x3() @ Vector((0, 0.0, 0)) + Vector((0, 0, i * 0.045))
        o.visible_camera = False
print("back:", BACK or "plain")

# build the studio (rail, two lamps, haze, camera) around the character, then render
os.environ["KEEP"] = "1"
os.environ["BUST"] = "0"
sys.argv = [sys.argv[0], out]
here = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(here, "hero_scene.py")).read(), "hero_scene.py", "exec"), {"__name__": "__main__", "__file__": os.path.join(here, "hero_scene.py")})
