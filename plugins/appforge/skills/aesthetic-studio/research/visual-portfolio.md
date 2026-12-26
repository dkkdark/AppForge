# Building a Real 10+ Inspiration Visual Portfolio (`portfolio/`)

**Prime rule:** Never invent colors, fonts, buttons, or screen compositions from base LLM memory — AND never copy any single reference site. Before designing, harvest **at least 10 real, live visual inspirations (`#01`–`#10+`)** including **actual images extracted from real designer social posts** (X/Twitter posts, Cosmos, Are.na, Savee, Layers, Curated.design, etc.) plus live shipped sites, then synthesize the single best ingredient from each into an original, cohesive design with **mandatory Element-by-Element AND Screen-by-Screen Composition Provenance Tables**.

## 1. Mandatory Minimum: 10 Real Harvested Inspirations + 6 Tight Zoomed Element Crops
Use public syndication/APIs, Playwright, and web search to gather **at least 10 distinct real inspirations** — including **actual downloaded images from real designer posts on X/Twitter** (`portfolio/social-posts/`) alongside curated galleries and live domain sites (`portfolio/fragments/`) — AND create **at least 6 tight zoomed `elementCrops` (`portfolio/elements/*.png`)** from at least 4 distinct inspirations (covering `header`, `opener`, `button`, `control/filter`, `row-or-card`, `footer`) so authors visually inspect real UI mechanics instead of tiny full-page thumbnails:
- **`#01–#02` Color Palette & Tonal Scale** — real designer post images (e.g., X font/palette cards, editorial posters) pixel-sampled directly (`atelier.sample()` / `pngjs`)
- **`#03–#04` Display & Body Typography Specimens** — real X typography posts / `Fonts In Use` / foundries defining display & body letterforms and weights
- **`#05` Header / Navigation Pattern** — real captured nav fragment defining nav placement & restraint
- **`#06` Screen 1 (Hero / Opening) Spatial Composition** — real captured opening layout rhythm (NEVER fall back on an unmotivated default "left text + 2 buttons | right photo" split!)
- **`#07` Button & CTA Craft** — real captured button/action crop defining corner radius, fill, border, and hover contrast
- **`#08` Inputs, Filters & Form Controls** — real captured segmented switch, tab bar, search field, or custom checkbox/stepper crop
- **`#09` Primary Workspace / Price List / Catalog Composition** — real captured spatial structure for scannable rows, tables, calculators, or split tools
- **`#10` Secondary Editorial / Process / Footer Composition** — real captured rhythm for secondary bands, photo strips, and footer architecture

## 2. Zero Invented Colors, Fonts, or Default Layouts (Strict Provenance)
- **Every color token in `:root`** must be pixel-sampled directly from `#01`–`#10` (recording exact hex + source post/image).
- **Every loaded web font** must directly match the letterform anatomy captured in `#03`–`#04` (with verified script coverage for Latin/Cyrillic and proportional `tabular-nums` in prices).
- **Every screen & section composition** (Hero / Screen 1, Primary Workspace, Editorial/Process bands, Policy/Trust, Footer, Mobile stack) must originate from harvested examples and `foundations/composition-and-grids.md` — never from default LLM layout reflexes.

## 3. Mandatory Provenance & Justification Tables (`portfolio/index.html` + Handoff)
Both `portfolio/index.html` AND the final user handoff MUST include TWO explicit tables:
1. **Screen-by-Screen Composition Provenance & Rationale:** for EVERY screen/major section (Hero / Screen 1, Primary Workspace / Catalog, Secondary Editorial / Process, Policy / Contacts, Footer, Mobile layout), state:
   - exact spatial arrangement (axis, proportions, where headline, media, and action sit);
   - exact harvested source (`#01`–`#10+`, author/URL) it derives from and how it was adapted without cloning;
   - why this exact composition serves this product and user journey best.
2. **Element-by-Element Evidence & Provenance:** exact harvested source & rationale for Colors, Display & Body Fonts, Header & Menu, Buttons & CTAs, Filters/Inputs/Calculators, Service Rows/Cards, Photography Framing, and Footer.

Also record explicit **do-not-copy boundaries** for each harvested item so the synthesis stays unmistakably original.
