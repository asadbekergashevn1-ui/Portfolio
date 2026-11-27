# Hero section — cinematic 3D redesign · working brief

Living notes for the Hero redesign. Everything decided, measured or ruled out lands here, so
no finding has to be rediscovered. **Hero section only** — no other section is in scope.

Owner: **Ergashev Asad** · Termiz, Uzbekistan · asadbekergashevn1@gmail.com
Live site: https://asadbek-portfolio-bice.vercel.app (en) · `/ru` · `/uz`
Repo: `asadbekergashevn1-ui/Portfolio`, branch `main`

Status: **storyboard delivered, waiting for approval and the character asset. Nothing in `src/`
has been changed for this redesign.**

---

## 1. What the Hero must become

A premium cinematic personal portfolio hero, not a SaaS landing page:

1. Editorial typography on a near-black field (Northline reference).
2. A realistic 3D Asad at the centre, chin slightly lifted, black quarter-zip knit.
3. Two physical rail-mounted studio spotlights that actually light him.
4. Art-directed mirror/refraction slicing over part of the portrait.
5. The four existing statistics, one per corner, counting up.
6. Scroll-driven camera movement handing off to the next scene.

---

## 2. The four statistics — exact existing values

From `src/app/[locale]/page.tsx` (`values`) and `src/i18n/ui.ts` (`home.metrics`).
**These numbers are real and must be reused, never replaced by reference-site figures.**

| # | Value | EN label | RU label | UZ label | Note (EN) |
|---|---|---|---|---|---|
| 01 | **10** (derived: `sortedProjects().length`) | products shipped | готовых продуктов | tayyor mahsulot | `{n} categories` → 6 |
| 02 | **190k** | lines of code | строк кода | qator kod | hand-written, counted |
| 03 | **5** | production databases | боевых баз данных | ishlab turgan baza | PostgreSQL and Supabase |
| 04 | **72** | deploys on one site | деплоев одного сайта | bitta saytda deploy | and still shipping |

Statistic 01 is computed from the project list, so it must stay derived, not hard-coded.
Corner map: 01 upper-left, 02 upper-right, 03 lower-left, 04 lower-right.

A `CountUp` component already exists (`src/components/count-up.tsx`): server-renders the final
value, animates only in the browser, holds at zero until seen, reserves width, respects
`prefers-reduced-motion`. **Reuse it — do not write a second counter.**

---

## 3. Current state of the codebase

- Next.js **15.5.29**, React **19.1.10**, Tailwind **4.1.13**, TypeScript 5.9, App Router.
- Every page is static (SSG) under `src/app/[locale]/`; three locales (`en` bare, `/ru`, `/uz`).
- **No three.js, no GSAP, no R3F yet** — all would be new dependencies.
- Existing hero: `src/app/[locale]/page.tsx`, a `max-w-[1240px]` container with a bordered
  `grid-field hero-field` panel. The redesign must break out of that narrow box.
- Motion today is CSS + ~90 lines of JS: `motion-layer.tsx` (View Transitions + card
  spotlight), `reveal.tsx` (`useShown` position check), `split-words.tsx`, `count-up.tsx`.
- Design tokens in `src/app/globals.css`: `--color-base #0a0b0d`, surfaces, `--accent #d8b55f`
  (gold, dark theme), `--ease-signal`, `--ease-emph`, `--dur-*`.
  **Note the clash:** the brief proposes lime `#DBFF63`; the site's existing accent is gold
  `#d8b55f`. One of them has to give — see §7.
- Fonts already self-hosted: Instrument Serif (display italic), Inter Variable, JetBrains Mono,
  Lora Variable (Cyrillic italic fallback).
- First-load JS today ≈ 103 kB shared. A WebGL hero must not wreck that for crawlers or phones.
- Quality gates that must still pass: `node scripts/verify.mjs` (axe WCAG 2.1 AA, interaction
  tests) and `node scripts/audit.mjs` (layout 320→1920 × 2 themes, metadata, links, media,
  video behaviour, language routing).

---

## 4. Verified tooling in this container

