"""What every rendered world shares: scanned things from Poly Haven, a sky, a camera and the pictures.

Poly Haven gives everything away under CC0 (https://polyhaven.com/license). Nothing that it made is kept in this
repository, only our renders. Needs `pip install bpy numpy pillow`, which is Blender as a Python package.
"""
import fcntl, json, math, os, sys, time, urllib.request
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

CACHE = Path(os.environ.get("OPEN_FUTURES_CACHE", Path.home() / ".cache/open-futures-art"))
API, AGENT = "https://api.polyhaven.com", {"User-Agent": "open-futures-art"}


# ---------- Things from Poly Haven ----------

def get(url, path):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_name(f"{path.name}.{os.getpid()}")
        with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=120) as r:
            part.write_bytes(r.read())
        part.replace(path)
    return path

def files(name):
    return json.loads(get(f"{API}/files/{name}", CACHE / name / "files.json").read_text())

def size(options, wanted):
    """The wanted size, or the largest one below it."""
    have = sorted((int(k[:-1]) for k in options), reverse=True)
    return f"{next((h for h in have if h <= int(wanted[:-1])), have[-1])}k"

def model(name, res="1k", part=None):
    """Loads a scanned thing, and gives back one hidden collection to place copies of. `part` picks from a set."""
    label = f"{name}:{part or ''}"
    if label in bpy.data.collections: return bpy.data.collections[label]
    g = files(name)["blend"]; f = g[size(g, res)]["blend"]; home = CACHE / name / f"blend-{size(g, res)}"
    main = get(f["url"], home / Path(f["url"]).name)
    for rel, x in f.get("include", {}).items(): get(x["url"], home / rel)
    with bpy.data.libraries.load(str(main), link=False) as (there, here): here.objects = [n for n in there.objects]
    new = [o for o in here.objects if o is not None]; box = bpy.data.collections.new(label); near = bpy.data.collections.new(f"{label} load")
    bpy.context.scene.collection.children.link(near)
    for o in new: near.objects.link(o)
    bpy.context.view_layer.update(); where = {o: o.matrix_world.copy() for o in new}
    names = [o.name for o in new if o.type == "MESH"]
    rest = []
    for o in new:
        # Smaller copies for games come in the same file. Only the best one is of use here.
        keep = o.type == "MESH" and (part in o.name if part else not any(f"LOD{k}" in o.name for k in "123456789"))
        near.objects.unlink(o)
        if keep: o.parent = None; o.matrix_world = where[o]; o.hide_render = False; box.objects.link(o)
        else: rest.append(o)
    bpy.data.collections.remove(near)
    # What a thing is built from stays, as leaves are placed on a branch. Whole spare copies go, as they fill the memory.
    for o in rest:
        if o.type == "MESH" and o.users == 0 and any(f"LOD{k}" in o.name for k in "123456789"):
            m = o.data; bpy.data.objects.remove(o)
            if m.users == 0: bpy.data.meshes.remove(m)
    if not box.objects: raise ValueError(f"{name} has no part {part}: {names}")
    if part:  # A set stands in a row, so its parts are brought back to the middle.
        x, y = box.objects[0].matrix_world.translation.xy
        for o in box.objects: o.matrix_world.translation.x -= x; o.matrix_world.translation.y -= y
    for i in bpy.data.images:
        if i.source == "FILE" and i.filepath.startswith("//") and i.library is None:
            q = home / i.filepath[2:].replace("\\", "/")
            if q.exists(): i.filepath = str(q)
    return box

def parts(name, res="1k"):
    """The names of the single things in a set, for model(name, part=...)."""
    return sorted(o.name for o in model(name, res).objects)

def bounds(box):
    pts = np.array([o.matrix_world @ Vector(c) for o in box.objects for c in o.bound_box])
    return pts.min(0), pts.max(0)

def place(box, at=(0, 0, 0), turn=0.0, scale=1.0, tilt=(0, 0)):
    e = bpy.data.objects.new(box.name, None); e.instance_type = "COLLECTION"; e.instance_collection = box
    e.location = at; e.rotation_euler = (tilt[0], tilt[1], turn); e.scale = (scale,) * 3 if np.isscalar(scale) else scale
    bpy.context.scene.collection.objects.link(e); return e

