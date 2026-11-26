/**
 * Hero — baked character (night).
 *
 * The studio light is baked by Cycles into the character's own texture; the browser draws him
 * unlit with that texture over the rendered set, so he looks like the Blender frame while the
 * head turns smoothly towards the cursor at full frame rate on any device (no lights, no
 * shadows to compute). Scroll pushes in; smoke rolls in from the left and closes the section.
 *
 * URL: ?t=<s> freezes the clock · ?scroll=0..1 · ?mx=&my= (-1..1) fake cursor · ?lang=uz
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) ? Number(q.get(k)) : d);
const FROZEN_T = q.has('t') ? Number(q.get('t')) : null;
const SCROLL = q.has('scroll') ? Number(q.get('scroll')) : null;
const FORCE_SMOKE = num('smoke', 0);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width: 720px)').matches;
if (q.get('accent') === 'lime') document.documentElement.dataset.accent = 'lime';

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
    cm1: '10 tadan 9 ta mahsulot', cm2: 'har kuni real mijozlar ishlatadi', cm3: 'Live', cr: 'Deploy tarixi', crn: 'Bitta saytda 72 ta deploy — va davom etmoqda' };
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
const DPR = Math.min(devicePixelRatio, phone ? 1.5 : 2);
const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(DPR);
R.outputColorSpace = THREE.SRGBColorSpace;
R.toneMapping = THREE.NoToneMapping;           // the bake already went through Blender's AgX
R.autoClear = false;

// The site's CSP (connect-src 'self') blocks fetch() of blob: URLs, which GLTFLoader uses for
// embedded textures when createImageBitmap exists. Hiding it makes the loader fall back to an
// <img> element, which the CSP allows (img-src blob:).
try { self.createImageBitmap = undefined; } catch (e) { /* read-only in some browsers */ }
const texLoader = new THREE.TextureLoader();
const loadTex = (u, cs) => new Promise((res, rej) => texLoader.load(u, (t) => { t.colorSpace = cs; res(t); }, undefined, rej));
const [plate, heavy, gltf] = await Promise.all([
  loadTex('plate.jpg', THREE.NoColorSpace),
  loadTex('plates/bg_heavy.jpg', THREE.NoColorSpace),
  new GLTFLoader().loadAsync('hero.glb'),
]);
const lampsGltf = await new GLTFLoader().loadAsync('lamps.glb');
for (const t of [plate, heavy]) { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; }
const PLATE = new THREE.Vector2(plate.image.width, plate.image.height);

const FULL_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const COMMON = `
uniform vec2 uRes, uPlate, uFocus; uniform float uZoom, uTime;
vec2 view(vec2 uv){ return uFocus + (uv - uFocus) / uZoom; }
vec2 cover(vec2 uv){ float a = uRes.x / uRes.y, p = uPlate.x / uPlate.y;
  vec2 s = a > p ? vec2(1.0, p / a) : vec2(a / p, 1.0); return (uv - 0.5) * s + 0.5; }
float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
`;
const shared = { uRes: { value: new THREE.Vector2() }, uPlate: { value: PLATE }, uFocus: { value: new THREE.Vector2(0.5, 0.6) }, uZoom: { value: 1 }, uTime: { value: 0 } };
/* --- cursor trail: a small velocity field the cursor stirs, advected and fading like water ---
   R,G = smear vector, B = energy. Ping-pong at low resolution: cheap on any device. */
const TRAIL = 192;
const rtOpts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
let trailA = new THREE.WebGLRenderTarget(TRAIL, TRAIL, rtOpts), trailB = new THREE.WebGLRenderTarget(TRAIL, TRAIL, rtOpts);
const trailMat = new THREE.ShaderMaterial({
  uniforms: { uPrev: { value: null }, uMouse: { value: new THREE.Vector2(-9, -9) }, uVel: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uDt: { value: 0.016 } },
  vertexShader: FULL_VERT,
  fragmentShader: `
  uniform sampler2D uPrev; uniform vec2 uMouse, uVel; uniform float uAspect, uDt; varying vec2 vUv;
  void main(){
    vec4 prev = texture2D(uPrev, vUv - texture2D(uPrev, vUv).rg * 0.6 * uDt);   // carried along by itself
    vec2 d = (vUv - uMouse) * vec2(uAspect, 1.0);
    float splat = exp(-dot(d, d) / 0.012);
    vec2 v = prev.rg * pow(0.955, uDt * 60.0) + uVel * splat;                    // fades like settling water
    float e = prev.b * pow(0.95, uDt * 60.0) + length(uVel) * splat;
    gl_FragColor = vec4(clamp(v, -3.0, 3.0), min(e, 4.0), 1.0);
  }`,
  depthTest: false, depthWrite: false,
});
const trailScene = new THREE.Scene(); 

