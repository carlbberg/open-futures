"""An exploration: the ink of the futures wheel on real water. Not used by the site.

    python site/art/futures-wheel.py <folder> <width> <height> <samples> <basin|pond|stones> <wide|tall> [look|light|floor]

<folder> must hold the ink from site/art/wheel-photoreal/ink.cjs, so the rings are the ones of the lens, to the pixel.
The page is 2 units high, and 0, 0 is its middle, as in pond.ts. The water is flat at z = 0 and the camera looks straight
down on it. So a point of the page is a point of the water, and labels stay where they are.

`look` writes one finished picture with the ink. `light` writes the sky and the sun on the empty place, for the browser. `floor` writes one repeat of the tiles.
"""
import sys
import kit
from kit import *
from kit import _exr
from mathutils import Euler

kit._turn = True  # Runs next to another render, with two threads only.
out, W, H, samples = Path(sys.argv[1]), *map(int, sys.argv[2:5])
WHAT, SHAPE = sys.argv[5], sys.argv[6]; job = sys.argv[7] if len(sys.argv) > 7 else "look"
info = json.loads((out / f"ink-{SHAPE}.json").read_text()); ASPECT = info["w"] / info["h"]; wide = SHAPE == "wide"
SPOTS = [(p["x"], -p["y"]) for p in info["spots"]]; R = info["radius"]; rnd = np.random.default_rng(3)
s = start(W, H, samples); s.render.threads_mode = "FIXED"; s.render.threads = 2; s.cycles.max_bounces = 8; s.cycles.transparent_max_bounces = 16

LOOK = {
    "basin": dict(depth=.17, sun=(-.50, .62, .80), power=6.2, warm=(1, .90, .76), sky=("white_home_studio", .72, (.96, 1.0, 1.08)), ripple=1.3, chop=(.0026, .12, .36), tone=(.97, 1, .995), light=.45),
    "pond": dict(depth=.20, sun=(-.55, .45, .80), power=5.6, warm=(1, .93, .82), sky=("kloofendal_48d_partly_cloudy_puresky", .8, (1, 1, 1)), ripple=1.0, chop=(.0042, .09, .30), tone=(.80, .98, .96), light=.35),
    "stones": dict(depth=.20, sun=(-.52, .60, .74), power=5.4, warm=(1, .92, .80), sky=("kloofendal_48d_partly_cloudy_puresky", .8, (1, 1, 1)), ripple=.85, chop=(.0050, .10, .34), tone=(.90, 1, .99), light=.42),
}[WHAT]
s.view_settings.exposure = LOOK["light"]; DEPTH = LOOK["depth"]; SUN = Vector(LOOK["sun"]).normalized()
# The edge of the water: left, right, bottom, top. On a phone the sides lie outside the page.
EDGE = (-1.715, 1.715, -.985, .455) if wide else (-.52, .52, -.795, .505)
RIM = .05 if wide else .042

# ---------- The ink, and what the light does on its way down ----------
def ink():
    """Coverage, and the colour of light that went through it, from the top row down."""
    a = np.fromfile(out / f"ink-{SHAPE}.raw", np.uint8).reshape(info["h"], info["w"], 4)[::-1] / 255.0
    cover = a[..., 3:].copy(); c = np.where(cover > .01, a[..., :3] / np.maximum(cover, .01), 1); c = np.clip(c, 0, 1)
    cover[np.abs(c - np.array([169, 186, 183]) / 255).max(-1) < .09] = 0  # The thin grey lines of the lens: real water has its own.
    c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); return c, cover

def waves(x, y):
    """Small rings around each drop, and the slow swell of a bowl that stands on a table."""
    k = LOOK["ripple"]; z = .0016 * (np.sin(x * 5.1 + y * 2.3 + 1) + np.sin(y * 7.3 - x * 3.1) + .6 * np.sin((x + y) * 11.7 + 2) + .45 * np.sin((x * .8 - y) * 17.9) + .25 * np.sin((x * 1.3 + y * .4) * 31))
    for i, (px, py) in enumerate(SPOTS):
        r = np.hypot(x - px, y - py); front = R * (.55 + .5 * ((i * .37) % 1)); z = z + (.0062 if wide else .0030) * np.exp(-((r - front) / (R * .42)) ** 2) * np.cos((r - front) * 46 / (R / .33))
    for a, lx, ly, ph in CHOP: z = z + a * np.sin(x * lx + y * ly + ph)
    return z * k

