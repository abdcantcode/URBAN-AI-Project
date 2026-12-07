# URBAN AI website

A one-page site with eight screens and one call to action: **Get my free AI Roadmap**, which links to the existing chat at `/walk-through`.

It follows the URBAN AI site map (Draft 3): the same screens, copy, colours (green, cream, mint, ink, amber) and type (Manrope, IBM Plex Mono).
It is built entirely in code. The city, the tower that turns clear, the floors, the moving work and the chrome emblem are drawn live in the browser, with no Blender files and no video.
Every placeholder is marked, and each one can be swapped without touching the code around it.

## Build status

| Step | Scope | Status |
|---|---|---|
| 1 | Project setup, styles, 8 HTML sections, header, chapter rail, More sheets, chat link, reduced-motion version | Done |
| 2 | 3D canvas, coded city, the hero tower turning clear, scroll-driven camera for all 8 screens | Done |
| 3 | Interactions: tower hover and click, cost lights, Today ↔ With URBAN AI slider, live counters, cursor steering | Done |
| 4 | Screens 05–07 in 3D (proof, dawn, offer emblem), sound toggle, phone tier, chapter flash | Done |
| 5 | Final art and content: real logo, real client results, copy through the writing gate, optional Blender tower and hero film | Next |

## Run it

Requires **Node 18 or newer** (built on Node 22).

```bash
npm install
npm run dev        # http://localhost:5173  (also prints a Network address for your phone)
npm run build      # production build into dist/
npm run preview    # serve the production build at http://localhost:4173
```

**Test on a real phone.** `npm run dev` prints a `Network:` address such as `http://192.168.1.20:5173`. Open it on a phone on the same Wi-Fi. Smoothness only counts when it's tested on a real phone.

**Deploy.**
- **Vercel:** import the repo. It detects Vite on its own: build command `npm run build`, output folder `dist`. No other settings are needed.
- **Netlify:** the same build command and output folder, or drag the `dist/` folder onto app.netlify.com/drop.
- **Any static host:** upload what's in `dist/`. Paths are relative (`base: './'`), so it also works from a sub-folder.

## Stack (exact versions pinned in `package.json` and `package-lock.json`)

Vite 5 · React 18 · three.js 0.170 · @react-three/fiber 8 · @react-three/drei 9 · @react-three/postprocessing 2 · GSAP 3 · Lenis · Fontsource (fonts are bundled, so nothing loads from a CDN)

## Editing the words

Every word on the site lives in **`src/content.js`**: headlines, sub-lines, buttons, the "More" text, cost tags, fixes, sample numbers, case studies and the offer items.
Change the text inside the quotes, but don't rename the keys.

| Key | What it is |
|---|---|
| `CHAT_URL` | Where every "Free AI Roadmap" button goes (now `/walk-through`) |
| `SCREENS` | The eight screens in order: `title` (fast line), `sub`, `deep` (the More sheet) |
| `OFFER` | The four Roadmap items, price, button, "Takes about two minutes.", closing line |
| `CASES` | Screen 05 case cards. **[PLACEHOLDER]**: sample figures |
| `PROOF_IS_SAMPLE` | Shows "Sample figures…" under the cases. Set it to `false` once real results are in |
| `FLOORS` | The four department floors: cost tag (02), fix (03), sample number (04) |

## Placeholders to replace before launch

| Placeholder | File | Replace with |
|---|---|---|
| Case studies | `CASES` in `src/content.js` | Approved real client results only. Then set `PROOF_IS_SAMPLE = false` |
| Floor numbers on screen 04 | `FLOORS[].num` in `src/content.js` | Final figures. They stay labelled "sample" on screen until they're real |
| Emblem (a "U" shape) | `Emblem()` in `src/Scene.jsx` and `Emblem` in `src/App.jsx` | The real URBAN AI logo as an SVG (see below) |
| New copy | `src/content.js` | Lines marked *new* in the site map, the screen 04 deep text and the cost tags need the writing gate |
| Promises | `OFFER.items` | Confirm "half a day on your floor" and "a written roadmap in 48 hours" are true for every client |
| `/walk-through` | `CHAT_URL` | The real chat address, rewritten for company-scale buyers |

