"""A sea at night, a lighthouse, and things out there on the water.

  python site/art/futures-cone.py <folder> 960 400 8            a quick look at every layer, in sheet.png
  python site/art/futures-cone.py <folder> 2880 1200 48 lamp    one layer at full size, as an EXR. Also: room, sky, moon, glow
  python site/art/futures-cone.py <folder> 1440 600 8 map       where everything is. Half the size is enough
  python site/art/futures-cone.py <folder> 2880 1200 16 shape   the outlines: how near, water or not, sky or not
  python site/art/futures-cone.py <folder> 0 0 0 pack           turns the EXRs into site/futures-cone/place/

The layers: `lamp` is everything lit by the lighthouse in all directions at once, and the browser cuts the beam out of it.
`room` is the lantern room and what it lights by itself. `sky` is the faint night. `moon` and `glow` are what people see
once they look away from the light. `map` says for each pixel where it is, as seen from the lamp.
"""
import sys

sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
from kit import *
from kit import _exr as _exr_

HERE = Path(__file__).resolve().parent.parent / "futures-cone"
ASPECT, LENS = 2.4, 23.5
HALF = 18 / LENS  # Half the width of the picture, one metre in front of the eye.
EYE, HORIZON = (0, 0, 4.2), .60  # Metres over the water, and how far down the picture the horizon is.
AZ = (-110.0, 80.0)  # The directions from the lamp that the map can hold, in degrees.
FAR = 256.0

def spot(x, d):
    """Where something stands that shows at x (0 is left, 1 is right), d metres in front of us."""
    return ((x - .5) * 2 * HALF * d, d)

LAMP_AT = spot(.135, 92); LAMP = (*LAMP_AT, 23.2)

# ---------- The sea ----------
rnd = np.random.default_rng(11)
WAVES = []
for _ in range(70):
    k = math.tau / float(np.exp(rnd.uniform(math.log(.7), math.log(16)))); a = rnd.normal(-.9, .75)
    WAVES.append((k * math.cos(a), k * math.sin(a), .0062 * (math.tau / k) ** .82 * rnd.uniform(.4, 1.1), rnd.uniform(0, math.tau)))

def sea(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); d = np.hypot(x, y); z = np.zeros_like(d)
    for kx, ky, a, p in WAVES:
        n = math.tau / math.hypot(kx, ky); q = kx * x + ky * y + p
        z += a * (1 - np.abs(np.sin(q / 2)) * .9 - .4) * np.clip(2.2 - d / (n * 45), 0, 1)
    return z

def water():
    # Rings around us: fine where we stand, and wide at the horizon.
    r = np.concatenate([np.geomspace(6, 420, 1250), np.geomspace(430, 9000, 60)]); t = np.linspace(-.78, .78, 1000)
    R, T = np.meshgrid(r, t, indexing="ij"); x, y = R * np.sin(T), R * np.cos(T); z = sea(x, y)
    v = np.stack([x, y, z], -1).reshape(-1, 3).astype(np.float32); n = len(t); i = (np.arange(len(r) - 1)[:, None] * n + np.arange(n - 1)).ravel()
    q = np.stack([i, i + 1, i + n + 1, i + n], -1).ravel(); m = bpy.data.meshes.new("sea")
    m.vertices.add(len(v)); m.vertices.foreach_set("co", v.ravel()); m.loops.add(len(q)); m.loops.foreach_set("vertex_index", q)
    m.polygons.add(len(q) // 4); m.polygons.foreach_set("loop_start", np.arange(0, len(q), 4)); m.polygons.foreach_set("use_smooth", np.ones(len(q) // 4, bool)); m.update()
    o = bpy.data.objects.new("sea", m); bpy.context.scene.collection.objects.link(o); o.pass_index = 1
    w = bpy.data.materials.new("sea"); w.use_nodes = True; p = w.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (.0015, .0045, .006, 1); p.inputs["Roughness"].default_value = .07; p.inputs["IOR"].default_value = 1.33
    ripples(w, p.inputs["Normal"]); m.materials.append(w); return o

def ripples(mat, socket):
    n, l = mat.node_tree.nodes, mat.node_tree.links; co = n.new("ShaderNodeNewGeometry"); last = None
    for scale, much in ((2.6, .05), (9, .016)):
        t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = scale; t.inputs["Detail"].default_value = 3; b = n.new("ShaderNodeBump")
        b.inputs["Distance"].default_value = much; b.inputs["Strength"].default_value = .55; l.new(co.outputs["Position"], t.inputs["Vector"]); l.new(t.outputs[0], b.inputs["Height"])
        if last: l.new(last, b.inputs["Normal"])
        last = b.outputs["Normal"]
    l.new(last, socket)

# ---------- The lighthouse ----------
def lathe(name, profile, material, at, sides=96):
    p = np.array(profile, float); a = np.linspace(0, math.tau, sides, endpoint=False)
    v = [(r * math.cos(t), r * math.sin(t), z) for r, z in p for t in a]
    f = [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(len(p) - 1) for j in range(sides)]
    m = bpy.data.meshes.new(name); m.from_pydata(v, [], f); m.polygons.foreach_set("use_smooth", np.ones(len(f), bool)); m.materials.append(material)
    o = bpy.data.objects.new(name, m); o.location = at; bpy.context.scene.collection.objects.link(o)
    e = o.modifiers.new("edges", "EDGE_SPLIT"); e.split_angle = .6; return o

def rod(a, b, r, material):
    a, b = Vector(a), Vector(b); bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=(b - a).length, location=(a + b) / 2, vertices=10); o = bpy.context.object
    o.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler(); o.data.materials.append(material); return o

def ring(r, z, thick, material, at):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=thick, location=(at[0], at[1], at[2] + z), major_segments=72, minor_segments=8); bpy.context.object.data.materials.append(material)