def chop(n, high, short, long):
    """Small waves from everywhere. They draw the net of light that clear water throws on its bottom."""
    q = np.random.default_rng(8); out = []
    for i in range(n): size, turn = math.exp(q.uniform(math.log(short), math.log(long))), q.uniform(0, math.tau); k = math.tau / size; out.append((high * math.sqrt(2 / n) * (size / long) ** 1.2, k * math.cos(turn), k * math.sin(turn), q.uniform(0, math.tau)))
    return out
CHOP = chop(26, *LOOK["chop"]) if job == "look" else []  # The browser makes its own waves.
if job != "look": LOOK["ripple"] = 0

def pic(a, name, data=True):
    h, w = a.shape[:2]; i = bpy.data.images.new(name, w, h, float_buffer=True, is_data=data); p = np.ones((h, w, 4), np.float32); p[..., :3] = a[::-1]; i.pixels.foreach_set(p.ravel()); i.update(); i.pack(); return i

COLOUR, COVER = ink()
# Ink is a thin film: it lets its own colour through, and throws some of it back.
DENSE = np.power(np.clip(COLOUR, .004, 1), 1.25); THROUGH = 1 - COVER * (1 - DENSE)

def under_water():
    """Where the sun lands after it went through the waves and the ink, for each point that a straight ray would cross."""
    k = 2; w, h = (1600, 900) if wide else (700, 1514); xs = (np.arange(w * k) + .5) / (w * k) * 2 * ASPECT - ASPECT; ys = 1 - (np.arange(h * k) + .5) / (h * k) * 2
    x, y = np.meshgrid(xs, ys); e = 1e-3; gx = (waves(x + e, y) - waves(x - e, y)) / (2 * e); gy = (waves(x, y + e) - waves(x, y - e)) / (2 * e)
    n = np.stack([-gx, -gy, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); d = -np.array(SUN); eta = 1 / 1.33
    c = -(n @ d)[..., None]; t = eta * d + (eta * c - np.sqrt(1 - eta ** 2 * (1 - c ** 2))) * n; t *= DEPTH / -t[..., 2:]
    back = np.array(SUN)[:2] / SUN.z * DEPTH; px = x + t[..., 0] + back[0]; py = y + t[..., 1] + back[1]
    i, j = ((px + ASPECT) / (2 * ASPECT) * w).astype(int), ((1 - py) / 2 * h).astype(int); ok = (i >= 0) & (i < w) & (j >= 0) & (j < h); at = (j * w + i)[ok]
    from PIL import Image
    def small(a): return np.stack([np.asarray(Image.fromarray(a[..., q].astype(np.float32)).resize((w * k, h * k), Image.BOX)) for q in range(3)], -1)
    T = small(THROUGH) * LOOK["tone"] if job == "look" else np.ones((h * k, w * k, 3)); m = np.stack([np.bincount(at, T[..., q][ok], w * h) for q in range(3)], -1).reshape(h, w, 3) / k ** 2
    b = max(1, int(.0045 * h / 2)); kern = np.exp(-(np.arange(-3 * b, 3 * b + 1) / b) ** 2 / 2); kern /= kern.sum()
    for axis in (0, 1): m = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 3 * b, "edge"), kern, "valid"), axis, m)
    return np.clip(m, 0, 3.5)

