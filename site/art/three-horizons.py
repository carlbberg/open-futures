"""The valley of Three Horizons: one place at eight moments, from a late evening to a clear morning.

The camera and the ground never move. The old tree loses its leaves and falls in the night, and something else grows.
What will stand there at the end is already in the first picture, small, on the right.

    python site/art/three-horizons.py <out> <wide|tall> <moments, such as 0,3,7> [width] [samples]   # a look, as PNG
    python site/art/three-horizons.py <out> <wide|tall> <moments, such as 0,3,7> 1920 64 final       # light, as EXR, for pack.py
"""
import sys
from kit import *

if "," in sys.argv[3]:  # Several moments, one after the other, in one turn.
    import runpy
    for one in sys.argv[3].split(","): sys.argv[3] = one; runpy.run_path(__file__, run_name="__main__")
    sys.exit()
OUT, VIEW, NOW = sys.argv[1], sys.argv[2], int(sys.argv[3])
W = int(sys.argv[4]) if len(sys.argv) > 4 else 640
SAMPLES = int(sys.argv[5]) if len(sys.argv) > 5 else 8
FINAL = len(sys.argv) > 6
RES, FAR = ("2k", "4k") if FINAL else ("1k", "2k")
H = W * 9 // 16 if VIEW == "wide" else W * 2

# ---------- The eight moments ----------
# sky, how strong, where the sun stands (from the right, 90 is straight ahead; height), its power and colour,
# leaves left, how far the old tree leans or has fallen (degrees), the height of the new tree in metres,
# how green, how many flowers, air: haze, mist in the valley, its two colours (away from and towards the sun)
KEYS = "sky power sun lamp colour leaves lean new green bloom haze mist cool warm".split()
MOMENTS = [dict(zip(KEYS, m)) for m in [
    ("qwantani_late_afternoon_puresky", 1.0, (113, 13), 5.0, (1, .72, .42), .80, 0, .40, .10, .05, .0011, .000, (.50, .50, .52), (1.5, .95, .52)),
    ("qwantani_sunset_puresky", 1.0, (110, 3), 2.6, (1, .50, .22), .50, 0, .50, .14, .07, .0014, .002, (.24, .21, .27), (1.2, .52, .22)),
    ("qwantani_dusk_2_puresky", 1.0, (108, -4), 0.0, (1, .5, .3), .22, 1.5, .70, .20, .10, .0014, .004, (.050, .066, .115), (.20, .13, .13)),
    ("qwantani_night_puresky", 1.0, (35, 38), .10, (.62, .76, 1), .05, 4, 1.0, .30, .16, .0012, .006, (.006, .010, .020), (.008, .012, .022)),
    ("qwantani_moonrise_puresky", 1.0, (35, 48), .12, (.62, .76, 1), .0, 80, 1.7, .42, .26, .0016, .012, (.012, .018, .032), (.018, .026, .042)),
    ("qwantani_dawn_puresky", 1.0, (66, -2), 0.0, (1, .7, .6), .0, 81, 2.7, .58, .42, .0016, .012, (.14, .17, .25), (.55, .36, .30)),
    ("qwantani_sunrise_puresky", 1.0, (64, 6), 3.0, (1, .66, .38), .0, 82, 4.4, .78, .68, .0012, .007, (.42, .46, .56), (1.5, .95, .60)),
    ("qwantani_morning_puresky", 1.25, (22, 27), 5.5, (1, .92, .78), .0, 83, 7.2, 1.0, 1.0, .0007, .0015, (.62, .72, .86), (1.1, 1.05, .95)),
]]
M = MOMENTS[NOW]
aim = lambda az, up: Vector((math.cos(math.radians(az)) * math.cos(math.radians(up)), math.sin(math.radians(az)) * math.cos(math.radians(up)), math.sin(math.radians(up))))
SUN = aim(*M["sun"])

s = start(W, H, SAMPLES, exposure=0)
s.cycles.transparent_max_bounces = 24

