"""A garden pool on a summer morning, for the futures wheel. Each drop of ink has a flat stone in it, with one thing on it.

    python site/art/futures-wheel.py <folder> <width> <height> <samples> <wide|tall|things|floor> [look]

The page is 2 units high, and 0, 0 is its middle, as in pond.ts. The water is flat at z = 0, and the camera looks straight
down on it. So a point of the page is a point of the water, and the names stay where they are.

`wide` and `tall` are the empty pool, in the light of the sky and in the light of the sun. `floor` is one repeat of its tiles,
for a look from close by. `things` are all the stones, each in a picture of its own, and the shade that each one throws. The
browser puts them where the ink is, and lets one sink when somebody opens its drop. `look` writes a finished picture to
<folder> and nothing to the site. What a picture shows must be what its text talks about: `things` in
lenses/futures-wheel/lens.json lists the names.
"""
import sys
import kit
from kit import *
from kit import _exr
from mathutils import Euler

out, W, H, samples, WHAT = Path(sys.argv[1]), *map(int, sys.argv[2:5]), sys.argv[5]; LOOK = "look" in sys.argv
out.mkdir(parents=True, exist_ok=True); PLACE = Path(__file__).parents[1] / "futures-wheel/place"; PLACE.mkdir(exist_ok=True)
s = start(W, H, samples); s.cycles.max_bounces = 8; s.cycles.transparent_max_bounces = 16; s.view_settings.exposure = EXPOSURE = .42
ASPECT = W / H; wide = WHAT != "tall"
# On a phone everything is smaller, the depth too. So one picture of a stone fits both.
SMALL = 1 if wide else .66; DEPTH = .20 * SMALL; TONE = (.90, 1, .99); SUN = Vector((-.52, .60, .74)).normalized()
# The edge of the water: left, right, bottom, top. On a phone the sides lie outside the page.
EDGE = (-1.715, 1.715, -.985, .455) if wide else (-.52, .52, -.795, .505)

# ---------- What stands in the water ----------
def put(name, x, y, z, width, turn=0, part=None, tilt=(0, 0), res="1k"):
    """A thing, sized by how wide it should be, standing on z. `tilt` lays it down first."""
    b = model(name, res, part); lie = Euler((*tilt, 0)).to_matrix(); pts = np.array([lie @ (o.matrix_world @ Vector(c)) for o in b.objects for c in o.bound_box]); lo, hi = pts.min(0), pts.max(0)
    k = width / max(hi[0] - lo[0], hi[1] - lo[1]); mid = (lo + hi) / 2; c, n = math.cos(turn), math.sin(turn)
    return place(b, (x - (mid[0] * c - mid[1] * n) * k, y - (mid[0] * n + mid[1] * c) * k, z - lo[2] * k), turn, k, tilt), (hi[2] - lo[2]) * k

def bright(name, metres, bump, gain, grey, tint=(1, 1, 1), turn=0.0, res="2k"):
    """A scanned surface, made paler: `grey` takes colour away."""
    m = surface(name, res, metres, bump=bump, turn=turn); paler(m, gain, grey, tint); return m

def paler(m, gain, grey, tint=(1, 1, 1)):
    n, l = m.node_tree.nodes, m.node_tree.links; p = next(x for x in n if x.type == "BSDF_PRINCIPLED"); was = p.inputs["Base Color"].links[0].from_socket
    h = n.new("ShaderNodeHueSaturation"); h.inputs["Saturation"].default_value = grey; h.inputs["Value"].default_value = gain; l.new(was, h.inputs["Color"])
    x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.inputs["Factor"].default_value = 1
    l.new(h.outputs[0], x.inputs["A"]); x.inputs["B"].default_value = (*tint, 1); l.new(x.outputs["Result"], p.inputs["Base Color"])

