/**
 * Hero — cursor frames (night).
 *
 * Twelve Cycles renders of the whole set, one per head turn (yaw -9/0/+9 deg x pitch
 * -6/0/+6.5/+13 deg), the two lamps aimed to match. The cursor picks a point in that grid and
 * the shader blends the four nearest frames, so the head and lamps follow it with Blender's
 * own light. Scroll pushes in on the face and floods the set with smoke.
 *
 * URL: ?t=<s> freezes the clock · ?scroll=0..1 · ?mx=&my= (-1..1) fake cursor · ?lang=uz
 */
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
  const labels = ['Tayyor mahsulot', 'Qator kod', 'Ishlab turgan baza', 'Bitta saytda deploy'];
  const notes = ['6 ta yoʻnalish', 'qoʻlda yozilgan, sanalgan', 'PostgreSQL va Supabase', 'va davom etmoqda'];
  document.querySelectorAll('.stat').forEach((s, i) => { s.querySelector('.label').textContent = labels[i]; s.querySelector('.note').textContent = notes[i]; });
  document.querySelector('.ctas .primary').firstChild.textContent = 'Ishlarni koʻrish ';
  document.querySelector('.ctas .ghost').textContent = 'Keysni oʻqish';
  document.documentElement.lang = 'uz';
}

/* ------------------------------------------------------------- frames */
const YAWS = [-8, -4, 0, 4, 8];                   // a little left/right (Asad), but enough to read
const PITCHES = [0, 3.25, 6.5, 9.75, 13];   // mostly up/down; looking down shadows the face, so he only looks level or up
// one full Cycles frame, plus a rendered crop of the head region for every pose
const RECT = [0.34, 0.66, 0.20, 0.78];              // crop region in the plate: x0, x1, y0, y1 (y up)
const cropName = (y, p) => `frames/c_y${y}_p${p}.jpg`;
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const maybe = (src) => loadImg(src).catch(() => null);
const base = await loadImg('frames/base.jpg');
// frames/manifest.json lists the pose crops that exist; missing ones fall back to the rest pose
const listed = new Set(await fetch('frames/manifest.json').then((r) => (r.ok ? r.json() : [])).catch(() => []));
const imgs = await Promise.all(PITCHES.flatMap((p) => YAWS.map((y) => (listed.has(cropName(y, p)) ? maybe(cropName(y, p)) : null))));
const heavy = await loadImg('plates/bg_heavy.jpg');

/* ------------------------------------------------------------- webgl */
const canvas = document.getElementById('bg');
const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false });
const VERT = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;
const FRAG = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uA, uB, uC, uD, uHeavy, uBase;
uniform vec4 uRect; uniform float uCrops;
uniform vec2 uF;                  // blend fractions across yaw (x) and pitch (y)
uniform vec2 uRes, uPlate, uFocus;
uniform float uZoom, uTime, uFade, uSmoke, uGrain, uLight;
vec2 cover(vec2 uv){ float a = uRes.x / uRes.y, p = uPlate.x / uPlate.y;
  vec2 s = a > p ? vec2(1.0, p / a) : vec2(a / p, 1.0); return (uv - 0.5) * s + 0.5; }