# ---------- The land: a meadow on a shoulder, a valley, and three ridges behind each other ----------

_r = np.random.default_rng(11)
_waves = [(_r.uniform(0, math.tau), _r.uniform(0, math.tau), 1.9 ** k) for k in range(9)]
def rough(x, y, size, octaves=6):
    """Hills without a pattern: waves in turned directions, one finer than the other."""
    h = 0
    for a, p, f in _waves[:octaves]:
        u = (x * math.cos(a) + y * math.sin(a)) * f / size; v = (-x * math.sin(a) + y * math.cos(a)) * f / size
        h = h + np.sin(u + p + 1.3 * np.sin(v * .7 + p * 2)) * np.cos(v * .8 + p) / f ** 1.02
    return h

def near(x, y):
    edge = np.clip((y - 20 - 3 * np.sin(x * .09)) / 40, 0, None)
    return .22 * rough(x, y, 9, 5) - 9 * edge ** 1.7 + .5 * np.exp(-((x + 7.5) ** 2 + (y - 18) ** 2) / 30) + np.clip(np.abs(x) - 14, 0, 40) * .035
def ridge(base, top, at, wide, size, lean):
    def f(x, y):
        crest = at + 60 * np.sin(x / size * .8 + lean)
        shape = np.exp(-((y - crest) / wide) ** 2)
        return base + top * shape * (.80 + .34 * rough(x + lean * 900, y * .7, size, 8) + lean * x / size * .16) + top * .05 * rough(x, y, size * .2, 6)
    return f
R1, R2, R3 = ridge(-26, 34, 260, 90, 120, -.35), ridge(-30, 88, 620, 190, 260, .55), ridge(-30, 260, 1700, 480, 620, -.2)

meadow = surface("aerial_grass_rock", RES, 5, tint=(.62, .52, .36)); slope = surface("aerial_grass_rock", RES, 70, bump=.4, tint=(.75, .8, .7))
ground(near, x=(-46, 46), y=(-14, 60), steps=(300, 260), material=meadow, name="near")
ground(R1, x=(-330, 330), y=(56, 420), steps=(420, 220), material=slope, name="first ridge")
ground(R2, x=(-800, 800), y=(400, 1000), steps=(420, 160), material=slope, name="second ridge")
ground(R3, x=(-2300, 2300), y=(950, 2600), steps=(460, 160), material=slope, name="third ridge")
z = lambda f, x, y: float(f(np.array(float(x)), np.array(float(y))))

# ---------- Leaves that fall ----------

def nodes(m): return m.node_tree.nodes, m.node_tree.links
def solid(m):
    """The socket that says where a leaf is and where it is cut away, or None for a solid thing."""
    n, l = nodes(m)
    for x in n:
        if x.type in ("GROUP", "BSDF_PRINCIPLED") and "Alpha" in x.inputs and x.inputs["Alpha"].links: return x.inputs["Alpha"].links[0].from_socket
    for x in n:
        if x.type == "BSDF_TRANSPARENT" and x.outputs[0].links and x.outputs[0].links[0].to_node.type == "MIX_SHADER":
            mix = x.outputs[0].links[0].to_node; fac = mix.inputs[0].links
            if not fac: continue
            if mix.inputs[1].links[0].from_node == x: return fac[0].from_socket
            k = n.new("ShaderNodeMath"); k.operation = "SUBTRACT"; k.inputs[0].default_value = 1; l.new(fac[0].from_socket, k.inputs[1]); return k.outputs[0]
