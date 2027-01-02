import { isDrop, sizeAt, strokeAt, type Op } from "./marble";

export interface Camera {
  x: number;
  y: number;
  /** Pixels of the page for one unit of the water. */
  zoom: number;
}
export interface Ripple {
  x: number;
  y: number;
  at: number;
  strength: number;
}

/** More than this, and the oldest strokes of a finger are forgotten. */
export const MOST = 1536;
const RIPPLES = 12;

const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

/** Which ink lies at each point: walk back through everything that happened to the water. */
const INK = `#version 300 es
precision highp float;
uniform highp sampler2D ops; uniform int count; uniform int samples;
uniform vec3 palette[32]; uniform vec2 size; uniform vec3 cam;
out vec4 color;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
vec2 wobble(vec2 p){ return vec2(noise(p*5.+3.)+.5*noise(p*13.), noise(p*5.+41.)+.5*noise(p*13.+7.)) - .75; }
vec4 look(vec2 px){
  vec2 p = (px - size*.5)/cam.z + cam.xy;
  p += wobble(p)*.035;
  for (int i = count-1; i >= 0; i--) {
    vec4 a = texelFetch(ops, ivec2(i, 0), 0);
    vec2 d = p - a.xy; float l = dot(d, d), r = a.z*a.z;
    if (a.w < 0.) { p -= texelFetch(ops, ivec2(i, 1), 0).xy * exp(-l/r); continue; }
    if (l < r) {
      int k = int(a.w*.5);
      float t = l/r/(a.w - float(k)*2.);
      if (k == 0 || t > 1.) return vec4(0);
      vec3 c = palette[k];
      // Ink gathers at the edge of a drop, and its middle is thinner.
      c *= 1. - .10*smoothstep(.7, 1., t);
      c = mix(c, vec3(1), .08*(1.-t) + .09*noise(p*34.)*noise(p*90.+9.));
      return vec4(c, 1.);
    }
    p = a.xy + d*sqrt(1. - r/l);
  }
  return vec4(0);
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  if (samples == 1) { color = look(px); return; }
  color = (look(px+vec2(-.375,-.125)) + look(px+vec2(.125,-.375)) + look(px+vec2(.375,.125)) + look(px+vec2(-.125,.375)))*.25;
}`;

/** The surface: it bends what lies under it, and catches the light. */
const SURFACE = `#version 300 es
precision highp float;
uniform sampler2D ink; uniform vec2 size; uniform float time; uniform float calm;
uniform int count; uniform vec4 ripples[${RIPPLES}];
out vec4 color;
float height(vec2 q){
  float h = (sin(q.x*7.+time*.6)+sin(q.y*9.-time*.5+q.x*3.)+sin((q.x+q.y)*15.+time*.9)*.5+sin((q.x-q.y)*23.-time*1.1)*.25)*.0011*calm;
  for (int i = 0; i < count; i++) {
    vec4 w = ripples[i];
    float r = length(q - w.xy), front = w.z*.42, d = r - front;
    h += w.w*exp(-d*d*130.)*exp(-w.z*1.15)*cos(d*62.)*.014;
  }
  return h;
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  float unit = min(size.x, size.y);
  vec2 q = px/unit; float e = .002;
  float h = height(q);
  vec2 g = vec2(height(q+vec2(e,0))-h, height(q+vec2(0,e))-h)/e;
  vec2 uv = (px - g*unit*.035)/size; uv.y = 1.-uv.y;
  vec4 c = texture(ink, uv);
  vec2 s = px/size;
  vec3 water = mix(vec3(1.,.962,.905), vec3(.862,.938,.925), smoothstep(.0, 1.1, s.x*.45+s.y*.75));
  water = mix(water, vec3(.985,.985,.975), .35*exp(-dot(s-vec2(.3,.25), s-vec2(.3,.25))*5.));
  vec3 seen = c.a > .001 ? mix(water, c.rgb/c.a, c.a*.94) : water;
  seen *= 1. - dot(g, vec2(.55,.7))*.55;
  vec3 n = normalize(vec3(-g*2.2, 1.)), half_ = normalize(vec3(-.42,-.5,1.55));
  seen += vec3(1.,.98,.94)*pow(max(dot(n, half_), 0.), 190.)*.75;
  color = vec4(seen, 1.);
}`;