const backMat = new THREE.ShaderMaterial({
  uniforms: { ...shared, uPlateTex: { value: plate }, uFade: { value: 1 }, uTrail: { value: null }, uCols: { value: phone ? 14 : 26 } },
  vertexShader: FULL_VERT,
  fragmentShader: COMMON + `
  uniform sampler2D uPlateTex, uTrail; uniform float uFade, uCols; varying vec2 vUv;
  vec3 plateAt(vec2 uv){ return texture2D(uPlateTex, cover(view(uv))).rgb; }
  void main(){
    // the whole set seen through fluted (ribbed) glass: vertical columns, each refracting its
    // own slice sideways and stretching it, while a slow upward ripple runs through them like
    // water in a fountain
    float x = vUv.x * uCols;
    float col = floor(x), u = fract(x) - 0.5;
    float flow = sin(uTime * 1.1 - vUv.y * 9.0 + col * 1.7) * 0.5 + sin(uTime * 0.6 - vUv.y * 4.0 + col * 0.9) * 0.5;
    vec2 g = vUv;
    g.x += u * (2.2 + 0.4 * flow) / uCols;                         // the lens of each rib
    g.y += 0.010 * flow + 0.018 * u * u;                           // flowing, bowed slices
    // the cursor stirs it: what it drags through smears and slowly settles back
    vec4 tr = texture2D(uTrail, vUv);
    g -= tr.rg * 0.16;
    vec3 c = plateAt(g);
    // a touch of dispersion and the rib's own light: bright edge, darker belly
    c.r = mix(c.r, plateAt(g + vec2(0.0025 * u, 0.0)).r, 0.6);
    c.b = mix(c.b, plateAt(g - vec2(0.0025 * u, 0.0)).b, 0.6);
    float edge = smoothstep(0.38, 0.5, abs(u));
    // each rib is a rounded glass rod: dark at its sides, a bright sheen that rides up and
    // down it with the flow (the fountain shimmer), a hairline highlight at its edge
    float shade = 1.0 - abs(u) * 2.0;
    float sheenPos = 0.18 * sin(uTime * 0.9 + col * 2.3 + vUv.y * 3.0);
    float sheen = pow(max(0.0, 1.0 - abs(u - sheenPos) * 5.0), 3.0) * (0.6 + 0.4 * sin(vUv.y * 7.0 - uTime * 1.6 + col));
    c *= 0.70 + 0.38 * shade - 0.12 * edge;
    // a pale light column behind him, seen through the ribs: brightest in the middle, each
    // rib catching it on its rounded face (Northline-style silver glow), dark at the sides
    float cx = (g.x - 0.5) * uRes.x / uRes.y;
    float hy = vUv.y - 0.42;   // strongest behind his head and shoulders, softer under the headline
    float column = exp(-cx * cx / 0.075) * (0.45 + 0.55 * exp(-hy * hy / 0.06));
    vec3 glow = vec3(0.82, 0.86, 0.92) * column * (0.55 + 0.45 * shade + 0.6 * sheen);
    c = c * (1.0 - 0.35 * column) + glow * 0.62;
    c += vec3(0.62, 0.72, 0.95) * (sheen * 0.10 + edge * 0.10) * (0.6 + column) + vec3(0.7, 0.8, 1.0) * tr.b * 0.06;
    gl_FragColor = vec4(c * uFade * 0.86, 1.0);
  }`,
  depthTest: false, depthWrite: false,
});
backMat.toneMapped = false;
const overMat = new THREE.ShaderMaterial({
  uniforms: { ...shared, uHeavy: { value: heavy }, uSmoke: { value: 0 }, uFade: { value: 1 } },
  vertexShader: FULL_VERT,
  fragmentShader: COMMON + `
  uniform sampler2D uHeavy; uniform float uSmoke, uFade; varying vec2 vUv;
  void main(){
    vec2 uv = view(vUv);
    vec2 q = vec2(uv.x * uRes.x / uRes.y, uv.y);
    // smoke rolls in from the LEFT: thin broken wisps first, a closed bank at the end
    vec2 flow = vec2(-uTime * 0.09, uTime * 0.015);
    float n = fbm(q * 2.2 + flow), n2 = fbm(q * vec2(3.4, 5.0) + flow * 1.6 + 7.3);
    float front = -0.25 + 1.55 * smoothstep(0.0, 0.75, uSmoke);
    float body = smoothstep(front + 0.12, front - 0.28, uv.x + 0.32 * (n - 0.5) - 0.12 * (uv.y - 0.5));
    float thick = smoothstep(0.15, 1.0, uSmoke);
    float holes = mix(smoothstep(0.35, 0.75, n2), 1.0, thick * thick);
    float flood = body * holes * mix(0.55, 1.0, thick) * step(0.001, uSmoke);
    vec3 col = texture2D(uHeavy, cover(uv)).rgb * 0.86;
    // the resting carpet keeps drifting in front of him
    float wisp = fbm(q * vec2(1.6, 4.2) + vec2(uTime * 0.07, 0.0)) * fbm(q * 3.1 - vec2(uTime * 0.04, 0.0));
    float wa = clamp(wisp * smoothstep(0.24, 0.0, uv.y) * 0.5, 0.0, 1.0);
    vec3 rgb = vec3(0.62, 0.65, 0.72) * wa * (1.0 - flood) + col * flood;
    float a = wa * (1.0 - flood) + flood;
    vec2 d = vUv - 0.5;
    float vig = (1.0 - smoothstep(0.95, 0.22, length(d * vec2(1.0, 0.82)))) * 0.6 + (1.0 - uFade);
    rgb *= 1.0 - vig; a = a + vig * (1.0 - a);
    rgb += (hash(vUv * uRes + fract(uTime * 7.0) * 97.0) - 0.5) * 0.03 * a;
    gl_FragColor = vec4(rgb, a);
  }`,
  transparent: true, depthTest: false, depthWrite: false,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});
