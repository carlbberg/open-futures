/** The code for the graphics card. Everything is in linear light until the last line of each picture. */
import { WHERE } from "./view";

export const PATH = 52;
/** The part of the table that the shadows are worked out for: left, right, near, far. */
export const SHADE = [-0.8, 0.6, -0.48, 0.62] as const;
const f = (n: number): string => n.toFixed(5);
const box = ([a, b, c, d]: readonly [number, number, number, number]): string =>
  `vec4(${f(a)},${f(c)},${f(b - a)},${f(d - c)})`;

const LIGHT = `
uniform sampler2D room, where; uniform highp sampler2DShadow shade; uniform vec3 sunway, sunlight, whites, eye;
const vec4 WHERE = ${box(WHERE)}, SHADE = ${box(SHADE)};
/** The room as it looks in a surface of this roughness. Over 0.9 it is what falls on a surface without shine. */
vec3 roomAt(vec3 d, float rough){
  vec2 q = vec2(.5+atan(d.x,d.y)/6.2831853, clamp(acos(clamp(d.z,-1.,1.))/3.14159265,.006,.994));
  float l = clamp(rough*5.,0.,5.), i = min(floor(l),4.);
  vec3 a = textureLod(room, vec2(q.x,(q.y+i)/6.),0.).rgb, b = textureLod(room, vec2(q.x,(q.y+i+1.)/6.),0.).rgb;
  return mix(a*a,b*b,l-i)*whites.z;
}
/** How much of the sun gets to a point: through the window, and past the ropes. */
float sunAt(vec3 p, float lift){
  vec2 s = sunway.xy/sunway.z, w = p.xy-s*(p.z-.02), q = (p.xy-s*p.z-SHADE.xy)/SHADE.zw;
  float win = texture(where, vec2((w.x-WHERE.x)/WHERE.z, 1.-(w.y-WHERE.y)/WHERE.w)).r;
  if (q.x<0.||q.y<0.||q.x>1.||q.y>1.) return win;
  float z = 1.-(p.z+lift)/.2; vec2 e = vec2(.0008)/SHADE.zw;
  return win*.25*(texture(shade,vec3(q+e*vec2(.4,1.),z))+texture(shade,vec3(q+e*vec2(-1.,.4),z))+texture(shade,vec3(q+e*vec2(1.,-.4),z))+texture(shade,vec3(q+e*vec2(-.4,-1.),z)));
}`;

const TONE = `
uniform float exposure;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
/** AgX, as in site/shared/plate.ts. After Benjamin Wrensch, https://iolite-engine.com/blog_posts/minimal_agx_implementation */
vec3 agx(vec3 c){
  c = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c*exposure,0.);
  c = clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);
  vec3 a = c*c, b = a*a; c = 15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
  float l = dot(c,vec3(.2126,.7152,.0722)); c = l+1.12*(pow(max(c,0.),vec3(1.22))-l);
  c = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
  return clamp(c,0.,1.);
}`;

/** Where the middle of a rope runs, and the three strands around it. */
const ROPE = `
uniform vec4 path[${String(PATH)}]; uniform vec2 side[${String(PATH)}];
const float OFF = .0084, THICK = .0092, TURN = 6.2831853/.112;
struct At { vec3 c, t, s, n; float arc; };
At along(float t){
  float x = t*float(${String(PATH - 1)}); int i = min(int(x), ${String(PATH - 2)}); float u = x-float(i);
  vec4 a = path[max(i-1,0)], b = path[i], c = path[i+1], d = path[min(i+2,${String(PATH - 1)})];
  vec4 p = .5*(2.*b+(c-a)*u+(2.*a-5.*b+4.*c-d)*u*u+(3.*b-a-3.*c+d)*u*u*u);
  vec3 g = .5*((c-a)+2.*(2.*a-5.*b+4.*c-d)*u+3.*(3.*b-a-3.*c+d)*u*u).xyz;
  At r; r.c = p.xyz; r.arc = p.w; r.t = normalize(g); vec3 s = vec3(mix(side[i],side[i+1],u),0.);
  r.s = normalize(s-r.t*dot(s,r.t)); r.n = cross(r.t,r.s); return r;
}
struct Skin { vec3 p, n, t, b; vec2 uv; float outer; };
/** A point on strand k, at the angle a around it. */
Skin strand(float t, float k, float a){
  At r = along(t); float w = r.arc*TURN+k*2.0943951; vec3 d = cos(w)*r.s+sin(w)*r.n, e = -sin(w)*r.s+cos(w)*r.n;
  Skin o; o.t = normalize(r.t+OFF*TURN*e); o.b = cross(o.t,d); float end = smoothstep(0.,.0035,t);
  o.n = normalize(cos(a)*d*1.06+sin(a)*o.b); o.p = r.c+(OFF*d+THICK*(cos(a)*d*.96+sin(a)*o.b*1.06))*mix(.0,1.,sqrt(end));
  o.uv = vec2(-a/6.2831853, r.arc*1.106/.055); o.outer = cos(a); return o;
}`;

