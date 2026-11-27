"""
Hero scene — storyboard build.

Two rail-mounted studio spotlights lighting a mannequin bust in the black quarter-zip
of the clothing reference, on a dark graphite cyclorama.

The bust is a deliberately FACELESS PROXY. It stands in for the 3D likeness of Asad,
which is only modelled after the required reference photographs are approved. No part
of this file claims to represent his face.

    bpyenv/bin/python blender/hero_scene.py out.png
env: SAMPLES, RES, SHOT=wide|portrait|push, VOLUME=0|1
"""
import math
import os
import sys

import bpy
from mathutils import Vector

OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/out.png"
SAMPLES = int(os.environ.get("SAMPLES", "96"))
RES = int(os.environ.get("RES", "1440"))
SHOT = os.environ.get("SHOT", "wide")
VOLUME = os.environ.get("VOLUME", "1") == "1"
LIGHTS = float(os.environ.get("LIGHTS", "1"))  # 0 = lamps off (frame 01), 1 = full
BUST = os.environ.get("BUST", "1") == "1"  # 0 = empty set: the portrait is composited in the browser
ASPECT = float(os.environ.get("ASPECT", "0.5625"))

if os.environ.get("KEEP") != "1":  # KEEP=1: build the studio around an already-open character
    bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
C = bpy.context.collection


# ----------------------------------------------------------------- helpers
def mat(name, base, rough=0.5, metal=0.0, emit=None, emit_strength=0.0, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*base, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if sheen and "Sheen Weight" in b.inputs:
        b.inputs["Sheen Weight"].default_value = sheen
        b.inputs["Sheen Roughness"].default_value = 0.4
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = emit_strength
    return m


def place(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), material=None, parent=None):
    o.location = loc
    o.rotation_euler = rot
    o.scale = scale
    if material:
        o.data.materials.append(material)
    if parent:
        o.parent = parent
    return o


def cylinder(name, r, d, **kw):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, vertices=56)
    o = bpy.context.object
    o.name = name
    bpy.ops.object.shade_smooth()
    return place(o, **kw)


def cube(name, **kw):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = name
    return place(o, **kw)


def torus(name, major, minor, **kw):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=56, minor_segments=20)
    o = bpy.context.object
    o.name = name
    bpy.ops.object.shade_smooth()
    return place(o, **kw)


def aim(o, target):
    """Point -Z at a world target, read from .location (the depsgraph has not run yet)."""
    d = Vector(target) - Vector(o.location)
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


METAL_DARK = mat("MetalDark", (0.030, 0.032, 0.036), rough=0.34, metal=1.0)
METAL_SATIN = mat("MetalSatin", (0.075, 0.077, 0.082), rough=0.46, metal=1.0)
CHROME = mat("Chrome", (0.55, 0.56, 0.58), rough=0.18, metal=1.0)
LENS_WARM = mat("LensWarm", (1.0, 0.92, 0.80), rough=0.1, emit=(1.0, 0.90, 0.74), emit_strength=55 * float(os.environ.get("LIGHTS", "1")) + 0.02)
LENS_COOL = mat("LensCool", (0.86, 0.90, 1.0), rough=0.1, emit=(0.80, 0.87, 1.0), emit_strength=22 * float(os.environ.get("LIGHTS", "1")) + 0.02)
KNIT = mat("Knit", (0.0135, 0.0145, 0.016), rough=0.86, sheen=0.35)
CLAY = mat("ProxyClay", (0.255, 0.232, 0.218), rough=0.52)
CYC = mat("Cyclorama", (0.030, 0.032, 0.036), rough=0.92)

# ----------------------------------------------------------------- cyclorama
bpy.ops.mesh.primitive_plane_add(size=46)
place(bpy.context.object, loc=(0, 4.2, 1.4), rot=(math.pi / 2, 0, 0), material=CYC)
bpy.ops.mesh.primitive_plane_add(size=46)
place(bpy.context.object, loc=(0, 0, -0.02), material=CYC)

world = bpy.data.worlds.new("W")
scene.world = world
world.use_nodes = True
nt = world.node_tree
nt.nodes["Background"].inputs[0].default_value = (0.004, 0.0045, 0.005, 1)
nt.nodes["Background"].inputs[1].default_value = 1.0
if VOLUME:
    # Thin haze so the two beams read as physical shafts rather than painted glows.
    vol = nt.nodes.new("ShaderNodeVolumeScatter")
    vol.inputs["Density"].default_value = float(os.environ.get("HAZE", "0.008"))
    vol.inputs["Anisotropy"].default_value = 0.45
    vol.inputs["Color"].default_value = (0.85, 0.88, 0.95, 1)
    nt.links.new(vol.outputs["Volume"], nt.nodes["World Output"].inputs["Volume"])