overMat.toneMapped = false;
const quad = (m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; return o; };
trailScene.add(quad(trailMat));
let mouseUv = new THREE.Vector2(-9, -9), lastMouseUv = null, mouseVel = new THREE.Vector2();
addEventListener('pointermove', (e) => { mouseUv = new THREE.Vector2(e.clientX / innerWidth, 1 - e.clientY / innerHeight); });
const backScene = new THREE.Scene(); backScene.add(quad(backMat));
const overScene = new THREE.Scene(); overScene.add(quad(overMat));
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

/* ------------------------------------------------------------- character */
const scene = gltf.scene;
const cam = gltf.cameras[0];
cam.updateMatrixWorld(true);
const BASE_FOV = cam.fov;
let headBone = null;
scene.traverse((o) => {
  if (o.isBone && o.name === 'head') headBone = o;
  if (o.isMesh) {
    o.frustumCulled = false;
    const map = o.material.map;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = R.capabilities.getMaxAnisotropy();
    o.material = new THREE.MeshBasicMaterial({ map });   // unlit: the light is in the texture
  }
});
const headRest = headBone.quaternion.clone();
const _pq = new THREE.Quaternion(), _dq = new THREE.Quaternion(), _e = new THREE.Euler();
function turnHead(yaw, pitch) {
  headBone.parent.updateMatrixWorld(true);
  headBone.parent.getWorldQuaternion(_pq);
  _dq.setFromEuler(_e.set(-pitch, yaw, 0, 'YXZ'));
  headBone.quaternion.copy(_pq.clone().invert().multiply(_dq).multiply(_pq).multiply(headRest));
}

