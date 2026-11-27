/**
 * Hero — spore cluster (night).
 *
 * "Bioluminescent Microbe Cluster Red Spore" (Blendkit, sivix gamer, Royalty Free): the
 * 30k-particle cluster its geometry nodes generate, baked out of Blender and drawn live.
 * On arrival it bursts open from a tight core in slow motion, red spores flung furthest;
 * it then turns towards the cursor. Behind it, the void is seen through fluted liquid glass
 * (teal light shaft, red bokeh) that the cursor stirs. Scroll scatters the cluster and
 * closes the section; scrolling back gathers it again.
 *
 * URL: ?t=<s> freezes the clock · ?scroll=0..1 · ?mx=&my= (-1..1) fake cursor · ?lang=uz
 */
import * as THREE from 'three';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) ? Number(q.get(k)) : d);
const FROZEN_T = q.has('t') ? Number(q.get('t')) : null;
const SCROLL = q.has('scroll') ? Number(q.get('scroll')) : null;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width: 720px)').matches;

/* ------------------------------------------------------------- copy */
const COPY = {
  en: {
    a: [['I', 'build', 'software', 'that'], ['<em>brings', 'in', 'customers</em>'], ['—', 'and', 'keeps', 'the', 'business'], ['<em>in', 'order.</em>']],
    b: [['Software', 'that', '<em>brings</em>'], ['<em>customers</em>', '—', 'and', 'keeps'], ['<em>order.</em>']],
    c: [['Ergashev'], ['<em>Asad</em>']],
    eyebrow: 'Available for new work · Termiz, Uzbekistan',
    sub: 'Ten products, all shipped and in use with real data — built so the business can stop worrying about them.',
  },
  uz: {
    a: [['Mijoz', 'olib', 'keladigan'], ['va', 'biznesda', '<em>tartib</em>'], ['saqlaydigan', '<em>dasturlar</em>'], ['yarataman.']],
    b: [['Mijoz', 'olib', 'keladigan'], ['<em>dasturlar.</em>']],
    c: [['Ergashev'], ['<em>Asad</em>']],
    eyebrow: 'Yangi loyihalarga ochiqman · Termiz, Oʻzbekiston',
    sub: 'Oʻnta mahsulot — barchasi ishga tushirilgan va haqiqiy maʼlumotlar bilan ishlatilmoqda.',
  },
};
const lang = q.get('lang') === 'uz' ? 'uz' : 'en';
const variant = ['a', 'b', 'c'].includes(q.get('headline')) ? q.get('headline') : 'a';
const h1 = document.getElementById('headline');
if (variant === 'c') { h1.classList.add('name'); document.documentElement.dataset.variant = 'c'; }
// desktop: two balanced lines; the word groups above are the phone line breaks
const groups = COPY[lang][variant];
const words = [];
h1.setAttribute('aria-label', groups.flat().join(' ').replace(/<\/?em>/g, ''));
let inEm = false;   // <em> may open on one word and close several words later
groups.forEach((g, gi) => {
  g.forEach((raw) => {
    if (raw.includes('<em>')) inEm = true;
    const w = document.createElement('span');
    w.className = 'w';
    w.setAttribute('aria-hidden', 'true');
    const wrap = document.createElement('span');
    const inner = document.createElement(inEm ? 'em' : 'span');
    inner.textContent = raw.replace(/<\/?em>/g, '');
    wrap.appendChild(inner);
    w.appendChild(wrap);
    h1.append(w, ' ');
    words.push({ el: wrap });
    if (raw.includes('</em>')) inEm = false;
  });
  if (variant === 'c' && gi === 0) h1.appendChild(document.createElement('br'));
});
document.getElementById('eyebrowText').textContent = matchMedia('(max-width: 720px)').matches ? COPY[lang].eyebrow.split(' · ')[0] : COPY[lang].eyebrow;
document.getElementById('sub').textContent = COPY[lang].sub;
if (lang === 'uz') {
  const T = { cl: 'Ishlayotgan mahsulotlar', auto: 'Avtomatlashtirish', edu: 'Taʼlim', mob: 'Mobil', cm: 'Real foydalanishda',
    cm1: '10 tadan 8 ta mahsulot', cm2: 'har kuni real mijozlar ishlatadi', cm3: 'Live', cr: 'Deploy tarixi', crn: 'Bitta saytda 72 ta deploy — va davom etmoqda' };
  document.querySelectorAll('[data-t]').forEach((el) => { if (T[el.dataset.t]) el.textContent = T[el.dataset.t]; });
  const labels = ['Tayyor mahsulot', 'Qator kod', 'Ishlab turgan baza', 'Bitta saytda deploy'];
  const notes = ['6 ta yoʻnalish', 'qoʻlda yozilgan, sanalgan', 'PostgreSQL va Supabase', 'va davom etmoqda'];
  document.querySelectorAll('.stat').forEach((s, i) => { s.querySelector('.label').textContent = labels[i]; s.querySelector('.note').textContent = notes[i]; });
  document.querySelector('.ctas .primary').firstChild.textContent = 'Ishlarni koʻrish ';
  document.querySelector('.ctas .ghost').textContent = 'Keysni oʻqish';
  document.documentElement.lang = 'uz';
}

/* ------------------------------------------------------------- renderer */
const canvas = document.getElementById('bg');
const weak = phone || (navigator.deviceMemory && navigator.deviceMemory <= 4);
const DPR = Math.min(devicePixelRatio, weak ? 1.25 : 1.75);
const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
R.setPixelRatio(DPR);
R.autoClear = false;