# ----------------------------------------------------------------- mannequin proxy
# Built from overlapping primitives, joined, then voxel-remeshed and smoothed into one
# continuous surface: reads as a fibreglass shop mannequin, deliberately faceless.
HEAD_Z = 1.625
TILT = math.radians(-11)  # chin lifted — "looking slightly up"


def ellipsoid(name, loc, size, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=48, ring_count=24)
    o = bpy.context.object
    o.name = name
    o.location, o.scale, o.rotation_euler = loc, size, rot
    return o


def capsule(name, a, b, r):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=(b - a).length, vertices=32)
    o = bpy.context.object
    o.name = name
    o.location = (a + b) / 2
    o.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()
    for i, p in enumerate((a, b)):
        ellipsoid(f"{name}End{i}", tuple(p), (r, r, r))
    return o


def fuse(name, parts, voxel, smooth_iters, material):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    rm = o.modifiers.new("Remesh", "REMESH")
    rm.mode = "VOXEL"
    rm.voxel_size = voxel
    sm = o.modifiers.new("Smooth", "CORRECTIVE_SMOOTH")
    sm.iterations = smooth_iters
    sm.smooth_type = "LENGTH_WEIGHTED"
    sm.use_only_smooth = True
    bpy.ops.object.shade_smooth()
    o.data.materials.append(material)
    return o


def collect(prefix):
    return [o for o in bpy.data.objects if o.name.startswith(prefix)]


if BUST:
    # head: cranium, face plane, jaw, chin; neck
    ellipsoid("H_cranium", (0, 0.012, HEAD_Z + 0.030), (0.080, 0.098, 0.100))
    ellipsoid("H_face", (0, -0.030, HEAD_Z - 0.020), (0.072, 0.070, 0.095))
    ellipsoid("H_jaw", (0, -0.034, HEAD_Z - 0.078), (0.060, 0.058, 0.050))
    ellipsoid("H_chin", (0, -0.060, HEAD_Z - 0.112), (0.030, 0.028, 0.026))
    for sx in (-1, 1):
        ellipsoid("H_cheek", (sx * 0.046, -0.050, HEAD_Z - 0.030), (0.030, 0.030, 0.040))
        ellipsoid("H_ear", (sx * 0.077, 0.004, HEAD_Z - 0.010), (0.010, 0.022, 0.032))
    ellipsoid("H_brow", (0, -0.078, HEAD_Z + 0.032), (0.058, 0.020, 0.018))
    ellipsoid("H_nose", (0, -0.098, HEAD_Z - 0.032), (0.012, 0.018, 0.032), rot=(math.radians(-18), 0, 0))
    capsule("H_neck", (0, 0.010, HEAD_Z - 0.080), (0, 0.020, HEAD_Z - 0.300), 0.052)
    head = fuse("BustHead", collect("H_"), 0.0042, 6, CLAY)
    # tilt about the neck base, not the world origin (a world-origin pivot 1.6 m below
    # would swing the head a third of a metre out of place)
    bpy.ops.object.select_all(action="DESELECT")
    head.select_set(True)
    bpy.context.scene.cursor.location = (0, 0.02, HEAD_Z - 0.29)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    head.rotation_euler = (TILT, 0, 0)
    head.scale = (1.1, 1.1, 1.1)

    # torso in the knit: ribcage, chest, shoulders, upper arms
    ellipsoid("T_chest", (0, 0.012, 1.22), (0.168, 0.110, 0.185))
    ellipsoid("T_ribs", (0, 0.016, 1.03), (0.150, 0.100, 0.170))
    ellipsoid("T_waist", (0, 0.016, 0.86), (0.142, 0.096, 0.150))
    ellipsoid("T_yoke", (0, 0.020, 1.355), (0.150, 0.090, 0.060))
    for sx in (-1, 1):
        ellipsoid("T_shoulder", (sx * 0.172, 0.018, 1.345), (0.072, 0.070, 0.062))
        ellipsoid("T_lat", (sx * 0.118, 0.022, 1.16), (0.070, 0.085, 0.150))
        capsule("T_arm", (sx * 0.206, 0.024, 1.335), (sx * 0.232, 0.044, 0.88), 0.058)
    torso = fuse("BustTorso", collect("T_"), 0.0058, 8, KNIT)

    # collar and quarter-zip placket
    collar = torus("Collar", 0.083, 0.022, loc=(0, -0.004, 1.447), rot=(math.radians(8), 0, 0), material=KNIT)
    collar.scale = (1.12, 1.0, 1.0)
    cube("Placket", loc=(0, -0.167, 1.33), rot=(math.radians(-3), 0, 0), scale=(0.030, 0.010, 0.20), material=METAL_SATIN)
    cylinder("ZipPull", 0.013, 0.006, loc=(0, -0.176, 1.265), rot=(math.pi / 2, 0, 0), material=CHROME)