float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
void main(){
  vec2 uv = uFocus + (vUv - uFocus) / uZoom;
  vec2 pu = cover(uv);                       // plate uv, y up
  vec2 su = vec2(pu.x, 1.0 - pu.y);
  vec3 c = texture(uBase, su).rgb;
  // the head: four neighbouring pose crops blended, laid in with a feathered edge
  vec2 cu = (pu - uRect.xz) / (uRect.yw - uRect.xz);
  vec2 ct = vec2(cu.x, 1.0 - cu.y);
  vec2 e = min(cu, 1.0 - cu);
  float m = uCrops * smoothstep(0.0, 0.08, e.x) * smoothstep(0.0, 0.06, e.y);
  if (m > 0.0) {
    vec3 h = mix(mix(texture(uA, ct).rgb, texture(uB, ct).rgb, uF.x),
                 mix(texture(uC, ct).rgb, texture(uD, ct).rgb, uF.x), uF.y);
    c = mix(c, h, m);
  }
  // the lamps strike: the set comes up from near-black with a warm-first lift
  c *= mix(vec3(0.18, 0.2, 0.26), vec3(1.0), uLight);
  // smoke: the heavy-smoke plate floods up from the floor behind a ragged, drifting front
  float aspect = uRes.x / uRes.y;
  vec2 q = vec2(uv.x * aspect, uv.y);
  // smoke rolls in from the LEFT: a ragged front travels across with the scroll, thin and
  // broken at first (sparse wisps), thickening into a solid bank that closes the section
  vec2 flow = vec2(-uTime * 0.09, uTime * 0.015);             // features drift to the right
  float n = fbm(q * 2.2 + flow);
  float n2 = fbm(q * vec2(3.4, 5.0) + flow * 1.6 + 7.3);
  float front = -0.25 + 1.55 * smoothstep(0.0, 0.75, uSmoke);   // x position of the leading edge
  float body = smoothstep(front + 0.12, front - 0.28, uv.x + 0.32 * (n - 0.5) - 0.12 * (uv.y - 0.5));
  float thick = smoothstep(0.15, 1.0, uSmoke);                 // sparse -> dense
  float holes = mix(smoothstep(0.35, 0.75, n2), 1.0, thick * thick);
  float flood = body * holes * mix(0.55, 1.0, thick) * step(0.001, uSmoke);
  c = mix(c, texture(uHeavy, su).rgb, flood);
  float wisp = fbm(q * vec2(1.6, 4.2) + vec2(uTime * 0.07, 0.0)) * fbm(q * 3.1 - vec2(uTime * 0.04, 0.0));
  c += vec3(0.55, 0.58, 0.64) * wisp * smoothstep(0.22 + 0.9 * uSmoke, 0.0, uv.y) * (0.10 + 0.12 * uSmoke);
  // dark vibe: vignette and grain
  vec2 d = vUv - 0.5;
  c *= mix(1.0, smoothstep(0.95, 0.22, length(d * vec2(1.0, 0.82))), 0.6);
  c *= uFade * 0.86;   // dark vibe: the whole set sits a little lower
  c += (hash(vUv * uRes + fract(uTime * 7.0) * 97.0) - 0.5) * uGrain;
  outColor = vec4(c, 1.0);
}`;
function compile(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
gl.linkProgram(prog);
gl.useProgram(prog);
const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
const loc = gl.getAttribLocation(prog, 'aPos');
gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
const U = new Proxy({}, { get: (c, k) => (c[k] ??= gl.getUniformLocation(prog, k)) });
function makeTex(img) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE7);                    // scratch unit: never clobber a bound sampler
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  return t;
}
const baseTex = makeTex(base);
const have = imgs.filter(Boolean).length;
const fallback = imgs[PITCHES.indexOf(0) * YAWS.length + YAWS.indexOf(0)];
const fbTex = fallback ? makeTex(fallback) : null;
// a pose not rendered (yet) borrows the rest pose, so the page always works
const tex = imgs.map((im) => (im ? makeTex(im) : fbTex));
gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, baseTex);
const heavyTex = makeTex(heavy);
gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, heavyTex);
['uA', 'uB', 'uC', 'uD', 'uHeavy', 'uBase'].forEach((n, i) => gl.uniform1i(U[n], i));
gl.uniform2f(U.uPlate, base.width, base.height);
gl.uniform4f(U.uRect, RECT[0], RECT[1], RECT[2], RECT[3]);
gl.uniform1f(U.uCrops, fbTex ? 1 : 0);
const FACE = { x: 0.5, y: num('fy', 0.6) };          // eye line in the plate, for the push-in

function layout() {
  const dpr = Math.min(devicePixelRatio, phone ? 1.25 : 1.5);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform2f(U.uRes, canvas.width, canvas.height);
}
layout();
addEventListener('resize', layout);

// grid position from the cursor: yaw 0..2 across, pitch 0..3 up (piecewise, since the
// pitch steps are uneven: he looks up further than down)
function axisPos(vals, v) {                        // fractional index of v in a sorted list
  if (v <= vals[0]) return 0;
  for (let i = 0; i < vals.length - 1; i++) if (v <= vals[i + 1]) return i + (v - vals[i]) / (vals[i + 1] - vals[i]);
  return vals.length - 1;
}
function gridPos(x, y) {
  const yaw = 8 * Math.max(-1, Math.min(1, x));
  const pitch = 13 * Math.min(1, Math.max(0, (y + 0.35) / 1.35));   // cursor at the bottom = level
  return { u: axisPos(YAWS, yaw), v: axisPos(PITCHES, pitch) };
}
// The head steps between rendered poses with a short dissolve, never resting half-way between
// two frames (a static 50/50 blend shows a double outline).
let cell = null, prevCell = null, swapAt = -1e9;
const DISSOLVE = 0.16;   // seconds
function bindFrames(u, v, t) {
  const nu = YAWS.length;
  const want = Math.round(v) * nu + Math.round(u);
  if (cell === null) { cell = want; prevCell = want; }
  const f = Math.min(1, (t - swapAt) / DISSOLVE);
  if (want !== cell && f >= 1) { prevCell = cell; cell = want; swapAt = t; }
  const k = Math.min(1, (t - swapAt) / DISSOLVE);
  const e = k * k * (3 - 2 * k);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[prevCell]);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[cell]);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex[prevCell]);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex[cell]);
  gl.uniform2f(U.uF, e, 0);
}

let pointer = { x: 0, y: 0.15 }, pTarget = { x: 0, y: 0.15 };
let lastMove = -1e9;
if (q.has('mx')) pTarget = { x: num('mx', 0), y: num('my', 0) };
// following the cursor is the visitor's own movement, so it stays on even with reduced motion;
// only the automatic look-around is switched off there
else addEventListener('pointermove', (e) => {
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
let prevT = 0;

function frame(t, { p, hand }) {
  if (reduced) t = Math.max(t, 6);
  const dt = Math.min(0.05, Math.max(0, t - prevT)); prevT = t;
  const fade = outCubic(span(t, 0.0, 0.55));
  const light = outCubic(span(t, 0.38, 1.2));
  const push = 1 + 0.26 * inOut(p);
  // starts once scrolling begins, never at once: thin wisps first, a closed bank at the end
  const smoke = Math.max(FORCE_SMOKE, smooth(0.08, 1.0, p) * 0.85 + 0.15 * outCubic(hand));

  // cursor: eased; with no movement for a while he looks around on his own (touch too)
  const idle = q.has('mx') || reduced ? false : performance.now() - lastMove > 3500;
  const goal = idle ? { x: 0.4 * Math.sin(t * 0.3), y: 0.2 + 0.45 * Math.sin(t * 0.21 + 1.3) } : pTarget;
  const k = FROZEN_T !== null ? 1 : 1 - Math.exp(-dt * 4.0);
  pointer.x += (goal.x - pointer.x) * k;
  pointer.y += (goal.y - pointer.y) * k;
  const g = gridPos(pointer.x, pointer.y);
  bindFrames(g.u, g.v, FROZEN_T !== null ? 1e9 : t);

  gl.uniform1f(U.uFade, fade);
  gl.uniform1f(U.uLight, light);
  gl.uniform1f(U.uZoom, push);
  gl.uniform2f(U.uFocus, FACE.x, FACE.y);
  gl.uniform1f(U.uSmoke, smoke);
  gl.uniform1f(U.uTime, t);
  gl.uniform1f(U.uGrain, 0.03);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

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
