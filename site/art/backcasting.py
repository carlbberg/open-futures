"""The road of the lens Backcasting: an avenue on a spring morning, six old street lamps, and a house far away.

    python site/art/backcasting.py /tmp/look 640 360 8 C            # a quick look with every lamp on
    python site/art/backcasting.py /tmp/place 1600 900 64 C pack    # one picture for each light, and what the viewer needs

The letter is where the camera stands: E at the far end, then A and B on the way, and C today. A small letter is the tall
version for phones, and C,B,A,E makes all four. Run Prettier on place/road.json when it has changed. Lamp 6 is the farthest one, and lamp 1 is the last one before today.
"""
import json, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import *

OUT, W, H, SAMPLES, WHERE = Path(sys.argv[1]), *map(int, sys.argv[2:5]), sys.argv[5]
PACK = "pack" in sys.argv[6:]
PLACE = Path(__file__).parents[1] / "backcasting/place"
WARM, RED = (1.0, .60, .26), (1.0, .10, .035)
rnd = np.random.default_rng(7)

# ---------- The lie of the land ----------
road = lambda y: 1.9 * np.sin((np.asarray(y, float) - 4) * .052) * np.clip((np.asarray(y, float) + 6) / 40, 0, 1)
rise = lambda y: .034 * np.asarray(y, float) + 1.1 / (1 + np.exp(-(np.asarray(y, float) - 78) * .09))
HALF = 2.7
def land(x, y):
    """The verge goes up a little next to the road, and more behind the trees."""
    off = np.clip(np.abs(x - road(y)) - HALF, 0, 80)
    bumps = .05 * np.sin(x * 1.7 + y * .6) * np.sin(y * 1.3 - x * .4) + .12 * np.sin(x * .31 + 2) * np.cos(y * .23)
    return rise(y) + .10 * np.clip(off / .3, 0, 1) + (1 - np.exp(-off / 7)) * (.55 + bumps * 1.6) + bumps * np.clip(off, 0, 1) * .5
at = lambda x, y: float(land(np.array(float(x)), np.array(float(y))))

# y of the lamp, and its side of the road.
LAMPS = [(8.5, 1), (17, -1), (28, 1), (41, -1), (56, 1), (73, -1)]
STANDS = {  # where the eye is (from the middle of the road, and along it), where it looks, its lens, and how low the horizon lies
    "E": ((.15, 71), (-5.6, 104), 27, .585), "e": ((.15, 71), (.6, 104), 25, .32),
    "C": ((-.75, -1.6), (-2.6, 26), 27, .585), "B": ((-.35, 18.5), (-2.2, 46), 27, .585), "A": ((.0, 44.5), (-2.4, 72), 27, .585),
    "c": ((-.3, -1.6), (.35, 26), 20, .30), "b": ((.0, 18.5), (.4, 46), 20, .30), "a": ((.1, 44.5), (.0, 72), 20, .30),
}

start(W, H, SAMPLES, exposure=.4)
sky("qwantani_morning_puresky", "2k", 1.15, tint=(.90, 1.0, 1.10))
SUN = light("SUN", (0, 0, 40), 5.2, (1.0, .86, .66), look=(-34, -60, 9), radius=math.radians(1.2))  # Low, ahead and to the right: the leaves glow.

# ---------- Ground ----------
stones = surface("patterned_cobblestone", "2k", 2.6, bump=1.2, wet=.12, tint=(1.35, 1.25, 1.12))
o = ground(lambda x, y: .02 - .05 * (np.abs(x) / HALF) ** 2 + .012 * np.sin(x * 2.1 + y * .7) * np.sin(y * .43 + 1), x=(-HALF, HALF), y=(-8, 118), steps=(28, 700), material=stones, name="road")
v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
v[:, 2] += rise(v[:, 1]); v[:, 0] += road(v[:, 1]); o.data.vertices.foreach_set("co", v.ravel())
leafy = surface("aerial_grass_rock", "2k", 5, bump=.8, tint=(.80, 1.20, .42))
ground(lambda x, y: land(x, y) - .25 * (np.abs(x - road(y)) < HALF), x=(-46, 46), y=(-8, 150), steps=(700, 640), material=leafy)
kerb = surface("concrete_floor_01", "1k", 1.5, tint=(1.0, .98, .93))
for side in (-1, 1):
    y = -7.0
    while y < 105:
        bpy.ops.mesh.primitive_cube_add(size=1, location=(float(road(y)) + side * (HALF + .08), y, float(rise(y)) + .02 + rnd.normal(0, .008)))
        k = bpy.context.object; k.scale = (.17, .93, .22); k.rotation_euler = (float(math.atan(.034)), rnd.normal(0, .02), -math.atan(float(road(y + .5) - road(y - .5))) + rnd.normal(0, .008))
        k.data.materials.append(kerb); b = k.modifiers.new("b", "BEVEL"); b.width = .025; b.segments = 2; y += .95

