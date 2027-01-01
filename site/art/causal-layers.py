"""The dive of causal-layers: four places in one sea, each a little deeper.

    ~/blender/bin/python site/art/causal-layers.py <out folder> <width> <height> <samples> <station 1-4> [final]

A height above the width gives the picture for phones. The light is white and there is no water in it: the page adds the
colour, the haze, the moving light on the ground and the surface, so that the sea can change while somebody looks at it.
With `final`, the pictures go to site/causal-layers/place/. Without it, a quick guess at the look goes to <out folder>.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import *
import bmesh

OUT, W, H, SAMPLES, STATION = Path(sys.argv[1]), *map(int, sys.argv[2:6]); FINAL = "final" in sys.argv; TALL = H > W
rnd = np.random.default_rng(7)
start(W, H, SAMPLES)

# ---------- What the sea does to things ----------

def dome(up=1.0, side=.32, down=.06, group="sky"):
    """Soft white light, most of it from above, as it is under water."""
    w = bpy.data.worlds.new("dome"); bpy.context.scene.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links
    co, sp, ramp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeValToRGB"); half = n.new("ShaderNodeMapRange")
    half.inputs["From Min"].default_value = -1; l.new(co.outputs["Generated"], sp.inputs[0]); l.new(sp.outputs["Z"], half.inputs["Value"]); l.new(half.outputs[0], ramp.inputs[0])
    e = ramp.color_ramp.elements; e[0].position, e[1].position = .2, .92; e[0].color, e[1].color = (down,) * 3 + (1,), (up,) * 3 + (1,); m = e.new(.55); m.color = (side,) * 3 + (1,)
    l.new(ramp.outputs[0], n["Background"].inputs["Color"])

def old(things, coat=(.16, .17, .10), much=.6, silt=(.42, .38, .30), dust=.5, metal=None, fine=1.0):
    """Years under water: growth in patches, silt on what faces up, and less shine. Works on collections and objects."""
    mats = {s.material for t in things for o in (t.objects if hasattr(t, "objects") else [t]) for s in o.material_slots if s.material}
    for m in mats:
        if not m.use_nodes: continue
        n, l = m.node_tree.nodes, m.node_tree.links; p = next((x for x in n if x.type == "BSDF_PRINCIPLED"), None)
        if not p: continue
        geo = n.new("ShaderNodeNewGeometry"); sep = n.new("ShaderNodeSeparateXYZ"); l.new(geo.outputs["Normal"], sep.inputs[0])
        def patches(scale, low, high, seed):
            t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = scale * fine; t.inputs["Detail"].default_value = 7; t.inputs["Roughness"].default_value = .65
            add = n.new("ShaderNodeVectorMath"); add.inputs[1].default_value = (seed, seed * 2, 0); l.new(geo.outputs["Position"], add.inputs[0]); l.new(add.outputs[0], t.inputs["Vector"])
            r = n.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = low, high; l.new(t.outputs["Fac"], r.inputs["Value"]); return r.outputs[0]
        def calc(how, a, b):
            x = n.new("ShaderNodeMath"); x.operation = how; x.use_clamp = True
            for i, v in enumerate((a, b)):
                if isinstance(v, (int, float)): x.inputs[i].default_value = v
                else: l.new(v, x.inputs[i])
            return x.outputs[0]
        base = p.inputs["Base Color"]; colour = base.links[0].from_socket if base.links else None
        def over(colour, new, fac):
            x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; l.new(fac, x.inputs["Factor"]); x.inputs["B"].default_value = (*new, 1)
            if colour: l.new(colour, x.inputs["A"])
            else: x.inputs["A"].default_value = base.default_value[:]
            return x.outputs["Result"]
        up = n.new("ShaderNodeMapRange"); up.inputs["From Min"].default_value, up.inputs["From Max"].default_value = .25, .85; l.new(sep.outputs["Z"], up.inputs["Value"])
        grown = calc("MULTIPLY", patches(1.3, .62 - .3 * much, .80 - .3 * much, 3.), .9)
        dusty = calc("MULTIPLY", calc("MULTIPLY", up.outputs[0], patches(2.2, .3, .62, 9.)), dust)
        c = over(over(colour, coat, grown), silt, dusty); l.new(c, base)
        q = p.inputs["Metallic"]
        if metal is not None:
            for k in list(q.links): l.remove(k)
            q.default_value = metal
        q = p.inputs["Roughness"]; src = q.links[0].from_socket if q.links else q.default_value; l.new(calc("MAXIMUM", calc("ADD", src, .12), .45), q)
    return things

def tube(points, radius, material, name="tube", sides=12):
    """A pipe or a rope along some points."""
    c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = radius; c.bevel_resolution = sides // 4; c.use_fill_caps = True
    s = c.splines.new("NURBS"); s.points.add(len(points) - 1); s.use_endpoint_u = True; s.order_u = 4
    for q, p in zip(s.points, points): q.co = (*p, 1)
    o = bpy.data.objects.new(name, c); bpy.context.scene.collection.objects.link(o); c.materials.append(material); return o

def spar(points, profile, material, name="spar", worn=.02, seed=0, step=.12):
    """A post or a timber: a cross-section along some points, with the dents and knobs that the sea gives it."""
    from mathutils import noise
    p = np.array(points, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; t = np.linspace(0, d[-1], max(4, int(d[-1] / step))); p = np.stack([np.interp(t, d, p[:, k]) for k in range(3)], -1)
    way = np.gradient(p, axis=0); way /= np.linalg.norm(way, axis=1)[:, None]; side = np.cross(way, (0, 1, 0)); side /= np.maximum(np.linalg.norm(side, axis=1)[:, None], 1e-6)
    if abs(way[0] @ np.array((0, 1, 0))) > .9: side = np.cross(way, (0, 0, 1)); side /= np.linalg.norm(side, axis=1)[:, None]
    other = np.cross(way, side); n = len(profile); v = []
    for i in range(len(p)):
        end = 1 - .12 * (i in (0, len(p) - 1))
        for a, b in profile:
            q = p[i] + (side[i] * a + other[i] * b) * end; q0 = Vector((q[0] + seed, q[1], q[2])); o = side[i] * a + other[i] * b; o /= np.linalg.norm(o) + 1e-9
            v.append(q + o * (worn * 1.6 * noise.noise(q0 * 2.3) + worn * noise.noise(q0 * 8) + worn * .8 * max(0, noise.noise(q0 * 17))))
    f = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(p) - 1) for k in range(n)] + [tuple(range(n)), tuple(range((len(p) - 1) * n, len(p) * n))]
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(x) for x in v], [], f); m.materials.append(material); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); m.shade_smooth()
    ring = np.r_[0, np.cumsum([math.dist(profile[k], profile[(k + 1) % n]) for k in range(n)])]; u = m.uv_layers.new(); at = 0
    for poly in m.polygons:
        q = list(poly.vertices); side_ = len(q) == 4 and poly.index < (len(p) - 1) * n
        for j, (loop, x) in enumerate(zip(poly.loop_indices, q)):
            i, k = divmod(x, n); u.data[loop].uv = (t[i] + seed * .37, ring[n if k == 0 and poly.index % n == n - 1 else k] + seed * .61) if side_ else (profile[k][0], profile[k][1])
    return o

def smooth(points, n=70):
    """More points on the same bend, so that a rib is bent and not broken."""
    p = np.array(points, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; t = np.linspace(0, d[-1], n); q = np.stack([np.interp(t, d, p[:, k]) for k in range(3)], -1)
    for _ in range(int(n / len(p) * 2)): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    return q

def grain(things, metres=1.2):
    """Lays the picture of the wood along each timber, as it grew, and not across it."""
    for m in {m for o in things for m in o.data.materials}:
        n, l = m.node_tree.nodes, m.node_tree.links; at = n.new("ShaderNodeUVMap"); mp = next(x for x in n if x.type == "MAPPING")
        for k in list(mp.inputs["Vector"].links): l.remove(k)
        l.new(at.outputs[0], mp.inputs["Vector"])
        for t in n:
            if t.type == "TEX_IMAGE": t.projection = "FLAT"

def round_(r, n=24): return [(r * math.cos(a), r * math.sin(a)) for a in np.linspace(0, math.tau, n, endpoint=False)]
def square(w, h, per=5):
    """A sawn timber with worn edges."""
    c = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; out = []
    for i in range(4):
        (a, b), (c1, d) = c[i], c[(i + 1) % 4]
        for k in np.linspace(.06, .94, per): out.append(((a + (c1 - a) * k) * w / 2, (b + (d - b) * k) * h / 2))
    return out

def chain(a, b, link=.16, material=None, sag=0.0):
    """An anchor chain: links that turn by a quarter each time."""
    bpy.ops.mesh.primitive_torus_add(major_radius=link * .5, minor_radius=link * .13, major_segments=20, minor_segments=8, location=(0, 0, -900)); t = bpy.context.object; t.data.materials.append(material)
    for v in t.data.vertices: v.co.x *= .62
    t.data.shade_smooth(); a, b = Vector(a), Vector(b); n = int((b - a).length / (link * .74)); last = a
    for i in range(n):
        f = i / max(1, n - 1); p = a.lerp(b, f); p.z -= sag * 4 * f * (1 - f); o = bpy.data.objects.new("link", t.data); bpy.context.scene.collection.objects.link(o)
        g = (i + 1) / max(1, n - 1); q = a.lerp(b, g); q.z -= sag * 4 * g * (1 - g); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (q - p).to_track_quat("Y", "Z") @ Vector((0, 1, 0)).rotation_difference(Vector((0, 1, 0))) @ __import__("mathutils").Quaternion((0, 1, 0), math.pi / 2 * (i % 2)); o.location = p

def cut(name, keep, part=None):
    """A copy of a thing without the points where keep(x, y, z) is false. For a statue without its stand."""
    b = model(name, "1k", part); o = b.objects[0]; m = o.data; k = bmesh.new(); k.from_mesh(m)
    bmesh.ops.delete(k, geom=[v for v in k.verts if not keep(*(o.matrix_world @ v.co))], context="VERTS"); k.to_mesh(m); k.free(); return b

def seabed(height, x, y, steps, material):
    """The same function gives the ground and the height for whatever stands on it."""
    ground(height, x=x, y=y, steps=steps, material=material); return lambda px, py: float(height(np.array(float(px)), np.array(float(py))))

def fan(name="fan", colour=(.35, .12, .16), seed=1, size=1.0):
    """A sea fan: branches that split in one plane. Returns a collection."""
    r = np.random.default_rng(seed); c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = .011 * size; c.bevel_resolution = 1
    def grow(p, a, long, thick, left):
        s = c.splines.new("POLY"); s.points.add(3)
        for i in range(4):
            s.points[i].co = (p[0], p[1], p[2], 1); s.points[i].radius = thick * (1 - .1 * i)
            if i < 3: a += r.normal(0, .12); p = (p[0] + math.sin(a) * long / 3, p[1] + r.normal(0, .012) * size, p[2] + math.cos(a) * long / 3)
        if left: grow(p, a - r.uniform(.2, .55), long * r.uniform(.72, .92), thick * .72, left - 1); grow(p, a + r.uniform(.2, .55), long * r.uniform(.72, .92), thick * .72, left - 1)
    for a in (-.35, 0, .4): grow((0, 0, 0), a, .2 * size, 1.9, 6)
    o = bpy.data.objects.new(name, c); c.materials.append(plain(name, colour, .8)); b = bpy.data.collections.new(name); b.objects.link(o); return b

def weed(name="weed", blades=26, tall=1.0, colour=(.10, .15, .04), seed=1):
    """Sea grass: ribbons that bend the same way."""
    r = np.random.default_rng(seed); v, f = [], []
    for _ in range(blades):
        x, y = r.normal(0, .13, 2) * tall; t = tall * r.uniform(.45, 1.1); a = r.uniform(0, math.tau); lean = r.uniform(.15, .5); wide = .013 * r.uniform(.7, 1.5) * tall ** .5; n0 = len(v)
        for i in range(9):
            k = i / 8; bend = lean * k * k * t; w = wide * (1 - k ** 3) + .001; px, pz = x + bend + .05 * math.sin(k * 5 + a) * t * k, t * k * (1 - .18 * lean * k)
            v += [(px - w * math.sin(a), y + w * math.cos(a) + .1 * bend, pz), (px + w * math.sin(a), y - w * math.cos(a) + .1 * bend, pz)]
        f += [(n0 + 2 * i, n0 + 2 * i + 1, n0 + 2 * i + 3, n0 + 2 * i + 2) for i in range(8)]
    m = bpy.data.meshes.new(name); m.from_pydata(v, [], f); m.shade_smooth(); mat = bpy.data.materials.get(name) or plain(name, colour, .55)
    mat.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = 0; m.materials.append(mat); o = bpy.data.objects.new(name, m); b = bpy.data.collections.new(name); b.objects.link(o); return b

def waves(x, y, size=1.0):
    return size * (.5 * np.sin(x * .35 + 1.3 * np.sin(y * .23)) + .3 * np.sin(y * .5 + x * .17 + 2) + .12 * np.sin(x * 1.3 + y * .7))

def ripples(x, y): return .035 * np.sin(y * 5.5 + 1.1 * np.sin(x * .9) + .6 * np.sin(x * 2.3 + y)) * (.6 + .4 * np.sin(x * .31 + y * .23))

rust = lambda: surface("rusty_metal_02", "1k", 1.6)

# ---------- 1. The surface: what people say floats here ----------

def through(u, v, far=None):
    """A point that the camera sees at u, v on the picture (from the top left, 0 to 1): `far` metres away, or else where that line meets the surface."""
    c = bpy.context.scene.camera; f = c.data.sensor_width / c.data.lens / max(W, H); bpy.context.view_layer.update()
    d = (c.matrix_world.to_quaternion() @ Vector(((u - .5) * W * f, (.5 - v) * H * f, -1))).normalized(); return c.location + d * (far or -c.location.z / d.z)

def boat(long=6.4, wide=2.1, deep=.95, strakes=9):
    """A wooden boat of planks that overlap, as somebody sees it from below. It points along x, and 0 is where the water is."""
    paint = [surface("dark_wooden_planks", "2k", 2.6, bump=.5, tint=t) for t in ((5.2, 1.5, 1.0), (8.6, 8.8, 8.0), (1.0, 3.8, 5.0))]
    half = lambda u: wide / 2 * max(0., 1 - abs(u) ** (2.3 if u > 0 else 4.2)) ** .8 * (1 if u > 0 else 1 - .25 * u * u); keel = lambda u: -deep * .62 * (1 - .75 * max(0, u) ** 4 - .25 * max(0, -u) ** 5); made = []
    def skin(u, k):
        """k is 0 at the keel and 1 at the edge."""
        t = k * math.pi / 2; return half(u) * math.sin(t) ** .85, keel(u) + (deep * (.38 + .16 * u * u) - keel(u)) * (1 - math.cos(t)) ** .92
    us = np.linspace(-.97, .995, 90)
    lining = []
    for side in (-1, 1):
        for i in range(strakes):
            v, f = [], []; lo, hi = i / strakes, (i + 1) / strakes + .012
            for u in us:
                for k, out in ((lo, -.02), (lo, .024), (lo + .002, .030), ((lo + hi) / 2, .018), (hi, .002)):
                    y, z = skin(u, max(k, .004)); y2, z2 = skin(u, max(k, .004) + .02); n = np.array((z2 - z, -(y2 - y))) ; n = n / (np.linalg.norm(n) + 1e-6) * (1 if n[1] < 0 else -1)
                    v.append((u * long / 2, side * max(0, y + n[0] * out * (half(u) > .05)), z + n[1] * out))
            f = [(a * 5 + b, a * 5 + b + 1, a * 5 + b + 6, a * 5 + b + 5) for a in range(len(us) - 1) for b in range(4)]
            m = bpy.data.meshes.new("strake"); m.from_pydata(v, [], f); m.materials.append(paint[0 if i < strakes - 4 else 1 if i == strakes - 4 else 2])
            map_ = m.uv_layers.new()
            for l in m.loops: a, b = divmod(l.vertex_index, 5); map_.data[l.index].uv = (us[a] * long / 2 + i * .83 + side, 2.6 * (.055 + .109 * ((i * 4 + (side > 0)) % 9) + (max(0, b - 1) / 3 - .5) * .07))
            o = bpy.data.objects.new("strake", m); bpy.context.scene.collection.objects.link(o); o.location.z = 0; m.shade_smooth(); m.set_sharp_from_angle(angle=.5); made.append(o)
        # No light comes in between the planks.
        v = [(u * long / 2, side * max(0, y - .012), z + .012) for u in us for y, z in [skin(u, k) for k in np.linspace(0, 1, 14)]]; f = [(a * 14 + b, a * 14 + b + 1, a * 14 + b + 15, a * 14 + b + 14) for a in range(len(us) - 1) for b in range(13)]
        m = bpy.data.meshes.new("lining"); m.from_pydata(v, [], f); m.materials.append(plain("lining", (.05, .03, .02), .8)); o = bpy.data.objects.new("lining", m); bpy.context.scene.collection.objects.link(o); lining.append(o)
    made.append(spar([(u * long / 2, 0, keel(u) - .05) for u in np.linspace(-.97, .9, 30)], square(.07, .15), paint[0], "keel", .006)); made.append(spar([(u * long / 2, 0, keel(u) - .02) for u in np.linspace(.88, 1.0, 12)] + [(long / 2 * 1.02, 0, .5)], square(.07, .12), paint[0], "stem", .006))
    made.append(spar([(-long * .5 - .13, 0, z) for z in np.linspace(.4, -.56, 9)], square(.04, .30), paint[1], "rudder", .006))
    grain(made); old(made, coat=(.20, .24, .12), much=.22, dust=0, fine=2.2); return made + lining

def newspaper(seed):
    """Columns, a large line and a picture, and not one letter: nobody should be able to read a headline that we made up."""
    r = np.random.default_rng(seed); h, w = 1024, 720; a = np.ones((h, w, 3), np.float32) * np.array((.86, .82, .72), np.float32) * (1 + r.normal(0, .012, (h, w, 1))); ink = np.array((.10, .10, .11), np.float32)
    def bar(x, y, long, thick, dark=.85): a[int(y):int(y + thick), int(x):int(x + long)] = a[int(y):int(y + thick), int(x):int(x + long)] * (1 - dark) + ink * dark
    def line(x, y, wide, thick, dark):
        e = x
        while e < x + wide - thick: n = thick * r.uniform(1.2, 5); bar(e, y, min(n, x + wide - e), thick, dark * r.uniform(.8, 1)); e += n + thick * .55
    bar(40, 92, 640, 3); line(150, 40, 420, 34, .8); y = 118
    for _ in range(r.integers(1, 3)): line(40, y, r.uniform(430, 640), 40, .92); y += 62
    cols = int(r.integers(3, 5)); cw = 640 / cols; pic = r.integers(0, cols - 1); ph = r.integers(190, 300)
    for c in range(cols):
        yy = y + 14
        if pic <= c < pic + 2:
            if c == pic: g = np.cumsum(np.cumsum(r.normal(0, 1, (ph, int(cw * 2 - 14))), 0), 1); g = (g - g.min()) / np.ptp(g); a[yy:yy + ph, int(40 + c * cw):int(40 + c * cw) + g.shape[1]] *= (.18 + .6 * g)[..., None]
            yy += ph + 16
        while yy < h - 50:
            line(40 + c * cw, yy, cw - 14 if r.random() > .12 else (cw - 14) * r.uniform(.2, .8), 5, .62); yy += 11
    i = bpy.data.images.new(f"news{seed}", w, h); px = np.ones((h, w, 4), np.float32); px[..., :3] = np.clip(a[::-1], 0, 1); i.pixels.foreach_set(px.ravel()); i.pack(); return i

def sheet(seed, size=.5, curl=.12, spread=True):
    """A sheet of wet paper. Light goes through it, so it glows when the sun is behind it."""
    r = np.random.default_rng(seed); w, h = size * (1.42 if spread else .71), size; nx, ny = 44, 32; v, f, uv = [], [], []; p1, p2, p3 = r.uniform(0, 6, 3)
    for j in range(ny):
        for i in range(nx):
            x, y = i / (nx - 1) - .5, j / (ny - 1) - .5; fold = .10 * abs(x) if spread else 0
            z = size * (fold + curl * (math.sin(x * 5 + y * 2.2 + p1) * .55 + 1.7 * (x * math.cos(p2) + y * math.sin(p2)) ** 2 + .35 * math.sin(y * 7 - x * 3 + p3) + 1.6 * max(0, x + y - .55)))
            v.append((x * w, y * h, z)); uv.append(((x + .5) * (2 if spread else 1), y + .5))
    f = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    m = bpy.data.meshes.new("sheet"); m.from_pydata(v, [], f); u = m.uv_layers.new(); [setattr(u.data[l.index], "uv", uv[l.vertex_index]) for l in m.loops]; m.shade_smooth()
    k = bpy.data.materials.new("paper"); k.use_nodes = True; n, l = k.node_tree.nodes, k.node_tree.links; n.clear(); t = n.new("ShaderNodeTexImage"); t.image = newspaper(seed)
    d, tr, mix, out = n.new("ShaderNodeBsdfDiffuse"), n.new("ShaderNodeBsdfTranslucent"), n.new("ShaderNodeMixShader"), n.new("ShaderNodeOutputMaterial"); mix.inputs[0].default_value = .74
    l.new(t.outputs[0], d.inputs[0]); l.new(t.outputs[0], tr.inputs[0]); l.new(d.outputs[0], mix.inputs[1]); l.new(tr.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], out.inputs[0]); m.materials.append(k)
    o = bpy.data.objects.new("sheet", m); b = bpy.data.collections.new("sheet"); b.objects.link(o); return b

def waterline(things):
    """Cuts everything off where the water ends. What is above it can only be seen through the ripples."""
    bpy.context.view_layer.update(); deps = bpy.context.evaluated_depsgraph_get()
    for e in things:
        for o, at in ([(o, e.matrix_world @ o.matrix_world) for o in e.instance_collection.objects] if e.type == "EMPTY" else [(e, e.matrix_world.copy())]):
            m = bpy.data.meshes.new_from_object(o.evaluated_get(deps)) if e.type != "EMPTY" else o.data.copy(); m.transform(at); k = bmesh.new(); k.from_mesh(m)
            bmesh.ops.bisect_plane(k, geom=k.verts[:] + k.edges[:] + k.faces[:], plane_co=(0, 0, -.004), plane_no=(0, 0, 1), clear_outer=True); k.to_mesh(m); k.free(); q = bpy.data.objects.new(o.name, m); bpy.context.scene.collection.objects.link(q)
        bpy.data.objects.remove(e)

def one():
    if TALL: camera((0, 0, -5.4), (.05, 6, -2.1), lens=25)
    else: camera((0, 0, -5.5), (.1, 6, -.55), lens=23)
    made = boat(); hold = bpy.data.objects.new("boat", None); bpy.context.scene.collection.objects.link(hold)
    for o in made: o.parent = hold
    hold.location = (*through(*((.235, .31) if not TALL else (.20, .33))).xy, 0); hold.rotation_euler = (.07, -.02, -.42 if not TALL else -.75); hold.scale = (1,) * 3 if not TALL else (.9,) * 3; cutting = list(made)
    buoy = model("ocean_buoy"); old([buoy], coat=(.10, .12, .05), much=.3, dust=0, fine=3); at = through(*((.885, .30) if not TALL else (.88, .40)))
    cutting.append(place(buoy, (at.x, at.y, -.02), turn=.6, scale=1.0, tilt=(.10, -.12))); chain((at.x - .1, at.y, -.8), (at.x + .8, at.y + 1.2, -9.5), .16, rust(), 0)
    at = through(*((.665, .275) if not TALL else (.72, .215))); cutting.append(place(model("lifebuoy"), (at.x, at.y, -.05), turn=.5, tilt=(math.pi / 2 - .16, .1), scale=1.0))
    # Where each sheet is on the picture, how far away, how it turns, and how large it is.
    far = [(.485, .12, 5.4, (.5, .3, .6), .60), (.795, .125, 5.2, (-.4, .5, 2.4), .56), (.455, .36, 4.7, (.9, -.35, 1.2), .46), (.965, .655, 4.4, (1.1, .2, .4), .46), (.625, .752, 6.6, (.8, .7, 2.9), .40), (.40, .55, 8.0, (.4, -.8, .2), .5), (.90, .90, 6.3, (1.2, .4, 1.9), .46), (.445, .80, 5.8, (.7, -.5, 4.0), .42), (.73, .86, 9, (.3, -.7, 1.0), .5)]
    if TALL: far = [(.27, .105, 5.4, (.5, .3, .6), .46), (.82, .10, 5.4, (-.4, .5, 2.4), .44), (.84, .385, 4.8, (.9, -.35, 1.2), .36), (.45, .315, 5.2, (1.0, .2, .4), .36), (.90, .57, 6.4, (.8, .7, 2.9), .44), (.06, .60, 6.6, (.4, -.8, .2), .42), (.93, .80, 6.5, (1.2, .4, 1.9), .46), (.10, .86, 7.6, (.7, -.5, 4.0), .46)]
    for i, (u, v, d, (x, y, z), size) in enumerate(far): place(sheet(i + 3, size * 1.25, .16, i % 3 != 2), through(u, v, d), z, 1, (x, y))
    # A few lie flat on top, further out.
    for i, (u, v) in enumerate(((.57, .33), (.76, .385), (.43, .29), (.68, .42)) if not TALL else ((.45, .27), (.70, .33), (.9, .25))):
        at = through(u, v); cutting.append(place(sheet(i + 20, .62, .05, i % 2 == 0), (at.x, at.y, -.07), rnd.uniform(0, 6), 1, (rnd.normal(0, .05), rnd.normal(0, .05))))
    waterline(cutting); dome(1.0, .56, .42); sun = light("SUN", (0, 0, 9), 7.5, look=(-1.6, -2.2, 0), radius=.03)
    sun.rotation_euler = Vector((-.30, -.60, -1)).to_track_quat("-Z", "Y").to_euler()
    s = bpy.context.scene; s.render.film_transparent = True; s.render.image_settings.color_mode = "RGBA"
    return {"sky": ["sky"], "sun": [sun]}, 2.2

# ---------- 2. The systems: what people built, on the floor of a harbour ----------

def two():
    bed = seabed(lambda x, y: .16 * waves(x, y) + ripples(x, y) - .02 * np.clip(y - 10, 0, 50), (-60, 60), (-3, 90), (700, 620), surface("coast_sand_01", "2k", 2.6, tint=(.95, .93, .85)))
    pier = model("modular_wooden_pier"); keep = [o for o in pier.objects]
    print("pier", [(o.name, tuple(round(v, 1) for v in o.dimensions)) for o in keep])
    wood = surface("weathered_planks", "1k", 1.4, tint=(.5, .46, .38)); post = bpy.data.meshes.new("post")
    # Two rows of posts that go up out of sight, with beams between them.
    for i in range(9):
        y = 5.2 + i * 4.3
        for side, x in enumerate((-4.6, -1.5) if not TALL else (-2.6, .1)):
            lean = rnd.normal(0, .02, 2); r = rnd.uniform(.17, .22); base = bed(x, y) - .4
            pts = [(x + lean[0] * z + .02 * math.sin(z * 2 + i), y + lean[1] * z, base + z) for z in np.linspace(0, 11, 12)]
            spar(pts, round_(r), wood, "post", .03, i * 7 + side)
        a, b = ((-4.7, -1.4) if not TALL else (-2.7, .2)); z = 4.2 if not TALL else 5.2
        spar([(a, y, z), ((a + b) / 2, y, z + rnd.normal(0, .04)), (b, y, z)], square(.2, .24), wood, "beam", .02, i)
        if i % 2 == 0: spar([(a, y + .1, 1.0), ((a + b) / 2, y + .1, z / 2 + .4), (b, y + .1, z - .2)], square(.09, .2), wood, "brace", .015, i)
    old([o for o in bpy.data.objects if o.name.startswith(("post", "beam", "brace"))], coat=(.15, .17, .07), much=.85, dust=.4, fine=1.6)
    # A line of old pipes that comes from behind you and goes on into the haze.
    iron = surface("rusty_metal_03", "1k", 1.2, tint=(.75, .7, .66)); xs = (lambda y: 1.7 + .16 * y - .0022 * y * y) if not TALL else (lambda y: .95 + .07 * y - .001 * y * y)
    for off, r in ((0, .34), (.82, .22)):
        pts = [(xs(y) + off, y, bed(xs(y) + off, y) + r * .55) for y in np.linspace(-1, 60, 24)]; tube(pts, r, iron, "pipe", 24)
        for y in np.arange(1.9 + off, 56, 3.6):
            for d in (-.09, .09):
                bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r * 1.38, depth=.1, location=(xs(y + d) + off, y + d, bed(xs(y) + off, y) + r * .55), rotation=(math.pi / 2, 0, -.14)); bpy.context.object.data.materials.append(iron)
                bpy.context.object.name = "pipe flange"
    old([o for o in bpy.data.objects if o.name.startswith("pipe")], coat=(.13, .15, .08), much=.7, dust=.85, fine=2)
    lamp = model("street_lamp_01"); old([lamp], coat=(.12, .15, .08), much=.65, dust=.5, fine=2); lo, hi = bounds(lamp); print("lamp", lo, hi)
    x, y = (.55, 9.2) if not TALL else (-.75, 9.8); place(lamp, (x, y, bed(x, y) - .35), turn=.4, tilt=(.05, -.13), scale=1.0)
    rocks = [model("namaqualand_boulder_02"), model("namaqualand_boulder_05"), model("boulder_01")]; old(rocks, much=.75, dust=.7, fine=1.5)
    near = [(-3.2, 4.0, .5), (-2.5, 4.7, .3), (4.8, 7.2, .8), (5.9, 8.4, 1.2), (3.9, 12.5, .9), (-.4, 14, .7), (8.5, 13, 1.6), (-7.5, 11, 1.8), (-6.4, 7.6, .9)] + [(rnd.uniform(-22, 24), rnd.uniform(16, 50), rnd.uniform(.8, 2.6)) for _ in range(26)]
    for x, y, s in near:
        if TALL and y < 10: x *= .55
        place(rocks[rnd.integers(3)], (x, y, bed(x, y) - .12 * s), rnd.uniform(0, 6), s, tuple(rnd.normal(0, .1, 2)))
    tyre = model("old_tyre"); old([tyre], much=.8, dust=.9, fine=4); x, y = (-.35, 4.7) if not TALL else (-.5, 5.0); place(tyre, (x, y, bed(x, y) + .16), .55, 1.25, (-.42, .08))  # leaning back, half in the sand, so that its hole shows
    chain((3.0, 3.0, bed(3, 3) + .05), (-2.0, 9.5, bed(-2, 9.5) + .06), .2, rust())
    green = [weed(f"weed{i}", 34, .85, seed=i) for i in range(4)]
    spots = [(rnd.normal(cx, 1.1), rnd.normal(cy, 1.3)) for cx, cy, n in ((4.9, 6.2, 34), (-3.6, 5.4, 26), (7.5, 11, 40), (-6, 10, 40), (1.0, 13, 26), (11, 18, 50), (-9, 19, 50)) for _ in range(n)]
    scatter(green, [(x * (.6 if TALL and y < 9 else 1), y, bed(x * (.6 if TALL and y < 9 else 1), y) - .02) for x, y in spots if y > 3.4], 5, (.5, 1.25))
    dome(.8, .36, .10); sun = light("SUN", (0, 0, 9), 4.6, radius=.035); sun.rotation_euler = Vector((-.32, -.30, -1)).to_track_quat("-Z", "Y").to_euler()
    if TALL: camera((.1, -.6, 2.1), (.05, 9, 1.25), lens=25)
    else: camera((.1, -.4, 1.5), (.35, 9, 2.35), lens=24)
    return {"sky": ["sky"], "sun": [sun]}, 2.0

# ---------- 3. The ways of seeing: giants who look in different directions ----------

def three():
    bed = seabed(lambda x, y: .8 * waves(x * .5, y * .5) + ripples(x, y) * 1.5, (-110, 110), (-4, 160), (640, 620), surface("coast_sand_03", "2k", 5, tint=(.9, .9, .86)))
    head, king, tusker = model("marble_bust_01", "2k"), model("gothic_statue", "2k"), model("carved_wooden_elephant", "2k")
    old([head], coat=(.17, .19, .12), much=.5, dust=.75, metal=0, fine=.55); old([king], coat=(.14, .24, .20), much=.95, dust=.6, metal=.15, fine=.6); old([tusker], coat=(.15, .22, .17), much=.5, dust=.7, metal=0, fine=.45)
    x, y = (6.6, 15) if not TALL else (2.9, 15.5); place(head, (x, y, bed(x, y) - 3.4), turn=-.80, scale=27, tilt=(.05, .10))
    # Carved by hand, far from where the head comes from, and just as large. It stands, and it lifts its trunk.
    x, y = (-1.3, 27) if not TALL else (-7.9, 24); lo, hi = bounds(tusker); place(tusker, (x, y, bed(x, y) - .7), turn=2.0, scale=(11 if not TALL else 12.5) / (hi - lo)[2], tilt=(0, .02))
    x, y = (-17, 42) if not TALL else (13, 52); place(king, (x, y, bed(x, y) - 1.4), turn=.7, scale=9.4, tilt=(-.02, -.05))
    whale = cut("bronze_whale_statue", lambda x, y, z: z > .47); old([whale], coat=(.05, .055, .06), much=1.2, dust=0, metal=0, fine=.3); lo, hi = bounds(whale); print("whale", lo, hi)
    place(whale, (6.5, 44, 17.5) if not TALL else (1.5, 40, 20), turn=1.9, scale=9, tilt=(-.25, .12))
    rocks = [model("namaqualand_boulder_02"), model("boulder_01")]; old(rocks, much=.7, dust=.8, fine=.6)
    for x, y, s in [(-1.2, 9, 1.4), (4.2, 11, 2.2), (-10, 12, 2.4), (2.6, 18, 2.2), (12.5, 17, 3.4), (-14, 24, 5), (17, 30, 5)] + [(rnd.uniform(-60, 60), rnd.uniform(38, 120), rnd.uniform(3, 8)) for _ in range(26)]:
        place(rocks[rnd.integers(2)], (x * (.55 if TALL and y < 14 else 1), y, bed(x, y) - .2 * s), rnd.uniform(0, 6), s, tuple(rnd.normal(0, .1, 2)))
    fans = [fan(f"fan{i}", c, i, 1.0) for i, c in enumerate(((.42, .10, .16), (.55, .28, .08), (.34, .14, .36)))]
    for x, y, s in [(3.4, 8.6, 2.4), (4.6, 9.6, 1.8), (-1.6, 8.0, 1.5), (-9.6, 11.4, 2.6), (6.6, 14, 2.8), (-3.0, 11.0, 1.3), (1.6, 13, 1.8), (11, 15.5, 3)]: x *= .5 if TALL and y < 12 else 1; place(fans[rnd.integers(3)], (x, y, bed(x, y) - .05), rnd.uniform(-.5, .5), s)
    scatter([weed(f"weed{i}", 30, 1.3, seed=i) for i in range(3)], [(x, y, bed(x, y)) for x, y in zip(rnd.normal(0, 14, 260), rnd.uniform(8, 36, 260))], 3, (.5, 1.3))
    dome(.9, .34, .09); sun = light("SUN", (0, 0, 9), 4.2, radius=.05); sun.rotation_euler = Vector((.36, .06, -1)).to_track_quat("-Z", "Y").to_euler()
    if TALL: camera((.4, -1, 3.8), (.3, 20, 3.9), lens=24)
    else: camera((.4, -1, 3.2), (.6, 20, 6.4), lens=25)
    return {"sky": ["sky"], "sun": [sun]}, 7.0

# ---------- 4. The story: something very old in the dark ----------

def four():
    bed = seabed(lambda x, y: .22 * waves(x * .8, y * .8) + .6 * ripples(x, y) + .05 * np.clip(np.abs(x) - 2, 0, 9), (-26, 26), (-3, 46), (620, 640), surface("coast_sand_05", "2k", 2.4, tint=(.8, .76, .7)))
    wood = surface("dark_wooden_planks", "2k", 1.3, bump=1.5, tint=(1.0, .84, .66)); wide, high = (3.7, 4.3) if not TALL else (2.5, 5.0)
    # The ribs of a ship, like the inside of a church.
    for i in range(11):
        y = 4.4 + i * 1.75; k = 1 - .055 * i
        for side in (-1, 1):
            broken = rnd.uniform(.55, 1.0) if i not in (1, 2, 4) else 1
            a = np.linspace(0, broken * 1.45, 70); pts = [(side * wide * k * math.sin(min(t, 1.62)) * 1.01, y + .05 * math.sin(t * 3 + i), -.35 + high * k * (1 - math.cos(t)) * 1.18) for t in a]
            k2 = rnd.uniform(.88, 1.12); spar(pts, square(.27 * k2, .22 * k2), wood, "rib", .010, i * 5 + side)
    spar(smooth([(.05, y, bed(0, y) + .02 - .3 * max(0, 9.5 - y) ** .5) for y in np.linspace(7.6, 26, 9)]), square(.38, .3), wood, "keel", .014)
    for z, s in ((1.2, 1), (2.6, 1), (1.7, -1), (.8, -1)): spar(smooth([(s * wide * (1 - .032 * (y - 4)) * math.sin(math.acos(max(-1, 1 - (z + .35) / (high * 1.18)))) , y, z - .02 * y) for y in np.linspace(6.2 + z, 22, 8)]), square(.07, .3), wood, "plank", .008, z * 9)
    timbers = [o for o in bpy.data.objects if o.name.startswith(("rib", "keel", "plank"))]; grain(timbers); old(timbers, coat=(.17, .16, .11), much=.22, dust=.5, fine=2)
    urn, jug, brass, pot = model("antique_ceramic_vase_01", "2k"), model("jug_01"), model("brass_vase_01"), model("ceramic_vase_01")
    old([urn], coat=(.17, .16, .11), much=.1, dust=.9, fine=3); old([brass], coat=(.12, .20, .16), much=.85, dust=.7, metal=.5, fine=8); old([pot, jug], coat=(.22, .19, .13), much=1.1, dust=.9, fine=6)
    big = (.12, 6.3) if not TALL else (.0, 6.6); place(urn, (*big, bed(*big) - .07), turn=.5, scale=3.0, tilt=(.03, .06))
    for b, x, y, s, t in ((pot, -.55, 5.2, 1.5, (1.35, .2)), (urn, 1.3, 7.5, 1.7, (.04, -.10)), (brass, -.72, 6.7, 1.5, (1.42, .25)), (pot, .95, 5.35, 1.15, (.1, .25)), (urn, -1.75, 8.2, 2.1, (1.2, .5)), (pot, 1.9, 9.4, 2.0, (.1, .2)), (brass, 1.0, 4.75, .85, (1.4, .3))):
        if TALL: x *= .72
        place(b, (x, y, bed(x, y) - .06 * s), rnd.uniform(0, 6), s, t)
    face = model("marble_bust_01", "2k"); old([face], coat=(.2, .18, .13), much=.8, dust=.95, metal=0, fine=2.5); x, y = (-1.75, 5.6) if not TALL else (-1.15, 6.0); place(face, (x, y, bed(x, y) - .55), turn=.75, scale=2.7, tilt=(-.22, -.42))
    rocks = [model("namaqualand_boulder_02"), model("boulder_01")]; old(rocks, much=.6, dust=.9, fine=2)
    for x, y, s in [(2.7, 5.6, .7), (-3.4, 5.4, .8), (2.5, 11, 1), (-2.6, 11.5, 1.3), (5.6, 9, 2), (-6, 9, 2.2), (-1.7, 4.3, .22), (1.75, 4.2, .25)] + [(rnd.uniform(-16, 16), rnd.uniform(14, 34), rnd.uniform(1, 3)) for _ in range(14)]: place(rocks[rnd.integers(2)], (x * (.7 if TALL and y < 9 else 1), y, bed(x, y) - .15 * s), rnd.uniform(0, 6), s)
    fans = [fan(f"fan{i}", c, i + 5, .6) for i, c in enumerate(((.45, .10, .14), (.5, .26, .08)))]
    for x, y, s in [(2.15, 6.0, 1.7), (-3.0, 7.2, 2.2), (2.9, 8.2, 2.4), (-1.2, 9.4, 1.3)]: x *= .74 if TALL else 1; place(fans[rnd.integers(2)], (x, y, bed(x, y) - .03), rnd.uniform(-.4, .4), s)
    shell = model("lambis_shell"); [place(shell, (x, y, bed(x, y) + .01), t, 1.8) for x, y, t in ((.25, 4.25, 1), (-.75, 4.35, 3), (1.35, 5.7, 5))]
    dome(.5, .3, .2); eye = (0, .2, 1.45); lamps = {}
    for name, x in (("left", -3.2), ("middle", 0), ("right", 3.2)):
        x *= .7 if TALL else 1; lamps[name] = [light("SPOT", (x * .42, 1.0, 2.5), 900, look=(x * .62, 7, .55), angle=1.0, blend=.9, radius=.05)]
    # The other story shines out of the old jar.
    mouth = (big[0] - .05, big[1] - .05, 1.62); lamps["story"] = [light("POINT", mouth, 420, radius=.16), light("POINT", (big[0] - .3, big[1] - 1.1, .5), 60, radius=.3), light("POINT", (.2, 12.5, 1.6), 330, radius=.5)]
    if TALL: camera((0, .2, 1.75), (0, 7, -.75), lens=26)
    else: camera(eye, (0, 7, 1.45), lens=25)
    return {"sky": ["sky"], **lamps}, 3.6

groups, near = [one, two, three, four][STATION - 1]()
print("polygons", sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"), flush=True)

# ---------- Pictures ----------

raw = OUT / f"raw-{STATION}{'t' if TALL else ''}"; shoot_lights(raw, groups)
s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = 2 * W, 2 * H; far = shoot_depth(raw / "far.exr")
HAZE = {1: .055, 2: .055, 3: .022, 4: .06}[STATION]
clear = np.exp(-far * HAZE).reshape(H, 2, W, 2).mean((1, 3))
if STATION == 1:
    # Nothing stands behind the things up here, so the page needs to know how much of each point they cover.
    def cover(path): i = bpy.data.images.load(str(path)); a = np.empty(i.size[0] * i.size[1] * i.channels, np.float32); i.pixels.foreach_get(a); return a.reshape(i.size[1], i.size[0], i.channels)[::-1, :, 3].copy()
    clear = cover(raw / "sky.exr")
    # Under a flat angle the surface is a mirror. This is what it shows: the same things, from a camera as high above the water as ours is below.
    c = s.camera; keep = c.matrix_world.copy(); d = keep.to_quaternion() @ Vector((0, 0, -1)); s.render.resolution_x, s.render.resolution_y = W // 2, H // 2; c.location.z *= -1; c.rotation_euler = Vector((d.x, d.y, -d.z)).to_track_quat("-Z", "Y").to_euler()
    shoot_lights(raw / "mirror", {"all": [x for v in groups.values() for x in v]}); mirror = linear(raw / "mirror/all.exr")[::-1]; away = shoot_depth(raw / "mirror/far.exr")[::-1]; mirror_clear = cover(raw / "mirror/all.exr")[::-1] * np.exp(-np.minimum(away, 60) * HAZE); c.matrix_world = keep
half = np.minimum.reduce([far[a::4, b::4] for a in range(4) for b in range(4)])
fine = far[2::4, 2::4]; light_ = {k: linear(raw / f"{k}.exr") for k in groups}
np.savez_compressed(raw / "all.npz", clear=clear.astype(np.float16), half=half.astype(np.float32), fine=fine.astype(np.float32), **{k: v.astype(np.float16) for k, v in light_.items()})
if FINAL:
    from PIL import Image
    to = Path(__file__).parent.parent / "causal-layers/place"; name = f"{STATION}{'t' if TALL else ''}"; q = {1: 80, 2: 78, 3: 78, 4: 80}[STATION]
    white = {k: max(.02, float(np.percentile(v[clear > .02], 99.8))) for k, v in light_.items()}
    for k, v in light_.items(): pack({k: v}, to, name, quality=q, white=white[k])
    if STATION == 1: white["mirror"] = max(.02, float(np.percentile(mirror[mirror_clear > .05], 99))); pack({"mirror": mirror}, to, name, quality=70, white=white["mirror"]); Image.fromarray((np.clip(mirror_clear, 0, 1) * 255).astype(np.uint8)).save(to / f"{name}-mirrored.webp", quality=80, method=6)
    pack_depth(half, to, name, near=near); a = clear * 255 + np.random.default_rng(2).uniform(-.5, .5, clear.shape)
    Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(to / f"{name}-clear.webp", quality=88, method=6)
    # The net of light needs to know exactly where the ground is, so here near / distance has twelve bits: eight in red and four in green.
    if STATION < 4:
        v = np.clip(near / fine * 4095 + .5, 0, 4095).astype(np.uint16); Image.fromarray(np.stack([(v >> 4), (v & 15) * 17, v * 0], -1).astype(np.uint8)).save(to / f"{name}-exact.webp", lossless=True, quality=100, method=6)
    # The page needs the camera too, to know where on the ground the light moves.
    c = s.camera; sun = next((o for o in bpy.data.objects if o.type == "LIGHT" and o.data.type == "SUN"), None); ahead = c.matrix_world.to_quaternion() @ Vector((0, 0, -1))
    ray = sun.matrix_world.to_quaternion() @ Vector((0, 0, -1)) if sun else Vector((0, 0, -1)); r = lambda v: [round(float(x), 4) for x in v]
    file = to / "places.json"; places = json.loads(file.read_text()) if file.exists() else {}
    places[name] = {"white": {k: round(v, 4) for k, v in white.items()}, "haze": HAZE, "near": near, "size": [W, H], "at": r(c.location), "look": r(c.location + ahead * 10), "lens": c.data.lens, "ray": r(ray)}
    file.write_text(json.dumps(dict(sorted(places.items())), indent=2) + "\n"); print(name, places[name])
else:
    from PIL import Image
    tint = {1: (.10, .42, .46), 2: (.07, .30, .27), 3: (.03, .16, .30), 4: (.004, .012, .022)}[STATION]; soak = np.array({1: (1.7, 1, .9), 2: (2., 1, 1.15), 3: (2.6, 1.15, 1), 4: (1.6, 1.05, 1)}[STATION])
    c = sum(v * ({"sun": .8, "left": .0, "right": 0, "middle": 1, "story": 0}.get(k, .55 if STATION < 4 else .05)) for k, v in light_.items()); t = clear[..., None] ** soak
    if STATION < 4: c = c * np.array([(.8, 1, .95), (.62, .95, .8), (.35, .75, 1)][STATION - 1])
    v = np.linspace(1.6, .5, H)[:, None, None]; c = c * t + np.array(tint) * v * (1 - t); c = 1 - np.exp(-1.35 * np.maximum(c, 0)); Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(OUT / f"look-{STATION}{'t' if TALL else ''}.png")
    if STATION == 4:
        c = light_["story"] * np.array((1.3, .8, .35)) * t + light_["sky"] * .05; c = 1 - np.exp(-1.2 * c); Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(OUT / "look-4-story.png")
