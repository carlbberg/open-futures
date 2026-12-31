"""The table under the ropes of the futures triangle: an old wooden top, a window that throws its light on it, and a
few things at the edges. The ropes and the ring are drawn in the browser, so they are not in here.

    python site/art/futures-triangle.py <folder> <width> <height> <samples> [look|light|pack|skin]

`look` writes one finished picture. The others write what the page loads, in pieces, because each one takes a while:
`light` renders to <folder>, `pack` turns that into pictures in site/futures-triangle/place, and `skin` draws the
surface of the rope and of the ring there, without Blender. For the page: 2048 1180 64 light, then pack, then skin.
"""
import sys
from kit import *
from kit import _exr
from mathutils import Matrix

out, w, h, samples = Path(sys.argv[1]), *map(int, sys.argv[2:5])
PLACE = Path(__file__).parent.parent / "futures-triangle/place"
job = sys.argv[5] if len(sys.argv) > 5 else "look"
out.mkdir(parents=True, exist_ok=True)

def grey(tiles, path):
    """Several tiles of numbers from 0 to 1 next to each other, as one picture. Grey, because colour loses detail."""
    from PIL import Image
    PLACE.mkdir(parents=True, exist_ok=True); a = np.concatenate(tiles, 1)
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(path, quality=90, method=6)

def skin(n=512):
    """The surface of one strand, and of old brass. Both repeat without a seam. Each one is a height and a shade."""
    from PIL import Image, ImageDraw, ImageFilter
    rnd = np.random.default_rng(5); y, x = np.mgrid[0:n, 0:n] / n
    def noise(fx, fy, seed):
        """Smooth noise that repeats, with fx by fy cells."""
        g = np.random.default_rng(seed).random((fy, fx)); u, v = x * fx, y * fy; i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
        a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b); at = lambda p, q: g[q % fy, p % fx]
        return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
    # Yarns run at an angle around the strand: 12 of them, and 6 further along after one tile.
    yarn = 12; lean = 6 / yarn; phase = (x - y * lean) * yarn + .5 * (noise(4, 7, 1) - .5) + .22 * (noise(9, 16, 2) - .5); inside = phase % 1 - .5; which = np.floor(phase) % yarn
    round_ = np.sqrt(np.clip(1 - (inside * 1.9) ** 2, 0, 1)); tone = rnd.random(yarn)[which.astype(int)]
    # Thousands of fibres on top, each one a little higher and lighter than what lies under it.
    k = 2; m = n * k; height, shade = Image.new("L", (m, m), 60), Image.new("L", (m, m), 120); dh, ds = ImageDraw.Draw(height), ImageDraw.Draw(shade)
    for i in range(11000):
        px, py = rnd.random(2) * m; long = rnd.gamma(4, 26) * k; turn = math.atan2(1, lean) + rnd.normal(.17, .10) * (1 if rnd.random() < .92 else -3); bend = rnd.normal(0, .0016)
        pts = []
        for j in range(9):
            pts.append((px, py)); px += math.cos(turn) * long / 8; py += math.sin(turn) * long / 8; turn += bend * long / 8
        h, c, w = int(60 + 150 * i / 11000 + rnd.normal(0, 18)), int(np.clip(rnd.normal(128, 50), 8, 250)), int(rnd.choice([2, 3, 4, 6]))
        for ox in (-m, 0, m):
            for oy in (-m, 0, m):
                q = [(a + ox, b + oy) for a, b in pts]
                if max(a for a, _ in q) < 0 or min(a for a, _ in q) > m or max(b for _, b in q) < 0 or min(b for _, b in q) > m: continue
                dh.line(q, fill=h, width=w); ds.line(q, fill=c, width=w)
    small = lambda i: np.asarray(i.resize((n, n), Image.LANCZOS), float) / 255
    fh, fs = small(height), small(shade)
    rope_h = .46 * round_ + .46 * fh + .08 * noise(5, 5, 3)
    rope_s = np.clip((.24 + .90 * fs) * (.56 + .44 * np.clip(round_ * 1.4, 0, 1)) * (.86 + .18 * tone) * (.86 + .28 * noise(3, 4, 8)), 0, 1)
    # Brass: soft dents from years of use, thin scratches, and dark spots where nobody touches it.
    dents = sum(noise(f, f, 20 + f) * a for f, a in ((7, .5), (15, .3), (34, .2))); mark = Image.new("L", (m, m), 0); d = ImageDraw.Draw(mark)
    for i in range(900):
        px, py = rnd.random(2) * m; long = rnd.gamma(1.6, 40) * k; turn = rnd.normal(0, .5) if rnd.random() < .6 else rnd.uniform(0, math.pi); c = int(rnd.uniform(40, 220))
        for ox in (-m, 0, m):
            for oy in (-m, 0, m): d.line([(px + ox, py + oy), (px + ox + math.cos(turn) * long, py + oy + math.sin(turn) * long)], fill=c, width=1)
    cut = small(mark); spots = sum(noise(f, f, 50 + f) * a for f, a in ((5, .45), (11, .3), (27, .15), (70, .10)))
    grey([rope_h, rope_s, np.clip(.25 + .6 * dents - .35 * cut, 0, 1), np.clip((spots - .36) * 3.2 + .25 * cut, 0, 1)], PLACE / "skin.webp")