/* ------------------------------------------------------------- lamps */
// the two lamp heads are live too: they swing to aim at the point under the cursor; their
// soft beams move with them. Simple lights only shade the dark metal fixtures.
const lampScene = new THREE.Scene();
const lamps = {};
lampsGltf.scene.traverse((o) => { if (o.name === 'KeyPivot' || o.name === 'FillPivot') lamps[o.name] = o; });
for (const l of Object.values(lamps)) { lampScene.attach(l); }
lampScene.add(new THREE.HemisphereLight(0x9fb2d8, 0x2a2a30, 1.2));
const lampSun = new THREE.DirectionalLight(0xc8d4ff, 1.6); lampSun.position.set(1, 2, 2); lampScene.add(lampSun);
const lampScale = {};
for (const [k, l] of Object.entries(lamps)) lampScale[k] = l.scale.x * num('lampk', 0.6);
const BEAM_VERT = `varying float vAlong; varying vec3 vN, vV;
void main(){ vAlong = 1.0 - (position.y + 0.5); vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp; }`;
const BEAM_FRAG = `uniform vec3 uColor; uniform float uStrength; varying float vAlong; varying vec3 vN, vV;
void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
  float fall = smoothstep(0.0, 0.08, vAlong) * pow(1.0 - vAlong, 1.4);
  gl_FragColor = vec4(uColor, edge * fall * uStrength); }`;
function makeBeam(color, strength) {
  const m = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
    vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.2, 1, 48, 1, true), m);
  b.frustumCulled = false; b.renderOrder = 5; scene.add(b); return b;
}
const keyBeam = makeBeam(0xffd8a8, 0.16), fillBeam = makeBeam(0xb8ccff, 0.11);
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3();
const UP3 = new THREE.Vector3(0, 1, 0);
function aimLamp(pivot, target, beam) {
  const pos = pivot.getWorldPosition(new THREE.Vector3());
  _f.copy(target).sub(pos).normalize();
  _u.copy(UP3).addScaledVector(_f, -UP3.dot(_f)).normalize();
  _x.crossVectors(_f, _u);
  _m.makeBasis(_x, _f.clone().negate(), _u.clone().negate());   // lamp frame: -Y is the barrel
  const wq = new THREE.Quaternion().setFromRotationMatrix(_m);
  const pq = pivot.parent.getWorldQuaternion(new THREE.Quaternion());
  pivot.quaternion.copy(pq.invert().multiply(wq));
  pivot.scale.setScalar(lampScale[pivot.name]);
  const lens = pos.clone().addScaledVector(_f, 0.12 * lampScale[pivot.name] / 0.5);
  const len = lens.distanceTo(target) * 1.15;
  beam.position.copy(lens).addScaledVector(_f, len / 2);
  beam.scale.set(1, len, 1);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), _f);
}

let W = 1, H = 1;
function layout() {
  W = innerWidth; H = innerHeight;
  R.setSize(W, H, false);
  shared.uRes.value.set(W * DPR, H * DPR);
  const a = W / H, p = PLATE.x / PLATE.y;
  const t = Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2));
  cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(a > p ? t * (p / a) : t));
  cam.aspect = a;
  cam.clearViewOffset();
  cam.updateProjectionMatrix();
}
layout();
addEventListener('resize', layout);
function applyZoom(z, f) {
  shared.uZoom.value = z; shared.uFocus.value.copy(f);
  if (z <= 1.0001) { cam.clearViewOffset(); cam.updateProjectionMatrix(); return; }
  const w = W / z, h = H / z;
  cam.setViewOffset(W, H, f.x * W - w / 2, (1 - f.y) * H - h / 2, w, h);
  cam.updateProjectionMatrix();
}
const headPos = headBone.getWorldPosition(new THREE.Vector3());
const faceScr = headPos.clone().add(new THREE.Vector3(0, 0.07, 0)).project(cam);
const FOCUS = new THREE.Vector2(faceScr.x * 0.5 + 0.5, faceScr.y * 0.5 + 0.5 - 0.02);
const faceY = headPos.y + 0.07;
const aim = new THREE.Vector3(0, faceY, headPos.z), aimGoal = aim.clone();

