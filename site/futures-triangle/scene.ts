import { num } from "./num";
import skinUrl from "./place/skin.webp";
import skyUrl from "./place/table-sky.webp";
import sunUrl from "./place/table-sun.webp";
import roomUrl from "./place/table-room.webp";
import whereUrl from "./place/table-where.webp";
import { coming } from "../shared/arrive";
import light from "./place/light.json";
import * as code from "./glsl";
import { EYE, RING, type Force, type Point, type Ropes } from "./rope";
import {
  SHOT,
  SUN,
  SUNLIGHT,
  blur,
  frameFor,
  matrix,
  onPage,
  onTable,
  rayAt,
  type Frame,
  type V3,
} from "./view";

/** Half the thickness of a rope, and of the ring. */
const ROPE = 0.0176;
const TUBE = 0.0115;
/** The ring lies on the ropes that go through it. */
export const HIGH = 2 * ROPE + TUBE;
const LOOP = TUBE + ROPE + 0.0004;
const SIDE = 0.0174;
/** How the rope goes around the ring: from its end, under the ring, through it, over it, and away. Along, to the side, up. */
const AROUND: V3[] = [
  [RING + 0.106, SIDE * 1.05, 0.0178],
  [RING + 0.088, SIDE, 0.0182],
  [RING + 0.064, SIDE * 1.04, 0.018],
  [RING + 0.04, SIDE * 0.98, 0.0177],
  [RING + 0.018, SIDE * 0.78, 0.0176],
  [RING, SIDE * 0.55, HIGH - LOOP],
  [RING - LOOP * 0.72, SIDE * 0.28, HIGH - LOOP * 0.7],
  [RING - LOOP, 0, HIGH],
  [RING - LOOP * 0.72, -SIDE * 0.28, HIGH + LOOP * 0.7],
  [RING, -SIDE * 0.55, HIGH + LOOP],
  [RING + LOOP * 0.78, -SIDE * 0.8, HIGH + LOOP * 0.66],
  [RING + 0.041, -SIDE * 0.97, 0.05],
  [RING + 0.06, -SIDE * 1.04, 0.0305],
  [RING + 0.08, -SIDE, 0.0205],
  [RING + 0.1, -SIDE * 0.86, 0.0182],
];
const REST = code.PATH - AROUND.length;
const ALONG = 250;
const SIDES = 9;
const HAIRS = 2600;
const DUST = 220;
/** The thin line around each eye: pale, red, or black with tar. The ropes themselves are all the same. */
const DYE: Record<Force, V3> = {
  push: [0.33, 0.05, 0.03],
  pull: [0.74, 0.66, 0.5],
  weight: [0.035, 0.028, 0.024],
};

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

type Program = {
  use: () => void;
  at: (name: string) => WebGLUniformLocation | null;
};
interface Mesh {
  vao: WebGLVertexArrayObject;
  count: number;
}

/** Draws the table, the ropes and the ring. It reads where they are, and never moves them. */
export class Scene {
  frame: Frame = { x: 0.5, y: 0.5, w: 1, h: 1 };
  private programs: Record<
    | "rope"
    | "ropeSun"
    | "ring"
    | "cord"
    | "thingSun"
    | "hair"
    | "hide"
    | "table"
    | "over"
    | "dust",
    Program
  >;
  private textures: Record<
    "skin" | "metal" | "sky" | "sun" | "room" | "where",
    WebGLTexture
  >;
  private shade: { fb: WebGLFramebuffer; tex: WebGLTexture };
  private hide: { fb: WebGLFramebuffer; tex: WebGLTexture };
  private many: WebGLFramebuffer;
  private one: { fb: WebGLFramebuffer; tex: WebGLTexture };
  private colour: WebGLRenderbuffer;
  private deep: WebGLRenderbuffer;
  private rope: Mesh;
  private ring: Mesh;
  private cord: Mesh;
  private hair: Mesh;
  private ribbon: Mesh;
  private page: Mesh;
  private dust: Mesh;
  private dustAt: WebGLBuffer;
  private size: [number, number] = [0, 0];
  private specks: { p: V3; v: V3; a: number; life: number; size: number }[] =
    [];
  private shake: Record<Force, { at: number; much: number }> = {
    push: { at: 0, much: 0 },
    pull: { at: 0, much: 0 },
    weight: { at: 0, much: 0 },
  };

