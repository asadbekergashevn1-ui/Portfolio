/**
 * Hero — live 3D prototype.
 *
 * Back canvas: the Blender plate (sky, sparse clouds, grid floor, ground smoke, lamp rail).
 * Front canvas: the character and both lamp heads, drawn live with three.js. The head turns
 * towards the cursor; both lamps swing to aim at the point under the cursor and really light
 * him (two spot lights with shadows). On scroll the camera pushes in and the ground smoke
 * floods up from the floor; the next scene then slides over.
 *
 * URL: ?t=<s> freezes the intro clock · ?scroll=0..1 · ?mx=&my= (-1..1) fake cursor
 *      ?lang=uz · ?headline=a|b|c · ?accent=lime · ?smoke=0..1
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) ? Number(q.get(k)) : d);
const FROZEN_T = q.has('t') ? Number(q.get('t')) : null;
const SCROLL = q.has('scroll') ? Number(q.get('scroll')) : null;
const FORCE_SMOKE = num('smoke', 0);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width: 720px)').matches;
if (q.get('accent') === 'lime') document.documentElement.dataset.accent = 'lime';
if (q.has('tag')) { document.documentElement.dataset.tag = '1'; document.getElementById('tag').textContent = q.get('tag'); }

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
  const labels = ['Tayyor mahsulot', 'Qator kod', 'Ishlab turgan baza', 'Bitta saytda deploy'];
  const notes = ['6 ta yoʻnalish', 'qoʻlda yozilgan, sanalgan', 'PostgreSQL va Supabase', 'va davom etmoqda'];
  document.querySelectorAll('.stat').forEach((s, i) => { s.querySelector('.label').textContent = labels[i]; s.querySelector('.note').textContent = notes[i]; });
  document.querySelector('.ctas .primary').firstChild.textContent = 'Ishlarni koʻrish ';
  document.querySelector('.ctas .ghost').textContent = 'Keysni oʻqish';
  document.documentElement.lang = 'uz';
}

/* ------------------------------------------------------------- renderers */
const bgCanvas = document.getElementById('bg');
const fgCanvas = document.getElementById('fg');
// device tier: phones and weak devices render fewer pixels and no shadows
const weak = phone || (navigator.deviceMemory && navigator.deviceMemory <= 4);
const DPR = Math.min(devicePixelRatio, weak ? 1.25 : 1.75);
const bgR = new THREE.WebGLRenderer({ canvas: bgCanvas, antialias: false, powerPreference: 'high-performance' });
const fgR = new THREE.WebGLRenderer({ canvas: fgCanvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
for (const r of [bgR, fgR]) r.setPixelRatio(DPR);
bgR.outputColorSpace = THREE.SRGBColorSpace;
bgR.toneMapping = THREE.AgXToneMapping;
bgR.autoClear = false;
fgR.setClearColor(0x000000, 0);
fgR.outputColorSpace = THREE.SRGBColorSpace;
fgR.toneMapping = THREE.AgXToneMapping;
fgR.toneMappingExposure = num('exp', 0.66);
fgR.shadowMap.enabled = !weak;
fgR.shadowMap.type = THREE.PCFSoftShadowMap;
fgR.autoClear = false;

/* ------------------------------------------------------------- assets */
const texLoader = new THREE.TextureLoader();
const loadTex = (u) => new Promise((res, rej) => texLoader.load(u, (t) => { t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; res(t); }, undefined, rej));
const [plateLight, plateHeavy, gltf] = await Promise.all([
  loadTex('plates/bg_light.jpg'),
  loadTex('plates/bg_heavy.jpg'),
  new GLTFLoader().loadAsync('hero3d.json'),
]);
const PLATE = new THREE.Vector2(plateLight.image.width, plateLight.image.height);

/* ------------------------------------------------------------- back: the plate */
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
const shared = {
  uRes: { value: new THREE.Vector2() }, uPlate: { value: PLATE }, uFocus: { value: new THREE.Vector2(0.5, 0.6) },
  uZoom: { value: 1 }, uTime: { value: 0 },
};
const bgMat = new THREE.ShaderMaterial({
  uniforms: { ...shared, uLight: { value: plateLight }, uFade: { value: 1 }, uDim: { value: num('dim', 0.55) }, uBlur: { value: num('blur', 2.2) } },
  vertexShader: FULL_VERT,
  fragmentShader: COMMON + `
  uniform sampler2D uLight; uniform float uFade, uDim, uBlur; varying vec2 vUv;
  void main(){
    // shallow focus: the set falls further out of focus than the plate's own depth of field,
    // so the sharp live figure sits in front of it like the earlier Blender frames
    vec2 su = cover(view(vUv));
    vec2 px = uBlur / uRes * vec2(1.0, 1.0);
    vec3 c = vec3(0.0); float wsum = 0.0;
    for (int i = -3; i <= 3; i++) for (int j = -3; j <= 3; j++) {
      vec2 o = vec2(float(i), float(j));
      float w = exp(-dot(o, o) / 8.0);
      c += texture2D(uLight, su + o * px).rgb * w; wsum += w;
    }
    c /= wsum;
    // dark vibe: the set sits well under the figure — darker, a touch desaturated, cooler
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, 0.8) * uDim;
    gl_FragColor = vec4(c * uFade, 1.0);
  }`,
  depthTest: false, depthWrite: false,
});
const quad = () => new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
const bgScene = new THREE.Scene();
const bgQuad = quad(); bgQuad.material = bgMat; bgQuad.frustumCulled = false; bgScene.add(bgQuad);
const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

/* ------------------------------------------------------------- front: character + lamps */
const scene = gltf.scene;
const cam = gltf.cameras[0];
cam.updateMatrixWorld(true);
const BASE_FOV = cam.fov;                 // vertical fov of the 16:9 plate camera
let headBone = null, rootBone = null;
const lamps = {};
scene.traverse((o) => {
  if (o.isBone && o.name === 'head') headBone = o;
  if (o.isBone && o.name === 'root') rootBone = o;
  if (o.name === 'KeyPivot' || o.name === 'FillPivot') lamps[o.name] = o;
  if (o.isMesh) {
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const m = o.material;
    if (m && m.map) m.map.anisotropy = 4;
    // dark hair: a broad soft sheen, not a grey glare under the key lamp
    if (m && m.name === 'HairDark') {
      o.material = new THREE.MeshPhysicalMaterial({ color: 0x0b0a09, roughness: 0.78, metalness: 0, specularIntensity: 0.18,
        sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x2a2622), envMapIntensity: 0.15 });
    }
  }
});
const headRest = headBone.quaternion.clone();
// the lamp heads live on the BACK canvas, behind the headline (the figure stays in front of it);
// they keep their world transforms and get their own soft light for shading
const lampScene = new THREE.Scene();
for (const l of Object.values(lamps)) {
  l.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  lampScene.attach(l);
}
lampScene.add(new THREE.HemisphereLight(0x9fb2d8, 0x2a2a30, 1.2));
lampScene.environmentIntensity = 0.8;
const lampSun = new THREE.DirectionalLight(0xc8d4ff, 1.6); lampSun.position.set(1, 2, 2); lampScene.add(lampSun);
const lampRest = {};
const lampScale = {};
for (const [k, l] of Object.entries(lamps)) lampScale[k] = l.scale.x * num('lampk', 0.55);
for (const [k, l] of Object.entries(lamps)) lampRest[k] = { pos: l.getWorldPosition(new THREE.Vector3()) };

// image-based light: a neutral studio environment for the glossy lenses and skin sheen
const pmrem = new THREE.PMREMGenerator(fgR);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = num('env', 0.18);

// night: only a whisper of cool sky light; the two lamps do the work
const hemi = new THREE.HemisphereLight(0x8fa3c8, 0x24242a, num('hemi', 0.32));
scene.add(hemi);
const sun = new THREE.DirectionalLight(0x9db6ff, num('rim', 1.6));   // cool back-rim, from behind-right
sun.position.set(2.2, 3.2, -4.0);
scene.add(sun);

function makeSpot(color, intensity, angle, penumbra) {
  const s = new THREE.SpotLight(color, intensity, 9, angle, penumbra, 2);
  s.castShadow = !weak;
  s.shadow.mapSize.set(1024, 1024);
  s.shadow.bias = -0.0004;
  s.shadow.normalBias = 0.01;
  s.shadow.radius = 4;
  s.shadow.camera.near = 0.2;
  scene.add(s, s.target);
  return s;
}
const key = makeSpot(0xffdfb8, num('key', 6), THREE.MathUtils.degToRad(24), 0.85);
const fill = makeSpot(0xc6d6ff, num('fill', 3.2), THREE.MathUtils.degToRad(30), 0.9);

// visible beams: soft additive cones from each lens towards the aim point
const BEAM_FRAG = `
uniform vec3 uColor; uniform float uStrength; varying float vAlong; varying vec3 vN, vV;
void main(){
  float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
  float fall = smoothstep(0.0, 0.08, vAlong) * pow(1.0 - vAlong, 1.4);
  float a = edge * fall * uStrength;
  gl_FragColor = vec4(uColor, a);   // AdditiveBlending = SRC_ALPHA, ONE
}`;
const BEAM_VERT = `
varying float vAlong; varying vec3 vN, vV;
void main(){
  vAlong = 1.0 - (position.y + 0.5);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
function makeBeam(color, strength) {
  const g = new THREE.CylinderGeometry(0.035, 0.2, 1, 48, 1, true);   // narrow at the lens (top), a shaft not a cone
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
    vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const b = new THREE.Mesh(g, m);
  b.frustumCulled = false;
  lampScene.add(b);
  return b;
}
const keyBeam = makeBeam(0xffd8a8, num('beam', 0.16));
const fillBeam = makeBeam(0xb8ccff, num('beam', 0.16) * 0.7);

/* ------------------------------------------------------------- front: smoke over everything */
const fgOverMat = new THREE.ShaderMaterial({
  uniforms: { ...shared, uHeavy: { value: plateHeavy }, uSmoke: { value: 0 }, uGrain: { value: 0.03 } },
  vertexShader: FULL_VERT,
  fragmentShader: COMMON + `
  uniform sampler2D uHeavy; uniform float uSmoke, uGrain; varying vec2 vUv;
  void main(){
    vec2 uv = view(vUv);
    float aspect = uRes.x / uRes.y;
    vec2 q = vec2(uv.x * aspect, uv.y);
    // the flood: the rendered heavy-smoke plate rises from the floor behind a ragged front
    float n = fbm(q * 2.6 + vec2(uTime * 0.05, -uTime * 0.02));
    float front = -0.12 + 1.25 * uSmoke;
    float flood = smoothstep(front + 0.10, front - 0.16, uv.y + 0.22 * (n - 0.5)) * step(0.001, uSmoke);
    vec3 col = texture2D(uHeavy, cover(uv)).rgb;
    // the resting carpet keeps drifting in front of his waist
    float wisp = fbm(q * vec2(1.6, 4.2) + vec2(uTime * 0.07, 0.0)) * fbm(q * 3.1 - vec2(uTime * 0.04, 0.0));
    float band = smoothstep(0.26 + 0.9 * uSmoke, 0.0, uv.y);
    float wa = clamp(wisp * band * (0.55 + 0.6 * uSmoke), 0.0, 1.0);
    vec3 wc = vec3(0.80, 0.82, 0.86);
    // premultiplied: flood over wisps
    vec3 rgb = wc * wa * (1.0 - flood) + col * flood;
    float a = wa * (1.0 - flood) + flood;
    // vignette as a darkening veil, and film grain
    vec2 d = vUv - 0.5;
    float vig = (1.0 - smoothstep(0.95, 0.22, length(d * vec2(1.0, 0.82)))) * 0.62;
    rgb = rgb * (1.0 - vig); a = a + vig * (1.0 - a);
    float g = (hash(vUv * uRes + fract(uTime * 7.0) * 97.0) - 0.5) * uGrain;
    rgb += g * a;
    gl_FragColor = vec4(rgb, a);
  }`,
  transparent: true, depthTest: false, depthWrite: false,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
});
fgOverMat.toneMapped = false;
bgMat.toneMapped = false;
const overScene = new THREE.Scene();
const overQuad = quad(); overQuad.material = fgOverMat; overQuad.frustumCulled = false; overScene.add(overQuad);

/* ------------------------------------------------------------- camera fit */
// The plate is a 16:9 "cover" crop; the live camera crops identically, and the scroll
// push-in zooms both about the same focus point (setViewOffset), so they never drift apart.
let W = 1, H = 1;
const facePt = new THREE.Vector3();
function layout() {
  W = innerWidth; H = innerHeight;
  for (const r of [bgR, fgR]) r.setSize(W, H, false);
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
function screenOf(v) { const s = v.clone().project(cam); return new THREE.Vector2(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); }
function applyZoom(z, focus) {
  shared.uZoom.value = z; shared.uFocus.value.copy(focus);
  if (z <= 1.0001) { cam.clearViewOffset(); cam.updateProjectionMatrix(); return; }
  const w = W / z, h = H / z;
  cam.setViewOffset(W, H, focus.x * W - w / 2, (1 - focus.y) * H - h / 2, w, h);
  cam.updateProjectionMatrix();
}

/* ------------------------------------------------------------- aiming */
const ray = new THREE.Raycaster();
const plane = new THREE.Plane();
const headWorld = new THREE.Vector3();
headBone.getWorldPosition(headWorld);
const faceY = headWorld.y + 0.07;                      // eye line, a little above the neck pivot
const camPos = cam.getWorldPosition(new THREE.Vector3());
const toCam = camPos.clone().sub(headWorld).setY(0).normalize();
plane.setFromNormalAndCoplanarPoint(toCam, headWorld);  // the plane of the figure, facing the camera
const aim = new THREE.Vector3(0, faceY, headWorld.z);
const aimTarget = aim.clone();
function pointToWorld(nx, ny) {                         // nx, ny in -1..1, y up
  ray.setFromCamera(new THREE.Vector2(nx, ny), cam);
  const out = new THREE.Vector3();
  return ray.ray.intersectPlane(plane, out) ? out : aim.clone();
}

const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
function aimLamp(pivot, target, spot, beam) {
  const pos = pivot.getWorldPosition(new THREE.Vector3());
  _f.copy(target).sub(pos).normalize();
  _u.copy(UP).addScaledVector(_f, -UP.dot(_f)).normalize();
  _x.crossVectors(_f, _u);
  // lamp local frame (glTF from Blender): -Y is the barrel axis, -Z the Blender "up" hint
  _m.makeBasis(_x, _f.clone().negate(), _u.clone().negate());
  const wq = new THREE.Quaternion().setFromRotationMatrix(_m);
  const pq = pivot.parent.getWorldQuaternion(new THREE.Quaternion());
  pivot.quaternion.copy(pq.invert().multiply(wq));
  pivot.scale.setScalar(lampScale[pivot.name]);
  pivot.updateMatrixWorld(true);
  const lens = pos.clone().addScaledVector(_f, 0.12);
  spot.position.copy(lens);
  spot.target.position.copy(target);
  spot.target.updateMatrixWorld();
  const len = lens.distanceTo(target) * 1.15;
  beam.position.copy(lens).addScaledVector(_f, len / 2);
  beam.scale.set(1, len, 1);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), _f);
}

const _pq = new THREE.Quaternion(), _dq = new THREE.Quaternion(), _e = new THREE.Euler();
function turnHead(yaw, pitch) {
  rootBone.updateMatrixWorld(true);
  headBone.parent.getWorldQuaternion(_pq);
  _dq.setFromEuler(_e.set(-pitch, yaw, 0, 'YXZ'));
  const local = _pq.clone().invert().multiply(_dq).multiply(_pq);
  headBone.quaternion.copy(local.multiply(headRest));
}

/* ------------------------------------------------------------- pointer */
let pointer = { x: 0, y: 0.1 }, pTarget = { x: 0, y: 0.1 };
let lastMove = -1e9;
if (q.has('mx')) pTarget = { x: num('mx', 0), y: num('my', 0) };
else if (!reduced) addEventListener('pointermove', (e) => {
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

const KEY_I = key.intensity, FILL_I = fill.intensity;
const baseFace = screenOf(new THREE.Vector3(0, faceY, headWorld.z));
let prevT = 0;

/** The master sequence. Every value on screen is a function of (t, scroll, cursor). */
function frame(t, { p, hand }) {
  if (reduced) t = Math.max(t, 6);
  const dt = Math.min(0.05, Math.max(0, t - prevT)); prevT = t;
  // A · reveal — the set fades up, the key lamp strikes, the fill follows
  const fade = outCubic(span(t, 0.0, 0.55));
  const kOn = outCubic(span(t, 0.38, 0.85));
  const fOn = outCubic(span(t, 0.82, 0.8));
  // C · scroll — the camera pushes in on the face, the type clears, the smoke floods
  const push = 1 + 0.28 * inOut(p);
  const smokeIn = 0.3 * (1 - outCubic(span(t, 0.3, 2.6)));
  const smokeOut = inOut(smooth(0.5, 1.0, p)) * 0.8 + 0.2 * outCubic(hand);
  const smoke = Math.max(FORCE_SMOKE, smokeIn, smokeOut);

  // cursor: with no movement for a while the figure looks around on his own (touch screens too)
  const idle = q.has('mx') ? false : performance.now() - lastMove > 3500;
  const goal = idle ? { x: 0.35 * Math.sin(t * 0.3), y: 0.1 + 0.4 * Math.sin(t * 0.21 + 1.3) } : pTarget;
  const k = FROZEN_T !== null ? 1 : 1 - Math.exp(-dt * 5.5);
  pointer.x += (goal.x - pointer.x) * k;
  pointer.y += (goal.y - pointer.y) * k;

  // the head turns towards the cursor (eased, limited), the lamps aim at the point under it
  // limits (Asad): only a little left/right, mostly up/down — for the head and the lamps
  const YAW = THREE.MathUtils.degToRad(num('yaw', 9)), PITCH = THREE.MathUtils.degToRad(num('pitch', 13));
  const py = pointer.y - 0.1;                       // looks up more freely than down (hair would hide the face)
  turnHead(YAW * pointer.x, PITCH * (py > 0 ? py : py * 0.45));
  // the lamps swing towards the cursor but never let go of him: the aim point is pulled
  // half-way back to the face and kept in a box around the figure, so he always stays lit
  // and no fixture ever turns its lens into the camera or straight down
  const cur = pointToWorld(pointer.x, pointer.y);
  aimTarget.set(
    THREE.MathUtils.clamp(cur.x * 0.12, -0.08, 0.08),
    THREE.MathUtils.clamp(faceY + (cur.y - faceY) * 0.45, faceY - 0.28, faceY + 0.12),
    headWorld.z,
  );
  aim.lerp(aimTarget, FROZEN_T !== null ? 1 : 1 - Math.exp(-dt * 3.2));   // lamps are heavier than a head
  // a slight lag between the two fixtures reads as two operators, not one rig
  const fillAim = aim.clone().add(new THREE.Vector3(0.05, -0.03, 0));
  aimLamp(lamps.KeyPivot, aim, key, keyBeam);
  aimLamp(lamps.FillPivot, fillAim, fill, fillBeam);
  key.intensity = KEY_I * kOn * (1 + 0.025 * Math.sin(t * 0.9));
  fill.intensity = FILL_I * fOn;
  keyBeam.material.uniforms.uStrength.value = num('beam', 0.16) * kOn;
  fillBeam.material.uniforms.uStrength.value = num('beam', 0.16) * 0.7 * fOn;

  const face = screenOf(new THREE.Vector3(0, faceY, headWorld.z));
  applyZoom(push, new THREE.Vector2(baseFace.x, baseFace.y - 0.02));
  shared.uTime.value = t;
  bgMat.uniforms.uFade.value = fade;
  fgOverMat.uniforms.uSmoke.value = smoke;
  fgCanvas.style.opacity = String(fade);

  bgR.clear();
  bgR.render(bgScene, orthoCam);
  lampScene.environment = scene.environment;
  bgR.render(lampScene, cam);
  fgR.clear();
  fgR.render(scene, cam);
  fgR.render(overScene, orthoCam);

  // type — headline words, then the four counters, then the rest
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
    const start = which === 'nav' ? 0.2 : which === 'eyebrow' ? 0.95 : 2.3;
    const e = outCubic(span(t, start, 0.7));
    el.style.opacity = String(e * (which === 'nav' ? 1 : out));
    if (which !== 'nav') el.style.transform = `translateY(${(1 - e) * 12}px)`;
  });
  // handoff: the hero recedes while the next scene slides over it
  const sc = hand > 0 ? `scale(${1 - 0.08 * hand})` : '';
  for (const el of [...heroEls, bgCanvas, fgCanvas]) el.style.transform = sc;
  shade.style.opacity = String(0.55 * hand);
}

// render only while the hero is on screen and the tab is visible
let visible = true;
document.addEventListener('visibilitychange', () => { visible = !document.hidden; });

await document.fonts.ready;
if (FROZEN_T !== null) {
  for (let i = 0; i < 4; i++) { frame(FROZEN_T, scrollProgress()); await new Promise(requestAnimationFrame); }
  document.documentElement.dataset.ready = '1';
} else {
  const t0 = performance.now();
  const loop = (now) => {
    const sp = scrollProgress();
    if (visible && sp.hand < 1) frame((now - t0) / 1000, sp);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  document.documentElement.dataset.ready = '1';
}