const TOP = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
/** Seen by the eye, or by the sun, which makes the shadows. */
const OUT = `
uniform mat4 view; uniform float bySun; uniform vec3 sunray;
vec4 seen(vec3 p){
  if (bySun < .5) return view*vec4(p,1.);
  vec2 q = (p.xy-sunray.xy/sunray.z*p.z-vec2(${f(SHADE[0])},${f(SHADE[2])}))/vec2(${f(SHADE[1] - SHADE[0])},${f(SHADE[3] - SHADE[2])});
  return vec4(q*2.-1., 1.-2.*p.z/.2, 1.);
}`;

export const NOTHING = `${TOP}void main(){}`;

export const ROPE_V = `${TOP}${ROPE}${OUT}
layout(location=0) in vec2 at; out vec3 P, N, B, D; out vec2 uv; out float outer;
void main(){ Skin s = strand(at.x, float(gl_InstanceID), at.y*6.2831853);
  P = s.p; N = s.n; B = s.b; D = s.t; uv = s.uv; outer = s.outer; gl_Position = seen(s.p); }`;

export const ROPE_F = `${TOP}${LIGHT}${TONE}
in vec3 P, N, B, D; in vec2 uv; in float outer; out vec4 color; uniform sampler2D skin;
void main(){
  vec4 s = texture(skin, uv, -.8), f = texture(skin, uv*vec2(2.,3.)+.23, -.6); vec2 g = (s.xy*2.-1.)*1.7+(f.xy*2.-1.)*.9;
  vec3 n = normalize(N), t = normalize(D), u = -normalize(cross(t,n));
  vec3 v = normalize(eye-P), m = normalize(n-u*g.x-t*g.y);
  float worn = texture(skin, uv*vec2(1.,.13)+.37).a, own = clamp(s.b*(.62+.62*f.b),0.,1.15), wet = own*own*(.6+.4*own);
  vec3 base = mix(vec3(.120,.060,.024), vec3(.80,.585,.335), wet)*mix(.66,1.14,worn);
  float deep = mix(.10,1.,smoothstep(-.35,.72,outer)), low = mix(.30,1.,smoothstep(-.9,.35,n.z+max(0.,P.z-.018)*9.));
  float sun = sunAt(P+n*.0008,.0022);
  float l = max(0.,(dot(m,sunway)+.18)/1.18);
  vec3 c = base*(roomAt(m,1.)*deep*low + sunlight/3.14159*l*sun*mix(.45,1.,deep));
  // Light goes along the fibres, as on hair, and through the loose ones at the edge.
  vec3 h = normalize(v+sunway); float along_ = dot(normalize(t+.35*u),h);
  c += sunlight*sun*l*deep*pow(max(0.,1.-along_*along_),36.)*.030*f.b;
  float rim = pow(1.-max(0.,dot(n,v)),3.); c += base*rim*(sunlight*sun*.10+roomAt(-v,.8)*.5)*low;
  color = vec4(agx(c),1.);
}`;

/** The ring, and the thin line that holds each eye together. A plain shape with its own place. */
export const THING_V = `${TOP}${OUT}
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 q; layout(location=3) in vec3 d;
uniform vec4 stand; uniform vec3 mid; out vec3 P, N, D; out vec2 uv;
vec3 turn(vec3 v){ return vec3(stand.x*v.x-stand.y*v.y, stand.y*v.x+stand.x*v.y, v.z); }
void main(){ P = turn(p)+mid; N = turn(n); D = turn(d); uv = q; gl_Position = seen(P); }`;