def lighthouse(at, foot):
    x, y = at; white = surface("white_plaster_rough_02", "2k", 3.4, bump=1.3, tint=(1.06, .97, 1.14)); iron = plain("iron", (.018, .02, .022), .45, .6)
    red = surface("rusty_painted_metal", "1k", 2.5, tint=(.5, .16, .1)); glass = plain("pane", (1, 1, 1), .02, glass=1); lens = plain("lens", (1, .80, .52), .4)
    top = LAMP[2] - 1.35; p = [(3.5, foot), (3.45, foot + .8), (3.15, foot + 1.0)] + [(2.1 + 1.0 * (1 - t) ** 1.7, foot + 1 + (top - 1.2 - foot - 1) * t) for t in np.linspace(.02, 1, 22)]
    lathe("tower", p + [(2.1, top - .9)], white, (x, y, 0)); lathe("deck", [(2.1, top - .92), (2.35, top - .85), (2.9, top - .35), (3.0, top - .3), (3.0, top), (0, top)], white, (x, y, 0))
    lathe("wall", [(1.62, top), (1.62, top + .42), (1.5, top + .46)], red, (x, y, 0)); lathe("panes", [(1.5, top + .46), (1.5, top + 2.5)], glass, (x, y, 0), 16)
    lathe("dome", [(1.72, top + 2.48), (1.78, top + 2.62), (1.5, top + 3.0), (.95, top + 3.45), (.35, top + 3.72), (.3, top + 3.95), (.42, top + 4.1), (.3, top + 4.3), (0, top + 4.38)], red, (x, y, 0))
    lathe("lens", [(.1, top + .7), (.42, top + .85), (.6, top + 1.35), (.42, top + 1.85), (.1, top + 2.0)], lens, (x, y, 0), 32)
    for k in range(16):
        a = k / 16 * math.tau; c, s = math.cos(a), math.sin(a); rod((x + 1.5 * c, y + 1.5 * s, top + .4), (x + 1.5 * c, y + 1.5 * s, top + 2.52), .035, iron)
        rod((x + 2.9 * c, y + 2.9 * s, top), (x + 2.9 * c, y + 2.9 * s, top + 1.05), .03, iron)
    for z in (.4, .72, 1.05): ring(2.9, z + top, .028, iron, (x, y, 0))
    rod((x, y, top + 4.3), (x, y, top + 6.2), .03, iron)
    win = plain("window", (1, .62, .28), .4); t = math.atan2(-y, -x) + .5
    for h in (.36, .7):
        z = foot + (top - foot) * h; r = 2.1 + 1.0 * (1 - h) ** 1.7 + .03; bpy.ops.mesh.primitive_cube_add(size=1, location=(x + r * math.cos(t), y + r * math.sin(t), z)); o = bpy.context.object
        o.scale = (.12, .5, .95); o.rotation_euler[2] = t; o.data.materials.append(win)
    # The lamp stands in its own room. In a real one, mirrors bring its light out past the rail.
    for o in bpy.data.objects:
        if o.type == "MESH" and (o.name.startswith(("wall", "panes", "dome", "lens", "deck")) or (o.data.materials and o.data.materials[0] == iron)): o.visible_shadow = False
    return lens, win

# ---------- Things ----------
def clean(box):
    """Leaves out the handles that some models bring along for moving their parts."""
    for o in [o for o in box.objects if o.name.startswith("wdg")]: box.objects.unlink(o)
    return box

def biggest(box, name):
    """A copy of a thing with only its largest connected piece: the whale without its stand."""
    import bmesh
    new = bpy.data.collections.new(name)
    for o in box.objects:
        c = o.copy(); c.data = o.data.copy(); b = bmesh.new(); b.from_mesh(c.data); left, best = set(b.verts), set()
        while left:
            stack = [left.pop()]; piece = set(stack)
            while stack:
                for e in stack.pop().link_edges:
                    for v in e.verts:
                        if v in left: left.remove(v); piece.add(v); stack.append(v)
            if len(piece) > len(best): best = piece
        bmesh.ops.delete(b, geom=[v for v in b.verts if v not in best], context="VERTS"); b.to_mesh(c.data); b.free(); new.objects.link(c)
    return new

def repaint(box, name, hue=.5, bright=1.0, sat=1.0, rough=None):
    """A copy of a thing in another colour. Half a turn of `hue` is where it was."""
    new = bpy.data.collections.new(name)
    for o in box.objects:
        c = o.copy(); c.data = o.data.copy(); new.objects.link(c)
        for k, m in enumerate(c.data.materials):
            if m is None: continue
            m = m.copy(); c.data.materials[k] = m; n, l = m.node_tree.nodes, m.node_tree.links
            for p in [x for x in n if x.type == "BSDF_PRINCIPLED"]:
                i = p.inputs["Base Color"]
                if rough is not None:
                    for x in list(p.inputs["Roughness"].links): l.remove(x)
                    p.inputs["Roughness"].default_value = rough
                if i.links:
                    h = n.new("ShaderNodeHueSaturation"); h.inputs["Hue"].default_value = hue; h.inputs["Value"].default_value = bright; h.inputs["Saturation"].default_value = sat
                    src = i.links[0].from_socket; l.new(src, h.inputs["Color"]); l.new(h.outputs[0], i)
    return new

def alive(box):
    """A statue as an animal: no metal, a pale belly, softer grooves, and a wet skin."""
    for m in {m for o in box.objects for m in o.data.materials if m}:
        n, l = m.node_tree.nodes, m.node_tree.links
        for p in [x for x in n if x.type == "BSDF_PRINCIPLED"]:
            for k, v in (("Metallic", 0), ("Roughness", .34), ("Coat Weight", .8), ("Coat Roughness", .12)):
                for x in list(p.inputs[k].links): l.remove(x)
                p.inputs[k].default_value = v
            for x in [x for x in n if x.type == "NORMAL_MAP"]: x.inputs["Strength"].default_value = .7
            g, sp, t, mix = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeMapRange"), n.new("ShaderNodeMix")
            l.new(g.outputs["Normal"], sp.inputs[0]); l.new(sp.outputs["Z"], t.inputs["Value"]); t.interpolation_type = "SMOOTHSTEP"
            for k, v in (("From Min", -.75), ("From Max", .05), ("To Min", .85), ("To Max", 0)): t.inputs[k].default_value = v
            mix.data_type = "RGBA"; i = p.inputs["Base Color"]; src = i.links[0].from_socket; l.new(src, mix.inputs["A"]); mix.inputs["B"].default_value = (.46, .52, .55, 1); l.new(t.outputs[0], mix.inputs["Factor"]); l.new(mix.outputs["Result"], i)
    return box

