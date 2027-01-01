/**
 * The water of the futures wheel over a rendered pool. A prototype.
 *
 * The ink is the same picture as in futures-wheel/water.ts, so every ring has its exact shape. This file only replaces how
 * the surface is drawn: the pool comes as two pictures (light of the sky, light of the sun), and the waves, the net of
 * light, the shade of the ink and the way the water bends things are worked out for each point, in linear light.
 */
import {
  MOST,
  Water as Flat,
  type Camera,
  type Ripple,
} from "../../futures-wheel/water";
import { isDrop, push, type Op, type Point } from "../../futures-wheel/marble";

export { MOST };
export type { Camera, Ripple };

interface Facts {
  aspect: number;
  depth: number;
  sun: [number, number, number];
  exposure: number;
  tone: [number, number, number];
  spots: [number, number][];
  white: number[];
  falls: [number[], number[]];
  box?: [number, number, number, number];
}
/** Only the pool has pictures for the browser so far. */
const place: string = "stones";
const shape = innerWidth / innerHeight < 0.85 ? "tall" : "wide";
const here = import.meta.url;
const url = (end: string, name = `${place}-${shape}`): string =>
  new URL(`./place/${name}${end}`, here).href;
const load = async (
  end: string,
  name = `${place}-${shape}`,
): Promise<HTMLImageElement> => {
  const i = new Image();
  i.src = url(end, name);
  await i.decode();
  return i;
};
const facts = (await (await fetch(url(".json"))).json()) as Facts;
const PICTURES = [
  "-sky.webp",
  "-sun.webp",
  "-deep.webp",
  ...(facts.box
    ? ["-things-sky.webp", "-things-sun.webp", "-things-deep.webp"]
    : []),
];
/** One repeat of the bottom from close by. The basin is smooth, so it uses a plain spot of its own picture instead. */
const FLOOR =
  place === "stones" ? { size: 0.62, white: [0.6148, 1.4482] } : null;
const pictures = [
  ...(await Promise.all(PICTURES.map((end) => load(end)))),
  ...(FLOOR
    ? await Promise.all(
        ["sky", "sun"].map((k) => load(`-${k}.webp`, `${place}-floor`)),
      )
    : []),
];
const THINGS = Boolean(facts.box);
const NAMES = [
  "sky",
  "sun",
  "deep",
  ...(THINGS ? ["thingsSky", "thingsSun", "thingsDeep"] : []),
  ...(FLOOR ? ["floorSky", "floorSun"] : []),
];
const N = facts.spots.length;
const RIPPLES = 12;
const WAVES = 16;
/** The same small waves as `chop` in futures-wheel.py: height, direction and size, where they start, how fast they run. */
const waves = Array.from({ length: WAVES }, (_, i) => {
  const r = (k: number): number => {
    const x = Math.sin((i + 1) * k) * 43758.5453;
    return x - Math.floor(x);
  };
  const [short, long, high] =
    place === "basin" ? [0.12, 0.36, 0.0034] : [0.1, 0.34, 0.0062];
  const size = short * (long / short) ** r(12.9);
  const [turn, k] = [r(78.2) * Math.PI * 2, (Math.PI * 2) / size];
  return [
    high * Math.sqrt(2 / WAVES) * (size / long) ** 1.2,
    k * Math.cos(turn),
    k * Math.sin(turn),
    r(37.7) * 6.28,
  ];
}).flat();

const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D ink, sky, sun, deep; ${THINGS ? "uniform sampler2D thingsSky, thingsSun, thingsDeep;" : ""} ${FLOOR ? "uniform sampler2D floorSky, floorSun;" : ""} uniform float close; uniform vec2 part;
uniform vec2 size; uniform vec3 cam; uniform float time; uniform int count; uniform vec4 ripples[${RIPPLES}];
uniform vec4 waves[${WAVES}]; uniform vec4 spots[${N}]; uniform vec4 box;
uniform float aspect, fit, D, exposure; uniform vec3 tone, fallSky, fallSun; uniform vec4 white; uniform vec2 lean;
out vec4 color;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// As in shared/plate.ts.
vec3 agx(vec3 c){
  c = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c,0.);
  c = clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);
  vec3 a = c*c, b = a*a; c = 15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
  float l = dot(c,vec3(.2126,.7152,.0722)); c = l+1.12*(pow(max(c,0.),vec3(1.18))-l);
  c = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
  return clamp(c,0.,1.); }
