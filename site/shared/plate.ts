import { coming } from "./arrive";

/**
 * Shows a rendered place. The light comes in pieces, one picture for each lamp or sky, and is added up here. So
 * each one can be turned up and down, and it still falls where it should. With a depth picture, the place moves a
 * little when the eye does. `site/art/kit.py` makes the pictures.
 */
export interface Place {
  /** One picture for each group of lights, in linear light as a square root. */
  lights: string[];
  depth?: string;
  /** Width by height of the pictures. */
  aspect: number;
  /** What the brightest value stands for. From `pack` in kit.py. */
  white: number;
  /** More code for this place. It must have `vec3 more(vec3 light, vec2 uv, float near)`, and works in linear light. */
  glsl?: string;
}
export interface View {
  /** How bright each light is. 1 is as it was rendered. */
  weights: ArrayLike<number>;
  /** The colour of each light, if it isn't as rendered: r, g, b for each one. */
  tints?: ArrayLike<number>;
  /** Where the eye is, from -1 to 1. */
  eye?: readonly [number, number];
  /** How far the nearest thing moves, as a part of the width. Over 0.03, edges start to smear. */
  depth?: number;
  /** The middle of the view in the picture, from 0 to 1, and how close it is. 1 fills the page. */
  at?: readonly [number, number];
  zoom?: number;
  exposure?: number;
  /** Seconds, for `glsl`. */
  time?: number;
  /** Numbers for `glsl`, by name: one, or a list of 2, 3 or 4. */
  more?: Record<string, number | readonly number[]>;
}

const VERTEX = `#version 300 es
in vec2 p; out vec2 at; void main(){ at = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;

const head = (lights: number, depth: boolean): string => `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 at; out vec4 color;
uniform sampler2D light[${String(lights)}]; ${depth ? "uniform sampler2D far;" : ""}
uniform float weight[${String(lights)}]; uniform vec3 tint[${String(lights)}];
uniform vec4 frame; uniform vec3 eye; uniform float white, exposure, T; uniform vec2 size;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i = floor(p), g = fract(p); g = g*g*(3.-2.*g);
  return mix(mix(hash(i),hash(i+vec2(1,0)),g.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),g.x), g.y); }
float fbm(vec2 p){ return noise(p)*.53+noise(p*2.03+7.)*.27+noise(p*4.1+19.)*.13+noise(p*8.3+3.)*.07; }
/** AgX, close to what Blender does. After Benjamin Wrensch, https://iolite-engine.com/blog_posts/minimal_agx_implementation */
vec3 agx(vec3 c){
  c = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c,0.);
  c = clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);
  vec3 a = c*c, b = a*a; c = 15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
  float l = dot(c,vec3(.2126,.7152,.0722)); c = l+1.12*(pow(max(c,0.),vec3(1.18))-l);
  c = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
  return clamp(c,0.,1.); }
`;

const main = (lights: number, depth: boolean, more: boolean): string => `
void main(){
  vec2 uv = frame.xy+(vec2(at.x,1.-at.y)-.5)*frame.zw; float near = 0.;
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  ${
    depth
      ? // Walks from the front to the back, and stops at the first thing that is really there.
        `vec2 way = eye.xy*eye.z; vec2 best = uv; float last = 1.;
  for (int i = 0; i <= 40; i++) { float h = 1.-float(i)/40.; vec2 q = uv+way*h; float d = textureLod(far,q,0.).r;
    if (d >= h) { float a = last, b = h; for (int k = 0; k < 4; k++) { float m = (a+b)*.5; if (textureLod(far,uv+way*m,0.).r >= m) b = m; else a = m; } best = uv+way*b; near = b; break; } last = h; best = q; }
  uv = best;`
      : ""
  }
  vec3 c = vec3(0.), l;
  ${Array.from({ length: lights }, (_, i) => `if (weight[${String(i)}] > 0.) { l = textureGrad(light[${String(i)}],uv,dx,dy).rgb; c += l*l*weight[${String(i)}]*tint[${String(i)}]; }`).join("\n  ")}
  c *= white; ${more ? "c = more(c, uv, near);" : ""}
  c = agx(c*exposure); color = vec4(c+(hash(gl_FragCoord.xy+fract(T)*61.)-.5)/200.,1.);
}`;

const picture = (url: string): Promise<HTMLImageElement> =>
  new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => {
      ok(i);
    };
    i.onerror = () => {
      no(new Error(`The picture ${url} didn't come.`));
    };
    i.src = url;
  });