| Capability | Status |
|---|---|
| **Blender 5.3.0** | ✅ `pip install bpy` into a venv; Cycles CPU renders (1100 px / 64 spp ≈ 10 s), glTF exporter (`io_scene_gltf2`) present, Curves/hair available. No GUI. |
| **MagicPath MCP** | ✅ connected; weekly quota, 37 calls left at audit time, resets Thu 13:26 UTC. |
| **Playwright + Chromium** | ✅ already used by `scripts/verify.mjs` / `audit.mjs`. |
| **ffmpeg** | ✅ (libx264, webp). |
| `ahujasid/mcp-for-blender` | ❌ **unusable here.** Needs the Blender *desktop app* running an addon that opens a TCP socket; no headless/bpy-module mode is documented. MIT licence. Its asset routes (Poly Haven CC0, Sketchfab, Poly Pizza, Hyper3D/Tripo/Meshy) are worth knowing for *Asad's own machine*. |
| Poly Haven API | ❌ blocked by this session's egress proxy (403). |
| Image-to-3D services (Tripo / Meshy / Rodin) | ❌ no API keys; each needs a paid account. |

**Consequence:** no 3D asset can be downloaded inside this container. Any base mesh has to be
either built from scratch in bpy or supplied by Asad as an upload.

---

## 5. Reference material (all supplied by Asad, stored outside the repo)

- **Portraits ×3** — frontal selfies only. Thick dark textured hair with volume on top, strong
  brows, dark brown eyes, full face with a soft jawline, medium-wide nose, light stubble,
  medium-tan skin. One photo is capped (hair hidden), one is a low-angle selfie.
  **No profile, no 3/4, no even lighting, no neutral expression.** See §6 for what this costs.
- **Clothing** — faceless mannequin in a black quarter-zip ribbed knit with a metal zip and
  dark tailored trousers. Understated; no hoodie, no futurism.
- **Distortion A** ("Perfect project") — man looking up, horizontal slit-scan smear across the
  eyes, drip/spike edges on hair and shoulders, grain, editorial furniture (barcodes, rules).
- **Distortion B** (mirror effect) — vertical slices repeated to one side, face half clean.
- **Distortion C** ("FOCUS On Me" poster) — portrait behind vertical refractive glass columns,
  one side clean, the other refracted. **Closest to the intended final look.**
- **Mesh quality** — clay head render with groomed curly hair. Quality bar only, *not* identity.
- **Northline** — near-black hero, serif headline with italic, four corner stats
  (3x / 87% / 120K+ / 2.4M), mono uppercase labels, lime pill CTA, soft vertical light shaft.
- **Motion video** (12.6 s, 720×1280) — screen recording of the Kimi Antonelli page: huge name
  type beside a portrait, dark full-bleed section wipes, SVG line draw, scattered image grid
  with a scrub line, editorial section titles.
- **Reference site** — nextlevel-digital.fr (`/home/`, `/pilot/`, `/projects/kimi-antonelli.html`).
  Added to the environment allow-list on 26 Nov 2026 so it can be analysed.

---

## 6. Likeness — the honest constraint

Superseded in part by §11: **his selfies are not used in any frame or texture.** The character
starts from a licensed BlenderKit base mesh and is shaped toward his build (fuller face,
broader shoulders). Without usable reference images the result is an *Asad-like* character,
not a measured likeness — say so plainly when presenting it. Whether the selfies may be looked
at privately for proportions only is still to be confirmed with him (§7).

---

## 7. Open decisions (need Asad's answer)

1. **Accent colour** — keep the site's gold `#d8b55f`, or move the whole site to lime `#DBFF63`?
   Mixing both looks accidental.
2. **Character source** — agreed: a BlenderKit base he uploads (§11). Still open: may his
   selfies be used privately as a proportions reference only (never shown)?
3. **Name** — the site says "Asadbek Ergashev"; he wrote "Ergashev Asad". Which form goes in a
   name-led headline (variant C), and should the brand line change?
4. **Headline wording** — current `profile.headline` is "I build software that brings in
   customers — and keeps the business in order." Keep, or write a shorter editorial line?