const need = <T>(x: T | null): T => {
  if (x === null) throw new Error("This browser can't draw the water.");
  return x;
};

export class Water {
  protected gl: WebGL2RenderingContext;
  private inkPass: WebGLProgram;
  private surface: WebGLProgram;
  private ops: WebGLTexture;
  protected ink: WebGLTexture;
  private frame: WebGLFramebuffer;
  private data = new Float32Array(MOST * 2 * 4);
  private inkSize = [0, 0];

  constructor(
    readonly canvas: HTMLCanvasElement,
    private palette: number[],
    keep = false,
  ) {
    this.gl = need(
      canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: keep,
      }),
    );
    const gl = this.gl;
    this.inkPass = this.program(INK);
    this.surface = this.program(SURFACE);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.ops = need(gl.createTexture());
    this.set(this.ops, gl.NEAREST);
    this.ink = need(gl.createTexture());
    this.set(this.ink, gl.LINEAR);
    this.frame = need(gl.createFramebuffer());
  }

  protected set(t: WebGLTexture, filter: number): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  protected program(fragment: string): WebGLProgram {
    const gl = this.gl;
    const p = need(gl.createProgram());
    for (const [kind, code] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = need(gl.createShader(kind));
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, "p");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(gl.getProgramInfoLog(p) ?? "The water didn't start.");
    return p;
  }

  /** Draws which ink lies where. Only needed when the ink or the camera moved. */
  drawInk(ops: Op[], cam: Camera, now: number, quality: number, fine: boolean) {
    const gl = this.gl;
    const w = Math.max(1, Math.round(this.canvas.width * quality));
    const h = Math.max(1, Math.round(this.canvas.height * quality));
    const all = ops.slice(-MOST);
    all.forEach((o, i) => {
      const drop = isDrop(o);
      this.data.set(
        [o.x, o.y, drop ? sizeAt(o, now) : o.r, drop ? o.ink * 2 + o.full : -1],
        i * 4,
      );
      if (!drop) {
        const done = strokeAt(o, now);
        this.data.set([o.dx * done, o.dy * done, 0, 0], (MOST + i) * 4);
      }
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.ops);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA32F,
      MOST,
      2,
      0,
      gl.RGBA,
      gl.FLOAT,
      this.data,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    if (this.inkSize[0] !== w || this.inkSize[1] !== h) {
      this.inkSize = [w, h];
      gl.bindTexture(gl.TEXTURE_2D, this.ink);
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
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        this.ink,
        0,
      );
      gl.bindTexture(gl.TEXTURE_2D, this.ops);
    }
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.inkPass);
    const at = (n: string) => gl.getUniformLocation(this.inkPass, n);
    gl.uniform1i(at("ops"), 0);
    gl.uniform1i(at("count"), all.length);
    gl.uniform1i(at("samples"), fine && all.length < 600 ? 4 : 1);
    gl.uniform3fv(at("palette"), this.palette);
    gl.uniform2f(at("size"), w, h);
    // A canvas that isn't on the page has no size there, so one pixel is one pixel.
    const css =
      this.canvas.width / (this.canvas.clientWidth || this.canvas.width);
    gl.uniform3f(at("cam"), cam.x, cam.y, cam.zoom * css * quality);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Draws the water over the ink. This one runs all the time. */
  drawSurface(ripples: Ripple[], cam: Camera, now: number, still: boolean) {
    const gl = this.gl;
    const { width, height, clientWidth, clientHeight } = this.canvas;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.useProgram(this.surface);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.ink);
    const at = (n: string) => gl.getUniformLocation(this.surface, n);
    const w = clientWidth || width;
    const h = clientHeight || height;
    const unit = Math.min(w, h);
    const live = still
      ? []
      : ripples.filter((r) => r.at <= now).slice(-RIPPLES);
    gl.uniform1i(at("ink"), 0);
    gl.uniform2f(at("size"), width, height);
    gl.uniform1f(at("time"), still ? 0 : now);
    gl.uniform1f(at("calm"), 1);
    gl.uniform1i(at("count"), live.length);
    if (live.length > 0)
      gl.uniform4fv(
        at("ripples"),
        live.flatMap((r) => [
          ((r.x - cam.x) * cam.zoom + w / 2) / unit,
          ((r.y - cam.y) * cam.zoom + h / 2) / unit,
          now - r.at,
          r.strength,
        ]),
      );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  free(): void {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
