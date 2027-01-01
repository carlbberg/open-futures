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

bedf=lambda x,y:.22*np.sin(x*.42+1)*np.cos(y*.30)+.030*np.sin(y*5.5+1.3*np.sin(x*.8)+.5*np.sin(x*2.1+y))*(.6+.4*np.sin(x*.4+y*.2))+.010*np.maximum(y-12,0)**1.6
ground(bedf,(-50,50),(-3,95),(1000,1100),surface("coast_sand_01","4k",3.0,bump=.9,tint=(1.0,.97,.90)))
bed=lambda x,y:float(bedf(np.array(float(x)),np.array(float(y))))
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
def put(b,x,y,size,turn=0,axis=None,sink=0,tilt=(0,0)):
    lo,hi=bounds(b); d=hi-lo; k=size/(d.max() if axis is None else d[axis]); place(b,(x,y,bed(x,y)-lo[2]*k-sink),turn,k,tilt); return k,hi[2]*k
if WHAT=="car":
    X,Y=(.15,7.9) if TALL else (2.5,8.4)
    b=model("covered_car","4k"); cloth=b.objects["covered_car"]; m=cloth.data.materials[0].copy(); cloth.data.materials[0]=m
    solo=bpy.data.collections.new("cloth"); solo.objects.link(cloth); recolour(solo,.5,.15,5.6,(.80,.085,.055))
    lo,hi=bounds(b); place(b,(X,Y,bed(X,Y)-lo[2]-.05),(.62 if TALL else .70),1.0,(.01,.02))
    c=clean(model("metal_tool_chest","4k")); put(c,X-1.55,Y-2.35,.95,.38,0)
    t=model("old_tyre","2k"); lo,hi=bounds(t); place(t,(X+1.50,Y-2.2,bed(X+1.50,Y-2.2)+.07),.4,1.05,(1.50,.05)); place(t,(X+1.57,Y-2.12,bed(X+1.57,Y-2.12)+.235),1.2,1.05,(1.53,-.03))
    w=model("adjustable_wrench","4k"); place(w,(X-.25,Y-3.35,bed(X-.25,Y-3.35)+.06),1.0,2.6,(1.5,.15)); w=model("combination_wrench","2k"); put(w,X+.55,Y-3.2,.55,2.2,None,-.01)
else:
    X,Y=(0,7.3) if TALL else (2.1,7.5)
    F=lambda n,ps:[model(n,"2k",p) for p in ps]
    gaz=F("flower_gazania",["flower_gazania_%s_LOD0"%k for k in "abcdefgh"]); per=F("periwinkle_plant",["periwinkle_plant_0%d_LOD0"%k for k in(1,2,3,4)]); urs=F("flower_ursinia",["flower_ursinia_%s_LOD0"%k for k in "abc"]); dan=F("dandelion_01",["dandelion_01_%s_LOD0"%k for k in "abc"]); emp=F("flower_empodium",["flower_empodium_%s_LOD0"%k for k in "abc"]); fer=F("fern_02",["fern_02_a","fern_02_d"]); did=F("didelta_spinosa",["didelta_spinosa_small_LOD0"]); ant=F("anthurium_botany_01",["anthurium_botany_04_d","anthurium_botany_05_e"])
    for q in(gaz,per,urs,emp,dan): 
        for b in q[:1]: recolour(b,.5,1.25,1.5)
    recolour(did[0],.5,1.1,1.35); recolour(ant[0],.5,1.1,1.6); recolour(fer[0],.5,1.1,1.7)
    b=model("planter_box_02","4k"); recolour(b,.5,1.15,1.55); lo,hi=bounds(b); K=1.9; soil=surface("brown_mud_02","1k",.8)
    def planter(x,y,turn,plants,seed):
        r=np.random.default_rng(seed); place(b,(x,y,bed(x,y)-lo[2]*K-.03),turn,K); top=bed(x,y)+(hi[2]-lo[2])*K-.13
        o=ground(lambda a,c:.03*np.sin(a*9)*np.cos(c*11),(-.56*K,.56*K),(-.17*K,.17*K),(40,20),soil,"soil"); o.location=(x,y,top); o.rotation_euler=(0,0,turn)
        for (boxes,n,sz,back) in plants:
            for i in range(n):
                u=-.52*K+1.04*K*(i+.5)/n+r.normal(0,.05); v=(back+r.normal(0,.06))*.15*K; px,py=x+u*math.cos(turn)-v*math.sin(turn),y+u*math.sin(turn)+v*math.cos(turn); q=boxes[i%len(boxes)]; place(q,(px,py,top-.02),r.uniform(0,6),sz*r.uniform(.82,1.18),tuple(r.normal(0,.07,2)))
    planter(X-1.05,Y+.55,.16,[(per,9,3.0,.7),(gaz,11,2.5,-.3),(dan,6,3.0,-.95)],1)
    planter(X+1.30,Y+.15,-.12,[(did,4,.95,.7),(urs,8,3.4,.1),(gaz,9,2.3,-.7)],2)
    planter(X+.1,Y+2.5,.05,[(per,9,3.6,0),(did,4,1.2,.5),(gaz,8,2.8,-.6)],3)
    w=model("watering_can_metal_01","4k"); put(w,X+.35,Y-1.55,1.05,2.2)
    c=model("wicker_basket_01","2k"); k,h=put(c,X-1.65,Y-1.25,.95,.4); 
    for i in range(7): a=i*.9; place([*ant,*dan][i%5],(X-1.65+.2*math.cos(a),Y-1.25+.15*math.sin(a),bed(X-1.65,Y-1.25)+.10),a,1.5 if i%5<2 else 2.6)
    sp=model("rusted_spade_01","4k"); lo2,hi2=bounds(sp); place(sp,(X+2.15,Y-.85,bed(X+2.15,Y-.85)-lo2[2]*1.5-.3),.5,1.5,(-.10,.12))
    scatter(gaz+dan,[(x,y,bed(x,y)-.02) for x,y in zip(X+rnd.normal(0,2.6,34),rnd.uniform(Y-.4,Y+4.5,34)) if abs(x-X)>1.0 or y>Y+3.2],5,(2.2,3.2))
