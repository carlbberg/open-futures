"""A bright sea floor with one toy-like thing on it. photo.py <car|garden> <out.png> <w> <h> <samples>"""
import sys
sys.path.insert(0,str(__import__("pathlib").Path(__file__).parent.parent))
from kit import *
import bmesh
WHAT,OUT,W,H,N=sys.argv[1],sys.argv[2],*map(int,sys.argv[3:6]); TALL=H>=W
start(W,H,N,look="AgX - Medium High Contrast"); s=bpy.context.scene; s.render.threads_mode='FIXED'; s.render.threads=2
s.view_settings.view_transform="Standard"; s.view_settings.look="None"
rnd=np.random.default_rng(4)
# soft light from a sunny surface
w=bpy.data.worlds.new("w"); s.world=w; w.use_nodes=True; n,l=w.node_tree.nodes,w.node_tree.links
co,sp,mr,rp=n.new("ShaderNodeTexCoord"),n.new("ShaderNodeSeparateXYZ"),n.new("ShaderNodeMapRange"),n.new("ShaderNodeValToRGB")
mr.inputs["From Min"].default_value=-1; l.new(co.outputs["Generated"],sp.inputs[0]); l.new(sp.outputs["Z"],mr.inputs["Value"]); l.new(mr.outputs[0],rp.inputs[0])
e=rp.color_ramp.elements; e[0].position,e[1].position=.3,.95; e[0].color=(.22,.34,.34,1); e[1].color=(1,1,.96,1); m=e.new(.55); m.color=(.30,.55,.62,1)
l.new(rp.outputs[0],n["Background"].inputs["Color"]); n["Background"].inputs["Strength"].default_value=.60
def caustic(at,look,power,angle):
    """A lamp that throws the moving net of light of shallow water on everything."""
    o=light("SPOT",at,power,(1,.95,.82),look=look,angle=angle,blend=.6,radius=.02); d=o.data; d.use_nodes=True; n,l=d.node_tree.nodes,d.node_tree.links
    em=n.get("Emission") or n.new("ShaderNodeEmission"); t=n.new("ShaderNodeTexCoord"); sx=n.new("ShaderNodeSeparateXYZ"); l.new(t.outputs["Normal"],sx.inputs[0])
    q=[]
    for a in "XY":
        k=n.new("ShaderNodeMath"); k.operation="DIVIDE"; l.new(sx.outputs[a],k.inputs[0]); l.new(sx.outputs["Z"],k.inputs[1]); q.append(k)
    c=n.new("ShaderNodeCombineXYZ"); l.new(q[0].outputs[0],c.inputs[0]); l.new(q[1].outputs[0],c.inputs[1])
    no=n.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=7; l.new(c.outputs[0],no.inputs["Vector"])
    mx=n.new("ShaderNodeVectorMath"); mx.operation="MULTIPLY_ADD"; l.new(no.outputs["Color"],mx.inputs[0]); mx.inputs[1].default_value=(.13,)*3; l.new(c.outputs[0],mx.inputs[2])
    v=n.new("ShaderNodeTexVoronoi"); v.feature="DISTANCE_TO_EDGE"; v.inputs["Scale"].default_value=17; l.new(mx.outputs[0],v.inputs["Vector"])
    r=n.new("ShaderNodeMapRange"); r.interpolation_type="SMOOTHERSTEP"; l.new(v.outputs["Distance"],r.inputs["Value"]); r.inputs["From Max"].default_value=.17; r.inputs["To Min"].default_value=2.1; r.inputs["To Max"].default_value=.82
    l.new(r.outputs[0],em.inputs["Strength"]); return o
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

def clean(b):
    for o in list(b.objects):
        if o.name.startswith("wdg"): b.objects.unlink(o)
    return b