def surface_of(m): return next(x for x in m.node_tree.nodes if x.type == "OUTPUT_MATERIAL" and x.inputs["Surface"].links).inputs["Surface"]
KEEP = {}
def thin(m, keep, turn=None, how=0.0):
    """Keeps a part of the leaves, each one whole, and turns the colour of the rest."""
    n, l = nodes(m); g = n.new("ShaderNodeNewGeometry"); c = n.new("ShaderNodeMath"); c.operation = "LESS_THAN"; c.inputs[1].default_value = keep; l.new(g.outputs["Random Per Island"], c.inputs[0])
    KEEP[m.name] = c.outputs[0]; s_ = surface_of(m); x = n.new("ShaderNodeMixShader"); t_ = n.new("ShaderNodeBsdfTransparent")
    l.new(c.outputs[0], x.inputs[0]); l.new(t_.outputs[0], x.inputs[1]); l.new(s_.links[0].from_socket, x.inputs[2]); l.new(x.outputs[0], s_)
    if turn: colour(m, turn, how)
def colour(m, to, how, bright=2.4):
    """Moves the colour of a surface, but keeps its light and dark."""
    n, l = nodes(m)
    for k in [k for k in l if k.to_socket.name in ("Diffuse", "Diffuse Dead", "Base Color", "Translucency") or (k.to_socket.name == "Color" and k.to_node.type.startswith("BSDF"))]:
        src, dst = k.from_socket, k.to_socket
        grey = n.new("ShaderNodeHueSaturation"); grey.inputs["Saturation"].default_value = 0; grey.inputs["Value"].default_value = bright; l.new(src, grey.inputs["Color"])
        t = n.new("ShaderNodeMix"); t.data_type = "RGBA"; t.blend_type = "MULTIPLY"; t.inputs["Factor"].default_value = 1; t.inputs["B"].default_value = (*to, 1); l.new(grey.outputs[0], t.inputs["A"])
        x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; x.inputs["Factor"].default_value = how; l.new(src, x.inputs["A"]); l.new(t.outputs["Result"], x.inputs["B"]); l.new(x.outputs["Result"], dst)
def own(box, name):
    """A copy with its own materials, so that one tree can change and the others don't."""
    new = bpy.data.collections.new(name); done = {}
    for o in box.objects:
        c = o.copy(); c.data = o.data.copy(); new.objects.link(c)
        for i, m in enumerate(c.data.materials):
            if m not in done: done[m] = m.copy()
            c.data.materials[i] = done[m]
    return new, {m.name: done[m] for m in done}

# ---------- The old tree ----------

OLD = (-6.9, 18)
old, mats = own(model("island_tree_02", RES, "island_tree_02_LOD0"), "old")
for name, m in mats.items():
    if "leaves" in name: thin(m, M["leaves"], (.62, .33, .07), .35 + .5 * min(1, NOW / 3))
    elif "branches" in name: thin(m, 1 if NOW < 4 else max(.25, 1 - .22 * (NOW - 3)))
    if NOW > 4 and "leaves" not in name: colour(m, (.30, .36, .16), .16 * (NOW - 4))
at = (OLD[0], OLD[1], z(near, *OLD) - .15 - .1 * max(0, NOW - 4))
fall = math.radians(M["lean"])
if NOW < 4: place(old, at, turn=2.5, scale=3.0, tilt=(0, fall))
else:
    e = place(old, (at[0] + .4, at[1] - .5, at[2] + .55 - .12 * (NOW - 4)), turn=2.5, scale=3.0)
    e.rotation_mode = "QUATERNION"
    from mathutils import Quaternion
    e.rotation_quaternion = Quaternion(Vector((.35, 1, 0)).normalized(), fall) @ Quaternion((0, 0, 1), 2.5)
    place(model("tree_stump_01", RES), (at[0] - .5, at[1] + .2, at[2] - .1), turn=1, scale=1.7)

# ---------- What comes ----------

rnd = np.random.default_rng(5)
new, mats = own(model("jacaranda_tree", RES, "jacaranda_tree_LOD0"), "new")
for name, m in mats.items():
    if "leaves" in name: colour(m, (.60, .40, 1.0), .8 * max(0, M["bloom"] - .3) / .7, 3.6)
