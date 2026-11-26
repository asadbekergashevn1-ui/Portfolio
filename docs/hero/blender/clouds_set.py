"""Open-air set: Blendkit "Clouds Templates" (Toby Noby, Royalty Free) sky + volumetric clouds,
and a checker floor with SPARSE "+" marks (Asad: fewer crosses, fewer clouds).
Runs inside hero_scene.py just before the render (PRE_RENDER)."""
import os, math, bpy
from mathutils import Vector

CL = os.environ["CLOUDS"]
# the studio's graphite cyclorama and floor go: the set opens onto the sky
for o in bpy.data.objects:
    if o.type == "MESH" and any(m and m.name.startswith("Cyclorama") for m in o.data.materials):
        o.hide_render = True

with bpy.data.libraries.load(CL, link=False) as (src, dst):
    dst.objects = [n for n in src.objects if n in ("Clouds", "Ambient Fog")]
    dst.worlds = ["World.001"]
for o in dst.objects:
    bpy.context.scene.collection.objects.link(o)
    o["hero_bg"] = 1
sky = dst.worlds[0]
old = bpy.context.scene.world
bpy.context.scene.world = sky
# keep the studio haze for the lamp shafts, but only in a box around the set: a world volume
# runs out to the clouds hundreds of metres away and swallows the whole sky
if old and old.node_tree:
    vs = [n for n in old.node_tree.nodes if n.type == "VOLUME_SCATTER"]
    if vs:
        hz = bpy.data.materials.new("SetHaze"); hz.use_nodes = True
        hn = hz.node_tree.nodes; hn.remove(hn["Principled BSDF"])
        v = hn.new("ShaderNodeVolumeScatter")
        v.inputs["Density"].default_value = vs[0].inputs["Density"].default_value * float(os.environ.get("HAZE_SKY", "1.0"))
        v.inputs["Anisotropy"].default_value = 0.45
        hz.node_tree.links.new(v.outputs[0], hn["Material Output"].inputs["Volume"])
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 1.5, 2.5))
        hb = bpy.context.object; hb.name = "SetHaze"; hb.scale = (9, 9, 5); hb.data.materials.append(hz)
        hb["hero_bg"] = 1
sky.node_tree.nodes["Background"].inputs["Strength"].default_value = float(os.environ.get("SKY_STR", "1.0"))
for n in sky.node_tree.nodes:
    if n.type == "TEX_SKY" and os.environ.get("SUN_ELEV"):
        n.sun_elevation = math.radians(float(os.environ["SUN_ELEV"]))

# fewer clouds, and lower: the hero camera looks level with a 50 mm lens, so the asset's cloud
# deck (84 m up, 400 m out, framed for a 24 mm upward view) sits above the frame
for o in dst.objects:
    if o.name.startswith("Clouds"):
        o.location.z += float(os.environ.get("CLOUD_DZ", "-55"))
    if o.name.startswith("Ambient Fog"):
        for m in o.data.materials:
            for n in m.node_tree.nodes:
                if n.type == "VOLUME_SCATTER":
                    n.inputs["Density"].default_value *= float(os.environ.get("FOG_K", "0.4"))
for o in dst.objects:
    if o.name.startswith("Clouds"):
        for m in o.data.materials:
            for n in m.node_tree.nodes:
                if n.type == "GROUP":
                    n.inputs["Clouds Factor"].default_value = float(os.environ.get("CLOUD_F", "0.30"))