# ---------- Lamps ----------
def lamp(i, y, side):
    """An old street lamp. Its glass glows with its own light, so both go on and off together."""
    x = float(road(y)) + side * (HALF + .62); z = at(x, y) - .03; s = 1.12; body = model("street_lamp_01").objects[0]
    glow = plain(f"glow{i}", WARM, .25); p = glow.node_tree.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value = (.10, .10, .11, 1)
    p.inputs["Emission Color"].default_value = (*WARM, 1); p.inputs["Emission Strength"].default_value = 9
    for part in ("body", "glass"):
        me = body.data.copy(); m = [k for k in me.materials]; o = bpy.data.objects.new(f"lamp{i} {part}", me)
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); inner = {k for k, q in enumerate(m) if "glass" in q.name or "bulb" in q.name}
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if (f.material_index in inner) != (part == "glass")], context="FACES"); bm.to_mesh(me); bm.free()
        if part == "glass":
            for k in range(len(m)): me.materials[k] = glow
            o.visible_shadow = False
        o.location = (x, y, z); o.scale = (s,) * 3; o.rotation_euler = (rnd.normal(0, .008), rnd.normal(0, .008), rnd.uniform(-.2, .2)); bpy.context.scene.collection.objects.link(o)
    l = light("POINT", (x, y, z + 3.33 * s), 220, WARM, radius=.07)
    return [l, glow], (x, y, z + 3.33 * s)
LIT, HEADS = zip(*(lamp(i + 1, *k) for i, k in enumerate(LAMPS)))

# ---------- The house at the end ----------
def room(k):
    """What a passer-by sees of a room from the street: a lamp, a warm wall, curtains, and something on the sill."""
    w, h = 192, 288; g = np.random.default_rng(40 + k); u, v = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)  # v goes up.
    lx, ly = g.uniform(.35, .65), g.uniform(.5, .62); far = np.hypot((u - lx) * .7, v - ly)
    c = (.20 + .85 * np.exp(-(far / .34) ** 2))[..., None] * np.array([1, .60, .27]); c[(np.abs(u - lx) < .10 + (ly - v) * .25) & (np.abs(v - ly) < .07)] = (1.5, 1.05, .55)
    side = np.minimum(u, 1 - u); edge = .17 + .07 * np.sin(v * 2.2 + k); folds = .62 + .30 * np.sin(u * 95 + k)
    c = np.where((side < edge)[..., None], (folds * (.34 + .25 * np.exp(-(far / .4) ** 2)))[..., None] * np.array([1, .50, .22]), c)
    x, y = (u - (.34 if k % 2 else .64)) * .68, v; dark = np.zeros_like(u, bool)  # Upright, in parts of the height.
    if k in (0, 3, 9):  # A plant in a pot.
        dark |= (np.abs(x) < .045 + y * .12) & (y < .10)
        for a in np.linspace(-1.25, 1.25, 9): t = g.uniform(.13, .23); q = x * math.cos(a) - (y - .09) * math.sin(a); r = x * math.sin(a) + (y - .09) * math.cos(a); dark |= (r > 0) & (r < t) & (np.abs(q - r * r * .5) < .018 * np.sin(np.clip(r / t, 0, 1) * math.pi) + .004)
    if k == 1:  # A cat that waits for somebody.
        dark |= (np.hypot(x / .075, (y - .07) / .12) < 1) | (np.hypot(x - .012, y - .215) < .046) | ((np.abs(np.abs(x - .012) - .028) < (.285 - y) * .35) & (y > .225) & (y < .285)) | ((np.abs(y - .018) < .012) & (x > 0) & (x < .16))
    if k in (2, 10): dark |= (np.abs(x) < .09) & (y < .035) | (np.abs(x + .01) < .075) & (y < .065) & (y > .037)  # Books.
    c[dark] = (.05, .035, .02)
    i = bpy.data.images.new(f"room{k}", w, h, float_buffer=True); i.pixels.foreach_set(np.concatenate([c, np.ones((h, w, 1))], -1).astype(np.float32).ravel()); i.pack()
    m = plain(f"home{k}", (.02, .02, .025), .12); n = m.node_tree.nodes; t = n.new("ShaderNodeTexImage"); t.image = i; q = n["Principled BSDF"]
    m.node_tree.links.new(t.outputs["Color"], q.inputs["Emission Color"]); q.inputs["Emission Strength"].default_value = .95; HOME.append(m); return m
