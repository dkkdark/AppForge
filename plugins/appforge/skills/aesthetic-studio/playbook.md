# Aesthetic Studio — End-to-End Craft Playbook

This playbook encodes the exact hands-on workflow required to build a **museum-grade 10+ inspiration Visual Portfolio** and an **original, human-crafted, zero-neuroslop website**. Follow every step concretely — never take shortcuts, never copy-paste boilerplate notes, and never fall back on system fonts or default AI layouts.

---

## Step 1: Harvest >= 10 Real Inspirations + >= 6 Tight Zoomed Element Crops (`portfolio/elements/`)

Visual taste breaks down whenever authors only look at shrunk 180px full-page thumbnails or vague text descriptions. Make real UI mechanics unmistakably visible:
1. **Pull actual images from contemporary designer posts on X / Twitter** using public syndication endpoints (never bypass login walls or CAPTCHAs):
   - Query `https://api.fxtwitter.com/<handle>/status/<id>` -> extract `tweet.media.photos[].url` -> download the original `.jpg`/`.png` images directly into `portfolio/social-posts/`.
   - If X is rate-limited, harvest **individual designer shot pages** from `layers.to`, `cosmos.so/discover`, `savee.it`, `godly.website`, `curated.design`, `minimal.gallery`, `siteinspire.com`, `fontsinuse.com`, `typewolf.com/site-of-the-day`, `navbar.gallery`, and `footer.design` plus **2–3 best-in-class live brands in the product's actual domain**.
2. **Visually inspect EVERY captured screenshot before keeping it:**
   - Open every PNG/JPG with your image-reading tool and immediately discard any blank/gray, cookie-blocked, or Cloudflare-gated capture.
3. **Create >= 6 Tight Zoomed Element Crops (`portfolio/elements/*.png`) from >= 4 distinct inspirations:**
   - Crop zoomed, high-res visual swatches of the EXACT UI building blocks: `header`, `opener`, `button`, `control/filter`, `row-or-card`, and `footer` (NEVER reuse uncropped full-page screenshot files!).
   - For each crop record concrete `visualDna` (exact corner radius feel, border weight, fill contrast, spacing ratio, typographic weight/tracking seen directly in the pixels).
4. **Write specific, unique `take` and `doNotCopy` notes for every inspiration (`#01`–`#12`)** — NEVER repeat a copy-pasted template sentence.

---

## Step 2: Pixel-Sample Exact Colors & Pair Real Loaded Web Fonts

1. **Pixel-sample colors directly from your harvested images:**
   - Use `plugins/appforge/lib/atelier.js` (`sample()`) or Chromium `<canvas>` `getImageData()` on the actual harvested social post images and cropped fragments.
   - **Record `4–12` curated palette tokens with accurate semantic roles** (`ink` must actually be dark `< 0.45` luminance; `paper` must actually be light `> 0.55` luminance) — NEVER dump 17+ random hexes with mislabeled roles!
   - **Never invent fallback palettes** (especially never fall back on dark charcoal `#141414` + warm brass `#e8b882` + serif, cream + black + bronze + thin serif, or dark-green sidebar + cream!).
2. **Load real web fonts matched to your harvested typography specimens (NEVER `Arial`, `Georgia`, `Helvetica`, `Times New Roman`):**
   - Always include a real Google Fonts / Fontshare / `@font-face` stylesheet in BOTH `portfolio/index.html` and every author's `editable/index.html`, and await `document.fonts.ready` before screenshotting.
   - Verified high-craft **Cyrillic + Latin** webfont matches to contemporary specimens:
     - `General Sans` / `Satoshi` / `Styrene` -> **`Onest`**, **`Manrope`**, or **`Wix Madefor Display`**
     - `Geist` / `Neue Haas Grotesk` / `Inter` -> **`Golos Text`**, **`Inter`**, or **`IBM Plex Sans`**
     - `Farnham` / `Grenette` / `Readymag` sturdy literary serif -> **`Literata`** (`opsz`), **`Brygada 1918`**, or **`PT Serif`**
   - Always use proportional **`font-variant-numeric: tabular-nums`** for prices, durations, and quantities — never decorative monospace.

---

## Step 3: Curate Verified Real Business Photography (`portfolio/media/`)

- Download 3–4 crisp, naturally lit, open-license photographs fitting the real business (via Pexels / Wikimedia / Openverse).
- **Visually inspect EVERY photograph** before putting it into `portfolio/` or `editable/`: reject harsh flash glare, watermarks, white scan strips, unrelated mall/street clutter, AI-plastic macro clichés, or dark-gold stock tropes.

---

## Step 4: Build a Museum-Grade Visual Portfolio (`portfolio/index.html` + `portfolio/portfolio.png`)

