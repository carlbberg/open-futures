"""The road of the lens Backcasting: an avenue at dusk, six old street lamps, and a house with its lights on far away.

    python site/art/backcasting.py /tmp/look 640 360 8 C            # a quick look with every lamp on
    python site/art/backcasting.py /tmp/place 1600 900 64 C pack    # one picture for each light, and what the viewer needs

The letter is where the camera stands: A in the future, B on the way, C today. A small a, b or c is the tall version for
phones, and C,B,A makes all three. Run Prettier on place/road.json when it has changed. Lamp 6 is the farthest one, and lamp 1 is the last one before today.
"""
import json, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import *

OUT, W, H, SAMPLES, WHERE = Path(sys.argv[1]), *map(int, sys.argv[2:5]), sys.argv[5]
PACK = "pack" in sys.argv[6:]
PLACE = Path(__file__).parents[1] / "backcasting/place"
TURN = -34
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
    "C": ((-.75, -1.6), (-2.6, 26), 27, .585), "B": ((-.35, 18.5), (-2.2, 46), 27, .585), "A": ((.0, 44.5), (-2.4, 72), 27, .585),
    "c": ((-.3, -1.6), (.35, 26), 20, .30), "b": ((.0, 18.5), (.4, 46), 20, .30), "a": ((.1, 44.5), (.0, 72), 20, .30),
}

start(W, H, SAMPLES, exposure=.4)
sky("belfast_sunset_puresky", "2k", .085, turn=math.radians(-90 + TURN), tint=(1.0, .90, 1.0))
def soften(power):
    """The sun has just gone. Its band keeps its colour, but it may not outshine the lamps."""
    t = bpy.context.scene.world.node_tree; b = t.nodes["Background"]; way = b.inputs["Color"].links[0].from_socket; g = t.nodes.new("ShaderNodeGamma"); g.inputs["Gamma"].default_value = power
    t.links.new(way, g.inputs["Color"]); t.links.new(g.outputs["Color"], b.inputs["Color"])
soften(.72)

# ---------- Ground ----------
stones = surface("patterned_cobblestone", "2k", 2.6, bump=1.2, wet=.72)
o = ground(lambda x, y: .02 - .05 * (np.abs(x) / HALF) ** 2 + .012 * np.sin(x * 2.1 + y * .7) * np.sin(y * .43 + 1), x=(-HALF, HALF), y=(-8, 118), steps=(28, 700), material=stones, name="road")
v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
v[:, 2] += rise(v[:, 1]); v[:, 0] += road(v[:, 1]); o.data.vertices.foreach_set("co", v.ravel())
leafy = surface("leaves_forest_ground", "2k", 1.9, bump=1.3, wet=.25)
ground(lambda x, y: land(x, y) - .25 * (np.abs(x - road(y)) < HALF), x=(-46, 46), y=(-8, 150), steps=(700, 640), material=leafy)
kerb = surface("concrete_floor_01", "1k", 1.5, tint=(.6, .6, .62), wet=.35)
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
    l = light("POINT", (x, y, z + 3.33 * s), 520, WARM, radius=.07)
    return [l, glow], (x, y, z + 3.33 * s)
LIT, HEADS = zip(*(lamp(i + 1, *k) for i, k in enumerate(LAMPS)))

# ---------- The house at the end ----------
def house(x, y, w, d, h, turn=0.0, windows=()):
    z = at(x, y) - .4; wall = surface("plaster_grey_04", "1k", 3, tint=(.8, .74, .68)); roof = surface("clay_roof_tiles_03", "1k", 3, wet=.4)
    me = bpy.data.meshes.new("house"); g = h + w * .55; a, b, e = w / 2, d / 2, .35
    me.from_pydata([(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0), (-a, -b, h), (a, -b, h), (a, b, h), (-a, b, h), (0, -b, g), (0, b, g)], [], [(0, 1, 5, 8, 4), (2, 3, 7, 9, 6), (1, 2, 6, 5), (3, 0, 4, 7)])
    r = bpy.data.meshes.new("roof"); q = (h - e * 1.1); r.from_pydata([(-a - e, -b - e, q), (0, -b - e, g + .1), (a + e, -b - e, q), (-a - e, b + e, q), (0, b + e, g + .1), (a + e, b + e, q)], [], [(0, 1, 4, 3), (1, 2, 5, 4)])
    for m, mat, thick in ((me, wall, 0), (r, roof, .16)):
        m.materials.append(mat); o = bpy.data.objects.new(m.name, m); o.location = (x, y, z); o.rotation_euler[2] = turn; bpy.context.scene.collection.objects.link(o)
        if thick: t = o.modifiers.new("t", "SOLIDIFY"); t.thickness = thick
    c = plain("chimney", (.16, .1, .08), .9); bpy.ops.mesh.primitive_cube_add(size=1, location=(x + a * .45, y, z + g - .2)); k = bpy.context.object; k.scale = (.6, .6, 1.8); k.data.materials.append(c)
    for wx, wz, ww, wh in windows:
        for dx in (-1, 1):
            for dz in (-1, 1):
                bpy.ops.mesh.primitive_plane_add(size=1); p = bpy.context.object; p.scale = (ww * .44, wh * .44, 1); p.data.materials.append(HOME)
                lx, ly = wx + dx * ww * .25, -b - .03; p.location = (x + lx * math.cos(turn) - ly * math.sin(turn), y + lx * math.sin(turn) + ly * math.cos(turn), z + wz + dz * wh * .25); p.rotation_euler = (math.pi / 2, 0, turn)
