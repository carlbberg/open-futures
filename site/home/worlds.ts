import doors from "./four-doors.webp";
import road from "../backcasting/glass.webp";
import dive from "../causal-layers/glass.webp";
import cone from "../futures-cone/glass.webp";
import ropes from "../futures-triangle/glass.webp";
import land from "../three-horizons/glass.webp";

/**
 * What each glass shows. The futures wheel is drawn live, with the same ink as the lens itself. The others are
 * pictures of the real worlds behind them.
 */
export const PHOTOS = {
  "four-doors": doors,
  "futures-cone": cone,
  backcasting: road,
  "futures-triangle": ropes,
  "three-horizons": land,
  "causal-layers": dive,
};
export type Photo = keyof typeof PHOTOS;
export type World = "futures-wheel" | Photo;

/** Six stones of ink take this many drops at most. */
export const DROPS = 96;

/** Every world is one function: a point in, with y upwards, and a colour out. */
export const WHEEL = `
uniform vec4 drops[${DROPS}]; uniform int count; uniform vec3 palette[20];
vec3 inkAt(vec2 p){
  vec2 s = p*.25;
  vec3 water = mix(vec3(1.,.95,.87), vec3(.80,.92,.91), smoothstep(-.5,.5,s.y - s.x*.4));
  vec3 c = water; float a = 0.;
  for (int i = count-1; i >= 0; i--) {
    vec4 o = drops[i]; vec2 d = p-o.xy; float l = dot(d,d), r = o.z*o.z;
    if (l < r) {
      int k = int(o.w*.5); float t = l/r/(o.w-float(k)*2.);
      if (k > 0 && t <= 1.) { a = .94; c = mix(palette[k]*(1.-.12*smoothstep(.7,1.,t)), vec3(1), .08*(1.-t)+.08*noise(p*34.)); }
      break;
    }
    p = o.xy + d*sqrt(1.-r/l);
  }
  return mix(water, c, a);
}
vec3 world(vec2 p, vec2 m){
  vec2 g = vec2(sin(p.y*7.+T*.7)+sin((p.x+p.y)*11.-T*.5), cos(p.x*6.-T*.6)+cos((p.x-p.y)*13.+T*.8));
  p += g*.004 + (vec2(noise(p*5.+3.), noise(p*5.+41.))-.5)*.05;
  // Thin lines need more than one look, unless the screen is so fine that nobody sees it.
  vec3 c = sharp > .5 ? inkAt(p) : (inkAt(p+E*vec2(-.29,-.10))+inkAt(p+E*vec2(.10,-.29))+inkAt(p+E*vec2(.29,.10))+inkAt(p+E*vec2(-.10,.29)))*.25;
  return c + vec3(1.,.97,.9)*pow(max(0., .5+.25*(g.x*.7+g.y*.7)), 9.)*.22;
}`;

/** How high a picture is in this world. The glass shows about two thirds of it. */
export const TALL = 2.2;
export const PHOTO = `
uniform sampler2D photo; uniform vec2 shape; uniform float there;
vec3 world(vec2 p, vec2 m){ return mix(fogLow, texture(photo, .5+vec2(p.x,-p.y)/shape).rgb, there); }`;
