/**
 * What each glass shows. Every world is one function: a point in, a colour out. `p` is the point,
 * with y upwards, and `m` is where the glass looks, so a world can answer to it.
 */
export type World =
  | "futures-wheel"
  | "four-doors"
  | "futures-cone"
  | "backcasting"
  | "futures-triangle"
  | "three-horizons"
  | "causal-layers";

/** Six stones of ink take this many drops at most. */
export const DROPS = 96;

const WHEEL = `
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

const DOORS = `
vec3 skyOf(int i){ return i==0?vec3(1.,.72,.62):i==1?vec3(1.,.86,.52):i==2?vec3(.68,.84,1.):vec3(.66,.93,.76); }
vec3 slabOf(int i){ return i==0?vec3(.93,.36,.33):i==1?vec3(.91,.64,.23):i==2?vec3(.25,.47,.80):vec3(.20,.58,.37); }
vec3 behind(int i, vec2 q){
  vec3 s = skyOf(i); vec3 c = mix(vec3(1.,.98,.93), s, smoothstep(-.5,.45,q.y));
  float sun = length(q-vec2(.04,.17));
  if (i==0) { // Everything is higher.
    for (int k=0;k<5;k++){ float x=-.17+float(k)*.085, h=-.25+.32*hash(vec2(float(k),2.)); c = mix(c, vec3(.80,.24,.25)+.07*float(k), f(box(q-vec2(x,h-.5), vec2(.036,.5)))); }
  } else if (i==1) { // The sun goes down on dry hills.
    c = mix(c, vec3(1.,.55,.2), f(sun-.09)); c = mix(c, vec3(.55,.33,.16), f(q.y+.18-.05*sin(q.x*14.))); c = mix(c, vec3(.36,.21,.13), f(q.y+.32-.04*sin(q.x*20.+2.)));
  } else if (i==2) { // Rows, all the same.
    vec2 g = vec2(mod(q.x+.05,.1)-.05, mod(q.y+.02,.13)-.065);
    if (q.y < .2) c = mix(c, vec3(.20,.36,.62), f(box(g, vec2(.032,.04))));
  } else { // Water where a street was, and something new on it.
    c = mix(c, vec3(1.,.95,.6), f(sun-.07)); c = mix(c, vec3(.15,.55,.52), f(q.y+.15)); c += .12*step(q.y,-.15)*step(.82,sin(q.y*70.+sin(q.x*20.+T)*1.5));
    c = mix(c, vec3(.10,.32,.25), f(length((q-vec2(-.06,-.12))*vec2(1.,1.5))-.07));
  }
  return c;
}
vec3 world(vec2 p, vec2 m){
  float base = -.56;
  vec3 wall = mix(vec3(.90,.80,.67), vec3(.99,.94,.85), smoothstep(-.6,.9,p.y));
  float beam = smoothstep(.32,.40,abs(fract((p.x+p.y*.42)*.62+.1)-.5));
  wall += beam*vec3(.07,.06,.03)*smoothstep(-.7,.4,p.y);
  wall = mix(wall, wall*vec3(.86,.90,.90), f(p.y+.17)); wall *= 1.-.16*f(abs(p.y+.17)-.008);
  wall += (fbm(p*9.)-.5)*.03;
  float up = base-p.y; // down on the floor
  vec3 floor_ = mix(vec3(.76,.58,.42), vec3(.56,.38,.27), smoothstep(0.,.9,up));
  float z = .5/(up+.32);
  floor_ *= 1.-.13*smoothstep(.93,.99,abs(fract(p.x*z*1.7)*2.-1.)) + .06*(hash(vec2(floor(p.x*z*1.7),1.))-.5);
  vec3 c = p.y > base ? wall : floor_;
  c = mix(c, vec3(.97,.94,.88), f(max(abs(p.y-base-.035)-.035, -1.))); // skirting
  c *= 1.-.22*exp(-abs(up)*22.);
  float n = floor(p.x/.68+2.);
  for (int j=-1;j<=1;j++) {
    int i = int(n)+j; if (i<0||i>3) continue;
    float cx = (float(i)-1.5)*.68; vec2 q = p-vec2(cx,0.);
    float o = .10+.78*exp(-pow((cx-m.x)/.42,2.)); o += .02*sin(T*.8+float(i)*2.);
    vec3 glow = skyOf(i);
    if (up > 0.) { // light on the floor
      float wide = .20+up*.55; float in_ = smoothstep(.05,-.05,abs(q.x-up*.25)-wide);
      c = mix(c, c*.5+glow*.66, in_*o*exp(-up*1.7)*.85);
    }
    vec2 b = q-vec2(0.,-.02); float hh = .54;
    float fr = box(b-vec2(0.,.035), vec2(.265,hh+.035));
    c *= 1.-.25*exp(-max(fr,0.)*26.)*step(base,p.y);
    if (p.y > base) {
      c = mix(c, mix(vec3(.86,.80,.71), vec3(1.,.985,.95), smoothstep(-.27,-.2,b.x)), f(fr));
      c = mix(c, vec3(1.,.985,.95), f(box(b-vec2(0.,hh+.085), vec2(.30,.022))));
      c *= 1.-.2*f(abs(box(b,vec2(.215,hh)))-.006);
    }
    float hole = f(max(box(b,vec2(.205,hh)), base-p.y));
    vec3 in3 = behind(i, vec2(b.x, b.y)); in3 *= 1.-.35*exp(-(.205-abs(b.x))*30.);
    c = mix(c, in3, hole);
    float w = .41*(1.-o*.74), t = (b.x+.205)/w; // the door itself, on its hinges at the left
    float grow = t*o*.085;
    float sd = max(max(-t,t-1.)*w, max(b.y-hh-grow*.6, -hh-grow-b.y));
    c *= 1.-.35*o*hole*exp(-max(t-1.,0.)*w*9.)*step(1.,t);
    vec3 k = slabOf(i)*(1.-.30*o)*(1.+.12*smoothstep(-.5,.5,b.y));
    vec2 u = vec2(t, (b.y+hh)/(2.*hh)); vec2 pn = vec2(abs(fract(u.x*2.)-.5), abs(fract(u.y*3.)-.5));
    float pd = max(pn.x-.33, pn.y-.38); k *= 1.+.16*smoothstep(.03,.0,abs(pd))*(pn.x>.3?-1.:1.);
    k += .5*f(length(vec2((t-.88)*w, b.y+.03))-.017)*vec3(1.,.8,.4);
    c = mix(c, k, f(sd));
  }
  return c;
}`;

const CONE = `
vec3 world(vec2 p, vec2 m){
  vec3 c = mix(vec3(.13,.17,.38), vec3(.025,.035,.11), smoothstep(-.7,1.,p.y));
  c += .07*fbm(p*1.6+T*.02)*vec3(.5,.5,1.);
  vec2 sg = floor(p*26.); float st = hash(sg);
  if (p.y>-.5) c += step(.985,st)*smoothstep(.5,.1,length(fract(p*26.)-.5))*(.35+.3*sin(T*1.5+st*90.))*smoothstep(-.5,.2,p.y);
  vec2 lamp = vec2(-1.28,.16); vec2 d = p-lamp; float len = length(d);
  vec2 to = m+vec2(.35,.03+.1*sin(T*.35))-lamp; float aim = atan(to.y,to.x);
  float a = abs(atan(d.y,d.x)-aim); float ahead = step(0.,d.x);
  float w1 = 1.-smoothstep(.10,.125,a), w2 = 1.-smoothstep(.25,.285,a), w3 = 1.-smoothstep(.43,.48,a);
  float fade = 1./(1.+len*.42);
  float light = ahead*fade*(w1*.46+w2*.30+w3*.17);
  float dust = .82+.36*fbm(vec2(len*3.-T*.25, atan(d.y,d.x)*9.));
  c += light*dust*mix(vec3(.45,.55,1.),vec3(1.,.88,.55),w2*.6+w1*.4)*.62;
  // Everything that could be is there already. The light only finds some of it.
  float cell = .31; vec2 g = floor(p/cell);
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) {
    vec2 id = g+vec2(x,y); float h = hash(id+7.), h2 = hash(id+31.), h3 = hash(id+77.);
    vec2 at = (id+.5+(vec2(h,h2)-.5)*.62)*cell + vec2(0.,.012*sin(T*.9+h*30.));
    if (at.x < -.92 || at.y < -.44) continue;
    vec2 q = p-at; float s = .040+.035*h3; float an = h*6.28+T*.12*(h2-.5);
    q = mat2(cos(an),-sin(an),sin(an),cos(an))*q; float e1;
    int k = int(h2*5.);
    if (k==0) e1 = length(q)-s; else if (k==1) e1 = box(q,vec2(s*.8))-.006; else if (k==2) e1 = abs(length(q)-s*.85)-s*.24;
    else if (k==3) e1 = max(length(q)-s, -(length(q-vec2(s*.55,s*.2))-s*.85)); else e1 = max(abs(q.x)*.866+q.y*.5, -q.y)-s*.62;
    vec2 v = at-lamp; float b = abs(atan(v.y,v.x)-aim); float seen = (1.-smoothstep(.10,.16,b))*.45+(1.-smoothstep(.24,.32,b))*.33+(1.-smoothstep(.40,.52,b))*.24;
    vec3 hue = .56+.44*cos(6.283*(h3*.9+vec3(.02,.36,.62)));
    c = mix(c, mix(vec3(.12,.15,.33), hue*1.12, clamp(seen*1.25,0.,1.)), f(e1)*(.35+.65*clamp(seen*1.6,0.,1.)));
    c += hue*exp(-max(e1,0.)*26.)*seen*.16;
  }
  float sea = -.52+.008*sin(p.x*9.+T);
  if (p.y < sea) {
    vec3 w = mix(vec3(.05,.08,.21), vec3(.02,.03,.09), smoothstep(-.5,-1.3,p.y));
    float gl = smoothstep(.62,1.,sin(p.y*110.+sin(p.x*6.+T)*2.+T*.8))*exp((p.y+.52)*3.);
    w += gl*vec3(.9,.75,.45)*exp(-pow((p.x-m.x-.35)*1.1,2.))*.42; c = w;
  }
  float cliff = p.y+.50-.20*smoothstep(-.86,-1.25,p.x)+.02*noise(p*18.); c = mix(c, vec3(.03,.035,.09), f(max(cliff, p.x+.84+.05*noise(p*9.))));
  vec2 t = p-vec2(-1.28,-.10); float tw = .075-.022*(t.y+.2)/.4;
  float tower = max(abs(t.x)-tw, abs(t.y)-.21);
  vec3 tc = mix(vec3(.93,.91,.88), vec3(.80,.22,.20), step(.5,fract(t.y*4.8+.2)))*(.38+.42*smoothstep(-.07,.07,t.x));
  c = mix(c, tc, f(tower));
  c = mix(c, vec3(.10,.10,.18), f(min(box(p-lamp+vec2(0.,.045),vec2(.085,.010)), max(abs(p.x-lamp.x)*.8+(p.y-lamp.y-.10), .045-(p.y-lamp.y)))));
  c += vec3(1.,.86,.5)*(1.1*exp(-len*24.)+.35*exp(-len*6.));
  return c;
}`;

const ROAD = `
const float H = .13;
float bend(float z){ return .62*sin(z*.55+.4)-.24; }
vec3 world(vec2 p, vec2 m){
  float up = p.y-H;
  vec3 c = mix(vec3(1.,.67,.42), vec3(.86,.36,.44), smoothstep(0.,.32,up)); c = mix(c, vec3(.36,.21,.50), smoothstep(.2,.75,up)); c = mix(c, vec3(.12,.10,.32), smoothstep(.6,1.5,up));
  vec2 sp = p-vec2(.10,H+.035); float sd = length(sp);
  c += vec3(1.,.6,.3)*exp(-sd*3.2)*.5; c = mix(c, vec3(1.,.93,.72), f(sd-.115));
  float cl = fbm(vec2(p.x*1.2+T*.01, p.y*6.)); c = mix(c, vec3(1.,.62,.52), smoothstep(.52,.78,cl)*smoothstep(.05,.3,up)*smoothstep(1.,.3,up)*.55);
  float r1 = .10+.13*noise(vec2(p.x*1.7+5.,1.))+.03*noise(vec2(p.x*7.,3.)); c = mix(c, vec3(.60,.29,.46), f(up-r1*smoothstep(.0,.5,abs(p.x-.1))));
  float r2 = .03+.10*noise(vec2(p.x*2.6+15.,8.)); c = mix(c, vec3(.36,.18,.38), f(up-r2*smoothstep(.0,.6,abs(p.x-.1))));
  if (up < 0.) {
    float z = .34/-up; float x = p.x*z; float off = x-bend(z)-.10*z*exp(-z*.01);
    c = mix(vec3(.17,.10,.25), vec3(.62,.30,.40), smoothstep(1.,14.,z));
    c *= .9+.22*noise(vec2(x*4.,z*7.))*smoothstep(12.,1.,z);
    float e2 = E*z; float road = clamp(.5-(abs(off)-.40)/max(e2,.004),0.,1.);
    vec3 rc = mix(vec3(.36,.27,.44), vec3(.98,.64,.50), smoothstep(1.,12.,z));
    c = mix(c, rc, road);
    float dash = step(.5,fract(z*1.6))*(1.-smoothstep(.014,.014+max(e2,.004),abs(off)))*smoothstep(10.,3.,z); c = mix(c, vec3(1.,.86,.62), dash*.8);
    c = mix(c, vec3(1.,.8,.6), (1.-smoothstep(.0,.02+e2,abs(abs(off)-.385)))*.35*smoothstep(10.,2.,z));
  }
  // The lamps light up from the far end, and come towards us.
  float turn = mod(T*.85, 15.);
  for (int i=8;i>=0;i--) {
    float k = float(i), z = .62*pow(1.42,k), side = mod(k,2.)<.5?1.:-1.;
    float on = smoothstep(0.,.8,turn-(8.-k))*(1.-smoothstep(13.6,14.8,turn));
    vec2 foot = vec2((bend(z)+.10*z+side*.52)/z, H-.34/z); float s = 1./z;
    vec2 q = (p-foot)/s; float pole = box(q-vec2(0.,.27), vec2(.011,.27));
    float arm = box(q-vec2(-side*.05,.535), vec2(.06,.009)); vec2 lp = q-vec2(-side*.10,.50);
    float e2 = E/s; float cover = clamp(.5-min(pole,arm)/e2,0.,1.);
    c = mix(c, mix(vec3(.07,.04,.13), vec3(.45,.22,.34), smoothstep(2.,12.,z)), cover);
    if (up < 0.) { vec2 pool = q-vec2(-side*.10,0.); c += on*vec3(1.,.62,.28)*.55*exp(-dot(pool*vec2(2.4,9.),pool*vec2(2.4,9.))); }
    float bulb = length(lp*vec2(1.,1.25))-.036; c = mix(c, mix(vec3(.30,.20,.34), vec3(1.,.96,.78), on), clamp(.5-bulb/e2,0.,1.));
    c += on*vec3(1.,.64,.28)*(.55*exp(-max(bulb,0.)*13.)+.16*exp(-max(bulb,0.)*3.6));
  }
  return c;
}`;

const ROPE = `
vec2 along(vec2 p, vec2 a, vec2 b, float slack){ // how far on the rope, and how far beside it
  vec2 d = b-a; float l = length(d); d /= l; vec2 q = p-a; float t = dot(q,d), s = dot(q,vec2(-d.y,d.x));
  s += slack*sin(clamp(t/l,0.,1.)*3.1416); return vec2(t,s);
}
vec3 rope(vec3 c, vec2 r, vec3 dye){
  float w = .088; if (r.x < .10) return c; float e1 = abs(r.y)-w*(1.+.05*sin(r.x*46.));
  float x = clamp(r.y/w,-1.,1.); float round_ = sqrt(1.-x*x*.96);
  float tw = fract(r.x*7.2+x*.62); float groove = smoothstep(.0,.20,tw)*smoothstep(1.,.80,tw);
  vec3 k = dye*(.42+.62*round_)*(.58+.46*groove); k += .14*pow(max(0.,1.-abs(x+.42)*1.9),2.)*groove;
  k *= .92+.16*noise(vec2(r.x*60.+x*16.,x*9.));
  return mix(c, k, f(e1));
}
vec3 world(vec2 p, vec2 m){
  vec3 c = mix(vec3(.90,.45,.31), vec3(.97,.61,.41), smoothstep(-1.2,1.2,p.y+p.x*.3)); c *= .95+.09*fbm(p*7.)+.05*noise(p*70.);
  float chalk = min(abs(length(p)-.62), abs(length(p)-1.25)); vec2 A = vec2(.25,2.5), B = vec2(-2.6,-1.35), C2 = vec2(2.6,-1.15);
  c = mix(c, vec3(1.,.95,.86), (1.-smoothstep(.012,.024,chalk))*(.35+.5*noise(p*38.)));
  vec2 k = m*.62+vec2(sin(T*1.1)+sin(T*2.3)*.5, cos(T*.9)+sin(T*1.9)*.5)*.022;
  vec2 off = vec2(-.05,.075);
  float sl = .05*sin(T*1.3);
  vec2 a = along(p,k,A,sl+k.x*.10), b = along(p,k,B,-.05+k.y*.12), d = along(p,k,C2,.05-sl);
  vec2 q = p+off; float sh = min(abs(along(q,k,A,sl+k.x*.10).y), min(abs(along(q,k,B,-.05+k.y*.12).y)+step(along(q,k,B,0.).x,0.), abs(along(q,k,C2,.05-sl).y)+step(along(q,k,C2,0.).x,0.)));
  if (along(q,k,A,0.).x<0.) sh = min(abs(along(q,k,B,-.05+k.y*.12).y)+step(along(q,k,B,0.).x,0.), abs(along(q,k,C2,.05-sl).y)+step(along(q,k,C2,0.).x,0.));
  sh = min(sh, abs(length(q-k)-.20)); c *= 1.-.42*(1.-smoothstep(.04,.17,sh));
  c = rope(c,a,vec3(1.,.82,.30)); c = rope(c,b,vec3(.24,.50,.86)); c = rope(c,d,vec3(1.,.95,.86));
  float ring = length(p-k); float rw = .052; float rx = (ring-.20)/rw; float dome = sqrt(max(0.,1.-rx*rx));
  vec2 dir = (p-k)/max(ring,.001); float hl = dot(dir*rx, vec2(-.6,.8));
  vec3 rc = vec3(.45,.12,.14)*(.5+.7*dome)+vec3(1.,.8,.7)*pow(max(0.,hl*.8+dome*.35),5.)*.7;
  c = mix(c, rc, f(abs(ring-.20)-rw));
  // Each rope runs through the ring and is bound just outside of it.
  for (int i=0;i<3;i++){ vec2 r = i==0?a:i==1?b:d; vec3 dye = i==0?vec3(.86,.60,.12):i==1?vec3(.12,.30,.62):vec3(.84,.74,.62);
    float bd = box(vec2(r.x-.32,r.y), vec2(.05,.100))-.01; c = mix(c, dye*(.6+.5*sqrt(max(0.,1.-r.y*r.y/.0121)))*(.8+.25*step(.5,fract(r.x*42.))), f(bd)); }
  return c;
}`;

const HILLS = `
float oldHill(float x){ return -.02-.62*smoothstep(-1.6,1.5,x)+.05*sin(x*2.3+1.)+.02*sin(x*6.); }
float midHill(float x){ return -.36+.40*exp(-x*x*.75)+.04*sin(x*3.1); }
float newHill(float x){ return -.42+.82*smoothstep(-1.3,2.2,x)+.05*sin(x*2.+2.); }
vec3 world(vec2 p, vec2 m){
  float u = smoothstep(-1.7,1.7,p.x);
  vec3 c = mix(mix(vec3(1.,.80,.55),vec3(.80,.95,.93),u), mix(vec3(.86,.62,.55),vec3(.33,.68,.86),u), smoothstep(0.,1.2,p.y));
  vec2 s = p-vec2(-.35+m.x*1.05,.60-.10*m.x*m.x); float sd = length(s);
  c += vec3(1.,.8,.5)*.35*exp(-sd*2.6); c = mix(c, vec3(1.,.97,.83), f(sd-.115));
  float cl = fbm(p*vec2(1.5,4.)+vec2(T*.02,0.)); c = mix(c, vec3(1.), smoothstep(.55,.75,cl)*smoothstep(.25,.6,p.y)*.6);
  // What is being born: far away, and growing towards the right.
  float h = newHill(p.x); vec3 k = mix(vec3(.62,.80,.72), vec3(.16,.62,.52), u); k = mix(k, k*.72, smoothstep(0.,-.6,p.y-h));
  for (int j=-1;j<=1;j++){ float id = floor(p.x/.15)+float(j), x = (id+.5+.4*(hash(vec2(id,3.))-.5))*.15, g = smoothstep(-.9,1.5,x)*(.6+.6*hash(vec2(id,9.))); vec2 q = p-vec2(x,newHill(x)-.01);
    c = mix(c, vec3(.20,.42,.36), f(box(q-vec2(0.,.05*g),vec2(.006,.05*g)))*step(.05,g));
    vec3 leaf = mix(vec3(.10,.52,.42), hash(vec2(id,5.))>.68?vec3(.98,.52,.56):vec3(.35,.76,.48), .75); q.x += .006*sin(T+id)*g;
    c = mix(c, leaf*(.88+.3*smoothstep(-.06,.06,q.y-.13*g-q.x*.4)), f(length((q-vec2(0.,.135*g))*vec2(1.,.86))-.072*g)*step(.05,g)); }
  c = mix(c, k, f(p.y-h));
  // What carries one into the other.
  h = midHill(p.x); k = mix(vec3(.95,.66,.32), vec3(.52,.76,.34), smoothstep(-.9,.9,p.x)); k = mix(k*1.04, k*.74, smoothstep(0.,-.55,p.y-h));
  for (int j=-1;j<=1;j++){ float id = floor(p.x/.24)+float(j), x = (id+.5+.5*(hash(vec2(id,13.))-.5))*.24, g = exp(-x*x*.6)*(.7+.5*hash(vec2(id,19.))); vec2 q = p-vec2(x,midHill(x)-.01);
    if (hash(vec2(id,23.))>.45) { float e1 = max(abs(q.x)*2.1+q.y-.26*g, -q.y); c = mix(c, mix(vec3(.55,.42,.16),vec3(.20,.46,.26),smoothstep(-.6,.8,x))*(q.x<0.?1.18:.92), f(e1*.45)); }
    else { float e1 = min(box(q-vec2(0.,.04*g),vec2(.055*g,.04*g)), max(abs(q.x)+(q.y-.145*g), .078*g-q.y)); c = mix(c, q.y>.08*g?vec3(.78,.28,.22):vec3(1.,.95,.86), f(e1)); } }
  float row = smoothstep(.75,1.,sin((p.y-h)*60.+p.x*4.)); c = mix(c, k*(1.-.10*row), f(p.y-h));
  // What is ending: near, tall on the left, bare, and gone on the right.
  h = oldHill(p.x); k = mix(vec3(.62,.30,.16), vec3(.42,.34,.20), smoothstep(-1.4,1.2,p.x)); k = mix(k*1.1, k*.55, smoothstep(0.,-.7,p.y-h));
  for (int j=-1;j<=1;j++){ float id = floor(p.x/.36)+float(j), x = (id+.5+.5*(hash(vec2(id,33.))-.5))*.36, g = (1.-smoothstep(-1.,.9,x))*(.75+.5*hash(vec2(id,39.))); if (g<.06) continue;
    vec2 q = (p-vec2(x,oldHill(x)-.02))/g; float e1 = box(q-vec2(0.,.17),vec2(.014-.018*q.y,.19));
    for (int b=0;b<4;b++){ float sg = mod(float(b),2.)<.5?1.:-1.; vec2 a = vec2(0.,.13+.055*float(b)); vec2 d = normalize(vec2(sg*.8,.75)); vec2 r = q-a; float t = clamp(dot(r,d),0.,.17-.022*float(b)); e1 = min(e1, length(r-d*t)-.0075); }
    c = mix(c, vec3(.27,.13,.11), clamp(.5-e1*g/E,0.,1.)); }
  c = mix(c, k*(.93+.12*noise(p*vec2(40.,14.))), f(p.y-h));
  // Its last leaves.
  for (int j=0;j<7;j++){ float fj = float(j), t = fract(T*.05+hash(vec2(fj,51.))); vec2 at = vec2(-1.5+1.9*hash(vec2(fj,57.))+t*.9+.05*sin(t*22.+fj), .55-t*1.0); vec2 q = p-at; float an = t*14.+fj; q = mat2(cos(an),-sin(an),sin(an),cos(an))*q; c = mix(c, mix(vec3(.86,.36,.14),vec3(.96,.66,.22),hash(vec2(fj,61.))), f(length(q*vec2(1.,2.1))-.024)*(1.-smoothstep(.8,1.,t))); }
  return c;
}`;

const DIVE = `
float fish(vec2 q, float s){ q /= s; float b = length(q*vec2(1.,2.3))-.5; vec2 t = q-vec2(-.62,0.); float tail = max(abs(t.y)-.10-(-t.x)*.9, max(t.x-.2,-t.x-.24)); return min(b,tail)*s*.5; }
vec3 world(vec2 p, vec2 m){
  float top = .56+.018*sin(p.x*7.+T)+.010*sin(p.x*17.-T*1.4);
  if (p.y > top) {
    vec3 c = mix(vec3(1.,.90,.74), vec3(.55,.83,.90), smoothstep(.5,1.4,p.y)); c = mix(c, vec3(1.), smoothstep(.55,.75,fbm(p*vec2(1.6,4.)+T*.02))*.7);
    vec2 q = p-vec2(.16,.60+.012*sin(T)); q = mat2(1.,.05*sin(T*.8),-.05*sin(T*.8),1.)*q;
    c = mix(c, vec3(1.,.99,.95), f(max(max(-q.x+.012, q.x*1.55+q.y-.36), .06-q.y))); c = mix(c, vec3(.98,.76,.35), f(max(max(q.x+.012, -q.x*2.4+q.y-.30), .08-q.y)));
    c = mix(c, vec3(.35,.18,.14), f(box(q-vec2(0.,.17),vec2(.006,.19))));
    c = mix(c, vec3(.84,.26,.20), f(max(length(q*vec2(.55,1.))-.115, q.y-.035))); return c;
  }
  float d = top-p.y;
  vec3 c = mix(vec3(.38,.84,.82), vec3(.08,.50,.60), smoothstep(0.,.55,d)); c = mix(c, vec3(.03,.22,.38), smoothstep(.45,1.2,d)); c = mix(c, vec3(.015,.06,.17), smoothstep(1.1,2.0,d));
  float ray = pow(max(0.,sin((p.x+d*.38)*5.+sin(T*.2)*1.2)*.5+.5),3.)*.6+pow(max(0.,sin((p.x+d*.32)*11.-T*.25)*.5+.5),4.)*.4; c += ray*vec3(.65,.95,.75)*.26*exp(-d*1.5);
  c += .55*exp(-d*60.)*vec3(.9,1.,.95); c = mix(c, vec3(.84,.26,.20)*.6, f(max(length((p-vec2(.16,.60+.012*sin(T)))*vec2(.55,1.))-.115, 0.))*.9);
  // Near the top, quick and bright, all going the same way.
  for (int j=0;j<16;j++){ float fj=float(j), h=hash(vec2(fj,3.)), h2=hash(vec2(fj,8.)); float sp=.10+.05*h; float x = mod(h2*4.6+T*sp,4.6)-2.3; vec2 at = vec2(x, .40-.42*h+.02*sin(T*1.5+fj)); float s=.085+.05*h2; vec3 k = h>.6?vec3(1.,.73,.25):h>.3?vec3(1.,.45,.34):vec3(1.,.95,.84); c = mix(c, k*(.85+.3*smoothstep(-.02,.03,p.y-at.y)), f(fish(p-at,s))*.95); }
  // Further down it is slower, and it makes its own light.
  for (int j=0;j<7;j++){ float fj=float(j), h=hash(vec2(fj,23.)), h2=hash(vec2(fj,28.)); vec2 at = vec2(-1.9+3.9*(fj+.5*h)/7.+.05*sin(T*.3+fj), -.22-.36*h2+.05*sin(T*.45+fj*2.)); vec2 q=p-at; float s=.075+.055*h; float pu=1.+.07*sin(T*1.6+fj);
    vec3 k = h>.5?vec3(.98,.60,.86):vec3(.60,.78,1.); float bell = max(length(q*vec2(1./pu,1.15*pu))-s, -q.y-.012*sin(q.x*90.)); c += k*.20*exp(-max(length(q)-s,0.)*9.);
    c = mix(c, k*(.55+.55*smoothstep(0.,s,q.y)), f(bell)*.80);
    if (q.y<0. && q.y>-s*3.4) { float wv=sin(q.y*26.+T*1.7+fj)*.012; float th=abs(mod(q.x+wv+s*.25,s*.5)-s*.25)-.0028; c = mix(c,k*.9, f(max(th,abs(q.x)-s*.72))*(1.+q.y/(s*3.4))*.7); } }
  // At the bottom lies something old and very large.
  vec2 w = p-vec2(.10+.10*sin(T*.10),-1.12+.02*sin(T*.35)); w.y -= .035*sin(T*.5-w.x*1.6)*smoothstep(.2,-1.2,w.x);
  // Its back and its belly: high at the head, and thin towards the tail.
  float tx = clamp((w.x+1.05)/1.70,0.,1.); float hi = .30*pow(sin(3.1416*pow(tx,.78)*.5+.0),1.3)*sqrt(max(0.,1.-pow(max(tx-.62,0.)/.38,2.6))); float mid = .10*(1.-tx)*(1.-tx)-.02;
  float thick2 = hi+.018*step(tx,.98); float body = max((abs(w.y-mid)-thick2)*.8, abs(w.x+.20)-.85);
  vec2 tl = w-vec2(-1.08,.085); tl.x += abs(tl.y)*.55; float tail = max(length(tl*vec2(1.,.46)-vec2(-.03,0.))-.105, -(length(tl-vec2(-.20,0.))-.10));
  vec2 fn = w-vec2(.12,-.20); fn = mat2(.80,.60,-.60,.80)*fn; float fin = length(fn*vec2(1.,3.1)+vec2(.16,0.))-.20;
  float whale = min(body,tail); vec3 wk = mix(vec3(.10,.25,.44), vec3(.30,.53,.72), smoothstep(-.20,.28,w.y));
  float line = mid-.075+.05*tx; float belly = smoothstep(.012,-.012,w.y-line)*smoothstep(-.62,.05,w.x);
  wk = mix(wk, vec3(.62,.77,.84)*(.70+.30*smoothstep(.25,.45,abs(fract((w.y-line)*17.)-.5)*1.9))*(.75+.6*smoothstep(-.30,-.05,w.y)), belly);
  c += vec3(.10,.30,.46)*.55*exp(-max(whale,0.)*3.2); c = mix(c, wk, f(whale)*.96);
  c = mix(c, mix(vec3(.08,.20,.36),vec3(.20,.40,.58),smoothstep(-.06,.05,fn.y)), f(fin*.5)*.97);
  vec2 ey = w-vec2(.30,line+.045); c = mix(c, wk*.55, f(length(ey*vec2(1.,1.2))-.030)); c = mix(c, vec3(.02,.05,.12), f(length(ey)-.017)); c = mix(c, vec3(1.), f(length(ey-vec2(.005,.006))-.005));
  float bed = p.y+1.72-.06*sin(p.x*2.)-.03*sin(p.x*7.); c = mix(c, vec3(.02,.05,.12), f(bed));
  for (int j=0;j<9;j++){ float fj=float(j), t=fract(T*.06+hash(vec2(fj,71.))); vec2 at=vec2(-1.6+3.2*hash(vec2(fj,73.))+.02*sin(t*40.),-1.5+t*2.0); float r=.010+.012*hash(vec2(fj,79.)); c += (1.-smoothstep(.002,.006,abs(length(p-at)-r)))*.5*vec3(.7,.95,1.); }
  return c;
}`;

export const WORLDS: Record<World, string> = {
  "futures-wheel": WHEEL,
  "four-doors": DOORS,
  "futures-cone": CONE,
  backcasting: ROAD,
  "futures-triangle": ROPE,
  "three-horizons": HILLS,
  "causal-layers": DIVE,
};
