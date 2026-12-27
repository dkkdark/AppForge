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
   - Choose relevant parts of this product, such as `header`, `opener`, `button`, `control/filter`, `row-or-card`, and `footer` (NEVER reuse uncropped full-page screenshot files!).
   - For each crop record concrete `visualDna` (exact corner radius feel, border weight, fill contrast, spacing ratio, typographic weight/tracking seen directly in the pixels).
4. **Write specific, unique `take` and `doNotCopy` notes for every inspiration (`#01`–`#12`)** — NEVER repeat a copy-pasted template sentence.

---

## Step 2: Pixel-Sample Exact Colors & Pair Real Loaded Web Fonts

1. **Pixel-sample colors directly from your harvested images:**
   - Use `plugins/appforge/lib/atelier.js` (`sample()`) or Chromium `<canvas>` `getImageData()` on the actual harvested social post images and cropped fragments.
   - **Record `4–16` curated palette tokens with accurate semantic roles** (`ink` must actually be dark `< 0.45` luminance; `paper` must actually be light `> 0.55` luminance) — NEVER dump 17+ random hexes with mislabeled roles!
   - **Never invent fallback palettes** (especially never fall back on dark charcoal `#141414` + warm brass `#e8b882` + serif, cream + black + bronze + thin serif, or dark-green sidebar + cream!).
2. **Load real web fonts matched to your harvested typography specimens (NEVER `Arial`, `Georgia`, `Helvetica`, `Times New Roman`):**
   - Always include a real Google Fonts / Fontshare / `@font-face` stylesheet in BOTH `portfolio/index.html` and every author's `editable/index.html`, and await `document.fonts.ready` before screenshotting.
   - Verified high-craft **Cyrillic + Latin** webfont matches to contemporary specimens:
     - `General Sans` / `Satoshi` / `Styrene` -> **`Onest`**, **`Manrope`**, or **`Wix Madefor Display`**
     - `Geist` / `Neue Haas Grotesk` / `Inter` -> **`Golos Text`**, **`Inter`**, or **`IBM Plex Sans`**
     - `Farnham` / `Grenette` / `Readymag` sturdy literary serif -> **`Literata`** (`opsz`), **`Brygada 1918`**, or **`PT Serif`**
   - Always use proportional **`font-variant-numeric: tabular-nums`** for prices, durations, and quantities — never decorative monospace.

---

## Step 3: Where appropriate, curate verified photography (`portfolio/media/`)

- When photography is called for, choose crisp, naturally lit, open-license photographs fitting the real business (via Pexels / Wikimedia / Openverse).
- **Visually inspect EVERY photograph** before putting it into `portfolio/` or `editable/`: reject harsh flash glare, watermarks, white scan strips, unrelated mall/street clutter, AI-plastic macro clichés, or dark-gold stock tropes.

---

## Step 4: Build a Museum-Grade Visual Portfolio (`portfolio/index.html` + `portfolio/portfolio.png`)

Never output a bare unstyled text table. Structure `portfolio/index.html` with real loaded web fonts and **6 crisp visual sections**:
1. **Editorial Header:** project title, real source count, and concise synthesis summary.
2. **12-Card Visual Inspiration Grid (3 columns):** each card shows `#01`–`#12` badge, source type (`X post` / gallery / live site), crisp `>= 200px` cropped image, source URL, concrete **What we take**, and concrete unique **Do NOT copy**.
3. **Visual Color Swatch Grid:** large `>= 72px` colored chips rendered with actual `background: #HEX`, hex code, role, and `sourceId`.
4. **Live Rendered Webfont Specimen Cards:** real loaded display (`36px`) and body (`24px` + `tabular-nums` prices) specimens set in the project's language, citing matched `#id` sources.
5. **Verified Photography Strip:** when relevant, the visually vetted business photos with short honest captions.
6. **TWO Mandatory Provenance Tables:**
   - **Screen-by-Screen Composition Provenance & Rationale:** for EVERY screen/band (`Hero / Screen 1`, `Primary Workspace / Catalog`, `Secondary Process / Editorial`, `Rules / Contacts`, `Footer`, `Mobile 390px`), state the exact spatial geometry (axis, column split, focal placement), the `#id` source it derives from, and WHY it is the best layout for this product's user task.
   - **Element-by-Element Provenance & Rationale:** exact `#id` source and design rationale for Colors, Display/Body Fonts, Header & Menu, Buttons & CTAs, Filters/Search/Inputs, Calculator/Controls, Service Rows/Tables, Photo Framing, and Footer.

---

## Step 5. Design around the work

Follow [the review loop](foundations/craft-loop.md) and [recurring risks](foundations/anti-slop.md). The brief determines the architecture. Open all relevant crops first. Record at least three composition decisions and five component decisions from multiple sources. Compare source crops beside new live components in the toolkit.

- **Workspace** — Present the object and its controls immediately. Verify the primary action, changed state, feedback and recovery with real data. A single canvas can be complete. Check power-user shortcuts and mobile alternatives when relevant.
- **Publication** — Establish a reading sequence with descriptive headings, recognizable sections and a meaningful destination. Include navigation, policy, trust and contact information only when useful and verified.
- **Both** — Use real assets where they help. Avoid filler, fake activity, generic benefit strips or byte-count padding. Inspect selectable controls under keyboard, pointer and touch input. Show accurate privacy, storage and transaction limits. Keep prices and totals internally consistent.
- For each investigation choose an independent lead source, a verified display family and a distinct relationship between ground, ink and accents. Do this before authors see the shared portfolio. Use sampled colors as anchors, include intended changes for legibility and check actual foreground/background roles after rendering.

## Step 6: Render Cleanly & Visually QA Every Single PNG

- On macOS Chromium, ALWAYS create a **fresh `browser.newPage`** for each viewport (`1440×900` vs `390×844` — never reuse a high-DPI page after `setViewportSize`, which causes tiled framebuffers).
- Wait for `await page.evaluate(() => document.fonts.ready)` and assert `document.documentElement.scrollWidth <= window.innerWidth + 1` on BOTH desktop and mobile (`0` horizontal overflow) plus `naturalWidth > 0` on every `<img>`.
- Open **every rendered PNG** (`portfolio.png`, `screen.png`, `mobile.png`, `secondary.png`, `toolkit.png`) with your image-reading tool and fix any clipping, overlap, raw icon card grid, decorative button arrow, or weak crop before submitting.