HOME, ROOMS = [], []  # Everything that shines in the houses. And for the large one, where its windows are.
TRIM = plain("trim", (.86, .84, .78), .55)
def house(x, y, w, d, h, turn=0.0, windows=(), door=False):
    """Plaster walls, a tiled roof, windows that lie deep in the wall, and for the large one a door with a step and a lantern."""
    z = at(x, y) - .4; wall = surface("plaster_grey_04", "1k", 3, tint=(1.55, 1.42, 1.22)); roof = surface("clay_roof_tiles_03", "1k", 3, tint=(1.5, 1.15, 1.0)); c, sn = math.cos(turn), math.sin(turn)
    def add(o, px, py, pz, mat): o.location = (x + px * c - py * sn, y + px * sn + py * c, z + pz); o.rotation_euler[2] = turn; o.data.materials.append(mat); return o
    def box(px, py, pz, sx, sy, sz, mat, soft=.012):
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); add(o, px, py, pz, mat); k = o.modifiers.new("b", "BEVEL"); k.width = soft; return o
    me = bpy.data.meshes.new("house"); g = h + w * .55; a, b, e = w / 2, d / 2, .35
    me.from_pydata([(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0), (-a, -b, h), (a, -b, h), (a, b, h), (-a, b, h), (0, -b, g), (0, b, g)], [], [(0, 1, 5, 8, 4), (2, 3, 7, 9, 6), (1, 2, 6, 5), (3, 0, 4, 7), (3, 2, 1, 0), (4, 8, 9, 7), (8, 5, 6, 9)])
    r = bpy.data.meshes.new("roof"); q = (h - e * 1.1); r.from_pydata([(-a - e, -b - e, q), (0, -b - e, g + .1), (a + e, -b - e, q), (-a - e, b + e, q), (0, b + e, g + .1), (a + e, b + e, q)], [], [(0, 1, 4, 3), (1, 2, 5, 4)])
    shell, tiles = (bpy.data.objects.new(m.name, m) for m in (me, r))
    for o, mat in ((shell, wall), (tiles, roof)): bpy.context.scene.collection.objects.link(o); add(o, 0, 0, 0, mat)
    t = tiles.modifiers.new("t", "SOLIDIFY"); t.thickness = .16
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (.6, .6, 1.8); add(o, a * .45, 0, g - .2, plain("chimney", (.16, .1, .08), .9))
    holes = [*windows] + ([(0, 1.72, 1.2, 2.3)] if door else []); cut = bpy.data.collections.new("holes")
    for wx, wz, ww, wh in holes:
        o = box(wx, -b, wz, ww, .5, wh, wall, 0); bpy.context.scene.collection.objects.unlink(o); cut.objects.link(o)
    k = shell.modifiers.new("holes", "BOOLEAN"); k.operand_type = "COLLECTION"; k.collection = cut; k.solver = "EXACT"
    for i, (wx, wz, ww, wh) in enumerate(windows):
        bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; o.scale = (ww, wh, 1); add(o, wx, -b + .2, wz, room(i + (0 if door else 9))); o.rotation_euler = (math.pi / 2, 0, turn)
        for dx in (-1, 1): box(wx + dx * (ww / 2 + .05), -b - .02, wz, .12, .1, wh + .22, TRIM); box(wx + dx * (ww / 2 - .03), -b + .15, wz, .07, .06, wh, TRIM)
        box(wx, -b - .02, wz + wh / 2 + .06, ww + .22, .11, .13, TRIM); box(wx, -b - .07, wz - wh / 2 - .05, ww + .34, .26, .09, TRIM); box(wx, -b + .15, wz + wh / 2 - .03, ww, .06, .07, TRIM)
        box(wx, -b + .15, wz, .05, .05, wh, TRIM); box(wx, -b + .15, wz + wh * .16, ww, .05, .045, TRIM)
        if door: ROOMS.append([(x + (wx + dx * ww / 2) * c + b * sn, y + (wx + dx * ww / 2) * sn - b * c, z + wz + dz * wh / 2) for dx in (-1, 1) for dz in (-1, 1)])
    if not door: return
    leaf = surface("weathered_planks", "1k", .9, tint=(.22, .42, .36), turn=math.pi / 2); stone = surface("concrete_floor_01", "1k", 1.5, tint=(.75, .73, .7), wet=.35)
    box(0, -b + .2, 1.72, 1.2, .06, 2.3, leaf)
    for dx in (-1, 1): box(dx * .69, -b - .03, 1.75, .17, .13, 2.5, TRIM)
    box(0, -b - .04, 3.0, 1.75, .18, .2, TRIM); box(0, -b - .34, 3.16, 2.1, .85, .07, roof)  # A small roof over the door.
    for dx in (-.9, .9): box(dx, -b - .28, 2.9, .07, .6, .07, TRIM)
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; o.scale = (.56, .5, 1); add(o, 0, -b + .16, 2.4, room(20)); o.rotation_euler = (math.pi / 2, 0, turn); box(0, -b + .15, 2.4, .04, .05, .5, TRIM); box(.43, -b + .12, 1.6, .05, .1, .05, plain("handle", (.5, .36, .16), .3, metal=1))
    box(0, -b - .55, .46, 2.1, 1.1, .17, stone, .02); box(0, -b - .85, .30, 2.9, 1.7, .17, stone, .02)
    flame = plain("home flame", (1, .56, .24), .3, glow=14); HOME.append(flame); lx, ly, lz = 1.12, -b - .2, 2.2
    for o in model("Lantern_01").objects:
        k = o.copy(); k.data = o.data.copy(); k.location = (x + lx * c - ly * sn, y + lx * sn + ly * c, z + lz); k.scale = (1.5,) * 3; bpy.context.scene.collection.objects.link(k)
        if "glass" in o.name: k.data.materials.clear(); k.data.materials.append(flame); k.visible_shadow = False
    box(lx, -b - .1, lz + .52, .04, .26, .04, TRIM)
    HOME.append(light("POINT", (x + lx * c - (ly - .22) * sn, y + lx * sn + (ly - .22) * c, z + lz + .2), 75, (1, .56, .24), radius=.06))
    for wx, wz, ww, wh in windows[:2]:  # The light of the rooms falls on what stands outside.
        HOME.append(light("SPOT", (x + wx * c, y - b - .12, z + wz), 130, (1, .58, .26), look=(x + wx * 1.3, y - b - 4, z), radius=.3, angle=math.radians(110), blend=.9))
