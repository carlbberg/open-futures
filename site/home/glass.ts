import { DROPS, PHOTO, TALL, WHEEL, type Photo, type World } from "./worlds";

export interface Shot {
  world: World;
  /** The middle and the radius of the glass, in pixels of the page. */
  x: number;
  y: number;
  r: number;
  /** Where it looks, in the world behind it. */
  look: { x: number; y: number };
  /** Pixels of the page for one unit of that world. */
  zoom: number;
  time: number;
  /** How much of the picture has come out of the fog, from 0 to 1. */
  there: number;
  fog: [number[], number[]];
  /** How much fog lies around the glass. None makes a picture that is only the world. */
  thick: number;
  /** Only this far from the glass, in pixels. A new world spreads out from there. */
  reach: number;
  /** The ink of the futures wheel: x, y, size, and which ink. */
  drops: Float32Array;
  /** Keeps words readable: the fog is thicker on this part of the page (x, y, w, h). */
  words: [number, number, number, number];
}

const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform vec2 size; uniform vec3 glass; uniform vec2 look; uniform float zoom; uniform float T;
uniform vec3 fogTop, fogLow; uniform float thick; uniform float sharp; uniform float reach; uniform vec4 words;
out vec4 color; float E;
float hash(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x*7.13+p.y); }
float noise(vec2 p){ vec2 i = floor(p), g = fract(p); g = g*g*(3.-2.*g);
  return mix(mix(hash(i), hash(i+vec2(1,0)), g.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), g.x), g.y); }
