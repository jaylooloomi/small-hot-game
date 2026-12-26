/**
 * 實心紋理：每種水果用「物件座標 → 顏色／粗糙度／高低」的函式描述整顆果實內部，
 * 因此任何角度、任何位置的切面都會露出正確的果肉、籽與果核。
 */
export const COMMON_GLSL = /* glsl */ `
uniform float uSeed;
uniform sampler2D uRad;
uniform vec3 uSkin;
uniform vec3 uSkin2;
uniform vec3 uFlesh;
uniform vec3 uFlesh2;
uniform vec3 uTune;
uniform float uGold;
varying vec3 vP;
varying float vPart;
varying vec3 vExtra;
const float TAU = 6.2831853;

struct Surf { vec3 col; float rough; float h; float coat; float glow; };

vec3 hash3(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float hash1(vec3 p) {
  p = fract(p * .1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash1(i), hash1(i + vec3(1,0,0)), f.x), mix(hash1(i + vec3(0,1,0)), hash1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash1(i + vec3(0,0,1)), hash1(i + vec3(1,0,1)), f.x), mix(hash1(i + vec3(0,1,1)), hash1(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .29 + noise(p * 4.3 + 19.) * .16; }
/** x：最近距離、y：與次近點的差（細胞邊界）、z：細胞亂數 */
vec3 cells(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float a = 9., b = 9., id = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z);
    vec3 h = hash3(i + g + uSeed);
    vec3 r = g + .15 + h * .7 - f;
    float d = dot(r, r);
    if (d < a) { b = a; a = d; id = h.x; } else if (d < b) b = d;
  }
  return vec3(sqrt(a), sqrt(b) - sqrt(a), id);
}
/** 繞果軸排列的籽：回傳正規化距離（< 1 為籽內） */
float ringSeeds(float a, float y, float r, float rho, float n, float dy, float r0, float dr, vec3 size) {
  float best = 9.;
  vec2 c = floor(vec2(a / TAU * n, y / dy));
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    vec2 g = c + vec2(i, j);
    vec3 h = hash3(vec3(mod(g.x, n), g.y + 50., uSeed));
    float ac = (g.x + .5 + (h.x - .5) * .5) * TAU / n;
    float yc = (g.y + .5 + (h.y - .5) * .5) * dy;
    vec3 q = vec3((a - ac) * r, y - yc, rho - r0 - dr * h.z) / size;
    q.x *= 1. + .35 * q.z;
    best = min(best, length(q));
  }
  return best;
}
float inside(float d, float edge) { float w = max(fwidth(d), .02); return 1. - smoothstep(edge - w, edge + w, d); }
float surfaceRadius(vec3 p) {
  vec3 d = normalize(p + 1e-5);
  return texture2D(uRad, vec2(atan(d.z, d.x) / TAU + .5, acos(clamp(d.y, -1., 1.)) / 3.14159265)).r;
}
float seedDome(float s) { return sqrt(max(0., 1. - s * s)); }
`;

