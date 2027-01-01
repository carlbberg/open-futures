"""The valley of Three Horizons: one place at eight moments, from a late evening to a clear morning.

Between the last three there are two more, seen only while time moves, so that the new tree grows and doesn't jump.
The camera and the ground never move. The old tree loses its leaves and falls in the night, and something else grows.
What will stand there at the end is already in the first picture, small, on the right.

    python site/art/three-horizons.py <out> <wide|tall> <moments, such as 0,3,7> [width] [samples]   # a look, as PNG
    python site/art/three-horizons.py <out> <wide|tall> <moments, such as 0,3,7> 1920 64 final       # light, as EXR
    python site/art/three-horizons.py <out> pack                                                     # those EXR as pictures for the page. Then: npx prettier --write site
"""
import json, sys
from kit import *

STEPS = ["0", "1", "2", "3", "4", "5", "5.5", "6", "6.5", "7"]  # Every picture, in the order of time.
GLASS = "6", .16, 0, .78  # For the first page: the moment, the left and top edge of the cut, and its width.
if sys.argv[2] == "pack":
    from PIL import Image
    HERE = Path(__file__).parents[1] / "three-horizons"; small = lambda a, w, h: np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32)).resize((w, h), Image.LANCZOS)) for c in range(3)], -1).clip(0)
    def glow(a, lit):
        """The light of the brightest parts runs over a little, as in a lens."""
        h, w, _ = a.shape; k = w if w > h else h // 2; p90 = np.percentile(a, 90)
        def soft(x, size):
            x = small(x, w // 4, h // 4); r = max(1, size // 4); k_ = np.exp(-(np.arange(-3 * r, 3 * r + 1) / r) ** 2 / 2); k_ /= k_.sum()
            for axis in (0, 1): x = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 3 * r, mode="edge"), k_, "valid"), axis, x)
            return small(x, w, h)
        # A lit window far away is a small, dull point: bright ones looked like the lights that one can touch. The sun and the moon are large, and stay as they are.
        on = (a.max(-1, keepdims=True) > 5 * p90) * np.ones(3) * lit; on = on * (soft(on, k // 60) < .25); b = on * a * np.minimum(1, 2.6 * p90 / np.maximum(a.max(-1, keepdims=True), 1e-9)); a = a * (1 - on) + .45 * b + .7 * soft(b, 4)
        return a * .89 + soft(np.minimum(a, 40 * p90), k // 90) * .06 + soft(np.minimum(a, 40 * p90), k // 24) * .05
    def agx(c):
        """As in plate.ts, for the picture on the first page."""
        M1 = np.array([[.842479, .0423283, .0423757], [.0784336, .8784686, .0784336], [.0792237, .0791661, .8791430]]); M2 = np.array([[1.196879, -.0528969, -.0529716], [-.0980209, 1.1519031, -.0980435], [-.0990297, -.0989612, 1.1510737]])
        c = np.clip((np.log2(np.maximum(c @ M1, 1e-10)) + 12.47393) / 16.5, 0, 1); a = c * c; b = a * a
        c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + .4298 * a + .1191 * c - .00232; y = (c @ np.array([.2126, .7152, .0722]))[..., None]
        return np.clip((y + 1.12 * (np.maximum(c, 0) ** 1.18 - y)) @ M2, 0, 1)
    told = {}
    for view in ("wide", "tall"):
        whites, airs = [], []
        for i in STEPS:
            f = Path(sys.argv[1]) / f"{view}-{i}.exr"
            if not f.exists(): print("not there yet:", f); whites.append(1); airs.append([.3, .32, .38]); continue
            a = glow(linear(f), 1 <= float(i) < 5.1); h, w, _ = a.shape; white = float(np.clip(np.percentile(a, 99.8) * 1.3, .3, 4.5))
            top = a.max(-1, keepdims=True); warm = 0 if i == "4" else .65; a = warm * a * np.minimum(1, white / np.maximum(top, 1e-9)) + (1 - warm) * np.minimum(a, white)  # A lit window stays warm, and the moon stays white.
            much = 95 if np.median(a) < .05 * white else 82 if "." in i else 87; pack({i: a}, HERE / "place", view, much, white)  # Blocks show in a dark sky first.
            sw = 640 if view == "wide" else 400; pack({i: small(a, sw, sw * h // w)}, HERE / "place", f"{view}-small", 72, white)
            whites.append(round(white, 4)); row = a[int(h * (.60 if view == "wide" else .5))]; airs.append([round(float(v), 4) for v in np.median(row, 0)])
            if view == "wide" and i == GLASS[0]:
                x, y, k = GLASS[1:]; cut = agx(a)[int(y * h):int(y * h) + round(k * w / 1.4), int(x * w):int(x * w) + round(k * w)]
                Image.fromarray((cut * 255 + .5).astype(np.uint8)).resize((1400, 1000), Image.LANCZOS).save(HERE / "glass.webp", quality=80, method=6)
        told[view] = {"white": whites, "air": airs}
    (HERE / "place/light.json").write_text(json.dumps(told) + "\n"); print(told)
    sys.exit()

if "," in sys.argv[3]:  # Several moments in one turn. Each one gets its own process, because Blender keeps the memory of the last.
    import subprocess
    wait_for_turn()
    for one in sys.argv[3].split(","): subprocess.run([sys.executable, __file__, *sys.argv[1:3], one, *sys.argv[4:]], env={**os.environ, "HAS_TURN": "1"})
    sys.exit()
import kit
if os.environ.get("HAS_TURN"): kit._turn = True
OUT, VIEW, NOW = sys.argv[1], sys.argv[2], float(sys.argv[3])
W = int(sys.argv[4]) if len(sys.argv) > 4 else 640
SAMPLES = int(sys.argv[5]) if len(sys.argv) > 5 else 8
FINAL = len(sys.argv) > 6
RES, FAR = ("2k", "4k") if FINAL else ("1k", "2k")
H = W * 9 // 16 if VIEW == "wide" else round(W / .42)  # A phone needs sky for words, and grass for the card.

# ---------- The eight moments ----------
# sky, how bright, its tint, where its light stands (90 is straight ahead, 0 is to the right),
# leaves left, how far the old tree leans or has fallen (degrees), the height of the new tree in metres,
# how green, how many flowers, haze, and mist in the valley
KEYS = "sky power tint az leaves lean new green bloom haze mist".split()
MOMENTS = {float(k): dict(zip(KEYS, m)) for k, m in zip(STEPS, [
    ("qwantani_late_afternoon_puresky", .85, (1.42, .98, .56), 116, .95, 0, .40, .10, .05, .0012, .001),
    ("qwantani_sunset_puresky", .62, (1.10, .93, .82), 113, .55, 0, .50, .14, .07, .0013, .002),
    ("qwantani_dusk_2_puresky", .30, (.86, .94, 1.12), 112, .25, 1.5, .70, .20, .10, .0012, .003),
    ("qwantani_night_puresky", .12, (.50, .80, 1.45), 82, .06, 4, 1.0, .30, .16, .0010, .004),
    ("qwantani_moonrise_puresky", .16, (.70, .88, 1.15), 60, .0, 80, 1.7, .42, .26, .0016, .010),
    ("qwantani_dawn_puresky", .40, (1.10, .93, .93), 64, .0, 81, 2.7, .58, .42, .0014, .009),
    ("qwantani_sunrise_puresky", .50, (1.22, .95, .80), 63, .0, 81.5, 3.45, .68, .55, .0013, .008),
    ("qwantani_sunrise_puresky", .68, (1.28, .97, .74), 62, .0, 82, 4.4, .78, .68, .0011, .005),
    ("qwantani_morning_puresky", .62, (1.16, .97, .80), 30, .0, 82.5, 5.7, .90, .85, .0009, .003),
    ("qwantani_morning_puresky", .86, (1.16, .99, .84), -8, .0, 83, 7.2, 1.0, 1.0, .0004, .0008),
])}
M = MOMENTS[NOW]
# How bright a sky is, where its light comes from, and which colour it has at the horizon, away from the light and near it.
def read_sky(name):
    u = files(name)["hdri"]["1k"]["hdr"]["url"]; a = linear(get(u, CACHE / name / Path(u).name)); h, w, _ = a.shape
    v, x = np.unravel_index(np.argmax(a.sum(-1)), (h, w)); low = np.minimum(a[h // 2 - 26:h // 2 - 4], 6).mean(0); s_ = lambda c: np.roll(low, w // 2 - x, 0)[c]
    return (.5 - (x + .5) / w) * math.tau, max(1.0, 90 - (v + .5) / h * 180), s_(slice(0, w // 5)).mean(0), s_(slice(w // 2 - 40, w // 2 + 40)).mean(0)
aim = lambda az, up: Vector((math.cos(math.radians(az)) * math.cos(math.radians(up)), math.sin(math.radians(az)) * math.cos(math.radians(up)), math.sin(math.radians(up))))

s = start(W, H, SAMPLES, exposure=0)
s.cycles.transparent_max_bounces = 64; s.cycles.adaptive_threshold = .012 if FINAL else .03
THERE, UP, COOL, WARM = read_sky(M["sky"]); SUN = aim(M["az"], UP); COOL, WARM = (tuple(float(c * k * M["power"]) for c, k in zip(x, M["tint"])) for x in (COOL, WARM))
print("the light stands", round(UP, 1), "degrees high, the air is", np.round(COOL, 3), np.round(WARM, 3))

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
import time; _t = time.time()
def tell(what): print(f"{what}: {time.time() - _t:.0f} s", flush=True)
R1, R2, R3 = ridge(-26, 34, 260, 90, 120, -.35), ridge(-30, 88, 620, 190, 260, .55), ridge(-30, 260, 1700, 480, 620, -.2)

meadow = surface("aerial_grass_rock", RES, 5, tint=(.50, .41, .27)); slope = surface("aerial_grass_rock", RES, 70, bump=.4, tint=(.75, .8, .7))
ground(near, x=(-46, 46), y=(-14, 60), steps=(300, 260), material=meadow, name="near")
ground(R1, x=(-330, 330), y=(56, 420), steps=(420, 220), material=slope, name="first ridge")
ground(R2, x=(-800, 800), y=(400, 1000), steps=(420, 160), material=slope, name="second ridge")
ground(R3, x=(-2300, 2300), y=(950, 2600), steps=(460, 160), material=slope, name="third ridge")
z = lambda f, x, y: float(f(np.array(float(x)), np.array(float(y))))

# ---------- Thousands of things ----------

_heap = {}
def put(box, at, turn=0.0, size=1.0, tilt=(0, 0)):
    """Like place(), for things that come in thousands: they are only noted here, and `plant` sets them all at once."""
    _heap.setdefault(box, []).append((*at, tilt[0], tilt[1], turn, size))
def plant():
    for box, rows in _heap.items():
        a = np.array(rows, np.float32); m = bpy.data.meshes.new(f"many {box.name}"); m.from_pydata(a[:, :3].tolist(), [], [])
        m.attributes.new("turn", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", a[:, 3:6].ravel()); m.attributes.new("size", "FLOAT", "POINT").data.foreach_set("value", a[:, 6])
        o = bpy.data.objects.new(m.name, m); bpy.context.scene.collection.objects.link(o); t = bpy.data.node_groups.new(m.name, "GeometryNodeTree")
        t.interface.new_socket("g", in_out="INPUT", socket_type="NodeSocketGeometry"); t.interface.new_socket("g", in_out="OUTPUT", socket_type="NodeSocketGeometry")
        n, l = t.nodes, t.links; i, e, c = n.new("GeometryNodeInstanceOnPoints"), n.new("NodeGroupOutput"), n.new("GeometryNodeCollectionInfo"); c.inputs["Collection"].default_value = box; c.transform_space = "ORIGINAL"
        r, s_ = n.new("GeometryNodeInputNamedAttribute"), n.new("GeometryNodeInputNamedAttribute"); r.data_type = "FLOAT_VECTOR"; r.inputs["Name"].default_value = "turn"; s_.data_type = "FLOAT"; s_.inputs["Name"].default_value = "size"
        l.new(n.new("NodeGroupInput").outputs[0], i.inputs["Points"]); l.new(c.outputs[0], i.inputs["Instance"]); l.new(r.outputs[0], i.inputs["Rotation"]); l.new(s_.outputs[0], i.inputs["Scale"]); l.new(i.outputs[0], e.inputs[0])
        o.modifiers.new("many", "NODES").node_group = t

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
def thin(m, keep, turn=None, how=0.0, low=None):
    """Keeps a part of the leaves, each one whole, and turns the colour of the rest. None hang lower than `low`, in metres of the scan."""
    n, l = nodes(m); g = n.new("ShaderNodeNewGeometry"); c = n.new("ShaderNodeMath"); c.operation = "LESS_THAN"; c.inputs[1].default_value = keep; l.new(g.outputs["Random Per Island"], c.inputs[0])
    if low is not None:
        p = n.new("ShaderNodeTexCoord"); z_ = n.new("ShaderNodeSeparateXYZ"); l.new(p.outputs["Object"], z_.inputs[0]); a_, b_ = n.new("ShaderNodeMath"), n.new("ShaderNodeMath")
        a_.operation, b_.operation = "GREATER_THAN", "MULTIPLY"; a_.inputs[1].default_value = low; l.new(z_.outputs["Z"], a_.inputs[0]); l.new(a_.outputs[0], b_.inputs[0]); l.new(c.outputs[0], b_.inputs[1]); c = b_
    c.name = "keep"; s_ = surface_of(m); x = n.new("ShaderNodeMixShader"); t_ = n.new("ShaderNodeBsdfTransparent")
    l.new(c.outputs[0], x.inputs[0]); l.new(t_.outputs[0], x.inputs[1]); l.new(s_.links[0].from_socket, x.inputs[2]); l.new(x.outputs[0], s_)
    if turn: colour(m, turn, how)
def shorten(m, far):
    """Twigs break from their ends. To take whole ones away by chance would leave pieces in the air."""
    n, l = nodes(m); p = n.new("ShaderNodeTexCoord"); d = n.new("ShaderNodeVectorMath"); d.operation = "LENGTH"; l.new(p.outputs["Object"], d.inputs[0])
    c = n.new("ShaderNodeMath"); c.operation = "LESS_THAN"; c.name = "keep"; l.new(d.outputs["Value"], c.inputs[0]); c.inputs[1].default_value = far
    s_ = surface_of(m); x = n.new("ShaderNodeMixShader"); l.new(c.outputs[0], x.inputs[0]); l.new(n.new("ShaderNodeBsdfTransparent").outputs[0], x.inputs[1]); l.new(s_.links[0].from_socket, x.inputs[2]); l.new(x.outputs[0], s_)
def colour(m, to, how, bright=2.4):
    """Moves the colour of a surface, but keeps its light and dark."""
    n, l = nodes(m)
    for k in [k for k in l if k.to_socket.name in ("Diffuse", "Diffuse Dead", "Base Color", "Translucency") or (k.to_socket.name == "Color" and k.to_node.type.startswith("BSDF"))]:
        src, dst = k.from_socket, k.to_socket
        grey = n.new("ShaderNodeHueSaturation"); grey.inputs["Saturation"].default_value = 0; grey.inputs["Value"].default_value = bright; l.new(src, grey.inputs["Color"])
        t = n.new("ShaderNodeMix"); t.data_type = "RGBA"; t.blend_type = "MULTIPLY"; t.inputs["Factor"].default_value = 1; t.inputs["B"].default_value = (*to, 1); l.new(grey.outputs[0], t.inputs["A"])
        x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; x.inputs["Factor"].default_value = how; l.new(src, x.inputs["A"]); l.new(t.outputs["Result"], x.inputs["B"]); l.new(x.outputs["Result"], dst)
def clear(m): n, l = nodes(m); l.new(n.new("ShaderNodeBsdfTransparent").outputs[0], surface_of(m)); m["clear"] = 1
def own(box, name):
    """A copy with its own materials, so that one tree can change and the others don't."""
    new = bpy.data.collections.new(name); done = {}
    for o in box.objects:
        c = o.copy(); new.objects.link(c)
        for slot in c.material_slots:
            m = slot.material; slot.link = "OBJECT"
            if m not in done: done[m] = m.copy()
            slot.material = done[m]
    return new, {m.name: done[m] for m in done}

tell("land")
# ---------- The old tree ----------

OLD = (-6.9, 18) if VIEW == "wide" else (-5.5, 18)
autumn = lambda m: thin(m, M["leaves"], (.62, .33, .07), .35 + .5 * min(1, NOW / 3))
old, mats = own(model("island_tree_02", RES, "island_tree_02_LOD0"), "old")
for name, m in mats.items():
    if "leaves" in name: autumn(m)
    elif "branches" in name and NOW > 3: shorten(m, {4: 3.9, 5: 3.5, 5.5: 3.35, 6: 3.2, 6.5: 3.1, 7: 2.95}[NOW])
    if NOW > 4 and "leaves" not in name: colour(m, (.30, .36, .16), .16 * (NOW - 4))
at = (OLD[0], OLD[1], z(near, *OLD) - .15 - .1 * max(0, NOW - 4))
fall = math.radians(M["lean"])
full, extra = own(model("island_tree_02", RES, "island_tree_02_LOD1"), "full")  # The same leaves once more, turned a little, so that the crown is full.
for name, m in extra.items():
    if "leaves" not in name: clear(m)
    else: autumn(m)
if NOW < 4: place(old, at, turn=2.5, scale=3.0, tilt=(0, fall)); place(full, (at[0] + .1, at[1], at[2]), turn=2.75, scale=2.95, tilt=(0, fall))
else:
    e = place(old, (at[0] + .4, at[1] - .5, at[2] + .55 - .12 * (NOW - 4)), turn=2.5, scale=3.0)
    e.rotation_mode = "QUATERNION"
    from mathutils import Quaternion
    e.rotation_quaternion = Quaternion(Vector((.35, 1, 0)).normalized(), fall) @ Quaternion((0, 0, 1), 2.5)
    place(model("tree_stump_01", RES), (at[0] - .5, at[1] + .2, at[2] - .1), turn=1, scale=1.7)

# ---------- What comes ----------

rnd = np.random.default_rng(5)
def bloom_of(m, keep):
    """The leaves turn into flowers, and more light comes through them. Without this, the asset lays a yellow noise over them."""
    open_ = max(0, M["bloom"] - .3) / .7; colour(m, (.86, .74, .98), .80 * open_, 4.2)
    for x in m.node_tree.nodes:
        if x.type != "GROUP": continue
        x.inputs["Translucency"].default_value = .6; t_ = x.node_tree; k = t_.nodes["Mix.001"].inputs["Factor"]
        if k.links: t_.links.remove(k.links[0])
        k.default_value = 0
    thin(m, 1 - (1 - keep) * open_, low=5.5 if NOW > 5.1 else None)
new, mats = own(model("jacaranda_tree", RES, "jacaranda_tree_LOD0"), "new")
for name, m in mats.items():
    if "leaves" in name: bloom_of(m, .84)
more, extra = own(model("jacaranda_tree", RES, "jacaranda_tree_LOD1"), "more")
for name, m in extra.items():
    if "leaves" not in name: clear(m)
    else: bloom_of(m, .3)
NEW = [(6.0, 13.0, 1.0, .4) if VIEW == "wide" else (4.6, 14.0, .95, .4), (13.5, 24, .72, 2.1), (3.2, 24, .5, 4.0), (15.5, 17, .8, 5.0)]
for x, y, k, turn in NEW:
    place(new, (x, y, z(near, x, y) - .03), turn=turn, scale=M["new"] * k / 19.3)
    if NOW > 3: place(more, (x, y, z(near, x, y) - .03), turn=turn + .5, scale=M["new"] * k / 19.3 * .97)

# ---------- Grass and flowers ----------

green, bloom = M["green"], M["bloom"]
EYE = 0 if VIEW == "wide" else -9.5
def meadow_points(n, x, y, seed, power=1.0):
    q = np.random.default_rng(seed); ys = y[0] + (y[1] - y[0]) * q.random(n) ** power; half = 4 + np.abs(ys - EYE) * (.78 if VIEW == "wide" else .42)
    return [(float(a), float(b)) for a, b in zip(q.uniform(-1, 1, n) * half, ys)]
G = [model("grass_medium_01", part=p) for p in ("tall_a_LOD0", "tall_b_LOD0", "mid_c_LOD0", "small_a_LOD0")]
y0 = 2.0 if VIEW == "wide" else -8.6
pts = [(x, y, z(near, x, y)) for x, y in meadow_points(15000 if VIEW == "wide" else 19000, None, (y0, 46), 21, 1.35)]
q = np.random.default_rng(3)
for p in pts: put(G[q.integers(len(G))], p, q.uniform(0, math.tau), q.uniform(1.0, 2.3), q.normal(0, .06, 2))
FLOWERS = ["celandine_01", "flower_ursinia", "flower_heliophila", "flower_empodium", "dandelion_01"]
def set_of(name):
    ps = [p for p in parts(name) if "LOD0" in p and "geo" not in p] or [p for p in parts(name) if "LOD" not in p]
    return [model(name, part=p) for p in ps[:3]]
F = [b for f in FLOWERS for b in set_of(f)]
q = np.random.default_rng(8)
drift = lambda x, y, k: rough(x + 31 * k, y * 1.5 + 17 * k, 7, 3)  # Flowers stand together with their own kind.
def flower(x, y, among, here):
    late = q.random(); b = among[q.integers(len(among))]; turn, k = q.uniform(0, math.tau), q.uniform(1.0, 1.9)
    grown = np.clip((bloom - late * .9) * 4, 0, 1) * (1 if x > -2 else .8)
    if grown > .05 and here: put(b, (x, y, z(near, x, y)), turn, k * grown)
for x, y in meadow_points(4200, None, (y0 + .8, 30), 22, 1.3): flower(x, y, F, NOW < 5.1 or drift(x, y, 0) > .55)
if NOW > 5.1:
    for i_, f in enumerate(FLOWERS):
        for x, y in meadow_points(3600, None, (y0 + .8, 34), 40 + i_, 1.25): flower(x, y, set_of(f), drift(x, y, i_ + 1) > (.2, .45, .35, .6, .2)[i_])
ferns = [model("fern_02", part=p) for p in ("fern_02_a", "fern_02_b", "fern_02_c")]
for x, y in zip(q.normal(-3.4, 3.2, 46), q.normal(13.2, 1.5, 46)):
    late, turn, k = q.random(), q.uniform(0, math.tau), q.uniform(.7, 1.5)
    grown = np.clip((bloom - .15 - late * .7) * 3, 0, 1)
    if grown > .05: put(ferns[q.integers(3)], (x, y, z(near, x, y) - .02), turn, k * grown)
rocks = [model("rock_moss_set_01", part=p) for p in parts("rock_moss_set_01")[:5]]
for x, y, k in ((-1.9, 9.2, .55), (-1.2, 9.7, .3), (8.8, 10.8, .5), (2.4, 19, .8), (-10, 12.5, .7), (14, 26, 1.2)):
    place(rocks[q.integers(5)], (x, y, z(near, x, y) - .1), q.uniform(0, 6), k)
for m in bpy.data.materials:
    if m.name.startswith("grass_medium"): colour(m, (.74, .50, .19), .8 * (1 - green), 3.2); colour(m, (.46, .72, .16), .7 * max(0, green - .4) / .6, 3.0)

tell("meadow")
# ---------- Woods on the ridges ----------

wood = model("tree_small_02", "1k", "tree_small_02_LOD1"); wood2 = model("island_tree_01", "1k", "island_tree_01_LOD1"); fir = model("fir_sapling_medium", "1k", "fir_sapling_medium_a_LOD1")
q = np.random.default_rng(9)
def woods(f, n, x, y, size, seed, dense):
    q = np.random.default_rng(seed)
    for _ in range(n):
        a, b = q.uniform(*x), q.uniform(*y)
        if rough(a + seed * 77, b, dense, 4) < .1: continue
        put([wood, wood2, fir][q.choice(3, p=(.4, .3, .3))], (a, b, z(f, a, b) - .2), q.uniform(0, 6), q.uniform(*size))
woods(R1, 1500, (-230, 230), (70, 290), (1.2, 2.4), 1, 40)
woods(R2, 2600, (-560, 560), (430, 700), (1.6, 3.0), 2, 90)
woods(near, 26, (-30, 30), (40, 58), (.7, 1.3), 3, 8)

plant()

# ---------- A few people live here ----------

if 1 <= NOW <= 5:
    lit = plain("window", (1, .62, .28), glow={1: 20, 2: 30, 3: 24, 4: 16, 5: 16}[NOW]); lit["window"] = 1
    for a, b in ((-31, 186), (-26, 193), (-17, 188), (12, 204), (24, 198), (31, 207), (62, 215), (-74, 200)):
        if NOW in (4, 5) and a < 0: continue
        bpy.ops.mesh.primitive_cube_add(size=1, location=(a, b, z(R1, a, b) + 3.5)); o = bpy.context.object; o.scale = (.9, .3, .8); o.data.materials.append(lit)

tell("woods")
# ---------- Sky ----------

w = sky(M["sky"], "8k" if FINAL else "2k", M["power"], turn=THERE - math.radians(M["az"]), tint=M["tint"])

if NOW in (3, 4): light("SUN", (0, 0, 30), {3: .32, 4: .14}[NOW], (.60, .74, 1), look=Vector((0, 0, 30)) - aim(-60, 38), radius=.3)  # The moon, high behind us.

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
mixc = n.new("ShaderNodeMix"); mixc.data_type = "RGBA"; l.new(tosun, mixc.inputs["Factor"]); mixc.inputs["A"].default_value = (*COOL, 1); mixc.inputs["B"].default_value = (*WARM, 1)
l.new(much, out.inputs[0]); l.new(num("SUBTRACT", 1, much), out.inputs[1]); l.new(mixc.outputs["Result"], out.inputs[2])

def breathe(m):
    """Puts the air in front of a surface, but not in front of the holes between its leaves."""
    global n, l
    try: s_ = surface_of(m)
    except StopIteration: return
    a = solid(m); n, l = nodes(m); air = n.new("ShaderNodeGroup"); air.node_tree = g; e = n.new("ShaderNodeEmission"); l.new(air.outputs["colour"], e.inputs["Color"])
    f = air.outputs["much"]
    if a: f = num("MULTIPLY", f, a)
    if "keep" in n: f = num("MULTIPLY", f, n["keep"].outputs[0])
    x = n.new("ShaderNodeMixShader"); l.new(f, x.inputs[0]); l.new(s_.links[0].from_socket, x.inputs[1]); l.new(e.outputs[0], x.inputs[2]); l.new(x.outputs[0], s_)
for m in bpy.data.materials:
    if m.node_tree and not m.get("window") and not m.get("clear"): breathe(m)

# The sky fades into the same air at the horizon, and gets stars at night.
n, l = w.node_tree.nodes, w.node_tree.links; back = n["Background"]; was = back.inputs["Color"].links[0].from_socket
co = n.new("ShaderNodeTexCoord"); xyz = n.new("ShaderNodeSeparateXYZ"); l.new(co.outputs["Generated"], xyz.inputs[0]); path = n.new("ShaderNodeLightPath")
dot = n.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"; l.new(co.outputs["Generated"], dot.inputs[0]); dot.inputs[1].default_value = Vector((SUN.x, SUN.y, max(SUN.z, 0))).normalized()
mixc = n.new("ShaderNodeMix"); mixc.data_type = "RGBA"; l.new(num("POWER", num("MAXIMUM", dot.outputs["Value"], 0), 6), mixc.inputs["Factor"]); mixc.inputs["A"].default_value = (*COOL, 1); mixc.inputs["B"].default_value = (*WARM, 1)
haze = num("MULTIPLY", num("EXPONENT", num("MULTIPLY", num("MAXIMUM", xyz.outputs["Z"], 0), -14)), num("MULTIPLY", path.outputs["Is Camera Ray"], .85))
x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; l.new(haze, x.inputs["Factor"]); l.new(was, x.inputs["A"]); l.new(mixc.outputs["Result"], x.inputs["B"]); l.new(x.outputs["Result"], back.inputs["Color"])

tell("air")
# ---------- The camera ----------

eye = z(near, 0, 0) + 1.75
if VIEW == "wide": camera((0, 0, eye), (0, 20, eye + 1.75), lens=27)
else: camera((-.7, EYE, z(near, 0, EYE) + 1.9), (-.7, 20, z(near, 0, EYE) + 1.9), lens=21).data.shift_y = -.02

Path(OUT).mkdir(parents=True, exist_ok=True)
if FINAL:
    from kit import _exr
    with Clock(): _exr(f"{OUT}/{VIEW}-{NOW:g}.exr")
else: shoot(f"{OUT}/{VIEW}-{NOW:g}.png")