float fbm(vec2 p){ return noise(p)*.53+noise(p*2.03+7.)*.27+noise(p*4.1+19.)*.13+noise(p*8.3+3.)*.07; }
float box(vec2 p, vec2 b){ vec2 d = abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
/** From a distance to how much of the pixel is covered. */
float f(float d){ return clamp(.5-d/E, 0., 1.); }
`;

const MAIN = `
void main(){
  vec2 px = vec2(gl_FragCoord.x, size.y-gl_FragCoord.y); vec2 o = px-glass.xy; float d = length(o), r = glass.z;
  float edge = clamp(reach-d, 0., 1.); if (edge <= 0.) discard;
  E = 1.3/zoom; float q = d/r; bool in_ = d < r;
  vec2 at = vec2(o.x,-o.y)/zoom*(in_ ? .90+.34*pow(q,7.) : 1.) + look;
  vec3 c = world(at, look);
  vec2 s = px/size;
  vec2 u = vec2(px.x, px.y)/min(size.x,size.y);
  float mist = fbm(u*1.7+vec2(T*.018,-T*.008)+fbm(u*2.3-T*.012)*.8);
  vec3 fog = mix(fogTop, fogLow, smoothstep(0.,1.,s.y+(mist-.5)*.35));
  fog += (mist-.5)*.13;
  // The world shows through where the fog is thin, but never behind the words.
  vec2 wd = abs(px-(words.xy+words.zw*.5))-words.zw*.5; float near = length(max(wd,0.));
  float thin = (.10+.42*smoothstep(.44,.70,mist))*smoothstep(0.,size.y*.16,near)*exp(-max(d-r,0.)/r*.55);
  vec3 out_ = mix(fog, c, thin);
  out_ *= 1.-.34*exp(-max(length(o-vec2(0.,r*.09))-r*.97,0.)/(r*.10));
  vec3 in3 = c; vec2 dir = o/max(d,.001);
  in3 *= 1.-.42*smoothstep(.80,1.,q)*smoothstep(-.6,1.,dot(dir,vec2(.5,.8))+.4);
  float rim = smoothstep(.945,.972,q)*(1.-smoothstep(.985,1.,q));
  in3 = mix(in3, vec3(1.), rim*(.20+.75*pow(max(dot(dir,vec2(-.62,-.78)),0.),2.5)+.42*pow(max(dot(dir,vec2(.62,.78)),0.),5.)));
  float shine = smoothstep(.90,.86,length(o/r-vec2(.02,.03)))*smoothstep(.80,.90,length(o/r-vec2(.10,.13)))*pow(max(dot(dir,vec2(-.70,-.71)),0.),4.);
  in3 += shine*.24;
  float cover = clamp(r-d+.5, 0., 1.);
  c = mix(mix(c, out_, thick), mix(c, in3, thick), cover);
  c += (hash(px+fract(T)*61.)-.5)*.012;
  color = vec4(c, 1.)*edge;
}`;

const need = <T>(x: T | null): T => {
  if (x === null) throw new Error("This browser can't draw the pictures.");
  return x;
};

export class Glass {
  private gl: WebGL2RenderingContext;
  private made = new Map<string, WebGLProgram>();
  private photos = new Map<Photo, { texture: WebGLTexture; aspect: number }>();
  constructor(
    private canvas: HTMLCanvasElement,
    private palette: number[],
  ) {
    const gl = need(
      canvas.getContext("webgl2", { alpha: false, antialias: false }),
    );
    this.gl = gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Made when it is first needed, as a phone takes a moment for it. */
  make(world: World): WebGLProgram {
    const kind = world === "futures-wheel" ? "ink" : "photo";
    const old = this.made.get(kind);
    if (old) return old;
    const gl = this.gl;
    const program = need(gl.createProgram());
    for (const [type, code] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, HEAD + (kind === "ink" ? WHEEL : PHOTO) + MAIN],
    ] as const) {
      const shader = need(gl.createShader(type));
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      if (
        !gl.getShaderParameter(shader, gl.COMPILE_STATUS) &&
        !gl.isContextLost()
      )
        throw new Error(`${world}: ${gl.getShaderInfoLog(shader) ?? ""}`);
    }
    gl.bindAttribLocation(program, 0, "p");
    gl.linkProgram(program);
    this.made.set(kind, program);
    return program;
  }

  /** A picture has come. Until then, its world is only fog. */
  show(world: Photo, image: HTMLImageElement): void {
    const gl = this.gl;
    const texture = need(gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    const set = (what: number, to: number): void => {
      gl.texParameteri(gl.TEXTURE_2D, what, to);
    };
    set(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    // Behind the fog, the picture goes on as in a mirror.
    set(gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    set(gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    this.photos.set(world, {
      texture,
      aspect: image.naturalWidth / image.naturalHeight,
    });
  }

  /** A small square picture, for the tray. */
  snap(s: Shot, side: number): ImageData {
    const gl = this.gl;
    const [to, frame] = [gl.createTexture(), gl.createFramebuffer()];
    gl.bindTexture(gl.TEXTURE_2D, to);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      side,
      side,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      to,
      0,
    );
    this.draw(s, 1, side, side);
    const up = new Uint8Array(side * side * 4);
    gl.readPixels(0, 0, side, side, gl.RGBA, gl.UNSIGNED_BYTE, up);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    gl.deleteTexture(to);
    // The graphics card counts its rows from below.
    const picture = new ImageData(side, side);
    for (let y = 0; y < side; y++)
      picture.data.set(
        up.subarray((side - 1 - y) * side * 4, (side - y) * side * 4),
        y * side * 4,
      );
    return picture;
  }

  /** `scale` is the number of drawn pixels for one pixel of the page. */
  draw(
    s: Shot,
    scale: number,
    width = this.canvas.width,
    height = this.canvas.height,
  ): void {
    const gl = this.gl;
    gl.viewport(0, 0, width, height);
    const program = this.make(s.world);
    gl.useProgram(program);
    const at = (n: string) => gl.getUniformLocation(program, n);
    gl.uniform2f(at("size"), width, height);
    gl.uniform3f(at("glass"), s.x * scale, s.y * scale, s.r * scale);
    gl.uniform2f(at("look"), s.look.x, s.look.y);
    gl.uniform1f(at("zoom"), s.zoom * scale);
    gl.uniform1f(at("T"), s.time);
    gl.uniform3fv(at("fogTop"), s.fog[0]);
    gl.uniform3fv(at("fogLow"), s.fog[1]);
    gl.uniform1f(at("thick"), s.thick);
    gl.uniform1f(at("sharp"), scale > 1.6 ? 1 : 0);
    gl.uniform1f(at("reach"), Math.min(1e6, s.reach * scale));
    gl.uniform4fv(
      at("words"),
      s.words.map((n) => n * scale),
    );
    if (s.world === "futures-wheel") {
      gl.uniform4fv(at("drops"), s.drops);
      gl.uniform1i(at("count"), Math.min(DROPS, s.drops.length / 4));
      gl.uniform3fv(at("palette"), this.palette);
    } else {
      const photo = this.photos.get(s.world);
      gl.bindTexture(gl.TEXTURE_2D, photo?.texture ?? null);
      gl.uniform1i(at("photo"), 0);
      gl.uniform2f(at("shape"), TALL * (photo?.aspect ?? 1), TALL);
      gl.uniform1f(at("there"), photo ? s.there : 0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