vec3 lin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
/** The slope of the water, and how it bends: xx, yy, xy. */
void swell(vec2 p, out vec2 g, out vec3 b){
  g = vec2(0); b = vec3(0);
  for (int i = 0; i < ${WAVES}; i++) { vec4 w = waves[i]; float a = dot(p, w.yz)+w.w+time*(.5+.05*length(w.yz));
    g += w.x*w.yz*cos(a); b -= w.x*vec3(w.y*w.y, w.z*w.z, w.y*w.z)*sin(a); }
  for (int i = 0; i < count; i++) { vec4 w = ripples[i]; vec2 v = p-w.xy; float r = max(length(v), 1e-3), d = r-w.z*.42;
    if (abs(d) > .2) continue; vec2 n = v/r;
    float e = w.w*exp(-d*d*130.)*exp(-w.z*1.15)*.0045, c = cos(d*50.), s = sin(d*50.);
    float f1 = e*(-260.*d*c-50.*s), f2 = e*((67600.*d*d-260.-2500.)*c+26000.*d*s);
    g += f1*n; b += f2*vec3(n.x*n.x, n.y*n.y, n.x*n.y)+f1/r*vec3(n.y*n.y, n.x*n.x, -n.x*n.y); }
}
vec2 page(vec2 p){ return ((p-cam.xy)*cam.z+size*.5)/size; }
vec2 uv(vec2 p){ return vec2(p.x/fit/aspect*.5+.5, (p.y+1.)/fit*.5); }
/** Ink at a point of the water: its colour in linear light, and how much of it there is. */
vec4 film(vec2 p, float soft){
  vec2 q = page(p); q.y = 1.-q.y; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return vec4(1,1,1,0);
  vec4 c = textureLod(ink, q, soft); if (c.a < .02) return vec4(1,1,1,0);
  vec3 k = c.rgb/c.a; vec3 off = abs(k-vec3(.663,.729,.718));
  float a = c.a*smoothstep(.05, .11, max(off.r, max(off.g, off.b)));
  return vec4(pow(lin(clamp(k, 0., 1.)), vec3(1.25)), a); }
