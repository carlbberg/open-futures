/**
 * The water. Each place is a set of rendered pictures without any water in it: white light from above, a lamp, and how
 * clear the water in front of each point is. Here they get the sea: its colour, the haze, the light that moves on the
 * ground, the beams, the dust, the fish and the surface seen from below. So the same place can lie in another sea.
 */
import { coming } from "../shared/arrive";
import type { Place } from "./places";

export type Three = readonly [number, number, number];
/** One sea, at one depth. Colours are linear light. */
export interface Water {
  /** The colour of the haze when somebody looks up, straight ahead and down. */
  up: Three;
  mid: Three;
  low: Three;
  /** What is left of the light that falls from above, and of the lamp. */
  day: Three;
  /** How fast red, green and blue get lost on the way to the eye. */
  soak: Three;
  /** 1 is as thick as it was planned. Less is clearer. */
  thick: number;
  sun: number;
  beams: number;
}
export interface Look {
  /** How far down somebody is: 0 is the surface and 3 is the bottom. */
  deep: number;
  water: Water;
  /** 0 is the old story at the bottom, and 1 is the other one. */
  other: number;
  /** Where the eye is, from -1 to 1. */
  eye: readonly [number, number];
  /** Where the lamp points on the page, from 0 to 1. */
  lamp: readonly [number, number];
  /** A place on the page that somebody looks at: x, y, radius, and how much brighter it gets. */
  spot: readonly [number, number, number, number];
  /** How dark the side with the words is, and how far it reaches: from the left, and from below. */
  shade: readonly [number, number, number];
  time: number;
  /** 0 stops everything that swims or drifts. */
  alive: number;
}

const LIGHTS = 5;
const VERTEX = `#version 300 es
in vec2 p; out vec2 at; void main(){ at = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;

const COMMON = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec3 waterUp, waterMid, waterLow, day, soak; uniform float thick, sun, beams, T, other, alive; uniform vec2 page;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i = floor(p), g = fract(p); g = g*g*(3.-2.*g);
  return mix(mix(hash(i),hash(i+vec2(1,0)),g.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),g.x), g.y); }
/** The colour of water with nothing in it, for a height on the page from 0 at the top to 1. */
vec3 openWater(vec2 s){ float y = s.y+.05*noise(vec2(s.x*2.,T*.05));
  return y < .5 ? mix(waterUp,waterMid,smoothstep(-.05,.5,y)) : mix(waterMid,waterLow,smoothstep(.5,1.05,y)); }
/** AgX, close to what Blender does. After Benjamin Wrensch, https://iolite-engine.com/blog_posts/minimal_agx_implementation */
vec3 agx(vec3 c){
  c = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c,0.);
  c = clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);
  vec3 a = c*c, b = a*a; c = 15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
  float l = dot(c,vec3(.2126,.7152,.0722)); c = l+1.22*(pow(max(c,0.),vec3(1.2))-l);
  c = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
  return clamp(c,0.,1.); }
`;
const FINISH = `
uniform vec3 shade;
vec3 finish(vec3 c, vec2 s){
  float k = shade.x*max(1.-smoothstep(shade.y*.45,shade.y*1.25,s.x), smoothstep(shade.z-.16,shade.z+.12,s.y));
  c = mix(c,waterLow*.35+vec3(.0008,.0016,.002),k); float edge = length((s-.5)*vec2(1.,.9)); c *= 1.-.55*smoothstep(.38,.85,edge);
  return agx(c)+(hash(gl_FragCoord.xy+fract(T)*61.)-.5)/160.; }
`;