hx = float(road(99)); FRONT = 104 - 3.5
house(hx + .6, 104, 8, 7, 4.6, -.05, [(-2.3, 1.9, 1.0, 1.5), (2.3, 1.9, 1.0, 1.5), (-1.6, 4.9, .9, 1.2), (1.6, 4.9, .9, 1.2), (0, 6.9, .7, .8)], door=True)
house(hx - 10.5, 111, 7, 9, 3.6, .25, [(-1.6, 1.8, .9, 1.3), (1.5, 1.8, .9, 1.3)])
house(hx + 12, 113, 7, 10, 3.8, -.3, [(1.4, 1.9, .9, 1.3), (0, 4.9, .7, .9)])
LANTERN = next(k for k in HOME if getattr(k, "type", "") == "LIGHT" and k.data.type == "POINT")

# ---------- Trees, and what lies under them ----------
def tint(name, *colours):
    """Spring: every tree of a kind gets one of these colours."""
    for m in bpy.data.materials:
        if not m.name.startswith(name): continue
        n, l = m.node_tree.nodes, m.node_tree.links; way = next(k for k in l if k.to_socket.name == "Diffuse"); goal, was = way.to_socket, way.from_socket
        bw, mix, info, ramp = n.new("ShaderNodeRGBToBW"), n.new("ShaderNodeMix"), n.new("ShaderNodeObjectInfo"), n.new("ShaderNodeValToRGB")
        l.new(was, bw.inputs[0]); l.new(info.outputs["Random"], ramp.inputs[0]); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs["Factor"].default_value = 1
        e = ramp.color_ramp.elements; e[0].color = (*colours[0], 1); e[1].color = (*colours[-1], 1)
        for k, c in enumerate(colours[1:-1]): e.new((k + 1) / (len(colours) - 1)).color = (*c, 1)
        l.new(bw.outputs[0], mix.inputs["A"]); l.new(ramp.outputs[0], mix.inputs["B"]); l.new(mix.outputs["Result"], goal)