def pack_all():
    from PIL import Image
    sky_, sun_ = linear(out / "sky.exr"), linear(out / "sun.exr"); room, where = np.load(out / "room.npy"), np.load(out / "where.npy")
    white = {k: pack({k: a}, PLACE, "table", quality=84)["white"] for k, a in (("sky", sky_), ("sun", sun_))}
    # The room, sharper and softer: one picture for each roughness of a surface, and the last one for a surface without shine.
    H, W = 128, 256; a = room.reshape(H, 2, W, 2, 3).mean((1, 3)); c = room.reshape(64, 4, 128, 4, 3).mean((1, 3))
    def ways(h, w):
        t, p = np.meshgrid((np.arange(h) + .5) / h * math.pi, (np.arange(w) + .5) / w * math.tau, indexing="ij")
        return np.stack([np.sin(t) * np.cos(p), np.sin(t) * np.sin(p), np.cos(t)], -1).reshape(-1, 3), np.sin(t).reshape(-1)
    src, area = ways(64, 128); dst, _ = ways(32, 64); dot = np.clip(dst @ src.T, 0, 1); levels = [a]
    for r in (.2, .4, .6, .8, None):
        if r is None: k = dot
        else:
            # Seen from the way it mirrors, the half way h has n.h = sqrt((1 + n.l) / 2).
            q = (1 + dst @ src.T) / 2; al = r ** 4; k = al / (q * (al - 1) + 1) ** 2 * dot
        k = k * area; v = (k @ c.reshape(-1, 3)) / k.sum(1, keepdims=True)
        levels.append(np.stack([np.asarray(Image.fromarray(v.reshape(32, 64, 3)[..., i].astype(np.float32)).resize((W, H), Image.BICUBIC)) for i in range(3)], -1))
    white |= {"room": pack({"room": np.concatenate(levels)}, PLACE, "table", quality=88, white=float(np.percentile(a, 99.9)))["white"]}
    g = where.mean(-1); g = g / np.percentile(g, 95); Image.fromarray((np.clip(g, 0, 1) * 255).astype(np.uint8)).save(PLACE / "table-where.webp", quality=88, method=6)
    (PLACE / "light.json").write_text(json.dumps(white, indent=2) + "\n"); print(white)

if job == "skin": skin(); sys.exit()
if job == "pack": pack_all(); sys.exit()
s = start(w, h, samples, exposure=.0)
sky("old_room", "2k", .4, turn=math.radians(100))

# The top. Metres, with the ring in the middle at 0, 0. The future is at +y, away from us and closer to the window.
top = ground(lambda x, y: 0 * x, x=(-1.6, 1.6), y=(-1.2, 1.5), steps=(2, 2), material=surface("weathered_planks", "4k", .95, bump=.6, tint=(.62, .575, .55), turn=math.radians(82)), name="top")