Never output a bare unstyled text table. Structure `portfolio/index.html` with real loaded web fonts and **6 crisp visual sections**:
1. **Editorial Header:** project title, real source count, and concise synthesis summary.
2. **12-Card Visual Inspiration Grid (3 columns):** each card shows `#01`–`#12` badge, source type (`X post` / gallery / live site), crisp `>= 200px` cropped image, source URL, concrete **What we take**, and concrete unique **Do NOT copy**.
3. **Visual Color Swatch Grid:** large `>= 72px` colored chips rendered with actual `background: #HEX`, hex code, role, and `sourceId`.
4. **Live Rendered Webfont Specimen Cards:** real loaded display (`36px`) and body (`24px` + `tabular-nums` prices) specimens set in the project's language, citing matched `#id` sources.
5. **Verified Photography Strip:** the 3–4 visually vetted business photos with short honest captions.
6. **TWO Mandatory Provenance Tables:**
   - **Screen-by-Screen Composition Provenance & Rationale:** for EVERY screen/band (`Hero / Screen 1`, `Primary Workspace / Catalog`, `Secondary Process / Editorial`, `Rules / Contacts`, `Footer`, `Mobile 390px`), state the exact spatial geometry (axis, column split, focal placement), the `#id` source it derives from, and WHY it is the best layout for this product's user task.
   - **Element-by-Element Provenance & Rationale:** exact `#id` source and design rationale for Colors, Display/Body Fonts, Header & Menu, Buttons & CTAs, Filters/Search/Inputs, Calculator/Controls, Service Rows/Tables, Photo Framing, and Footer.

---

## Step 5: Build a COMPLETE, FULL-PRODUCT Interactive HTML Website (Never a 2-Section Demo Shell)