const PLACE = `${COMMON}${FINISH}
in vec2 at; out vec4 color;
uniform sampler2D light[${String(LIGHTS)}], far, clear, exact; uniform float net_; uniform vec3 weight[${String(LIGHTS)}];
uniform vec4 frame; uniform vec3 way; uniform float haze, first, off, alpha, dark, surface; uniform vec2 lamp; uniform vec4 spot;
uniform vec3 eyeAt, right, up, ahead, ray; uniform vec2 lens; uniform vec3 mouth; uniform float story;

/** A net of light, as the surface throws it on the ground: the lines where two slow waves are equal. */
float net(vec2 p){ vec2 w = vec2(noise(p*.6+T*.11),noise(p*.6+9.-T*.09))*1.6;
  float a = noise(p*1.1+w+T*.16), b = noise(p*1.1-w.yx+31.-T*.13), c = noise(p*2.3+w*1.3-T*.2), d = noise(p*2.3-w+17.+T*.17);
  float l = pow(1.-min(1.,abs(a-b)*3.2),5.), m = pow(1.-min(1.,abs(c-d)*3.),6.); return l*1.5+m*.9+l*m*2.2; }

/** Near / distance with twelve bits. It is even along a flat thing, so the space between points is exact too. The second value says if this is the edge of something. */
vec2 steps(vec2 uv){ ivec2 size = textureSize(exact,0); vec2 p = uv*vec2(size)-.5; ivec2 i = ivec2(floor(p)); vec2 g = fract(p); vec4 v;
  for (int k = 0; k < 4; k++) { vec2 t = texelFetch(exact,clamp(i+ivec2(k&1,k>>1),ivec2(0),size-1),0).rg*255.; v[k] = (t.x*16.+t.y/17.)/4095.; }
  float lo = min(min(v.x,v.y),min(v.z,v.w)), hi = max(max(v.x,v.y),max(v.z,v.w)); return vec2(mix(mix(v.x,v.y,g.x),mix(v.z,v.w,g.x),g.y), smoothstep(.04,.10,(hi-lo)/max(hi,.01))); }

/** How near the closest of the points around here is. At the edge of a thing, the distance is the one of the thing. */
float nearest(vec2 uv){ ivec2 size = textureSize(exact,0), i = ivec2(floor(uv*vec2(size)-.5)); float n = 0.;
  for (int k = 0; k < 4; k++) n = max(n,texelFetch(exact,clamp(i+ivec2(k&1,k>>1),ivec2(0),size-1),0).r); return n; }

/** The sky through the ripples, and past the edge of it, the mirror of the deep and of what floats. */
vec3 above(vec3 d, vec2 s, vec2 uv){
  float t = -eyeAt.z/max(d.z,.004); vec2 p = eyeAt.xy+d.xy*t; float fade = 1./(1.+t*.045); vec2 g = vec2(0.); float a = .055, f = 1.1; const float a0 = .16; vec2 q = p;
  for (int i = 0; i < 6; i++) { float r = float(i)*2.4+.5; vec2 k = vec2(cos(r),sin(r)); float ph = dot(k,q)*f+T*(.9+.35*float(i))*.8+2.*noise(p*.35*f+float(i)*7.+T*.12); g += k*cos(ph)*a*f; a *= .56; f *= 1.75; }
  g *= fade; vec3 n = normalize(vec3(-g,1.)); float c = dot(d,n), s2 = 1.7689*(1.-c*c);
  float open = 1.-smoothstep(.86,1.02,s2); vec3 o = normalize(1.33*d+(sqrt(max(0.,1.-s2))-1.33*c)*n);
  vec3 sunny = normalize(-ray); sunny.xy *= 1.33; sunny.z = sqrt(max(.01,1.-dot(sunny.xy,sunny.xy))); float m = max(0.,dot(o,sunny));
  vec3 sky = mix(vec3(.40,.74,.92),vec3(.10,.36,.62),smoothstep(.2,1.,o.z))*(.66+.5*noise(p*.9+g*5.)+.35*g.x/a0)+ mix(vec3(1.,.93,.8),vec3(1.,.78,.5),other)*(pow(m,900.)*50.+pow(m,90.)*2.2+pow(m,10.)*.4);
  vec3 r = reflect(d,n); vec3 deep = mix(waterMid,waterLow,clamp(-r.z*1.3,0.,1.))*(.7+1.2*max(0.,g.x+.02))+waterUp*pow(max(0.,1.+r.z),6.)*.35;
  { vec2 q = uv+vec2(g.x,g.y*1.7)*.16; float there = textureLod(light[3],q,1.).r; vec3 l = textureLod(light[2],q,1.).rgb; deep = deep*(1.-there)+l*l*weight[2]*day*exp(-t*haze*thick*soak*.6); }
  vec3 look = mix(deep,sky*day,open*open); vec3 lost = exp(-t*haze*thick*soak*.55); return look*lost+openWater(s)*(1.-lost); }

float speck(vec2 s, float size, float seed, float speed){
  vec2 q = vec2(s.x*page.x/page.y,s.y)*size+vec2(T*speed*.7+seed, T*speed+off*size*(1.2+seed*.1)); vec2 i = floor(q), f = fract(q)-.5; float h = hash(i+seed*17.);
  vec2 o = (vec2(hash(i+3.1),hash(i+7.7))-.5)*.7+.1*vec2(sin(T*.5+h*40.),cos(T*.4+h*30.)); float r = mix(.012,.075,h*h*h);
  return smoothstep(r,r*.25,length(f-o))*step(.35,h)*(.25+.75*hash(i+11.)); }

void main(){
  vec2 s = vec2(at.x,1.-at.y); vec2 uv0 = frame.xy+(s-.5)*frame.zw+vec2(0.,off*.5); float close = 0.; vec2 dx = dFdx(uv0), dy = dFdy(uv0), uv = uv0;
  // Walks from the front to the back, and stops at the first thing that is really there.
  { vec2 best = uv0; float last = 1.; float N = abs(off) > .01 ? 14. : 8.;
    for (float i = 0.; i <= N; i++) { float h = 1.-i/N; vec2 q = uv0+way.xy*h; float d = textureLod(far,q,0.).r;
      if (d >= h) { float a = last, b = h; for (int k = 0; k < 4; k++) { float m = (a+b)*.5; if (textureLod(far,uv0+way.xy*m,0.).r >= m) b = m; else a = m; } best = uv0+way.xy*b; close = b; break; } last = h; best = q; }
    uv = best; }
  // Past the edge of the pictures there is only water.
  // On the way up, the ground goes away into the haze and isn't cut off.
  vec2 rim = smoothstep(vec2(-.004),vec2(.05),uv)*smoothstep(vec2(-.004),vec2(.05,.05+.6*max(0.,off)),1.-uv); float inside = rim.x*rim.y; if (frame.z > .9) inside = rim.y;
  float seen = textureGrad(clear,clamp(uv,0.,1.),dx,dy).r, cover = 1.;
  // At the surface, nothing stands behind the things. There this picture says how much of a point they cover.
  float ink = 1.; if (surface > .5) { cover = close > 0. ? clamp((seen-.08)/.86,0.,1.) : 0.; ink = min(1.,cover/max(seen,.02)); seen = exp(-first/max(nearest(uv),.003)*haze); }
  vec3 c = vec3(0.), l;
  l = textureGrad(light[0],uv,dx,dy).rgb; vec3 soft = l*l*weight[0]; vec3 hard = vec3(0.), lamps = vec3(0.), glow = vec3(0.);
  vec3 d = normalize(ahead+right*(uv.x-.5)*lens.x-up*(uv.y-.5)*lens.y);
  if (dark < .5) { l = textureGrad(light[1],uv,dx,dy).rgb; hard = l*l*weight[1];
    if (net_ > .5) { vec2 at_ = steps(uv); vec3 w = eyeAt+d*(first/max(at_.x,.003)/max(.2,dot(d,ahead))); vec2 g = (w.xy-ray.xy*(w.z/ray.z)); float far_ = smoothstep(.10,.55,seen)*(1.-at_.y); hard *= mix(.74,.42+1.25*net(g*NET),far_); } hard *= sun; if (surface > .5) hard *= vec3(1.9,1.65,1.3); }
  else { l = textureGrad(light[1],uv,dx,dy).rgb; vec3 a = l*l*weight[1]; l = textureGrad(light[2],uv,dx,dy).rgb; vec3 b = l*l*weight[2]; l = textureGrad(light[3],uv,dx,dy).rgb; vec3 e = l*l*weight[3];
    float x = lamp.x*2.-1.; lamps = a*max(0.,-x)+b*(1.-abs(x))+e*max(0.,x); vec2 q = (s-lamp)*vec2(page.x/page.y,1.); float r = length(q)/(page.x > page.y ? 1. : .8); lamps *= .2+3.4*exp(-r*r*4.);
    l = textureGrad(light[4],uv,dx,dy).rgb; glow = l*l*weight[4]; }
  c = (soft*day+hard*day+lamps+glow)*ink;
  vec2 look = (s-spot.xy)*vec2(page.x/page.y,1.); c *= 1.+spot.w*exp(-dot(look,look)/(spot.z*spot.z));
  float more = 1.+7.*off*off; vec3 left = pow(vec3(max(seen,1e-4)),soak*thick*more)*inside; vec3 water = openWater(s);
  float front = 1.-pow(max(seen,1e-4)*inside,thick*.8)*cover;
  // Beams from above, thinner where something stands close to the eye.
  { vec2 q = s-vec2(BEAM); float a = q.x/(q.y+.06); float w = .5+.5*sin(q.x*3.+T*.1); float b = .5*noise(vec2(a*9.+T*.06,T*.05))+.3*noise(vec2(a*23.-T*.05,3.+T*.08))+.2*noise(vec2(a*51.+T*.04,9.+T*.1)); b = smoothstep(.42,.86,b)*(.55+.45*w)*exp(-max(0.,q.y)*1.35)*smoothstep(1.7,.2,abs(a)); water += beams*b*waterUp*2.6*(1.-abs(off)); if (surface < .5) c += beams*b*waterUp*.35*front; }
  if (dark > .5) { vec2 q = (s-lamp)*vec2(page.x/page.y,1.); water += vec3(.030,.055,.062)*exp(-dot(q,q)*5.)*(1.-other*.6);
    vec2 m = vec2((mouth.x-frame.x)/frame.z+.5,(mouth.y-off*.5-frame.y)/frame.w+.5); vec2 h = (s-m)*vec2(page.x/page.y,1.); float r = length(h);
    water += story*vec3(1.,.50,.15)*(.10/(.16+r*r*9.)*.55); c += story*vec3(1.,.55,.18)*.05/(.03+r*r*6.)*front*.5; }
  if (surface > .5) { vec3 open = water; vec3 d0 = normalize(ahead+right*(uv0.x-.5)*lens.x-up*(uv0.y-.5)*lens.y); if (cover < .999 && d0.z > 0.) open = mix(water,above(d0,s,uv0)+(water-openWater(s))*.5,inside*(1.-smoothstep(.0,.5,abs(off)))); c = c*left+water*(1.-left)*cover+open*(1.-cover); }
  else c = c*left+water*(1.-left);
  float dust = speck(s,9.,1.,.012)*step(close,.8)+speck(s,17.,2.,.009)*.7*step(close,.45)+speck(s,31.,3.,.006)*.5*step(close,.2);
  vec3 lit = dark > .5 ? (vec3(.10,.15,.16)*exp(-dot((s-lamp)*vec2(page.x/page.y,1.),(s-lamp)*vec2(page.x/page.y,1.))*6.)+other*vec3(.9,.48,.15)*.28+vec3(.002,.004,.006)) : waterUp*.9+day*.05;
  c += dust*lit*(surface > .5 ? .6 : 1.);
  color = vec4(finish(c,s),alpha); }`;