def slab(seed, material, size=.133, top=.030):
    """A flat stepping stone with a worn edge, standing on the bottom."""
    q = np.random.default_rng(seed); a = np.linspace(0, math.tau, 140, endpoint=False); r = 1 + sum(q.normal(0, .035 / f ** .7) * np.cos(f * a + q.uniform(0, 6)) for f in (2, 3, 4, 5, 7, 11, 17))
    rows = [(1.06, -DEPTH - .01), (1.03, top - .05), (1.0, top - .022), (.985, top - .010), (.96, top - .003), (.92, top), (.6, top), (.3, top), (.001, top)]
    v = [(size * k * m * math.cos(b), size * k * m * math.sin(b), z) for k, z in rows for b, m in zip(a, r)]; n = len(a)
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rows) - 1) for j in range(n)]
    m = bpy.data.meshes.new("slab"); m.from_pydata(v, [], f); m.shade_smooth(); m.materials.append(material); o = bpy.data.objects.new("slab", m); bpy.context.scene.collection.objects.link(o); return o

TOP = .030; FLAT, UP = (-math.pi / 2, 0), (math.pi / 2, 0)
def candle(x, y, z, colour, tall=.040):
    """A thin candle with a small flame."""
    got = []
    for r, h, at, m in ((.0062, tall, z, colour), (.0042, .012, z + tall + .001, FLAME())):
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=(x, y, at + h / 2)) if m is colour else bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, at + h / 2), scale=(1, 1, 1.9))
        o = bpy.context.object; o.data.materials.append(m); got.append(o)
    return got
FLAME = lambda: bpy.data.materials.get("flame") or plain("flame", (1, .50, .08), glow=1.6)

def first_aid(): return [put("medical_box", 0, 0, TOP, .275, math.pi + .2)[0]]
def laptop(): return [put("classic_laptop", 0, 0, TOP, .285, -.80)[0]]
def ukulele(): return [put("Ukulele_01", .01, -.01, TOP, .42, .9, tilt=FLAT)[0]]
def bulb(): return [put("lightbulb_led", 0, 0, TOP, .235, .6, tilt=UP)[0]]
def ball():
    for o in model("dirty_football").objects:
        for x in o.material_slots: paler(x.material, 1.9, 1.15, (1, .95, .88))
    return [put("dirty_football", 0, 0, TOP, .215, .5)[0]]
def cake():
    """A birthday, and a long life: many candles."""
    c, high = put("strawberry_chocolate_cake", 0, 0, TOP, .25, .3); got = [c]
    wax = [plain(f"wax {i}", x, .45) for i, x in enumerate([(.95, .93, .88), (.85, .16, .30), (.15, .50, .85), (.98, .70, .12)])]
    for i in range(18): a = i / 18 * math.tau; got += candle(.088 * math.cos(a), .088 * math.sin(a), TOP + high * .78, wax[i % 4])
    return got
#: In this order in the picture, three in a row. The names are the `thing` of each stone in lenses/futures-wheel/.
THINGS = {"first-aid": first_aid, "laptop": laptop, "ukulele": ukulele, "cake": cake, "bulb": bulb, "ball": ball}

# ---------- The pool ----------
def edge(x, y, round_):
    """How far a point is from the edge of the water. Less than 0 is inside."""
    cx, cy = (EDGE[0] + EDGE[1]) / 2, (EDGE[2] + EDGE[3]) / 2; qx, qy = np.abs(x - cx) - (EDGE[1] - EDGE[0]) / 2 + round_, np.abs(y - cy) - (EDGE[3] - EDGE[2]) / 2 + round_
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - round_
ground(lambda x, y: 0 * x - DEPTH, x=(-2.2, 2.2), y=(-1.5, 1.5), steps=(2, 2), material=bright("square_tiles_03", .62, .5, 6.0, .10, (.64, 1, .97)), name="floor")
if WHAT in ("wide", "tall"):
    def coping(x, y): d = edge(x, y, .03); return np.where(d < 0, -DEPTH - .05, .045 - .03 * np.maximum(0, 1 - np.clip(d / .03, 0, 1)) ** 2)
    ground(coping, x=(-2.2, 2.2), y=(-1.4, 1.4), steps=(1400, 760) if wide else (1100, 900), material=bright("marble_01", 1.6, .1, 1.5, .5, (1, .985, .95)), name="coping")

