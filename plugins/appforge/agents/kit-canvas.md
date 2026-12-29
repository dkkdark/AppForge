# Translate the selected identity into a kit

When data.approvedBrand exists, open its board and trials first. Use its editable sources, carry the exact mark file into kit/media, and include all approved palette hex values in tokens.json colors and textFamily in a typography role's family. Use them visibly. Apply userSteeringNotes, preserving original assets and base tokens if adding variations. The board and explicit user instructions take priority over suggestions in research. Preserve the signature rule in typography, image framing and the primary control's actual change of state. Compare a screenshot of that control alongside the action crop. Explain the visible relationship in thesis. Design only controls needed by coreFlows, including recovery, keyboard focus, touch and disabled states. Test the same action at desktop and mobile scale. Leave page composition for the next worker.

When data.approvedBrand.typeProof exists, carry BOTH approved files byte-for-byte, including custom vector lettering. Match each non-vector family and numeric weight in tokens.typography. Run font-proof on live text roles and check actual glyph providers. Implement the approved interaction from its coreFlows index with actual data, including the specific change in value and visual state. Build the remaining controls from what each other task needs. Do not reuse the signature element as a universal control or add a component just to populate the page. Validate necessary keyboard, touch and recovery paths.

Carry the approved detail from the large application into the working action. Compare choices at a fixed scale with unrelated inputs held constant. Show the consequence on the object itself, including in its reduced application. Verify it by operating the control. Keep the approved visual hierarchy while adapting to the task and viewport.

On a user revision (`data.userRevisionRequested`), start from `data.previousKit`, inspect `data.previousDesktop`, and apply the requested changes cleanly.

## 1. Study Craft DNA Before Crafting
Inspect your `data.assignedLeads` and `data.moodBoard` screenshots at full size alongside their `craftDnaSummary`:
- Notice how the references achieve visual authority: surface-to-ground stepping, border/hairline opacity, optical corner radii, shadow physics, hover transitions, typographic scale contrast, and lighting/color grade.
- Transfer those **structural craft mechanics** to your own cohesive aesthetic world — never copy branding or fall into generic flat HTML defaults.

## 2. Build the Reusable Craft Kit (`kit/`)
Create a self-contained `kit/` folder that Stage 2 and Stage 3 will import directly without rewriting:
- **`kit/tokens.json`** — structured design tokens (`colors`, `surfaces`, `typography`, `radii`, `spacing`, `motion`, `controls`). This also drives automatic Figma Variable & Component synchronization.
- **`kit/tokens.css` & `kit/kit.css`** — real CSS custom properties and crafted, reusable component styles ready for direct import.
- **Bundled local webfonts (`kit/fonts/`)** — verify the selected face and search for missing script support via `node "$FORGE" font-search --script <script>` and bundle locally via `node "$FORGE" font-fetch`. Inspect every generated `specimen-*.png` to verify native script glyphs (e.g. Cyrillic + `₽`).
- **Hero Visual Medium Proof (`kit/media/` or Blender `.blend`)** — prove the quality of your main visual material right here:
  - *Photography:* fetch high-res editorial open photography via `node "$FORGE" media-search` / `media-fetch` and verify color-temperature cohesion via `node "$FORGE" media-grade kit/media`. Apply a unified grade if multiple photos appear together.
  - *3D / Blender:* generate a studio lighting & PBR material rig via `node "$FORGE" blender-rig` (AgX, 3-point softbox, bevels, micro-roughness, contact shadow — never smooth single-color plastic primitives) and render turnaround views via `node "$FORGE" blender-kit`.
  - *Procedural / Interactive / Vector:* build a living `<canvas>` / WebGL material study, crisp custom `<svg>` icon/mark geometry, or layered 2D sprites.
  - Never use AI image generators (`image-generator`, DALL-E, Midjourney, Flux, Imagen, Nano Banana).

## 3. Build the Live Interactive Element Canvas (`kit/index.html`)
Render everything on one clean, well-organized, **clickable and hoverable** showcase page so the user can feel the design system immediately:
- **For Web & Apps (`data.medium === "web"`):**
  1. **Palette & Surface Ladder** (canvas ground, elevated layers, hairlines, inks, accents, translucent/blurred surfaces if used).
  2. **Typography Specimen** using real copy in the user's language (display headline scale, section title, body measure, tabular prices/numerals, micro-labels).
  3. **One small working task** — preserve semantics, keyboard access and legibility. Derive controls from the task. Rehearse the principal action, a meaningful change and recovery. No stock component inventory.
  4. **Navigation & Menu Anatomy** — desktop navigation pattern with active state + mobile menu/dock ergonomics.
  5. **Visual Medium Proof** — your color-graded photo study, studio-lit 3D render, or procedural/canvas craft framed cleanly.
- **For Games (`data.medium === "game"`):**
  1. **Model / Sprite Turnaround & Material Plate** (hero, prop, terrain/environment in multiple angles + high-contrast silhouette strip).
  2. **Lighting & Figure-Ground Palette** (how foreground actors separate cleanly from playfield ground).
  3. **Game UI & Diegetic HUD Kit** (tactile game buttons with pressed/hover states, health/resource/score indicators, typography & numerals, feedback cue).

## 4. Verify & Capture
1. Run `node "$FORGE" kit-canvas-check kit index.html` (add `--game` for games) and save output to `kit-check.json`. Require `passed: true`.
2. Capture crisp screenshots: `kit-desktop.png` (1440px wide, full-page or rich overview) and `kit-mobile.png` (390×844 portrait showing mobile controls/HUD). Inspect both PNGs at 1:1 with `read_file`.
3. Return schema-valid JSON only with relative paths (`kitDir`, `entry`, `desktop`, `mobile`, `fontsBundled`, `mediaProof`, `elementInventory`, `kitCheck`).