export const RING_F = `${TOP}${LIGHT}${TONE}
in vec3 P, N, D; in vec2 uv; out vec4 color; uniform sampler2D skin; uniform vec3 mid; uniform vec2 eyes[3];
float ggx(float nh, float a){ float q = nh*nh*(a*a-1.)+1.; return a*a/(3.14159*q*q); }
void main(){
  vec4 s = texture(skin, uv), s2 = texture(skin, uv*vec2(2.,3.)+.31); vec3 n = normalize(N), t = normalize(D), b = cross(n,t), v = normalize(eye-P);
  vec2 g = (s.xy*2.-1.)*.30+(s2.xy*2.-1.)*.10; vec3 m = normalize(n-t*g.x-b*g.y);
  // The ropes polish the inside. Elsewhere it has gone dark.
  vec2 r = P.xy-mid.xy; float inside = smoothstep(.2,-.8,dot(n.xy,normalize(r)));
  float old = clamp(s.b*.95+.12-inside*.42+(s2.b-.5)*.25,0.,1.); old = smoothstep(.30,.95,old);
  float rough = mix(.20,.52,old)+.10*s2.a; vec3 f0 = mix(vec3(.90,.62,.27),vec3(.30,.17,.075),old);
  float near = 0.; for (int i=0;i<3;i++) { float a = dot(normalize(r),eyes[i]); near = max(near,smoothstep(.90,.992,a)); }
  vec3 w = reflect(-v,m); float nv = max(.001,dot(m,v)), fr = pow(1.-nv,5.);
  vec3 spec = f0+(max(vec3(1.-rough),f0)-f0)*fr;
  float open_ = mix(1.,.32,near)*mix(.55,1.,smoothstep(-.9,.3,n.z));
  vec3 c = roomAt(w,rough)*spec*open_;
  float sun = sunAt(P+n*.0008,.002), nl = max(0.,dot(m,sunway)); vec3 h = normalize(v+sunway); float a = max(.05,rough*rough);
  float k = a*.5, vis = 1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);
  c += sunlight*sun*nl*spec*min(ggx(max(0.,dot(m,h)),a)*vis,30.);
  c += mix(vec3(.02,.012,.005),vec3(.085,.050,.022),old)*(roomAt(m,1.)*open_+sunlight/3.14159*nl*sun);
  color = vec4(agx(c),1.);
}`;

export const CORD_F = `${TOP}${LIGHT}${TONE}
in vec3 P, N, D; in vec2 uv; out vec4 color; uniform sampler2D skin; uniform vec3 dye;
void main(){
  vec4 s = texture(skin, uv); vec3 n = normalize(N), t = normalize(D), b = cross(t,n), m = normalize(n-(b*(s.x*2.-1.)+t*(s.y*2.-1.))*1.2), v = normalize(eye-P);
  float sun = sunAt(P+n*.0006,.0016), low = mix(.22,1.,smoothstep(-.6,.5,n.z)); vec3 base = mix(dye,vec3(dot(dye,vec3(.33))),.12)*(.25+.95*s.b*s.b);
  vec3 c = base*(roomAt(m,1.)*low+sunlight/3.14159*max(0.,dot(m,sunway))*sun)+roomAt(reflect(-v,m),.55)*.03*low;
  color = vec4(agx(c),1.);
}`;

/** Loose fibres. A hair is thinner than a point of the screen, so it gets lighter and not wider. */
export const HAIR_V = `${TOP}${ROPE}${OUT}
layout(location=0) in vec2 at; layout(location=1) in vec4 root; layout(location=2) in vec4 grow;
uniform vec2 size; out vec3 P, N; out float thin, tone;
void main(){
  Skin s = strand(root.x, root.y, root.z); float l = root.w, x = at.x;
  vec3 g = normalize(s.n*(.30+.5*grow.x)+s.t*grow.y+s.b*grow.z), c = normalize(cross(g,s.t+s.n*.3))*grow.w;
  vec3 p = s.p+g*l*x+c*l*x*x-vec3(0.,0.,l*.25*x*x); p.z = max(p.z,.0006);
  vec3 q = p+(g+2.*c*x)*.001; vec4 a = view*vec4(p,1.), b = view*vec4(q,1.);
  vec2 d = normalize((b.xy/b.w-a.xy/a.w)*size+1e-5); float px = .00021*(1.-.6*x)*size.y*1.9/a.w, wide = max(px,1.1);
  thin = min(1.,px/wide)*(1.-x*x*.6); a.xy += vec2(-d.y,d.x)*at.y*wide/size*a.w; P = p; N = s.n; tone = fract(root.w*7919.); gl_Position = a;
}`;
export const HAIR_F = `${TOP}${LIGHT}${TONE}
in vec3 P, N; in float thin, tone; out vec4 color;
void main(){
  vec3 base = mix(vec3(.34,.21,.10),vec3(.86,.66,.40),tone); float sun = sunAt(P,.003);
  vec3 c = base*(roomAt(normalize(N+vec3(0.,0.,.6)),1.)+sunlight/3.14159*sun*.62); float a = thin; color = vec4(agx(c)*a,a);
}`;