def water():
    """One sheet. The camera sees real water. Light on its way to the bottom takes the pattern that under_water worked out."""
    nx, ny = (900, 506) if wide else (420, 908); g = ground(lambda x, y: waves(x, y), x=(EDGE[0] - .04, EDGE[1] + .04), y=(EDGE[2] - .04, EDGE[3] + .04), steps=(nx, ny), name="water")
    m = bpy.data.materials.new("water"); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); N = lambda k, **v: [n.new(k), [setattr(n[-1], a, b) for a, b in v.items()]][0]
    co = N("ShaderNodeTexCoord"); mp = N("ShaderNodeMapping"); mp.inputs["Location"].default_value = (.5, .5, 0); mp.inputs["Scale"].default_value = (.5 / ASPECT, .5, 1); l.new(co.outputs["Object"], mp.inputs["Vector"])
    def tex(i): t = N("ShaderNodeTexImage"); t.image = i; t.extension = "EXTEND"; l.new(mp.outputs[0], t.inputs[0]); return t.outputs["Color"]
    film = job == "look"; through = tex(pic(THROUGH, "through")) if film else None
    refr = N("ShaderNodeBsdfRefraction"); refr.inputs["IOR"].default_value = 1.33; refr.inputs["Roughness"].default_value = 0; shine = N("ShaderNodeBsdfGlossy"); shine.inputs["Roughness"].default_value = .03
    fres = N("ShaderNodeFresnel"); fres.inputs["IOR"].default_value = 1.33; body = refr.outputs[0]
    refr.inputs["Color"].default_value = (*LOOK["tone"], 1)
    if film:
        l.new(tex(pic(THROUGH * LOOK["tone"], "seen through")), refr.inputs["Color"]); d = N("ShaderNodeBsdfDiffuse"); l.new(tex(pic(np.power(COLOUR, 1.25), "colour")), d.inputs["Color"]); k = N("ShaderNodeMath"); k.operation = "MULTIPLY"; k.inputs[1].default_value = .42
        l.new(tex(pic(np.repeat(COVER, 3, -1), "cover")), k.inputs[0]); x = N("ShaderNodeMixShader"); l.new(k.outputs[0], x.inputs[0]); l.new(body, x.inputs[1]); l.new(d.outputs[0], x.inputs[2]); body = x.outputs[0]
    seen = N("ShaderNodeMixShader"); l.new(fres.outputs[0], seen.inputs[0]); l.new(body, seen.inputs[1]); l.new(shine.outputs[0], seen.inputs[2])
    down = N("ShaderNodeBsdfTransparent"); way = N("ShaderNodeMix", data_type="RGBA"); way.name = "way"; way.inputs["Factor"].default_value = 1
    if film: l.new(through, way.inputs["A"])
    else: way.inputs["A"].default_value = (1, 1, 1, 1)
    l.new(tex(pic(under_water(), "under")), way.inputs["B"]); l.new(way.outputs["Result"], down.inputs["Color"])
    path = N("ShaderNodeLightPath"); pick = N("ShaderNodeMath"); pick.operation = "MAXIMUM"; l.new(path.outputs["Is Camera Ray"], pick.inputs[0]); l.new(path.outputs["Is Glossy Ray"], pick.inputs[1])
    last = N("ShaderNodeMixShader"); l.new(pick.outputs[0], last.inputs[0]); l.new(down.outputs[0], last.inputs[1]); l.new(seen.outputs[0], last.inputs[2]); o = N("ShaderNodeOutputMaterial"); l.new(last.outputs[0], o.inputs["Surface"])
    g.data.materials.append(m); return way.inputs["Factor"]

# ---------- The place ----------
def edge(x, y, round_=.10):
    """How far a point is from the edge of the water. Less than 0 is inside."""
    cx, cy = (EDGE[0] + EDGE[1]) / 2, (EDGE[2] + EDGE[3]) / 2; qx, qy = np.abs(x - cx) - (EDGE[1] - EDGE[0]) / 2 + round_, np.abs(y - cy) - (EDGE[3] - EDGE[2]) / 2 + round_
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - round_
ease = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1))

def put(name, x, y, z, width, turn=0, part=None, tilt=(0, 0), res="1k"):
    """A thing, sized by how wide it should be, standing on z. `tilt` lays it down first."""
    b = model(name, res, part); lie = Euler((*tilt, 0)).to_matrix(); pts = np.array([lie @ (o.matrix_world @ Vector(c)) for o in b.objects for c in o.bound_box]); lo, hi = pts.min(0), pts.max(0)
    k = width / max(hi[0] - lo[0], hi[1] - lo[1]); mid = (lo + hi) / 2; c, n = math.cos(turn), math.sin(turn)
    return place(b, (x - (mid[0] * c - mid[1] * n) * k, y - (mid[0] * n + mid[1] * c) * k, z - lo[2] * k), turn, k, tilt)

def leaves(points, size=.5, name="pachira_aquatica_01"):
    """A plant by the window. Nobody sees it, only its shade."""
    for i, (x, y, far) in enumerate(points):
        e = put(name, x, y, 0, size, turn=i * 2.1); e.location = Vector((x, y, 0)) + SUN * far; e.visible_camera = e.visible_glossy = False