Every design option in `editable/index.html` must feel like a **finished, real, shipped product website** — NEVER a 35-line mockup shell that ends right after one grid of cards!
1. **Mandatory Full-Product Architecture (`>= 9000` bytes real HTML+CSS+JS excluding base64 images, `>= 5` landmarks, `>= 3` distinct `<h2>` content chapters, `>= 6` working interactive controls, substantive multi-column `<footer>`):**
   - **Header & Navigation:** calm, single-row top bar with real working jump links + primary action/drawer trigger (zero dead buttons!).
   - **Screen 1 / Opening Hero:** composition derived directly from `portfolio/` (never default 50/50 split hero, never `<i>` or colored `<span>` tail inside `<h1>`).
   - **Featured / Highlight Strip or Direct Workspace:** daily specials, featured plans, or live quick-start controls anchored in the brand's visual language.
   - **Primary Interactive Catalog / Menu / Directory (`<h2>` #1):** rich multi-attribute items (`>= 12` realistic items/rows with full descriptions, weights/durations/experience, prices in `tabular-nums`, category tabs, live search, and bespoke `appearance: none` filters/steppers).
   - **Secondary Editorial / Process / Origin / Packages Band (`<h2>` #2):** explains how the service actually works, material/ingredient provenance, or transparent package comparison paired with verified real photography.
   - **Trust / FAQ / Policies / Locations Band (`<h2>` #3):** answers real customer anxieties (cancellation/refunds, guarantees, schedules, addresses, opening hours).
   - **Rich Interactive Drawer / Calculator / Booking Flow:** live running totals, guest/package calculations, booking/order form with inline confirmation, and real `localStorage` persistence across reloads (never a 3-line bare `<dialog>` stub!).
   - **Substantive Multi-Column Footer:** real address, schedule, phone/email, policies, and anchor navigation (never a 2-link stub!).
2. **ZERO Demo / Sample Disclaimers:**
   - NEVER write *"Sample tutor"*, *"Sample lesson"*, *"Sample profile"*, *"Saved only on this device"*, *"No reservation is made"*, or *"Demo only"* anywhere in the UI (programmatically rejected by `forge`!). Design it as a real shipped business.
3. **Reliable Reference-to-Component Transfer + Creative Freedom (Taste & Non-AI Come First!):**
   - **Open and visually study `portfolio/elements/*.png` BEFORE writing CSS** so every component absorbs genuine contemporary craft rather than vague text prompts or base LLM reflexes.
   - **Render `toolkit.png` as a Side-by-Side Visual Proof Board** pairing each harvested element crop on the left against your newly authored live component on the right (default/hover/active states) — making visual kinship without literal copying immediately obvious.
   - **Grounded Palette + Creative Room:** anchor your core colors in `portfolio.sampledColors` (`>= 50%` exact pixel-sampled matches) while keeping creative freedom to add 1–2 intentional domain tints or expressive accents whenever they strengthen the world and stay unmistakably non-AI.
   - **Creative Invention Welcome:** invent domain-native interactive craft (e.g., procedural jigsaw die-cuts, tactile swatch pickers, live guest splitters, drag-on-canvas editors) and expressive compositions whenever the result feels **human, cohesive, and genuinely non-AI** — avoid turning taste guidelines into robotic box-checking!
   - **Clear Derivation Tables:** document `>= 3` screen compositions (`observedInSource`, `appliedHere`, `baseModelReflexRejected`) and `>= 5` core elements (`observedInSource`, `appliedInCode`, `rationale`) from multiple inspirations without copying any single reference.
   - **Key AI-Slop Tells to Avoid (judged by taste, not blind dogma):**
- **No Era-3 hard-shadow sticker buttons** (`2px solid` dark border + `box-shadow: 0 3px 0 #ink` solid zero-blur offset shadow pasted onto pill CTAs when not genuinely demanded by the harvested references).
- **No tracked ALL-CAPS micro-eyebrow kickers** (e.g., `CUSTOM JIGSAW`, `SIGNATURE COLLECTION` in `11px` uppercase with wide `letter-spacing >= 0.08em`) stamped above `<h1>`.
- **No slider clutter where direct manipulation belongs:** in photo/crop/canvas editors, let the user drag directly on the canvas instead of stacking 3 separate `Zoom / Horizontal / Vertical` range sliders.
- **No floating micro-labels stamped onto clean photographs** (e.g., `"48-piece example"` floating in the corner of a photo).
- **No copy-pasted provenance boilerplate:** NEVER repeat the same `baseModelReflexRejected` prefix across screens, NEVER duplicate `compositionProvenance` rows verbatim into `elementProvenance`, and ALWAYS cite concrete implemented CSS values (`#hex`, `px`/`rem`/`vw`/`fr`, font weights, radii) inside `appliedInCode`.
- **No flat code-drawn cartoon SVG mascots or clipart** (`*.svg` character blobs with cartoon eyes/mouths/limbs/speech bubbles). Use authentic vetted photography, real product data, or clean UI geometry.
- **No reflexive 50/50 split hero** (`left H1 + 2 lines + button | right photo`) chosen by habit instead of a composition proven in `portfolio/` (e.g., centered masthead + asymmetric multi-frame photo strip below, editorial offset poster, workspace-above-the-fold, or calm vertical index).
- **No raw system fonts** (`Arial`, `Georgia`, `Helvetica`, `Times New Roman`).
- **No decorative arrows inside buttons or card corners** (`Book now →`, `Schedule repair ↗`, `All services →`). Let clean label typography, fill contrast, and padding carry the action.
- **No tracked ALL-CAPS eyebrows with a dash or middle dot** (`——— WATCH WORKSHOP`, `PROTOCOL · MOSCOW`).
- **No fake live telemetry** (`● Oven hot`, `● Accepting orders`, live ticking `Local time 12:19:07` clock).
- **No circular rotating/curved SVG `<textPath>` stamps** pasted on photo corners.
- **No color-highlighted last words inside H1/H2** — keep display headlines in one cohesive ink color.
- **No 3-column advantages/values strip** tucked directly under hero buttons.
- **No meaningless decorative colored dots** next to category filter pills or labels.
- **No thin 1px wireframe rectangular boxes** wrapped around section headings.
- **No rows of 3–4 identical bordered cards topped with thin line-art circle SVG icons** (use clean hairline rows, real photos, or structured tables instead!).
- **No tiny generic geometric icon stamped left of the brand wordmark** when a clean typographic wordmark looks sharper and more authentic.
- **No dark-charcoal + warm brass + serif**, **cream + black + bronze + thin serif**, or **dark-green sidebar + cream** clichés.
- **No defensive copy** (*"without pretension"*, *"honest serving"*), **no invented hyper-specific operational trivia** (*"every 20 minutes"*, *"since 7:00"*), **no robotic auto-tags** (*"Veg"* on coffee), and **100% verified secondary-item safety/material accuracy**.
- **100% bespoke form controls:** custom `appearance: none` checkboxes/radios and hidden native `<input type="number">` spinners.

---

## Step 6: Render Cleanly & Visually QA Every Single PNG

- On macOS Chromium, ALWAYS create a **fresh `browser.newPage`** for each viewport (`1440×900` vs `390×844` — never reuse a high-DPI page after `setViewportSize`, which causes tiled framebuffers).
- Wait for `await page.evaluate(() => document.fonts.ready)` and assert `document.documentElement.scrollWidth <= window.innerWidth + 1` on BOTH desktop and mobile (`0` horizontal overflow) plus `naturalWidth > 0` on every `<img>`.
- Open **every rendered PNG** (`portfolio.png`, `screen.png`, `mobile.png`, `secondary.png`, `toolkit.png`) with your image-reading tool and fix any clipping, overlap, raw icon card grid, decorative button arrow, or weak crop before submitting.