HOME = plain("home", (1, .56, .22), .4, glow=3.2)
hx = float(road(99))
house(hx + .6, 104, 8, 7, 4.6, -.05, [(-2.3, 1.9, 1.0, 1.5), (2.3, 1.9, 1.0, 1.5), (-1.6, 4.9, .9, 1.2), (1.6, 4.9, .9, 1.2), (0, 6.9, .7, .8)])
house(hx - 10.5, 111, 7, 9, 3.6, .25, [(-1.6, 1.8, .9, 1.3), (1.5, 1.8, .9, 1.3)])
house(hx + 12, 113, 7, 10, 3.8, -.3, [(1.4, 1.9, .9, 1.3), (0, 4.9, .7, .9)])
DOOR = light("POINT", (hx + .6, 98.5, at(hx, 98.5) + 2.6), 260, (1, .56, .24), radius=.3)

# ---------- Trees, and what lies under them ----------
def tint(name, *colours):
    """Autumn: every tree of a kind gets one of these colours."""
    for m in bpy.data.materials:
        if not m.name.startswith(name): continue
        n, l = m.node_tree.nodes, m.node_tree.links; way = next(k for k in l if k.to_socket.name == "Diffuse"); goal, was = way.to_socket, way.from_socket
        bw, mix, info, ramp = n.new("ShaderNodeRGBToBW"), n.new("ShaderNodeMix"), n.new("ShaderNodeObjectInfo"), n.new("ShaderNodeValToRGB")
        l.new(was, bw.inputs[0]); l.new(info.outputs["Random"], ramp.inputs[0]); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs["Factor"].default_value = 1
        e = ramp.color_ramp.elements; e[0].color = (*colours[0], 1); e[1].color = (*colours[-1], 1)
        for k, c in enumerate(colours[1:-1]): e.new((k + 1) / (len(colours) - 1)).color = (*c, 1)
        l.new(bw.outputs[0], mix.inputs["A"]); l.new(ramp.outputs[0], mix.inputs["B"]); l.new(mix.outputs["Result"], goal)
tall = model("tree_small_02", part="tree_small_02_LOD0"); wide = model("jacaranda_tree", part="jacaranda_tree_LOD0")
tint("tree_small_02_leaves", (4.8, 1.8, .30), (5.8, 2.9, .45), (3.8, 1.15, .22)); tint("jacaranda_tree_leaves", (4.5, 1.6, .25), (5.2, 2.3, .35), (3.4, 1.0, .18))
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
for _ in range(2600):
    y = rnd.uniform(-3, 60) if rnd.random() < .8 else rnd.uniform(60, 100); side = rnd.choice([-1, 1]); x = float(road(y)) + side * (HALF + .35 + rnd.gamma(1.6, 1.4)); pts.append((x, y, at(x, y)))