NEW = [(6.0, 13.0, 1.0, .4), (13.5, 24, .72, 2.1), (3.2, 24, .5, 4.0), (15.5, 17, .8, 5.0)]
for x, y, k, turn in NEW:
    place(new, (x, y, z(near, x, y) - .03), turn=turn, scale=M["new"] * k / 19.3)

# ---------- Grass and flowers ----------

green, bloom = M["green"], M["bloom"]
def meadow_points(n, x, y, seed, power=1.0):
    q = np.random.default_rng(seed); ys = y[0] + (y[1] - y[0]) * q.random(n) ** power; half = 4 + ys * (.78 if VIEW == "wide" else .55)
    return [(float(a), float(b)) for a, b in zip(q.uniform(-1, 1, n) * half, ys)]
G = [model("grass_medium_01", part=p) for p in ("tall_a_LOD0", "tall_b_LOD0", "mid_c_LOD0", "small_a_LOD0")]
y0 = 2.0 if VIEW == "wide" else -12
pts = [(x, y, z(near, x, y)) for x, y in meadow_points(15000 if VIEW == "wide" else 19000, None, (y0, 46), 21, 1.35)]
scatter(G, pts, seed=3, scale=(1.0, 2.3))
FLOWERS = ["celandine_01", "flower_ursinia", "flower_heliophila", "flower_empodium", "dandelion_01"]
def set_of(name):
    ps = [p for p in parts(name) if "LOD0" in p and "geo" not in p] or [p for p in parts(name) if "LOD" not in p]
    return [model(name, part=p) for p in ps[:3]]
F = [b for f in FLOWERS for b in set_of(f)]
q = np.random.default_rng(8)
for x, y in meadow_points(4200, None, (y0 + .8, 30), 22, 1.3):
    late = q.random(); b = F[q.integers(len(F))]; turn, k = q.uniform(0, math.tau), q.uniform(1.0, 1.9)
    grown = np.clip((bloom - late * .9) * 4, 0, 1) * (1 if x > -2 else .8)
    if grown > .05: place(b, (x, y, z(near, x, y)), turn, k * grown)
ferns = [model("fern_02", part=p) for p in ("fern_02_a", "fern_02_b", "fern_02_c")]
for x, y in zip(q.normal(-3.4, 3.2, 46), q.normal(13.2, 1.5, 46)):
    late, turn, k = q.random(), q.uniform(0, math.tau), q.uniform(.7, 1.5)
    grown = np.clip((bloom - .15 - late * .7) * 3, 0, 1)
    if grown > .05: place(ferns[q.integers(3)], (x, y, z(near, x, y) - .02), turn, k * grown)
rocks = [model("rock_moss_set_01", part=p) for p in parts("rock_moss_set_01")[:5]]
for x, y, k in ((-1.9, 9.2, .55), (-1.2, 9.7, .3), (8.8, 10.8, .5), (2.4, 19, .8), (-10, 12.5, .7), (14, 26, 1.2)):
    place(rocks[q.integers(5)], (x, y, z(near, x, y) - .1), q.uniform(0, 6), k)
for m in bpy.data.materials:
    if m.name.startswith("grass_medium"): colour(m, (.52, .37, .15), .72 * (1 - green)) 

# ---------- Woods on the ridges ----------

wood = model("tree_small_02", "1k", "tree_small_02_LOD0"); wood2 = model("island_tree_01", "1k", "island_tree_01_LOD0"); fir = model("fir_sapling_medium", "1k", "fir_sapling_medium_a_LOD0")
q = np.random.default_rng(9)
def woods(f, n, x, y, size, seed, dense):
    q = np.random.default_rng(seed)
    for _ in range(n):
        a, b = q.uniform(*x), q.uniform(*y)
        if rough(a + seed * 77, b, dense, 4) < .1: continue
        place([wood, wood2, fir][q.choice(3, p=(.4, .3, .3))], (a, b, z(f, a, b) - .2), q.uniform(0, 6), q.uniform(*size))
