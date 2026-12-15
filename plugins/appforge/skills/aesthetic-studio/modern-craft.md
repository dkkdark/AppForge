# Modern Craft, Real-World Inspiration & Anti-Slop Design System

This guide equips designers to create **original, contemporary, unforgettable products** grounded in real-world studio design — without falling into repetitive AI templates or rigid mechanical formulas.

**Prime Directive:** These principles are creative springboards, never a rigid checklist. Always let the product's soul, audience, and medium lead you to surprising, authentic visual solutions.

---

## 1. Design the first decision before choosing a style

Sketch the identity, main subject, useful action and next piece of information as plain rectangles at both widths. Two options that read in the same order, share the same dominant rectangle and use the same controls need a new composition. Choose different ways into the same task. Compare the same content and the same consequential state in both options. [Web layout similarity research](https://www.sciencedirect.com/science/article/abs/pii/S1071581917301465) and [Microsoft Research on design homogenization](https://www.microsoft.com/en-us/research/publication/interrogating-design-homogenization-in-web-vibe-coding/) inform this review.

- Let one typographic or graphic gesture carry identity. Preserve a supplied identity. Avoid inventing an adjacent symbol, a repeated title or a branded badge for every row.
- Name the action in the label. Remove ornamental arrows and terminal heading dots. Preserve directional controls, required punctuation, decimals and abbreviations. [GOV.UK button guidance](https://design-system.service.gov.uk/components/button/)
- Derive a palette from a specific published work, material, place or photographic subject. Record the source and explain how the hue helps the task. Light with cobalt and charcoal with lime are review signals. Check the actual image. Use a second visible cue for selected state. [W3C guidance](https://www.w3.org/WAI/WCAG20/Understanding/use-of-color.html)
- On a phone, check what a visitor can read and do before scrolling. Remove redundant legends, labels, dividers and slogans. Keep meaningful context and error recovery.

---

## 2. Eight Contemporary Compositional Architectures (Kill the Split-Hero Monoculture!)

Choose **genuinely different spatial architectures** for competing directions. Real-world inspirations to study (via `godly.website`, `siteinspire.com`, `awwwards.com`, `fontsinuse.com`, and category-defining brands):

1. **Full-Bleed Photographic / Atmospheric Immersion** *(like Polestar, Aesop, Jacquemus, luxury food & hospitality)*
   - Edge-to-edge photography or lit 3D environment fills 100% of the first viewport (zero floating cutout on beige!). Typography and minimal action float effortlessly in natural negative space; navigation pins cleanly to the corners.
2. **Monumental Full-Width Typography / Editorial Masthead** *(like Studio Dumbar, Contemporary Fashion, Cargo, Readymag)*
   - Giant display wordmark or headline spans 90–100% of the viewport width (`10vw–18vw`), acting as architecture itself. The product, photo, or interactive stage intersects, overlaps, or sits directly beneath the monumental letterforms.
3. **Centered Interactive Stage / Direct-Manipulation Canvas** *(like Apple Product Showcases, Teenage Engineering, Interactive Packaging)*
   - No traditional marketing "hero copy block" at all: the actual interactive artifact (e.g., an overhead full-scale chocolate box you slide/open in the center, a live synthesizer, a tactile canvas) occupies center stage immediately, with crisp controls at the edges or bottom dock.
4. **Asymmetric Magazine Spread / Full-Bleed Split Collage** *(like Cereal, Kinfolk, The Pudding, Magnum)*
   - Unequal, high-tension print-spread proportions (e.g., 60/40 full-height edge-to-edge photo pane touching the screen edges on one side + ultra-clean stacked editorial column on the other, or staggered overlapping frames with floating captions).
5. **Bold Chromatic Poster / Edge-to-Edge Color-Blocking (`chromatic-blocks`)** *(like Marou, Compartés, Oatly, Swiss Poster Design)*
   - Zero floating cutouts on a single canvas! Divide the viewport **edge-to-edge (`gap: 0`, zero outer padding, NO full-width top navbar spanning across panes)** into 2–3 high-contrast architectural panes using unexpected, authentic pigments or full-bleed media (never cobalt+lime or timid beige!).
6. **Direct-to-Collection / Curated Spatial Shelf** *(like SSENSE, Are.na, Contemporary Galleries, Boutique E-Commerce)*
   - Skips the generic hero banner completely and opens straight onto a dramatic, generously spaced spatial shelf or horizontal tactile showcase where users immediately browse, hover, and inspect real items.
7. **Architectural Hairline Grid / Swiss Modular System** *(like Linear, Vercel Geist, Dieter Rams, Bloomberg Graphics)*
   - Exposed 1px architectural grid lines dividing the full viewport into asymmetric functional cells (title cell, live interactive/data cell, index cell, action cell) with surgical tabular precision and zero rounded-card clutter.
8. **Sculptural Open Studio Canvas** *(like Stripe Press, boutique optical fintech studios, Apple Hardware)*
   - Pure luminous `#FFFFFF` gallery ground with a single extraordinary refractive/optical/physical centerpiece, subtle single tonal band shift below, and cohesive material echoes across controls and live data — **use at most for ONE direction, never cloned across both!**

---

## 3. Creative Freedom in Branding & Navigation

Break out of the automatic `[tiny icon + name] | [center links] | [right CTA]` top bar:
- **Brand Wordmark Options:**
  - Pure stylized typographic wordmark (custom weight, tight/wide tracking, distinctive display face, or subtle ligature — **NO icon needed**).
  - Monumental full-width masthead stretching across the top or bottom edge.
  - Discreet editorial corner signature (`lumne — paris`) leaving 95% of the viewport to the subject.
  - Brand mark living *on the physical product/packaging itself* rather than repeated redundantly in UI chrome.
- **Navigation Patterns (choose what fits the world):**
  - Minimal corner-pinned links (top-left + top-right, zero horizontal divider line!).
  - Floating bottom pill/rail dock (great for full-bleed photographic or interactive canvas worlds).
  - Typographic index row integrated seamlessly into the hero grid.
  - Persistent sidebar **ONLY** for genuine multi-workspace power tools (IDEs, email, databases).

---

## 4. High-Craft Visual & Material Techniques (Flexible, Not Formulaic)

Use whichever craft techniques truly serve this product — never force all of them onto one page:

- **Real Material & Lighting (Ban Flat Clipart):** Render crisp editable HTML/CSS (loaded web fonts, CSS specular glass/caustics, `backdrop-filter`, soft multi-layer contact shadows), Canvas/WebGL/Three.js, Blender 3D, or bold authorized high-res photography. Give objects real lighting, texture, and physical weight.
- **Cohesive Visual Thread (Without Mechanical Stamping):** Let one material, optical, or typographic idea tie the experience together naturally (e.g., refractive glass tabs on a CTA and data units, or warm foil embossing on packaging and active focus states) — **never** spam a tiny logo icon next to every list item just to fake cohesion.
- **Live First-Screen Interaction ("Show, Don't Tell"):** Where relevant, stage one real tactile moment right on Screen 1 (sliding open a box, toggling a "what-if" risk simulation, flipping a postcard, scrubbing a waveform, filtering live specimens).
- **Disciplined Color Architecture (OKLCH):** Whether luminous white, bold saturated poster color, full-bleed photography, or true deep obsidian (`#090A0F` — NOT purple-blue), keep accents intentional and high-contrast. Avoid rainbow confetti and muddy warm-beige defaults.
- **Contemporary Typography (ZERO Display Italics):** Load real, script-appropriate web fonts (verify Cyrillic/Latin glyphs): modern neo-grotesks (`Onest`, `Golos Text`, `Inter`, `Geist`, `Manrope`, `Plus Jakarta Sans`, `Instrument Sans`, `Space Grotesk`), expressive display faces (`Syne`, `Unbounded`, `Bricolage Grotesque`, `Clash Display`), upright editorial serifs (`Newsreader`, `Fraunces`, `Instrument Serif` — **ONLY when earned, NEVER display italics**), and `JetBrains Mono` / `IBM Plex Mono` for tabular precision. Prestige italic words inside display headlines (`Say it in *chocolate.*`) are one of the loudest AI-slop tells and are **programmatically rejected** unless explicitly requested in the brief. Always set `font-variant-numeric: tabular-nums` on prices, counts, and metrics.

## 4b. Ship a Full Production Application (NEVER a Concept/Demo Mockup)

Every `product` run must deliver a **complete, real v1.0 application**, not a landing-page demo:
- **Zero demo/concept disclaimers:** Never stamp *"Concept shop"*, *"Assortments and prices are illustrative"*, *"Demo only"*, *"Coming soon"*, or *"Lorem ipsum"* onto the UI (programmatically rejected unless the user explicitly requested a demo/concept).
- **Real multi-view architecture (`>= 3` views/drawers/routes, `>= 3` complete end-to-end flows):** Include full browsing/filtering/search, rich detail/customization views, real cart/workspace/checkout or CRUD workflows, form validation, empty/error recovery, and **real client-side state persistence (`localStorage` / URL state)** that survives page reloads.
- **Complete realistic dataset (`>= 5` real items/records):** Never ship 2–3 stub cards with dead `View ↗` links or `alert()` placeholders.
- **Tactile Controls & Motion:** Craft buttons, toggles, and interactive surfaces that belong to the visual world, with unmistakable rest/hover/pressed/`:focus-visible` states, `44×44px` mobile touch targets, smooth `cubic-bezier(0.22, 1, 0.36, 1)` motion, and `prefers-reduced-motion` support.

---

## 5. Study Real Contemporary References Before Designing

Before composing a layout, look at **real shipped websites and studios** in adjacent and target domains:
- **Showcases & Archives:** `godly.website` (cutting-edge web craft & bold layouts), `siteinspire.com` (editorial & minimal commerce), `awwwards.com` (interactive storytelling & motion), `fontsinuse.com` (authentic typography in real products).
- **Category Leaders:** Always inspect 2+ real, culturally respected brands in the exact domain (e.g., for artisan chocolate: *Marou*, *Raaka*, *Compartés*, *Dandelion*, *Mast*; for fintech/tools: *Stripe*, *Linear*, *Wise*, *Arc*, *Raycast*; for culture/editorial: *The Pudding*, *Cereal*, *Aesop*, *Readymag*).
- **Extract Structural Ideas, Never Copy:** Study *how* they crop photography, *where* they place the wordmark (and whether they even use an icon!), *how* they avoid card boxes, and *how* they handle the first scroll — then invent something original for your brief.

---

## 6. Four Fast Self-Critique Gate Tests

1. **The Light/Dark Twin Test:** Put Direction A and Direction B side by side in grayscale. If they have the same header, same left-text / right-image split, and same bottom list — **they failed diversity; recompose one completely**.
2. **The Icon-Check Test:** Look at your header and list rows. Did you compulsively attach a tiny geometric icon to the brand name or every list item? Check whether one typographic treatment can convey the identity alone.
3. **The Swap-the-Label Test:** Swap the product name and copy for a random SaaS tool. If the layout and controls still fit unchanged, throw away the shell and design from the real object.
4. **The 10% Squint Test:** Zoom out to thumbnail size. Does it have an unmistakable, exciting silhouette and visual mood (full-bleed drama, monumental type, bold color, or sculptural center) — or does it look like beige boilerplate?

---

## 7. Explicit Anti-Slop Blacklist

Reject immediately whenever these unmotivated clichés appear:
- **Era 1 (2022–2024):** Dark navy/slate ground + glowing purple/indigo/cyan gradient blobs + glowing-border glass cards.
- **Era 2 (2024–2025):** Warm beige/cream paper (`#F4EFE6` / `#F4F2ED`) + dark forest left sidebar + serif italics + flat unlit vector scenery + plain dark rectangular `Open ->` buttons.
- **Era 3 (2025–2026):** Cloned `[tiny icon + name]` header + `[headline left / floating object right]` split hero + hairline divider + 3-row table with `View ↗`, OR royal cobalt-blue ground + neon acid-lime buttons, OR uniform rounded-rectangle bento card walls, OR hard-offset black neo-brutalist sticker borders slapped onto everything.