def recolour(b,hue=.5,sat=1,val=1,mix=None):
    for m in {m for o in b.objects for m in o.data.materials if m}:
        n,l=m.node_tree.nodes,m.node_tree.links; p=next((x for x in n if x.type=="BSDF_PRINCIPLED"),None)
        if p is None:
            for g in [x for x in n if x.type=="GROUP" and "Base Color" in x.inputs]: p=g
        if p is None: print("no colour in",m.name,[x.type for x in n]); continue
        i=p.inputs["Base Color"]
        if not i.links: continue
        src=i.links[0].from_socket; h=n.new("ShaderNodeHueSaturation"); h.inputs["Hue"].default_value=hue; h.inputs["Saturation"].default_value=sat; h.inputs["Value"].default_value=val; l.new(src,h.inputs["Color"]); out=h.outputs[0]
        if mix:
            x=n.new("ShaderNodeMix"); x.data_type="RGBA"; x.blend_type="MULTIPLY"; x.inputs["Factor"].default_value=1; l.new(out,x.inputs["A"]); x.inputs["B"].default_value=(*mix,1); out=x.outputs["Result"]
        l.new(out,i)

from mathutils import Euler
def hang(name,at,size,rot,res="4k",val=1.0,sat=1.05):
    """A thing that drifts in open water. It turns around its own middle."""
    b=clean(model(name,res)) if name not in DONE else DONE[name]
    if name not in DONE: recolour(b,.5,sat,val)
    DONE[name]=b; lo,hi=bounds(b); k=size/(hi-lo).max(); mid=Vector((lo+hi)/2)*k; e=Euler(rot); m=mid.copy(); m.rotate(e); o=place(b,Vector(at)-m,0,k); o.rotation_euler=e; return o
DONE={}; glass=plain("bubble",(.85,1,1),.05); glass.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value=.28
def bubbles(x,y,z,n,seed,spread=.25):
    r=np.random.default_rng(seed)
    for i in range(n):
        q=r.uniform(.006,.022)*(1.4 if i%5==0 else 1); k=bmesh.new(); bmesh.ops.create_uvsphere(k,u_segments=32,v_segments=24,radius=q); me=bpy.data.meshes.new("b"); k.to_mesh(me); k.free(); me.materials.append(glass); me.shade_smooth(); o=bpy.data.objects.new("b",me); s.collection.objects.link(o); o.location=(x+r.normal(0,spread),y+r.normal(0,spread),z+r.uniform(0,2.2)*(1+i*.02))
DX=0 if TALL else 2.0
if WHAT=="systems":
    hang("plastic_monobloc_chair_01",(DX-.95,6.2,2.55),1.35,(.18,-.22,.55),val=1.25); hang("plastic_monobloc_chair_01",(DX+.55,8.0,3.05),1.35,(-.12,.30,-.35)); hang("plastic_monobloc_chair_01",(DX+1.9,10.2,2.2),1.35,(.3,.15,.9)); hang("plastic_monobloc_chair_01",(DX-2.3,11.5,3.5),1.35,(-.2,-.35,.2))
    hang("alarm_clock_01",(DX+.72,5.3,1.85),.92,(.10,.16,-.28),val=1.35); hang("medical_box",(DX-.55,5.1,1.18),.92,(.42,-.20,.50),val=1.6,sat=1.1)
    bubbles(DX+.9,5.6,2.3,16,2); bubbles(DX-1.3,6.6,1.0,14,3)
else:
    hang("marble_bust_01",(DX+.10,6.6,2.25),2.35,(.10,-.10,.42),val=1.08)
    hang("magnifying_glass_01",(DX-.72,4.75,1.95),1.15,(1.25,.55,.25),val=1.2)
    bubbles(DX+.5,5.8,2.9,16,5); bubbles(DX-1.2,6.2,1.6,10,6)
caustic((DX-2.4,1.5,12),(DX,6.5,2),8200,1.5); sun=light("SUN",(0,0,9),2.3,(1,.97,.9),radius=.03); sun.rotation_euler=Vector((.35,.50,-1)).to_track_quat("-Z","Y").to_euler(); light("AREA",(DX-3,1,2.5),90,(.75,.95,1),look=(DX,6,2),radius=3)
camera((0,-.4,2.1),(0,7,2.0) if not TALL else (0,7,1.75),lens=33 if TALL else 30)
from PIL import Image
raw=Path(OUT).with_suffix(".exr"); im=s.render.image_settings; im.file_format="OPEN_EXR"; im.color_depth="32"; s.render.filepath=str(raw)
with Clock(): bpy.ops.render.render(write_still=True)
c=linear(raw); far=np.minimum(shoot_depth(str(raw)+".d.exr"),90); np.savez_compressed(str(raw)+".npz",c=c.astype(np.float16),far=far.astype(np.float32))