---

## 8. Decisions already made

- Hero only. No other section is touched.
- The four statistics keep their real values and meaning.
- Nothing from Northline is copied but its principles: no logo, no nav labels, no stats.
- The faceless mannequin bust in storyboard renders is a **labelled proxy**, never presented
  as Asad's face.
- Any third-party mesh must be licence-checked before it is embedded in a public site.

---

## 10. Reference site teardown — nextlevel-digital.fr/projects/kimi-antonelli.html

Read from the live source on 26 Nov 2026 (`kimi-antonelli.engine.js`, `.bootstrap.js`,
`.hero-scene.js` — the last is a "verbatim port of the reference project's scene.ts").

**Stack:** three.js **0.185.0** (jsDelivr ESM) + GLTFLoader + DRACOLoader + RGBELoader,
**Lenis** smooth scroll. **No GSAP.** Everything else is hand-written: one shared rAF ticker,
a damped spring, a scroll-progress reader, a text-split reveal, a sticky-stack recede.

### The big finding: the "3D person" is not a 3D head

`buildHead(diffuse, depth, alpha, normal)` puts **one `PlaneGeometry`** in the scene with a
custom shader fed four textures: `person-diffuse.webp`, `person-depth.webp`,
`person-alpha.webp`, `person-normal.webp`.

- depth map → **UV parallax** offset, `uParallax * (depth - 0.5) * 0.005` (tiny)
- normal map → **relighting**: Lambert against a light direction that follows the pointer,
  `lightDir = normalize(vec3(uParallax * 1.6, 1.0))`, strength `headRelight 0.32`
- alpha map → cut-out matte; `uReveal` fades it in

Only the **helmet** is real 3D (`helmet3.glb`, Draco, PBR, `envMapIntensity 1.3`, lit by
`studio-light.hdr` through PMREM). The wow comes from the helmet wiping over the face along a
**mouse-trail reveal mask** (noise-warped, tapered, 72-sample trail), plus a "burn" intro edge
in the CSS `--accent` colour.

**Implication for us:** a photo-relief head with depth + normal maps gives a *perfect*
likeness (it is his real photo) and real relighting, at a fraction of the cost and risk of a
modelled head. A modelled head from three selfies risks the uncanny valley. See §7 decision 2.

### Techniques worth adopting

1. **Device tiers** (`getSceneTier`): mobile <768 (or coarse <1024) / tablet coarse or <1280 /
   desktop. `maxDpr` 1 / 1.25 / 1.5; frame cap 60 fps off-desktop; pointer only for fine,
   non-reduced-motion; antialias desktop only; trail samples 28/44/72; **`freeze`** when reduced
   motion or (mobile + `saveData` / `deviceMemory ≤ 2`).
2. **Render gating**: draw only when hero intersects **and** tab visible **and**
   `scrollY < 1.15 × innerHeight`. The scene costs nothing once scrolled past.
3. **`readToken('--accent')`**: probe a CSS custom property so the WebGL palette follows the
   design tokens (and the theme).
4. **`fitSubjectToBox`**: scale/position the 3D subject to a DOM-measured box — the layout,
   not the camera, decides framing. Responsive for free.
5. **Pointer swing with `tanh`**: `amp * tanh(curve * v) / tanh(curve)` — eases at extremes;
   pointer in centred −1…1 coordinates, `pointerLerp 0.17`, rest pose `{x:.3, y:.1}`.
6. **Loading veil + three-beat exit**: progress springs softly to 0.7 at once (tension 120 /
   friction 30), stiffly to 1 on ready (300 / 28); then clear veil → wait 430 + 240 ms →
   lift veil **and** `beginRise()` (subject rises 200 px over 2 s, ease-out quad).
7. **Text reveal**: split by word (110 ms stagger) or letter (26 ms), original text kept in an
   `sr-only` span, words `aria-hidden`; IntersectionObserver `rootMargin -20%` adds `.in`.