/** A school of small fish. Each one is a quad that bends, and goes away where something stands in front of it. */
const FISH_VERTEX = `${COMMON}
in vec2 p; in vec4 who; out vec2 body; out float fade; out vec2 spotAt; uniform float shown, rise; uniform vec4 school;
void main(){ float t = T*alive; float own = who.x*6.283; float lap = who.w < .5 ? 1. : -1.;
  float along = t*(.035+.012*who.z)*lap+who.y*.55+school.z; vec2 mid = school.xy+vec2(sin(along*1.7)*.62, .10*sin(along*2.9+who.w));
  vec2 to = vec2(cos(along*1.7)*1.05*lap, .29*cos(along*2.9+who.w)*lap); vec2 stray = vec2(sin(own*3.+t*.21),cos(own*5.+t*.17))*vec2(.16,.085)*(.4+who.z);
  float size = school.w*(.55+.75*who.z); vec2 dir = normalize(to*vec2(page.x/page.y,1.)+vec2(0.,.12*sin(t*.6+own))); vec2 q = p; q.y *= .33;
  q.y += .10*sin(t*(7.+who.x*3.)+own+q.x*3.)*(.5-q.x*.5); float turn = clamp(abs(dir.x)*1.6,.25,1.); q.x *= turn;
  vec2 o = dir*q.x+vec2(-dir.y,dir.x)*q.y; vec2 s = mid+stray+o*size*vec2(page.y/page.x,1.); s.y -= rise; body = p; spotAt = s; fade = shown*(.45+.55*who.z); gl_Position = vec4(s.x*2.-1.,1.-s.y*2.,0.,1.); }`;