rocks=[model("namaqualand_boulder_02","4k"),model("boulder_01","4k")]; old(rocks,coat=(.26,.33,.16),much=.35,dust=.5,fine=1.2)
for r in rocks: recolour(r,.5,1.0,1.35)
for x,y,z in((-4.4,13.5,1.9),(5.2,14.5,2.2),(-7.5,17,3),(9,19,3.4),(1.4,22,2.6),(-3.0,25,3.4),(13,27,4),(-14,27,4.6),(5,31,4.5),(-9,34,5.5)): place(rocks[rnd.integers(2)],(X*.6+x,y,bed(x,y)-.3*z),rnd.uniform(0,6),z)
fans=[fan(f"fan{i}",c,i,1.0) for i,c in enumerate(((.78,.10,.20),(.95,.38,.06),(.52,.20,.62),(.90,.58,.10)))]
for i,(x,y,z) in enumerate(((-3.6,12.2,2.2),(-4.9,12.9,2.9),(4.3,13.1,2.4),(5.6,13.4,3.1),(-2.6,14.2,1.7),(3.0,14.8,1.9),(-6.9,15.6,3.4),(7.9,16.4,3.5),(.4,17.5,2.5),(-1.6,18.6,2.8),(2.4,20,3))): place(fans[i%4],(X*.7+x,y,bed(X*.7+x,y)-.05),rnd.uniform(-.5,.5),z)
ws=[weed(f"weed{i}",30,1.1,(.20,.40,.07),i) for i in range(3)]
scatter(ws,[(x,y,bed(x,y)) for x,y in zip(rnd.normal(0,11,330),rnd.uniform(11.5,34,330)) if abs(x-X)>1.8 or y>15],3,(.5,1.25))
sh=model("lambis_shell","2k"); put(sh,X+1.05,Y-(3.5 if WHAT=="car" else 2.35),.30,1.0,None,.01)
caustic((X-3.2,Y-2.5,15),(X,Y+1.6,0),15500,1.75); sun=light("SUN",(0,0,9),1.9,(1,.95,.84),radius=.02); sun.rotation_euler=Vector((.40,.34,-1)).to_track_quat("-Z","Y").to_euler()
if TALL: camera((0,-.9,2.3),(0,7.9,.95),lens=35) if WHAT=="car" else camera((0,-.7,2.35),(0,7.4,1.15),lens=33)
else: camera((0,-.9,2.0),(0,8,1.25),lens=29) if WHAT=="car" else camera((0,-.6,2.1),(0,7.4,1.25),lens=30)
from PIL import Image
raw=Path(OUT).with_suffix(".exr"); im=s.render.image_settings; im.file_format="OPEN_EXR"; im.color_depth="32"; s.render.filepath=str(raw)
with Clock(): bpy.ops.render.render(write_still=True)
c=linear(raw); far=np.minimum(shoot_depth(str(raw)+".d.exr"),90); np.savez_compressed(str(raw)+".npz",c=c.astype(np.float16),far=far.astype(np.float32))