def scatter(boxes, points, seed=1, scale=(.8, 1.2), tilt=.05):
    """Copies at the given points (x, y, z), each one turned and sized a little differently."""
    rnd = np.random.default_rng(seed)
    return [place(boxes[rnd.integers(len(boxes))], p, rnd.uniform(0, math.tau), rnd.uniform(*scale), rnd.normal(0, tilt, 2)) for p in points]


# ---------- Materials ----------

def image(url, path, data=False):
    i = bpy.data.images.load(str(get(url, path)), check_existing=True)
    if data: i.colorspace_settings.name = "Non-Color"
    return i

def surface(name, res="2k", metres=2.0, bump=1.0, tint=None, wet=0.0, turn=0.0):
    """A scanned surface. `metres` is how large one picture of it is. `wet` darkens it and makes it shine."""
    f = files(name); m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links
    p = n["Principled BSDF"]; co = n.new("ShaderNodeTexCoord"); mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / metres,) * 3; mp.inputs["Rotation"].default_value[2] = turn
    l.new(co.outputs["Object"], mp.inputs["Vector"])
    def tex(keys, data):
        k = next((k for k in keys if k in f), None)
        if not k: return None
        s = size(f[k], res); kind = "jpg" if "jpg" in f[k][s] else "png"; u = f[k][s][kind]["url"]
        t = n.new("ShaderNodeTexImage"); t.image = image(u, CACHE / name / Path(u).name, data)
        t.projection = "BOX"; t.projection_blend = .2; l.new(mp.outputs["Vector"], t.inputs["Vector"]); return t
    c = tex(["Diffuse", "diff", "col_1", "col1", "coll1"], False); r = tex(["Rough", "rough"], True); b = tex(["Displacement", "disp"], True)
    if c:
        out = c.outputs["Color"]
        for how, value in (("MULTIPLY", tint), ("MULTIPLY", (1 - .45 * wet,) * 3 if wet else None)):
            if value:
                x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = how; x.inputs["Factor"].default_value = 1
                l.new(out, x.inputs["A"]); x.inputs["B"].default_value = (*value, 1); out = x.outputs["Result"]
        l.new(out, p.inputs["Base Color"])
    if r:
        k = n.new("ShaderNodeMath"); k.operation = "MULTIPLY"; k.inputs[1].default_value = 1 - .75 * wet
        l.new(r.outputs["Color"], k.inputs[0]); l.new(k.outputs[0], p.inputs["Roughness"])
    if b and bump:
        h = n.new("ShaderNodeBump"); h.inputs["Strength"].default_value = min(1, .6 * bump); h.inputs["Distance"].default_value = .03 * metres * bump
        l.new(b.outputs["Color"], h.inputs["Height"]); l.new(h.outputs["Normal"], p.inputs["Normal"])
    return m

def plain(name, colour, rough=.5, metal=0.0, glow=0.0, glass=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*colour, 1); p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal
    p.inputs["Transmission Weight"].default_value = glass
    if glow: p.inputs["Emission Color"].default_value = (*colour, 1); p.inputs["Emission Strength"].default_value = glow
    return m


# ---------- Ground, sky, light ----------

def ground(height, x=(-50, 50), y=(-10, 100), steps=(300, 330), material=None, name="ground"):
    """A surface from a function of numpy arrays: height(x, y)."""
    xs, ys = np.linspace(*x, steps[0]), np.linspace(*y, steps[1]); gx, gy = np.meshgrid(xs, ys); gz = height(gx, gy)
    v = np.stack([gx, gy, np.broadcast_to(gz, gx.shape)], -1).reshape(-1, 3); nx = steps[0]
    i = (np.arange(steps[1] - 1)[:, None] * nx + np.arange(nx - 1)).ravel(); q = np.stack([i, i + 1, i + nx + 1, i + nx], -1)
    m = bpy.data.meshes.new(name); m.from_pydata(v.tolist(), [], q.tolist()); m.shade_smooth()
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    if material: m.materials.append(material)
    return o