/* ------------------------------------------------------------- particle data */
const buf = await fetch('spores.bin').then((r) => r.arrayBuffer());
const dv = new DataView(buf);
const N_ALL = dv.getUint32(0, true), SCALE = dv.getFloat32(4, true);
const N_CAP = weak ? 18000 : N_ALL;                    // the data is shuffled: a prefix is a fair sample
const qpos = new Int16Array(buf, 8, N_ALL * 3);
const qrad = new Uint8Array(buf, 8 + N_ALL * 6, N_ALL);
const qra = new Uint8Array(buf, 8 + N_ALL * 7, N_ALL);
const UNIT = 1 / SCALE;                                   // cluster normalised to about -1..1
const keepIdx = [];
for (let i = 0; i < N_ALL && keepIdx.length < N_CAP; i++) {
  const x = qpos[i * 3] / 32767, y = qpos[i * 3 + 1] / 32767, z = qpos[i * 3 + 2] / 32767;
  if (x * x + y * y + z * z <= 0.81) keepIdx.push(i);     // inside r = 0.9: a round cluster for the sphere
}
const N = keepIdx.length;
const pos = new Float32Array(N * 3), rad = new Float32Array(N), ra = new Float32Array(N), seed = new Float32Array(N);
keepIdx.forEach((i, j) => {
  pos[j * 3] = qpos[i * 3] / 32767; pos[j * 3 + 1] = qpos[i * 3 + 1] / 32767; pos[j * 3 + 2] = qpos[i * 3 + 2] / 32767;
  rad[j] = (qrad[i] / 255) * 0.08 * UNIT;
  ra[j] = qra[i] / 255;
  seed[j] = Math.random();
});
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('aRad', new THREE.BufferAttribute(rad, 1));
geo.setAttribute('aRa', new THREE.BufferAttribute(ra, 1));
geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