  static async open(canvas: HTMLCanvasElement): Promise<Scene> {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
    });
    if (!gl) throw new Error("This browser can't draw the ropes.");
    return new Scene(
      canvas,
      gl,
      await Promise.all([
        coming(picture(skinUrl)),
        coming(picture(skyUrl)),
        coming(picture(sunUrl)),
        coming(picture(roomUrl)),
        coming(picture(whereUrl)),
      ]),
    );
  }

  private constructor(
    private canvas: HTMLCanvasElement,
    private gl: WebGL2RenderingContext,
    [skin, sky, sun, room, where]: [
      HTMLImageElement,
      HTMLImageElement,
      HTMLImageElement,
      HTMLImageElement,
      HTMLImageElement,
    ],
  ) {
    const program = (vertex: string, fragment: string): Program =>
      this.build(vertex, fragment);
    this.programs = {
      rope: program(code.ROPE_V, code.ROPE_F),
      ropeSun: program(code.ROPE_V, code.NOTHING),
      ring: program(code.THING_V, code.RING_F),
      cord: program(code.THING_V, code.CORD_F),
      thingSun: program(code.THING_V, code.NOTHING),
      hair: program(code.HAIR_V, code.HAIR_F),
      hide: program(code.HIDE_V, code.HIDE_F),
      table: program(code.PAGE_V, code.TABLE_F),
      over: program(code.PAGE_V, code.OVER_F),
      dust: program(code.DUST_V, code.DUST_F),
    };
    const soft = gl.LINEAR_MIPMAP_LINEAR;
    this.textures = {
      skin: this.surface(skin, 0, 5),
      metal: this.surface(skin, 2, 3),
      sky: this.texture(sky, gl.CLAMP_TO_EDGE, soft),
      sun: this.texture(sun, gl.CLAMP_TO_EDGE, soft),
      room: this.texture(room, gl.REPEAT, gl.LINEAR),
      where: this.texture(where, gl.CLAMP_TO_EDGE, gl.LINEAR),
    };
    this.shade = this.target(
      1536,
      1206,
      gl.DEPTH_COMPONENT16,
      gl.DEPTH_COMPONENT,
      gl.UNSIGNED_SHORT,
    );
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_COMPARE_MODE,
      gl.COMPARE_REF_TO_TEXTURE,
    );
    this.hide = this.target(384, 302, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    this.one = { fb: gl.createFramebuffer(), tex: gl.createTexture() };
    this.many = gl.createFramebuffer();
    this.colour = gl.createRenderbuffer();
    this.deep = gl.createRenderbuffer();
    this.rope = this.sheet(ALONG, SIDES, (u, v) => [bunch(u), v], [2]);
    this.ribbon = this.sheet(120, 1, (u, v) => [u, v * 2 - 1], [2]);
    this.page = this.sheet(1, 1, (u, v) => [u, v], [2]);
    this.ring = this.sheet(
      132,
      22,
      (u, v) => {
        const [a, b] = [u * Math.PI * 2, v * Math.PI * 2];
        const [c, s] = [Math.cos(a), Math.sin(a)];
        // Not quite round: somebody made it by hand.
        const r =
          TUBE * (1 + 0.025 * Math.sin(a * 3 + 1) + 0.015 * Math.sin(a * 7));
        const n = [c * Math.cos(b), s * Math.cos(b), Math.sin(b)];
        return [
          c * RING + num(n, 0) * r,
          s * RING + num(n, 1) * r,
          num(n, 2) * r,
          ...n,
          u * 5,
          v,
          -s,
          c,
          0,
        ] as number[];
      },
      [3, 3, 2, 3],
    );
    this.cord = this.sheet(300, 6, cordAt, [3, 3, 2, 3]);
    this.hair = this.hairs();
    this.dustAt = gl.createBuffer();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dustAt);
    gl.bufferData(gl.ARRAY_BUFFER, DUST * 24, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    this.dust = { vao, count: 0 };
    for (let i = 0; i < 90; i++)
      this.specks.push({
        p: [
          Math.random() * 1.2 - 0.62,
          Math.random() * 0.9 - 0.42,
          0.05 + Math.random() * 0.55,
        ],
        v: [0, 0, 0],
        a: 0.03 + Math.random() ** 3 * 0.16,
        life: Infinity,
        size: 0.0022 + Math.random() ** 2 * 0.0065,
      });
  }

  // ---------- What the graphics card needs, made once ----------

  private build(vertex: string, fragment: string): Program {
    const { gl } = this;
    const p = gl.createProgram();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = gl.createShader(type);
      if (!s) throw new Error("This browser can't draw the ropes.");
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(p) ?? "program");
    const known = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string): WebGLUniformLocation | null => {
      let l = known.get(name);
      if (l === undefined)
        known.set(name, (l = gl.getUniformLocation(p, name)));
      return l;
    };
    return {
      use: () => {
        gl.useProgram(p);
      },
      at,
    };
  }
  private texture(
    image: TexImageSource,
    wrap: number,
    small: number,
  ): WebGLTexture {
    const { gl } = this;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (small !== gl.LINEAR) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, small);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_WRAP_T,
      wrap === gl.REPEAT && small === gl.LINEAR ? gl.CLAMP_TO_EDGE : wrap,
    );
    return t;
  }
  /** Two grey tiles, a height and a shade, become slopes, the shade and the height. */
  private surface(
    image: HTMLImageElement,
    tile: number,
    steep: number,
  ): WebGLTexture {
    const n = image.height;
    const c = document.createElement("canvas");
    c.width = n * 2;
    c.height = n;
    const g = c.getContext("2d", { willReadFrequently: true });
    if (!g) throw new Error("This browser can't draw the ropes.");
    g.drawImage(image, -tile * n, 0);
    const from = g.getImageData(0, 0, n * 2, n).data;
    const to = new ImageData(n, n);
    const h = (x: number, y: number): number =>
      num(from, (((y + n) % n) * n * 2 + ((x + n) % n)) * 4);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4;
        to.data[i] = 127.5 + ((h(x + 1, y) - h(x - 1, y)) / 2) * steep;
        to.data[i + 1] = 127.5 + ((h(x, y + 1) - h(x, y - 1)) / 2) * steep;
        to.data[i + 2] = num(from, (y * n * 2 + x + n) * 4);
        to.data[i + 3] = h(x, y);
      }
    const { gl } = this;
    const t = this.texture(to, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
    const more = gl.getExtension("EXT_texture_filter_anisotropic");
    if (more)
      gl.texParameteri(gl.TEXTURE_2D, more.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  }
  private target(
    w: number,
    h: number,
    inside: number,
    format: number,
    type: number,
  ): { fb: WebGLFramebuffer; tex: WebGLTexture } {
    const { gl } = this;
    const [fb, tex] = [gl.createFramebuffer(), gl.createTexture()];
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, format, type, null);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ] as const)
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      format === gl.DEPTH_COMPONENT
        ? gl.DEPTH_ATTACHMENT
        : gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      tex,
      0,
    );
    return { fb, tex };
  }
  /** A grid of nu by nv faces from a function of two numbers from 0 to 1. */
  private sheet(
    nu: number,
    nv: number,
    at: (u: number, v: number) => number[],
    parts: number[],
  ): Mesh {
    const { gl } = this;
    const points: number[] = [];
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) points.push(...at(i / nu, j / nv));
    const faces: number[] = [];
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = i * (nv + 1) + j;
        const b = a + nv + 1;
        faces.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    const stride = parts.reduce((a, b) => a + b, 0) * 4;
    let off = 0;
    parts.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off);
      off += n * 4;
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint16Array(faces),
      gl.STATIC_DRAW,
    );
    return { vao, count: faces.length };
  }
  private hairs(): Mesh {
    const { gl } = this;
    const mesh = this.sheet(4, 1, (u, v) => [u, v * 2 - 1], [2]);
    const all = new Float32Array(HAIRS * 8);
    const r = Math.random;
    for (let i = 0; i < HAIRS; i++)
      all.set(
        [
          r() ** 1.15 * 0.8,
          Math.floor(r() * 3),
          (r() - 0.5) * 3.4,
          0.003 + r() ** 2.6 * 0.021,
          r(),
          (r() - 0.35) * 1.9,
          (r() - 0.5) * 1.6,
          (r() - 0.5) * 1.5,
        ],
        i * 8,
      );
    gl.bindVertexArray(mesh.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW);
    for (const [i, off] of [
      [1, 0],
      [2, 16],
    ] as const) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, off);
      gl.vertexAttribDivisor(i, 1);
    }
    return mesh;
  }

  // ---------- Where things are on the page ----------

  /** Puts the ring's resting place at a part of the page, from 0 to 1. */
  aim(at: Point): void {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    this.frame = frameFor(w / Math.max(1, h), at);
  }
  where(p: V3): Point {
    const q = onPage(p, this.frame);
    return {
      x: q.x * this.canvas.clientWidth,
      y: q.y * this.canvas.clientHeight,
    };
  }
  under(x: number, y: number): Point {
    return onTable(
      x / this.canvas.clientWidth,
      y / this.canvas.clientHeight,
      this.frame,
      HIGH,
    );
  }

  // ---------- Dust, and a rope that shivers ----------

  /** A rope gave way: it shivers, and dust falls out of it. */
  jerk(force: Force, ropes: Ropes, t: number): void {
    const r = ropes.ropes.find((x) => x.force === force);
    if (!r) return;
    this.shake[force] = { at: t, much: 1 };
    for (let i = 0; i < 9 && this.specks.length < DUST; i++) {
      const k = Math.floor(Math.random() ** 1.5 * (r.at.length / 2 - 6)) * 2;
      const a = Math.random() * Math.PI * 2;
      const v = 0.015 + Math.random() * 0.05;
      this.specks.push({
        p: [
          num(r.at, k) + Math.cos(a) * 0.016,
          num(r.at, k + 1) + Math.sin(a) * 0.016,
          0.02 + Math.random() * 0.02,
        ],
        v: [Math.cos(a) * v, Math.sin(a) * v, 0.02 + Math.random() * 0.07],
        a: 0.14 + Math.random() * 0.3,
        life: 1 + Math.random() * 2.2,
        size: 0.0012 + Math.random() ** 2 * 0.0036,
      });
    }
  }
  /** True while dust from a rope is still in the air. */
  get dusty(): boolean {
    return this.specks.some((s) => s.life < Infinity);
  }
  drift(step: number, t: number): void {
    this.specks = this.specks.filter((s) => (s.life -= step) > 0);
    for (const s of this.specks) {
      const own = s.life < Infinity;
      const [x, y, z] = s.p;
      s.v = own
        ? [
            s.v[0] * (1 - 2.2 * step),
            s.v[1] * (1 - 2.2 * step),
            s.v[2] * (1 - 1.8 * step) - 0.012 * step,
          ]
        : [
            Math.sin(t * 0.3 + y * 9) * 0.006,
            Math.cos(t * 0.24 + x * 8) * 0.005,
            Math.sin(t * 0.2 + x * 5 + y * 7) * 0.004,
          ];
      s.p = [
        x + s.v[0] * step,
        y + s.v[1] * step,
        Math.max(0.004, z + s.v[2] * step),
      ];
    }
  }

  // ---------- One picture ----------

  /** The middle of a rope, from the end that is tied around the ring to the edge of the table. */
  private path(
    ropes: Ropes,
    force: Force,
    t: number,
  ): { path: Float32Array; side: Float32Array } {
    const r = ropes.of(force);
    const path = new Float32Array(code.PATH * 4);
    const side = new Float32Array(code.PATH * 2);
    const [c, s] = [Math.cos(r.eye), Math.sin(r.eye)];
    AROUND.forEach(([e, n, z], i) => {
      path.set(
        [ropes.ring.x + c * e - s * n, ropes.ring.y + s * e + c * n, z],
        i * 4,
      );
      side.set([-s, c], i * 2);
    });
    const shake = this.shake[force];
    const since = t - shake.at;
    const swing =
      since < 0.9
        ? shake.much * 0.0016 * Math.exp(-since * 5) * Math.sin(since * 95)
        : 0;
    const n = r.at.length / 2;
    for (let i = 0; i < REST; i++) {
      const x = (i / (REST - 1)) * (n - 1);
      const k = Math.min(n - 2, Math.floor(x));
      const u = x - k;
      const [a, b, d, e] = [
        Math.max(0, k - 1),
        k,
        k + 1,
        Math.min(n - 1, k + 2),
      ].map((j) => j * 2) as [number, number, number, number];
      const at = (o: number): number => {
        const [p, q, v, w] = [
          num(r.at, a + o),
          num(r.at, b + o),
          num(r.at, d + o),
          num(r.at, e + o),
        ];
        return (
          0.5 *
          (2 * q +
            (v - p) * u +
            (2 * p - 5 * q + 4 * v - w) * u * u +
            (3 * q - p - 3 * v + w) * u ** 3)
        );
      };
      const [dx, dy] = [
        num(r.at, d) - num(r.at, b),
        num(r.at, d + 1) - num(r.at, b + 1),
      ];
      const l = Math.hypot(dx, dy) || 1;
      const wave = swing * Math.sin((i / (REST - 1)) * Math.PI * 3);
      // The rope comes out of its eye a little to one side, and is in the middle again soon after.
      const off = i === 0 ? -SIDE * 0.42 : i === 1 ? -SIDE * 0.1 : 0;
      const j = AROUND.length + i;
      path.set(
        [
          at(0) - (dy / l) * (wave + off),
          at(1) + (dx / l) * (wave + off),
          0.0177,
        ],
        j * 4,
      );
      side.set([-dy / l, dx / l], j * 2);
    }
    for (let i = 1; i < code.PATH; i++)
      path[i * 4 + 3] =
        num(path, i * 4 - 1) +
        Math.hypot(
          num(path, i * 4) - num(path, i * 4 - 4),
          num(path, i * 4 + 1) - num(path, i * 4 - 3),
          num(path, i * 4 + 2) - num(path, i * 4 - 2),
        );
    return { path, side };
  }

  private resize(w: number, h: number): void {
    const { gl, canvas } = this;
    if (this.size[0] === w && this.size[1] === h) return;
    this.size = [w, h];
    canvas.width = w;
    canvas.height = h;
    gl.bindTexture(gl.TEXTURE_2D, this.one.tex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      w,
      h,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.one.fb);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      this.one.tex,
      0,
    );
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.many);
    for (const [b, kind, place] of [
      [this.colour, gl.RGBA8, gl.COLOR_ATTACHMENT0],
      [this.deep, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
    ] as const) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, b);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, kind, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, b);
    }
  }

  /** `sharp` is how many points for each point of the page, and `hair` how much of the loose fibres. */
  draw(ropes: Ropes, t: number, sharp: number, hair: number): void {
    const { gl, canvas, programs: P, textures: X } = this;
    this.resize(
      Math.max(1, Math.round(canvas.clientWidth * sharp)),
      Math.max(1, Math.round(canvas.clientHeight * sharp)),
    );
    const [w, h] = this.size;
    const f = this.frame;
    // On a phone a fibre is as thin as a point of the screen, so fewer of them look the same.
    const hairs = Math.round(
      HAIRS * hair * (canvas.clientWidth < 700 ? 0.35 : 1),
    );
    const view = matrix(f);
    const mid: V3 = [ropes.ring.x, ropes.ring.y, HIGH];
    const paths = ropes.ropes.map((r) => ({
      ...this.path(ropes, r.force, t),
      force: r.force,
      eye: r.eye,
    }));
    const eyes = new Float32Array(
      paths.flatMap((p) => [Math.cos(p.eye), Math.sin(p.eye)]),
    );

    const all: [string, WebGLTexture][] = [
      ["shade", this.shade.tex],
      ["room", X.room],
      ["where", X.where],
      ["skin", X.skin],
      ["sky", X.sky],
      ["sun", X.sun],
      ["hide", this.hide.tex],
      ["over", this.one.tex],
    ];
    all.forEach(([name, texture], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      for (const p of Object.values(P)) {
        p.use();
        gl.uniform1i(p.at(name), i);
      }
    });
    for (const p of Object.values(P)) {
      p.use();
      gl.uniformMatrix4fv(p.at("view"), false, view);
      gl.uniform3fv(p.at("sunway"), SUN);
      gl.uniform3fv(p.at("sunray"), SUN);
      gl.uniform3fv(p.at("sunlight"), SUNLIGHT);
      gl.uniform3f(p.at("whites"), light.sky, light.sun, light.room);
      gl.uniform3fv(p.at("eye"), SHOT.at);
      gl.uniform3fv(p.at("mid"), mid);
      gl.uniform2f(p.at("size"), w, h);
      gl.uniform1f(p.at("exposure"), EXPOSURE);
      gl.uniform1f(p.at("bySun"), 0);
    }
    const mesh = (m: Mesh, many = 1): void => {
      gl.bindVertexArray(m.vao);
      gl.drawElementsInstanced(
        gl.TRIANGLES,
        m.count,
        gl.UNSIGNED_SHORT,
        0,
        many,
      );
    };
    const run = (p: Program, i: number): void => {
      const it = paths[i];
      if (!it) return;
      gl.uniform4fv(p.at("path[0]"), it.path);
      gl.uniform2fv(p.at("side[0]"), it.side);
    };
    const things = (ring: Program, cord: Program): void => {
      ring.use();
      gl.uniform4f(
        ring.at("stand"),
        Math.cos(ropes.spin),
        Math.sin(ropes.spin),
        0,
        0,
      );
      gl.uniform2fv(ring.at("eyes[0]"), eyes);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, X.metal);
      mesh(this.ring);
      gl.bindTexture(gl.TEXTURE_2D, X.skin);
      cord.use();
      gl.uniform3f(cord.at("mid"), mid[0], mid[1], 0);
      for (const p of paths) {
        gl.uniform4f(cord.at("stand"), Math.cos(p.eye), Math.sin(p.eye), 0, 0);
        gl.uniform3fv(cord.at("dye"), DYE[p.force]);
        mesh(this.cord);
      }
    };

    // What the sun sees.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade.fb);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.viewport(0, 0, 1536, 1206);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for (const p of [P.ropeSun, P.thingSun]) {
      p.use();
      gl.uniform1f(p.at("bySun"), 1);
    }
    P.ropeSun.use();
    paths.forEach((_, i) => {
      run(P.ropeSun, i);
      mesh(this.rope, 3);
    });
    things(P.thingSun, P.thingSun);
    gl.disable(gl.DEPTH_TEST);

    // What the table can't see of the room.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.hide.fb);
    gl.viewport(0, 0, 384, 302);
    gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.DST_COLOR, gl.ZERO);
    P.hide.use();
    gl.uniform1f(P.hide.at("ring"), RING);
    gl.uniform1f(P.hide.at("kind"), 0);
    paths.forEach((_, i) => {
      run(P.hide, i);
      mesh(this.ribbon);
    });
    gl.uniform1f(P.hide.at("kind"), 1);
    mesh(this.page);

    // The ropes and the ring by themselves.
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shade.tex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.many);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    things(P.ring, P.cord);
    P.rope.use();
    paths.forEach((_, i) => {
      run(P.rope, i);
      mesh(this.rope, 3);
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    P.hair.use();
    paths.forEach((_, i) => {
      run(P.hair, i);
      mesh(this.hair, hairs);
    });
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.many);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.one.fb);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // Nobody needs these any more, so a phone doesn't have to write them to its memory.
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [
      gl.COLOR_ATTACHMENT0,
      gl.DEPTH_ATTACHMENT,
    ]);

    // The page: the table, then the ropes over it, then the dust.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    const b = blur(f);
    for (const p of [P.table, P.over]) {
      p.use();
      gl.uniform4f(p.at("frame"), f.x, f.y, f.w, f.h);
      gl.uniform4f(p.at("soft"), b.k, b.s, b.a, b.b);
      for (const [name, x, y] of [
        ["r00", 0, 0],
        ["r10", 1, 0],
        ["r01", 0, 1],
      ] as const)
        gl.uniform3fv(p.at(name), rayAt(x, y, f));
    }
    gl.disable(gl.BLEND);
    P.table.use();
    mesh(this.page);
    gl.enable(gl.BLEND);
    P.over.use();
    mesh(this.page);

    const data = new Float32Array(DUST * 6);
    this.specks.forEach((s, i) => {
      data.set([...s.p, s.a * Math.min(1, s.life), s.size / f.h, 0], i * 6);
    });
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(this.dust.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dustAt);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    P.dust.use();
    gl.drawArrays(gl.POINTS, 0, this.specks.length);
    gl.bindVertexArray(null);
  }
}
const EXPOSURE = 1.0;