def basin():
    glaze = plain("glaze", (.80, .90, .895), rough=.10); p = glaze.node_tree.nodes["Principled BSDF"]; n, l = glaze.node_tree.nodes, glaze.node_tree.links
    # Glaze is thinner on an edge and gathers in the corners.
    co, sep, ramp, no = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeValToRGB"), n.new("ShaderNodeTexNoise"); l.new(co.outputs["Object"], sep.inputs[0])
    k = n.new("ShaderNodeMapRange"); k.inputs["From Min"].default_value = -DEPTH; k.inputs["From Max"].default_value = .05; l.new(sep.outputs["Z"], k.inputs["Value"]); l.new(k.outputs[0], ramp.inputs[0])
    e = ramp.color_ramp.elements; e[0].color = (.60, .83, .82, 1); e[1].color = (.90, .90, .87, 1); e.new(.55).color = (.50, .78, .775, 1); e.new(.9).color = (.86, .90, .88, 1); l.new(ramp.outputs[0], p.inputs["Base Color"])
    no.inputs["Scale"].default_value = 9; b = n.new("ShaderNodeBump"); b.inputs["Strength"].default_value = .05; b.inputs["Distance"].default_value = .02; l.new(co.outputs["Object"], no.inputs["Vector"]); l.new(no.outputs[0], b.inputs["Height"]); l.new(b.outputs[0], p.inputs["Normal"])
    def dish(x, y):
        d = edge(x, y); up = .035; inside = -DEPTH + (DEPTH + up) * ease((d + .075) / .085) ** 1.1
        t = np.clip((d - .01) / RIM, 0, 1); rim = up + .012 * np.sqrt(np.maximum(0, 1 - (2 * t - 1) ** 2)); return np.where(d < .01, inside, np.where(d < .01 + RIM, rim, up - (d - .01 - RIM) * 9))
    nx, ny = (1500, 760) if wide else (560, 900); ground(dish, x=(EDGE[0] - .09, EDGE[1] + .09), y=(EDGE[2] - .09, EDGE[3] + .09), steps=(nx, ny), material=glaze, name="dish")
    top = ground(lambda x, y: 0 * x - DEPTH - .03, x=(-3.2, 3.2), y=(-2.4, 2.4), steps=(2, 2), material=bright("white_oak_veneer", 1.5, .25, 1.45, .55), name="table")
    brush(*((.03, .97, -1.80) if wide else (-.44, -.885, .07)), long=.62 if wide else .5)
    if wide: leaves([(1.05, .75, 2.6), (-1.5, -.2, 2.9), (.35, -.75, 3.0)], .9)
    else: leaves([(.5, .62, 2.6), (-.5, -.3, 2.9)], .8)

def bright(name, metres, bump, gain, grey, tint=(1, 1, 1), turn=0.0, res="2k"):
    """A scanned surface, made paler: `grey` takes colour away."""
    m = surface(name, res, metres, bump=bump, turn=turn); paler(m, gain, grey, tint); return m

def paler(m, gain, grey, tint=(1, 1, 1)):
    n, l = m.node_tree.nodes, m.node_tree.links; p = next(x for x in n if x.type == "BSDF_PRINCIPLED"); was = p.inputs["Base Color"].links[0].from_socket
    h = n.new("ShaderNodeHueSaturation"); h.inputs["Saturation"].default_value = grey; h.inputs["Value"].default_value = gain; l.new(was, h.inputs["Color"]); x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.inputs["Factor"].default_value = 1
    l.new(h.outputs[0], x.inputs["A"]); x.inputs["B"].default_value = (*tint, 1); l.new(x.outputs["Result"], p.inputs["Base Color"])

def spun(name, profile, material, steps=40):
    """A round thing from its outline: [(how far along, how thick)], lying along x."""
    a = np.linspace(0, math.tau, steps, endpoint=False); v = [(x, r * math.cos(q), r * math.sin(q)) for x, r in profile for q in a]
    f = [(i * steps + j, i * steps + (j + 1) % steps, (i + 1) * steps + (j + 1) % steps, (i + 1) * steps + j) for i in range(len(profile) - 1) for j in range(steps)]
    m = bpy.data.meshes.new(name); m.from_pydata(v, [], f); m.shade_smooth(); m.materials.append(material); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o