let pointer = { x: 0, y: 0.15 }, pTarget = { x: 0, y: 0.15 };
let lastMove = -1e9;
if (q.has('mx')) pTarget = { x: num('mx', 0), y: num('my', 0) };
else addEventListener('pointermove', (e) => {          // the visitor's own movement: always on
  pTarget = { x: (e.clientX / innerWidth) * 2 - 1, y: -((e.clientY / innerHeight) * 2 - 1) };
  lastMove = performance.now();
});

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
  const dt = Math.min(0.05, Math.max(0, t - prevT)); prevT = t;
  const fade = outCubic(span(t, 0.0, 0.55));
  const push = 1 + 0.26 * inOut(p);
  // starts once scrolling begins, never at once: thin wisps first, a closed bank at the end
  const smoke = Math.max(FORCE_SMOKE, smooth(0.08, 1.0, p) * 0.85 + 0.15 * outCubic(hand));

  // cursor: eased; with no movement for a while he looks around on his own (touch too)
  const idle = q.has('mx') || reduced ? false : performance.now() - lastMove > 3500;
  const goal = idle ? { x: 0.4 * Math.sin(t * 0.3), y: 0.2 + 0.45 * Math.sin(t * 0.21 + 1.3) } : pTarget;
  const k = FROZEN_T !== null ? 1 : 1 - Math.exp(-dt * 6.0);
  pointer.x += (goal.x - pointer.x) * k;
  pointer.y += (goal.y - pointer.y) * k;
  // limits (Asad): a little left/right, mostly up/down
  const YAW = THREE.MathUtils.degToRad(num('yaw', 12)), UP = THREE.MathUtils.degToRad(num('up', 14)), DOWN = THREE.MathUtils.degToRad(5);
  const py = pointer.y - 0.1;
  turnHead(YAW * pointer.x, py > 0 ? UP * py : DOWN * py);
  // lamps: swing towards the cursor within a box around him, a beat behind the head
  aimGoal.set(0.10 * pointer.x, faceY + (pointer.y - 0.1) * (pointer.y > 0.1 ? 0.14 : 0.25), headPos.z);
  aim.lerp(aimGoal, FROZEN_T !== null ? 1 : 1 - Math.exp(-dt * 3.0));
  aimLamp(lamps.KeyPivot, aim, keyBeam);
  aimLamp(lamps.FillPivot, aim.clone().add(new THREE.Vector3(0.04, -0.02, 0)), fillBeam);
  applyZoom(push, FOCUS);
  shared.uTime.value = t;
  backMat.uniforms.uFade.value = fade;
  overMat.uniforms.uSmoke.value = smoke;
  overMat.uniforms.uFade.value = fade;
  // stir the water: cursor velocity (screen uv per second) splatted where the cursor is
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
  R.clear();
  R.render(backScene, ortho);
  R.render(lampScene, cam);
  R.render(scene, cam);
  R.render(overScene, ortho);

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
    const lift = -90 * p;
    const hov = (el) => { const v = hoverV.get(el) + (hoverT.get(el) - hoverV.get(el)) * (1 - Math.exp(-dt * 10)); hoverV.set(el, v); return v; };
    const m = span(t, 2.45, 0.75);
    const em = outExpo(m);
    const hm = hov(cardMid);
    cardMid.style.opacity = String(Math.min(1, m * 3));
    cardMid.style.transform = `translateY(calc(${(1 - em) * 115}% + ${lift - 16 * hm}px)) scale(${1 + 0.02 * hm})`;
    // the side cards fan out like cards held in a hand: pivot below the middle, tilted outwards
    [[cardL, -1], [cardR, 1]].forEach(([el, side]) => {
      const k = span(t, 2.75, 0.95);
      const e = backOut(k);
      const h = hov(el);
      el.style.opacity = String(Math.min(1, k * 4));
      el.style.transform = `translate(${-side * (1 - e) * 60}%, calc(${(1 - e) * 90}% + ${lift - 18 * h}px)) rotate(${side * (11 * e - 3 * h)}deg) scale(${1 + 0.02 * h})`;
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