/** 每支 family 實作 fruit(p, cut)：p 為果實座標，y 為果軸。 */
export const FAMILY_GLSL: Record<string, string> = {
  watermelon: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, t = len / rs;
  vec3 q = p + uSeed;
  if (!cut) {
    float n = fbm(q * 5.) - .5;
    float f = abs(fract(a / TAU * 11. + n * .5 + .12 * sin(p.y * 5. + uSeed)) - .5) * 2.;
    float dark = smoothstep(.42, .56, f + (fbm(q * 13.) - .5) * .55);
    vec3 c = mix(uSkin * (.85 + .4 * fbm(q * 9.)), uSkin2 * (.7 + .7 * fbm(q * 16.)), dark);
    return Surf(c, .3, .004 * n, .55, 0.);
  }
  float g = fbm(q * 7.), grain = noise(q * 46.);
  vec3 flesh = mix(uFlesh, uFlesh2, g * .55 + grain * .2) * (1.06 - .14 * smoothstep(.3, .9, t));
  float s = ringSeeds(a, p.y, length(p.xz), t * 1.25, 17., .17, .68, .24, vec3(.043, .075, .078));
  float seed = inside(s, 1.) * smoothstep(.2, .26, d) * smoothstep(.22, .34, length(p.xz));
  float vein = noise(vec3(a * 9., p.y * 3., 3.)) * .08;
  vec3 c = mix(flesh, vec3(.93, .95, .78), 1. - smoothstep(.09 + vein * .5, .2 + vein, d));
  c = mix(uSkin * 1.05, c, smoothstep(.018, .07, d));
  c = mix(uSkin2, c, smoothstep(.008, .022, d));
  c = mix(c, flesh * .72, inside(s, 1.35) * smoothstep(.2, .26, d) * smoothstep(.22, .34, length(p.xz)));
  c = mix(c, vec3(.022, .012, .01), seed);
  return Surf(c, mix(.34, .18, seed), .006 * grain + .012 * g + seed * .03 * seedDome(s), .75, .16 * (1. - seed));
}`,
  citrus: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  if (!cut) {
    vec3 c = cells(p * 15.);
    float pore = 1. - smoothstep(.1, .42, c.x);
    vec3 col = mix(uSkin, uSkin2, fbm(q * 2.2) * .8) * (1. - .16 * pore);
    col = mix(col, vec3(.42, .5, .16), smoothstep(.985, 1., normalize(p).y) * .7);
    return Surf(col, .36, -.012 * pore + .01 * fbm(q * 8.), .5, .03);
  }
  float n = 10. + floor(fract(uSeed * 3.7) * 3.);
  float w = a / TAU * n + (noise(vec3(p.y * 3., r * 3., uSeed)) - .5) * .22;
  float sid = mod(floor(w), n);
  float side = (.5 - abs(fract(w) - .5)) * TAU / n * r;
  float rim = d - .1 - uTune.x - .035 * noise(vec3(a * 5., p.y * 4., uSeed));
  float core = r - .055 - .02 * noise(vec3(a * 3., p.y * 5., 1.));
  // 圓角：三個邊界距離的平滑最小值
  float k = 26.;
  float m = -log(exp(-k * side) + exp(-k * rim) + exp(-k * core)) / k + .018;
  vec3 dir = normalize(p);
  vec3 v = cells(dir * 13. + sid * 3. + dir.yzx * len * 3.2);
  float dome = smoothstep(0., .3, v.y);
  vec3 pulp = mix(uFlesh, uFlesh2, .2 + .55 * v.z * dome) * (.86 + .3 * dome);
  pulp = mix(pulp * .9, pulp * 1.12, smoothstep(.1, .8, len / rs));
  vec3 pith = mix(vec3(1., .97, .88), uFlesh2, .16);
  float in_ = smoothstep(.006, .024, m);
  vec3 c = mix(pith, pulp, in_);
  c = mix(uSkin, c, smoothstep(.022, .045, d));
  float pip = ringSeeds(a, p.y, r, r, n * .5, .5, .17, .04, vec3(.045, .1, .06));
  float ps = inside(pip, 1.) * in_;
  c = mix(c, vec3(.96, .88, .66), ps);
  return Surf(c, mix(.62, .16, in_), in_ * (.009 * dome + .012) + ps * .02, in_ * .95, .2 * in_ + .05);
}`,
  kiwi: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len;
  vec3 q = p + uSeed;
  if (!cut) {
    float f = noise(vec3(q.x * 42., q.y * 13., q.z * 42.)), g = fbm(q * 5.);
    vec3 col = mix(uSkin2, uSkin, f * .6 + g * .5);
    return Surf(col, .92, .014 * f, .0, .02);
  }
  float rho = length(p * vec3(1., .72, 1.));
  float wob = noise(vec3(cos(a) * 5., sin(a) * 5., p.y * 3.));
  float ray = noise(vec3(cos(a) * 17., sin(a) * 17., p.y * 5. + rho));
  vec3 flesh = mix(uFlesh, uFlesh2, .22 + .4 * ray * smoothstep(.72, .24, rho) + .15 * noise(q * 30.));
  flesh = mix(flesh, uFlesh * .82, smoothstep(.45, .75, rho) * .55);
  float core = 1. - smoothstep(.15 + .05 * wob, .26 + .07 * wob, rho);
  vec3 c = mix(flesh, vec3(.96, .95, .78), core * .93);
  c = mix(c, uFlesh2, (1. - smoothstep(.0, .05, abs(rho - .29 - .05 * wob))) * .55);
  float s = ringSeeds(a, p.y, length(p.xz), rho, 25., .115, .315, .15, vec3(.024, .05, .048));
  float seed = inside(s, 1.) * smoothstep(.1, .16, length(p.xz));
  c = mix(c, vec3(.02, .014, .012), seed);
  c = mix(uSkin2, c, smoothstep(.01, .026, d));
  return Surf(c, mix(.24, .15, seed), .012 * ray + .008 * noise(q * 40.) + seed * .02 * seedDome(s), .9, .2 * (1. - seed));
}`,
  dragon: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float rs = surfaceRadius(p), len = length(p), d = rs - len;
  vec3 q = p + uSeed;
  if (!cut) {
    float g = fbm(q * 4.);
    vec3 col = mix(uSkin, uSkin * vec3(1., .5, .8), g);
    col = mix(col, uSkin2, smoothstep(.6, .85, g) * .35);
    return Surf(col, .4, .02 * g, .3, .04);
  }
  vec3 v = cells(p * 9.5);
  float s = v.x / .235;
  float seed = inside(s, .8 + .35 * v.z) * smoothstep(.1, .13, d);
  float g = noise(q * 24.);
  vec3 c = mix(uFlesh, uFlesh2, g * .7);
  c = mix(c * .93, c, smoothstep(.1, .3, d));
  c = mix(c, uSkin, 1. - smoothstep(.055, .1, d + .02 * (noise(q * 9.) - .5)));
  c = mix(c, vec3(.018, .014, .016), seed);
  return Surf(c, mix(.3, .2, seed), .012 * g + seed * .012, .8, .13 * (1. - seed));
}`,
  strawberry: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  if (!cut) {
    vec3 dir = normalize(p);
    float row = acos(clamp(dir.y, -1., 1.)) * 7.6;
    float id = floor(row), n = max(4., floor(24. * sin((id + .5) / 7.6)));
    float u = a / TAU * n + mod(id, 2.) * .5;
    vec2 g = vec2((fract(u) - .5) * TAU / n * max(r, .05), (fract(row) - .5) / 7.6 * rs);
    float pit = length(g * vec2(1., .75)), sd = length(g * vec2(1.6, 1.)) / .03;
    float seed = inside(sd, 1.);
    float dent = 1. - smoothstep(.02, .062, pit);
    vec3 col = mix(uSkin, uSkin2, fbm(q * 3.) * .5);
    col = mix(col, vec3(1., .8, .62), smoothstep(.8, .99, dir.y) * .65);
    col *= 1. - .3 * dent;
    col = mix(col, vec3(.96, .74, .25), seed);
    return Surf(col, .22, -.028 * dent + .016 * seed, .9 * (1. - seed), .08);
  }
  float t = len / rs;
  float ray = noise(vec3(normalize(p) * 15.) + uSeed);
  float heart = length(p * vec3(1., .5, 1.) + vec3(0., -.06, 0.));
  vec3 c = mix(uFlesh2, uFlesh, smoothstep(.12, .62, t + .22 * (ray - .5)));
  c = mix(c, vec3(1., .93, .88), (1. - smoothstep(.03, .2, heart)) * .85);
  c = mix(c, vec3(1., .84, .8), (1. - smoothstep(0., .035, abs(t - .55 - .05 * ray))) * .4);
  c = mix(uSkin * .85, c, smoothstep(.01, .1, d));
  return Surf(c, .26, .016 * ray + .008 * noise(q * 34.), .85, .18);
}`,
  apple: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  vec3 dir = normalize(p);
  if (!cut) {
    float streak = fbm(vec3(cos(a) * 9., sin(a) * 9., p.y * 1.3) + uSeed);
    float blush = fbm(dir * 1.4 + uSeed);
    float m = smoothstep(.42, .8, streak * .55 + blush * .45 + .28 * smoothstep(.6, 1., abs(dir.y)));
    vec3 col = mix(uSkin, uSkin2, m);
    vec3 v = cells(p * 11.);
    col = mix(col, mix(uSkin2, vec3(1., .95, .75), .5), inside(v.x, .07 + .05 * v.z) * .65);
    col = mix(col, vec3(.45, .36, .14), smoothstep(.95, .995, dir.y) * .75);
    return Surf(col, .24, .003 * streak, .85, .02);
  }
  float g = fbm(q * 5.);
  vec3 c = mix(uFlesh, uFlesh2, g * .5) * (.97 + .06 * noise(q * 40.));
  c = mix(c, uFlesh2 * vec3(.94, 1., .86), (1. - smoothstep(0., .1, d)) * .6);
  // 維管束線與五瓣果核
  float ring = length(p * vec3(1., .85, 1.)) - .4 - .035 * cos(a * 5.);
  c = mix(c, uFlesh2 * vec3(.86, .93, .66), (1. - smoothstep(0., .022, abs(ring))) * .5);
  float w = (fract(a / TAU * 5. + .5) - .5) * TAU / 5.;
  vec3 k = vec3(sin(w) * r, p.y, cos(w) * r - .17);
  float pod = length(k / vec3(.062, .2, .14));
  c = mix(c, uFlesh2 * vec3(.84, .8, .58), inside(pod, 1.) * .9);
  float s = length((k - vec3(0., .02, -.01)) / vec3(.043, .115, .066));
  float seed = inside(s, 1.) ;
  c = mix(c, vec3(.17, .065, .02), seed);
  c = mix(c, vec3(.62, .55, .3), (1. - smoothstep(.012, .035, r)) * .5);
  c = mix(uSkin, c, smoothstep(.01, .024, d));
  return Surf(c, mix(.42, .22, seed), .01 * noise(q * 36.) - .02 * inside(pod, 1.) + .035 * seed * seedDome(s), .5, .1 * (1. - seed));
}`,
  avocado: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float rs = surfaceRadius(p), len = length(p), d = rs - len;
  vec3 q = p + uSeed;
  if (!cut) {
    vec3 v = cells(p * 13.);
    float g = fbm(q * 4.);
    vec3 col = mix(uSkin2, uSkin, .7 * g + .5 * smoothstep(.4, .1, v.x));
    return Surf(col, .42, .022 * (1. - v.x) + .01 * g, .35, 0.);
  }
  float g = fbm(q * 4.);
  vec3 c = mix(uFlesh2, uFlesh, smoothstep(.02, .3, d + .05 * (g - .5)));
  c = mix(c, vec3(1., .94, .56), smoothstep(.28, .5, d) * .5);
  c = mix(uSkin2, c, smoothstep(.014, .034, d));
  vec3 k = p - vec3(0., -.17, 0.);
  float s = length(k * vec3(1., .92, 1.)) / .37;
  float pit = inside(s, 1.);
  c = mix(c, vec3(.62, .52, .2), inside(s, 1.06) * .7);
  vec3 wood = mix(vec3(.42, .2, .075), vec3(.66, .37, .16), fbm(q * vec3(9., 3., 9.)));
  wood = mix(wood, vec3(.8, .56, .33), smoothstep(.95, .5, s) * .55);
  c = mix(c, wood, pit);
  return Surf(c, mix(.33, .3, pit), .005 * g + .07 * pit * seedDome(s), .55, .1 * (1. - pit));
}`,
  mango: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float rs = surfaceRadius(p), len = length(p), d = rs - len;
  vec3 q = p + uSeed, dir = normalize(p);
  if (!cut) {
    float b = dot(dir, normalize(vec3(.75, .6, .2))) * .6 + (fbm(q * 2.4) - .5) * .9;
    vec3 col = mix(uSkin, uSkin2, smoothstep(-.05, .55, b));
    col = mix(col, vec3(.56, .66, .14), smoothstep(.25, .75, -b) * .5);
    vec3 v = cells(p * 12.);
    col = mix(col, vec3(1., .86, .45), inside(v.x, .06 + .05 * v.z) * .5);
    return Surf(col, .3, .003 * v.x, .7, .03);
  }
  float fib = noise(vec3(q.x * 26., q.y * 4., q.z * 26.)), g = fbm(q * 4.);
  vec3 c = mix(uFlesh, uFlesh2, g * .7 + fib * .25);
  c = mix(uSkin * vec3(1., .85, .5), c, smoothstep(.014, .05, d));
  float s = length(p / vec3(.15, .74, .42)) + .06 * (fib - .5);
  float pit = inside(s, 1.);
  c = mix(c, uFlesh2 * 1.08, inside(s, 1.25) * .6);
  c = mix(c, mix(vec3(.9, .74, .42), vec3(1., .9, .66), fib), pit);
  return Surf(c, mix(.22, .62, pit), .008 * fib + .008 * g + .02 * pit, .9 * (1. - pit), .2 * (1. - pit));
}`,
  peach: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len;
  vec3 q = p + uSeed, dir = normalize(p);
  if (!cut) {
    float b = fbm(dir * 2.1 + uSeed) + .28 * dir.x + .16 * (noise(vec3(cos(a) * 11., sin(a) * 11., p.y * 2.)) - .5);
    vec3 col = mix(uSkin, uSkin2, smoothstep(.34, .8, b));
    col = mix(col, vec3(1., .86, .5), smoothstep(.45, .2, b) * .6 * (1. - uTune.x));
    float fuzz = noise(q * 60.) * (1. - uTune.x);
    // 光滑果皮帶一層薄薄的果粉
    col = mix(col, col * .7 + vec3(.13, .13, .16), uTune.x * smoothstep(.45, .75, fbm(q * 3.)) * .45);
    return Surf(col * mix(.92 + .12 * fuzz, 1., uTune.x), mix(.74, .24, uTune.x), .003 * fuzz, .85 * uTune.x, .05);
  }
  float ray = noise(vec3(dir * 13.) + uSeed);
  vec3 k = p / (vec3(.27, .36, .31) * (1. + uTune.y));
  float s = length(k) + .05 * (noise(q * 14.) - .5);
  float pit = inside(s, 1.);
  vec3 c = mix(uFlesh, mix(vec3(1., .86, .5), uFlesh * 1.12, uTune.x), fbm(q * 5.) * .55);
  c = mix(c, uFlesh2, (1. - smoothstep(1., 1.85 + .7 * (ray - .3), s)) * .92 * (1. - uTune.z));
  c = mix(uSkin2, c, smoothstep(.008, .04, d));
  float groove = noise(q * vec3(15., 7., 15.));
  c = mix(c, mix(vec3(.22, .075, .035), vec3(.55, .27, .12), groove), pit);
  return Surf(c, mix(.24, .6, pit), .005 * ray + pit * (.045 * groove + .02), .85 * (1. - pit), .17 * (1. - pit));
}`,
  pineapple: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  float u = a / TAU * 8., v = p.y * 2.05;
  vec2 e = vec2(u + v, u - v);
  vec2 f = fract(e) - .5;
  float edge = .5 - max(abs(f.x), abs(f.y));
  if (!cut) {
    float mid = length(f);
    float g = fbm(q * 7.);
    vec3 col = mix(uSkin2, uSkin, smoothstep(.04, .22, edge) * (.55 + .7 * g));
    col = mix(col, vec3(.94, .66, .2), smoothstep(.34, .16, mid) * .5);
    col = mix(col, vec3(.3, .15, .05), smoothstep(.12, .05, mid) * .8);
    col = mix(col, vec3(.13, .1, .03), 1. - smoothstep(.0, .055, edge));
    return Surf(col, .55, .05 * smoothstep(0., .2, edge) + .03 * smoothstep(.13, .02, mid) + .012 * g, .22, .02);
  }
  float fib = noise(vec3(cos(a) * 22., sin(a) * 22., p.y * 7. + r * 2.)), g = fbm(q * 6.);
  vec3 c = mix(uFlesh, uFlesh2, fib * .6 + g * .25);
  float core = 1. - smoothstep(.15, .2, r + .02 * (fib - .5));
  c = mix(c, vec3(1., .93, .62), core * .8);
  c = mix(c, uFlesh * .84, (1. - smoothstep(0., .02, abs(r - .2))) * .35);
  float eye = smoothstep(.2, .06, length(f)) * (1. - smoothstep(.1, .24, d));
  c = mix(c, vec3(.66, .4, .1), eye * .7);
  c = mix(vec3(.5, .4, .1), c, smoothstep(.02, .08, d + .02 * (g - .5)));
  c = mix(uSkin2 * .7, c, smoothstep(.006, .03, d));
  return Surf(c, .24, .022 * fib + .012 * g - .03 * eye, .9, .19);
}`,
  banana: /* glsl */ `
Surf fruit(vec3 pos, bool cut) {
  const float B = 2.1;
  float s = atan(pos.y, pos.x + B) * B;
  vec2 x = vec2(length(pos.xy + vec2(B, 0.)) - B, pos.z);
  float a = atan(x.y, x.x), r = length(x);
  float R = .37 * sqrt(max(0., 1. - pow(abs(s) / 1.5, 5.))) * (1. + .035 * cos(a * 5.));
  float d = R - r;
  vec3 q = pos + uSeed;
  if (!cut) {
    float tip = smoothstep(1.12, 1.46, abs(s) + .06 * noise(q * 6.));
    vec3 col = uSkin * (.94 + .12 * fbm(q * 4.));
    col = mix(col, vec3(.66, .72, .16), smoothstep(.85, 1.3, s) * .5);
    vec3 v = cells(vec3(a * 1.6, s * 5., 1.) + uSeed);
    float n = fbm(q * vec3(9., 9., 9.));
    col = mix(col, uSkin2, inside(v.x, .16 * v.z * v.z + .1 * (n - .5)) * .8);
    col = mix(col, uSkin2 * 1.3, smoothstep(.72, .8, n) * .5);
    col = mix(col, vec3(.1, .065, .03), tip * step(s, 0.) + tip * .45 * step(0., s));
    return Surf(col, .42, .003 * n, .28, .04);
  }
  float tri = abs(fract(a / TAU * 3. + .5) - .5) * TAU / 3. * r;
  float g = noise(q * 26.);
  vec3 c = mix(uFlesh, uFlesh2, .25 * g + .3 * smoothstep(.17, .1, r));
  c = mix(c, uFlesh2 * .92, (1. - smoothstep(0., .013, tri)) * .55 * smoothstep(.22, .12, r));
  float sd = ringSeeds(a, s, r, r, 9., .07, .055, .05, vec3(.013, .02, .016));
  c = mix(c, vec3(.17, .1, .05), inside(sd, 1.) * .85);
  c = mix(vec3(1., .95, .7), c, smoothstep(.052, .062, d));
  c = mix(c, vec3(.93, .8, .42), (1. - smoothstep(0., .01, abs(d - .056))) * .6);
  c = mix(uSkin, c, smoothstep(.012, .026, d));
  return Surf(c, .4, .008 * g, .4, .13);
}`,
  papaya: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  if (!cut) {
    float g = fbm(q * 2.) + .16 * normalize(p).y;
    vec3 col = mix(uSkin, uSkin2, smoothstep(.42, .75, g));
    col *= .93 + .14 * noise(q * 22.);
    return Surf(col, .36, .004 * g, .5, .03);
  }
  float g = fbm(q * 5.);
  vec3 c = mix(uFlesh, uFlesh2, g * .6 + .15 * noise(q * 32.));
  c = mix(uFlesh2, c, smoothstep(.03, .16, d));
  c = mix(uSkin * .92, c, smoothstep(.01, .035, d));
  float y = p.y / .92;
  float hole = r / max(.34 * sqrt(max(0., 1. - y * y)) * (1. + .13 * cos(a * 5.)), .001);
  float cav = inside(hole, 1.);
  c = mix(c, uFlesh2 * 1.1, (1. - smoothstep(0., .22, abs(hole - 1.1))) * .5);
  vec3 v = cells(p * 8.2);
  float s = v.x / .5;
  float seed = inside(s, 1.) * cav * smoothstep(1., .9, hole);
  c = mix(c, uFlesh * vec3(.6, .5, .5), cav);
  c = mix(c, mix(vec3(.014), vec3(.075, .06, .055), v.z), seed);
  return Surf(c, mix(.24, .16, seed), .008 * g - .07 * cav + seed * .09 * seedDome(s), .85, .17 * (1. - cav));
}`,
  melon: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  if (!cut) {
    vec3 w = p + .09 * (vec3(noise(q * 7.), noise(q * 7. + 9.), noise(q * 7. + 21.)) - .5);
    vec3 v = cells(w * 5.2), v2 = cells(w * 9. + 4.);
    float net = max(1. - smoothstep(.03, .1, v.y), .75 * (1. - smoothstep(.02, .08, v2.y)));
    vec3 col = mix(uSkin * (.8 + .35 * fbm(q * 4.)), uSkin2, net);
    return Surf(col, .72, .026 * net, .05, .02);
  }
  float g = fbm(q * 6.), grain = noise(q * 40.);
  vec3 c = mix(uFlesh, uFlesh2, g * .6 + grain * .2);
  c = mix(vec3(.62, .75, .32), c, smoothstep(.05, .2, d));
  c = mix(uSkin2 * .8, c, smoothstep(.012, .035, d));
  float hole = length(p * vec3(1., .8, 1.)) / (.45 + .03 * cos(a * 3.));
  float cav = inside(hole, 1.);
  c = mix(c, uFlesh2, inside(hole, 1.25) * .5);
  vec3 v = cells(p * vec3(8., 6., 8.));
  float s = v.x / .46, seed = inside(s, 1.) * cav;
  c = mix(c, mix(uFlesh * .75, uFlesh2, noise(q * 9.)), cav);
  c = mix(c, mix(vec3(.98, .87, .6), vec3(1., .95, .78), v.z), seed * smoothstep(.2, .5, hole));
  return Surf(c, .25, .008 * grain + .008 * g - .05 * cav + .06 * seed * seedDome(s), .85, .17);
}`,
  pomegranate: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  if (!cut) {
    float g = fbm(q * 3.);
    vec3 col = mix(uSkin, uSkin2, smoothstep(.45, .85, g) * .7) * (.86 + .22 * noise(q * 26.));
    return Surf(col, .38, .008 * g, .45, .02);
  }
  float w = a / TAU * 6. + .3 * (noise(vec3(p.y * 3., r * 2.5, uSeed)) - .5);
  float side = (.5 - abs(fract(w) - .5)) * TAU / 6. * r;
  float m = min(min(side + .03, d - .1), abs(p.y + .22 + .08 * sin(a * 2.)) + .06);
  vec3 v = cells(p * 5.4);
  float aril = smoothstep(.02, .1, v.y) * smoothstep(.02, .045, m);
  float s = clamp(v.x / .62, 0., 1.);
  vec3 ruby = mix(uFlesh * 1.35, uFlesh * .42, smoothstep(.0, .95, s));
  ruby = mix(ruby, vec3(1., .5, .5), smoothstep(.4, .0, s) * .45);
  vec3 c = mix(mix(uFlesh2, vec3(.98, .84, .52), fbm(q * 7.) * .6), ruby, aril);
  c = mix(uSkin, c, smoothstep(.015, .045, d));
  return Surf(c, mix(.6, .08, aril), aril * .085 * seedDome(s), aril, .22 * aril + .05);
}`,
  fig: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len;
  vec3 q = p + uSeed, dir = normalize(p);
  if (!cut) {
    float st = fbm(vec3(cos(a) * 8., sin(a) * 8., p.y * 1.2) + uSeed);
    vec3 col = mix(uSkin, uSkin2, smoothstep(.5, .8, st + .35 * smoothstep(.4, 1., dir.y)));
    col = mix(col, vec3(.5, .45, .62), fbm(q * 5.) * .22);
    return Surf(col, .55, .012 * st, .12, .02);
  }
  float ray = noise(vec3(dir * 19.) + uSeed), t = len / rs;
  float wall = smoothstep(.09, .17, d + .05 * (ray - .5));
  vec3 pulp = mix(uFlesh, uFlesh2, .55 * ray * smoothstep(.1, .7, t));
  pulp = mix(pulp, uFlesh * .55, (1. - smoothstep(.04, .24, length(p * vec3(1., .6, 1.)))) * .7);
  vec3 v = cells(p * 12.);
  float s = v.x / .26, seed = inside(s, 1.) * wall;
  pulp = mix(pulp, vec3(1., .84, .5), seed * .9);
  vec3 c = mix(vec3(.98, .93, .8), pulp, wall);
  c = mix(uSkin * 1.3, c, smoothstep(.012, .034, d));
  return Surf(c, .24, .03 * ray * wall + .022 * seed * seedDome(s), .85 * wall, .17);
}`,
  mangosteen: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  if (!cut) {
    float g = fbm(q * 4.);
    vec3 col = mix(uSkin2, uSkin, g * 1.3);
    col = mix(col, vec3(.4, .23, .14), smoothstep(.66, .8, noise(q * 11.)) * .4);
    return Surf(col, .38, .008 * g, .5, .02);
  }
  float g = fbm(q * 6.);
  vec3 rind = mix(vec3(.5, .06, .18), vec3(.72, .2, .3), g);
  rind = mix(uSkin2, rind, smoothstep(.015, .07, d));
  float n = 6.;
  float w = a / TAU * n;
  float side = (.5 - abs(fract(w) - .5)) * TAU / n * r;
  float R = length(p * vec3(1., 1.12, 1.));
  float k = 22.;
  float m = -log(exp(-k * side) + exp(-k * (.56 - R)) + exp(-k * (r - .03))) / k + .02;
  float seg = smoothstep(.008, .03, m);
  float fib = noise(normalize(p + 1e-5) * 11. + uSeed);
  vec3 c = mix(uFlesh2 * vec3(.8, .76, .74), uFlesh, smoothstep(.0, .17, m)) * (.92 + .1 * fib);
  c = mix(vec3(.72, .4, .42), c, seg);
  c = mix(c, rind, smoothstep(.555, .575, R));
  return Surf(c, mix(.55, .2, seg), .1 * sqrt(clamp(m * 5., 0., 1.)) * seg + .006 * fib, .9 * seg, .16 * seg);
}`,
  guava: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len;
  vec3 q = p + uSeed;
  if (!cut) {
    float g = fbm(q * 5.);
    vec3 col = mix(uSkin, uSkin2, g * .8) * (.92 + .14 * noise(q * 24.));
    return Surf(col, .42, .024 * g, .4, .03);
  }
  float g = fbm(q * 6.), rho = length(p * vec3(1., .85, 1.));
  vec3 c = mix(uFlesh, uFlesh2, g * .5);
  c = mix(vec3(1., .93, .78), c, smoothstep(.05, .24, d));
  c = mix(c, uFlesh * 1.05, (1. - smoothstep(.0, .05, abs(rho - .53))) * .6);
  c = mix(uSkin, c, smoothstep(.01, .032, d));
  vec3 v = cells(p * 8.6);
  float s = v.x / .3, seed = inside(s, 1.) * smoothstep(.5, .44, rho) * smoothstep(.1, .2, rho);
  c = mix(c, mix(vec3(.97, .84, .55), vec3(.86, .67, .36), v.z), seed);
  return Surf(c, .3, .01 * noise(q * 30.) + seed * .035 * seedDome(s), .65, .15);
}`,
  // 以下果皮的 vExtra.x 是網格浮雕高度（0 = 凹溝、1 = 尖端）
  durian: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), d = rs - length(p), r = length(p.xz);
  vec3 q = p + uSeed;
  if (!cut) {
    float h = vExtra.x, g = fbm(q * 9.);
    vec3 col = mix(uSkin2, uSkin, smoothstep(0., .55, h) * (.7 + .5 * g));
    col = mix(col, vec3(.8, .74, .36), smoothstep(.45, .8, h) * .55);
    col = mix(col, vec3(.3, .17, .07), smoothstep(.86, 1., h));
    return Surf(col, .55, .006 * g, .2, .02);
  }
  float g = fbm(q * 7.), L = length(p * vec3(1., .84, 1.));
  float w = a / TAU * 5. + .1 * sin(p.y * 3. + uSeed);
  float side = (.5 - abs(fract(w) - .5)) * TAU / 5. * r;
  float bulge = .5 - abs(fract(p.y / .72 + .5) - .5);
  float k = 16.;
  float m = -log(exp(-k * side) + exp(-k * (.76 - L)) + exp(-k * (r - .06)) + exp(-k * (bulge * .72 + .03))) / k + .02;
  float pod = smoothstep(.012, .04, m);
  vec3 husk = mix(vec3(.95, .91, .76), vec3(.86, .84, .6), g);
  husk = mix(uSkin * .8, husk, smoothstep(.01, .09, d));
  float fib = noise(vec3(q.x * 9., q.y * 4., q.z * 9.));
  vec3 flesh = mix(uFlesh * .93, uFlesh2, .3 + .5 * fib) * (.86 + .16 * smoothstep(.0, .14, m));
  float wr = (fract(w) - .5) * TAU / 5.;
  vec3 e = vec3(sin(wr) * r, (fract(p.y / .72 + .5) - .5) * .72, cos(wr) * r - .43) / vec3(.115, .2, .13);
  float s = length(e), seed = inside(s, 1.);
  vec3 c = mix(husk, flesh, pod);
  c = mix(c, mix(vec3(.45, .22, .09), vec3(.7, .43, .2), fbm(q * 8.)), seed);
  return Surf(c, mix(.66, .36, pod), pod * (.12 * sqrt(clamp(m * 4., 0., 1.)) + .008 * fib) + .03 * seed * seedDome(s), .45 * pod, .08 + .08 * pod);
}`,
  sugarapple: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  if (!cut) {
    float h = vExtra.x, g = fbm(q * 7.);
    vec3 col = mix(vec3(.86, .85, .55), uSkin, smoothstep(.08, .4, h));
    col = mix(col, uSkin2, smoothstep(.55, 1., h) * (.35 + .5 * g));
    col = mix(col, vec3(.8, .86, .72), smoothstep(.45, .7, noise(q * 5.)) * .3);
    return Surf(col, .68, .008 * g, .06, .03);
  }
  vec3 v = cells(normalize(p) * 5. + .3);
  float g = fbm(q * 8.), t = len / rs;
  vec3 c = mix(uFlesh2, uFlesh, smoothstep(0., .16, v.y) * .8 + .2 * g);
  c = mix(vec3(.93, .9, .74), c, smoothstep(.2, .34, r));
  float s = ringSeeds(a, p.y, r, t, 8., .25, .52, .24, vec3(.055, .085, .09));
  float seed = inside(s, 1.) * smoothstep(.2, .28, r) * smoothstep(.1, .14, d);
  c = mix(c, vec3(1.), inside(s, 1.5) * .5);
  c = mix(c, vec3(.045, .025, .015), seed);
  c = mix(vec3(.72, .78, .45), c, smoothstep(.03, .1, d));
  c = mix(uSkin2, c, smoothstep(.01, .03, d));
  return Surf(c, mix(.36, .14, seed), .025 * smoothstep(0., .2, v.y) + .008 * g + .035 * seed * seedDome(s), .6, .14 * (1. - seed));
}`,
  lychee: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float rs = surfaceRadius(p), len = length(p), d = rs - len;
  vec3 q = p + uSeed;
  if (!cut) {
    float h = vExtra.x, g = fbm(q * 6.);
    vec3 col = mix(uSkin2, uSkin, clamp(.25 + .6 * h + .5 * (g - .4), 0., 1.));
    col = mix(col, col * vec3(1.2, 1.1, .8), smoothstep(.75, 1., h) * .5);
    col *= .9 + .2 * noise(q * 34.);
    return Surf(col, .56, .005 * noise(q * 34.), .16, .03);
  }
  vec3 k = p - vec3(0., .06, 0.);
  float s = length(k * vec3(1., .74, 1.)) / .29, seed = inside(s, 1.);
  float fib = noise(normalize(k + 1e-4) * 12. + uSeed);
  vec3 c = mix(uFlesh2, uFlesh, smoothstep(.02, .2, d) * .75 + .3 * fib);
  c = mix(c, vec3(.8, .62, .5), (1. - smoothstep(1., 1.12, s)) * .6);
  c = mix(vec3(.96, .84, .78), c, smoothstep(.035, .06, d));
  c = mix(uSkin2 * .9, c, smoothstep(.022, .036, d));
  vec3 kernel = mix(vec3(.93, .85, .66), vec3(.8, .68, .46), fbm(q * 7.));
  c = mix(c, mix(vec3(.17, .055, .02), kernel, inside(s, .86)), seed);
  return Surf(c, mix(.12, .3, seed), .004 * fib + .03 * seed * seedDome(s), .95 * smoothstep(.03, .06, d), .24 * (1. - seed));
}`,
  coconut: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len;
  vec3 q = p + uSeed;
  if (!cut) {
    float f = noise(vec3(cos(a) * 34., sin(a) * 34., p.y * 3.)), f2 = noise(vec3(cos(a) * 80., sin(a) * 80., p.y * 6.));
    vec3 col = mix(uSkin2, uSkin, f * .7 + f2 * .5);
    col = mix(col, vec3(.72, .53, .32), smoothstep(.62, .85, f2) * .6);
    float w = (fract(a / TAU * 3.) - .5) * TAU / 3.;
    float eye = length(vec2(sin(w) * length(p.xz), cos(w) * length(p.xz) - .2)) / .085;
    col = mix(col, vec3(.05, .03, .02), inside(eye, 1.) * step(0., p.y));
    return Surf(col, .88, .022 * f + .012 * f2, 0., .02);
  }
  float g = fbm(q * 5.), meat = .33 + .02 * sin(a * 2. + uSeed);
  vec3 c = mix(uFlesh, uFlesh * vec3(.95, .94, .9), g);
  c = mix(vec3(.42, .24, .12), c, smoothstep(.115, .13, d));
  c = mix(uSkin2 * .6, c, smoothstep(.1, .115, d));
  c = mix(mix(uSkin, uSkin2, noise(q * 24.)), c, smoothstep(.035, .055, d));
  // 中央盛著椰子水
  float water = smoothstep(meat, meat + .012, d);
  vec3 wcol = mix(vec3(.8, .85, .84), vec3(.62, .7, .71), smoothstep(0., .4, d - meat));
  c = mix(c, wcol, water);
  float lip = smoothstep(meat - .03, meat, d) * (1. - water);
  return Surf(c * (1. - .1 * lip), mix(d < .12 ? .8 : .42, .03, water), .006 * g * (1. - water) - .03 * water, mix(smoothstep(.12, .14, d) * .4, 1., water), .1);
}`,
  passion: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float rs = surfaceRadius(p), len = length(p), d = rs - len;
  vec3 q = p + uSeed;
  if (!cut) {
    float g = fbm(q * 4.);
    vec3 col = mix(uSkin, uSkin2, g * .9);
    col = mix(col, vec3(.72, .56, .58), smoothstep(.6, .8, noise(q * 17.)) * .28);
    return Surf(col, .34, .016 * g, .6, .02);
  }
  float g = fbm(q * 6.);
  vec3 v = cells(p * 5.6);
  float in_ = smoothstep(.15, .175, d + .03 * (g - .5));
  float sac = smoothstep(.02, .22, v.y), s = v.x / .27;
  float seed = inside(s, 1.) * in_ * smoothstep(.2, .23, d);
  vec3 pulp = mix(uFlesh * vec3(.93, .8, .6), mix(uFlesh, uFlesh2, v.z), sac);
  pulp = mix(pulp, uFlesh2, inside(s, 1.5) * .5);
  vec3 c = mix(mix(vec3(.98, .93, .9), vec3(.93, .72, .76), smoothstep(.12, .04, d)), pulp, in_);
  c = mix(c, vec3(.02, .016, .014), seed);
  c = mix(uSkin, c, smoothstep(.018, .04, d));
  return Surf(c, mix(.55, .07, in_), in_ * (.07 * sac + .05 * seed * seedDome(s)) - .05 * in_, in_, .2 * in_ * (1. - seed));
}`,
  starfruit: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  float w = (fract(a / TAU * 5. + .5) - .5) * TAU / 5.;
  float ridge = abs(sin(w)) * r;
  if (!cut) {
    float g = fbm(q * 4.);
    vec3 col = mix(uSkin, uFlesh2, .25 * g);
    col = mix(col, uSkin2, (1. - smoothstep(.0, .07, ridge)) * .75 * smoothstep(.3, .6, r));
    return Surf(col, .2, .004 * g, .95, .1);
  }
  float fib = noise(vec3(cos(a) * 14., sin(a) * 14., p.y * 6.) + r * 3.), g = fbm(q * 7.);
  vec3 c = mix(uFlesh, uFlesh2, .3 * fib + .35 * g);
  c = mix(c, uFlesh2, (1. - smoothstep(.004, .022, ridge)) * .7 * smoothstep(.12, .2, r));
  c = mix(c, uSkin2, (1. - smoothstep(.0, .045, d)) * .7);
  // 果心五室，每室一粒籽
  float w2 = (fract(a / TAU * 5.) - .5) * TAU / 5.;
  vec3 k = vec3(sin(w2) * r, (fract(p.y / .34) - .5) * .34, cos(w2) * r - .15);
  c = mix(c, uFlesh * .8, inside(length(k.xz / vec2(.045, .085)), 1.) * .6 * step(abs(p.y), .8));
  float s = length(k / vec3(.027, .085, .055)), seed = inside(s, 1.) * step(abs(p.y), .75);
  c = mix(c, vec3(.36, .19, .07), seed);
  return Surf(c, .18, .008 * fib + .02 * seed * seedDome(s), .95, .26 * (1. - seed));
}`,
  persimmon: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  if (!cut) {
    float g = fbm(q * 2.5);
    vec3 col = mix(uSkin, uSkin2, g * .6 + .25 * smoothstep(.3, .9, normalize(p).y));
    return Surf(col, .22, .003 * g, .85, .04);
  }
  float g = fbm(q * 5.);
  float w = (fract(a / TAU * 8. + .5) - .5) * TAU / 8.;
  vec3 c = mix(uFlesh, uFlesh2, g * .5 + .15 * noise(q * 30.));
  float petal = length(vec3(sin(w) * r, p.y * .5, cos(w) * r - .3) / vec3(.075, .22, .2));
  c = mix(c, uFlesh * vec3(.9, .72, .5), inside(petal, 1.) * .55);
  c = mix(c, uFlesh2 * 1.1, smoothstep(.0, .3, petal - .85) * (1. - smoothstep(.3, .55, petal - .85)) * .55);
  c = mix(c, vec3(1., .86, .6), (1. - smoothstep(.03, .1, r)) * .8);
  c = mix(uSkin, c, smoothstep(.01, .04, d));
  return Surf(c, .27, .008 * g - .008 * inside(petal, 1.), .75, .17);
}`,
  tomato: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  if (!cut) {
    float g = fbm(q * 2.4);
    vec3 col = mix(uSkin, uSkin2, g * .55);
    col = mix(col, vec3(.75, .5, .12), smoothstep(.93, 1., normalize(p).y) * .6);
    return Surf(col, .16, .002 * g, .95, .03);
  }
  float g = fbm(q * 6.), w = a / TAU * 5. + .12 * sin(p.y * 4. + uSeed);
  float side = (.5 - abs(fract(w) - .5)) * TAU / 5. * r;
  float k = 24.;
  float m = -log(exp(-k * (side - .035)) + exp(-k * (d - .15)) + exp(-k * (r - .2 - .05 * sin(a * 5.)))) / k + .01;
  float gel = smoothstep(.0, .03, m);
  vec3 wall = mix(uFlesh, uFlesh * vec3(1.05, 1.6, 1.4), g * .5);
  wall = mix(wall, vec3(1., .72, .58), (1. - smoothstep(.08, .22, r)) * .7);
  vec3 jelly = mix(vec3(.86, .2, .06), uFlesh2, .3 + .4 * g);
  vec3 v = cells(p * 8.4);
  float s = v.x / .27, seed = inside(s, 1.) * gel;
  jelly = mix(jelly, vec3(.95, .55, .25), inside(s, 1.6) * .5);
  vec3 c = mix(wall, jelly, gel);
  c = mix(c, vec3(.98, .84, .55), seed);
  c = mix(uSkin, c, smoothstep(.008, .03, d));
  return Surf(c, mix(.28, .06, gel), .006 * g + gel * -.02 + seed * .03 * seedDome(s), .75 + .25 * gel, .14 + .08 * gel);
}`,
  waxapple: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed, dir = normalize(p);
  if (!cut) {
    float st = fbm(vec3(cos(a) * 9., sin(a) * 9., p.y * 1.4) + uSeed);
    vec3 col = mix(uSkin, uSkin2, smoothstep(.45, 1., st * .75 + .55 * smoothstep(.1, 1., dir.y)));
    return Surf(col, .14, .006 * st, 1., .04);
  }
  float g = fbm(q * 6.), sp = noise(q * vec3(26., 12., 26.));
  vec3 c = mix(uFlesh, uFlesh * vec3(.93, .97, .86), g);
  c = mix(uFlesh2, c, smoothstep(.02, .17, d + .04 * (g - .5)));
  // 中央海綿狀果心
  float hole = length((p + vec3(0., .12, 0.)) * vec3(1., .62, 1.)) / .25 + .3 * (g - .5);
  float core = inside(hole, 1.);
  c = mix(c, mix(vec3(.9, .86, .68), vec3(.99, .97, .88), sp), core);
  c = mix(c, vec3(.86, .9, .68), (1. - smoothstep(0., .14, abs(hole - 1.06))) * .55);
  c = mix(uSkin, c, smoothstep(.008, .028, d));
  return Surf(c, mix(.24, .7, core), .008 * sp + .03 * sp * core - .02 * core, .75 * (1. - core), .13);
}`,
  loquat: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  if (!cut) {
    float g = fbm(q * 3.);
    vec3 col = mix(uSkin, uSkin2, g * .8) * (.93 + .1 * noise(q * 50.));
    col = mix(col, vec3(.45, .28, .1), smoothstep(.72, .85, noise(q * 13.)) * .3);
    return Surf(col, .55, .003 * noise(q * 50.), .15, .05);
  }
  float g = fbm(q * 6.), fib = noise(normalize(p + 1e-4) * 11. + uSeed);
  vec3 c = mix(uFlesh, uFlesh2, g * .5 + fib * .3);
  float w = (fract(a / TAU * 3.) - .5) * TAU / 3.;
  vec3 k = vec3(sin(w) * r, p.y + .05, cos(w) * r - .165) / vec3(.15, .27, .15);
  float s = length(k), seed = inside(s, 1.);
  c = mix(c, vec3(1., .93, .74), inside(s, 1.22) * .85);
  vec3 kernel = mix(vec3(.93, .9, .7), vec3(.82, .8, .52), g);
  c = mix(c, mix(vec3(.3, .12, .04), kernel, inside(s, .87)), seed);
  c = mix(uSkin, c, smoothstep(.01, .03, d));
  return Surf(c, mix(.22, .3, seed), .01 * fib + .04 * seed * seedDome(s), .85, .17 * (1. - seed));
}`,
  grape: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float a = atan(p.z, p.x), rs = surfaceRadius(p), len = length(p), d = rs - len, r = length(p.xz);
  vec3 q = p + uSeed;
  if (!cut) {
    float g = fbm(q * 3.);
    vec3 col = mix(uSkin, uSkin2, g * .7);
    col = mix(col, vec3(.42, .4, .58), smoothstep(.35, .75, fbm(q * 2. + 9.)) * .5);
    return Surf(col, .36, .002 * g, .45, .02);
  }
  float ray = noise(vec3(cos(a) * 9., sin(a) * 9., p.y * 4.) + uSeed), g = fbm(q * 4.);
  vec3 c = mix(uFlesh, uFlesh2, .3 * g + .45 * smoothstep(.1, .5, len / rs));
  float w = (fract(a / TAU * 10.) - .5) * TAU / 10. * r;
  c = mix(c, uFlesh2 * 1.05, (1. - smoothstep(0., .012, abs(w))) * .4 * smoothstep(.08, .16, r));
  c = mix(c, uFlesh2, (1. - smoothstep(0., .02, abs(d - .13 - .02 * ray))) * .4);
  float w2 = (fract(a / TAU * 2.) - .5) * TAU / 2.;
  vec3 k = vec3(sin(w2) * r, p.y, cos(w2) * r - .12) / vec3(.075, .2, .06);
  float s = length(k), seed = inside(s, 1.);
  c = mix(c, vec3(.46, .3, .13), seed);
  c = mix(uSkin2 * vec3(1.5, .8, 1.), c, smoothstep(.02, .07, d));
  c = mix(uSkin, c, smoothstep(.01, .026, d));
  return Surf(c, .1, .01 * ray + .025 * seed * seedDome(s), 1., .27 * (1. - seed));
}`,
  kiwano: /* glsl */ `