def green(name, by):
    """Makes the leaves of a scan fresher."""
    for m in bpy.data.materials:
        if not m.name.startswith(name) or not m.node_tree: continue
        n, l = m.node_tree.nodes, m.node_tree.links
        for p in [k for k in n if k.type == "BSDF_PRINCIPLED" and k.inputs["Base Color"].links]:
            x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.inputs["Factor"].default_value = 1; x.inputs["B"].default_value = (*by, 1); i = p.inputs["Base Color"]; l.new(i.links[0].from_socket, x.inputs["A"]); l.new(x.outputs["Result"], i)
tall = model("tree_small_02", part="tree_small_02_LOD0"); wide = model("jacaranda_tree", part="jacaranda_tree_LOD0")
tint("tree_small_02_leaves", (2.5, 3.9, .55), (4.6, 2.5, 3.1), (3.1, 4.2, .6), (5.4, 3.5, 3.9)); tint("jacaranda_tree_leaves", (2.2, 3.4, .5), (3.0, 3.9, .7), (1.8, 3.0, .5))
y = 3.5
while y < 98:
    for side in (-1, 1):
        ty = y + rnd.uniform(-1, 1) + (2.6 if side > 0 else 0); x = float(road(ty)) + side * (HALF + 2.5 + rnd.uniform(0, .7))
        if min(abs(ty - l[0]) for l in LAMPS if l[1] == side) < 1.3: ty += 2
        place(tall, (x, ty, at(x, ty) - .1), rnd.uniform(0, math.tau), rnd.uniform(1.75, 2.25), rnd.normal(0, .03, 2))
    y += 7.4
for k in range(26):
    side = -1 if k % 2 else 1; ty = 6 + k * 4.4; x = float(road(ty)) + side * rnd.uniform(15, 24)
    place(wide, (x, ty, at(x, ty) - .3), rnd.uniform(0, math.tau), rnd.uniform(.42, .62))
grass = [model("grass_medium_01", part=p) for p in ("tall_a_LOD0", "tall_b_LOD0", "mid_c_LOD0", "small_a_LOD0")]
pts = []
for _ in range(15000):
    y = -3 + 103 * rnd.random() ** 1.5; side = rnd.choice([-1, 1]); x = float(road(y)) + side * (HALF + .32 + rnd.gamma(1.5, 3.2)); pts.append((x, y, at(x, y)))
green("grass_medium_01", (1.5, 2.3, .75)); scatter(grass, pts, scale=(.35, .85))
kinds = [model("dandelion_01", part=f"dandelion_01_{k}_LOD0") for k in "abc"] + [model("flower_gazania", part=f"flower_gazania_{k}_LOD0") for k in "abdfg"] + [model("periwinkle_plant", part=f"periwinkle_plant_0{k}_LOD0") for k in (1, 2, 3)]
pts = []
for _ in range(90):  # Flowers stand together.
    y = -1 + 95 * rnd.random() ** 1.4; side = rnd.choice([-1, 1]); x = float(road(y)) + side * (HALF + .7 + rnd.gamma(1.5, 1.5))
    for dx, dy in rnd.normal(0, .45, (rnd.integers(4, 12), 2)):
        if abs(x + dx - float(road(y + dy))) > HALF + .4: pts.append((x + dx, y + dy, at(x + dx, y + dy)))
scatter(kinds, pts, seed=9, scale=(1.3, 2.3))
def leaf(k):
    """One fallen petal, a little curled."""
    a = np.linspace(-1, 1, 7); out = np.sqrt(np.clip(1 - a ** 2, 0, 1)) * (.42 + .1 * np.sin(k * 2 + a * 5)); curl = .25 * (k % 3 - .6)
    v = [(x, s * w, curl * x * x + .35 * abs(s * w)) for x, w in zip(a, out) for s in (-1, 0, 1)]; f = [(3 * i + j, 3 * i + j + 1, 3 * i + j + 4, 3 * i + j + 3) for i in range(6) for j in range(2)]
    me = bpy.data.meshes.new(f"leaf{k}"); me.from_pydata(v, [], f); me.shade_smooth(); me.materials.append(plain(f"leaf{k}", [(.86, .50, .58), (.90, .66, .70), (.80, .40, .50), (.92, .78, .78)][k % 4], .5))
    b = bpy.data.collections.new(f"leaf{k}"); b.objects.link(bpy.data.objects.new(f"leaf{k}", me)); return b