def sky(name, res="2k", strength=1.0, turn=0.0, tint=None, group=None):
    f = files(name)["hdri"]; u = f[size(f, res)]["hdr"]["url"]; w = bpy.data.worlds.new(name); bpy.context.scene.world = w; w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links; e = n.new("ShaderNodeTexEnvironment"); e.image = image(u, CACHE / name / Path(u).name)
    co, mp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value[2] = turn
    l.new(co.outputs["Generated"], mp.inputs["Vector"]); l.new(mp.outputs["Vector"], e.inputs["Vector"]); out = e.outputs["Color"]
    if tint:
        x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.inputs["Factor"].default_value = 1
        l.new(out, x.inputs["A"]); x.inputs["B"].default_value = (*tint, 1); out = x.outputs["Result"]
    l.new(out, n["Background"].inputs["Color"]); n["Background"].inputs["Strength"].default_value = strength
    if group: w.lightgroup = group
    return w

def light(kind, at, power, colour=(1, 1, 1), look=None, radius=.1, angle=math.radians(60), blend=.4, group=None):
    d = bpy.data.lights.new(kind, kind); d.energy = power; d.color = colour
    if kind == "AREA": d.size = radius
    elif kind == "SUN": d.angle = radius
    else: d.shadow_soft_size = radius
    if kind == "SPOT": d.spot_size = angle; d.spot_blend = blend
    o = bpy.data.objects.new(kind, d); o.location = at; bpy.context.scene.collection.objects.link(o)
    if look is not None: o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    if group: o.lightgroup = group
    return o