# One sheet of still water. The camera sees through it as through real water, and light goes straight down. The browser makes the waves.
far = 2.2 if WHAT == "things" else None
sheet = ground(lambda x, y: 0 * x, x=(-far, far) if far else (EDGE[0] - .04, EDGE[1] + .04), y=(-1.5, 1.5) if far else (EDGE[2] - .04, EDGE[3] + .04), steps=(2, 2), name="water")
m = bpy.data.materials.new("water"); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); new = lambda k: n.new(f"ShaderNode{k}")
refr, shine, fres, down, path, either, seen, last, end = [new(k) for k in ("BsdfRefraction", "BsdfGlossy", "Fresnel", "BsdfTransparent", "LightPath", "Math", "MixShader", "MixShader", "OutputMaterial")]
refr.inputs["IOR"].default_value = fres.inputs["IOR"].default_value = 1.33; refr.inputs["Roughness"].default_value = 0; refr.inputs["Color"].default_value = (*TONE, 1); shine.inputs["Roughness"].default_value = .03; either.operation = "MAXIMUM"
for a, b in ((fres.outputs[0], seen.inputs[0]), (refr.outputs[0], seen.inputs[1]), (shine.outputs[0], seen.inputs[2]), (path.outputs["Is Camera Ray"], either.inputs[0]), (path.outputs["Is Glossy Ray"], either.inputs[1]), (either.outputs[0], last.inputs[0]), (down.outputs[0], last.inputs[1]), (seen.outputs[0], last.inputs[2]), (last.outputs[0], end.inputs["Surface"])): l.new(a, b)
sheet.data.materials.append(m)

# ---------- The light ----------
sun = light("SUN", SUN * 8, 5.4, (1, .92, .80), look=(0, 0, 0), radius=math.radians(.9)); w = sky("kloofendal_48d_partly_cloudy_puresky", "1k", .8, tint=(1, 1, 1))
# The sun of the sky would fall a second time, so nothing in the sky is brighter than a cloud.
n, l = w.node_tree.nodes, w.node_tree.links; into = n["Background"].inputs["Color"]; was = into.links[0].from_socket; cap = n.new("ShaderNodeVectorMath"); cap.operation = "MINIMUM"; cap.inputs[1].default_value = (3, 3, 3); l.new(was, cap.inputs[0]); l.new(cap.outputs[0], into)
cam = camera((0, 0, 6), (0, 0, 0), lens=72); cam.data.sensor_fit = "VERTICAL"; cam.data.sensor_height = 24; cam.rotation_euler = (0, 0, 0)

def both(tag):
    """The same view in the light of the sky, and in the light of the sun."""
    back = n["Background"].inputs["Strength"]; day = back.default_value; got = {}
    for k in ("sky", "sun"):
        sun.hide_render = k == "sky"; back.default_value = day if k == "sky" else 0
        with Clock(): got[k] = _exr(out / f"{tag}-{k}.exr")
    back.default_value = day; sun.hide_render = False; return got
def deep():
    """How far below the water everything is, as part of .25."""
    sheet.hide_render = True; d = shoot_depth(out / f"{WHAT}-depth.exr"); sheet.hide_render = False; return np.clip((d - cam.location.z) / .25, 0, 1)
def develop(a, path):
    h_, w_ = a.shape[:2]; i = bpy.data.images.new("done", w_, h_, float_buffer=True); p = np.ones((h_, w_, 4), np.float32); p[..., :3] = a[::-1]; i.pixels.foreach_set(p.ravel()); i.update()
    s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_depth = "8"; i.save_render(str(path), scene=s); print(path, flush=True)
def note(**facts): (PLACE / f"{WHAT}.json").write_text(json.dumps(facts) + "\n"); print(facts)
from PIL import Image

