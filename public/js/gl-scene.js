/* DJ MARKY opening: a real-time 3D render of a DJ controller and a hand, drawn by a ray-marching fragment shader (WebGL2).
   Everything is built from shapes in the shader: no image or model files. Lighting uses soft shadows, ambient occlusion and a studio
   reflection environment, so metal, rubber, fabric and skin respond to light. */
(function () {
  'use strict';
  const VERT = `#version 300 es
in vec2 aPos; void main(){ gl_Position = vec4(aPos, 0., 1.); }`;

  const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uT, uFov, uKnob, uHandE, uHandRot, uPinch, uLevel, uSpin, uFade, uFlash;
uniform vec3 uCam, uTarget;
out vec4 outC;
#define PI 3.14159265
const float TOP = 0.1;                       // height of the controller's top surface
const vec3 KN = vec3(0.0, 0.1, 0.075);       // the big master filter knob that gets turned

float h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float sdRBox(vec3 p, vec3 b, float r){ return sdBox(p, b - r) - r; }
float sdCyl(vec3 p, float r, float h, float rad){ vec2 d = vec2(length(p.xz) - r + rad, abs(p.y) - h + rad); return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - rad; }
float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2){
  vec3 ba = b - a; float l2 = dot(ba, ba); float rr = r1 - r2; float a2 = l2 - rr * rr; float il2 = 1. / l2;
  vec3 pa = p - a; float y = dot(pa, ba); float z = y - l2; vec3 w = pa * l2 - ba * y; float x2 = dot(w, w); float y2 = y * y * l2; float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
float sdEll(vec3 p, vec3 r){ float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.) / k1; }

/* material ids */
const float M_TABLE = 1., M_BODY = 2., M_CAP = 3., M_RUBBER = 4., M_JOG = 5., M_RIM = 6., M_PAD = 7., M_PLATE = 8., M_SKIN = 9., M_SLEEVE = 10., M_NAIL = 11., M_FADER = 12., M_DISP = 13.;
vec2 U(vec2 a, vec2 b){ return a.x < b.x ? a : b; }

float knobAngle(vec2 cellId){ return (h21(cellId) - .5) * 4.2; }

vec2 mapKnob(vec3 p){
  vec2 cid = vec2(clamp(floor((p.x + .3) / .15), 0., 3.), clamp(floor((p.z + .435) / .11), 0., 3.));
  vec3 q = vec3(p.x - (-.225 + cid.x * .15), p.y - TOP, p.z - (-.38 + cid.y * .11));
  float bd0 = max(length(q.xz) - .072, q.y - .058); if (bd0 > .004) return vec2(bd0, 0.);
  float a = knobAngle(cid);
  float skirt = sdCyl(q - vec3(0., .004, 0.), .042, .004, .002);
  float body = sdCyl(q - vec3(0., .0215, 0.), .0315 - .0035 * smoothstep(.01, .04, q.y) * 0. , .0175, .0035);
  if (body < .004) { float an = atan(q.z, q.x) + a; body -= .00065 * smoothstep(-.35, .35, sin(an * 36.)) * step(q.y, .036); }
  float top = sdCyl(q - vec3(0., .0405, 0.), .0245, .0012, .0008);
  body = smin(body, top, .002);
  return U(vec2(skirt, M_RUBBER), vec2(body, M_CAP));
}
vec2 mapBig(vec3 p){
  vec3 q = p - KN; float bd0 = max(length(q.xz) - .1, q.y - .07); if (bd0 > .004) return vec2(bd0, 0.);
  float skirt = sdCyl(q - vec3(0., .004, 0.), .09, .004, .002);
  float body = sdCyl(q - vec3(0., .0295, 0.), .056, .0275, .006);
  if (body < .006) { float an = atan(q.z, q.x) + uKnob; body -= .0011 * smoothstep(-.3, .3, sin(an * 48.)) * step(q.y, .047); }
  float top = sdCyl(q - vec3(0., .0585, 0.), .0465, .0016, .001);
  body = smin(body, top, .003);
  return U(vec2(skirt, M_RUBBER), vec2(body, M_CAP));
}
vec2 mapFader(vec3 p){
  float ci = clamp(floor((p.x + .3) / .15), 0., 3.); float cx = -.225 + ci * .15;
  float pos = .25 + .5 * h11(ci + 3.);
  vec3 q = vec3(p.x - cx, p.y - TOP, p.z - (.2 + .22 * pos));
  float bd0 = max(max(abs(q.x) - .028, abs(q.z) - .048), q.y - .03); if (bd0 > .004) return vec2(bd0, 0.);
  float cap = sdRBox(q - vec3(0., .012, 0.), vec3(.0145, .012, .0215), .004);
  return vec2(cap, M_FADER);
}
vec2 mapCross(vec3 p){
  vec3 q = vec3(p.x - .02, p.y - TOP, p.z - .485);
  float bd0 = max(max(abs(q.x) - .06, abs(q.z) - .03), q.y - .03); if (bd0 > .004) return vec2(bd0, 0.);
  return vec2(sdRBox(q - vec3(0., .011, 0.), vec3(.0215, .011, .0145), .004), M_FADER);
}
vec2 mapPads(vec3 p){
  float s = p.x > 0. ? 1. : -1.; vec3 q = vec3(p.x - s * .66, p.y - TOP, p.z - .39);
  float bd0 = max(max(abs(q.x) - .2, abs(q.z) - .1), q.y - .03); if (bd0 > .004) return vec2(bd0, 0.);
  vec2 id = vec2(clamp(floor((q.x + .17) / .085), 0., 3.), clamp(floor((q.z + .0425) / .085), 0., 1.));
  vec3 c = vec3(q.x - (-.1275 + id.x * .085), q.y, q.z - (-.0425 + id.y * .085 + .0425 * 0.));
  c.z = q.z - (-.0425 + id.y * .085);
  return vec2(sdRBox(c - vec3(0., .005, 0.), vec3(.0315, .005, .0315), .004), M_PAD);
}
vec2 mapCtl(vec3 p){
  vec2 r = vec2(p.y, M_TABLE);
  r = U(r, vec2(sdRBox(p - vec3(0., .05, 0.), vec3(1., .05, .56), .02), M_BODY));
  if (p.y < .2 && abs(p.x) < 1.01 && abs(p.z) < .6) {
    float s = p.x > 0. ? 1. : -1.; vec3 q = p - vec3(s * .66, TOP, 0.);
    if (length(q.xz) < .36) {
      r = U(r, vec2(sdCyl(q - vec3(0., .007, 0.), .335, .007, .003), M_RIM));
      r = U(r, vec2(sdCyl(q - vec3(0., .012, 0.), .287, .012, .004), M_JOG));
      r = U(r, vec2(sdCyl(q - vec3(0., .0135, 0.), .1, .0135, .002), M_DISP));
    }
    if (abs(p.x) < .36) {
      r = U(r, vec2(sdRBox(p - vec3(0., TOP, 0.), vec3(.345, .0016, .525), .0012), M_PLATE));
      r = U(r, mapKnob(p)); r = U(r, mapBig(p)); r = U(r, mapFader(p)); r = U(r, mapCross(p));
    }
    if (abs(p.x) > .4) r = U(r, mapPads(p));
  }
  return r;
}

vec3 hq(vec3 p){ vec3 q = p - vec3(KN.x, TOP, KN.z); q -= vec3(.30, .16, .62) * (1. - uHandE); q.xz = rot(uHandRot) * q.xz; return q; }
float chain3(vec3 q, vec3 a, vec3 b, vec3 c, vec3 d, float r0, float r1, float r2, float r3){
  float f = sdRoundCone(q, a, b, r0, r1); f = min(f, sdRoundCone(q, b, c, r1, r2)); return min(f, sdRoundCone(q, c, d, r2, r3));
}
float nailD(vec3 q, vec3 c, vec3 n){ vec3 t1 = normalize(cross(vec3(0., 1., 0.), n)); vec3 t2 = cross(n, t1); vec3 d = q - c; return sdEll(vec3(dot(d, t1), dot(d, t2), dot(d, n)), vec3(.0078, .0098, .0028)); }
vec2 mapHand(vec3 p){
  vec3 q = hq(p);
  // forearm, wrist and sleeve are always cheap to evaluate
  float arm = sdRoundCone(q, vec3(0., .082, .24), vec3(0., .076, .46), .036, .042);
  float sleeve = sdRoundCone(q, vec3(0., .074, .5), vec3(0., .05, 1.25), .06, .08);
  float bd = length(q - vec3(.04, .075, .15)) - .27;
  if (bd > .05) { vec2 r = vec2(arm, M_SKIN); return U(r, vec2(sleeve, M_SLEEVE)); }
  float skin = sdEll(q - vec3(.044, .082, .17), vec3(.082, .028, .074));                 // palm
  skin = smin(skin, sdEll(q - vec3(-.034, .07, .2), vec3(.03, .026, .05)), .03);          // thumb muscle
  skin = smin(skin, arm, .04);
  float th = chain3(q, vec3(-.04, .072, .205), vec3(-.075, .07, .145), vec3(-.087, .056, .088), vec3(-.063, .04, .028), .023, .021, .019, .0175);
  float ix = chain3(q, vec3(.04, .084, .115), vec3(.047, .093, .062), vec3(.052, .074, .018), vec3(.052, .044, -.028), .0185, .0172, .016, .0148);
  float md = chain3(q, vec3(.07, .085, .12), vec3(.084, .092, .082), vec3(.09, .07, .05), vec3(.07, .042, .014), .0185, .0172, .016, .0148);
  float rg = chain3(q, vec3(.098, .082, .125), vec3(.108, .088, .097), vec3(.108, .064, .078), vec3(.1, .044, .098), .0172, .016, .0148, .0136);
  float lt = chain3(q, vec3(.124, .078, .13), vec3(.132, .082, .106), vec3(.132, .062, .092), vec3(.125, .046, .106), .0158, .0146, .0136, .0125);
  float fingers = min(min(th, ix), min(md, min(rg, lt)));
  skin = smin(skin, fingers, .012);
  // knuckles and joint creases
  skin -= .0009 * smoothstep(.014, 0., abs(q.z - .062)) * step(q.x, .06) * step(.03, q.x) + .0007 * smoothstep(.01, 0., abs(q.z - .018)) * step(.04, q.x) * step(q.x, .095);
  vec2 r = vec2(skin, M_SKIN); r = U(r, vec2(sleeve, M_SLEEVE));
  float nl = nailD(q, vec3(.052, .0555, -.029) + vec3(.0165, 0., 0.) * 0., vec3(.9, .3, -.3));
  nl = min(nl, nailD(q, vec3(.0745, .0545, .0125), normalize(vec3(.9, .35, .2))));
  nl = min(nl, nailD(q, vec3(-.0735, .052, .028), normalize(vec3(-.9, .35, .15))));
  r = U(r, vec2(nl, M_NAIL));
  return r;
}
float handOn(){ return uHandE > .001 ? 1. : 0.; }
vec2 map(vec3 p){
  vec2 r = mapCtl(p);
  if (uHandE > .001) r = U(r, mapHand(p));
  return r;
}
vec3 calcN(vec3 p){
  vec2 e = vec2(.0006, -.0006);
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}
float softShadow(vec3 ro, vec3 rd){
  float res = 1., t = .004;
  for (int i = 0; i < 16; i++) { float h = map(ro + rd * t).x; res = min(res, 9. * h / t); t += clamp(h, .006, .09); if (res < .002 || t > 1.2) break; }
  res = clamp(res, 0., 1.); return res * res * (3. - 2. * res);
}
float calcAO(vec3 p, vec3 n){
  float occ = 0., sca = 1.;
  for (int i = 0; i < 3; i++) { float h = .006 + .03 * float(i); float d = map(p + n * h).x; occ += (h - d) * sca; sca *= .8; }
  return clamp(1. - 6. * occ, 0., 1.);
}
vec3 env(vec3 d){
  vec3 c = mix(vec3(.010, .010, .013), vec3(.045, .048, .058), smoothstep(-.3, 1., d.y));
  c += vec3(4.2, 4.0, 3.7) * smoothstep(.8, .9, dot(d, normalize(vec3(-.45, .85, .45))));
  c += vec3(1.6, 1.8, 2.3) * smoothstep(.9, .97, dot(d, normalize(vec3(.85, .3, .25))));
  c += vec3(2.4, 2.4, 2.6) * smoothstep(.88, .95, dot(d, normalize(vec3(.1, .45, -.88))));
  c += vec3(.7) * smoothstep(.93, .99, dot(d, normalize(vec3(-.9, .25, -.2))));
  return c;
}
float ggx(float nh, float r){ float a = r * r, a2 = a * a; float d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }

/* printed markings and lights on the control surface; returns emissive in rgb, ink strength in w */
vec4 paint(vec3 p, out vec3 ink){
  vec3 em = vec3(0.); float k = 0.; ink = vec3(.55, .56, .6);
  // scale rings around knobs
  vec2 cid = vec2(clamp(floor((p.x + .3) / .15), 0., 3.), clamp(floor((p.z + .435) / .11), 0., 3.));
  vec2 kq = vec2(p.x - (-.225 + cid.x * .15), p.z - (-.38 + cid.y * .11));
  float kr = length(kq); float ka = atan(kq.x, -kq.y);
  if (kr > .046 && kr < .062 && abs(p.x) < .34) {
    float deg = ka * 180. / PI; float inArc = step(abs(deg), 138.);
    float tick = smoothstep(.0014, .0007, abs(fract(deg / 27. + .5) - .5) * .0125 * 3.4 ) * step(kr, .056 + step(.5, 1. - fract(deg / 135. + .5)*0.)*0.);
    float major = step(.0005, 1.) * smoothstep(.00115, .0006, abs(fract(deg / 135. + .5) - .5) * kr * 2.4);
    k = max(k, inArc * max(tick * step(kr, .056), major * step(kr, .062)));
  }
  { vec2 bq = p.xz - KN.xz; float br = length(bq); float ba = atan(bq.x, -bq.y) * 180. / PI;
    if (br > .09 && br < .118) { float u = abs(fract(ba / 27. + .5) - .5) * br * 27. * PI / 180.; float mj = abs(fract(ba / 135. + .5) - .5) * br * 135. * PI / 180.;
      float tk = smoothstep(.0016, .0008, u) * step(br, .102); float ml = smoothstep(.0022, .0012, mj) * step(br, .116); k = max(k, step(abs(ba), 139.) * max(tk, ml)); } }
  // channel separators and fader slots
  float ci2 = clamp(floor((p.x + .3) / .15), 0., 3.); float fx = p.x - (-.225 + ci2 * .15);
  if (abs(fx) < .0035 && p.z > .19 && p.z < .43 && abs(p.x) < .34) { k = -1.; }
  if (abs(fx) < .02 && abs(fx) > .017 && p.z > .2 && p.z < .42) k = max(k, step(.5, fract((p.z - .2) / .022)) * .0 + smoothstep(.0009, .0004, abs(fract((p.z - .2) / .022) - .5) * .022 - .004) * step(fx, 0.));
  if (abs(p.z - .485) < .006 && abs(p.x - .02) < .13) k = -1.;
  // VU meters
  if (p.z > -.53 && p.z < -.43 && abs(p.x) < .31) {
    float mx = p.x - (-.225 + clamp(floor((p.x + .3) / .15), 0., 3.) * .15);
    if (abs(mx) < .007) {
      float seg = floor((p.z + .53) / .0105); float cell = fract((p.z + .53) / .0105);
      float chn = clamp(floor((p.x + .3) / .15), 0., 3.);
      float lvl = clamp(uLevel * (.55 + .45 * abs(sin(uT * 7. + chn * 1.7))), 0., 1.);
      float on = step(9. - seg, lvl * 9.);
      vec3 col = seg < 2. ? vec3(1., .25, .15) : (seg < 3.5 ? vec3(1., .8, .25) : vec3(.75, .9, 1.));
      float box = step(.12, cell) * step(cell, .86);
      em += col * (.03 + 1.6 * on) * box;
    }
  }
  // deck displays (waveform) and jog LED ring
  float s = p.x > 0. ? 1. : -1.;
  if (abs(p.x - s * .66) < .21 && p.z < -.38 && p.z > -.5) {
    float w = (p.x - s * .66 + .21) / .42; float bar = floor(w * 70.); float amp = .3 + .6 * abs(sin(bar * .45 + s)) * (.6 + .4 * h11(bar));
    float yy = (p.z + .44) / .06; float lit = step(abs(yy), amp) * step(.18, fract(w * 70.)) * step(fract(w * 70.), .82);
    float head = step(abs(w - .5), .004);
    em += (vec3(.7, .85, 1.) * lit * (w < .5 ? 1.6 : .7) + vec3(1.2) * head) * .9; k = max(k, 0.);
  }
  return vec4(em, k);
}

vec3 shade(vec3 ro, vec3 rd, float t, float mat, inout vec3 glow){
  vec3 p = ro + rd * t; vec3 n = calcN(p);
  vec3 alb = vec3(.03); float rough = .5, metal = 0., spec = .04, wrap = 0., sss = 0.; vec3 emis = vec3(0.);
  if (mat == M_TABLE) { alb = vec3(.016, .016, .018) * (.8 + .4 * h21(floor(p.xz * 380.))); rough = .5; }
  else if (mat == M_BODY || mat == M_PLATE) {
    alb = mat == M_PLATE ? vec3(.022, .023, .026) : vec3(.04, .041, .046); rough = .42; metal = .25;
    if (n.y > .9) {
      vec3 ink; vec4 pt = paint(p, ink);
      emis += pt.rgb;
      if (pt.w > 0.) { alb = mix(alb, ink * .9, pt.w); rough = .5; metal = 0.; }
      if (pt.w < 0.) { alb = vec3(.004); rough = .3; }
      n = normalize(n + vec3(.012 * (h21(floor(p.xz * 900.)) - .5), 0., .012 * (h21(floor(p.zx * 900.) + 3.) - .5)) * 0.6);
    }
  }
  else if (mat == M_CAP) { alb = vec3(.78, .79, .82); metal = 1.; rough = .3;
    vec2 kq = p.xz - KN.xz;
    if (n.y > .7) { float r = length(kq); n = normalize(n + vec3(normalize(kq + 1e-5).x, 0., normalize(kq + 1e-5).y) * .022 * sin(r * 3000.));
      vec2 d = rot(uKnob) * kq; float line = smoothstep(.0042, .003, abs(d.x)) * step(d.y, -.012) * step(-.046, d.y);
      alb = mix(alb, vec3(.97), line); metal = mix(metal, 0., line); rough = mix(.26, .4, line);
    } else { rough = .36; } }
  else if (mat == M_RUBBER) { alb = vec3(.012); rough = .65; }
  else if (mat == M_JOG) { alb = vec3(.02, .021, .024); rough = .62; vec2 q = p.xz - vec2(sign(p.x) * .66, 0.); float r = length(q); n = normalize(n + vec3(normalize(q + 1e-5).x, 0., normalize(q + 1e-5).y) * .08 * sin(r * 900.));
    vec2 d = rot(uSpin * (p.x > 0. ? 1. : -1.)) * q; float mk = smoothstep(.003, .0018, abs(d.x)) * step(d.y, -.18) * step(-.27, d.y); alb = mix(alb, vec3(.9), mk); }
  else if (mat == M_RIM) { alb = vec3(.1); metal = .9; rough = .35; vec2 q = p.xz - vec2(sign(p.x) * .66, 0.); float r = length(q);
    if (n.y > .6 && r > .295 && r < .325) { float an = atan(q.y, q.x) + uSpin * (p.x > 0. ? 1. : -1.); float dash = smoothstep(.35, .5, abs(fract(an * 72. / (2. * PI)) - .5)); float hot = pow(.5 + .5 * cos(an - uT * 2.), 6.);
      emis += vec3(.8, .9, 1.) * dash * (.35 + 1.4 * hot) * 1.1; } }
  else if (mat == M_DISP) { alb = vec3(.01); rough = .12; vec2 q = p.xz - vec2(sign(p.x) * .66, 0.); float r = length(q); float an = atan(q.y, q.x);
    emis += vec3(.8, .92, 1.) * (smoothstep(.0035, .0015, abs(r - .07)) * (.4 + .6 * step(fract((an + uSpin * 1.5) / (2. * PI) * 8.), .6)) + .06 * smoothstep(.09, .0, r)) * 1.3; }
  else if (mat == M_PAD) { vec2 pid = vec2(floor((p.x - sign(p.x) * .66 + .17) / .085), floor((p.z - .39 + .0425) / .085)); float lit = step(.55, h21(pid + sign(p.x) * 7.)); float pulse = .6 + .4 * sin(uT * 4. + pid.x * 1.3 + pid.y);
    alb = vec3(.02); rough = .35; spec = .06; if (n.y > .8) emis += vec3(.8, .9, 1.) * (lit * pulse * 1.0 + .03); }
  else if (mat == M_FADER) { alb = vec3(.03); rough = .35; metal = .3; if (n.y > .8) { float st = smoothstep(.0012, .0006, abs(p.z - (.2 + .22 * (.25 + .5 * h11(clamp(floor((p.x + .3) / .15), 0., 3.) + 3.)))) ); alb = mix(alb, vec3(.9), step(abs(fract((p.x + .3) / .15 + .5) - .5), .08) * st * 0. + st * step(abs(p.x - (-.225 + clamp(floor((p.x + .3) / .15), 0., 3.) * .15)), .011)); } }
  else if (mat == M_SKIN) { vec3 sk = vec3(.46, .29, .22); float v = h21(floor(p.xz * 1400.)) * .035; alb = sk * (.92 + v) * mix(vec3(1.), vec3(1.07, .86, .84), smoothstep(.075, .04, p.y - TOP + .1 * 0.)) ; rough = .5; spec = .035; sss = 1.; wrap = .55; }
  else if (mat == M_NAIL) { alb = vec3(.78, .55, .5); rough = .2; spec = .05; wrap = .3; }
  else if (mat == M_SLEEVE) { alb = vec3(.012, .012, .014); rough = .95; spec = .02; n = normalize(n + .05 * vec3(h21(floor(p.xz * 700.)) - .5, 0., h21(floor(p.zx * 700.)) - .5)); }

  vec3 v = -rd; vec3 col = vec3(0.);
  vec3 L1 = normalize(vec3(-.45, .85, .5)), L2 = normalize(vec3(.1, .5, -.85)), L3 = normalize(vec3(.8, .3, .25));
  float sh = softShadow(p + n * .002, L1); float ao = calcAO(p, n);
  float shR = 1.;
  vec3 c1 = vec3(4.2, 4.0, 3.7) * .8, c2 = vec3(2.4, 2.4, 2.6) * .7, c3 = vec3(1.6, 1.8, 2.3) * .35;
  vec3 F0 = mix(vec3(spec), alb, metal); vec3 dcol = alb * (1. - metal);
  float nv = max(dot(n, v), 0.);
  vec3 Ls[3] = vec3[3](L1, L2, L3); vec3 Cs[3] = vec3[3](c1 * sh, c2 * shR, c3);
  for (int i = 0; i < 3; i++) {
    vec3 l = Ls[i]; float nl = max((dot(n, l) + wrap) / (1. + wrap), 0.); vec3 hh = normalize(l + v); float nh = max(dot(n, hh), 0.);
    vec3 F = F0 + (1. - F0) * pow(1. - max(dot(hh, v), 0.), 5.);
    col += (dcol / PI * nl + F * ggx(nh, max(rough, .06)) * max(dot(n, l), 0.) * .25) * Cs[i];
  }
  vec3 refl = reflect(rd, n); vec3 Fr = F0 + (max(vec3(1. - rough), F0) - F0) * pow(1. - nv, 5.);
  float spOcc = 1.;
  col += Fr * env(refl) * ao * mix(1., spOcc, .6) * (rough < .5 ? 1. : .5);
  col += dcol * mix(vec3(.012, .012, .016), vec3(.04, .042, .05), n.y * .5 + .5) * ao * 2.4;
  if (sss > 0.) { float bl = pow(max(dot(n, -L1) * .5 + .5, 0.), 2.); col += vec3(.5, .13, .06) * alb * bl * .08 * (1. - sh * .5); col += vec3(.45, .12, .07) * alb * (1. - nv) * .035; }
  col += emis; glow += emis * .0;
  return col;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  vec3 fw = normalize(uTarget - uCam); vec3 rt = normalize(cross(fw, vec3(0., 1., 0.))); vec3 up = cross(rt, fw);
  float fl = 1. / tan(radians(uFov) * .5);
  vec3 rd = normalize(uv.x * rt + uv.y * up + fl * fw * .5 * 2.);
  float t = .02, mat = 0.; vec3 ro = uCam; bool hit = false; float tmax = 6.;
  float glowAcc = 0.;
  for (int i = 0; i < 72; i++) {
    vec3 p = ro + rd * t; vec2 d = map(p);
    if (d.x < .0004 * t) { mat = d.y; hit = true; break; }
    t += d.x * .95; if (t > tmax) break;
  }
  vec3 col;
  if (hit) { vec3 g = vec3(0.); col = shade(ro, rd, t, mat, g); }
  else col = env(rd) * .15;
  // atmosphere and light haze toward the back of the table
  col = mix(col, vec3(.01, .011, .014), 1. - exp(-t * .06));
  // simple bloom stand-in: lift very bright pixels
  col += max(col - 1.2, 0.) * .25;
  col *= uFade;
  // tone map (ACES approx), vignette, grain
  col = (col * (2.51 * col + .03)) / (col * (2.43 * col + .59) + .14);
  float vg = 1. - dot(uv * vec2(.9, 1.1), uv * vec2(.9, 1.1)) * .75; col *= clamp(vg, 0., 1.);
  col = pow(col, vec3(1. / 2.2));
  col += (h21(gl_FragCoord.xy + fract(uT) * 91.) - .5) * .018;
  col = mix(col, vec3(1.), uFlash);
  outC = vec4(col, 1.);
}`;

  function create(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); console.error('shader:', log); throw new Error(log); } return s; };
    let prog;
    try {
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { return null; }
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uRes', 'uT', 'uFov', 'uKnob', 'uHandE', 'uHandRot', 'uPinch', 'uLevel', 'uSpin', 'uFade', 'uFlash', 'uCam', 'uTarget'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
    let scale = 0.5, last = performance.now(), avg = 16, frames = 0;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2); const w = Math.max(2, Math.round(canvas.clientWidth * dpr * scale)), h = Math.max(2, Math.round(canvas.clientHeight * dpr * scale));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    function render(s) {
      resize();
      gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uT, s.t); gl.uniform1f(U.uFov, s.fov); gl.uniform1f(U.uKnob, s.knob);
      gl.uniform1f(U.uHandE, s.handE); gl.uniform1f(U.uHandRot, s.handRot); gl.uniform1f(U.uPinch, s.pinch); gl.uniform1f(U.uLevel, s.level);
      gl.uniform1f(U.uSpin, s.spin); gl.uniform1f(U.uFade, s.fade); gl.uniform1f(U.uFlash, s.flash || 0);
      gl.uniform3f(U.uCam, s.cam[0], s.cam[1], s.cam[2]); gl.uniform3f(U.uTarget, s.target[0], s.target[1], s.target[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // adapt the resolution to the device so slower phones and laptops stay smooth
      const now = performance.now(); const dt = now - last; last = now; if (dt < 500) avg = avg * .9 + dt * .1; frames++;
      if (frames % 6 === 0 && !s.noAdapt) { if (avg > 30 && scale > .28) scale = Math.max(.28, scale - .07); else if (avg < 15 && scale < .7) scale = Math.min(.8, scale + .04); }
    }
    return { render, setScale(v) { scale = v; } };
  }
  window.GLScene = { create, KN: [0, 0.1, 0.075] };
})();