## How the page is put together

```
index.html          first paint: dusk background + <noscript> fallback text, favicon
vite.config.js      base './' so the build runs from any folder
src/
  main.jsx          fonts, styles, mounts the app
  App.jsx           all HTML: header, chapter rail, the 8 screens, More sheet, offer, footer,
                    smooth scroll (Lenis), scroll → story position, text scramble
  Scene.jsx         THE 3D WORLD (loaded as its own chunk, never delays the first screen)
                      KEYS ............ the camera path (one array)
                      Sky / Ground .... dusk-to-dawn sky, street grid
                      City ............ ~600 instanced towers with lit windows (one draw call)
                      ClearTower ...... dark tower → see-through shader (hero + 4 company types)
                      Interior ........ floors, desks, moving work particles, cost lights
                      Tags ............ labels in the world: cost (02) → fix (03) → live number (04)
                      Emblem .......... chrome emblem in the lobby (01) and at the offer (07)
                      Director ........ camera, time, dawn, dim, chapter flash
  state.js          shared per-frame values (story position, hover, slider, device tier)
  content.js        ALL copy
  sound.js          room tone made in the browser (no audio files), off by default
  styles.css        all styles; brand tokens at the top; phone and reduced-motion blocks at the bottom
```

## How the scroll drives the story

- Each screen is a tall `<section>` with sticky text. Scrolling through it gives the camera distance to travel.
- `App.jsx` turns the scroll position into one number, **`S.f`**, from `0.0` to `7.99`. The whole part is the screen; the decimal is how far into that screen you are.
- `Scene.jsx` reads `S.f` every frame:

| `S.f` | What happens |
|---|---|
| 0 → 1 | The intro plays on load. Scroll finishes the light climbing the tower; the walls turn clear |
| 1 → 2 | The camera flies toward the tower. Pointing at a tower makes it clear; clicking jumps to screen 02 |
| 2 → 3 | The camera moves down the floors; the four amber cost lights and tags appear |
| 3 → 4 | Each cost turns mint, one by one (or by hand with the slider); the work speeds up |
| 4 → 5 | The camera pulls back; each floor counts from the old number to the new one |
| 5 → 6 | A quiet orbit behind the case cards |
| 6 → 7 | Dawn comes up over the skyline |
| 7 → 8 | The city dims; the chrome emblem stands in green light beside the offer |

### Changing the camera path

The flight is one array, `KEYS`, at the top of `src/Scene.jsx`:

```js
[2.0, [17, 60, 19], [0, 55, 0]],   // [story position, camera position, look-at point]
```

The hero tower stands at `0, 0, 0`. It is 64 tall and 12 wide, and its floors are every 4 units from `y = 8`.
Between keys, the camera eases and is damped. Mouse movement steers it a few units either side.
To use a camera path from Blender: sample the camera at each key, convert Blender's Z-up to Y-up (`[x, z, -y]`), and paste the values in.

## Swapping in real art later (optional)

**Real logo.** Export the logo as an SVG. In `Emblem()` in `src/Scene.jsx`, replace the hand-drawn `THREE.Shape` with the SVG paths using `SVGLoader` from `three/examples/jsm/loaders/SVGLoader.js`, then extrude it the same way. In `src/App.jsx`, swap the `<path>` inside `Emblem` for the logo's path.

**A Blender tower.** Bake the lighting and export a glTF Binary (`.glb`) file with Draco compression into `public/models/`. Load it with drei's `useGLTF('/models/tower.glb')` inside `ClearTower`, placed at the same spot (origin at the base centre, 12 wide, 64 tall). The see-through effect is a shader, so keep the outer walls on the `clearMaterial` and let the model replace the interior.