pts = []
for _ in range(5200):
    y = -3 + 70 * rnd.random() ** 1.7; edge = rnd.random() < .72; x = rnd.choice([-1, 1]) * (HALF - rnd.exponential(.42)) if edge else rnd.uniform(-HALF, HALF)
    if abs(x) < HALF: pts.append((float(road(y)) + x, y, float(rise(y)) + .035 - .05 * (x / HALF) ** 2))
scatter([leaf(k) for k in range(8)], pts, seed=5, scale=(.032, .062), tilt=.16)

# ---------- Today: a bench, and the barrier of the sign that would say no ----------
def bench(x, y, turn):
    e = bpy.data.objects.new("bench", None); e.location = (x, y, at(x, y)); e.rotation_euler[2] = turn; bpy.context.scene.collection.objects.link(e)
    for o in model("modular_street_seating").objects:
        if o.name.split(".")[0] in ("seat", "seat_back", "back_support_l", "back_support_r", "legs_single", "legs_double", "crossbar", "arm_rest_01", "arm_rest_02"):
            c = o.copy(); c.parent = e; bpy.context.scene.collection.objects.link(c)
bench(float(road(6)) + HALF + 1.55, 5.9, math.radians(-82))
RED_PAINT, WHITE_PAINT = plain("red paint", (.55, .035, .02), .45), plain("white paint", (.85, .82, .76), .45)
def barrier(x, y, turn):
    """Two trestles, painted boards, and a red lantern. It burns when a checked fact shows the opposite."""
    wood = surface("weathered_planks", "1k", 1.2, tint=(.95, .9, .85)); z = at(x, y); c, s = math.cos(turn), math.sin(turn)
    def beam(p, size, tilt=0.0, paint=None):
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = size; o.location = (x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c, z + p[2]); o.rotation_euler = (tilt, 0, turn); o.data.materials.append(paint or wood); b = o.modifiers.new("b", "BEVEL"); b.width = .008
    for a in (-.72, .72):
        for t in (-1, 1): beam((a, t * .19, .52), (.07, .045, 1.12), t * .34)
    for up, front in ((.93, -.09), (.62, -.2)):
        for k in range(8): beam(((k - 3.5) * .235, front, up), (.236, .03, .2), 0, (RED_PAINT, WHITE_PAINT)[k % 2])
    beam((0, .0, 1.03), (1.6, .06, .05))
    glow = plain("glow no", RED, .2); p = glow.node_tree.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value = (.12, .015, .01, 1); p.inputs["Emission Color"].default_value = (*RED, 1); p.inputs["Emission Strength"].default_value = 8
    top = (x - .42 * c + .24 * s, y - .42 * s - .24 * c, z + .60)  # It hangs in front of the boards, so it lights them.
    for o in model("Lantern_01").objects:
        k = o.copy(); k.data = o.data.copy(); k.location = top; k.scale = (1.35,) * 3; bpy.context.scene.collection.objects.link(k)
        if "glass" in o.name: k.data.materials.clear(); k.data.materials.append(glow); k.visible_shadow = False
    head = (top[0], top[1], top[2] + .13); return [light("POINT", head, 26, RED, radius=.03), glow], head
NO, NO_HEAD = barrier(float(road(12.5)) + 1.55, 12.6, .16)

BEGAN = time.time()

# ---------- Camera ----------
def stand(where):
    """Puts the camera there. It stays level, so that the lamps stand straight."""
    global eye, cam, low
    (ex, ey), (lx, ly), lens, low = STANDS[where]; s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = W, H
    eye = (ex + (float(road(ey)) if ey > 0 else 0), ey, float(rise(ey)) + 1.62); cam = camera(eye, (lx + (float(road(ly)) if ey > 0 else 0), ly, eye[2]), lens); cam.data.shift_y = (low - .5) * H / max(W, H)

# ---------- Air ----------
def rays():
    """Where each pixel looks, as a direction that is one metre long towards the back."""
    c = cam.data; bpy.context.view_layer.update(); m = np.array(cam.matrix_world); half = c.sensor_width / c.lens / 2 / max(W, H); f, g = half * W, half * H
    x = (np.arange(W) + .5) / W * 2 - 1; y = 2 * low - (np.arange(H) + .5) / H * 2; gx, gy = np.meshgrid(x * f, y * g)
    return np.stack([gx, gy, -np.ones_like(gx)], -1) @ m[:3, :3].T, m, (f, g)
