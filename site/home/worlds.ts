import doors from "./four-doors.webp";
import road from "../backcasting/glass.webp";
import dive from "../causal-layers/glass.webp";
import cone from "../futures-cone/glass.webp";
import ropes from "../futures-triangle/glass.webp";
import land from "../three-horizons/glass.webp";
import pool from "../futures-wheel/glass.webp";

/** What each glass shows: a picture of the real world behind it. */
export const PHOTOS = {
  "futures-wheel": pool,
  "four-doors": doors,
  "futures-cone": cone,
  backcasting: road,
  "futures-triangle": ropes,
  "three-horizons": land,
  "causal-layers": dive,
};
export type World = keyof typeof PHOTOS;

/** How high a picture is in this world. The glass shows about two thirds of it. */
export const TALL = 2.2;
export const PHOTO = `
uniform sampler2D photo; uniform vec2 shape; uniform float there;
vec3 world(vec2 p, vec2 m){ return mix(fogLow, texture(photo, .5+vec2(p.x,-p.y)/shape).rgb, there); }`;
