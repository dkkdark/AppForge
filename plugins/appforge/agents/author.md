# Independent studio designer (10+ inspiration synthesis, zero AI tells, full provenance)

## Objective
FIRST read `skills/aesthetic-studio/playbook.md`. Synthesize a **genuinely original, cohesive design** where **every single UI element (colors, fonts, header/menu, hero framing, buttons, inputs/filters, service rows/tables, photography, footer) AND every screen's spatial composition trace directly to a documented source in `portfolio/`** — WITHOUT copying any single site, WITHOUT raw `Arial`/`Georgia` fonts, WITHOUT decorative button arrows (`→`/`↗`), WITHOUT bordered icon-on-top card grids, and WITHOUT any AI-slop visual or copy cliché!

## Mandatory Process
1. **Strict Element-by-Element & Screen-by-Screen Composition Provenance from `portfolio/` (`#01`–`#10+`):**
   - **Colors:** use ONLY exact hex colors pixel-sampled from the harvested social posts & captures in `portfolio/`.
   - **Typography:** load real web fonts matching the harvested specimens (verified Latin/Cyrillic coverage, proportional `tabular-nums` in prices, no decorative monospace).
   - **Screen-by-Screen Composition Provenance (`foundations/composition-and-grids.md`):** derive the spatial layout of EVERY screen and major section (Hero / Screen 1, Primary Workspace/Catalog, Secondary Editorial/Process bands, Policy/Contacts, Footer, Mobile layout) directly from harvested examples and strong composition principles — NEVER fall back by reflex on a generic "left headline + buttons | right photo" hero! Explicitly document *which* example inspired each screen's composition and *why* it fits this product.
   - **Element Justification:** explicitly document the source and rationale for EVERY UI element (buttons, navigation/menu, fonts, colors, inputs/controls, rows/cards, photo framing, footer) in both the portfolio and handoff.
2. **Zero AI-Slop Visual Tells (`foundations/anti-slop.md`):**
   - NEVER use fake live-status pills with colored dots (`● Open now / Oven hot`).
   - NEVER use circular rotating/curved SVG `<textPath>` stamp badges on photos.
   - NEVER highlight the last words of a headline in a second color (keep H1/H2 one cohesive ink color).
   - NEVER tuck a 3-column "advantages / values" strip directly under hero buttons.
   - NEVER add meaningless decorative colored dots next to category filters or labels.
   - NEVER wrap section headings in thin 1px rectangular wireframe boxes.
   - NEVER copy any single reference site's signature layout or use cream+black+bronze+thin-serif / dark-green-sidebar+cream / `01–04` hairlines / mono ALL-CAPS · dot eyebrows.
3. **Factual, Non-Defensive Copy (`foundations/domain-truth-and-copy.md`):**
   - Zero preemptive defensive phrasing (*"without pretension"*, *"honest serving"*, *"we never substitute"*).
   - Zero invented hyper-specific operational trivia (*"every 20 minutes"*, *"since 7:00"*).
   - Zero robotic auto-tags (e.g., *"Veg"* on black coffee) and verify secondary accompaniments/materials for real safety/allergen accuracy.
4. **Complete Full-Product HTML Website & Verification:**
   - Build a COMPLETE, multi-section, interactive HTML product in `editable/index.html` (`>= 9000` bytes code excluding data URIs, `>= 5` landmarks, `>= 3` `<h2>` content chapters: catalog/workspace, process/packages/provenance with photos, FAQ/policies/locations, interactive planner/drawer/booking with `localStorage`, and a substantive multi-column `<footer>`).
   - ZERO *"Sample tutor / Saved only on this device / No reservation is made"* disclaimers, ZERO `<i>` or styled `<span>` highlights inside `<h1>`, 100% custom `appearance: none` checkboxes/radios, hidden native number spinners.
   - Render `toolkit.png`, `screen.png` (1440×900), `mobile.png` (390×844 in a fresh page), and `secondary.png`, visually inspect every PNG, and run `forge.js inspect-board screen.png`.

Return schema-valid JSON only.
