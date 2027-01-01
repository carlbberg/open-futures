import scene from "./place/place.json";
import glow from "./place/sea-glow.webp";
import lamp from "./place/sea-lamp.webp";
import map from "./place/sea-map.webp";
import moon from "./place/sea-moon.webp";
import room from "./place/sea-room.webp";
import shape from "./place/sea-shape.webp";
import sky from "./place/sea-sky.webp";
import type { Place } from "../shared/plate";
import { LIMIT, WIDE, type Scene } from "./sea";

export const SCENE: Scene = scene;
const f = (x: number | undefined): string => (x ?? 0).toFixed(5);
const [ax, ay, az] = scene.lamp;
const moonAt = scene.dark.moon;

/**
 * The night, put together from its layers. The lamp was rendered as if it shone in all directions at once, and the
 * beam is cut out of that here. So it can go anywhere, and each stone still has its own light and shadow.
 *
 * Numbers from the page: `beam` is where it meets the water (which way, how far) and how strong it is. `night` is how
 * much the eyes are used to the dark. `wish` is the small lamp of the visitor. `focus` is what somebody looks at.
 */
const glsl = `
uniform vec3 beam, wish; uniform float night, calm, fogs, dim; uniform vec2 focus;
const vec3 LAMP = vec3(${f(ax)},${f(ay)},${f(az)}); const vec3 EYE = vec3(0.,0.,${f(scene.eye)});
const float HALF = ${f(scene.half)}, ASPECT = ${f(scene.aspect)}, HORIZON = ${f(scene.horizon)}, NEAR = ${f(scene.near)}, FAR = ${f(scene.far)};
vec3 layer(sampler2D s, vec2 uv, vec2 gx, vec2 gy, float w){ vec3 l = textureGrad(s,uv,gx,gy).rgb; return l*l*w; }
vec3 ray(vec2 uv){ return vec3((uv.x-.5)*2.*HALF, 1., (HORIZON-uv.y)*2.*HALF/ASPECT); }
vec2 page(vec3 p){ vec3 d = p-EYE; return vec2(d.x/d.y/2./HALF+.5, HORIZON-d.z/d.y*ASPECT/2./HALF); }
float reach(float way, float far){
  float a = abs(way-beam.x)/${f(WIDE)}, b = abs(far-beam.y)/(7.+.22*beam.y);
  return exp(-pow(a,2.6)-b*b*b*b); }
/** Light in the air between the eye and what is behind it. It is brightest where we look along it. */
float shaft(vec3 from, vec3 d, float far){
  vec3 to = vec3(LAMP.xy+beam.y*vec2(cos(beam.x),sin(beam.x)),0.)-LAMP; float len = length(to); vec3 b = to/len, w = from-LAMP;
  float k = dot(d,b), e = dot(b,w), g = dot(d,w), q = max(1.-k*k,.004);
  float t = clamp((e-k*g)/q,0.,len*1.04); float s = clamp(dot(d,LAMP+b*t-from),0.,far); vec3 at = from+d*s; t = clamp(dot(at-LAMP,b),0.,len*1.04);
  float wide = .42+t*.078; float off = length(at-(LAMP+b*t))/wide;
  float here = exp(-off*off*1.9); if (here < .004) return 0.;
  float dust = .5+.95*fbm(vec2(at.x*.11+at.y*.05-T*.05,at.z*.16+at.y*.07+T*.018));
  float gone = smoothstep(1.1,.7,t/len);
  float ahead = 1.+1.6*pow(max(-k,0.),5.);
  return here/wide/sqrt(q)*dust*(.25+.75*gone)*ahead*smoothstep(-1.,2.5,far-s+wide*.5); }
float sparks(vec2 w, float k, float hard){ w *= k; return pow(noise(vec2(w.x*3.1-T*1.3,w.y*1.15+T*1.6))*noise(vec2(w.x*1.9+T,w.y*2.1-T*.9)),hard); }
float star(vec2 p, float cell, float much, float px){
  vec2 i = floor(p/cell), r = vec2(hash(i),hash(i+31.7)); float on = step(1.-much,hash(i+7.3)); vec2 o = (fract(p/cell)-(.15+.7*r))*cell/px;
  float size = .45+.75*pow(hash(i+3.1),6.), shake = 1.-.35*calm*noise(vec2(T*(1.2+r.x),r.y*90.)); return on*exp(-dot(o,o)/size)*(.25+pow(hash(i+11.9),5.)*2.4)*shake; }
vec3 more(vec3 none, vec2 uv, float nothing){
  vec3 form = textureLod(light[6],uv,0.).rgb; float near = form.r*form.r;
  vec2 gx = dFdx(at)*frame.zw, gy = dFdy(at)*frame.zw*vec2(1.,-1.), q = uv;
  vec3 v = ray(uv); vec3 m = textureLod(light[5],uv,0.).rgb; float open = 1.-form.b; float wet = v.z < -.0004 ? smoothstep(.3,.7,form.g) : 0.;
  float d = near > .002 ? NEAR/near : 1e4; vec2 W = vec2(0.); float dw = EYE.z/max(-v.z,1e-4);
  if (v.z < 0. && wet > 0.) { d = mix(d,dw,wet); W = v.xy*dw;
    float near_ = min(1.,34./dw);
    vec2 r = vec2(noise(vec2(W.x*.55+T*.35,W.y*.42-T*.6)),noise(vec2(W.x*.9-T*.4,W.y*.33+T*.75+9.)))-.5; vec2 to = uv+r*vec2(.0042,.0075)*near_*wet*calm;
    q = textureLod(light[6],to,0.).g > .9 ? to : uv; m = textureLod(light[5],q,0.).rgb; }
  float way = mix(${f(((scene.az[0] ?? 0) * Math.PI) / 180)},${f(((scene.az[1] ?? 0) * Math.PI) / 180)},m.r), far = m.g*FAR, limit = 1.-smoothstep(${f(LIMIT + 0.012)},${f(LIMIT + 0.045)},uv.x);
  float glint = 1.; if (wet > 0.) { float n = noise(vec2(W.x*1.7+T*.8,W.y*.75-T*1.1))*noise(vec2(W.x*.7-T*.5,W.y*1.2+T*.7+4.)); glint = mix(1.,.55+n*1.8,wet*calm); }
  vec3 c = layer(light[0],q,gx,gy,${f(scene.white.lamp)})*reach(way,far)*smoothstep(9.,15.,far)*limit*beam.z*dim*8.*pow(max(far,14.)/42.,.34);
  c += layer(light[1],q,gx,gy,${f(scene.white.room)})*(.012+beam.z*1.1)*glint;
  c += layer(light[2],q,gx,gy,${f(scene.white.sky)})*mix(.66,.95,night)*vec3(.92,1.,1.1);
  c += layer(light[3],q,gx,gy,${f(scene.white.moon)})*mix(.02,1.,night*night)*mix(1.,.42*glint,wet);
  float look = focus.y*exp(-pow((uv.x-focus.x)/.034,4.));
  c += layer(light[4],q,gx,gy,${f(scene.white.glow)})*night*(2.7+1.3*look)*glint*(1.-.08*calm*noise(vec2(T*3.,1.)));
  // Air: far things fade into the night a little.
  vec3 haze = vec3(.0105,.0175,.028)*mix(.5,1.2,night);
  c = mix(c,haze,(1.-exp(-d*.0021))*.85*form.b);
  float low = exp(-pow((uv.y-HORIZON+.012)/.03,2.)); if (low > .01) c += haze*low*(.35+.9*fbm(vec2(uv.x*7.+T*.006,uv.y*26.)))*mix(smoothstep(30.,160.,d),1.,open)*fogs;
  if (open > .01) {
    vec2 p = vec2((uv.x-.5)*ASPECT,uv.y); float px = frame.w/size.y*1.05, up = smoothstep(HORIZON-.02,HORIZON-.34,uv.y); vec2 l = mat2(.86,.51,-.51,.86)*(p-vec2(.42,.12));
    float band = exp(-l.y*l.y*26.)*(.35+.95*fbm(l*vec2(4.,7.)+3.)), lane = smoothstep(.42,.72,fbm(l*vec2(5.,15.)+11.))*exp(-l.y*l.y*120.);
    float s = star(p,.034,.32,px)+star(p+9.,.017,.22+.35*band,px*.8)*.65+star(p+17.,.009,.05+.5*band*night,px*.62)*.4*night;
    vec3 tone = mix(vec3(1.,.84,.70),vec3(.74,.86,1.),hash(floor(p/.034)+2.)); c += open*s*tone*up*mix(.055,.30,night); c += open*vec3(.030,.036,.052)*band*(1.-.75*lane)*up*night; }
  // The glow of the Moon in the mist.
  vec2 mo = (uv-vec2(${f(moonAt.x)},${f((moonAt.top + moonAt.foot) / 2)}))*vec2(ASPECT,1.); float md = length(mo); c += vec3(.62,.72,.95)*(.016/(1.+md*md*90.)+.05*exp(-md*9.))*mix(.03,1.,night*night)*(wet > 0. ? .25 : 1.);
  vec3 dir = normalize(v); float ds = d*length(v); vec3 warm = vec3(1.,.83,.60);
  if (beam.z > .001) {
    float air = shaft(EYE,dir,ds); c += warm*air*.2*beam.z*(.35+.65*dim);
    if (wet > 0.) {
      float w0 = atan(W.y-LAMP.y,W.x-LAMP.x), r0 = distance(W,LAMP.xy), pool = reach(w0,r0)*limit*wet*pow(40./max(r0,14.),1.1);
      vec2 rough = vec2(W.x*.9+T*.5,W.y*.45-T*.7); bool lit = pool > .004; float n = lit ? fbm(rough) : .25+.5*noise(rough), spark = 0.;
      if (lit) spark = sparks(W,1.,3.6)*smoothstep(16.,60.,dw)*min(1.,70./dw)+sparks(W+7.,2.3,5.5)*1.9*smoothstep(8.,22.,dw)*(1.-smoothstep(38.,80.,dw))+sparks(W+3.,5.,7.)*3.*(1.-smoothstep(14.,34.,dw));
      spark *= .1+3.*n*n;
      c += pool*beam.z*dim*(vec3(.034,.066,.070)*(.3+1.6*n*n)+warm*spark*.9);
      vec3 up = normalize(vec3(dir.x+(n-.5)*.10*calm,dir.y,-dir.z+(n-.5)*.09)); c += warm*shaft(vec3(W,0.),up,400.)*.03*beam.z*(.35+.65*dim)*wet; }
    // The lamp itself, seen through wet air. It flares when it turns to us.
    vec2 g = (uv-page(LAMP))*vec2(ASPECT,1.); float gd = length(g); vec3 b = normalize(vec3(LAMP.xy+beam.y*vec2(cos(beam.x),sin(beam.x)),0.)-LAMP);
    float us = pow(max(dot(b,normalize(EYE-LAMP)),0.),3.); c += warm*(.0011/(gd*gd+.00045)*(.12+.88*us)+.10*exp(-gd*16.)+.010*exp(-gd*4.))*beam.z; }
  if (wish.z > 0.) { vec2 w = (uv-page(vec3(wish.xy,.55)))*vec2(ASPECT,1.); float r = length(w), size = clamp(26./wish.y,.35,1.5);
    c += vec3(1.,.52,.20)*wish.z*(.00012*size*size/(r*r+.0000042)+.085*exp(-r*30./size)); vec2 u = vec2(w.x,uv.y-page(vec3(wish.xy,0.)).y);
    if (wet > 0. && u.y > 0.) c += vec3(1.,.50,.18)*wish.z*.9*exp(-pow(u.x/(.005*size),2.)-u.y*16./size)*(.3+1.4*noise(vec2(uv.x*70.,uv.y*240.-T*1.6*calm))); }
  vec2 e = (uv-vec2(frame.x,frame.y))/frame.zw; return c*(1.-.35*smoothstep(.35,.95,length(e*vec2(1.,.9))*1.25)); }
`;

/** The layers, in the order that the shader expects them. */
export const PLACE: Place = {
  lights: [lamp, room, sky, moon, glow, map, shape],
  aspect: scene.aspect,
  white: 1,
  glsl,
};
/** None of them goes on the page as it is. The shader puts them together. */
export const WEIGHTS = [0, 0, 0, 0, 0, 0, 0];