scatter(grass, pts, scale=(.45, 1.15))
def leaf(k):
    """One fallen leaf, a little curled."""
    a = np.linspace(-1, 1, 7); out = np.sqrt(np.clip(1 - a ** 2, 0, 1)) * (.42 + .1 * np.sin(k * 2 + a * 5)); curl = .25 * (k % 3 - .6)
    v = [(x, s * w, curl * x * x + .35 * abs(s * w)) for x, w in zip(a, out) for s in (-1, 0, 1)]; f = [(3 * i + j, 3 * i + j + 1, 3 * i + j + 4, 3 * i + j + 3) for i in range(6) for j in range(2)]
    me = bpy.data.meshes.new(f"leaf{k}"); me.from_pydata(v, [], f); me.shade_smooth(); me.materials.append(plain(f"leaf{k}", [(.42, .17, .03), (.5, .27, .05), (.27, .09, .02), (.36, .22, .06)][k % 4], .42))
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
THICK, LOW = .0085, 3.0  # How much of the light the mist takes in one metre, and how high it lies.
def through(d, r):
    """How much mist there is between the eye and the thing. Thicker near the ground."""
    far = np.minimum(d, 260); base = eye[2] - 1.62; dz = r[..., 2] * far - .034 * r[..., 1] * far; k = dz / LOW; k = np.where(np.abs(k) < 1e-3, 1e-3, k)
    return THICK * far * np.exp(-(eye[2] - base) / LOW) * 1.6 * np.clip((1 - np.exp(-k)) / k, 0, 40)
def halo(head, d, r, power, colour):
    """Light that the mist sends to the eye from one lamp, as a closed sum along each ray."""
    long = np.linalg.norm(r, axis=-1); u = r / long[..., None]; to = np.array(head) - np.array(eye); t = u @ to; h = np.sqrt(np.clip(to @ to - t ** 2, .012, None)); far = np.minimum(d * long, 260)
    return (power * THICK * 1.5e-1 / (4 * math.pi) / h * (np.arctan((far - t) / h) + np.arctan(t / h)) * np.exp(-THICK * .8 * np.linalg.norm(to)))[..., None] * np.array(colour)

LIGHTS = {"sky": ["sky"], "home": [HOME, DOOR], **{f"lamp{i + 1}": list(k) for i, k in enumerate(LIT)}, "no": list(NO)}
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
        haze = np.array([.15, .19, .33]) * .16 + np.array([1.0, .52, .34]) * .16 * .30 * np.exp(-((r[..., 0] / np.linalg.norm(r, axis=-1)) ** 2) / .10)[..., None]
        a = a + haze * 1.35 * (1 - clear)
    if name.startswith("lamp"): a = a + halo(HEADS[int(name[4]) - 1], d, r, 520, WARM)
    if name == "no": a = a + halo(NO_HEAD, d, r, 26, RED)
    if name == "home": a = a + halo(tuple(DOOR.location), d, r, 260, (1, .56, .24))
    return a
near = 6.0
def shot(where):
    stand(where); seen = {"A": 5, "B": 3, "C": 1}[where.upper()]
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
        if time.time() - BEGAN > 200: sys.exit("more to do")  # Somebody else may want the machine. Start it again to go on.
        shoot_lights(keep, {k: g})
    white = 1.2; dim = lambda a: a * np.minimum(1, white / np.maximum(a.max(-1), 1e-6))[..., None]  # What is too bright for a picture keeps its colour.
    pack({k: dim(air(linear(keep / f"{k}.exr"), k, d, r, tau)) for k in groups}, PLACE, where, quality=84, white=white); pack_depth(d, PLACE, where, near=near)
    if where == "C":  # What the glass on the home page shows: the same road, without the page around it.
        from PIL import Image
        a = sum(air(linear(keep / f"{k}.exr"), k, d, r, tau) * (.16 if k == "lamp1" else 1) for k in groups if k not in ("no", "lamp4")); i = bpy.data.images.new("glass", W, H, float_buffer=True)
        i.pixels.foreach_set(np.concatenate([a[::-1], np.ones((H, W, 1))], -1).astype(np.float32).ravel()); s = bpy.context.scene; s.render.image_settings.file_format = "PNG"; i.save_render(str(OUT / "glass.png"), scene=s)
        g = Image.open(OUT / "glass.png").convert("RGB"); wide = H * 1.4; left = W * .5 - wide * .5; g.crop((int(left), 0, int(left + wide), H)).resize((1400, 1000), Image.LANCZOS).save(PLACE.parent / "glass.webp", quality=80, method=6)
    notes = PLACE / "road.json"; every = json.loads(notes.read_text()) if notes.exists() else {}
    every[where] = {"lights": list(groups), "aspect": round(W / H, 4), "white": white, "spots": {**{f"lamp{i + 1}": spot(h) for i, h in enumerate(HEADS) if i + 1 >= seen}, "home": spot((hx + .6, 104, at(hx, 104) + 3.4)), **({"no": spot(NO_HEAD)} if seen == 1 else {})}}
    notes.write_text(json.dumps(dict(sorted(every.items())), indent=2) + "\n")
long, short = max(W, H), min(W, H)
for where in WHERE.split(","):
    W, H = (long, short) if where.isupper() else (short, long)
    shot(where)