const FISH = `${COMMON}${FINISH}
in vec2 body; in float fade; in vec2 spotAt; out vec4 color; uniform sampler2D clear; uniform vec4 frame; uniform float before;
void main(){ float x = body.x, y = body.y; float back = x*.5+.5; float shape = .62*sqrt(max(0.,back*1.02-.14))*pow(max(0.,1.05-back),.55)*1.7; float in_ = smoothstep(shape+.05,shape-.05,abs(y));
  float tail = smoothstep(.06,-.02,abs(y)-(.62*(.30-back)*2.2+.06))*step(back,.30)*step(.35*abs(y)-.0,back+.02); float a = max(in_*step(.10,back),tail)*fade;
  vec2 uv = frame.xy+(spotAt-.5)*frame.zw; float d = texture(clear,uv).r; a *= 1.-smoothstep(before,before*1.25,d); if (a < .01) discard;
  vec3 c = mix(openWater(spotAt)*.42,openWater(spotAt)*1.5+day*.03,smoothstep(.0,-.5,y)*.9); c = mix(c,c*vec3(1.6,1.15,.7),other); color = vec4(finish(c,spotAt),a*.9); }`;

const picture = (url: string): Promise<ImageBitmap | HTMLImageElement> =>
  new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => {
      i.decode().then(
        () => {
          ok(i);
        },
        () => {
          ok(i);
        },
      );
    };
    i.onerror = () => {
      no(new Error(`The picture ${url} didn't come.`));
    };
    i.src = url;
  });