# ---- floor: dark / slate-blue checker, a "+" only on some tiles, each a random colour
g = bpy.data.materials.new("GridFloor"); g.use_nodes = True
nt = g.node_tree; N = nt.nodes; L = nt.links
bsdf = N["Principled BSDF"]
bsdf.inputs["Roughness"].default_value = 0.62
tc = N.new("ShaderNodeTexCoord")
TILE = float(os.environ.get("TILE", "1.6"))
sc = N.new("ShaderNodeVectorMath"); sc.operation = "SCALE"; sc.inputs["Scale"].default_value = 1 / TILE
L.new(tc.outputs["Object"], sc.inputs[0])
fl = N.new("ShaderNodeVectorMath"); fl.operation = "FLOOR"; L.new(sc.outputs[0], fl.inputs[0])
fr = N.new("ShaderNodeVectorMath"); fr.operation = "FRACTION"; L.new(sc.outputs[0], fr.inputs[0])
sep_i = N.new("ShaderNodeSeparateXYZ"); L.new(fl.outputs[0], sep_i.inputs[0])
sep_f = N.new("ShaderNodeSeparateXYZ"); L.new(fr.outputs[0], sep_f.inputs[0])
def math_(op, a, b=None, val=None):
    m = N.new("ShaderNodeMath"); m.operation = op
    for i, x in enumerate((a, b)):
        if x is None: continue
        if isinstance(x, (int, float)): m.inputs[i].default_value = x
        else: L.new(x, m.inputs[i])
    return m.outputs[0]
parity = math_("FLOORED_MODULO", math_("ADD", sep_i.outputs["X"], sep_i.outputs["Y"]), 2.0)
parity = math_("ABSOLUTE", parity)
light = tuple(float(v) for v in os.environ.get("FLOOR_A", "0.20,0.26,0.37").split(",")) + (1,)
dark = tuple(float(v) for v in os.environ.get("FLOOR_B", "0.012,0.013,0.017").split(",")) + (1,)
mix_c = N.new("ShaderNodeMix"); mix_c.data_type = "RGBA"
L.new(parity, mix_c.inputs["Factor"]); mix_c.inputs["A"].default_value = light; mix_c.inputs["B"].default_value = dark
# cross shape in tile-local coords
dx = math_("ABSOLUTE", math_("SUBTRACT", sep_f.outputs["X"], 0.5))
dy = math_("ABSOLUTE", math_("SUBTRACT", sep_f.outputs["Y"], 0.5))
W_, LEN = 0.012, 0.075
armx = math_("MULTIPLY", math_("LESS_THAN", dx, LEN), math_("LESS_THAN", dy, W_))
army = math_("MULTIPLY", math_("LESS_THAN", dy, LEN), math_("LESS_THAN", dx, W_))
cross = math_("MAXIMUM", armx, army)
wn = N.new("ShaderNodeTexWhiteNoise"); wn.noise_dimensions = "3D"; L.new(fl.outputs[0], wn.inputs["Vector"])
keep = math_("LESS_THAN", wn.outputs["Value"], float(os.environ.get("CROSS_P", "0.14")))
cross = math_("MULTIPLY", cross, keep)
hue = N.new("ShaderNodeCombineColor"); hue.mode = "HSV"
L.new(math_("FRACT", math_("MULTIPLY", wn.outputs["Value"], 7.13)), hue.inputs[0])
hue.inputs[1].default_value = 0.75; hue.inputs[2].default_value = 0.8
mix_x = N.new("ShaderNodeMix"); mix_x.data_type = "RGBA"
L.new(cross, mix_x.inputs["Factor"]); L.new(mix_c.outputs["Result"], mix_x.inputs["A"]); L.new(hue.outputs[0], mix_x.inputs["B"])
L.new(mix_x.outputs["Result"], bsdf.inputs["Base Color"])
L.new(cross, bsdf.inputs["Emission Strength"]) if os.environ.get("CROSS_GLOW") else None
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 150, 0))
fo = bpy.context.object; fo.name = "GridFloor"; fo.data.materials.append(g); fo["hero_bg"] = 1

# exposure as in the asset's own scene (a daylight sky is far brighter than the graphite set)
bpy.context.scene.view_settings.exposure = float(os.environ.get("EXPOSURE", "-1.0"))
cam = bpy.context.scene.camera
cam.data.clip_end = 3000
print("clouds set: factor", os.environ.get("CLOUD_F", "0.30"), "crosses", os.environ.get("CROSS_P", "0.14"))