**A hero film.** The intro is drawn live, the way igloo.inc does it, so the site doesn't need a video. If a Higgsfield or Blender film is approved later, encode it with frequent keyframes so scrubbing is smooth:
```
ffmpeg -i hero.mov -c:v libx264 -crf 23 -g 12 -an -movflags +faststart public/video/hero.mp4
```
Then show it on screen 00 and seek it from `S.f`. Never play it, so scroll keeps control.

## Behaviour notes

- **First screen.** The headline, button and a dusk background render as plain HTML before any 3D loads. The 3D code (about 970 KB, about 265 KB gzipped) loads as a separate chunk after first paint.
- **Phones and weaker laptops** (touch screen, 4 GB of memory or less, 4 cores or less, or under 760 px wide) get the light tier:
  - fewer buildings and particles, and no bloom or colour split
  - pixel ratio capped at 1.5, with a thumb-reach button fixed at the bottom
  - On every device, a performance monitor also drops to pixel ratio 1 if the frame rate falls.
- **Scroll.** Lenis smooths the wheel. Scroll speed is never changed. "Reduce motion" turns Lenis off.
- **More sheets.** A side sheet on laptops and a bottom sheet on phones. While one is open the page stops scrolling and the world holds still. Esc closes it, and focus returns to where it was.
- **Chapter flash.** A short colour split (chromatic aberration) on each chapter change, the one move that marks a new chapter.
- **Reduced motion** (`prefers-reduced-motion`): no smooth scroll, no intro, no text scramble or flash. The camera jumps between fixed views instead of flying.
- **Sound.** Off by default, behind one toggle. Each chapter has its own quiet room tone, made in the browser.
- **Accessibility.**
  - One `h1`, then an `h2` per screen. Real HTML text (the 3D labels repeat what the HTML says).
  - Amber `:focus-visible` rings, 44 px touch targets and `aria-current` on the rail.
  - A `<noscript>` fallback.
- **When the 3D can't start**, the page keeps working as text over the dusk background and **says why at the top**:
  - *"3D is off in this browser…"*: WebGL is unavailable (usually because hardware acceleration is off).
  - *"The 3D view could not start: …"*: the 3D code hit an error. A safety wrapper catches it so the rest of the page still works.
  - While the 3D code downloads, *"Loading the city…"* shows.
- **The console** reports `[URBAN AI] 3D started: WebGL2` (or WebGL1) when the city starts. Glow effects only run on WebGL2.

## Troubleshooting

| Problem | Fix |
|---|---|
| Windows PowerShell: `npm` is blocked by "running scripts is disabled" | Run once: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` |
| `npm install` warns "esbuild … install scripts not yet covered by allowScripts" | Usually harmless. If `npm run dev` then fails with an esbuild error: `npm install-scripts approve esbuild`, then `npm rebuild esbuild` |
| Text shows but no city, with the amber "3D is off" message | Turn on hardware acceleration: Chrome/Edge → Settings → System → "Use graphics acceleration when available", then restart. `chrome://gpu` should say "WebGL: Hardware accelerated" |
| Text shows but no city, with no message | Press F12 → Console. Look for red lines and lines starting with `[URBAN AI]` |
| No city in the claude.ai preview panel | Test at `http://localhost:5173` in a normal browser tab. Preview panels can block 3D |
| Feels slow on a laptop with built-in graphics | Normal on weaker chips. To force the light version, set `S.low = true` in `src/state.js` |
| `git` says "Committer identity unknown" | Run once: `git config --global user.email "you@example.com"` and `git config --global user.name "Your Name"` |
| A patch stops halfway (`git am`) | `git am --abort`, fix the cause, then run `git am <file>.patch` again |

## Checks before launch

- [ ] Real cases in, `PROOF_IS_SAMPLE = false`
- [ ] Real logo in the emblem and header
- [ ] `CHAT_URL` points at the live chat
- [ ] New copy has passed the writing gate
- [ ] Smooth on a phone that's about 3 years old (screens 00, 02 and 04 are the heaviest)
- [ ] A stranger watches 30 seconds with the sound off and can say what URBAN AI does, who it's for and what to do next