woods(R1, 1500, (-230, 230), (70, 290), (1.2, 2.4), 1, 40)
woods(R2, 2600, (-560, 560), (430, 700), (1.6, 3.0), 2, 90)
woods(near, 26, (-30, 30), (40, 58), (.7, 1.3), 3, 8)

# ---------- A few people live here ----------

if 1 <= NOW <= 5:
    lit = plain("window", (1, .62, .28), glow={1: 6, 2: 5, 3: 1.2, 4: 1.0, 5: 3}[NOW]); lit["window"] = 1
    for a, b in ((-28, 118), (-24, 121), (-19.5, 117), (14, 150), (19, 148), (58, 170), (-70, 160)):
        if NOW in (4, 5) and a < -20: continue
        bpy.ops.mesh.primitive_cube_add(size=1, location=(a, b, z(R1, a, b) + 2.0)); o = bpy.context.object; o.scale = (.75, .3, .8); o.data.materials.append(lit)

# ---------- Sky ----------

name = M["sky"]; f = files(name)["hdri"]; small = image(f["1k"]["hdr"]["url"], CACHE / name / Path(f["1k"]["hdr"]["url"]).name)
w_, h_ = small.size; a = np.empty(w_ * h_ * small.channels, np.float32); small.pixels.foreach_get(a); a = a.reshape(h_, w_, small.channels)[..., :3].sum(-1)
v, u = np.unravel_index(np.argmax(a), a.shape); there = (.5 - (u + .5) / w_) * math.tau
print("sky", name, "sun at height", round((v / h_ - .5) * 180, 1), "mean", round(float(a[h_ // 2:].mean() / 3), 4), "max", round(float(a.max() / 3), 1))
w = sky(name, "8k" if FINAL else "4k", M["power"], turn=there - math.radians(M["sun"][0]))
if M["lamp"]: light("SUN", (0, 0, 30), M["lamp"], M["colour"], look=Vector((0, 0, 30)) - SUN, radius=math.radians(1.2 if NOW not in (3, 4) else 2))

# ---------- Air: haze with distance, mist where the land is low ----------

g = bpy.data.node_groups.new("air", "ShaderNodeTree")
for n_, t_ in (("much", "NodeSocketFloat"), ("rest", "NodeSocketFloat"), ("colour", "NodeSocketColor")): g.interface.new_socket(n_, in_out="OUTPUT", socket_type=t_)
n, l = g.nodes, g.links
def num(op, a, b=None, c=None):
    m = n.new("ShaderNodeMath"); m.operation = op
    for i, x in enumerate((a, b, c)):
        if x is None: continue
        if isinstance(x, (int, float)): m.inputs[i].default_value = x
        else: l.new(x, m.inputs[i])
    return m.outputs[0]
geo, cam, path, out = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeCameraData"), n.new("ShaderNodeLightPath"), n.new("NodeGroupOutput")
xyz = n.new("ShaderNodeSeparateXYZ"); l.new(geo.outputs["Position"], xyz.inputs[0]); far = cam.outputs["View Distance"]
patch = n.new("ShaderNodeTexNoise"); patch.inputs["Scale"].default_value = 1 / 55; patch.inputs["Detail"].default_value = 3; l.new(geo.outputs["Position"], patch.inputs["Vector"])
low = num("EXPONENT", num("MULTIPLY", num("MAXIMUM", num("ADD", xyz.outputs["Z"], 16), 0), -1 / 9))
mist_ = num("MULTIPLY", num("MULTIPLY", low, M["mist"]), num("ADD", num("MULTIPLY", patch.outputs[0], 2.4), -.35))
tau = num("MULTIPLY", num("MAXIMUM", num("SUBTRACT", far, 12), 0), num("ADD", num("MAXIMUM", mist_, 0), M["haze"]))
much = num("MULTIPLY", num("SUBTRACT", 1, num("EXPONENT", num("MULTIPLY", tau, -1))), path.outputs["Is Camera Ray"])
dot = n.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"; l.new(geo.outputs["Incoming"], dot.inputs[0]); dot.inputs[1].default_value = -Vector((SUN.x, SUN.y, max(SUN.z, 0))).normalized()
tosun = num("POWER", num("MAXIMUM", dot.outputs["Value"], 0), 6)
mixc = n.new("ShaderNodeMix"); mixc.data_type = "RGBA"; l.new(tosun, mixc.inputs["Factor"]); mixc.inputs["A"].default_value = (*M["cool"], 1); mixc.inputs["B"].default_value = (*M["warm"], 1)
l.new(much, out.inputs[0]); l.new(num("SUBTRACT", 1, much), out.inputs[1]); l.new(mixc.outputs["Result"], out.inputs[2])

def breathe(m):
    """Puts the air in front of a surface, but not in front of the holes between its leaves."""
    global n, l
    try: s_ = surface_of(m)
    except StopIteration: return
    a = solid(m); n, l = nodes(m); air = n.new("ShaderNodeGroup"); air.node_tree = g; e = n.new("ShaderNodeEmission"); l.new(air.outputs["colour"], e.inputs["Color"])
    f = air.outputs["much"]
    if a: f = num("MULTIPLY", f, a)
    if m.name in KEEP: f = num("MULTIPLY", f, KEEP[m.name])
    x = n.new("ShaderNodeMixShader"); l.new(f, x.inputs[0]); l.new(s_.links[0].from_socket, x.inputs[1]); l.new(e.outputs[0], x.inputs[2]); l.new(x.outputs[0], s_)
for m in bpy.data.materials:
    if m.node_tree and not m.get("window"): breathe(m)

# The sky fades into the same air at the horizon, and gets stars at night.
n, l = w.node_tree.nodes, w.node_tree.links; back = n["Background"]; was = back.inputs["Color"].links[0].from_socket
co = n.new("ShaderNodeTexCoord"); xyz = n.new("ShaderNodeSeparateXYZ"); l.new(co.outputs["Generated"], xyz.inputs[0]); path = n.new("ShaderNodeLightPath")
dot = n.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"; l.new(co.outputs["Generated"], dot.inputs[0]); dot.inputs[1].default_value = Vector((SUN.x, SUN.y, max(SUN.z, 0))).normalized()
mixc = n.new("ShaderNodeMix"); mixc.data_type = "RGBA"; l.new(num("POWER", num("MAXIMUM", dot.outputs["Value"], 0), 6), mixc.inputs["Factor"]); mixc.inputs["A"].default_value = (*M["cool"], 1); mixc.inputs["B"].default_value = (*M["warm"], 1)
haze = num("MULTIPLY", num("EXPONENT", num("MULTIPLY", num("MAXIMUM", xyz.outputs["Z"], 0), -14 if NOW != 7 else -9)), num("MULTIPLY", path.outputs["Is Camera Ray"], .85))
x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; l.new(haze, x.inputs["Factor"]); l.new(was, x.inputs["A"]); l.new(mixc.outputs["Result"], x.inputs["B"]); l.new(x.outputs["Result"], back.inputs["Color"])

# ---------- The camera ----------

eye = z(near, 0, 0) + 1.75
if VIEW == "wide": camera((0, 0, eye), (0, 20, eye + 1.75), lens=27)
else: camera((-.6, -9.5, z(near, 0, -9.5) + 1.8), (-.3, 14, 2.2), lens=26)
s.view_settings.exposure = {0: -.3, 1: .2, 2: 1.4, 3: 3.4, 4: 3.2, 5: 1.4, 6: 0, 7: -.4}[NOW]

Path(OUT).mkdir(parents=True, exist_ok=True)
if FINAL:
    from kit import _exr
    with Clock(): _exr(f"{OUT}/{VIEW}-{NOW}.exr")
else: shoot(f"{OUT}/{VIEW}-{NOW}.png")