def brush(x, y, turn, long=.6):
    """The brush that let the drops fall, across the edge of the basin. Poly Haven has none, so it is built here."""
    wood, band, hair, wet = surface("bamboo_veneer", "1k", .4, bump=.1), plain("band", (.10, .035, .02), .3), plain("hair", (.80, .68, .50), .8), plain("hair wet", (.03, .05, .16), .25)
    k = long; made = [spun("handle", [(.0, 0), (.002, .013), (.25, .0145), (.255, .0165), (.262, .0145), (.52, .014), (.525, .016), (.532, .014), (.78, .013)], wood), spun("band", [(.775, .0135), (.78, .0175), (.83, .0175), (.835, .0165)], band),
        spun("hair", [(.834, .016), (.86, .0185), (.89, .0175), (.915, .0135)], hair), spun("tip", [(.913, .0138), (.935, .010), (.96, .005), (.985, .0008)], wet)]
    for o in made: o.scale = (k, k * 1.5, k * 1.5); o.location = (x, y, .035 + .0275 * k); o.rotation_euler = (0, 0, turn)

def far(x, y): return min(math.hypot(x - a, y - b) for a, b in SPOTS)

def pond():
    """A clear stream that stands still for a moment: scanned pebbles on the bottom, rocks and plants around it."""
    shore = lambda x, y: edge(x, y, .3) + .045 * np.sin(x * 7 + 1) + .025 * np.sin(x * 19 + y * 13) + .03 * np.sin(y * 9 + 2)
    bed = lambda x, y: -DEPTH + .02 * np.sin(x * 2.1 + 1) * np.cos(y * 2.7) + (DEPTH + .05) * ease((shore(x, y) + .14) / .26)
    ground(bed, x=(-2.2, 2.2), y=(-1.4, 1.4), steps=(700, 440), material=bright("ganges_river_pebbles", .85, .9, 1.9, .55, (1, .98, .93)), name="bed")
    ground(lambda x, y: .075 - .2 * ease((.655 + .02 * np.sin(x * 8) + .012 * np.sin(x * 21) - y) / .10), x=(-2.2, 2.2), y=(.5, 1.5), steps=(500, 160), material=bright("coast_sand_01", 1.1, .4, 2.1, .6, (1, .97, .91)), name="bank")
    rocks = [("namaqualand_stones_01", f"namaqualand_stones_01_{q}_LOD0") for q in "abcde"] + [(f"moon_rock_0{i}", None) for i in (1, 2, 4, 5, 6, 7)]
    for name in sorted({a for a, _ in rocks}):  # The five small ones share one material.
        for o in model(name, part=f"{name}_a_LOD0" if name == "namaqualand_stones_01" else None).objects:
            for slot in o.material_slots: paler(slot.material, 1.5, .8, (1, .97, .92))
    def rock(x, y, size, small):
        name, part = rocks[rnd.integers(5) if small else 5 + rnd.integers(6)]; put(name, x, y, float(bed(np.array(x), np.array(y))) - size * .15, size, rnd.uniform(0, 6.3), part, tuple(rnd.normal(0, .2, 2)))
    for k in range(2600):
        x, y = rnd.uniform(-ASPECT - .1, ASPECT + .1), rnd.uniform(-1.05, .70); d = float(shore(np.array(x), np.array(y)))
        if (-.06 if wide else 0) < d < .10: big = rnd.random() < .22; rock(x, y, (rnd.uniform(.10, .26) if big else rnd.uniform(.025, .08)) * (1 if wide else .55), not big)
    plants = [("fern_02", f"fern_02_{q}", .42) for q in "abcd"] + [("periwinkle_plant", f"periwinkle_plant_0{i}_LOD0", .16) for i in range(1, 7)]
    for k in range(400):
        x, y = rnd.uniform(-ASPECT - .1, ASPECT + .1), rnd.uniform(-1.05, .95); d = float(shore(np.array(x), np.array(y)))
        if not .05 < d < .24 or y > .62: continue
        name, part, size = plants[rnd.integers(4) if rnd.random() < .3 else 4 + rnd.integers(6)]; put(name, x, y, float(bed(np.array(x), np.array(y))) - .01, size * rnd.uniform(.7, 1.1) * (1 if wide else .7), rnd.uniform(0, 6.3), part)
    if wide: leaves([(1.4, .9, 2.6), (-1.7, .5, 2.9)], .9)
    else: leaves([(.45, .9, 2.6)], .8)

