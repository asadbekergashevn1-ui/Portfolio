/**
 * Hero prototype — one WebGL2 pass and one master timeline.
 *
 * Layers, back to front, all inside a single fragment shader:
 *   1. the studio plate rendered in Blender (lamps off ↔ on crossfade)
 *   2. the portrait: Asad's real photograph, relit per pixel by the two lamps from a
 *      depth-derived normal map and cut out by a depth matte (no generated face)
 *   3. art-directed mirror slicing over one half of the figure
 *   4. camera push-in, grain, vignette
 * The text above it is ordinary HTML, animated from the same clock.
 *
 * URL: ?t=<s> freezes the intro clock · ?scroll=0..1 overrides scroll progress
 *      ?distort=0..1 forces slicing · ?accent=lime · ?headline=a|b|c · ?lang=uz
 *      ?guides=1 draws layout guides · ?tag=<text> stamps the frame
 */
const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) ? Number(q.get(k)) : d);
const FROZEN_T = q.has('t') ? Number(q.get('t')) : null;
const SCROLL = q.has('scroll') ? Number(q.get('scroll')) : null;
const FORCE_DISTORT = num('distort', 0);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (q.get('accent') === 'lime') document.documentElement.dataset.accent = 'lime';
if (q.get('guides') === '1') document.documentElement.dataset.guides = '1';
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

/* ------------------------------------------------------------- webgl */
const canvas = document.getElementById('scene');
const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false });
const phone = matchMedia('(max-width: 720px)').matches;

const VERT = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uSetOn, uSetOff, uAlbedo, uNormal, uMatte;
uniform vec2 uRes, uSetSize;
uniform vec4 uPortrait;          // screen-uv rect: x, y (bottom), w, h
uniform vec2 uFace;              // face centre inside the portrait (uv, y up)
uniform float uSetLight, uKey, uFill, uFade, uRise;
uniform float uZoom; uniform vec2 uFocus;
uniform float uIntensity, uCoverage, uSlices, uSeparation, uRefract, uWave, uTime;
uniform vec2 uSliceX;            // slicing band, screen uv
uniform vec2 uSliceY;
uniform vec2 uPointer;
uniform float uGrain;

vec3 toLin(vec3 c){ return pow(c, vec3(2.2)); }
vec3 toSrgb(vec3 c){ return pow(max(c, 0.0), vec3(1.0/2.2)); }
float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }

vec2 cover(vec2 uv, vec2 canvas, vec2 img){
  float ca = canvas.x / canvas.y, ia = img.x / img.y;
  vec2 s = ca > ia ? vec2(1.0, ia / ca) : vec2(ca / ia, 1.0);
  return (uv - 0.5) * s + 0.5;
}

// The portrait, relit. Tangent space: +x right, +y up, +z toward the viewer.
// Two normal sources are blended: the depth-derived map carries the face's own detail
// (brow, nose, cheek), and an ellipsoid around the head plus a cylinder across the
// shoulders carry the large volume, so the key light can fall off across the head the
// way it would on a real one instead of washing the photo evenly.
vec3 portrait(vec2 p, out float a){
  float inside = step(0.0, p.x) * step(p.x, 1.0) * step(0.0, p.y) * step(p.y, 1.0);
  // shoulders dissolve into the dark at the bottom and sides of the crop
  float feather = smoothstep(0.0, 0.30, p.y) * smoothstep(0.0, 0.10, p.x) * smoothstep(1.0, 0.90, p.x);
  a = texture(uMatte, p).r * inside * feather;
  vec3 alb = toLin(texture(uAlbedo, p).rgb);

  vec3 nd = texture(uNormal, p).rgb * 2.0 - 1.0;
  nd.xy *= 2.2;
  nd = normalize(nd);
  vec2 r = (p - uFace) / vec2(0.27, 0.36);
  float rr = dot(r, r);
  vec3 nh = normalize(vec3(r.x, r.y * 0.55, sqrt(max(1.0 - min(rr, 1.0), 0.0)) + 0.12));
  float onHead = smoothstep(1.35, 0.55, rr);
  float cx = clamp((p.x - 0.5) / 0.55, -1.0, 1.0);
  vec3 nt = normalize(vec3(cx, 0.22, sqrt(1.0 - cx * cx) + 0.05));
  float onTorso = smoothstep(uFace.y - 0.30, uFace.y - 0.42, p.y);
  vec3 n = normalize(mix(mix(nd, nh, 0.58 * onHead), mix(nd, nt, 0.7), onTorso));

  vec3 Lk = normalize(vec3(-0.80, 0.48, 0.52));   // key: warm, upper left
  vec3 Lf = normalize(vec3( 0.85, 0.30, 0.45));   // fill: cool, upper right
  const float wrap = 0.10;
  float dk = max((dot(n, Lk) + wrap) / (1.0 + wrap), 0.0);
  float df = max((dot(n, Lf) + wrap) / (1.0 + wrap), 0.0);
  vec2 asp = vec2(1.0, 1.3);
  float poolK = smoothstep(0.72, 0.06, distance(p * asp, (uFace + vec2(-0.06, 0.04)) * asp));
  float poolF = smoothstep(0.80, 0.12, distance(p * asp, (uFace + vec2(0.08, 0.02)) * asp));
  vec3 keyC = vec3(1.00, 0.82, 0.64) * 2.35;
  vec3 fillC = vec3(0.62, 0.76, 1.00) * 0.42;
  vec3 V = vec3(0.0, 0.0, 1.0);
  float sk = pow(max(dot(n, normalize(Lk + V)), 0.0), 34.0) * 0.20;
  float sf = pow(max(dot(n, normalize(Lf + V)), 0.0), 34.0) * 0.06;
  float skin = smoothstep(0.035, 0.12, dot(alb, vec3(0.2126, 0.7152, 0.0722)));  // hair and knit stay matte
  vec3 c = alb * (0.010 + keyC * dk * poolK * uKey + fillC * df * poolF * uFill)
         + (keyC * sk * poolK * uKey * onHead + fillC * sf * poolF * uFill) * skin;
  // rim: the matte's own gradient marks the silhouette; the fill catches its right edge
  vec2 e = vec2(2.5) / vec2(textureSize(uMatte, 0));
  float rim = clamp((texture(uMatte, p - vec2(e.x, 0.0)).r - texture(uMatte, p + vec2(e.x, 0.0)).r) * 1.8, 0.0, 1.0);
  c += fillC * rim * 0.32 * uFill * smoothstep(0.30, 0.7, p.y);
  return c / (1.0 + c * 0.18);  // soft shoulder so the key never clips skin
}

