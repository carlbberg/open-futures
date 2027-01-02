"""The scenes below the surface, for each dive of causal-layers: two in open water, and two on the one sea floor.

    ~/blender/bin/python site/art/causal-dives.py <out folder> <width> <height> <samples> <dive> <scene> [final]

`dive` is an id from the edition, and `scene` is systems, ways, story or other. A height above the width gives the
picture for phones. As in causal-layers.py, the light is white and there is no water in it: the page adds the sea. With
`final`, the pictures go to site/causal-layers/place/. Without it, a quick guess at the look goes to <out folder>.

The things are scans from Poly Haven. They show what the text talks about, and they are never evidence.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import *
from mathutils import Euler
import bmesh

OUT, W, H, SAMPLES, DIVE, SCENE = Path(sys.argv[1]), *map(int, sys.argv[2:5]), *sys.argv[5:7]; FINAL = "final" in sys.argv; TALL = H > W; FLOOR = SCENE in ("story", "other")
rnd = np.random.default_rng(7)
s = start(W, H, SAMPLES); OUT.mkdir(parents=True, exist_ok=True)
if THREADS := int(os.environ.get("THREADS", 0)): s.render.threads_mode = "FIXED"; s.render.threads = THREADS

# ---------- Light, and things as they are on a bright day ----------

w = bpy.data.worlds.new("dome"); s.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links
co, sp, half, ramp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeMapRange"), n.new("ShaderNodeValToRGB"); half.inputs["From Min"].default_value = -1
l.new(co.outputs["Generated"], sp.inputs[0]); l.new(sp.outputs["Z"], half.inputs["Value"]); l.new(half.outputs[0], ramp.inputs[0]); e = ramp.color_ramp.elements
e[0].position, e[1].position = .2, .92; e[0].color, e[1].color = (.30,) * 3 + (1,), (1,) * 4; m = e.new(.55); m.color = (.62,) * 3 + (1,); l.new(ramp.outputs[0], n["Background"].inputs["Color"])
RAY = Vector((.30, .46, -.84)).normalized(); sun = light("SUN", (0, 0, 9), 3.6, radius=.03); sun.rotation_euler = RAY.to_track_quat("-Z", "Y").to_euler()

ready = {}
def thing(name, res="2k", part=None, val=1.0, sat=1.0, mix=None):
    """A scan, without the handles that some files bring along, and a little brighter if it needs it."""
    key = (name, part)
    if key in ready: return ready[key]
    b = model(name, res, part); ready[key] = b
    for o in list(b.objects):
        if o.name.startswith("wdg"): b.objects.unlink(o)
    if (val, sat, mix) != (1.0, 1.0, None): colour(b, val, sat, mix)
    return b
def colour(b, val=1.0, sat=1.0, mix=None):
    for m in {m for o in b.objects for m in o.data.materials if m and m.node_tree}:
        n, l = m.node_tree.nodes, m.node_tree.links; p = next((x for x in n if x.type == "BSDF_PRINCIPLED"), None)
        if p is None or not p.inputs["Base Color"].links: continue
        i = p.inputs["Base Color"]; h = n.new("ShaderNodeHueSaturation"); h.inputs["Saturation"].default_value = sat; h.inputs["Value"].default_value = val; l.new(i.links[0].from_socket, h.inputs["Color"]); out = h.outputs[0]
        if mix: x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.inputs["Factor"].default_value = 1; l.new(out, x.inputs["A"]); x.inputs["B"].default_value = (*mix, 1); out = x.outputs["Result"]
        l.new(out, i)

# ---------- Camera: everything is placed by where it shows ----------

LENS = 32 if TALL else 30; HALF = 18 / LENS; fx, fy = (HALF * W / max(W, H), HALF * H / max(W, H))
def see(u, v, far):
    """The point that is `far` metres in front of the camera and shows at u, v, from the top left, 0 to 1."""
    c = s.camera; bpy.context.view_layer.update(); return c.matrix_world @ Vector(((u - .5) * 2 * fx * far, (.5 - v) * 2 * fy * far, -far))
def look_from(at, pitch):
    c = camera(at, Vector(at) + Vector((0, math.cos(pitch), math.sin(pitch))), lens=LENS); return c
TAGS = []
def hang(name, page, far, big, turn, tag=None, **k):
    """A thing that drifts in open water, at a place on the page. `tag` is where its name stands, on the page too."""
    b = name if not isinstance(name, str) else thing(name, **k); lo, hi = bounds(b); f = big / (hi - lo).max(); mid = Vector((lo + hi) / 2) * f; e = Euler(turn); mid.rotate(e)
    o = place(b, see(*shown(*page), far) - mid, 0, f); o.rotation_euler = e
    if tag: TAGS.append([*shown(*tag), far])
def shown(x, y):
    """From the page to the picture. A phone shows the middle of the picture, and a wide page nearly all of it."""
    return (.5 + (x - .5) * (.706 if TALL else .955), .5 + (y - .5) * .955)

def slab(name, size, mat, r=.01, at=(0, 0, 0)):
    k = bmesh.new(); bmesh.ops.create_cube(k, size=1)
    for v in k.verts: v.co = Vector(v.co[i] * size[i] for i in range(3))
    bmesh.ops.bevel(k, geom=k.edges[:], offset=r, segments=5, profile=.5, affect="EDGES", clamp_overlap=True); m = bpy.data.meshes.new(name); k.to_mesh(m); k.free(); m.materials.append(mat); m.shade_smooth(); o = bpy.data.objects.new(name, m); o.location = at; return o
def phone():
    """There is no scan of a telephone that fits in a hand, so this one is built: metal, glass, and a light screen."""
    b = bpy.data.collections.new("phone"); b.objects.link(slab("body", (.74, .07, 1.5), plain("metal", (.62, .64, .68), .22, 1), .034)); b.objects.link(slab("glass", (.70, .02, 1.46), plain("black", (.004, .004, .006), .04), .009, (0, -.030, 0)))
    b.objects.link(slab("screen", (.65, .006, 1.36), plain("screen", (.86, .90, .94), .12, glow=.5), .002, (0, -.040, 0))); mine, yours = plain("screen mine", (.05, .32, .85), .2, glow=.5), plain("screen yours", (.62, .67, .73), .2, glow=.4)
    for z, wide, side in ((.48, .36, -1), (.34, .44, -1), (.17, .34, 1), (.03, .42, 1), (-.14, .46, -1), (-.28, .28, -1), (-.45, .38, 1)): b.objects.link(slab("words", (wide, .006, .095), yours if side < 0 else mine, .0029, (side * (.60 - wide) / 2, -.045, z)))
    return b

# ---------- Open water: nothing stands on anything ----------

def open_water():
    look_from((0, 0, 0), 0)
    # On a phone each thing has its name next to it. On a wide page the name stands below it.
    P = [((.24, .155), (.67, .105)), ((.76, .275), (.30, .262)), ((.24, .405), (.67, .425))] if TALL else [((.50, .27), (.50, .44)), ((.74, .44), (.74, .655)), ((.50, .68), (.50, .86))]
    Q = [((.27, .20), (.70, .145)), ((.70, .36), (.27, .385))] if TALL else [((.54, .36), (.54, .63)), ((.79, .55), (.79, .83))]
    far = 7.0; big = lambda k=1.0: k * (1.02 if TALL else 1.52)
    SETS = {
        ("doctor", "systems"): [("medical_box", 1.1, (1.15, -.15, .45), dict(val=1.5)), ("plastic_monobloc_chair_01", 1.25, (.16, -.2, .6), {}), ("alarm_clock_01", 1.05, (.08, .14, -.35), dict(val=1.2))],
        ("doctor", "ways"): [("marble_bust_01", 1.5, (.08, -.10, .42), {}), ("magnifying_glass_01", 1.35, (1.2, .5, .25), dict(val=1.25))],
        ("work", "systems"): [("metal_office_desk", 1.35, (.16, .10, .45), dict(val=1.3)), ("Drill_01", 1.05, (.2, -.3, .5), dict(val=1.3)), ("CashRegister_01", 1.1, (.14, .12, .5), dict(val=1.35))],
        ("work", "ways"): [("ornate_mirror_01", 1.45, (.06, .10, .35), dict(val=1.3)), ("wooden_ladder_02", 1.7, (.12, .38, .5), dict(val=1.3))],
        ("company", "systems"): [("Rockingchair_01", 1.2, (.14, -.14, .7), dict(val=1.4)), ("standing_picture_frame_01", 1.1, (.10, .16, -.3), dict(val=1.3)), ("vintage_telephone_wall_clock", 1.1, (.06, -.12, .35), dict(val=1.2))],
        ("company", "ways"): [("Television_01", 1.3, (.10, -.12, .4), dict(val=1.35)), ("tea_set_01", 1.35, (1.05, .15, .45), dict(val=1.15))],
        ("cheating", "systems"): [("classic_laptop", 1.15, (.22, -.12, .5), dict(val=1.3)), ("SchoolDesk_01", 1.25, (.18, .14, .6), dict(val=1.35)), ("SchoolChair_01", 1.15, (.12, -.16, .5), dict(val=1.5))],
        ("cheating", "ways"): [("clipboard", 1.35, (1.25, .14, .2), dict(val=1.25)), ("retro_multimeter", 1.2, (1.0, -.16, -.2), dict(val=1.3))],
        ("phone", "systems"): [("round_spectacles", 1.2, (.35, .1, .4), dict(val=1.3)), (phone, 1.25, (.10, .16, .35), {}), ("vintage_pocket_watch", 1.15, (1.1, -.12, .25), dict(val=1.3))],
        ("phone", "ways"): [("large_iron_gate", 1.6, (.06, .08, .4), dict(val=1.6)), ("lifebuoy", 1.3, (.25, -.12, .5), dict(val=1.15))],
    }
    for (name, k, turn, more), (page, tag) in zip(SETS[DIVE, SCENE], Q if SCENE == "ways" else P):
        if name is phone: hang(phone(), page, far, big(k), turn, tag)
        else: hang(name, page, far, big(k), turn, tag, res="4k" if SCENE == "ways" else "2k", **more)

# ---------- The one sea floor ----------

MOUND = None
def height(x, y):
    z = .22 * np.sin(x * .42 + 1) * np.cos(y * .30) + .030 * np.sin(y * 5.5 + 1.3 * np.sin(x * .8) + .5 * np.sin(x * 2.1 + y)) * (.6 + .4 * np.sin(x * .4 + y * .2)) + .010 * np.maximum(y - 12, 0) ** 1.6
    if MOUND: mx, my, r, h = MOUND; z = z + h * np.exp(-(((x - mx) / r) ** 2 + ((y - my) / r) ** 2) ** 1.4)
    return z
bed = lambda x, y: float(height(np.array(float(x)), np.array(float(y))))
def put(b, x, y, size, turn=0.0, axis=None, sink=.0, tilt=(0, 0)):
    """Stands a thing on the ground. `size` is its longest side, or the one along `axis`, in metres. Gives back the height of its top."""
    b = thing(b) if isinstance(b, str) else b; lo, hi = bounds(b); k = size / ((hi - lo).max() if axis is None else (hi - lo)[axis]); mid = (lo + hi) / 2 * k; c, q = math.cos(turn), math.sin(turn)
    place(b, (x - mid[0] * c + mid[1] * q, y - mid[0] * q - mid[1] * c, bed(x, y) - lo[2] * k - sink), turn, k, tilt); return bed(x, y) + (hi[2] - lo[2]) * k - sink
def on(b, x, y, z, size, turn=0.0, tilt=(0, 0)):
    b = thing(b) if isinstance(b, str) else b; lo, hi = bounds(b); k = size / (hi - lo).max(); place(b, (x - (lo[0] + hi[0]) / 2 * k, y - (lo[1] + hi[1]) / 2 * k, z - lo[2] * k), turn, k, tilt)
src = (Path(__file__).parent / "causal-layers.py").read_text()
for f in ("def old(", "def fan(", "def weed("): i = src.index(f); exec(src[i:src.index("\ndef ", i + 5)])
def reef(x0, clear=1.9):
    rocks = [thing("namaqualand_boulder_02"), thing("boulder_01")]; old(rocks, coat=(.26, .33, .16), much=.35, dust=.5, fine=1.2)
    for x, y, z in ((-4.4, 13.5, 1.9), (5.2, 14.5, 2.2), (-7.5, 17, 3), (9, 19, 3.4), (1.4, 22, 2.6), (-3, 25, 3.4), (13, 27, 4), (-14, 27, 4.6), (5, 31, 4.5), (-9, 34, 5.5)): place(rocks[rnd.integers(2)], (x0 * .6 + x, y, bed(x0 * .6 + x, y) - .3 * z), rnd.uniform(0, 6), z)
    fans = [fan(f"fan{i}", c, i, 1.0) for i, c in enumerate(((.78, .10, .20), (.95, .38, .06), (.52, .20, .62), (.90, .58, .10)))]
    for i, (x, y, z) in enumerate(((-3.6, 12.2, 2.2), (-4.9, 12.9, 2.9), (4.3, 13.1, 2.4), (5.6, 13.4, 3.1), (-2.6, 14.2, 1.7), (3, 14.8, 1.9), (-6.9, 15.6, 3.4), (7.9, 16.4, 3.5), (.4, 17.5, 2.5), (-1.6, 18.6, 2.8), (2.4, 20, 3))): place(fans[i % 4], (x0 * .7 + x, y, bed(x0 * .7 + x, y) - .05), rnd.uniform(-.5, .5), z)
    grass = [weed(f"weed{i}", 30, 1.1, (.20, .40, .07), i) for i in range(3)]; scatter(grass, [(x, y, bed(x, y)) for x, y in zip(rnd.normal(0, 11, 330), rnd.uniform(11.5, 34, 330)) if abs(x - x0) > clear or y > 15], 3, (.5, 1.25))
def tree(name, x, y, high, turn, part=None):
    """Stands on its own trunk, which isn't always in the middle."""
    b = thing(name, "1k", part or f"{name}_LOD0", val=1.5); lo, hi = bounds(b); k = high / (hi - lo)[2]; pts = np.concatenate([np.array([o.matrix_world @ v.co for v in list(o.data.vertices)[::max(1, len(o.data.vertices) // 20000)]]) for o in b.objects if o.type == "MESH" and len(o.data.vertices)])
    low = pts[pts[:, 2] < lo[2] + .08 * (hi - lo)[2]].mean(0) * k; c, q = math.cos(turn), math.sin(turn); place(b, (x - low[0] * c + low[1] * q, y - low[0] * q - low[1] * c, bed(x, y) - lo[2] * k - .06), turn, k); print(name, (hi - lo).round(1))
def flowers(points, size=2.6):
    kinds = [thing("flower_gazania", part=f"flower_gazania_{k}_LOD0") for k in "abcdefgh"] + [thing("dandelion_01", part=f"dandelion_01_{k}_LOD0") for k in "abc"] + [thing("periwinkle_plant", part=f"periwinkle_plant_0{k}_LOD0") for k in (1, 2, 3)]
    for x, y in points: place(kinds[rnd.integers(len(kinds))], (x, y, bed(x, y) - .02), rnd.uniform(0, 6), size * rnd.uniform(.8, 1.2))

def floor():
    """Everything stands around X, Y. On a wide page that is on the right, because the words are on the left."""
    global MOUND
    X, Y = (.1, 9.7) if TALL else (2.75, 9.4); k = 1.0
    if (DIVE, SCENE) == ("company", "story"): MOUND = (X + .2, Y + 2.6, 2.9, 2.5)
    ground(height, x=(-50, 50), y=(-3, 95), steps=(1000, 1100), material=surface("coast_sand_01", "4k", 3.0, bump=.9, tint=(1, .97, .90)))
    at = lambda dx, dy: (X + dx * k, Y + dy * k)
    def doctor_story():
        b = thing("covered_car", "4k"); cloth = b.objects["covered_car"]; cloth.data.materials[0] = cloth.data.materials[0].copy(); own = bpy.data.collections.new("cloth"); own.objects.link(cloth); colour(own, 5.6, .15, (.80, .085, .055)); lo, hi = bounds(b)
        place(b, (X, Y, bed(X, Y) - lo[2] - .05), .62 if TALL else .70, 1.0, (.01, .02)); put(thing("metal_tool_chest", "4k"), *at(-1.55, -2.35), .95, .38)
        t = thing("old_tyre"); x, y = at(1.5, -2.2); place(t, (x, y, bed(x, y) + .07), .4, 1.05, (1.5, .05)); place(t, (x + .07, y + .08, bed(x, y) + .235), 1.2, 1.05, (1.53, -.03)); x, y = at(-.25, -3.3); place(thing("adjustable_wrench", "4k"), (x, y, bed(x, y) + .06), 1.0, 2.6, (1.5, .15))
    def doctor_other():
        gaz = [thing("flower_gazania", part=f"flower_gazania_{c}_LOD0") for c in "abcdefgh"]; per = [thing("periwinkle_plant", part=f"periwinkle_plant_0{c}_LOD0") for c in (1, 2, 3, 4)]; dan = [thing("dandelion_01", part=f"dandelion_01_{c}_LOD0") for c in "abc"]; urs = [thing("flower_ursinia", part=f"flower_ursinia_{c}_LOD0") for c in "abc"]; did = [thing("didelta_spinosa", part="didelta_spinosa_small_LOD0")]
        b = thing("planter_box_02", "4k", val=1.5, sat=1.15); lo, hi = bounds(b); K = 2.1; soil = surface("brown_mud_02", "1k", .8)
        def planter(x, y, turn, plants, seed):
            r = np.random.default_rng(seed); place(b, (x, y, bed(x, y) - lo[2] * K - .03), turn, K); top = bed(x, y) + (hi[2] - lo[2]) * K - .13; o = ground(lambda a, c: .03 * np.sin(a * 9) * np.cos(c * 11), (-.56 * K, .56 * K), (-.17 * K, .17 * K), (40, 20), soil, "soil"); o.location = (x, y, top); o.rotation_euler = (0, 0, turn)
            for boxes, n, size, back in plants:
                for i in range(n): u = -.52 * K + 1.04 * K * (i + .5) / n + r.normal(0, .05); v = (back + r.normal(0, .06)) * .15 * K; place(boxes[i % len(boxes)], (x + u * math.cos(turn) - v * math.sin(turn), y + u * math.sin(turn) + v * math.cos(turn), top - .02), r.uniform(0, 6), size * r.uniform(.82, 1.18), tuple(r.normal(0, .07, 2)))
        planter(*at(-1.15, .2), .16, [(per, 10, 3.2, .7), (gaz, 12, 2.7, -.3), (dan, 6, 3.2, -.95)], 1); planter(*at(1.40, -.2), -.12, [(did, 4, 1.0, .7), (urs, 8, 3.6, .1), (gaz, 9, 2.5, -.7)], 2); planter(*at(.1, 2.4), .05, [(per, 9, 3.8, 0), (did, 4, 1.25, .5), (gaz, 8, 3, -.6)], 3)
        put(thing("watering_can_metal_01", "4k"), *at(.3, -1.9), 1.05, 2.2); put("wicker_basket_01", *at(-1.7, -1.7), .95, .4); flowers([at(dx, dy) for dx, dy in zip(rnd.normal(0, 2.6, 26), rnd.uniform(1, 4.5, 26)) if abs(dx) > 1.7])
    def work_story():
        put(thing("alarm_clock_01", "4k", val=1.25), *at(0, .2), 2.7, -.25, 2, .08); put(thing("rubber_boots", val=1.4), *at(-1.75, -1.1), .95, .5); put(thing("wooden_bucket_01", val=1.4), *at(1.65, -1.2), .85, .3); b = thing("rusted_spade_01", "4k", val=1.3); lo, hi = bounds(b); x, y = at(1.95, -.2); place(b, (x, y, bed(x, y) - lo[2] * 1.7 - .3), .5, 1.7, (-.10, .14))
    def work_other():
        top = put(thing("wooden_picnic_table", "4k", val=1.45), *at(0, .2), 3.5, .22); t = {}
        for name, dx, dy, size, turn in (("tea_set_01", -.1, .25, .75, .3), ("croissant", .72, .12, .30, 1), ("wooden_bowl_01", -.85, .05, .42, 0), ("brass_vase_01", .35, .55, .5, 0), ("carrot_cake", 1.05, .5, .42, .4)): on(thing(name, val=1.2), *at(dx, dy), top - .03, size, turn)
        put(thing("painted_wooden_chair_01", val=1.3), *at(-2.35, -.9), 1.35, .9, 2); put(thing("painted_wooden_stool", val=1.3), *at(2.2, -1.0), .75, .2, 2); put(thing("wicker_basket_01", val=1.2), *at(.7, -1.9), .8, .5); flowers([at(dx, dy) for dx, dy in zip(rnd.normal(0, 3, 18), rnd.uniform(1.5, 5, 18)) if abs(dx) > 1.9])
    def company_story():
        b = thing("painted_wooden_sofa", "2k", val=1.3); x, y = X + .2, Y + 2.4; put(b, x, y, 1.45, .15, None, .05); planks = thing("wooden_cutting_board", val=1.4)
        for i in range(9): f = i / 8; x, y = X - .9 * math.sin(f * 2.2) + .1, Y - 1.5 + 3.1 * f; put(planks, x, y, .95, .15 * math.cos(i), None, .03, (.18 if 2 < i < 8 else .02, 0))
        put(thing("vintage_crutches_01", val=1.3), *at(1.65, -1.2), 1.3, .5); put(thing("wooden_lantern_01", val=1.2), *at(-1.5, -1.3), .8, .3, 2)
    def company_other():
        tree("island_tree_01", *at(.25, 1.2), 4.7, .6); put(thing("painted_wooden_sofa", "4k", val=1.35), *at(-.95, -.6), 1.6, .25); put(thing("Rockingchair_01", "4k", val=1.35), *at(1.45, -.9), 1.35, -.5, 2); put(thing("football", part="football_inflated"), *at(.45, -1.9), .42); flowers([at(dx, dy) for dx, dy in zip(rnd.normal(0, 2.6, 24), rnd.uniform(.2, 4, 24)) if abs(dx) > 1.9])
    def cheating_story():
        white = plain("chalk", (.95, .95, .92), .8)
        for i in range(5):
            x0 = X - 2.5 + 1.28 * i; ys = np.linspace(Y - 3.6, Y + 15, 140); v = [(x0 + side * .055 + (X + .6 - x0) * .0, y, bed(x0, y) + .022) for y in ys for side in (-1, 1)]; me = bpy.data.meshes.new("lane"); me.from_pydata(v, [], [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(len(ys) - 1)]); me.materials.append(white); o = bpy.data.objects.new("lane", me); s.collection.objects.link(o)
        xs = np.linspace(X - 2.5, X + 2.62, 80); v = [(x, Y - 2.0 + d, bed(x, Y - 2.0) + .024) for x in xs for d in (-.07, .07)]; me = bpy.data.meshes.new("start"); me.from_pydata(v, [], [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(len(xs) - 1)]); me.materials.append(white); s.collection.objects.link(bpy.data.objects.new("start", me))
        d, c = thing("SchoolDesk_01", "4k", val=1.4), thing("SchoolChair_01", "4k", val=1.5)
        for i, ahead in enumerate((.2, 1.9, .9, -.3)): x = X - 1.86 + 1.28 * i; top = put(d, x, Y - .9 + ahead, 1.05, rnd.normal(math.pi, .05)); put(c, x, Y - 1.55 + ahead, .95, rnd.normal(math.pi, .08), 2)
    def cheating_other():
        b = thing("Ukulele_01", "4k", val=1.3); lo, hi = bounds(b); stool = thing("wooden_stool_01", "2k", val=1.35); top = put(stool, *at(-.1, -.2), 1.0, .2, 2); put(thing("WoodenChair_01", "2k", val=1.5), *at(-1.7, .1), 1.5, .7, 2); put(thing("painted_wooden_stool", val=1.3), *at(1.55, -.3), .85, -.3, 2)
        up = (lambda x, y, z, size, tilt, turn: place(b, (x, y, z), turn, size / (hi - lo).max(), tilt)); x, y = at(-.15, -.75); up(x, y, bed(x, y) + .78, 1.55, (.0 if (hi - lo)[2] > .5 else 1.35, .18), .25)
        put(thing("wooden_barrels_01", "2k", val=1.4), *at(2.3, 1.3), 1.5, .3); put(thing("boombox", "4k", val=1.25), *at(1.15, -1.75), .95, -.2); put(thing("Megaphone_01", "2k", val=1.25), *at(-1.45, -1.65), .7, 2.2); put(thing("brass_pot_01", val=1.2), *at(.55, .9), 1.0); put(thing("standing_chalkboard_01", "2k", val=1.2), *at(-.6, 2.2), 2.2, .2, 2)
    def phone_story():
        for i, (dx, dy, z) in enumerate(((-2.3, 1.2, 4.6), (2.5, 1.0, 4.9), (-3.5, 3.0, 5.6), (3.9, 3.2, 5.8), (-1.5, 4.4, 5.2), (1.9, 4.6, 5.6), (-5.2, 5.4, 6.4), (5.8, 5.8, 6.6), (.3, 7.4, 6.2))): tree(("tree_small_02", "island_tree_01")[i % 3 == 2], *at(dx, dy), z, i * 1.3, part=(None, "island_tree_01_LOD0")[i % 3 == 2])
        x, y = at(.1, -.5); put(thing("wooden_lantern_01", "4k", val=1.3), x, y, 1.15, .4, 2); put(thing("dead_tree_trunk_02", "2k", val=1.3), *at(-1.0, .1), 2.2, .5); [put(thing("fern_02", part=f"fern_02_{c}", val=1.4), *at(x, y), .9, x) for c, x, y in (("a", -1.9, -.4), ("b", 1.9, .2), ("d", .9, 1.2), ("a", -.4, 2), ("b", -2.6, 1.9))]; put(thing("wicker_basket_01", val=1.3), *at(1.25, -1.3), .9, .6)
    def phone_other():
        put(thing("street_lamp_01", "2k", val=1.4), *at(-2.1, .9), 4.0, .3, 2); put(thing("painted_wooden_sofa", "4k", val=1.35), *at(-1.05, .3), 1.6, .35); put(thing("outdoor_table_chair_set_01", "2k", val=1.35), *at(1.5, .7), 2.7, -.3); put(thing("football", part="football_inflated"), *at(.15, -1.6), .5); put(thing("baseball_bat", val=1.2), *at(-1.2, -1.6), .95, .5); put(thing("planter_box_01", "2k", val=1.4), *at(.35, 2.6), 1.8, .1); flowers([at(dx, dy) for dx, dy in zip(rnd.normal(0, 3, 24), rnd.uniform(2, 5, 24))]); tree("island_tree_02", *at(2.3, 3.4), 4.4, 1.0)
    locals()[f"{DIVE}_{SCENE}"](); reef(X)
    # The thing in the middle stands where the words leave room for it.
    here, aim = Vector((0, -.9, 2.3 if TALL else 2.0)), Vector((X, Y, bed(X, Y) + .75)); v = shown(.5, .335 if TALL else .60)[1]; pitch = math.atan2(aim.z - here.z, aim.y - here.y) - math.atan((.5 - v) * 2 * fy); look_from(here, pitch)

(floor if FLOOR else open_water)()

# ---------- Pictures ----------

name = f"{DIVE}-{SCENE}{'-t' if TALL else ''}"; raw = OUT / f"raw-{name}"; HAZE = .030 if FLOOR else .034
shoot_lights(raw, {"sky": ["sky", *[m for m in bpy.data.materials if m.name.startswith(("screen", "app"))]], "sun": [sun]})
s.render.resolution_x, s.render.resolution_y = 2 * W, 2 * H; far = shoot_depth(raw / "far.exr"); clear = np.exp(-far * HAZE).reshape(H, 2, W, 2).mean((1, 3)); close = np.minimum.reduce([far[a::4, b::4] for a in range(4) for b in range(4)]); fine = far[2::4, 2::4]
lights = {k: linear(raw / f"{k}.exr") for k in ("sky", "sun")}; near = float(np.percentile(close[close < 1e9], .5)) * .97
if FINAL:
    from PIL import Image
    to = Path(__file__).parent.parent / "causal-layers/place"; white = {k: max(.02, float(np.percentile(v[clear > .02], 99.8))) for k, v in lights.items()}
    for k, v in lights.items(): pack({k: v}, to, name, quality=80, white=white[k])
    pack_depth(close, to, name, near=near); a = clear * 255 + np.random.default_rng(2).uniform(-.5, .5, clear.shape) * (clear > .004); Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(to / f"{name}-clear.webp", quality=86, method=6)
    if FLOOR:
        q = np.clip(near / fine * 4095 + .5, 0, 4095).astype(np.uint16); Image.fromarray(np.stack([q >> 4, (q & 15) * 17, q * 0], -1).astype(np.uint8)).save(to / f"{name}-exact.webp", lossless=True, method=6)
    c = s.camera; bpy.context.view_layer.update(); r = lambda v: [round(float(x), 4) for x in v]; ahead = c.matrix_world.to_quaternion() @ Vector((0, 0, -1))
    with open(to / "lock", "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX); file = to / "dives.json"; all_ = json.loads(file.read_text()) if file.exists() else {}
        all_[name] = {"white": {k: round(v, 4) for k, v in white.items()}, "haze": HAZE, "near": round(near, 4), "size": [W, H], "at": r(c.location), "look": r(c.location + ahead * 10), "lens": c.data.lens, "ray": r(RAY), "tags": [[round(u, 3), round(v, 3), round(near / d, 3)] for u, v, d in TAGS]}
        file.write_text(json.dumps(dict(sorted(all_.items())), indent=2) + "\n")
    (to / "lock").unlink(missing_ok=True); print(name, all_[name])
else:
    from PIL import Image
    c = lights["sky"] * .6 + lights["sun"] * .9; t = clear[..., None] ** np.array((1.6, .9, .8)); v = np.linspace(1.5, .5, H)[:, None, None]; c = c * t + np.array((.16, .60, .68)) * v * (1 - t); c = 1 - np.exp(-1.3 * np.maximum(c, 0)); Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(OUT / f"{name}.png"); print("look", name)