interface Loaded {
  place: Place;
  textures: WebGLTexture[];
  program: Program;
}
class Program {
  private spots = new Map<string, WebGLUniformLocation | null>();
  readonly it: WebGLProgram;
  constructor(
    private gl: WebGL2RenderingContext,
    vertex: string,
    fragment: string,
  ) {
    this.it = gl.createProgram();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("This browser can't draw the sea.");
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
      gl.attachShader(this.it, shader);
    }
    // The corners are always the first thing that a program gets, so all places can share them.
    gl.bindAttribLocation(this.it, 0, "p");
    gl.linkProgram(this.it);
    if (!gl.getProgramParameter(this.it, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(this.it) ?? "program");
  }
  set(name: string, value: number | readonly number[]): void {
    const { gl } = this;
    let at = this.spots.get(name);
    if (at === undefined) {
      at = gl.getUniformLocation(this.it, name);
      this.spots.set(name, at);
    }
    const a = typeof value === "number" ? [value] : value;
    if (name.endsWith("[0]")) gl.uniform3fv(at, a);
    else if (a.length === 1) gl.uniform1f(at, a[0] ?? 0);
    else if (a.length === 2) gl.uniform2fv(at, a);
    else if (a.length === 3) gl.uniform3fv(at, a);
    else gl.uniform4fv(at, a);
  }
  count(name: string, value: number): void {
    this.gl.uniform1i(this.gl.getUniformLocation(this.it, name), value);
  }
}