def afloat(box, x, d, turn=0.0, scale=1.0, sink=0.0, tilt=(0, 0)):
    X, Y = spot(x, d); return place(box, (X, Y, float(sea(X, Y)) - sink), turn, scale, tilt)

def lantern(x, y, z, power, scale=1.0, colour=(1, .58, .24)):
    """A lantern with a flame that shows. Its light goes through the walls, because what counts is what it lights."""
    place(model("wooden_lantern_01"), (x, y, z), 2.2, scale); at = (x, y, z + .2 * scale)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.055 * scale, location=at); o = bpy.context.object; o.scale = (1, 1, 1.7); o.data.materials.append(bpy.data.materials.get("flame") or plain("flame", (1, .60, .26), .5)); o.visible_shadow = False
    return light("POINT", at, power, colour, radius=.05 * scale)

def ground(x, y, r):
    """The lowest point of the rock under a trunk of this size, so that no side of it hangs in the air."""
    bpy.context.view_layer.update(); see = bpy.context.evaluated_depsgraph_get(); hits = [bpy.context.scene.ray_cast(see, (x + r * math.cos(a), y + r * math.sin(a), 20), (0, 0, -1)) for a in np.linspace(0, math.tau, 8, endpoint=False)]
    low = min(h[1].z for h in hits if h[0]); print("ground", round(low, 2), flush=True); return low

def raft(x, d, w, l, turn):
    """Old planks on two barrels."""
    X, Y = spot(x, d); z = float(sea(X, Y)); wood = surface("weathered_planks", "2k", 1.4, bump=1.4); c, s = math.cos(turn), math.sin(turn)
    r = np.random.default_rng(5); n = int(w / .2); at = lambda u, v: (X + c * u - s * v, Y + s * u + c * v)
    for i in range(n):
        u = (i + .5) / n * w - w / 2; bpy.ops.mesh.primitive_cube_add(size=1, location=(*at(u, r.normal(0, .06)), z + .28 + r.normal(0, .008))); o = bpy.context.object
        o.scale = (w / n * .93, l * r.uniform(.94, 1.04), .05); o.rotation_euler = (0, 0, turn + r.normal(0, .012)); bpy.ops.object.transform_apply(location=False, rotation=False); o.data.materials.append(wood)
    b = model("wine_barrel_01")
    for u in (-.36, .36):
        for v in (-.3, .3): place(b, (*at(u * w, v * l), z - .1), turn, .95, (math.pi / 2, 0))
    return X, Y, z + .31

# ---------- What the predictions talk about ----------
# Each of these builds one thing at x, y, `k` times as large, and says how high and how wide it is. The sizes are those of a
# wonder, not of a shop: large enough to find with a light and to touch with a finger.
def stage(x, y, w, l, turn=0.0, k=1.0):
    """Planks on barrels. Gives back the height of the deck, and a way to put things on it: in metres to the right, and to the back."""
    z = float(sea(x, y)); wood = surface("weathered_planks", "2k", 1.6, bump=1.3, tint=(1.35, 1.25, 1.1)); c, s = math.cos(turn), math.sin(turn); r = np.random.default_rng(int(abs(x) * 10)); n = max(4, int(w / .42))
    at = lambda u, v: (x + k * (c * u - s * v), y + k * (s * u + c * v))
    for i in range(n):
        u = (i + .5) / n * w - w / 2; bpy.ops.mesh.primitive_cube_add(size=1, location=(*at(u, r.normal(0, .08)), z + k * (.42 + r.normal(0, .012)))); o = bpy.context.object
        o.scale = (k * w / n * .94, k * l * r.uniform(.95, 1.05), k * .1); o.rotation_euler = (0, 0, turn + r.normal(0, .01)); bpy.ops.object.transform_apply(location=False, rotation=False); o.data.materials.append(wood)
    b = model("wine_barrel_01")
    for u in np.linspace(-.38, .38, max(2, int(w / 2))):
        for v in (-.32, .32): place(b, (*at(u * w, v * l), z - .12 * k), turn, 1.35 * k, (math.pi / 2, 0))
    return z + .47 * k, at

def rock(x, y, w, k=1.0, turn=0.0):
    """A low, flat rock. Gives back where its top is."""
    b = model("coast_rocks_05", "2k", "LOD1"); lo, hi = bounds(b); f = w * k / (hi - lo)[0]; place(b, (x, y, -.55 * (hi[2] - lo[2]) * f * .55), turn, (f, f * .8, f * .55)); return lambda u, v=0.0, r=.3: ground(x + u * k, y + v * k, r * k)

def put(b, at, z, size, turn=0.0, axis=2, tilt=(0, 0), sink=0.0, **more):
    """Stands a scan on something. `size` is its height, or its longest side if `axis` is None."""
    b = clean(model(b, "2k", **more)) if isinstance(b, str) else b; lo, hi = bounds(b); f = size / ((hi - lo).max() if axis is None else (hi - lo)[axis]); m = (lo + hi) / 2 * f; c, s = math.cos(turn), math.sin(turn)
    place(b, (at[0] - m[0] * c + m[1] * s, at[1] - m[0] * s - m[1] * c, z - lo[2] * f - sink), turn, f, tilt); return z + (hi[2] - lo[2]) * f

def slab(size, mat, r, at=(0, 0, 0)):
    import bmesh
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
    for v in b.verts: v.co = Vector(v.co[i] * size[i] for i in range(3))
    bmesh.ops.bevel(b, geom=b.edges[:], offset=r, segments=5, profile=.5, affect="EDGES", clamp_overlap=True); m = bpy.data.meshes.new("slab"); b.to_mesh(m); b.free(); m.materials.append(mat); m.shade_smooth(); o = bpy.data.objects.new("slab", m); o.location = at; return o