uniform vec2 uLampK, uLampF;     // lamp lens positions, screen uv

// A light shaft in the haze: a cone from the lens towards the face.
float beam(vec2 uv, vec2 src, vec2 dst, float halfAngle, float aspect){
  vec2 s = src * vec2(aspect, 1.0), d = dst * vec2(aspect, 1.0), x = uv * vec2(aspect, 1.0);
  vec2 ax = normalize(d - s);
  vec2 v = x - s;
  float along = dot(v, ax);
  float perp = abs(v.x * ax.y - v.y * ax.x);
  float cone = smoothstep(halfAngle, halfAngle * 0.15, perp / max(along, 1e-3)) * step(0.0, along);
  return cone * smoothstep(1.35, 0.05, along) * smoothstep(0.0, 0.08, along);
}

vec3 scene(vec2 uv){
  vec2 su = cover(uv, uRes, uSetSize);
  vec3 setc = mix(toLin(texture(uSetOff, su).rgb), toLin(texture(uSetOn, su).rgb), uSetLight) * 0.62;  // the subject stays the brightest thing
  float aspect = uRes.x / uRes.y;
  vec2 target = vec2(uPortrait.x + uFace.x * uPortrait.z, uPortrait.y + uFace.y * uPortrait.w);
  setc += vec3(1.0, 0.80, 0.60) * beam(uv, uLampK, target, 0.20, aspect) * 0.055 * uKey;
  setc += vec3(0.60, 0.74, 1.0) * beam(uv, uLampF, target, 0.24, aspect) * 0.034 * uFill;
  vec2 p = (uv - vec2(uPortrait.x, uPortrait.y + uRise)) / uPortrait.zw;
  // the reserved character slot: a soft pool of light where both beams meet
  float slot = smoothstep(0.62, 0.0, distance(p * vec2(1.0, 0.85), vec2(0.5, 0.5) * vec2(1.0, 0.85)));
  setc += vec3(0.95, 0.86, 0.76) * slot * 0.032 * uKey + vec3(0.66, 0.76, 1.0) * slot * 0.018 * uFill;
  float a; vec3 pc = portrait(p, a);
  return mix(setc, pc, a);
}