/** How much of the room a rope hides from the table. A round thing of thickness r at a height z hides r z / (d² + z²). */
export const HIDE_V = `${TOP}${ROPE}
layout(location=0) in vec2 at; out vec3 q; uniform float kind; uniform vec3 mid;
void main(){ vec2 p;
  if (kind < .5) { At r = along(at.x); q = vec3(at.y*.115, r.c.z, 0.); p = r.c.xy+normalize(r.s.xy)*at.y*.115; }
  else { q = vec3((at*vec2(2.,1.)-vec2(1.,0.))*.2, 1.); p = mid.xy+q.xy; }
  gl_Position = vec4((p-vec2(${f(SHADE[0])},${f(SHADE[2])}))/vec2(${f(SHADE[1] - SHADE[0])},${f(SHADE[3] - SHADE[2])})*2.-1.,0.,1.); }`;
export const HIDE_F = `${TOP}in vec3 q; out vec4 color; uniform vec3 mid; uniform float ring;
void main(){ float e = .115, r = q.z > .5 ? .0115 : .0176, z = q.z > .5 ? mid.z : max(q.y,.0176), d = q.z > .5 ? length(q.xy)-ring : q.x;
  float o = r*z/(d*d+z*z); o *= smoothstep(e,e*.45,abs(d)); color = vec4(1.-.92*clamp(o,0.,1.)); }`;

export const PAGE_V = `${TOP}layout(location=0) in vec2 p; uniform vec3 r00, r10, r01; uniform vec4 frame; out vec2 at, uv; out vec3 ray;
void main(){ at = p; vec2 q = vec2(p.x,1.-p.y); uv = frame.xy+(q-.5)*frame.zw; ray = r00+(r10-r00)*q.x+(r01-r00)*q.y; gl_Position = vec4(p*2.-1.,0.,1.); }`;

/** The table: the light of the room and the light of the sun, each one without what the ropes keep away. */
export const TABLE_F = `${TOP}${LIGHT}${TONE}
in vec2 at, uv; in vec3 ray; out vec4 color; uniform sampler2D sky, sun, hide; uniform float T;
void main(){
  vec3 p = eye-ray*eye.z/ray.z, a = texture(sky,uv).rgb, b = texture(sun,uv).rgb; vec2 q = (p.xy-SHADE.xy)/SHADE.zw;
  float o = 1., s = 1.;
  if (q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.) {
    o = texture(hide,q).r; vec2 e = vec2(.0011)/SHADE.zw; s = 0.;
    for (int i=0;i<6;i++) { float r = float(i)*2.4; s += texture(shade,vec3(q+e*sqrt(float(i)+.5)*.6*vec2(cos(r),sin(r)),1.-.0035/.2)); } s /= 6.;
  }
  vec3 c = a*a*whites.x*o+b*b*whites.y*s*mix(.82,1.,o);
  color = vec4(agx(c)+(hash(gl_FragCoord.xy)-.5)/110.,1.);
}`;

/** Lays the ropes over the table, softer where the camera isn't in focus. */
export const OVER_F = `${TOP}in vec2 at, uv; in vec3 ray; out vec4 color; uniform sampler2D over; uniform vec4 soft; uniform vec2 size;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  float y = 1.-at.y, r = .5*soft.x*abs(1.-soft.y*(soft.z+soft.w*y))*size.y;
  if (r < .7) { color = texture(over,at); return; }
  vec4 c = vec4(0.); float w = 0., s = hash(gl_FragCoord.xy)*6.28;
  // Most of the page has no rope. A few looks at the edge of the circle find that out.
  for (int i=0;i<5;i++) { float a = float(i)*1.2566+s; c += textureLod(over,at+vec2(cos(a),sin(a))*r*.9/size,0.); }
  if (c.a+textureLod(over,at,0.).a == 0.) { color = vec4(0.); return; }
  c = vec4(0.);
  for (int i=0;i<14;i++) { float d = sqrt((float(i)+.5)/14.), a = float(i)*2.39996+s; c += textureLod(over,at+vec2(cos(a),sin(a))*d*r/size,0.); w += 1.; }
  color = c/w;
}`;

export const DUST_V = `${TOP}layout(location=0) in vec4 p; layout(location=1) in vec2 k; uniform mat4 view; uniform vec2 size; out float a; out vec3 P;
void main(){ gl_Position = view*vec4(p.xyz,1.); P = p.xyz; gl_PointSize = max(1.5,k.x*size.y); a = p.w; }`;
export const DUST_F = `${TOP}${LIGHT}
in float a; in vec3 P; out vec4 color;
void main(){ float d = length(gl_PointCoord-.5)*2.; float s = sunAt(P,.004); color = vec4(vec3(1.,.80,.55)*a*(s*.95+.05)*smoothstep(1.,.35,d),0.); }`;
