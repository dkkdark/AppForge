# Game Visual Portfolio, Zoomed Element Crops & Anti-AI-Slop Playbook

Priority #1 is **genuine visual taste and zero AI-slop**, while keeping **creative freedom wide open** for fresh, memorable, human game worlds. Never copy one reference game, and never fall back on generic AI mobile-game defaults.

## 1. Harvest >= 10 Real Game & Craft Inspirations (`#01`–`#10+`)

Do NOT stop at 3 tiny store thumbnails or plain text links. Build a real visual research board (`portfolio/index.html` + `portfolio/portfolio.png`) combining at least **10 distinct, visually inspected images** across four pools:

1. **Indie Game Artists, Pixel Artists & Game UI Designers on Social Feeds (`portfolio/social-posts/`):**
   - Pull actual high-res images from real designer/developer posts on X/Twitter (`api.fxtwitter.com` — `#gameui`, `#pixelart`, `#indiedev`, `#gamedev`, `#screenshotsaturday`, `#lowpoly`, `#2dart`), ArtStation, Dribbble game UI, Behance game art, Lospec palettes, and itch.io devlogs.
   - Record the creator handle/name and exact post URL. Never paste broken links or placeholder thumbnails.
2. **Curated Game UI, HUD & Typography Archives (`portfolio/captures/`):**
   - Study real shipped UI craft from `gameuidatabase.com`, `interfaceingame.com`, `hudsandguis.com`, `fontsinuse.com` (game title & HUD lettering), Apple Design Award games, IGF nominees, Day of the Devs, and Wholesome Direct showcases.
3. **Actual Shipped Game Captures (Steam, itch.io, App Store / Google Play):**
   - Capture genuine in-game scenes (`setup`, `play`, `outcome`, menus/overlays) — NEVER promotional store banners with marketing slogans.
4. **Physical & Non-Game Art Craft (`portfolio/craft/`):**
   - Include at least 2 inspirations from **outside games**: children's book illustration, woodblock or risograph prints, ceramic/enamel/fabric textures, botanical or zoological field guides, pocket calculators, analog instruments, or vintage handheld hardware. This is what stops games from looking like generic mobile clones.

For every inspiration (`#01`–`#10+`):
- Visually inspect the saved image — discard blurry, cropped-off, cookie-walled, or banner-heavy captures.
- Write a concrete **`take`** (>= 20 chars) naming the exact visual, spatial, lighting, sprite, or HUD mechanism observed.
- Write a concrete, non-boilerplate **`doNotCopy`** (>= 18 chars) naming the exact character, mascot, trademarked layout, or specific IP element you will NOT clone.

## 2. Mandatory Tight Zoomed Game Element Crops (`portfolio/elements/*.png` — >= 6 Crops)

Full-screen game screenshots shrunk into a grid hide silhouette proportions, pixel cluster rules, button bevels, stroke weights, meter ticks, and typography details. To make visual taste transfer concrete:

- Crop **at least 6 tight, zoomed visual swatches** into `portfolio/elements/*.png` from **at least 4 distinct inspirations** (NEVER reuse uncropped full-page screenshots!).
- Cover distinct game visual roles appropriate to the genre, such as:
  1. `character-or-hero` — silhouette proportions, eye/face construction, shading planes, outline weight, or pixel cluster style
  2. `world-ground-lighting` — background layering, value separation behind the actor, ground texture, negative space
  3. `hud-status-meter` — diegetic indicator, segmented gauge, counter framing, contrast without clutter
  4. `primary-action-control` — tactile button anatomy, hit-target silhouette, bevel/shadow/press cue, icon-to-label balance
  5. `menu-or-choice-panel` — inventory/upgrade/feed/shop frame, selection highlight, cost/consequence layout
  6. `title-type-and-numerals` — display lettering, readable score/day/cost numerals, crisp localized glyphs
- For each crop, write concrete **`visualDna`** (>= 35 chars) describing what is literally visible in pixels (e.g., silhouette aspect ratio, stroke thickness, border/bevel geometry, value contrast, palette step count, padding, glyph weight).

## 3. Pixel-Sampled Game Palette & Real Game Typography

- **Sampled Colors (`4–16` curated hexes):** extract exact hexes directly from pixels of the harvested inspirations (`atelier.sample()` or `pngjs`) with accurate roles (`sky`/`ground`, `surface`, `ink`, `primary-accent`, `feedback-warm`, `highlight`, etc.).
- **Real Game Typography:** choose real loaded web fonts, pixel/bitmap fonts, or deliberately authored display lettering matched to the inspirations (e.g., `Silkscreen`, `Press Start 2P`, `Fredoka`, `Fraunces`, `Bricolage Grotesque`, `Space Grotesk`, `DM Sans`, `Onest`, `Golos Text`, `Rubik`, `Chivo Mono`). **NEVER** slap raw system `Arial`, `Helvetica`, `Georgia`, or `system-ui` over game art!
- **Balanced Creative Freedom on Palette:** anchor at least `50%` of your core authored `colors` in `portfolio.sampledColors` so the palette truly comes from studied art, while staying free to invent 1–2 intentional domain tints/accents that elevate your game's mood.

## 4. Rich Visual Portfolio Board (`portfolio/index.html` + `portfolio/portfolio.png`)