def stones():
    """A garden pool on a summer morning. Each ring runs out from a flat stone, with one real thing on it that stands for the change."""
    tile = bright("square_tiles_03", .62, .5, 6.0, .10, (.64, 1, .97)); ground(lambda x, y: 0 * x - DEPTH, x=(-2.2, 2.2), y=(-1.5, 1.5), steps=(2, 2), material=tile, name="floor")
    nx, ny = (1400, 760) if wide else (560, 900)
    def coping(x, y):
        d = edge(x, y, .03); return np.where(d < 0, -DEPTH - .05, .045 - .03 * np.maximum(0, 1 - np.clip(d / .03, 0, 1)) ** 2)
    ground(coping, x=(-2.2, 2.2), y=(-1.4, 1.4), steps=(nx, ny), material=bright("marble_01", 1.6, .1, 1.5, .5, (1, .985, .95)), name="coping")
    k = 1 if wide else .66; pale = bright("coast_sand_02", .6, .3, 1.95, .5, (1, .97, .92))
    for i, (x, y) in enumerate(SPOTS):
        ROWS.append(slab(x, y, .185 * k, .030, i, pale)); name, width, turn, kw = THINGS[i]; ROWS.append(put(name, x, y, .030, width * k, turn, **kw))

def slab(x, y, size, top, seed, material):
    """A flat stepping stone with a worn edge, standing on the bottom."""
    q = np.random.default_rng(seed); a = np.linspace(0, math.tau, 140, endpoint=False); r = 1 + sum(q.normal(0, .035 / f ** .7) * np.cos(f * a + q.uniform(0, 6)) for f in (2, 3, 4, 5, 7, 11, 17))
    rows = [(1.06, -DEPTH - .01), (1.03, top - .05), (1.0, top - .022), (.985, top - .010), (.96, top - .003), (.92, top), (.6, top), (.3, top), (.001, top)]
    v = [(size * k * m * math.cos(b), size * k * m * math.sin(b), z) for k, z in rows for b, m in zip(a, r)]; n = len(a)
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rows) - 1) for j in range(n)]
    m = bpy.data.meshes.new("slab"); m.from_pydata(v, [], f); m.shade_smooth(); m.materials.append(material); o = bpy.data.objects.new("slab", m); bpy.context.scene.collection.objects.link(o); o.location = (x, y, 0); return o

#: What stands in the water. The browser moves it with its ring, so it gets its own pictures.
ROWS = []
THINGS = [("medical_box", .38, math.pi + .2, {}), ("classic_laptop", .42, -.15, {}), ("Ukulele_01", .62, .9, dict(tilt=(-math.pi / 2, 0))), ("vintage_pocket_watch", .34, .5, dict(tilt=(-math.pi / 2, 0))), ("lightbulb_01", .30, .6, dict(tilt=(math.pi / 2, 0))), ("football", .30, .5, dict(part="football_inflated"))]

{"basin": basin, "pond": pond, "stones": stones}[WHAT]()
way = water()
sun = light("SUN", SUN * 8, LOOK["power"], LOOK["warm"], look=(0, 0, 0), radius=math.radians(.9))
name, strength, tint = LOOK["sky"]; w = sky(name, "1k", strength, tint=tint)
# The sun of the sky would fall a second time, so nothing in the sky is brighter than a cloud.
n, l = w.node_tree.nodes, w.node_tree.links; into = n["Background"].inputs["Color"]; was = into.links[0].from_socket; cap = n.new("ShaderNodeVectorMath"); cap.operation = "MINIMUM"; cap.inputs[1].default_value = (3, 3, 3); l.new(was, cap.inputs[0]); l.new(cap.outputs[0], into)

cam = camera((0, 0, 6), (0, 0, 0), lens=72); cam.data.sensor_fit = "VERTICAL"; cam.data.sensor_height = 24; cam.rotation_euler = (0, 0, 0)