// Vertical glass columns over one half of the figure: each refracts a slightly
// earlier strip of the image, so the face edge repeats, stretches and waves.
vec3 sliced(vec2 uv, out float m){
  float t = (uv.x - uSliceX.x) / (uSliceX.y - uSliceX.x);
  float edge = 1.0 - uCoverage;
  m = smoothstep(edge - 0.015, edge + 0.015, t) * step(0.0, t) * step(t, 1.0)
    * smoothstep(uSliceY.x, uSliceY.x + 0.06, uv.y) * smoothstep(uSliceY.y, uSliceY.y - 0.06, uv.y);
  float k = t * uSlices;
  float col = floor(k), u = fract(k);
  float colW = (uSliceX.y - uSliceX.x) / uSlices;
  float rank = col - floor(edge * uSlices);           // 0 at the leading column
  vec2 s = uv;
  s.x += -(rank + 1.0) * uSeparation * colW * 0.85 + (u - 0.5) * uRefract * colW;
  s.y += uWave * 0.010 * sin(col * 2.17 + uTime * 0.75 + uv.y * 7.0) * (0.4 + 0.6 * u);
  s.y = mix(s.y, uFocus.y, 0.018 * rank * uIntensity);  // slit stretch, growing with distance
  vec3 c = scene(s);
  float lens = 0.88 + 0.24 * abs(u - 0.5);
  float hl = smoothstep(0.90, 1.0, u) * (0.55 + 0.45 * sin(col * 1.7 + uPointer.x * 2.4));
  return c * vec3(0.93, 0.955, 1.0) * lens + hl * vec3(1.0, 0.97, 0.93) * 0.035;
}