if WHAT in ("wide", "tall"):
    got = both(WHAT)
    if LOOK: develop(got["sky"] + got["sun"], out / f"{WHAT}.png"); sys.exit()
    low = deep(); whites = [pack({k: a}, PLACE, WHAT, quality=80)["white"] for k, a in got.items()]
    Image.fromarray((low * 255 + .5).astype(np.uint8)).resize((W // 2, H // 2)).save(PLACE / f"{WHAT}-deep.webp", quality=90, method=6)
    # How much light falls on a white sheet at the height of the water: the ink throws some of it back.
    sheet.data.materials[0] = plain("sheet", (1, 1, 1), 1); s.render.resolution_x, s.render.resolution_y = 96, int(96 / ASPECT)
    falls = [np.median(a[int(len(a) * .35):int(len(a) * .9), 8:-8], (0, 1)).tolist() for a in both("sheet").values()]
    note(aspect=ASPECT, edge=(-EDGE[3], -EDGE[2]), depth=DEPTH, sun=list(SUN), exposure=2 ** EXPOSURE, tone=TONE, white=whites, falls=falls)

if WHAT == "floor":
    # Nearer to a drop the pool has no edge, only these tiles again and again.
    sheet.hide_render = True; cam.data.type = "ORTHO"; cam.data.ortho_scale = .62; cam.location = (0, -.25, 3); a = both("floor")
    note(size=.62, white=[pack({k: v * np.array(TONE)}, PLACE, "floor", quality=78)["white"] for k, v in a.items()])

if WHAT == "things":
    # Left, right, bottom, top of each picture, around the middle of its stone. The sun comes from the upper left.
    BOX = (-.25, .51, -.47, .25); cam.data.type = "ORTHO"; cam.data.ortho_scale = BOX[1] - BOX[0]; cam.data.sensor_fit = "HORIZONTAL"; cam.location = ((BOX[0] + BOX[1]) / 2, (BOX[2] + BOX[3]) / 2, 6)
    pale = bright("coast_sand_02", .6, .3, 1.95, .5, (1, .97, .92)); empty = both("empty"); low = deep(); cells = []
    for i, (name, build) in enumerate(THINGS.items()):
        made = [slab(i, pale), *build()]; full = both(name); s.render.resolution_x, s.render.resolution_y = W * 2, H * 2; high = deep(); s.render.resolution_x, s.render.resolution_y = W, H
        # Twice as fine, so that the edge of a thing is soft.
        a = (high < .02).astype(np.float32).reshape(H, 2, W, 2).mean((1, 3)); shade = [np.clip((full[k] / np.maximum(empty[k], .004)).mean(-1), 0, 1) for k in ("sky", "sun")]
        for o in made: o.hide_render = True
        cells.append((full["sky"] + full["sun"], a, shade)); print(name, flush=True)
    if LOOK:
        rows = [np.concatenate([c[0] for c in (cells + cells[:2])[i:i + 3]], 1) for i in range(0, len(cells), 3)]; develop(np.concatenate(rows, 0), out / "things.png"); sys.exit()
    sheet_of = lambda f: np.concatenate([np.concatenate([f(c) for c in cells[i:i + 3]], 1) for i in range(0, len(cells), 3)], 0)
    light_, cover = sheet_of(lambda c: c[0]), sheet_of(lambda c: c[1]); white = float(np.percentile(light_[cover > .5], 99.8)); b = (np.sqrt(np.clip(light_ / white, 0, 1)) * 255 + .5).astype(np.uint8)
    Image.fromarray(np.dstack([b, (cover * 255 + .5).astype(np.uint8)])).save(PLACE / "things.webp", quality=84, alpha_quality=90, method=6)
    shade = np.stack([sheet_of(lambda c: c[2][0]), sheet_of(lambda c: c[2][1]), np.ones_like(cover)], -1); Image.fromarray((shade * 255 + .5).astype(np.uint8)).resize((b.shape[1] // 2, b.shape[0] // 2), Image.BOX).save(PLACE / "shade.webp", quality=88, method=6)
    note(box=BOX, white=round(white, 4), names=list(THINGS), rows=math.ceil(len(THINGS) / 3))