def both(tag):
    """The sky goes down as it is. The sun takes the pattern of the waves with it."""
    back = w.node_tree.nodes["Background"].inputs["Strength"]; day = back.default_value; got = {}
    for k in ("sky", "sun"):
        way.default_value = 1 if k == "sun" else 0; sun.hide_render = k == "sky"; back.default_value = day if k == "sky" else 0
        with Clock(): got[k] = _exr(out / f"{tag}-{k}.exr")
    back.default_value = day; sun.hide_render = False; return got

def develop(a, path):
    i = pic(a, "done", data=False); s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_depth = "8"; i.save_render(str(path), scene=s); print(path, flush=True)

if job == "look": got = both(f"{WHAT}-{SHAPE}-look"); develop(got["sky"] + got["sun"], out / f"{WHAT}-{SHAPE}-look.png")
if job == "light":
    from PIL import Image
    PLACE = Path(__file__).parent / "wheel-photoreal/place"; PLACE.mkdir(exist_ok=True); tag = f"{WHAT}-{SHAPE}"; sheet = bpy.data.objects["water"]
    def show(on):
        for o in ROWS: o.hide_render = not on
    def deep(): sheet.hide_render = True; d = shoot_depth(out / "depth.exr"); sheet.hide_render = False; return np.clip((d - 6) / .25, 0, 1)
    show(False); empty = both(tag + "-empty"); low = deep(); facts = {"what": WHAT, "aspect": ASPECT, "depth": DEPTH, "sun": list(SUN), "exposure": 2 ** LOOK["light"], "tone": LOOK["tone"], "spots": SPOTS, "radius": R}
    facts["white"] = [pack({k: a}, PLACE, tag, quality=80)["white"] for k, a in empty.items()]; Image.fromarray((low * 255 + .5).astype(np.uint8)).resize((W // 2, H // 2)).save(PLACE / f"{tag}-deep.webp", quality=90, method=6)
    # How much light falls on a white sheet at the height of the water: the ink throws some of it back.
    white = plain("sheet", (1, 1, 1), 1); keep = list(sheet.data.materials); sheet.data.materials[0] = white; s.render.resolution_x, s.render.resolution_y = 96, int(96 / ASPECT); flat = both("sheet"); facts["falls"] = [np.median(a[int(len(a) * .35):int(len(a) * .9), 8:-8], (0, 1)).tolist() for a in flat.values()]
    sheet.data.materials[0] = keep[0]; s.render.resolution_x, s.render.resolution_y = W, H
    if ROWS:
        show(True); full = both(tag + "-full"); high = deep(); k = 1 if wide else .66; box = (-.30 * k, .54 * k, -.44 * k, .30 * k); u = H / 2; w_, h_ = int((box[1] - box[0]) * u), int((box[3] - box[2]) * u); facts["box"] = box
        def atlas(a):
            # Each thing with the shade it throws, next to each other: three in a row.
            a = np.pad(a, ((h_, h_), (w_, w_)) + ((0, 0),) * (a.ndim - 2), "edge"); t = [a[(j := int((1 - y - box[3]) * u) + h_):j + h_, (i := int((x + ASPECT + box[0]) * u) + w_):i + w_] for x, y in SPOTS]; return np.concatenate([np.concatenate(t[:3], 1), np.concatenate(t[3:], 1)])
        facts["white"] += [pack({f"things-{q}": atlas(a)}, PLACE, tag, quality=80)["white"] for q, a in full.items()]
        solid = (low - high > .004).astype(np.float32); m = np.stack([atlas(solid), atlas(high), 0 * atlas(high)], -1); Image.fromarray((m * 255 + .5).astype(np.uint8)).save(PLACE / f"{tag}-things-deep.webp", quality=92, method=6)
    (PLACE / f"{tag}.json").write_text(json.dumps(facts) + "\n"); print(facts)
if job == "floor":
    # One repeat of the bottom, seen from close by. Nearer to a ring the pool has no edge, only this again and again.
    PLACE = Path(__file__).parent / "wheel-photoreal/place"; bpy.data.objects["water"].hide_render = True
    for o in ROWS: o.hide_render = True
    cam.data.type = "ORTHO"; cam.data.ortho_scale = .62; cam.location = (0, -.25, 3); a = both("floor")
    print({"floor": [pack({k: v * np.array(LOOK["tone"])}, PLACE, f"{WHAT}-floor", quality=82)["white"] for k, v in a.items()]})