# ----------------------------------------------------------------- lighting rail
RAIL_Y, RAIL_Z = float(os.environ.get("RAIL_Y", -0.62)), float(os.environ.get("RAIL_Z", 2.48))
cylinder("Rail", 0.026 * float(os.environ.get("LAMP_SCALE", "1")), float(os.environ.get("RAIL_LEN", 4.2)), loc=(0, RAIL_Y, RAIL_Z), rot=(0, math.pi / 2, 0), material=METAL_DARK)
for sx in (-1, 1):
    cylinder("Drop", 0.013, 1.6, loc=(sx * 1.9, RAIL_Y, RAIL_Z + 0.8), material=METAL_DARK)

TARGET = (float(os.environ.get("AIM_DX", 0)), -0.02, HEAD_Z - 0.03 + float(os.environ.get("AIM_DZ", 0)))  # AIM_*: lamps follow the cursor frames


def spotlight(name, x, energy, color, size_deg, blend, lens_mat, radius=0.095):
    """Rail carriage + yoke + barrel, with the real spot light inside the barrel."""
    LS = float(os.environ.get("LAMP_SCALE", "1"))   # whole fixture, so closer cameras can keep it small
    cube(f"{name}Carriage", loc=(x, RAIL_Y, RAIL_Z - 0.055 * LS), scale=(0.115 * LS, 0.105 * LS, 0.075 * LS), material=METAL_DARK)
    cylinder(f"{name}Stem", 0.018 * LS, 0.12 * LS, loc=(x, RAIL_Y, RAIL_Z - 0.14 * LS), material=METAL_DARK)

    pivot = bpy.data.objects.new(f"{name}Pivot", None)
    C.objects.link(pivot)
    pivot.location = (x, RAIL_Y, RAIL_Z - 0.22 * LS)
    aim(pivot, TARGET)
    pivot.scale = (LS, LS, LS)

    for sx in (-1, 1):
        cube(f"{name}Yoke{sx}", loc=(sx * (radius + 0.025), 0, 0.02), scale=(0.015, 0.048, 0.22), material=METAL_DARK, parent=pivot)
    cube(f"{name}YokeTop", loc=(0, 0, 0.125), scale=(2 * radius + 0.07, 0.048, 0.016), material=METAL_DARK, parent=pivot)
    for sx in (-1, 1):  # tilt knobs
        cylinder(f"{name}Knob{sx}", 0.022, 0.016, loc=(sx * (radius + 0.035), 0, 0.02), rot=(0, math.pi / 2, 0), material=CHROME, parent=pivot)

    barrel = cylinder(f"{name}Barrel", radius, 0.33, loc=(0, 0, -0.075), material=METAL_SATIN, parent=pivot)
    barrel.rotation_euler = (0, 0, 0)
    for i, z in enumerate((-0.015, 0.045, 0.105)):  # cooling fins
        f = torus(f"{name}Fin{i}", radius + 0.008, 0.007, loc=(0, 0, z), material=METAL_DARK, parent=pivot)
        f.rotation_euler = (0, 0, 0)
    ring = torus(f"{name}Ring", radius + 0.006, 0.013, loc=(0, 0, -0.238), material=METAL_DARK, parent=pivot)
    ring.rotation_euler = (0, 0, 0)
    lens = cylinder(f"{name}Lens", radius - 0.012, 0.010, loc=(0, 0, -0.232), material=lens_mat, parent=pivot)
    lens.rotation_euler = (0, 0, 0)
    # four barn doors, splayed
    for i, (dx, dy) in enumerate(((1, 0), (-1, 0), (0, 1), (0, -1))):
        d = cube(f"{name}Door{i}", material=METAL_DARK, parent=pivot)
        d.location = (dx * (radius + 0.055), dy * (radius + 0.055), -0.30)
        d.scale = (0.014 if dx else 0.22, 0.22 if dx else 0.014, 0.13)
        d.rotation_euler = (math.radians(-24 * dy), math.radians(24 * dx), 0)
    cylinder(f"{name}Cable", 0.009, 0.5, loc=(0, 0.06, 0.26), rot=(math.radians(14), 0, 0), material=METAL_DARK, parent=pivot)

    ld = bpy.data.lights.new(f"{name}L", type="SPOT")
    ld.energy = energy
    ld.color = color
    ld.spot_size = math.radians(size_deg)
    ld.spot_blend = blend
    ld.shadow_soft_size = 0.16
    lo = bpy.data.objects.new(f"{name}L", ld)
    C.objects.link(lo)
    lo.parent = pivot
    lo.location = (0, 0, -0.24)
    return pivot