void main(){
  vec2 uv = uFocus + (vUv - uFocus) / uZoom;
  float m;
  vec3 s = sliced(uv, m);
  vec3 c = mix(scene(uv), s, m * uIntensity);
  c *= uFade;
  vec2 d = vUv - 0.5;
  c *= mix(1.0, smoothstep(0.92, 0.25, length(d * vec2(1.0, 0.82))), 0.55);   // vignette
  vec3 o = toSrgb(c);
  o += (hash(vUv * uRes + fract(uTime * 7.0) * 97.0) - 0.5) * uGrain;          // film grain
  outColor = vec4(o, 1.0);
}`;

function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
const loc = gl.getAttribLocation(prog, 'aPos');
gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
const U = new Proxy({}, { get: (c, k) => (c[k] ??= gl.getUniformLocation(prog, k)) });

const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
function texture(unit, img) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

// No portrait is loaded: the character slot stays empty until the approved 3D asset
// exists. A 1×1 black texture stands in, so the matte is zero and the layer vanishes.
const blank = () => { const c = document.createElement('canvas'); c.width = c.height = 1; return c; };
const [setOn, setOff] = await Promise.all([
  // phones crop the centre of the same studio: the lamps fall outside the frame and only
  // their beams reach in from the top corners, which keeps the headline clear
  load('plates/set_on.jpg'),
  load('plates/set_off.jpg'),
]);
const albedo = { width: 660, height: 950 };   // reserved character box, same proportions as the 3D framing
[setOn, setOff, blank(), blank(), blank()].forEach((img, i) => texture(i, img));
['uSetOn', 'uSetOff', 'uAlbedo', 'uNormal', 'uMatte'].forEach((n, i) => gl.uniform1i(U[n], i));
gl.uniform2f(U.uSetSize, setOn.width, setOn.height);
gl.uniform2f(U.uFace, 0.47, 0.61);
// lens positions of the two lamps as they sit in the rendered plate (screen uv, y up)
gl.uniform2f(U.uLampK, num('lkx', phone ? 0.10 : 0.128), num('lky', phone ? 0.86 : 0.79));
gl.uniform2f(U.uLampF, num('lfx', phone ? 0.90 : 0.866), num('lfy', phone ? 0.88 : 0.875));

/* ------------------------------------------------------------- layout */
// Where the portrait sits, in screen uv. Phones get a taller crop of the same frame.
function layout() {
  const dpr = Math.min(devicePixelRatio, phone ? 1.25 : 1.5);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform2f(U.uRes, canvas.width, canvas.height);
  const H = num('ph', phone ? 0.60 : 0.70);              // portrait height as a share of the viewport
  const w = (H * innerHeight * (albedo.width / albedo.height)) / innerWidth;
  const x = 0.5 - w / 2 + num('px', 0.0);
  const y = num('py', phone ? 0.17 : -0.005);
  gl.uniform4f(U.uPortrait, x, y, w, H);
  const face = { x: x + 0.47 * w, y: y + 0.61 * H };
  gl.uniform2f(U.uSliceX, face.x + 0.012 * (phone ? 2.4 : 1), face.x + (phone ? 0.46 : 0.17));
  gl.uniform2f(U.uSliceY, y + 0.02, y + H * 0.97);
  return face;
}
let face = layout();
addEventListener('resize', () => { face = layout(); });

/* ------------------------------------------------------------- clock */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t, a, d) => clamp((t - a) / d);
const outCubic = (x) => 1 - (1 - x) ** 3;
const outExpo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

let pointer = { x: 0, y: 0 }, pTarget = { x: 0, y: 0 };
if (!phone && !reduced) addEventListener('pointermove', (e) => { pTarget = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 }; });

const stats = [...document.querySelectorAll('.stat')].map((el) => {
  const n = el.querySelector('.num');
  return { el, n, to: Number(n.dataset.to), suffix: n.dataset.suffix || '' };
});
const inEls = [...document.querySelectorAll('[data-in]')];
const hero = document.getElementById('hero');
const shade = document.getElementById('shade');
const track = document.getElementById('track');

function scrollProgress() {
  if (SCROLL !== null) return { p: SCROLL, hand: 0 };
  const run = track.offsetHeight - innerHeight;
  const p = clamp(scrollY / Math.max(run, 1));
  const hand = clamp((scrollY - run) / innerHeight);   // the next scene sliding over
  return { p, hand };
}

/** The master sequence. Every value on screen is a function of (t, scroll). */
function frame(t, { p, hand }) {
  if (reduced) t = Math.max(t, 6);
  // A · reveal — the set fades up, the key lamp strikes, the fill follows
  const fade = outCubic(span(t, 0.0, 0.55));
  const key = outCubic(span(t, 0.38, 0.85));
  const fill = outCubic(span(t, 0.82, 0.8));
  const rise = -0.028 * (1 - outCubic(span(t, 0.35, 1.9)));
  const settle = 1.055 - 0.055 * outCubic(span(t, 0.2, 2.4));
  // C · scroll — distortion develops, the camera pushes in, the type clears
  const d = Math.max(FORCE_DISTORT, smooth(0.04, 0.62, p));
  const push = 1 + 0.24 * inOut(p);

  pointer.x += (pTarget.x - pointer.x) * 0.06;
  pointer.y += (pTarget.y - pointer.y) * 0.06;

  gl.uniform1f(U.uFade, fade);
  gl.uniform1f(U.uKey, key * (1 + 0.025 * Math.sin(t * 0.9)));   // B · ambient: barely breathing
  gl.uniform1f(U.uFill, fill);
  gl.uniform1f(U.uSetLight, Math.max(key * 0.7, fill));
  gl.uniform1f(U.uRise, rise);
  gl.uniform1f(U.uZoom, settle * push);
  gl.uniform2f(U.uFocus, face.x + pointer.x * 0.004, face.y - 0.02);
  gl.uniform1f(U.uIntensity, d);
  gl.uniform1f(U.uCoverage, 0.32 + 0.55 * d);
  gl.uniform1f(U.uSlices, phone ? 6 : 9);
  gl.uniform1f(U.uSeparation, 0.35 + 1.15 * d);
  gl.uniform1f(U.uRefract, 0.9 + 1.1 * d);
  gl.uniform1f(U.uWave, 0.35 + 0.9 * d);
  gl.uniform1f(U.uTime, t);
  gl.uniform2f(U.uPointer, pointer.x, pointer.y);
  gl.uniform1f(U.uGrain, 0.028);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  // type — one sequence: headline words, then the four counters, then the rest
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
  hero.style.transform = hand > 0 ? `scale(${1 - 0.08 * hand})` : '';
  canvas.style.transform = hand > 0 ? `scale(${1 - 0.08 * hand})` : '';
  shade.style.opacity = String(0.55 * hand);
}

if (FROZEN_T !== null) {
  // wait for fonts so frozen frames are measured with the real faces
  await document.fonts.ready;
  frame(FROZEN_T, scrollProgress());
  // run a few more frames so the pointer easing and layout settle, then flag ready
  for (let i = 0; i < 3; i++) { await new Promise(requestAnimationFrame); frame(FROZEN_T, scrollProgress()); }
  document.documentElement.dataset.ready = '1';
} else {
  await document.fonts.ready;
  const t0 = performance.now();
  const loop = (now) => { frame((now - t0) / 1000, scrollProgress()); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  document.documentElement.dataset.ready = '1';
}

/* ------------------------------------------------------------- guides */
if (q.get('guides') === '1') {
  const g = document.getElementById('guides');
  const box = (l, t, w, h, label) => { const d = document.createElement('div'); Object.assign(d.style, { left: l, top: t, width: w, height: h }); const s = document.createElement('span'); s.textContent = label; s.style.left = '4px'; s.style.top = '4px'; d.appendChild(s); g.appendChild(d); };
  const r = h1.getBoundingClientRect();
  box(`${r.left}px`, `${r.top}px`, `${r.width}px`, `${r.height}px`, 'HEADLINE · serif 104/0.98');
  document.querySelectorAll('.stat').forEach((s, i) => { const b = s.getBoundingClientRect(); box(`${b.left - 6}px`, `${b.top - 6}px`, `${b.width + 12}px`, `${b.height + 12}px`, `STAT 0${i + 1}`); });
  const f = document.querySelector('.foot').getBoundingClientRect();
  box(`${f.left + f.width / 2 - 260}px`, `${f.top - 6}px`, '520px', `${f.height + 12}px`, 'SUBLINE + CTAs');
}