8. **Sticky-stack recede — the section-to-section transition from the video**: each
   `.stack-layer` is sticky; as the next one slides over it the current `.stack-inner` scales
   to **0.9** and a `.stack-shade` overlay rises to **0.55** opacity; skipped on phones
   (≤639 px); `visibility:hidden` once fully covered. rAF-throttled scroll listener.
9. Camera FOV **35°**, `cameraZ 6.5`, backdrop at z −3, reference aspect 1.778 / 1440 wide;
   ACES Filmic tone mapping; Draco decoder from the three CDN.
10. Burger sheet links stagger `120 + i × 55 ms`; Lenis `stop()`/`start()` while open.

**Not worth copying:** CDN-loaded modules with no build step (we have a bundler), and a
second hand-rolled ScrollTrigger if we adopt GSAP anyway.

---

## 11. Asad's decisions and feedback (26 Nov 2026)

- **Do not use his selfie photos at all** — not as texture, not as relief, not in any frame.
  All photo-derived files were deleted. (A depth-relief test on photo 1 worked technically;
  he rejected the look. Do not revive it.)
- The faceless mannequin proxy read to him as "him, but far too skinny" — **he has a fuller
  build: rounder, fuller face, broader shoulders and chest.** Any proxy or final body must
  reflect that; never show a thin figure.
- He prefers a **real 3D model built in Blender**. He offered to download a ready head/face
  from **BlenderKit** in his own Blender and upload it — this is the agreed next step.
- Wardrobe and pose stand: black quarter-zip knit, hair like the clothing reference, chin
  slightly lifted.
- AI-generated images were discussed and **ruled out** as the final character: the lighting
  is painted in (the lamps could not actually light it, no depth for the push-in or the
  slices), and the brief forbids a generated face.

### What to ask for from BlenderKit (sent to Asad)

- A **realistic male head or bust base mesh**, neutral expression, clean quad topology,
  PBR textures, ideally with separate hair (or none — hair can be groomed here).
- **Licence (corrected):** Blendkit "Royalty Free" = commercial use without credit, but **no
  re-sale of the asset in the same form** (as a model on a marketplace / in an asset pack).
  Using it in the portfolio — as rendered plates or even as a live model — is not re-sale.
  Credit the authors in the repo docs anyway.
- Save with **File → External Data → Pack Resources**, then upload the `.blend` (or `.glb`),
  plus the asset's name and licence as shown in BlenderKit.

### Character, set and smoke as chosen (26 Nov 2026, later)

Asad switched to a **stylised** direction and picked every asset himself on Blendkit
(he allowed downloading them, and allowed using his face as a *reference* only):

| What | Blendkit asset | Author | Licence | asset_base_id |
|---|---|---|---|---|
| Character "Boy" (Rigify rig, 10.5k faces) | Boy | Fasolka 3D | Royalty Free | `e1f50543-5c22-4e10-9914-6f5894181f1e` |
| Aviator sunglasses ("option 4") | Sunglasses | Deep Sea | Royalty Free | `3224ab65-1de4-4e85-a222-b367e8c9d00d` |
| Ground smoke (VDB, static frame) | Ground Smoke Static | BleachedBroccoli Medvešek | Royalty Free | `826f99d0-8b52-4380-a669-e9a5640b999e` |
| Side walls (moulded panels) | Classic Wall Panels | ibotpl | Royalty Free | `7f07fee5-83ca-4ba7-8459-ae9502e641fd` |

His requests, all implemented in `docs/hero/blender/boy_in_studio.py`:
- **Waist up, large and wide** — "the site must not feel empty". Framed from the belt to the
  hair; `HEAD_TOP=0.62` (hair top at 38 % from the top) so the two-line headline stays clear
  of the head. Body widened ×1.12 (fuller build).
- **Black sunglasses, lenses solid black** — he said see-through lenses showing the eyes
  "looks silly". Lenses are an opaque glossy black material; the eyes are hidden.
- **Slight smile** (lip-corner and cheek bones nudged), chin lifted 11°, arms down (FK).
- Black shirt and trousers, belt hidden, near-black hair (no sheen — it read as grey).
- **Paneled walls on both sides** of the set (charcoal satin, mouldings catch the lamps),
  running from the lamps to the cyclorama — the frame reads as a room.