# A — key: warm, strong, camera left.  B — fill: cool, soft, camera right.
spotlight("Key", float(os.environ.get("KEY_X", -1.12)), 620 * LIGHTS, (1.0, 0.885, 0.745), 24, 0.42, LENS_WARM)
spotlight("Fill", float(os.environ.get("FILL_X", 1.16)), 200 * LIGHTS, (0.78, 0.845, 1.0), 32, 0.6, LENS_COOL, radius=0.085)

rim = bpy.data.lights.new("Rim", type="AREA")
rim.energy = 160 * max(LIGHTS, 0.15)
rim.size = 2.2
rim.color = (0.70, 0.78, 1.0)
ro = bpy.data.objects.new("Rim", rim)
C.objects.link(ro)
ro.location = (1.1, 3.4, 2.4)
aim(ro, (0, 0, 1.4))

# ----------------------------------------------------------------- camera
SHOTS = {
    # (location, look-at, focal length)
    "wide": ((0, -3.05, 1.66), (0, 0, 1.80), 30),
    "hero": ((0, -2.45, 1.60), (0, 0, 1.73), 32),
    "portrait": ((0, -1.55, 1.62), (0, 0, 1.60), 60),
    "push": ((0.06, -1.95, 1.60), (0, 0, 1.66), 42),
    "mobile": ((0, -2.25, 1.58), (0, 0, 1.70), 26),
}
loc, look, lens = SHOTS.get(SHOT, SHOTS["hero"])
if os.environ.get("CAM_LOC"):  # a framing computed by the caller (e.g. waist-up on a character)
    loc = tuple(float(v) for v in os.environ["CAM_LOC"].split(","))
    look = tuple(float(v) for v in os.environ["CAM_LOOK"].split(","))
    lens = float(os.environ["CAM_LENS"])
cd = bpy.data.cameras.new("Cam")
cd.lens = lens
cd.dof.use_dof = True
cd.dof.focus_distance = (Vector(loc) - Vector(look)).length
cd.dof.aperture_fstop = 3.2
cam = bpy.data.objects.new("Cam", cd)
C.objects.link(cam)
cam.location = loc
aim(cam, look)
scene.camera = cam

# ----------------------------------------------------------------- render
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
if VOLUME:
    scene.cycles.volume_bounces = 1
    scene.cycles.volume_step_rate = 4.0
scene.render.resolution_x = RES
scene.render.resolution_y = int(RES * ASPECT)
scene.render.film_transparent = False
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
# PRE_RENDER=<file>: a script that restyles the set (sky, floor) right before rendering
for _pre in filter(None, os.environ.get("PRE_RENDER", "").split(":")):   # several, in order
    exec(compile(open(_pre).read(), _pre, "exec"), globals())
# MATTE=1: alpha of the character alone (tagged "hero_char"), for layering it over the HTML
# headline in the browser; everything else is hidden and the film is transparent
if os.environ.get("MATTE") == "1":
    for o in bpy.data.objects:
        if o.type in {"MESH", "CURVE", "VOLUME", "META", "SURFACE", "FONT"} and not o.get("hero_char"):
            o.hide_render = True
    scene.world = None
    scene.render.film_transparent = True
    scene.cycles.samples = 8
    scene.cycles.use_denoising = False
    scene.render.image_settings.color_mode = "RGBA"
# BORDER="x0,x1,y0,y1" (0..1, y from the bottom): render only that region, cropped — the head
# crops for the cursor frames are a fraction of the cost of a full frame
if os.environ.get("BORDER"):
    bx0, bx1, by0, by1 = (float(v) for v in os.environ["BORDER"].split(","))
    scene.render.use_border = True
    scene.render.use_crop_to_border = True
    scene.render.border_min_x, scene.render.border_max_x = bx0, bx1
    scene.render.border_min_y, scene.render.border_max_y = by0, by1
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("WROTE", OUT)