Assemble a clean, browsable visual board (`>= 2500` bytes HTML, real loaded web fonts, `>= 10` rendered `<img>` inspiration cards, visual hex swatch chips with sampled backgrounds, `>= 6` zoomed Element Crops with `visualDna` notes, typography specimens) PLUS:
- **Screen-by-Screen Composition Provenance (`>= 3` screens, e.g., `setup`, `play`, `outcome`):** where each screen's spatial layout, focal zone, and thumb/control placement comes from, and which generic mobile-game reflex you explicitly rejected.
- **Element-by-Element Game Provenance (`>= 5` elements):** exact source ID, visual observation, code/asset translation, and rationale for character/subject, environment, HUD, primary controls, menu/panel, and typography/palette.

## 5. Side-by-Side Visual Proof in `toolkit.png`

Before drawing `setup`, `play`, and `outcome`:
- **Visually open the zoomed crops** in `data.portfolio.elementCrops`.
- Render `toolkit.png` so the reviewer and user can see **Side-by-Side Visual Transfer**: key harvested game element crops (or labeled source swatches) alongside your newly authored character poses, HUD states, tactile buttons (rest / pressed / disabled), and typography numerals.
- Prove kinship in craft, proportion, material, and restraint — NEVER trace or copy a reference game's character or screen layout.

## 6. Real Playable Game Density & Anti-Laziness Standard (CRITICAL)

A game concept is **NOT** a sparse 2-line marketing slide with 70% blank canvas! Every game screen (`setup`, `play`, `outcome`) MUST look and feel like a real shipped game of its genre:
- **Genre-Authentic UI & System Density:** For simulation, breeding, management, strategy, RPG, or deckbuilding games, build the **actual playable game interface** observed in your harvested game references: multi-trait comparison bars, coat/gene probability chips & visual swatches, multi-generation pedigree/lineage trees, herd/unit roster strips, cooldown/age/energy indicators, season/calendar & economy counters, and tactile game frames. NEVER ship an empty pasture or empty beige page with two text numbers (`Speed 84 · Stamina 72`) and 70% empty void!
- **Honor Your Own `elementCrops` on Real Game Screens:** If you cropped trait meters, carved buttons, or ledger tables into `portfolio/elements/*.png` and pasted them on `toolkit.png`, those exact visual mechanics MUST visibly live inside `setup.png`, `play.png`, and `outcome.png` — never show rich UI on the moodboard and omit it from gameplay!
- **Mandatory Visual Medium, Typography & HUD Divergence Across Options:** Competing game directions MUST feel like two completely different studios made them:
  * **Different display font families** (enforced programmatically — NEVER share `Fraunces + DM Sans` across Option A and Option B!).
  * **Different art mediums & tactile materials** (e.g., Direction A = layered pixel-art or richly textured painted diorama with carved wood/leather HUD vs Direction B = dark engraved vintage studbook/field-plate with condensed archival lettering, ruled pedigree diagram, and stamped coat swatches vs Blender 3D miniature).
  * **Different navigation & HUD skeletons** (NEVER repeat the same 3-link web navbar `Stable | Breeding | Market` + `Season | Gold` bar across both options!).
- **Distinct Character & Life-Stage Craft:** Draw distinct anatomy, posture, proportions, and expression for every state or life stage — NEVER scale down an adult vector silhouette and label it `"Newborn foal"` or recycle one static symmetrical pose across all screens!
- **Never Bypass `forge.js`:** Complete `discover -> research -> author-1/2 -> jury -> choice` inside `forge.js` (with `rounds >= 1`, never `rounds: 0`) so every concept passes blind jury anti-laziness review before reaching the user.

## 7. Game Anti-AI-Slop Discipline (Without Killing Creativity)

Reject recognizable AI-generated game clichés:
- **Empty presentation-slide syndrome & tracked eyebrow boilerplate:** reject `— CHOOSE YOUR PAIR —` / `— SELECTED PAIR —` / `— INHERITANCE —` tracked ALL-CAPS eyebrows over centered serif headings, generic `→` arrow buttons, and 70% blank cream cards.
- **Cloned generic layout across options:** do NOT let Option 1 and Option 2 share the exact same layout skeleton (e.g., centered symmetrical cute pet + 3 horizontal top bars + 3 circular bottom buttons `Feed / Play / Sleep`, or identical web topbars).
- **Generic AI cartoon mascot syndrome:** symmetrical front-facing oversized glossy eyes, airbrushed gradient cheeks, flat unshaded vector clip-art horses/creatures, generic vector sparkles around every icon, and purple twilight gradient sky as an automatic default.
- **Unintegrated UI chrome:** raw Arial/Helvetica text floating over painted art, generic translucent black pills, rainbow neon progress bars, or identical circular glossy buttons.
- **Text-only reference lists:** never replace a visual reference portfolio with a list of plain hyperlinks.

**Creative Freedom Rule:** Originality, visual taste, real playable depth, and unmistakable human art direction come first. Bold stylistic choices (crisp pixel hardware, risograph/woodblock print, painted storybook gouache, engraved archival ledger, paper-cut diorama, tactile Blender clay/wood miniature, minimal geometric arcade) are actively encouraged whenever they are dense, playable, and grounded in visual taste rather than AI defaults.