def telephone(name, chat=True):
    """A telephone, one metre and a half high, with a talk on its screen, or the small pictures of a network. No scan of one exists."""
    b = bpy.data.collections.new(name); add = b.objects.link; add(slab((.74, .07, 1.5), plain("metal", (.62, .64, .68), .25, 1), .034)); add(slab((.70, .02, 1.46), plain("black glass", (.004, .004, .006), .06), .009, (0, -.030, 0)))
    add(slab((.65, .006, 1.36), plain("screen", (.34, .39, .46), .3), .002, (0, -.040, 0))); blue, grey = plain("mine", (.01, .10, .55), .4), plain("yours", (.10, .13, .18), .4)
    if chat:
        for z, wide, side in ((.48, .36, -1), (.33, .46, -1), (.13, .34, 1), (-.03, .42, 1), (-.22, .48, -1), (-.37, .30, -1), (-.55, .38, 1)): add(slab((wide, .006, .105), grey if side < 0 else blue, .0029, (side * (.60 - wide) / 2, -.045, z)))
    else:
        tones = [(.85, .10, .16), (.95, .50, .05), (.10, .45, .80), (.10, .60, .32), (.50, .16, .66), (.95, .72, .10)]
        for i in range(12): add(slab((.18, .006, .24), plain(f"tile{i % 6}", tones[i % 6], .4), .0029, ((i % 3 - 1) * .205, -.045, .48 - (i // 3) * .32)))
    return b

def thing_phone(x, y, k):
    top = rock(x, y, 6.4, k, .3); z = top(-.3); h = put(telephone("phone"), (x - .3 * k, y), z, 5.0 * k, -.12, tilt=(-.07, 0), sink=.25 * k)
    put("medical_box", (x + 1.85 * k, y - 1.0 * k), top(1.85, -1.0), 2.1 * k, -.35, None, tilt=(1.15, 0)); return h, .034
def thing_desk(x, y, k):
    z, at = stage(x, y, 6.2, 3.8, .12, k); t = put("metal_office_desk", at(0, .5), z, 2.15 * k, .12); put("classic_laptop", at(-.35, .3), t, 1.5 * k, .05, None); h = put("desk_lamp_arm_01", at(1.35, .6), t, 1.75 * k, 2.6)
    put("SchoolChair_01", at(.3, -1.25), z, 2.3 * k, .55); return h, .036
def thing_gate(x, y, k):
    top = rock(x, y, 7.2, k, 1.9); z = min(top(-1.7), top(1.7)); h = put(repaint(clean(model("large_iron_gate", "2k")), "pale gate", .5, 6, .5, .45), (x, y), z, 4.9 * k, .10, sink=.1 * k); put(telephone("net", False), (x + .1 * k, y + 1.0 * k), z, 4.1 * k, .05)
    put("football", (x - 1.5 * k, y - 1.3 * k), top(-1.5, -1.3), .95 * k, 0, part="football_inflated"); put("rubber_duck_toy", (x + 1.3 * k, y - 1.4 * k), top(1.3, -1.4), 1.25 * k, -.5); return h, .036
def thing_bench(x, y, k):
    z, at = stage(x, y, 6.0, 3.6, -.1, k); h = put("painted_wooden_bench", at(-.3, .5), z, 3.4 * k, -.1); put("rubber_boots", at(2.25, -.7), z, 1.6 * k, .35); put("wicker_basket_01", at(-1.1, -1.2), z, 1.5 * k, .25, None); return h, .035
def shirt():
    """A plain shirt on a hanger, two metres wide: two curved sheets with a few folds."""
    line = [(-.17, .0), (-.10, -.06), (0, -.085), (.10, -.06), (.17, .0), (.42, -.10), (.80, -.42), (.60, -.60), (.43, -.47), (.43, -1.30), (-.43, -1.30), (-.43, -.47), (-.60, -.60), (-.80, -.42), (-.42, -.10)]
    from mathutils.geometry import tessellate_polygon, delaunay_2d_cdt
    n = len(line); edge = [Vector(a).lerp(Vector(b), t) for a, b in zip(line, line[1:] + line[:1]) for t in np.linspace(0, 1, 12, endpoint=False)]; g = [Vector((u, v)) for u in np.arange(-.8, .81, .035) for v in np.arange(-1.3, .01, .035)]
    v, _, f, *_ = delaunay_2d_cdt(edge + g, [(i, (i + 1) % len(edge)) for i in range(len(edge))], [], 1, 1e-5); v = np.array([tuple(q) for q in v]); d = np.min([np.hypot(v[:, 0] - e.x, v[:, 1] - e.y) for e in edge], 0)
    b = bpy.data.collections.new("shirt"); cloth = plain("cloth", (.62, .045, .02), .85)
    for side in (-1, 1):
        fold = .030 * np.sin(v[:, 0] * 17 + 1.5 * np.sin(v[:, 1] * 3)) * np.clip(-v[:, 1] - .2, 0, 1); q = [(a * .98, side * (.02 + .16 * math.sqrt(min(1, e / .30))) + w, c) for (a, c), e, w in zip(v, d, fold)]
        m = bpy.data.meshes.new("shirt"); m.from_pydata(q, [], [list(t) for t in f]); m.materials.append(cloth); m.shade_smooth(); b.objects.link(bpy.data.objects.new("shirt", m))
    return b
def thing_shirt(x, y, k):
    z, at = stage(x, y, 6.2, 3.0, .08, k); steel, wood = plain("steel", (.70, .71, .73), .25, 1), plain("hanger", (.55, .32, .14), .5); top = z + 4.5 * k; c = math.cos(.08)
    for u in (-2.35, 2.35):
        rod((*at(u, 0), z), (*at(u, 0), top), .07 * k, steel); rod((*at(u, -.9), z + .08 * k), (*at(u, .9), z + .08 * k), .07 * k, steel)
    rod((*at(-2.6, 0), top), (*at(2.6, 0), top), .07 * k, steel)
    for u in (-1.95, -1.5, -1.05, 1.15, 1.6, 2.0):  # Empty hangers wait for somebody to order.
        px, py = at(u, 0); q = .9 + .1 * math.sin(u * 9); dx, dy = .30 * k * math.cos(q), .85 * k * math.sin(q); up = top - .42 * k; rod((px, py, top + .02 * k), (px, py, up), .022 * k, steel)
        for e in (-1, 1): rod((px, py, up), (px + e * dx, py + e * dy, up - .36 * k), .045 * k, wood)
        rod((px - dx, py - dy, up - .36 * k), (px + dx, py + dy, up - .36 * k), .032 * k, wood)
    px, py = at(.05, 0); rod((px, py, top), (px, py, top - .45 * k), .025 * k, steel); place(shirt(), (px, py, top - .42 * k), .12, 2.1 * k); return top, .037
def flame(x, y, z, h):
    """Tongues of fire: thin, bright and a little crooked."""
    m = bpy.data.materials.get("fire") or plain("fire", (1, .42, .09), .5); r = np.random.default_rng(4)
    for i in range(9):
        a, q = r.uniform(0, math.tau), r.uniform(0, .26) * h; f = h * r.uniform(.5, 1) * (1 - q / h); lean = r.normal(0, .12, 2); n = 14; v, fs = [], []
        for j in range(n):
            t = j / (n - 1); w = .17 * h * math.sin(math.pi * min(1, t * .8 + .2)) ** 1.2 * (1 - t) ** .6 + .004; bx, by = lean * t * h + .05 * h * np.array([math.sin(t * 6 + i), math.cos(t * 5 + i)]) * t
            v += [(bx + w * math.cos(b), by + w * math.sin(b), f * t) for b in np.linspace(0, math.tau, 10, endpoint=False)]
        for j in range(n - 1): fs += [(j * 10 + b, j * 10 + (b + 1) % 10, (j + 1) * 10 + (b + 1) % 10, (j + 1) * 10 + b) for b in range(10)]
        me = bpy.data.meshes.new("fire"); me.from_pydata(v, [], fs); me.shade_smooth(); me.materials.append(m); o = bpy.data.objects.new("fire", me); o.location = (x + q * math.cos(a), y + q * math.sin(a), z); o.visible_shadow = False; bpy.context.scene.collection.objects.link(o)
FIRE = []
def thing_fire(x, y, k):
    z, at = stage(x, y, 7.0, 5.0, .05, k); t = put("stone_fire_pit", at(0, 0), z, .78 * k, .2); flame(*at(0, 0), z + .45 * k, 1.9 * k); FIRE.append(light("POINT", (*at(0, -.1), z + 1.5 * k), 45 * k * k, (1, .46, .16), radius=.5 * k))
    for b, u, v, size, a in (("painted_wooden_chair_01", -2.35, .5, 2.7, 1.25), ("painted_wooden_chair_01", 2.35, .6, 2.7, -1.25), ("wooden_stool_01", -1.55, -1.55, 1.35, .4), ("wooden_stool_01", 1.6, -1.5, 1.35, 1.0), ("painted_wooden_chair_01", .1, 1.9, 2.7, 0.0)): put(repaint(clean(model(b, "2k")), b + " dim", .5, .32, 1.1) if "chair" in b else b, at(u, v), z, size * k, a)
    return z + 2.9 * k, .040
def thing_ukulele(x, y, k):
    z, at = stage(x, y, 6.0, 3.6, -.12, k); b = clean(model("Ukulele_01", "2k")); lo, hi = bounds(b); long = int(np.argmax(hi - lo)); print("ukulele", (hi - lo).round(2), flush=True)
    h = put(b, at(-.9, .6), z, 4.9 * k, -.1) if long == 2 else put(b, at(-.9, .6), z, 4.9 * k, 0, None)
    put("football", at(1.1, -.7), z, 1.35 * k, .4, part="football_inflated"); t = put("wooden_stool_01", at(1.75, .9), z, 1.5 * k, .2); put("chess_set", at(1.75, .9), t, 1.7 * k, .5, None); return h, .035
def thing_rocker(x, y, k):
    z, at = stage(x, y, 6.6, 3.8, .06, k); h = put("Rockingchair_01", at(-1.35, .2), z, 3.5 * k, .55); put("GreenChair_01", at(1.65, .3), z, 3.3 * k, -.55); t = put("wooden_stool_01", at(.2, -.6), z, 1.25 * k, .3); put("tea_set_01", at(.2, -.6), t, 1.15 * k, .4, None)
    put("vintage_crutches_01", at(-2.75, .5), z, 3.0 * k, .5, tilt=(-.1, .12)); return h, .038
THINGS = {"phone": thing_phone, "desk": thing_desk, "gate": thing_gate, "bench": thing_bench, "shirt": thing_shirt, "fire": thing_fire, "ukulele": thing_ukulele, "rocker": thing_rocker}
SEEN = {}

def sheet(out, names):
    """All layers on one page, to look at."""
    from PIL import Image
    a = []
    for n in names:
        x = linear(out / f"{n}.exr"); x = x / max(1e-6, np.percentile(x, 98.5)); a.append(np.clip(x, 0, 1) ** (1 / 2.2))
    Image.fromarray((np.concatenate(a) * 255).astype(np.uint8)).save(out / "sheet.png"); print(out / "sheet.png", flush=True)

CLOSE = 14.0

def shoot_map(out):
    """Where each pixel is, as seen from the lamp: red is the direction, green how far, and blue is water.

    On the water it is what the water mirrors there, so a reflection lights up together with its thing."""
    s, v = bpy.context.scene, bpy.context.view_layer; keep = s.cycles.samples, s.cycles.use_denoising, s.world
    m = bpy.data.materials.new("map"); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); add = lambda k, **a: (x := n.new(k), [setattr(x, *i) for i in a.items()])[0]
    def calc(op, a, b=0.0):
        x = add("ShaderNodeMath", operation=op)
        for i, y in enumerate((a, b)):
            if isinstance(y, (int, float)): x.inputs[i].default_value = y
            else: l.new(y, x.inputs[i])
        return x.outputs[0]
    p = add("ShaderNodeSeparateXYZ"); l.new(add("ShaderNodeNewGeometry").outputs["Position"], p.inputs[0]); dx, dy = calc("SUBTRACT", p.outputs[0], LAMP[0]), calc("SUBTRACT", p.outputs[1], LAMP[1])
    az = calc("DIVIDE", calc("SUBTRACT", calc("ARCTAN2", dy, dx), math.radians(AZ[0])), math.radians(AZ[1] - AZ[0])); r = calc("DIVIDE", calc("SQRT", calc("ADD", calc("MULTIPLY", dx, dx), calc("MULTIPLY", dy, dy))), FAR)
    c = add("ShaderNodeCombineColor"); l.new(az, c.inputs[0]); l.new(r, c.inputs[1]); c.inputs[2].default_value = 1
    e = add("ShaderNodeEmission"); l.new(c.outputs[0], e.inputs[0]); g = add("ShaderNodeBsdfGlossy"); g.inputs["Roughness"].default_value = .07; g.inputs["Color"].default_value = (1, 1, 1, 1); ripples(m, g.inputs["Normal"])
    i = add("ShaderNodeObjectInfo"); x = add("ShaderNodeMixShader"); l.new(i.outputs["Object Index"], x.inputs[0]); l.new(e.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); l.new(x.outputs[0], add("ShaderNodeOutputMaterial").inputs[0])
    lamps = [o for o in bpy.data.objects if o.type == "LIGHT"]; v.material_override = m; s.world = None; s.cycles.samples, s.cycles.use_denoising = 32, False
    for o in lamps: o.hide_render = True
    with Clock(): a = _exr_(out / "map.exr")
    v.material_override = None; s.cycles.samples, s.cycles.use_denoising, s.world = keep
    for o in lamps: o.hide_render = False
    return a

def shoot_shape(out):
    """What each pixel is: red is how near (the square root of near / distance), green is water, and blue is anything but sky."""
    s, v = bpy.context.scene, bpy.context.view_layer; keep = s.cycles.samples, s.cycles.use_denoising, s.world
    m = bpy.data.materials.new("shape"); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
    d, k, q, i, c, e = (n.new(x) for x in ("ShaderNodeCameraData", "ShaderNodeMath", "ShaderNodeMath", "ShaderNodeObjectInfo", "ShaderNodeCombineColor", "ShaderNodeEmission"))
    k.operation, q.operation = "DIVIDE", "SQRT"; k.inputs[0].default_value = CLOSE; l.new(d.outputs["View Z Depth"], k.inputs[1]); l.new(k.outputs[0], q.inputs[0])
    l.new(q.outputs[0], c.inputs[0]); l.new(i.outputs["Object Index"], c.inputs[1]); c.inputs[2].default_value = 1
    l.new(c.outputs[0], e.inputs[0]); l.new(e.outputs[0], n.new("ShaderNodeOutputMaterial").inputs[0])
    v.material_override = m; s.world = None; s.cycles.samples, s.cycles.use_denoising = 16, False
    with Clock(): a = _exr_(out / "shape.exr")
    v.material_override = None; s.cycles.samples, s.cycles.use_denoising, s.world = keep
    return a

# ---------- Where things are ----------
# Every prediction has a thing of its own, which shows what its text talks about. Its level says where that thing stands, so
# this script reads the newest data. When a level changes, the page still shows the right light, and a new render moves the thing.
# x is where it shows in the picture, d is how far from us, and top is how high it stands, for the words above it.
LIT = [f for f in json.loads((HERE.parents[1] / "dist/data/lenses/futures-cone.json").read_text())["futures"] if f["zone"] != "dark"]

def slots():
    """One row near us and one farther away. The highest level gets the place nearest to the lamp, and no fact means farther out."""
    n = len(LIT); light = sum(f["zone"] == "light" for f in LIT); xs = [.232 + (.634 - .232) * i / max(1, n - 1) for i in range(n)]; out = {}
    at = [(round(x, 3), 57 if i % 2 == 0 else 88) for i, x in enumerate(xs)]; near = lambda p: math.dist(spot(*p), LAMP_AT)
    for part, zone in ((at[:light], "light"), (at[light:], "edge")):
        for f, p in zip([f for f in LIT if f["zone"] == zone], sorted(part, key=near)): out[f["thing"]] = (*p, zone)
    return out

DARK = {"bed": (.706, 21, 2.2), "whale": (.757, 80, 13.5), "clock": (.815, 28, 3.3), "moon": (.876, 210, 24), "tree": (.952, 60, 8.8)}

def build():
    world(); water(); G = {}
    # The rock under the lighthouse, and the ones around it.
    X, Y = LAMP_AT; jag, boulder, teeth = model("coast_land_rocks_02", "2k", "LOD1"), model("coast_rocks_05", "2k", "LOD1"), model("coast_land_rocks_03", "2k", "LOD1")
    place(boulder, (X + 1, Y + 1, -1.3), .4, (7.6, 6.8, 5.6)); place(jag, (X + 2, Y - 7, -1.0), .1, 2.3); place(jag, (X - 14, Y + 2, -1.0), 2.0, 2.6); place(jag, (X + 15, Y + 1, -1.7), 3.3, 2.0); place(teeth, (X - 4, Y - 6, -.6), 1.1, 1.9)
    G["lens"], G["window"] = lighthouse(LAMP_AT, 1.7)

    global SEEN
    SEEN = {k: (x, d, *THINGS[k](*spot(x, d), d / 57), zone) for k, (x, d, zone) in slots().items()}

    # Where the lamp never shines.
    at = lambda t: t[:2]; buoy = model("ocean_buoy", "2k")
    x, y, z = raft(*at(DARK["bed"]), 3.5, 2.4, -.25); place(model("vintage_day_bed", "2k"), (x - .25, y + .3, z), -.25, 1.42)
    G["bed"] = [lantern(x + 1.05, y - .95, z, 60, 1.2), light("POINT", (x - 1.6, y - 3.2, 1.7), 26, (1, .66, .36), radius=.5)]
    x, y = spot(*at(DARK["whale"])); whale = biggest(model("bronze_whale_statue", "2k"), "whale"); wet = alive(repaint(whale, "wet whale", .5, 1.5, .3)); place(wet, (x, y, 1.5), -1.15, 11.5, (.06, -.1))
    # What the sea throws back at its belly, and a long soft light along its back, so that it looks wet.
    G["whale"] = [light("AREA", (x - 9, y - 26, 2), 5200, (.55, .74, 1), look=(x, y, 9), radius=8), light("AREA", (x - 4, y + 6, 26), 5200, (.70, .84, 1), look=(x, y, 9), radius=12)]
    x, y = spot(*at(DARK["clock"])); place(boulder, (x + .5, y + .1, -.95), 1.2, (2.0, 1.7, 1.75)); place(clean(model("vintage_grandfather_clock_01", "2k")), (x - .1, y + .1, .46), .12, 1.22, (0, .05))
    G["clock"] = [lantern(x + .92, y - .30, .42, 26, .95), light("POINT", (x + .5, y - 2.6, 1.9), 44, (1, .66, .36), radius=.4)]
    x, y = spot(*at(DARK["moon"])); G["moon"], G["moonlight"] = moon((x, y), 13.5)
    # It is moored, like everything that shouldn't drift away.
    rope = plain("rope", (.05, .045, .04), .8); a, b = np.array([x - 9.6, y - 7, 11.5]), np.array([x - 20.5, y - 24, 3.6]); line = [a + (b - a) * t - np.array([0, 0, 4.4 * t * (1 - t) * 1.6]) for t in np.linspace(0, 1, 12)]
    for p, q in zip(line, line[1:]): rod(p, q, .13, rope)
    place(buoy, (b[0], b[1], 1.0), .3, 2.0, (.05, .16))
    x, y = spot(*at(DARK["tree"])); place(boulder, (x, y, -1.5), .2, (2.6, 2.2, 2.6)); place(model("tree_small_02", "2k", "tree_small_02_LOD0"), (x, y, ground(x, y, .35) - .15), .6, 1.9)
    G["tree"] = []
    for dx, dy, z in ((-2.6, -1, 5.0), (-.9, -1.8, 5.9), (1.3, -1.4, 5.2), (2.9, -.4, 6.0), (.3, .6, 6.8)): G["tree"].append(lantern(x + dx, y + dy, z, 30, 1.25))
    for k in (*G["bed"], *G["clock"], *G["tree"], *G["whale"]): k.visible_glossy = False
    bpy.data.orphans_purge(do_recursive=True)  # The coarser copies that came along take gigabytes.
    return G

def moon(at, r):
    """The Moon, at its mooring. What it looks like and how much it lights are two things, or it would only be white."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(*at, r * .70), segments=192, ring_count=96); o = bpy.context.object; bpy.ops.object.shade_smooth(); o.rotation_euler = (.3, .2, 1.0); o.visible_shadow = False
    # So far to the side, a wide lens draws a ball as an egg. This egg comes out as a ball.
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False); o.scale.x = math.sqrt(1 - (at[0] / at[1]) ** 2)
    m = bpy.data.materials.new("moon"); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; p = n["Principled BSDF"]; p.inputs["Base Color"].default_value = (.2, .2, .2, 1)
    co = n.new("ShaderNodeTexCoord"); last = None
    def ramp(node, socket, a, b, lo, hi):
        x = n.new("ShaderNodeMapRange"); x.interpolation_type = "SMOOTHSTEP"; l.new(node.outputs[socket], x.inputs["Value"])
        for k, v in (("From Min", a), ("From Max", b), ("To Min", lo), ("To Max", hi)): x.inputs[k].default_value = v
        return x.outputs[0]
    def times(a, b):
        x = n.new("ShaderNodeMath"); x.operation = "MULTIPLY"; l.new(a, x.inputs[0]); l.new(b, x.inputs[1]); return x.outputs[0]
    seas = n.new("ShaderNodeTexNoise"); seas.inputs["Scale"].default_value = .085; seas.inputs["Detail"].default_value = 7; seas.inputs["Roughness"].default_value = .55; seas.inputs["Distortion"].default_value = .5; l.new(co.outputs["Object"], seas.inputs["Vector"])
    last = ramp(seas, "Fac" if "Fac" in seas.outputs else 0, .42, .60, 1, .36)
    for size, edge, dark in ((.17, .30, .72), (.42, .26, .80), (1.0, .25, .86)):  # Craters, from large to small, each with a bright rim.
        v = n.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = size; l.new(co.outputs["Object"], v.inputs["Vector"]); last = times(last, ramp(v, "Distance", edge * .62, edge, dark, 1)); last = times(last, ramp(v, "Distance", edge, edge * 1.35, 1.12, 1))
    f = files("moon_04"); u = f["Diffuse"]["2k"]["jpg"]["url"]; t = n.new("ShaderNodeTexImage"); t.image = image(u, CACHE / "moon_04" / Path(u).name); t.projection = "BOX"; t.projection_blend = .3
    mp = n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.09,) * 3; l.new(co.outputs["Object"], mp.inputs["Vector"]); l.new(mp.outputs[0], t.inputs["Vector"])
    bw = n.new("ShaderNodeRGBToBW"); l.new(t.outputs["Color"], bw.inputs[0]); last = times(last, ramp(bw, 0, .0, .5, .55, 1.25))
    lw = n.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = .35; last = times(last, ramp(lw, "Facing", .45, 1, 1, .35))
    e = n.new("ShaderNodeMix"); e.data_type = "RGBA"; l.new(last, e.inputs["Factor"]); e.inputs["A"].default_value = (0, 0, 0, 1); e.inputs["B"].default_value = (1, .93, .80, 1); l.new(e.outputs["Result"], p.inputs["Emission Color"]); o.data.materials.append(m)
    lamp = light("POINT", (*at, r * .9), 2.4e6, (.80, .88, 1), radius=r * .9); lamp.visible_glossy = False
    return m, lamp

def world():
    w = bpy.data.worlds.new("night"); bpy.context.scene.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links
    g, sp, r = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeValToRGB"); l.new(g.outputs["Generated"], sp.inputs[0]); l.new(sp.outputs["Z"], r.inputs["Fac"])
    r.color_ramp.interpolation = "EASE"
    a, b = r.color_ramp.elements; a.color, b.color = (.030, .050, .080, 1), (.004, .008, .02, 1); r.color_ramp.elements.new(.22).color = (.013, .025, .050, 1)
    l.new(r.outputs[0], n["Background"].inputs["Color"])

def soft(a, sx, sy):
    """A blur with a bell shape, for an array of several layers."""
    for axis, s in ((1, sx), (0, sy)):
        if s <= 0: continue
        r = int(s * 3); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum(); pad = [(0, 0)] * 3; pad[axis] = (r, r); b = np.pad(a, pad, mode="edge"); o = np.zeros_like(a)
        for i, v in enumerate(k): o += v * (b[:, i:i + a.shape[1]] if axis else b[i:i + a.shape[0]])
        a = o
    return a

def pack_all(out):
    """The EXRs as pictures for the browser. Each layer has its own white, because one is a lamp and another is starlight."""
    from PIL import Image
    HERE.joinpath("place").mkdir(parents=True, exist_ok=True); white = {}
    for n, top, q in (("lamp", 99.6, 92), ("room", 99.9, 90), ("sky", 99.9, 88), ("moon", 99.8, 92), ("glow", 99.75, 92)):
        a = linear(out / f"{n}.exr"); white[n] = pack({n: a}, HERE / "place", "sea", q, white=float(np.percentile(a.max(-1), top)))["white"]
    # The shape: sharp, and as large as the light. The map: wider than the things, so that no edge has a dark line.
    shape = np.clip(linear(out / "shape.exr"), 0, 1)
    Image.fromarray((shape * 255 + .5).astype(np.uint8)).save(HERE / "place/sea-shape.webp", lossless=True, method=6)
    m = linear(out / "map.exr"); h, w = m.shape[:2]; hit = m[..., 2]
    wet = np.asarray(Image.fromarray((shape[..., 1] * 255).astype(np.uint8)).resize((w, h), Image.BOX)) > 127
    full = np.zeros((h, w, 2), np.float32); had = np.zeros((h, w), np.float32)
    # Water takes the mean of what its neighbours mirror. Things and water stay apart.
    for part, (sx, sy) in ((wet, (3, 5)), (~wet, (0, 0))):
        k = np.where(part, hit, 0); got, sure = np.zeros_like(full), np.zeros_like(had)
        for grow in (0, 1, 3, 8, 20):
            x, y = (sx, sy) if grow == 0 else (max(sx, grow), max(sy, grow)); f = soft(np.dstack([m[..., 0] * part, m[..., 1] * part, k]), x, y); a = np.clip(f[..., 2] * 400, 0, 1) * (1 - sure)
            got += (f[..., :2] / np.maximum(f[..., 2:3], 1e-5)) * a[..., None]; sure += a
        full[part] = got[part]; had[part] = sure[part]
    Image.fromarray((np.clip(np.dstack([full, had]), 0, 1) * 255 + .5).astype(np.uint8)).save(HERE / "place/sea-map.webp", lossless=True, method=6)
    def seen(t):
        x, d, top = t; X, Y = spot(x, d); y = lambda z: HORIZON - (z - EYE[2]) / d * ASPECT / (2 * HALF)
        return {"x": x, "top": round(y(top), 4), "foot": round(y(0), 4), "at": [round(X, 2), round(Y, 2)]}
    (HERE / "place/place.json").write_text(json.dumps({"white": white, "aspect": ASPECT, "half": round(HALF, 5), "horizon": HORIZON, "eye": EYE[2], "lamp": [round(x, 3) for x in LAMP], "az": AZ, "far": FAR, "near": CLOSE,
        **{z: {k: {**seen(v[:3]), "half": v[3]} for k, v in json.loads((out / "seen.json").read_text()).items() if v[4] == z} for z in ("light", "edge")}, "dark": {k: seen(v) for k, v in DARK.items()}}, indent=2) + "\n")
    print(sum(f.stat().st_size for f in HERE.joinpath("place").iterdir()) // 1000, "KB")

if __name__ == "__main__":
    out, w, h, samples = Path(sys.argv[1]), *map(int, sys.argv[2:5]); what = sys.argv[5] if len(sys.argv) > 5 else "look"; out.mkdir(parents=True, exist_ok=True)
    if what == "pack": pack_all(out); sys.exit()
    s = start(w, h, max(1, samples)); G = build(); (out / "seen.json").write_text(json.dumps({k: [float(x) if not isinstance(x, str) else x for x in v] for k, v in SEEN.items()}))
    c = camera(EYE, (0, 100, EYE[2]), LENS); c.data.shift_y = (HORIZON - .5) / ASPECT
    lamp = light("POINT", LAMP, 90000, (1, .86, .66), radius=.45); lamp.visible_glossy = False
    # Light that the wet air sends back from our side. Only what stands in the beam gets it, because the page cuts it out too.
    fill = light("SUN", (0, 0, 50), .95, (1, .88, .72), look=(14, 70, 22), radius=.5); fill.visible_glossy = False
    near = light("POINT", LAMP, 700, (1, .72, .42), radius=.6)
    sun = light("SUN", (0, 0, 50), 2.5, look=(40, 60, 0), radius=.1)
    # What the eyes find once they are used to the dark: a little light from the whole sky, from behind us.
    stars = light("SUN", (0, 0, 50), .16, (.62, .76, 1), look=(38, 60, 16), radius=.9); stars.visible_glossy = False
    layers = {"lamp": ([lamp, fill, *FIRE], {m: 1.7 for m in bpy.data.materials if m.name == "fire"}), "room": ([near], {G["lens"]: 60, G["window"]: 6}), "sky": (["sky"], {}), "moon": ([G["moonlight"], stars, *G["whale"]], {G["moon"]: 3}), "glow": ([*G["bed"], *G["clock"], *G["tree"]], {bpy.data.materials["flame"]: 24}), "work": (["sky", sun], {})}
    for name in ([k for k in layers if k != "work"] + ["map", "shape"] if what == "look" else what.split("+")):
        if name == "shape": shoot_shape(out); continue
        if name == "map": shoot_map(out); continue
        on, glow = layers[name]
        for m, v in glow.items(): p = m.node_tree.nodes["Principled BSDF"]; p.inputs["Emission Color"].default_value = p.inputs["Base Color"].default_value if not p.inputs["Emission Color"].links else (1, 1, 1, 1); m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = v
        shoot_lights(out, {name: [*on, *glow]})
    seen = [k for k in layers if k != "work"] if what == "look" else [k for k in what.split("+") if k in layers]
    if h < 900 and seen: sheet(out, seen)