/* ------------------------------------------------------------- shared bits */
const FULL_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
`;
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = (m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; return o; };

/* --- cursor trail: a small velocity field the cursor stirs, advected and fading like water --- */
const TRAIL = 192;
const rtOpts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
let trailA = new THREE.WebGLRenderTarget(TRAIL, TRAIL, rtOpts), trailB = new THREE.WebGLRenderTarget(TRAIL, TRAIL, rtOpts);
const trailMat = new THREE.ShaderMaterial({
  uniforms: { uPrev: { value: null }, uMouse: { value: new THREE.Vector2(-9, -9) }, uVel: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uDt: { value: 0.016 } },
  vertexShader: FULL_VERT,
  fragmentShader: `
  uniform sampler2D uPrev; uniform vec2 uMouse, uVel; uniform float uAspect, uDt; varying vec2 vUv;
  void main(){
    vec4 prev = texture2D(uPrev, vUv - texture2D(uPrev, vUv).rg * 0.6 * uDt);
    vec2 d = (vUv - uMouse) * vec2(uAspect, 1.0);
    float splat = exp(-dot(d, d) / 0.012);
    vec2 v = prev.rg * pow(0.955, uDt * 60.0) + uVel * splat;
    float e = prev.b * pow(0.95, uDt * 60.0) + length(uVel) * splat;
    gl_FragColor = vec4(clamp(v, -3.0, 3.0), min(e, 4.0), 1.0);
  }`,
  depthTest: false, depthWrite: false,
});
const trailScene = new THREE.Scene(); trailScene.add(quad(trailMat));
let mouseUv = new THREE.Vector2(-9, -9), lastMouseUv = null, mouseVel = new THREE.Vector2();
addEventListener('pointermove', (e) => { mouseUv = new THREE.Vector2(e.clientX / innerWidth, 1 - e.clientY / innerHeight); });

/* --- the void behind the cluster, through fluted liquid glass: a teal light shaft from the
   top right, a few out-of-focus red spores drifting far behind, a fountain shimmer on the ribs */
const backMat = new THREE.ShaderMaterial({
  uniforms: { uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uFade: { value: 1 }, uTrail: { value: null },
    uCols: { value: phone ? 14 : 26 }, uScatter: { value: 0 }, uGlowPos: { value: new THREE.Vector2(0.5, 0.42) }, uGlowR: { value: 0.3 }, uGlowK: { value: 0 } },
  vertexShader: FULL_VERT,
  fragmentShader: NOISE + `
  uniform vec2 uRes, uGlowPos; uniform float uTime, uFade, uCols, uScatter, uGlowR, uGlowK; uniform sampler2D uTrail; varying vec2 vUv;
  vec3 voidAt(vec2 uv){
    float a = uRes.x / uRes.y;
    vec2 p = vec2((uv.x - 0.5) * a, uv.y - 0.5);
    // the shaft: a soft diagonal band from the top right, breathing slowly
    vec2 dir = normalize(vec2(-0.75, -1.0));
    vec2 o = vec2(0.55 * a, 0.62);
    float along = dot(p - o, dir), across = abs(dot(p - o, vec2(-dir.y, dir.x)));
    float shaft = smoothstep(0.55 + 0.06 * sin(uTime * 0.3), 0.0, across) * smoothstep(-0.1, 0.5, along) * exp(-along * 0.9);
    vec3 c = vec3(0.004, 0.012, 0.016);
    c += vec3(0.07, 0.30, 0.34) * shaft * (0.75 + 0.25 * fbm(p * 2.0 + vec2(uTime * 0.03, 0.0)));
    // the sphere's own light, spilled on the void around where it hangs
    vec2 gp = vec2((uv.x - uGlowPos.x) * a, uv.y - uGlowPos.y) / max(uGlowR, 0.01);
    float gd = dot(gp, gp);
    c += (vec3(0.05, 0.20, 0.22) * exp(-gd * 0.55) + vec3(0.10, 0.02, 0.03) * exp(-gd * 0.25) * 0.5) * uGlowK;
    // far red bokeh: big soft discs drifting very slowly
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      vec2 b = vec2(fract(sin(fi * 12.9) * 43758.5) - 0.5, fract(sin(fi * 78.2) * 12543.1) - 0.5) * vec2(a * 1.6, 1.4);
      b += 0.04 * vec2(sin(uTime * 0.11 + fi), cos(uTime * 0.09 + fi * 1.7));
      float r = 0.03 + 0.05 * fract(fi * 0.618);
      float disc = smoothstep(r, r * 0.65, length(p - b));
      c += vec3(0.55, 0.03, 0.05) * disc * (0.05 + 0.04 * fract(fi * 0.37));
    }
    return c;
  }
  void main(){
    float x = vUv.x * uCols;
    float col = floor(x), u = fract(x) - 0.5;
    float flow = sin(uTime * 1.1 - vUv.y * 9.0 + col * 1.7) * 0.5 + sin(uTime * 0.6 - vUv.y * 4.0 + col * 0.9) * 0.5;
    vec2 g = vUv;
    g.x += u * (2.2 + 0.4 * flow) / uCols;
    g.y += 0.010 * flow + 0.018 * u * u;
    vec4 tr = texture2D(uTrail, vUv);
    g -= tr.rg * 0.16;
    vec3 c = voidAt(g);
    c.r = mix(c.r, voidAt(g + vec2(0.003 * u, 0.0)).r, 0.7);
    c.b = mix(c.b, voidAt(g - vec2(0.003 * u, 0.0)).b, 0.7);
    float edge = smoothstep(0.38, 0.5, abs(u));
    float shade = 1.0 - abs(u) * 2.0;
    float sheenPos = 0.18 * sin(uTime * 0.9 + col * 2.3 + vUv.y * 3.0);
    float sheen = pow(max(0.0, 1.0 - abs(u - sheenPos) * 5.0), 3.0) * (0.6 + 0.4 * sin(vUv.y * 7.0 - uTime * 1.6 + col));
    c *= 0.72 + 0.4 * shade - 0.12 * edge;
    vec2 pc = vec2((g.x - 0.5) * uRes.x / uRes.y, g.y - 0.5);
    float column = exp(-pc.x * pc.x / 0.09) * (0.5 + 0.5 * exp(-pc.y * pc.y / 0.08));
    c += vec3(0.10, 0.34, 0.38) * column * (0.18 + 0.3 * sheen);
    c += vec3(0.25, 0.62, 0.66) * (sheen * 0.05 + edge * 0.05) * (0.5 + column) + vec3(0.9, 0.2, 0.25) * tr.b * 0.05;
    c *= 1.0 - 0.35 * uScatter;
    vec2 d = vUv - 0.5;
    c *= mix(1.0, smoothstep(0.95, 0.2, length(d * vec2(1.0, 0.82))), 0.7);
    c += (hash(vUv * uRes + fract(uTime * 7.0) * 97.0) - 0.5) * 0.025;
    gl_FragColor = vec4(c * uFade, 1.0);
  }`,
  depthTest: false, depthWrite: false,
});
backMat.toneMapped = false;
const backScene = new THREE.Scene(); backScene.add(quad(backMat));

/* ------------------------------------------------------------- the cluster */
// Each spore is a point sprite shaded as a glossy sphere (key light from the top right, like
// the asset's area light), teal-dark; about one in seven glows crimson. Out-of-focus spores
// (far from the focus plane) grow into soft discs — a cheap depth of field.
const sporeVert = `
uniform float uBurst, uScatter, uTime, uSize, uFocus, uAperture;
attribute float aRad, aRa, aSeed;
varying float vRed, vBlur, vDepth, vAlpha;
varying vec3 vView;
vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
void main(){
  vRed = smoothstep(0.905, 0.935, aRa);
  // the burst: each spore travels from a tight core to its place, slow motion; red ones are
  // flung a little further and swirl on the way; per-spore timing so it does not move as one
  float dur = mix(2.6, 4.6, aSeed) + vRed * 0.6;
  float k = clamp((uBurst - 0.15 * aSeed) / dur, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - k, 4.0);
  vec3 home = position;
  vec3 p = mix(home * 0.03 + (aSeed - 0.5) * 0.02, home, e);
  p *= 1.0 + vRed * 0.12 * sin(k * 3.14159);                        // overshoot, then settle
  p = rotY(p, (1.0 - e) * (1.2 + vRed));                           // the swirl
  // gentle life: every spore drifts a little around its place
  p += 0.012 * vec3(sin(uTime * 0.7 + aSeed * 40.0), sin(uTime * 0.5 + aSeed * 23.0), cos(uTime * 0.6 + aSeed * 31.0));
  // scroll: the cluster scatters outwards and drifts up as the section closes
  p *= 1.0 + uScatter * (1.4 + 1.6 * aSeed);
  p.y += uScatter * uScatter * 0.6 * aSeed;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vView = mv.xyz;
  vDepth = -mv.z;
  float coc = abs(vDepth - uFocus) * uAperture;                    // circle of confusion
  vBlur = clamp(coc, 0.0, 1.0);
  float px = aRad * uSize / vDepth;
  gl_PointSize = clamp(px * 1.35 * (1.0 + 2.2 * vBlur), 1.5, 64.0);
  vAlpha = (1.0 - 0.75 * vBlur) * smoothstep(0.0, 0.05, k) * (1.0 - smoothstep(0.55, 1.0, uScatter));
  gl_Position = projectionMatrix * mv;
}`;
const sporeFrag = `
uniform vec3 uKey; uniform float uTime;
varying float vRed, vBlur, vDepth, vAlpha;
varying vec3 vView;
float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
void main(){
  vec2 c = gl_PointCoord * 2.0 - 1.0; c.y = -c.y;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  // a defocused spore is a flat disc; a sharp one a lit sphere
  vec3 n = vec3(c, sqrt(1.0 - r2));
  vec3 L = normalize(uKey);
  float diff = max(dot(n, L), 0.0);
  vec3 V = vec3(0.0, 0.0, 1.0);
  float spec = pow(max(dot(reflect(-L, n), V), 0.0), 40.0);
  float rim = pow(1.0 - n.z, 2.5);
  vec3 teal = vec3(0.07, 0.22, 0.25) * (0.3 + 1.1 * diff) + vec3(0.7, 0.95, 1.0) * spec * 1.1 + vec3(0.12, 0.45, 0.5) * rim * 0.9;
  vec3 red = vec3(0.95, 0.06, 0.12) * (0.75 + 0.45 * diff) + vec3(1.0, 0.75, 0.75) * spec * 0.8;
  vec3 col = mix(teal, red, vRed);
  // depth haze: the far side sinks into the teal void
  col = mix(col, vec3(0.03, 0.10, 0.12), smoothstep(3.8, 5.4, vDepth) * (1.0 - 0.6 * vRed));
  col = mix(col, col * (0.6 + 0.4 * (1.0 - r2)), vBlur);
  // screen-door transparency for soft discs (no sorting needed); the grain matches the film
  float a = vAlpha * mix(1.0, smoothstep(1.0, 0.3, r2), vBlur);
  if (a < hash(gl_FragCoord.xy + fract(uTime * 3.0) * 17.0)) discard;
  gl_FragColor = vec4(col, 1.0);
}`;
const sporeMat = new THREE.ShaderMaterial({
  uniforms: { uBurst: { value: 0 }, uScatter: { value: 0 }, uTime: { value: 0 }, uSize: { value: 1 },
    uFocus: { value: 4.3 }, uAperture: { value: 0.55 }, uKey: { value: new THREE.Vector3(0.6, 0.55, 0.6) } },
  vertexShader: sporeVert, fragmentShader: sporeFrag, depthTest: true, depthWrite: true,
});
// red glow: the crimson spores drawn again, larger and additive, for the bloom of the asset
const glowFrag = `
varying float vRed, vBlur, vDepth, vAlpha;
varying vec3 vView;
void main(){
  if (vRed < 0.5) discard;
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float g = exp(-dot(c, c) * 3.2);
  gl_FragColor = vec4(vec3(1.0, 0.08, 0.14) * g * 0.12 * vAlpha, 1.0);
}`;
const glowVert = sporeVert.replace('gl_PointSize = clamp(px * (1.0 + 2.2 * vBlur) + vRed * 1.0, 1.0, 64.0);', 'gl_PointSize = clamp(px * 3.6 * (1.0 + vBlur), 2.0, 72.0);');
const glowMat = new THREE.ShaderMaterial({
  uniforms: sporeMat.uniforms, vertexShader: glowVert, fragmentShader: glowFrag,
  transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const cluster = new THREE.Group();
const spores = new THREE.Points(geo, sporeMat); spores.frustumCulled = false;
const glows = new THREE.Points(geo, glowMat); glows.frustumCulled = false; glows.renderOrder = 2;
cluster.add(spores, glows);
const scene = new THREE.Scene();
scene.add(cluster);

/* ------------------------------------------------------------- the water sphere */
// Blendkit "Water" (Miklós Malinovszky, Royalty Free) rebuilt as a live shader: light-blue
// transmissive water with volume absorption (#68B1CC), a noise bump, pale foam patches. The set
// and the cluster are rendered first; the sphere then refracts that image, tints it by how much
// water the ray crosses, and adds fresnel reflection, a key highlight and a thin bright rim.
// Its life: a drop forms at the centre and swells as the spores burst (a jelly overshoot);
// the cursor stirs it; scrolling away it bursts like a soap film from the top, then re-forms.
const R_SPHERE = 1.0;
const rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true, samples: weak ? 0 : 4 });
const waterVert = `
uniform float uTime, uWobble, uScale;
varying vec3 vN, vW, vObj;
float wob(vec3 n, float t){
  return sin(n.x * 4.1 + t * 1.3) * sin(n.y * 3.7 - t * 1.1) * sin(n.z * 4.6 + t * 0.9)
       + 0.5 * sin(n.x * 7.3 - t * 1.7 + n.z * 5.1) * sin(n.y * 6.1 + t * 1.4);
}
void main(){
  vec3 n = normalize(position);
  float w = wob(n, uTime);
  vec3 p = n * ${R_SPHERE.toFixed(2)} * uScale * (1.0 + uWobble * w);
  // normal of the wobbled surface: finite differences along two tangents
  vec3 t1 = normalize(cross(n, abs(n.y) < 0.99 ? vec3(0, 1, 0) : vec3(1, 0, 0))), t2 = cross(n, t1);
  float e = 0.02;
  vec3 a = normalize(n + t1 * e), b = normalize(n + t2 * e);
  vec3 pa = a * (1.0 + uWobble * wob(a, uTime)), pb = b * (1.0 + uWobble * wob(b, uTime));
  vec3 nn = normalize(cross(pa - p / (${R_SPHERE.toFixed(2)} * uScale), pb - p / (${R_SPHERE.toFixed(2)} * uScale)));
  if (dot(nn, n) < 0.0) nn = -nn;
  vObj = n;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * nn);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const waterFrag = `
uniform sampler2D uScene; uniform vec2 uRes; uniform float uTime, uPop, uForm, uStir;
uniform vec3 uKey;
varying vec3 vN, vW, vObj;
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm3(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * n3(p); p = p * 2.07 + 3.1; a *= 0.5; } return s; }
void main(){
  // the burst: the film tears open from the top and the hole runs down, with a ragged edge
  float tear = 1.0 - (vObj.y * 0.5 + 0.5);                              // 0 at the top pole
  float rag = fbm3(vObj * 3.5 + uTime * 0.2);
  float cut = uPop * 1.35 - 0.15;
  if (tear + 0.25 * (rag - 0.5) < cut) discard;
  float rimCut = smoothstep(0.06, 0.0, tear + 0.25 * (rag - 0.5) - cut) * step(0.001, uPop);

  vec3 V = normalize(cameraPosition - vW);
  // the asset's bump: two layered noises over the surface, drifting like moving water
  vec3 q = vObj * 2.6 + vec3(0.0, uTime * 0.08, uTime * 0.05);
  vec3 bump = vec3(fbm3(q + 1.7), fbm3(q + 9.2), fbm3(q + 4.4)) - 0.5;
  vec3 N = normalize(vN + bump * (0.35 + 0.6 * uStir));
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = 0.03 + 0.97 * pow(1.0 - ndv, 4.0);

  // refraction of what is behind/inside, with a little dispersion
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 off = N.xy * (1.0 - ndv) * 0.05 + bump.xy * 0.008;
  vec3 refr = vec3(texture2D(uScene, uv - off * 1.025).r, texture2D(uScene, uv - off).g, texture2D(uScene, uv - off * 0.975).b);
  // volume absorption (#68B1CC): thicker in the middle of the drop
  vec3 absorb = vec3(0.408, 0.695, 0.8);
  vec3 col = refr * mix(vec3(1.0), absorb * 1.15, 0.45 * ndv) + vec3(0.02, 0.07, 0.08) * ndv;
  // reflection of the void: the teal shaft above right, near-black below
  vec3 R = reflect(-V, N);
  vec3 env = mix(vec3(0.01, 0.03, 0.035), vec3(0.18, 0.55, 0.6), smoothstep(-0.2, 0.9, R.y * 0.7 + R.x * 0.5));
  col = mix(col, env, fres * 0.85);
  // key highlight and a soft second one, foam patches like the material's white flecks
  vec3 L = normalize(uKey);
  col += vec3(0.85, 1.0, 1.0) * pow(max(dot(R, L), 0.0), 160.0) * 0.75;
  col += vec3(0.4, 0.75, 0.8) * pow(max(dot(R, normalize(vec3(-0.6, -0.3, 0.7))), 0.0), 20.0) * 0.18;
  float foam = smoothstep(0.58, 0.78, fbm3(vObj * 2.2 + vec3(uTime * 0.03, 0.0, uTime * 0.02)));
  col = mix(col, vec3(0.78, 0.92, 0.94), foam * 0.16 * (0.4 + 0.6 * ndv));
  // the thin bright edge of the film, and the glowing lip of the tear
  col += vec3(0.45, 0.88, 0.92) * pow(1.0 - ndv, 6.0) * 0.55;
  col += vec3(1.0, 0.35, 0.42) * rimCut * 0.9 + vec3(0.6, 0.95, 1.0) * rimCut * 0.4;
  // the drop forming: fade in from the edge first
  float a = smoothstep(0.0, 0.25, uForm);
  gl_FragColor = vec4(mix(refr, col, a), 1.0);
}`;
const waterMat = new THREE.ShaderMaterial({
  uniforms: { uScene: { value: rt.texture }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uWobble: { value: 0.03 },
    uScale: { value: 1 }, uPop: { value: 0 }, uForm: { value: 1 }, uStir: { value: 0 }, uKey: { value: new THREE.Vector3(0.55, 0.7, 0.6) } },
  vertexShader: waterVert, fragmentShader: waterFrag, side: THREE.FrontSide, depthTest: false, depthWrite: false,
});
const water = new THREE.Mesh(new THREE.IcosahedronGeometry(1, weak ? 24 : 48), waterMat);
water.frustumCulled = false;
const waterScene = new THREE.Scene();
const waterGroup = new THREE.Group(); waterGroup.add(water); waterScene.add(waterGroup);
// the aura: a camera-facing disc behind the sphere, glowing just outside its rim and fading
// out into the void, so the sphere stands apart from the dark (aqua, a breath of crimson)
const haloMat = new THREE.ShaderMaterial({
  uniforms: { uR: { value: 0.5 }, uK: { value: 1 }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uR, uK, uTime; varying vec2 vP;
  void main(){
    float d = length(vP) / uR;                              // 1 at the sphere's silhouette
    float outer = exp(-pow(max(d - 1.0, 0.0) * 3.2, 1.2)) * step(0.0, d - 0.94);
    float inner = smoothstep(0.7, 1.0, d) * step(d, 1.0);
    float breathe = 0.85 + 0.15 * sin(uTime * 0.8);
    float a = atan(vP.y, vP.x);
    vec3 c = vec3(0.30, 0.78, 0.84) * (outer * 0.55 + inner * 0.18) * breathe
           + vec3(1.0, 0.18, 0.28) * outer * 0.10 * (0.5 + 0.5 * sin(a * 2.0 + uTime * 0.4));
    gl_FragColor = vec4(c * uK, 1.0);
  }`,
  transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
});
const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), haloMat);
halo.frustumCulled = false;
const haloScene = new THREE.Scene(); haloScene.add(halo);
// a straight copy: the shaders already write display values, so no colour-space conversion
const copyMat = new THREE.ShaderMaterial({ uniforms: { uTex: { value: rt.texture } }, vertexShader: FULL_VERT,
  fragmentShader: `uniform sampler2D uTex; varying vec2 vUv; void main(){ gl_FragColor = texture2D(uTex, vUv); }`,
  depthTest: false, depthWrite: false });
const copyScene = new THREE.Scene(); copyScene.add(quad(copyMat));
let stir = 0;
// the film's tear and the cards' feed run on their own clocks, not on the scroll position:
// scrolling only says "open" or "close", the motion then takes its own (slow) time
let popV = 0, cardG = 1;
// card details that come alive once their card is out of the slot
const chartPaths = document.querySelectorAll('.card.mid .chart path');
const chartFill = chartPaths[0], chartLine = chartPaths[1];
if (chartLine) { chartLine.setAttribute('pathLength', '1'); chartLine.style.strokeDasharray = '1 1'; }
const needle = document.querySelector('.tl .head');
let drawV = 0, needleT = -1;
// scroll-scrubbed, but heavy: the value chases its scroll target with an easing AND a speed
// limit, so a fast wheel flick still plays out slowly — in both directions
const follow = (cur, target, dt, ease, minDur) => {
  const step = (target - cur) * (1 - Math.exp(-ease * dt));
  const lim = dt / minDur;
  return cur + Math.max(-lim, Math.min(lim, step));
};
const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
cam.position.set(0, 0, 4.3);

let W = 1, H = 1;
function layout() {
  W = innerWidth; H = innerHeight;
  R.setSize(W, H, false);
  backMat.uniforms.uRes.value.set(W * DPR, H * DPR);
  rt.setSize(Math.round(W * DPR), Math.round(H * DPR));
  waterMat.uniforms.uRes.value.set(Math.round(W * DPR), Math.round(H * DPR));
  cam.aspect = W / H;
  cam.updateProjectionMatrix();
  // sprite size in pixels per world unit at distance 1
  sporeMat.uniforms.uSize.value = (H * DPR) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
  // the cluster sits a little low in the frame, behind the headline's last line
  cluster.position.set(0, phone ? -0.12 : -0.16, 0);
  cluster.scale.setScalar(phone ? 0.52 : 0.78);
}
layout();
addEventListener('resize', layout);

let pointer = { x: 0, y: 0 }, pTarget = { x: 0, y: 0 };
let lastMove = -1e9;
if (q.has('mx')) pTarget = { x: num('mx', 0), y: num('my', 0) };
else addEventListener('pointermove', (e) => {
  pTarget = { x: (e.clientX / innerWidth) * 2 - 1, y: -((e.clientY / innerHeight) * 2 - 1) };
  lastMove = performance.now();
});
const spin = { y: 0, x: 0 };

/* ------------------------------------------------------------- clock */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t, a, d) => clamp((t - a) / d);
const outCubic = (x) => 1 - (1 - x) ** 3;
const outExpo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const stats = [...document.querySelectorAll('.stat')].map((el) => {
  const n = el.querySelector('.num');
  return { el, n, to: Number(n.dataset.to), suffix: n.dataset.suffix || '' };
});
const inEls = [...document.querySelectorAll('[data-in]')];
// the three proof cards: the middle one shoots up from below the screen first, then the two
// side cards follow, thrown out sideways from behind it and landing tilted towards him
const cardMid = document.querySelector('.card.mid'), cardL = document.querySelector('.card.l'), cardR = document.querySelector('.card.r');
const backOut = (x) => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; };
const heroEls = [document.getElementById('hero'), document.getElementById('heroFront')];
const shade = document.getElementById('shade');
const track = document.getElementById('track');
function scrollProgress() {
  if (SCROLL !== null) return { p: SCROLL, hand: 0 };
  const run = track.offsetHeight - innerHeight;
  const p = clamp(scrollY / Math.max(run, 1));
  const hand = clamp((scrollY - run) / innerHeight);
  return { p, hand };
}
let prevT = 0;
let pS = null, handS = 0;
// hover lift for the cards (eased in JS: the cards' transform is set every frame)
const hoverT = new Map(), hoverV = new Map();
document.querySelectorAll('.card').forEach((c) => {
  hoverT.set(c, 0); hoverV.set(c, 0);
  c.addEventListener('pointerenter', () => hoverT.set(c, 1));
  c.addEventListener('pointerleave', () => hoverT.set(c, 0));
});

function frame(t, raw) {
  // the scene follows the scroll with inertia: going down or coming back up it glides
  // between states (like a slow cross-fade), never snapping
  const dts = Math.min(0.05, Math.max(0, t - prevT));
  if (pS === null || FROZEN_T !== null) { pS = raw.p; handS = raw.hand; }
  else { const k = 1 - Math.exp(-dts * 4.5); pS += (raw.p - pS) * k; handS += (raw.hand - handS) * k; }
  const p = pS, hand = handS;
  if (reduced) t = Math.max(t, 6);
  const dtReal = Math.min(0.25, Math.max(0, t - prevT));   // wall-clock step for the timed animations
  const dt = Math.min(0.05, dtReal); prevT = t;
  const fade = outCubic(span(t, 0.0, 0.55));
  // the burst: slow motion on arrival (skipped under reduced motion)
  const burst = reduced ? 99 : Math.max(0, t - 0.25);
  // the sphere tears open slowly once the visitor starts to leave (≈2.6 s), and closes again
  // as slowly when they come back; the freed spores only scatter once it is open
  // the sphere follows the scroll as before, just a touch slower: a slightly longer stretch
  // of scroll and a light extra easing (no hard speed limit)
  const popTarget = smooth(0.04, 0.4, p);
  if (FROZEN_T !== null) popV = popTarget;
  else popV = follow(popV, popTarget, dtReal, 3.2, 0.9);
  const pop = popV;
  const scatter = smooth(0.16, 1.0, p) * 0.9 + 0.1 * outCubic(hand);

  // cursor: the cluster turns towards it, heavy and slow; idle, it drifts round on its own
  const idle = q.has('mx') || reduced ? false : performance.now() - lastMove > 3500;
  const goal = idle ? { x: 0.5 * Math.sin(t * 0.18), y: 0.25 * Math.sin(t * 0.13 + 1.3) } : pTarget;
  const k = FROZEN_T !== null ? 1 : 1 - Math.exp(-dt * 2.2);
  pointer.x += (goal.x - pointer.x) * k;
  pointer.y += (goal.y - pointer.y) * k;
  spin.y = pointer.x * 0.9 + (reduced ? 0 : t * 0.04);
  spin.x = -pointer.y * 0.45;
  cluster.rotation.set(spin.x, spin.y, 0);
  cam.position.z = 4.3 / (1 + 0.22 * inOut(p));

  // the drop: appears at the centre, swells with the burst and overshoots like jelly
  const tt = Math.max(0, burst - 0.05);
  const grow = reduced ? 1 : Math.max(0.04, 0.12 + 0.88 * (1 - Math.exp(-2.6 * tt) * Math.cos(3.0 * tt)));
  const settle = Math.exp(-1.1 * tt);
  if (lastMouseUv && mouseUv.x > -1) stir += Math.min(1, mouseUv.distanceTo(lastMouseUv) * 6);
  stir *= Math.exp(-dt * 1.6);
  stir = Math.min(stir, 1.2);
  waterGroup.position.copy(cluster.position);
  waterGroup.rotation.copy(cluster.rotation);
  waterGroup.scale.copy(cluster.scale).multiplyScalar(1.02);
  waterMat.uniforms.uScale.value = grow * (1 + 0.035 * pop);
  waterMat.uniforms.uWobble.value = 0.012 + 0.08 * settle + 0.05 * stir + 0.06 * pop;
  waterMat.uniforms.uTime.value = t;
  // the aura follows the sphere, sized to its silhouette, and dies with the burst
  const rWorld = R_SPHERE * waterGroup.scale.x * waterMat.uniforms.uScale.value;
  halo.position.copy(waterGroup.position);
  halo.quaternion.copy(cam.quaternion);
  halo.scale.setScalar(rWorld * 2.4);
  haloMat.uniforms.uR.value = 1 / 2.4;
  haloMat.uniforms.uK.value = Math.min(1, tt * 1.5) * (1 - pop) * (1 + 0.4 * Math.min(1, stir));
  haloMat.uniforms.uTime.value = t;
  const scr = new THREE.Vector3().copy(waterGroup.position).project(cam);
  const edge = new THREE.Vector3().copy(waterGroup.position).add(new THREE.Vector3(0, rWorld, 0)).project(cam);
  backMat.uniforms.uGlowPos.value.set(scr.x * 0.5 + 0.5, scr.y * 0.5 + 0.5);
  backMat.uniforms.uGlowR.value = Math.abs(edge.y - scr.y) * 0.5;
  backMat.uniforms.uGlowK.value = Math.min(1, tt * 1.2) * (1 - pop);
  waterMat.uniforms.uPop.value = pop;
  waterMat.uniforms.uForm.value = Math.min(1, tt * 2.0);
  waterMat.uniforms.uStir.value = Math.min(1, stir);
  sporeMat.uniforms.uBurst.value = burst;
  sporeMat.uniforms.uScatter.value = scatter;
  sporeMat.uniforms.uTime.value = t;
  sporeMat.uniforms.uFocus.value = cam.position.z;
  backMat.uniforms.uTime.value = t;
  backMat.uniforms.uFade.value = fade;
  backMat.uniforms.uScatter.value = scatter;

  if (lastMouseUv && mouseUv.x > -1) mouseVel.copy(mouseUv).sub(lastMouseUv).divideScalar(Math.max(dt, 1 / 120));
  else mouseVel.set(0, 0);
  lastMouseUv = mouseUv.clone();
  mouseVel.clampLength(0, 6);
  trailMat.uniforms.uPrev.value = trailA.texture;
  trailMat.uniforms.uMouse.value.copy(mouseUv);
  trailMat.uniforms.uVel.value.copy(mouseVel).multiplyScalar(0.6);
  trailMat.uniforms.uAspect.value = W / H;
  trailMat.uniforms.uDt.value = Math.max(dt, 1 / 120);
  R.setRenderTarget(trailB); R.render(trailScene, ortho); R.setRenderTarget(null);
  [trailA, trailB] = [trailB, trailA];
  backMat.uniforms.uTrail.value = trailA.texture;
  R.setRenderTarget(rt);
  R.clear();
  R.render(backScene, ortho);
  R.clearDepth();
  R.render(scene, cam);
  R.setRenderTarget(null);
  R.clear();
  R.render(copyScene, ortho);
  if (pop < 0.999) { R.render(haloScene, cam); R.render(waterScene, cam); }

  const out = 1 - smooth(0.12, 0.5, p);
  words.forEach((w, i) => {
    const e = outCubic(span(t, 1.05 + i * 0.055, 0.75));
    w.el.style.transform = `translateY(${(1 - e) * 105}%)`;
    w.el.style.opacity = String(e * out);
  });
  h1.style.transform = `translateX(-50%) translateY(${-70 * p}px)`;
  stats.forEach((s, i) => {
    const a = span(t, 1.62 + i * 0.12, 0.45);
    const c = outExpo(span(t, 1.7 + i * 0.12, 1.25));
    s.el.style.opacity = String(a * (1 - smooth(0.06 + i * 0.03, 0.36 + i * 0.03, p)));
    s.el.style.transform = `translateY(${(1 - outCubic(a)) * 14 - 40 * p}px)`;
    s.n.textContent = `${Math.round(s.to * c)}${s.suffix}`;
  });
  inEls.forEach((el) => {
    const which = el.dataset.in;
    const start = which === 'nav' ? 0.2 : which === 'eyebrow' ? 0.95 : which === 'cards' ? 2.6 : 2.3;
    const e = outCubic(span(t, start, 0.7));
    el.style.opacity = String(e * (which === 'nav' ? 1 : out));
    if (which === 'cards') el.style.transform = `translateY(${(1 - e) * 60 - 90 * p}px)`;
    else if (which !== 'nav') el.style.transform = `translateY(${(1 - e) * 12}px)`;
  });
  if (cardMid) {
    // ATM feed: the bottom edge of the screen is the slot. One clock (cardG: 0 = all out,
    // 1 = all in) drives the three cards in turn — right, middle, left going in, and the
    // reverse coming out — so reversing half-way reverses the order too. Each card moves
    // along its own tilt with a mechanical ease and a tiny catch at the end.
    // before 2.35 s they wait in the slot; after that the scroll drives them, heavily
    const cardTarget = t < 2.35 ? 1 : Math.max(smooth(0.02, 0.36, raw.p), raw.hand > 0 ? 1 : 0);
    if (FROZEN_T !== null) cardG = raw.p > 0.02 ? smooth(0.02, 0.36, p) : clamp(1 - (t - 2.35) / 1.7);
    else cardG = follow(cardG, cardTarget, dtReal, 4.0, 1.2);   // all three in ≈1.2 s
    const hov = (el) => { const v = hoverV.get(el) + (hoverT.get(el) - hoverV.get(el)) * (1 - Math.exp(-dt * 10)); hoverV.set(el, v); return v; };
    const order = [[cardR, 1], [cardMid, 0], [cardL, -1]];   // index 0 goes in first
    // one after another, overlapping: the next card starts when the previous is ~40 % through
    const STAG = 0.6;
    order.forEach(([el, side], i) => {
      const k = clamp(cardG * (1 + 2 * STAG) - i * STAG);
      const feed = k < 1 ? (k * k * (3 - 2 * k)) : 1;          // smooth mechanical travel
      const tick = Math.sin(Math.min(1, k * 1.15) * Math.PI) * 0.025 * (1 - k); // the catch of the rollers
      const h = hov(el);
      const y = (feed + tick) * 112;                           // % of the card's own height
      el.style.opacity = String(k > 0.98 ? 0 : 1);
      el.style.transform = `rotate(${side * 11}deg) translateY(calc(${y}% - ${16 * h}px)) scale(${1 + 0.02 * h})`;
      if (el === cardMid) {
        // the chart draws itself left to right once the card is out; the fill rises under it
        const out = k < 0.12;
        drawV = FROZEN_T !== null ? (out ? 1 : 0) : follow(drawV, out ? 1 : 0, dtReal, 2.0, out ? 1.6 : 0.5);
        const d = inOut(drawV);
        if (chartLine) chartLine.style.strokeDashoffset = String(1 - d);
        if (chartFill) {
          chartFill.style.transformOrigin = '50% 100%';
          chartFill.style.transform = `scaleY(${smooth(0.15, 1, d)})`;
          chartFill.style.opacity = String(smooth(0.1, 0.9, d));
        }
      }
      if (el === cardR && needle) {
        // the laser needle: like a rev counter at ignition, it kicks left and right with a
        // dying swing and settles at "now" (46 %); replays each time the card comes out
        if (k < 0.12) { if (needleT < 0) needleT = 0; needleT += FROZEN_T !== null ? 3 : dtReal; }
        else needleT = -1;
        const tau = Math.max(0, needleT);
        const swing = needleT < 0 ? -46 : -46 * Math.exp(-1.6 * tau) * Math.cos(6.5 * tau);
        needle.style.left = `${Math.max(0, Math.min(100, 46 + swing))}%`;
      }
    });
  }
  const sc = hand > 0 ? `scale(${1 - 0.08 * hand})` : '';
  for (const el of [...heroEls, canvas]) el.style.transform = sc;
  shade.style.opacity = String(0.55 * hand);
}

let visible = true;
document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
await document.fonts.ready;
if (FROZEN_T !== null) {
  for (let i = 0; i < 3; i++) { frame(FROZEN_T, scrollProgress()); await new Promise(requestAnimationFrame); }
  document.documentElement.dataset.ready = '1';
} else {
  const t0 = performance.now();
  const loop = (now) => { const sp = scrollProgress(); if (visible && sp.hand < 1) frame((now - t0) / 1000, sp); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  document.documentElement.dataset.ready = '1';
}