- **Ground smoke** under the waist: a low pale carpet at rest (own volume shader, backlit by a
  low area light). His idea: **the smoke thickens when the section closes on scroll** — a
  second plate (`char_heavy`) with smoke risen to the chest floods in from the floor behind a
  ragged drifting front (`uSmoke` in the prototype); on entry a breath of smoke clears as the
  lamps strike. Procedural fbm wisps keep the carpet moving between the still plates.

Hosts allowed for this work: www.blenderkit.com, blenderkit.com, assets.blendkit.com,
public.blenderkit.com, www.blendkit.com (anonymous download of free assets works through the
API: `/api/v1/downloads/<file_id>/?scene_uuid=<uuid>` → signed `filePath`).

### Night vs day mode, live 3D (26 Nov 2026, latest — overrides the lines above where they differ)

- **The hero is now LIVE 3D** (three.js 0.170): character + both lamp heads drawn in the browser
  from `hero3d.json` (glTF, baked pose, a 2-bone head rig); the set is a Blender plate behind.
  Prototype: `docs/hero/prototype3d/` (published privately as an artifact for Asad's review).
- **Cursor**: the head and both lamps follow it **with tight limits** — only a little left/right,
  mostly up/down (yaw ±9°, pitch +13°/−6°); the lamps swing toward the cursor but keep him lit
  and never face the camera. Asad rejected large swings ("juda yomon … chegara bo'lishi kerak").
- **NIGHT (dark) mode = the default look:** the old dark studio — panelled side walls, ground
  smoke, the two studio lamps on the rail, a soft **blue wash** on the back wall so his
  silhouette reads, background **blurred** (shallow focus) and dimmed for a strong dark vibe.
  Light on him is **soft and premium**, not bright. Hair near-black (matte, slight sheen).
- **DAY (light) mode — later:** the Blendkit "Clouds Templates" sky (Toby Noby, Royalty Free,
  `a24dc539-69db-4685-9173-91b54cdea39d`) with **sparse** clouds and the grid floor with
  **sparse "+" marks**, and **no studio lamps**. Asad's idea for the switch to light mode:
  **the lamps slowly rise up and fold away**. Not built yet — Asad will come back to it.
- Framing: bigger, chest-up crop (`BOTTOM_UP=0.2`, `HEAD_TOP=0.74`); eyebrow and headline sit
  higher with clear spacing (Asad: the eyebrow must not crowd the headline).
- Asad compared it with the earlier baked Blender frame and found the live figure harsher;
  the live version was softened (blurred set, filmic softening, soft beams). If it still reads
  cheap, fallback: pre-rendered head-angle frames from Cycles.

## 12. Storyboard prototype (saved in `docs/hero/`)

- `docs/hero/blender/hero_scene.py` — the studio in Blender 5.3 (bpy): cyclorama, rail,
  two spotlights with yokes, fins, barn doors and lenses, real Cycles spot lights, haze;
  `BUST=0` renders the empty set, `LIGHTS=0..1`, `SHOT=hero|wide|push|mobile`.
- `docs/hero/prototype/` — one WebGL2 pass + one master timeline; open via any static
  server, `?t=` freezes the clock, `?scroll=` sets progress, `?distort=`, `?accent=lime`,
  `?headline=a|b|c`, `?lang=uz`, `?guides=1`. `shoot.mjs` takes frames with Playwright.
  The portrait layer, relighting (depth/normal blend + two lamps) and mirror-slice shader are
  implemented; the character slot is empty until the approved asset exists.
- `docs/hero/frames/*.webp` — frames 01, 02, 03 (en, uz, variant C + lime), 06 mobile.
  Frames 04–05 (distortion, scroll push-in) need the character and are not shot yet.

### Master timeline as prototyped (≈ 3.0 s)

| t (s) | event |
|---|---|
| 0.00–0.55 | studio fades up from black |
| 0.20 | nav in |
| 0.38–1.23 | **key** lamp strikes (warm, upper left) |
| 0.82–1.62 | **fill** follows (cool, upper right) |
| 0.35–2.25 | subject rises 2.8 % of the frame, camera settles 1.055 → 1.0 |
| 0.95 | eyebrow |
| 1.05 + i·0.055 | headline words rise from a clip mask, 0.75 s each |
| 1.62 + i·0.12 | four counters fade in and count (expo-out, 1.25 s) |
| 2.30–3.00 | subline, CTAs, scroll cue |

Scroll (hero pinned ~130 vh): distortion `smooth(0.04, 0.62, p)`, coverage 0.32 → 0.87,
separation 0.35 → 1.5, refraction 0.9 → 2.0, wave 0.35 → 1.25; camera push 1 → 1.24
(in-out cubic); type clears `0.12 → 0.5`; then the next scene slides over while the hero
recedes (scale ×0.92, shade 0.55) — the reference's sticky-stack handoff.

### Layout as prototyped (1920 × 1080)

Nav 76 px · eyebrow at 14.2 vh (mono 11.5 / +0.22 em) · headline at 17.6 vh, Instrument Serif
`clamp(46px, 4.75vw, 104px)` / 0.98 / −0.018 em, two balanced lines, italics on the key phrase ·
stats at 44.5 vh and 67 vh, `--gutter` from the edges, numbers Instrument Serif
`clamp(44px, 4.15vw, 86px)`, 44 px hairline, mono 11 px labels · subline + CTAs at 6.2 vh from
the bottom · lamps live in the top corners, beams converge on the character slot.
Phones: corners collapse to a 2 × 2 grid above the CTAs; the eyebrow drops the location.

---

## 13. Log

- **26 Nov 2026** — audit. Blender 5.3 installed and verified (test render + rig render).
  Statistics located. `mcp-for-blender` ruled out for this container. nextlevel-digital.fr
  allowed through the proxy. Storyboard work started.
- **26 Nov 2026** — reference site torn down (§10). Its portrait is a photo relief, not a
  modelled head: this reshapes the character recommendation.
- **26 Nov 2026** — Asad rejected his selfies and the thin mannequin; character will come
  from a BlenderKit base he uploads. Storyboard frames 01/02/03/06 shot from a live WebGL
  prototype with the character slot empty; tooling saved under `docs/hero/`.
- **26 Nov 2026** — Blendkit "Boy" chosen and posed: aviators, smile, black outfit, waist-up
  framing. Lenses made opaque black on his note. Ground smoke + side wall panels added on his
  request; smoke-thickening exit transition built into the prototype (§11, later).
- **27 Nov 2026** — v1 (baked boy, lamps, liquid glass, fanned cards, lime CTA) frozen at
  `/media/hero-lab-v1/`, code in `docs/hero/prototype-v1-baked/`. **v2, a different approach,
  without the boy:** Blendkit "Bioluminescent Microbe Cluster Red Spore" (sivix gamer, Royalty
  Free, `3b6a14a8-fcba-4c5c-9f1d-8f076044df39`) — its geometry-nodes point cloud baked to
  `spores.bin` (30.8k points), drawn live as lit sprites. Opens with a slow-motion burst from a
  core; turns towards the cursor; scroll scatters it. Liquid-glass background recoloured to the
  asset's teal void + red bokeh. At `/media/hero-lab-v2/`, code in `docs/hero/prototype-v2-spores/`.

- **27 Nov 2026 (2)** — v2: the cluster now floats inside a **water sphere** (Blendkit "Water",
  Miklós Malinovszky, Royalty Free, `3938ba34-3cb5-4df0-aec6-b42f79cfa060`), rebuilt as a live
  refraction shader (absorption #68B1CC, noise bump, foam, fresnel, glowing aura and a light
  spill on the void). Life: a drop forms and swells with the burst (jelly overshoot); the cursor
  stirs it; on scroll it tears open from the top with a glowing lip, then the spores scatter;
  scrolling back re-forms it. Colours follow **60-30-10**: 60 % teal-black void, 30 % aqua
  (water, card glass, secondary text), 10 % crimson (spores, primary CTA, live chips, chart).
  Cards also leave on scroll.