vec3 shine(sampler2D t, vec2 q, float w, vec2 dx, vec2 dy){ vec3 c = textureGrad(t, q, dx, dy).rgb; return c*c*w; }
void main(){
  vec2 px = vec2(gl_FragCoord.x, size.y-gl_FragCoord.y), p = (px-size*.5)/cam.z+cam.xy, q = uv(p);
  vec2 dx = dFdx(q), dy = dFdy(q);
  float low = texture(deep, q).r*.25; low = mix(low, D, close); float wet = smoothstep(.006, .016, low);
  vec2 g; vec3 b; swell(p, g, b);
  // What lies under the water is seen a little to the side.
  vec2 bent = -.25*low*g*fit; vec2 at = uv(p+bent); if (close < .5 && texture(deep, at).r*.25 < .02) { at = q; bent = vec2(0); }
  low = mix(low, mix(texture(deep, at).r*.25, D, close), wet);
  vec3 a = shine(sky, at, white.x, dx, dy), s = shine(sun, at, white.y, dx, dy);
  if (close > 0.) {
    // Near a ring, the pool has no edge: what follows from a drop may land where the wall would be.
    ${
      FLOOR
        ? `vec2 fl = (p/fit*(1.+D/8.)+bent/fit)/${String(FLOOR.size)}; vec2 dX = dx*vec2(aspect*2., 2.)/${String(FLOOR.size)}, dY = dy*vec2(aspect*2., 2.)/${String(FLOOR.size)};
    a = mix(a, shine(floorSky, fl, ${FLOOR.white[0]?.toFixed(4) ?? "1."}, dX, dY), close); s = mix(s, shine(floorSun, fl, ${FLOOR.white[1]?.toFixed(4) ?? "1."}, dX, dY), close);`
        : `vec2 spot = uv(vec2(.02, .24)*vec2(.0, 1.)); vec3 ca = textureLod(sky, spot, 5.).rgb, cs = textureLod(sun, spot, 5.).rgb; a = mix(a, ca*ca*white.x, close); s = mix(s, cs*cs*white.y, close);`
    }
  }
  float open = 1.; vec4 solid = vec4(0); vec3 shadeA = vec3(1), shadeS = vec3(1);
  ${
    THINGS
      ? `for (int i = 0; i < ${N}; i++) {
    vec2 l = (p-spots[i].xy)/fit; if (l.x < part.x || l.x > part.y) continue; vec2 m = (l-box.xz)/(box.yw-box.xz); if (m.x <= .004 || m.x >= .996 || m.y <= .004 || m.y >= .996) continue;
    vec2 cell = vec2(float(i%3), float(i/3)), grid = vec2(3., 2.), sz = 1./(box.yw-box.xz)/grid*2.*vec2(aspect,1.);
    vec2 direct = (m+cell)/grid; vec3 k = textureLod(thingsDeep, direct, 0.).rgb;
    float top = smoothstep(.35, .65, k.r)*(1.-smoothstep(.02, .06, k.g));
    vec2 mb = clamp(m+bent/fit/(box.yw-box.xz)*(1.-top), .005, .995), under = (mb+cell)/grid, home = (vec2(spots[i].z, spots[i].w)+l*1.+bent/fit);
    vec3 fa = shine(thingsSky, under, white.z, dx*sz, dy*sz), fs = shine(thingsSun, under, white.w, dx*sz, dy*sz);
    vec2 h = vec2(home.x/aspect*.5+.5, (home.y+1.)*.5);
    vec3 ea = textureLod(sky, h, 1.).rgb, es = textureLod(sun, h, 1.).rgb; ea = ea*ea*white.x; es = es*es*white.y;
    // Fades out at the border of its picture.
    vec2 rim = min(m, 1.-m); float in_ = smoothstep(0., .05, min(rim.x, rim.y))*smoothstep(0., .03, min(l.x-part.x, part.y-l.x));
    vec3 ra = mix(vec3(1), clamp(fa/max(ea, .002), 0., 1.15), in_), rs = mix(vec3(1), clamp(fs/max(es, .004), 0., 1.15), in_);
    shadeA = min(shadeA, ra); shadeS = min(shadeS, rs);
    vec3 fd = shine(thingsSky, direct, white.z, dx*sz, dy*sz)+shine(thingsSun, direct, white.w, dx*sz, dy*sz);
    solid = mix(solid, vec4(fd, 1), top*max(wet, close));
  }
  a *= shadeA; s *= shadeS; open = dot(shadeS, vec3(.333));`
      : ""
  }
  vec3 dry = a+s;
  // Where did the sun come in that lands here? The waves pull it together, and the ink gives it a colour.
  vec2 floor_ = p*(1.+low/8.)+bent, in0 = floor_-lean*low*fit; vec2 g2; vec3 b2; swell(in0, g2, b2); in0 += .25*low*g2*fit; swell(in0, g2, b2);
  float f = .25*low*fit, net = 1./max(.24, abs((1.-f*b2.x)*(1.-f*b2.y)-f*f*b2.z*b2.z)); net = mix(1., min(net, 3.4)*1.02, smoothstep(.02, .1, low));
  vec4 above = film(in0, 2.);
  s *= net*mix(vec3(1), above.rgb*.94+.03, above.a*smoothstep(.03, .09, low))*tone;
  vec4 i = film(p, 0.); vec3 seen = (a+s)*mix(vec3(1), i.rgb, i.a);
  vec3 usual = textureLod(sun, uv(vec2(0., .22)), 6.).rgb; float lit = clamp(dot(textureLod(sun, q, 4.).rgb, vec3(.333))/dot(usual, vec3(.333)), 0., 1.); lit = mix(lit*lit, 1., close)*open;
  seen = mix(seen, i.rgb*(fallSky+fallSun*lit), .42*i.a);
  // A pale cloud on the slopes that lean the right way.
  seen += vec3(.95,.98,1.)*(.012+.06*smoothstep(.02, .16, dot(g, vec2(.6,.8))));
  seen = mix(dry, seen, wet); seen = mix(seen, solid.rgb, solid.a);
  vec3 c = agx(seen*exposure); c = mix(c, c*c*(3.-2.*c), .22); c = mix(vec3(dot(c, vec3(.2126,.7152,.0722))), c, 1.10);
  color = vec4(c+(hash(gl_FragCoord.xy)-.5)/200., 1.);
}`;

/** Where the first drop of each ring is now, the same as `at` in pond.ts. */
function drift(ops: Op[], now: number): Point[] {
  const ids: string[] = [];
  for (const o of ops)
    if (isDrop(o) && o.of && !ids.includes(o.of) && ids.length < N)
      ids.push(o.of);
  return ids.map((id) => {
    const first = ops.findIndex((o) => isDrop(o) && o.of === id);
    const from = ops[first];
    let p: Point = { x: from?.x ?? 0, y: from?.y ?? 0 };
    for (const o of ops.slice(first))
      if (!(isDrop(o) && o.of === id)) p = push(p, o, now);
    return p;
  });
}

export class Water extends Flat {
  private own: WebGLProgram;
  private me: WebGL2RenderingContext;
  private under: WebGLTexture[];
  private where: Point[] = [];
  private page = innerWidth / innerHeight;

  constructor(canvas: HTMLCanvasElement, palette: number[], keep = false) {
    super(canvas, palette, keep);
    const gl = canvas.getContext("webgl2") as WebGL2RenderingContext;
    this.me = gl;
    const p = gl.createProgram();
    for (const [kind, code] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const s = gl.createShader(kind) as WebGLShader;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, "p");
    gl.linkProgram(p);
    this.own = p;
    this.under = pictures.map((image, i) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        gl.LINEAR_MIPMAP_LINEAR,
      );
      const wrap = NAMES[i]?.startsWith("floor") ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      return t;
    });
  }

  override drawInk(
    ops: Op[],
    cam: Camera,
    now: number,
    quality: number,
    fine: boolean,
  ): void {
    super.drawInk(ops, cam, now, quality, fine);
    this.where = drift(ops, now);
  }

  override drawSurface(
    ripples: Ripple[],
    cam: Camera,
    now: number,
    still: boolean,
  ): void {
    const gl = this.me;
    const { width, height, clientWidth } = this.canvas;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.useProgram(this.own);
    const at = (n: string): WebGLUniformLocation | null =>
      gl.getUniformLocation(this.own, n);
    // The ink is bound here by the first pass. Smaller copies of it make its shade soft.
    gl.activeTexture(gl.TEXTURE0);
    const ink = (this as unknown as { ink: WebGLTexture }).ink;
    gl.bindTexture(gl.TEXTURE_2D, ink);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(at("ink"), 0);
    NAMES.forEach((name, i) => {
      gl.activeTexture(gl.TEXTURE1 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.under[i] ?? null);
      gl.uniform1i(at(name), i + 1);
    });
    const css = width / (clientWidth || width);
    const fit = Math.max(1, this.page / facts.aspect);
    const [sx, sy, sz] = facts.sun;
    // Into the water, the sun goes down steeper than it came.
    const flat = Math.hypot(sx, sy);
    const steep = Math.tan(Math.asin(flat / 1.33));
    gl.uniform2f(at("size"), width, height);
    gl.uniform3f(at("cam"), cam.x, cam.y, cam.zoom * css);
    gl.uniform1f(at("time"), still ? 0 : now);
    const live = still
      ? []
      : ripples.filter((r) => r.at <= now).slice(-RIPPLES);
    // A ripple keeps its size on the page, so closer up it is smaller on the water.
    const near = Math.min(1, innerHeight / 2 / cam.zoom);
    gl.uniform1i(at("count"), live.length);
    if (live.length > 0)
      gl.uniform4fv(
        at("ripples"),
        live.flatMap((r) => [
          r.x,
          r.y,
          now - r.at,
          r.strength * (0.5 + 0.5 * near),
        ]),
      );
    gl.uniform4fv(at("waves"), waves);
    const times =
      cam.zoom /
      (Math.min(innerHeight, this.canvas.clientHeight || height) / 2);
    const c = Math.min(1, Math.max(0, (times - 1.2) / 0.7));
    gl.uniform1f(at("close"), c * c * (3 - 2 * c));
    gl.uniform4fv(
      at("spots"),
      facts.spots.flatMap(([x, y], i) => {
        const p = this.where[i] ?? { x, y: -y };
        return [p.x, p.y, x, -y];
      }),
    );
    const [l, r, b, t] = facts.box ?? [0, 1, 0, 1];
    gl.uniform4f(at("box"), l, r, -t, -b);
    // On a phone the things stand close together, so each picture also holds a piece of its neighbour. That is cut off.
    gl.uniform2f(
      at("part"),
      ...((shape === "tall" ? [-0.18, 0.27] : [l, r]) as [number, number]),
    );
    gl.uniform1f(at("aspect"), facts.aspect);
    gl.uniform1f(at("fit"), fit);
    gl.uniform1f(at("D"), facts.depth);
    gl.uniform1f(at("exposure"), facts.exposure * 1.38);
    gl.uniform3fv(at("tone"), facts.tone);
    gl.uniform3fv(at("fallSky"), facts.falls[0]);
    gl.uniform3fv(at("fallSun"), facts.falls[1]);
    gl.uniform4f(
      at("white"),
      ...(Array.from({ length: 4 }, (_, i) => facts.white[i] ?? 1) as [
        number,
        number,
        number,
        number,
      ]),
    );
    gl.uniform2f(at("lean"), (-sx / flat) * steep, (sy / flat) * steep);
    void sz;
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }
}