/** More points where the rope bends around the ring than where it lies on the table. */
function bunch(u: number): number {
  const eye = (AROUND.length - 1) / (code.PATH - 1);
  return u < 0.3 ? (u / 0.3) * eye : eye + ((u - 0.3) / 0.7) * (1 - eye);
}
/** Nine turns of a thin line around both legs of the eye. */
function cordAt(u: number, v: number): number[] {
  const thin = 0.0019;
  const turns = 9;
  const [wide, tall] = [SIDE + ROPE + thin * 0.6, ROPE + thin * 0.6];
  const at = (x: number): V3 => {
    const a = x * turns * Math.PI * 2;
    // Flat at the top and the bottom, round at the sides.
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const k = 1 / (Math.abs(c) ** 2.6 + Math.abs(s) ** 2.6) ** (1 / 2.6);
    return [
      EYE -
        0.042 +
        (x - 0.5) * turns * thin * 2.15 +
        Math.sin(a * 0.5 + 2) * 0.0004,
      wide * c * k,
      0.0182 + tall * s * k,
    ];
  };
  const [p, q] = [at(u), at(u + 1e-4)];
  const d: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const l = Math.hypot(...d);
  const t = d.map((x) => x / l) as V3;
  const o = [0, p[1], p[2] - 0.0182];
  const along = num(o, 1) * t[1] + num(o, 2) * t[2];
  const r = [-along * t[0], num(o, 1) - along * t[1], num(o, 2) - along * t[2]];
  const m = Math.hypot(...r) || 1;
  const n = r.map((x) => x / m) as V3;
  const b = [
    t[1] * n[2] - t[2] * n[1],
    t[2] * n[0] - t[0] * n[2],
    t[0] * n[1] - t[1] * n[0],
  ];
  const [c, s] = [Math.cos(v * Math.PI * 2), Math.sin(v * Math.PI * 2)];
  const out = n.map((x, i) => x * c + num(b, i) * s) as V3;
  return [
    p[0] + out[0] * thin,
    p[1] + out[1] * thin,
    p[2] + out[2] * thin,
    ...out,
    v * 0.35,
    u * 24,
    ...t,
  ];
}