def mist(density=.01, colour=(1, 1, 1), at=(0, 40, 5), size=(120, 120, 14), forward=.4):
    """Air that catches the light. It makes a render slow, so keep it thin and only where it shows."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=at); o = bpy.context.object; o.scale = size; m = bpy.data.materials.new("mist"); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); v = n.new("ShaderNodeVolumeScatter"); out = n.new("ShaderNodeOutputMaterial")
    v.inputs["Density"].default_value = density; v.inputs["Color"].default_value = (*colour, 1); v.inputs["Anisotropy"].default_value = forward
    l.new(v.outputs[0], out.inputs["Volume"]); o.data.materials.append(m); return o


# ---------- Camera and pictures ----------

def start(w=1920, h=1080, samples=48, exposure=0.0, look="AgX - Medium High Contrast"):
    wait_for_turn(); bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; c = s.cycles
    c.device = "CPU"; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"
    c.max_bounces = 6; c.volume_bounces = 0; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 8
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100; s.render.use_persistent_data = True
    s.view_settings.view_transform = "AgX"; s.view_settings.look = look; s.view_settings.exposure = exposure; return s

def camera(at, look, lens=35.0, focus=None, fstop=2.8):
    d = bpy.data.cameras.new("camera"); d.lens = lens; d.clip_end = 5000; o = bpy.data.objects.new("camera", d); bpy.context.scene.collection.objects.link(o)
    o.location = at; o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); bpy.context.scene.camera = o
    if focus: d.dof.use_dof = True; d.dof.focus_distance = focus; d.dof.aperture_fstop = fstop
    return o

def wait_for_turn():
    """One scene at a time on this machine, because each one takes all of it. The turn ends with the script."""
    global _turn
    if _turn is None:
        CACHE.mkdir(parents=True, exist_ok=True); _turn = open(CACHE / "render.lock", "w"); fcntl.flock(_turn, fcntl.LOCK_EX)
_turn = None

class Clock:
    def __enter__(self): self.t = time.time()
    def __exit__(self, *_): print(f"rendered in {time.time() - self.t:.0f} s", flush=True)

def shoot(path):
    """One finished picture, as a PNG."""
    s = bpy.context.scene; s.render.image_settings.file_format = "PNG"; s.render.filepath = str(path)
    with Clock(): bpy.ops.render.render(write_still=True)
    print(path, flush=True)

def linear(path):
    """Reads an EXR as an array of height, width, 3, from the top."""
    i = bpy.data.images.load(str(path)); w, h = i.size; a = np.empty(w * h * i.channels, np.float32); i.pixels.foreach_get(a)
    a = a.reshape(h, w, i.channels)[::-1, :, :3].copy(); bpy.data.images.remove(i); return a

def _exr(path):
    s = bpy.context.scene; im = s.render.image_settings; im.file_format = "OPEN_EXR"; im.color_depth = "32"; s.render.filepath = str(path)
    bpy.ops.render.render(write_still=True); return linear(path)

def shoot_lights(out, groups):
    """The same view once for each group of lights, with all the others off.

    Light adds up. So the browser can turn each group up and down, and the light still falls where it should.
    `groups` is {name: [lights, glowing materials, or "sky"]}. Writes <out>/<name>.exr, which `pack` turns into pictures."""
    out = Path(out); out.mkdir(parents=True, exist_ok=True); w = bpy.context.scene.world
    back = w.node_tree.nodes["Background"].inputs["Strength"] if w else None; day = back.default_value if back else 0
    lamps = [o for o in bpy.data.objects if o.type == "LIGHT"]
    glow = [(m, m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]) for m in bpy.data.materials if m.node_tree and "Principled BSDF" in m.node_tree.nodes]
    was = [(m, x, x.default_value) for m, x in glow]
    for name, on in groups.items():
        for o in lamps: o.hide_render = o not in on
        if back: back.default_value = day if "sky" in on else 0
        for m, x, v in was: x.default_value = v if m in on else 0
        with Clock(): _exr(out / f"{name}.exr")
        print(name, flush=True)
    for o in lamps: o.hide_render = False
    if back: back.default_value = day
    for _, x, v in was: x.default_value = v

def shoot_depth(path):
    """How far everything is, in metres, as an array. The sky is 1e10."""
    s, v = bpy.context.scene, bpy.context.view_layer; keep = s.cycles.samples, s.cycles.use_denoising, v.material_override
    m = bpy.data.materials.new("depth"); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
    c, e, o = n.new("ShaderNodeCameraData"), n.new("ShaderNodeEmission"), n.new("ShaderNodeOutputMaterial")
    l.new(c.outputs["View Z Depth"], e.inputs["Strength"]); l.new(e.outputs[0], o.inputs["Surface"])
    air = [x for x in bpy.data.objects if x.name.startswith("Cube") and x.active_material and x.active_material.name.startswith("mist")]
    for x in air: x.hide_render = True
    # One exact ray for each pixel: a mean of a lamp and the sky is a distance where nothing is.
    w, soft = s.world, s.cycles.filter_width; s.cycles.filter_width = .01; s.world = None; v.material_override = m; s.cycles.samples, s.cycles.use_denoising = 1, False
    with Clock(): d = _exr(path)[..., 0]
    s.world = w; v.material_override = keep[2]; s.cycles.samples, s.cycles.use_denoising = keep[:2]; s.cycles.filter_width = soft
    for x in air: x.hide_render = False
    return np.where(d < 1e-3, 1e10, d)

def pack(arrays, out, name, quality=82, white=None):
    """Writes light as pictures for the browser: brightness is kept as a square root, so that dark parts keep their steps.

    `arrays` is {name: linear array}. One `white` for all of them, so they still add up. Returns what the viewer needs."""
    from PIL import Image
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    white = white or float(max(np.percentile(a, 99.7) for a in arrays.values()))
    for k, a in arrays.items():
        b = np.sqrt(np.clip(a / white, 0, 1)) * 255 + np.random.default_rng(1).uniform(-.5, .5, a.shape)
        Image.fromarray(np.clip(b + .5, 0, 255).astype(np.uint8)).save(out / f"{name}-{k}.webp", quality=quality, method=6)
    return {"white": round(white, 4)}

def pack_depth(d, out, name, near=None):
    """Depth as near / distance: 1 is the nearest thing, and 0 is the sky. The viewer moves pixels by this much."""
    from PIL import Image, ImageFilter
    near = near or float(np.percentile(d, .5)); a = np.clip(near / d, 0, 1)
    i = Image.fromarray((a * 255 + .5).astype(np.uint8))
    # A little wider than the things themselves, so that an edge moves with the thing and not with what is behind it.
    i.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MaxFilter(3)).save(Path(out) / f"{name}-depth.webp", lossless=True, method=6)
    return {"near": round(near, 3)}
