/**
 * The same ink on real water: a garden pool, with a stone in each drop and one thing on it.
 *
 * The ink is the picture that water.ts draws, so every ring has its exact shape. This file replaces how the surface is
 * drawn. `art/futures-wheel.py` makes the pictures: the empty pool in the light of the sky and of the sun, the stones, and
 * the shade that they throw. The waves, the net of light, the colour that the ink throws on the bottom and the way the
 * water bends things are worked out here, in linear light.
 */
import { coming } from "../shared/arrive";
import floorFacts from "./place/floor.json";
import tallFacts from "./place/tall.json";
import thingFacts from "./place/things.json";
import wideFacts from "./place/wide.json";
import { Water, type Camera, type Ripple } from "./water";
import type { Op } from "./marble";

/** A stone on the page. */
export interface Stand {
  x: number;
  y: number;
  /** What stands on it. */
  thing: string;
  /** 1 is as large as on a wide page. */
  size: number;
  /** 0 is above the water, and 1 is gone below it. */
  sunk: number;
}

const files = import.meta.glob<string>("./place/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
async function load(name: string): Promise<HTMLImageElement> {
  const i = new Image();
  i.src = files[`./place/${name}.webp`] ?? "";
  await i.decode();
  return i;
}
type Shape = "wide" | "tall";
const FACTS = { wide: wideFacts, tall: tallFacts };
export const shapeOf = (aspect: number): Shape =>
  aspect < 0.85 ? "tall" : "wide";

/** A picture that is too narrow for the page grows with it, and loses its lower end. */
const fitOf = (shape: Shape, aspect: number): number =>
  Math.max(1, aspect / FACTS[shape].aspect);
/** Where the water begins and ends, in units of half the page. */
export function shores(aspect: number): [top: number, bottom: number] {
  const shape = shapeOf(aspect);
  const [top = -1, bottom = 1] = FACTS[shape].edge.map(
    (y) => (y + 1) * fitOf(shape, aspect) - 1,
  );
  return [top, bottom];
}

/** The pictures of a pool, before they are on the graphics card. */
export interface Place {
  shape: Shape;
  pictures: HTMLImageElement[];
}
export async function placeFor(shape: Shape): Promise<Place> {
  const names = ["sky", "sun", "deep"].map((k) => `${shape}-${k}`);
  return {
    shape,
    pictures: await Promise.all(
      [...names, "things", "shade"].map((n) => coming(load(n))),
    ),
  };
}

const NAMES = ["sky", "sun", "deep", "things", "shade", "floorSky", "floorSun"];
/** The stones that the page can show at once. */
const MOST = 6;
const RIPPLES = 12;
const WAVES = 16;
/** The waves are worked out on a coarse grid that reaches past the page, as light comes in from the side. */
const PAST = 1.4;
/** Small waves from everywhere: height, direction and size, and where they start. They draw the net of light. */
const waves = Array.from({ length: WAVES }, (_, i) => {
  const r = (k: number): number => {
    const x = Math.sin((i + 1) * k) * 43758.5453;
    return x - Math.floor(x);
  };
  const [short, long] = [0.1, 0.34];
  const size = short * (long / short) ** r(12.9);
  const [turn, k] = [r(78.2) * Math.PI * 2, (Math.PI * 2) / size];
  return [
    0.0062 * Math.sqrt(2 / WAVES) * (size / long) ** 1.2,
    k * Math.cos(turn),
    k * Math.sin(turn),
    r(37.7) * 6.28,
  ];
}).flat();

/** The slope of the water, and how much it bends: together, and crosswise. Both decide where the light gathers. */
const SWELL = `#version 300 es
precision highp float;
uniform vec2 size; uniform vec3 cam; uniform float time; uniform int count; uniform vec4 ripples[${RIPPLES}]; uniform vec4 waves[${WAVES}];
out vec4 color;
void main(){
  vec2 p = (gl_FragCoord.xy-size*.5)/cam.z+cam.xy, g = vec2(0); vec3 b = vec3(0);
  for (int i = 0; i < ${WAVES}; i++) { vec4 w = waves[i]; float a = dot(p, w.yz)+w.w+time*(.5+.05*length(w.yz));
    g += w.x*w.yz*cos(a); b -= w.x*vec3(w.y*w.y, w.z*w.z, w.y*w.z)*sin(a); }
  for (int i = 0; i < count; i++) { vec4 w = ripples[i]; vec2 v = p-w.xy; float r = max(length(v), 1e-3), d = r-w.z*.42;
    if (abs(d) > .2) continue; vec2 n = v/r;
    float e = w.w*exp(-d*d*130.)*exp(-w.z*1.15)*.0045, c = cos(d*50.), s = sin(d*50.);
    float f1 = e*(-260.*d*c-50.*s), f2 = e*((67600.*d*d-260.-2500.)*c+26000.*d*s);
    g += f1*n; b += f2*vec3(n.x*n.x, n.y*n.y, n.x*n.y)+f1/r*vec3(n.y*n.y, n.x*n.x, -n.x*n.y); }
  color = vec4(g, b.x+b.y, b.x*b.y-b.z*b.z);
}`;

const POOL = `#version 300 es
precision highp float;
uniform sampler2D swell, ink, sky, sun, deep, things, shade, floorSky, floorSun;
uniform vec2 size; uniform vec3 cam; uniform vec4 stands[${MOST}]; uniform float cells[${MOST}]; uniform int many; uniform vec4 box;
uniform float aspect, fit, D, exposure, close, rows; uniform vec3 tone, fallSky, fallSun; uniform vec2 white, floorWhite, lean; uniform float thingWhite;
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
vec4 waves(vec2 p){ return texture(swell, ((p-cam.xy)*cam.z/size)/${PAST.toFixed(2)}+.5); }
vec2 uv(vec2 p){ return vec2(p.x/fit/aspect*.5+.5, (p.y+1.)/fit*.5); }
/** Ink at a point of the water: its colour in linear light, and how much of it there is. */
vec4 film(vec2 p, float soft){
  vec2 q = ((p-cam.xy)*cam.z+size*.5)/size; q.y = 1.-q.y; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return vec4(1,1,1,0);
  vec4 c = textureLod(ink, q, soft); if (c.a < .02) return vec4(1,1,1,0);
  // The thin grey lines of the flat water stay out. Real water has its own.
  vec3 k = c.rgb/c.a, off = abs(k-vec3(.663,.729,.718));
  float a = c.a*smoothstep(.05, .11, max(off.r, max(off.g, off.b)));
  return vec4(pow(lin(clamp(k, 0., 1.)), vec3(1.25)), a); }
vec3 shine(sampler2D t, vec2 q, float w, vec2 dx, vec2 dy){ vec3 c = textureGrad(t, q, dx, dy).rgb; return c*c*w; }
void main(){
  vec2 px = vec2(gl_FragCoord.x, size.y-gl_FragCoord.y), p = (px-size*.5)/cam.z+cam.xy, q = uv(p);
  float one = 1./cam.z; vec2 dx = vec2(one/fit/aspect*.5, 0), dy = vec2(0, one/fit*.5);
  float low = mix(texture(deep, q).r*.25, D, close), wet = smoothstep(.03*D, .08*D, low);
  vec2 g = waves(p).xy;
  // What lies under the water is seen a little to the side.
  vec2 bent = -.25*low*g*fit, at = uv(p+bent); if (close < .5 && texture(deep, at).r*.25 < .1*D) { at = q; bent = vec2(0); }
  low = mix(low, mix(texture(deep, at).r*.25, D, close), wet);
  vec3 a = shine(sky, at, white.x, dx, dy), s = shine(sun, at, white.y, dx, dy);
  if (close > 0.) {
    // Near a drop, the pool has no edge: what follows from it may land where the wall would be.
    vec2 f = (p*(1.+D/8.)+bent)/fit/${floorFacts.size.toFixed(3)}, X = vec2(one/fit/${floorFacts.size.toFixed(3)}, 0);
    a = mix(a, shine(floorSky, f, floorWhite.x, X, X.yx), close); s = mix(s, shine(floorSun, f, floorWhite.y, X, X.yx), close);
  }
  vec4 above = vec4(0), below = vec4(0); float lit = 1.;
  for (int i = 0; i < many; i++) {
    float sunk = stands[i].z; if (sunk >= 1. || cells[i] < 0.) continue;
    float under = smoothstep(0., .22, sunk), here = 1.-smoothstep(.3, 1., sunk), k = stands[i].w*(1.-.24*sunk);
    vec2 cell = vec2(mod(cells[i], 3.), floor(cells[i]/3.)), grid = vec2(3., rows), room = vec2(box.y-box.x, box.w-box.z);
    vec2 l = (p-stands[i].xy)/k, m = vec2(l.x-box.x, l.y+box.w)/room, mb = m+bent/k/room, d = one/k/room/grid;
    if (min(mb.x, mb.y) > .004 && max(mb.x, mb.y) < .996) {
      vec2 rim = smoothstep(vec2(0), vec2(.05), min(mb, 1.-mb)), o = textureGrad(shade, (mb+cell)/grid, vec2(d.x,0), vec2(0,d.y)).rg;
      o = mix(vec2(1), o, rim.x*rim.y*here); a *= o.x; s *= o.y; lit = min(lit, o.y);
    }
    m = mix(m, mb, under); if (min(m.x, m.y) < .004 || max(m.x, m.y) > .996) continue;
    vec4 t = textureGrad(things, (m+cell)/grid, vec2(d.x,0), vec2(0,d.y)); t.rgb *= t.rgb*thingWhite; t.a *= here;
    // On its way down it takes the colour of the water.
    t.rgb *= mix(vec3(1), vec3(.62,.86,.88), sunk);
    above = mix(above, vec4(t.rgb, 1), t.a*(1.-under)); below = mix(below, vec4(t.rgb, 1), t.a*under);
  }
  vec3 dry = a+s;
  // Where did the sun come in that lands here? The waves pull it together, and the ink gives it a colour.
  vec2 in0 = p*(1.+low/8.)+bent-lean*low*fit; in0 += .25*low*waves(in0).xy*fit; vec4 b = waves(in0);
  float f = .25*low*fit, net = 1./max(.24, abs(1.-f*b.z+f*f*b.w)); net = mix(1., min(net, 3.4)*1.02, smoothstep(.1*D, .5*D, low));
  vec4 veil = film(in0, 2.);
  vec3 ray = net*mix(vec3(1), veil.rgb*.94+.03, veil.a*smoothstep(.15*D, .45*D, low))*tone; s *= ray;
  vec4 i = film(p, 0.); vec3 seen = mix(a+s, below.rgb/max(below.a, .001)*(.45+.55*ray), below.a)*mix(vec3(1), i.rgb, i.a);
  float usual = dot(textureLod(sun, uv(vec2(0., .22)), 6.).rgb, vec3(.333)), day = clamp(dot(textureLod(sun, q, 4.).rgb, vec3(.333))/usual, 0., 1.); day = mix(day*day, 1., close)*lit;
  seen = mix(seen, i.rgb*(fallSky+fallSun*day), .42*i.a);
  // A pale cloud on the slopes that lean the right way.
  seen += vec3(.95,.98,1.)*(.012+.06*smoothstep(.02, .16, dot(g, vec2(.6,.8))));
  seen = mix(dry, seen, wet); seen = mix(seen, above.rgb/max(above.a, .001), above.a*max(wet, close));
  vec3 c = agx(seen*exposure); c = mix(c, c*c*(3.-2.*c), .22); c = mix(vec3(dot(c, vec3(.2126,.7152,.0722))), c, 1.10);
  color = vec4(c+(hash(gl_FragCoord.xy)-.5)/200., 1.);
}`;

export class Pool extends Water {
  private look: WebGLProgram;
  private swell: WebGLProgram;
  private grid: WebGLTexture;
  private gridFrame: WebGLFramebuffer;
  private gridSize = [0, 0];
  private under: (WebGLTexture | null)[] = [];
  private shape: Shape = "wide";
  private floor = false;
  private places = new Map<string, WebGLUniformLocation | null>();

  constructor(canvas: HTMLCanvasElement, palette: number[], place: Place) {
    super(canvas, palette);
    const { gl } = this;
    // Without this the card can't keep the waves. Then the page shows the flat water.
    if (
      !gl.getExtension("EXT_color_buffer_half_float") &&
      !gl.getExtension("EXT_color_buffer_float")
    )
      throw new Error("no grid for the waves");
    this.look = this.program(POOL);
    this.swell = this.program(SWELL);
    this.grid = gl.createTexture();
    this.set(this.grid, gl.LINEAR);
    this.gridFrame = gl.createFramebuffer();
    this.lay(place);
    void Promise.all([load("floor-sky"), load("floor-sun")]).then(
      (two) => {
        if (gl.isContextLost()) return;
        two.forEach((image, i) => (this.under[5 + i] = this.put(image, true)));
        this.floor = true;
      },
      () => undefined,
    );
  }

  /** Another pool, for a page that was turned. */
  lay(place: Place): void {
    this.shape = place.shape;
    place.pictures.forEach((image, i) => {
      this.gl.deleteTexture(this.under[i] ?? null);
      this.under[i] = this.put(image, false);
    });
  }

  private put(image: HTMLImageElement, again: boolean): WebGLTexture {
    const { gl } = this;
    const t = gl.createTexture();
    this.set(t, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    if (again)
      for (const way of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, way, gl.REPEAT);
    return t;
  }

  override drawInk(
    ops: Op[],
    cam: Camera,
    now: number,
    quality: number,
    fine: boolean,
  ): void {
    super.drawInk(ops, cam, now, quality, fine);
    // Smaller copies of the ink make its shade soft.
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.ink);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  override drawSurface(
    ripples: Ripple[],
    cam: Camera,
    now: number,
    still: boolean,
    stands: Stand[] = [],
  ): void {
    const { gl } = this;
    const { width, height, clientWidth, clientHeight } = this.canvas;
    const facts = FACTS[this.shape];
    const [cw, ch] = [clientWidth || width, clientHeight || height];
    const css = width / cw;
    const live = still
      ? []
      : ripples.filter((r) => r.at <= now).slice(-RIPPLES);
    // A ripple keeps its size on the page, so closer up it is smaller on the water.
    const near = Math.min(1, ch / 2 / cam.zoom);

    gl.useProgram(this.swell);
    const wave = (n: string) => this.where(this.swell, `~${n}`);
    const [w, h] = [cw, ch].map((n) => Math.round((n * PAST) / 2)) as [
      number,
      number,
    ];
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.gridFrame);
    gl.activeTexture(gl.TEXTURE0);
    if (this.gridSize[0] !== w || this.gridSize[1] !== h) {
      this.gridSize = [w, h];
      gl.bindTexture(gl.TEXTURE_2D, this.grid);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA16F,
        w,
        h,
        0,
        gl.RGBA,
        gl.HALF_FLOAT,
        null,
      );
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        this.grid,
        0,
      );
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.viewport(0, 0, w, h);
    gl.uniform2f(wave("size"), w, h);
    gl.uniform3f(wave("cam"), cam.x, cam.y, cam.zoom / 2);
    gl.uniform1f(wave("time"), still ? 0 : now);
    gl.uniform4fv(wave("waves"), waves);
    gl.uniform1i(wave("count"), live.length);
    if (live.length > 0)
      gl.uniform4fv(
        wave("ripples"),
        live.flatMap((r) => [
          r.x,
          r.y,
          now - r.at,
          r.strength * (0.5 + 0.5 * near),
        ]),
      );
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.useProgram(this.look);
    const at = (n: string) => this.where(this.look, n);
    [this.ink, this.grid, ...this.under].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t ?? null);
      gl.uniform1i(at(["ink", "swell", ...NAMES][i] ?? ""), i);
    });
    const [sx = 0, sy = 0] = facts.sun;
    // Into the water, the sun goes down steeper than it came.
    const flat = Math.hypot(sx, sy);
    const steep = Math.tan(Math.asin(flat / 1.33));
    const numbers: Record<string, number | number[]> = {
      size: [width, height],
      cam: [cam.x, cam.y, cam.zoom * css],
      aspect: facts.aspect,
      fit: fitOf(this.shape, cw / ch),
      D: facts.depth,
      exposure: facts.exposure * 1.38,
      tone: facts.tone,
      white: facts.white,
      fallSky: facts.falls[0] ?? [],
      fallSun: facts.falls[1] ?? [],
      floorWhite: floorFacts.white,
      thingWhite: thingFacts.white,
      box: thingFacts.box,
      rows: thingFacts.rows,
      lean: [(-sx / flat) * steep, (sy / flat) * steep],
      close: this.floor ? ease((cam.zoom / (ch / 2) - 1.2) / 0.7) : 0,
    };
    const set = [
      gl.uniform1fv,
      gl.uniform1fv,
      gl.uniform2fv,
      gl.uniform3fv,
      gl.uniform4fv,
    ];
    for (const [name, n] of Object.entries(numbers)) {
      const all = [n].flat();
      set[all.length]?.call(gl, at(name), all);
    }
    const some = stands.slice(0, MOST);
    gl.uniform1i(at("many"), some.length);
    if (some.length > 0) {
      gl.uniform4fv(
        at("stands"),
        some.flatMap((t) => [t.x, t.y, ease(t.sunk), t.size]),
      );
      gl.uniform1fv(
        at("cells"),
        some.map((t) => thingFacts.names.indexOf(t.thing)),
      );
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  private where(p: WebGLProgram, key: string): WebGLUniformLocation | null {
    const had = this.places.get(key);
    if (had !== undefined) return had;
    const is = this.gl.getUniformLocation(p, key.replace("~", ""));
    this.places.set(key, is);
    return is;
  }
}

function ease(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}