THICK, LOW = .0032, 3.4  # How much of the light the mist takes in one metre, and how high it lies.
def through(d, r):
    """How much mist there is between the eye and the thing. Thicker near the ground."""
    far = np.minimum(d, 260); base = eye[2] - 1.62; dz = r[..., 2] * far - .034 * r[..., 1] * far; k = dz / LOW; k = np.where(np.abs(k) < 1e-3, 1e-3, k)
    return THICK * far * np.exp(-(eye[2] - base) / LOW) * 1.6 * np.clip((1 - np.exp(-k)) / k, 0, 40)
def halo(head, d, r, power, colour):
    """Light that the mist sends to the eye from one lamp, as a closed sum along each ray."""
    long = np.linalg.norm(r, axis=-1); u = r / long[..., None]; to = np.array(head) - np.array(eye); t = u @ to; h = np.sqrt(np.clip(to @ to - t ** 2, .012, None)); far = np.minimum(d * long, 260)
    return (power * THICK * 1.5e-1 / (4 * math.pi) / h * (np.arctan((far - t) / h) + np.arctan(t / h)) * np.exp(-THICK * .8 * np.linalg.norm(to)))[..., None] * np.array(colour)

LIGHTS = {"sky": ["sky", SUN], "home": HOME, **{f"lamp{i + 1}": list(k) for i, k in enumerate(LIT)}, "no": list(NO)}
def fringe(a, d, tau):
    """Between small leaves a pixel can hold the sky, with the distance of a leaf. It gets the mist of the sky, so it doesn't shine."""
    light = a.sum(-1); sky = np.where(d > 1e9, light, 0); far = np.where(d > 1e9, tau, 0)
    for _ in range(2):
        for axis in (0, 1):
            for by in (-1, 1): q = np.roll(sky, by, axis); w = np.roll(far, by, axis); far = np.where(q > sky, w, far); sky = np.maximum(sky, q)
    return tau + np.clip(far - tau, 0, None) * np.where(d > 1e9, 0, np.clip(light / np.maximum(sky, 1e-6), 0, 1)) * (sky > 0)
def air(a, name, d, r, tau):
    if name == "sky": tau = fringe(a, d, tau)
    clear = np.exp(-tau)[..., None]; a = a * clear
    if name == "sky":
        haze = np.array([.55, .76, 1.0]) * .46 + np.array([1.0, .78, .46]) * .24 * np.exp(-((r[..., 0] / np.linalg.norm(r, axis=-1)) ** 2) / .10)[..., None]
        a = a + haze * 1.35 * (1 - clear)
    if name.startswith("lamp"): a = a + halo(HEADS[int(name[4]) - 1], d, r, 900, WARM)
    if name == "no": a = a + halo(NO_HEAD, d, r, 26, RED)
    if name == "home": a = a + halo(tuple(LANTERN.location), d, r, 110, (1, .56, .24))
    return a