const FISHES = 70;

export class Sea {
  private gl: WebGL2RenderingContext;
  private loaded = new Map<number, Loaded>();
  private fish: Program;
  private quad: WebGLVertexArrayObject;
  private many: WebGLVertexArrayObject;
  private round = 0;
  /** True while the pictures for the other shape of the page are still on their way. */
  private stale = false;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("This browser can't draw the sea.");
    this.gl = gl;
    this.fish = new Program(gl, FISH_VERTEX, FISH);
    this.quad = gl.createVertexArray();
    gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.many = gl.createVertexArray();
    gl.bindVertexArray(this.many);
    const corner = gl.getAttribLocation(this.fish.it, "p");
    const who = gl.getAttribLocation(this.fish.it, "who");
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    let seed = 7;
    const next = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array(
        Array.from({ length: FISHES }, () => [
          next(),
          next(),
          next(),
          0,
        ]).flat(),
      ),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(who);
    gl.vertexAttribPointer(who, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(who, 1);
    gl.bindVertexArray(null);
  }

  has(i: number): boolean {
    return this.loaded.has(i);
  }

  /** Loads one place. The first one is enough to begin. */
  async load(i: number, place: Place): Promise<void> {
    const round = this.round;
    const pictures = await Promise.all(
      [
        ...place.lights.map((l) => l.url),
        place.far,
        place.clear,
        ...(place.exact ? [place.exact] : []),
      ].map((url) => coming(picture(url))),
    );
    // The page turned while the pictures were on their way, so others are wanted now.
    if (round !== this.round) return;
    const { gl } = this;
    const code = PLACE.replace("NET", place.net.toFixed(3)).replace(
      "BEAM",
      place.beam.map((n) => n.toFixed(3)).join(","),
    );
    const program = new Program(gl, VERTEX, code);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    const textures = pictures.map((image) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        gl.LINEAR_MIPMAP_LINEAR,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    });
    if (this.stale) this.clear();
    this.loaded.set(i, { place, textures, program });
  }
  /** For a page that was turned. The old pictures stay until the first new one is here. */
  forget(): void {
    this.round++;
    this.stale = true;
  }
  private clear(): void {
    this.stale = false;
    for (const l of this.loaded.values()) {
      for (const t of l.textures) this.gl.deleteTexture(t);
      this.gl.deleteProgram(l.program.it);
    }
    this.loaded.clear();
  }

  /** The part of a picture that fills the page: its middle, and its width and height. */
  private frame(p: Place): [number, number, number, number] {
    const page =
      this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    const room = 0.955;
    const wide = Math.min(1, page / p.aspect) * room;
    const high = Math.min(1, p.aspect / page) * room;
    const keep = (c: number, s: number): number =>
      Math.min(1 - s / 2, Math.max(s / 2, c));
    return [keep(p.at[0], wide), keep(p.at[1], high), wide, high];
  }

  /** Where a point of a picture is on the page, in pixels. `near` is how close it is, from 0 to 1. */
  where(
    i: number,
    x: number,
    y: number,
    near: number,
    v: Look,
  ): { x: number; y: number } | null {
    const l = this.loaded.get(i);
    if (!l) return null;
    const [cx, cy, w, h] = this.frame(l.place);
    const [wx, wy] = this.way(v, i);
    const off = v.deep - i;
    return {
      x: ((x - wx * near - cx) / w + 0.5) * this.canvas.clientWidth,
      y:
        ((y - off * 0.5 - wy * near - cy) / h + 0.5) * this.canvas.clientHeight,
    };
  }
  private way(v: Look, i: number): [number, number] {
    return [v.eye[0] * 0.016, v.eye[1] * 0.012 + (v.deep - i) * 0.05];
  }

  draw(v: Look, sharp: number): void {
    const { gl, canvas } = this;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight].map((n) =>
      Math.max(1, Math.round(n * sharp)),
    ) as [number, number];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    // A place that isn't there yet gives its turn to the closest one that is.
    const all = [...this.loaded.keys()];
    if (all.length === 0) return;
    const near = Math.floor(Math.min(2.999, v.deep));
    const part = v.deep - near;
    const mix = Math.min(1, Math.max(0, (part - 0.3) / 0.4));
    const soft = mix * mix * (3 - 2 * mix);
    const steps: [number, number][] = [];
    if (soft < 1 && this.has(near)) steps.push([near, 1]);
    if (soft > 0 && this.has(near + 1))
      steps.push([near + 1, steps.length > 0 ? soft : 1]);
    if (steps.length === 0)
      steps.push([
        all.reduce((a, b) =>
          Math.abs(b - v.deep) < Math.abs(a - v.deep) ? b : a,
        ),
        1,
      ]);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (const [i, alpha] of steps) this.one(i, alpha, v);
  }

  private shared(p: Program, v: Look): void {
    const { water: q } = v;
    this.gl.useProgram(p.it);
    p.set("waterUp", q.up);
    p.set("waterMid", q.mid);
    p.set("waterLow", q.low);
    p.set("day", q.day);
    p.set("soak", q.soak);
    p.set("thick", q.thick);
    p.set("sun", q.sun);
    p.set("beams", q.beams);
    p.set("T", v.time);
    p.set("other", v.other);
    p.set("alive", v.alive);
    p.set("shade", v.shade);
    p.set("page", [this.canvas.width, this.canvas.height]);
  }

  private one(i: number, alpha: number, v: Look): void {
    const l = this.loaded.get(i);
    if (!l) return;
    const { gl } = this;
    const { place: p, program } = l;
    const n = p.lights.length;
    this.shared(program, v);
    const frame = this.frame(p);
    const off = v.deep - i;
    // A little of the other story is always there, as a promise.
    const story = Math.max(v.other, 0.05 + 0.02 * Math.sin(v.time * 0.9));
    l.textures.forEach((t, k) => {
      gl.activeTexture(gl.TEXTURE0 + k);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    for (let k = 0; k < LIGHTS; k++)
      program.count(`light[${String(k)}]`, Math.min(k, n - 1));
    program.count("far", n);
    program.count("clear", n + 1);
    program.count("exact", p.exact ? n + 2 : n);
    program.set("net_", p.exact ? 1 : 0);
    program.set(
      "weight[0]",
      Array.from({ length: LIGHTS }, (_, k) => {
        const it = p.lights[k];
        if (!it) return [0, 0, 0];
        const by = it.name === "story" ? it.white * story : it.white;
        return it.tint.map((x) => x * by);
      }).flat(),
    );
    const [wx, wy] = this.way(v, i);
    program.set("frame", frame);
    program.set("way", [wx, wy, 0]);
    program.set("haze", p.haze);
    program.set("first", p.first);
    program.set("off", off);
    program.set("alpha", alpha);
    program.set("dark", p.dark ? 1 : 0);
    program.set("story", story);
    program.set("surface", i === 0 ? 1 : 0);
    program.set("lamp", v.lamp);
    program.set("spot", v.spot);
    program.set("eyeAt", p.eye.at);
    program.set("right", p.eye.right);
    program.set("up", p.eye.up);
    program.set("ahead", p.eye.ahead);
    program.set("lens", p.eye.lens);
    program.set("ray", p.ray);
    program.set("mouth", p.mouth);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Few fish in the old sea, and a full school in the other one.
    const some = Math.round(p.fish[0] + (p.fish[1] - p.fish[0]) * v.other);
    if (some > 0 && Math.abs(off) < 0.5) {
      this.shared(this.fish, v);
      this.fish.count("clear", n + 1);
      this.fish.set("frame", frame);
      this.fish.set("rise", (off * 0.5) / frame[3]);
      this.fish.set("before", p.before);
      this.fish.set("school", p.school);
      this.fish.set("shown", alpha * (1 - Math.abs(off) * 2));
      gl.bindVertexArray(this.many);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(some, FISHES));
    }
  }
}