# The window: the sun comes through panes that we never see. It lights the middle, and leaves the left in the shade for the words.
SUN = Vector((-.66, .78, .70)).normalized()
sun = light("SUN", SUN * 5, 14, (1, .79, .54), look=(0, 0, 0), radius=math.radians(1.0))
def window(far=3.0):
    black = plain("bar", (0, 0, 0), 1); u = SUN.cross(Vector((0, 0, 1))).normalized(); v = u.cross(SUN).normalized()
    for a, b, wide, high in [(-.17, 0, .04, 6), (.25, 0, .04, 6), (0, -.30, 6, .03), (0, .20, 6, .03), (2.62, 0, 4, 6), (-2.44, 0, 4, 6), (0, 2.48, 6, 4), (0, -2.56, 6, 4)]:
        bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; o.data.materials.append(black)
        o.matrix_world = Matrix.Translation(SUN * far + u * a + v * b) @ Matrix(((*u, 0), (*v, 0), (*SUN, 0), (0, 0, 0, 1))).transposed() @ Matrix.Diagonal((wide, high, 1, 1))
        o.visible_camera = o.visible_diffuse = o.visible_glossy = False
window()
# A roof window, high up and out of sight. It fills the shadows with a cool light, and draws bright bars on the ring.
PANE = plain("pane", (.62, .78, 1), glow=5)
for k in range(3):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(.95 + .62 * k, 1.1 - .1 * k, 2.5)); o = bpy.context.object; o.scale = (.5, 1.1, 1); o.rotation_euler = (0, 0, .15); o.data.materials.append(PANE); o.visible_shadow = False

def put(name, x, y, turn=0, scale=1, z=0, part=None, tilt=(0, 0)):
    b = model(name, "2k", part); lo, hi = bounds(b); print(name, (hi - lo).round(3), flush=True)
    return place(b, (x, y, z - lo[2] * scale), turn, scale, tilt)
put("seadogs_compass", .335, .315, math.radians(200), 1.25)
put("wooden_lantern_01", -.66, .50, math.radians(25), .8)
put("dutch_ship_medium", .02, .98, math.radians(20), .02)

# One view for every screen: the ring is at 0.62 of the width, and a phone cuts out the part around it.
AT, LOOK, LENS, SHIFT, FSTOP = (0, -.80, 1.36), (0, .02, 0), 46, -.12, 1.0
cam = camera(AT, LOOK, lens=LENS, focus=(Vector(AT) - Vector((0, 0, .04))).length, fstop=FSTOP); cam.data.shift_x = SHIFT
if job == "look": shoot(out / "look.png")

# What the browser needs, so that the ropes stand in the same light as the table:
# the table twice (light of the room, light of the sun), the room as the ring sees it, and where the sun falls.
MAP = dict(x=(-1.0, .8), y=(-.8, .9))
if job == "light":
    shoot_lights(out, {"sky": ["sky", PANE], "sun": [sun]})
    s.cycles.samples = 128; s.render.resolution_x, s.render.resolution_y = 512, 256
    d = bpy.data.cameras.new("room"); d.type = "PANO"; d.panorama_type = "EQUIRECTANGULAR"; o = bpy.data.objects.new("room", d)
    o.location = (0, 0, .05); o.rotation_euler = (math.pi / 2, 0, 0); bpy.context.scene.collection.objects.link(o); s.camera = o
    np.save(out / "room.npy", _exr(out / "room.exr"))
    # The sun on a white sheet, just above the table.
    x, y = MAP["x"], MAP["y"]; s.render.resolution_x, s.render.resolution_y = int((x[1] - x[0]) * 240), int((y[1] - y[0]) * 240)
    top.data.materials[0] = plain("sheet", (1, 1, 1), 1); top.location.z = .02
    d = bpy.data.cameras.new("above"); d.type = "ORTHO"; d.ortho_scale = x[1] - x[0]; o = bpy.data.objects.new("above", d)
    o.location = ((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, 5); bpy.context.scene.collection.objects.link(o); s.camera = o
    s.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0; s.cycles.max_bounces = 0
    for c in bpy.data.objects:
        if c.instance_type == "COLLECTION": c.visible_camera = False
    np.save(out / "where.npy", _exr(out / "where.exr"))