export class Plate {
  private program: WebGLProgram;
  private spots = new Map<string, WebGLUniformLocation | null>();
  private last: View = { weights: [] };

  private constructor(
    private canvas: HTMLCanvasElement,
    private gl: WebGL2RenderingContext,
    private place: Place,
    pictures: HTMLImageElement[],
  ) {
    const n = place.lights.length;
    const code =
      head(n, Boolean(place.depth)) +
      (place.glsl ?? "") +
      main(n, Boolean(place.depth), Boolean(place.glsl));
    const program = gl.createProgram();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, code],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("This browser can't draw the place.");
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    this.program = program;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    pictures.forEach((image, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        gl.LINEAR_MIPMAP_LINEAR,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    });
    gl.uniform1iv(
      this.spot("light[0]"),
      place.lights.map((_, i) => i),
    );
    if (place.depth) gl.uniform1i(this.spot("far"), n);
  }

  /** Loads the pictures. A device holds at least 16, so a place has at most 15 lights and a depth. */
  static async open(canvas: HTMLCanvasElement, place: Place): Promise<Plate> {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) throw new Error("This browser can't draw the place.");
    const urls = [...place.lights, ...(place.depth ? [place.depth] : [])];
    return new Plate(
      canvas,
      gl,
      place,
      await Promise.all(urls.map((u) => coming(picture(u)))),
    );
  }

  private spot(name: string): WebGLUniformLocation | null {
    let s = this.spots.get(name);
    if (s === undefined) {
      s = this.gl.getUniformLocation(this.program, name);
      this.spots.set(name, s);
    }
    return s;
  }

  /** The part of the picture that is seen: its middle, and its width and height. */
  private frame(v: View): [number, number, number, number] {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const page = w / Math.max(1, h);
    const zoom = v.zoom ?? 1;
    const wide = Math.min(1, page / this.place.aspect) / zoom;
    const high = Math.min(1, this.place.aspect / page) / zoom;
    // Leaves room at the edges for the eye to move.
    const room = 2 * (v.depth ?? 0);
    const [fw, fh] = [wide * (1 - room), high * (1 - room)];
    const keep = (c: number, s: number): number =>
      Math.min(1 - s / 2 - room / 2, Math.max(s / 2 + room / 2, c));
    const [x, y] = v.at ?? [0.5, 0.5];
    return [keep(x, fw), keep(y, fh), fw, fh];
  }

  /** Where a point of the picture is on the page, in pixels. `near` is its value in the depth picture. */
  where(x: number, y: number, near = 0): { x: number; y: number } {
    const v = this.last;
    const [cx, cy, w, h] = this.frame(v);
    const [ex, ey] = v.eye ?? [0, 0];
    const d = (v.depth ?? 0) * near;
    return {
      x: ((x - ex * d - cx) / w + 0.5) * this.canvas.clientWidth,
      y: ((y - ey * d - cy) / h + 0.5) * this.canvas.clientHeight,
    };
  }

  draw(v: View, sharpness = Math.min(2, devicePixelRatio)): void {
    const { gl, canvas } = this;
    this.last = v;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight].map((n) =>
      Math.max(1, Math.round(n * sharpness)),
    ) as [number, number];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    const n = this.place.lights.length;
    gl.uniform1fv(
      this.spot("weight[0]"),
      Array.from({ length: n }, (_, i) => v.weights[i] ?? 0),
    );
    gl.uniform3fv(
      this.spot("tint[0]"),
      Array.from({ length: n * 3 }, (_, i) => v.tints?.[i] ?? 1),
    );
    gl.uniform4fv(this.spot("frame"), this.frame(v));
    gl.uniform3f(
      this.spot("eye"),
      v.eye?.[0] ?? 0,
      v.eye?.[1] ?? 0,
      v.depth ?? 0,
    );
    gl.uniform1f(this.spot("white"), this.place.white);
    gl.uniform1f(this.spot("exposure"), v.exposure ?? 1);
    gl.uniform1f(this.spot("T"), v.time ?? 0);
    gl.uniform2f(this.spot("size"), w, h);
    for (const [name, value] of Object.entries(v.more ?? {})) {
      const at = this.spot(name);
      const a = typeof value === "number" ? [value] : value;
      if (a.length === 1) gl.uniform1fv(at, a);
      else if (a.length === 2) gl.uniform2fv(at, a);
      else if (a.length === 3) gl.uniform3fv(at, a);
      else gl.uniform4fv(at, a);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