Surf fruit(vec3 p, bool cut) {
  float rs = surfaceRadius(p), d = rs - length(p);
  vec3 q = p + uSeed;
  if (!cut) {
    float h = vExtra.x, g = fbm(q * 5.);
    vec3 col = mix(uSkin, uSkin2, g * .8);
    col = mix(col, vec3(1., .78, .3), smoothstep(.62, .8, noise(q * 13.)) * .5);
    col = mix(col, vec3(.95, .82, .42), smoothstep(.5, 1., h) * .7);
    return Surf(col, .4, .008 * g, .4, .04);
  }
  float g = fbm(q * 6.), R = .7 - length(p * vec3(1., .74, 1.));
  float in_ = smoothstep(.0, .03, R + .02 * (g - .5));
  vec3 v = cells(p * vec3(6.4, 5., 6.4));
  float sac = smoothstep(.02, .2, v.y), s = v.x / .24, seed = inside(s, 1.) * in_;
  vec3 jelly = mix(uFlesh * .62, mix(uFlesh, uFlesh2, .5 * v.z), sac);
  vec3 rind = mix(vec3(.78, .86, .34), uFlesh2, smoothstep(-.12, .0, R));
  rind = mix(uSkin, rind, smoothstep(.015, .09, d));
  vec3 c = mix(rind, jelly, in_);
  c = mix(c, vec3(.96, .95, .76), seed * .9);
  return Surf(c, mix(.4, .06, in_), in_ * (.06 * sac + .03 * seed * seedDome(s)), mix(.4, 1., in_), .12 + .14 * in_);
}`,
};