near = 6.0
SOFT = lambda k: k == "no" or k.startswith("lamp")  # By day a lamp lights little around it, so half the size is enough.
def shot(where):
    stand(where); seen = {"E": 5, "A": 5, "B": 3, "C": 1}[where.upper()]; name = where if where.isupper() else f"tall-{where}"  # Names that differ only in a capital are one file on a Mac.
    groups = {k: g for k, g in LIGHTS.items() if not (k.startswith("lamp") and int(k[4]) < seen) and not (k == "no" and seen > 1)}
    d = shoot_depth(OUT / f"{where}-depth.exr"); r, m, (fx, fy) = rays(); tau = through(d, r)
    if not PACK:
        off = set(sys.argv[6:]); groups = {k: g for k, g in groups.items() if k not in off}
        shoot_lights(OUT, {"all": [x for g in groups.values() for x in g]}); a = air(linear(OUT / "all.exr"), "sky", d, r, tau)
        for k in groups:
            if k != "sky": a += air(np.zeros_like(a), k, d, r, tau)
        i = bpy.data.images.new("look", W, H, float_buffer=True); i.pixels.foreach_set(np.concatenate([a[::-1], np.ones((H, W, 1))], -1).astype(np.float32).ravel())
        s = bpy.context.scene; s.render.image_settings.file_format = "PNG"; i.save_render(str(OUT / f"{where}.png"), scene=s); return
    def spot(p):
        q = np.linalg.inv(m) @ np.array([*p, 1]); z = float(-q[2]); return [round(float(q[0] / z / fx / 2 + .5), 4), round(float(low - q[1] / z / fy / 2), 4), round(min(1, near / z), 4)]
    # A picture that is there already is not made again, so a long render can go on after a break.
    keep = OUT / where
    for k, g in groups.items():
        if (keep / f"{k}.exr").exists(): continue
        if time.time() - BEGAN > 1500: sys.exit("more to do")  # Somebody else may want the machine. Start it again to go on.
        q = bpy.context.scene; small = SOFT(k); q.render.resolution_percentage = 50 if small else 100; q.cycles.samples = max(8, SAMPLES // 3) if small else SAMPLES // 2 if k == "home" else SAMPLES
        shoot_lights(keep, {k: g}); q.render.resolution_percentage = 100
    white = 1.2; dim = lambda a: a * np.minimum(1, white / np.maximum(a.max(-1), 1e-6))[..., None]  # What is too bright for a picture keeps its colour.
    half = lambda k: (slice(None, None, 2),) * 2 if SOFT(k) else (slice(None),) * 2
    lit = {k: dim(air(linear(keep / f"{k}.exr"), k, d[half(k)], r[half(k)], tau[half(k)])) for k in groups}
    for k, corners in zip(("left", "right", "attic"), ROOMS[2:]):  # The rooms upstairs get a picture of their own, so each future has other windows lit.
        q = np.array([spot(c)[:2] for c in corners]) * (W, H); x0, y0 = np.floor(q.min(0) - 1).astype(int); x1, y1 = np.ceil(q.max(0) + 2).astype(int); g = 3
        around = lit["home"][y0 - g:y1 + g, x0 - g:x1 + g].copy(); around[g:-g, g:-g] = np.nan; part = np.zeros_like(lit["home"])
        part[y0:y1, x0:x1] = np.clip(lit["home"][y0:y1, x0:x1] - np.nanmedian(around, (0, 1)), 0, None); lit["home"] = lit["home"] - part; lit[k] = part
    pack(lit, PLACE, name, quality=90 if where in "Ee" else 84, white=white)
    if where.isupper(): pack_depth(d, PLACE, name, near=near)
    if where == "C":  # What the glass on the home page shows: the same road, without the page around it.
        from PIL import Image
        full = lambda a: a if a.shape[0] == H else a.repeat(2, 0).repeat(2, 1); a = sum(full(air(linear(keep / f"{k}.exr"), k, d[half(k)], r[half(k)], tau[half(k)])) * (.16 if k == "lamp1" else 1) for k in groups if k not in ("no", "lamp4")); i = bpy.data.images.new("glass", W, H, float_buffer=True)
        i.pixels.foreach_set(np.concatenate([a[::-1], np.ones((H, W, 1))], -1).astype(np.float32).ravel()); s = bpy.context.scene; s.render.image_settings.file_format = "PNG"; i.save_render(str(OUT / "glass.png"), scene=s)
        g = Image.open(OUT / "glass.png").convert("RGB"); wide = H * 1.4; left = W * .5 - wide * .5; g.crop((int(left), 0, int(left + wide), H)).resize((1400, 1000), Image.LANCZOS).save(PLACE.parent / "glass.webp", quality=80, method=6)
    notes = PLACE / "road.json"; every = json.loads(notes.read_text()) if notes.exists() else {}
    every[name] = {"lights": list(lit), "aspect": round(W / H, 4), "white": white, "metre": round(1 / 2 / fx / -float((np.linalg.inv(m) @ np.array([hx + .6, FRONT, at(hx, 104) + 3.4, 1]))[2]), 6), "spots": {**{f"lamp{i + 1}": spot(h) for i, h in enumerate(HEADS) if i + 1 >= seen}, "home": spot((hx + .6, FRONT, at(hx, 104) + 3.4)), **({"no": spot(NO_HEAD)} if seen == 1 else {})}}
    notes.write_text(json.dumps(dict(sorted(every.items())), indent=2) + "\n")
long, short = max(W, H), min(W, H)
for where in WHERE.split(","):
    W, H = (long, short) if where.isupper() else (short, long)
    shot(where)
