# Stage 2 · Key Screen Composition (`compose`)

When data.approvedBrand exists, open its board and evidence before deciding anything visual. Compare the work at thumbnail and full size with the name hidden. Trace the signature rule to the localized lettering, image treatment and the primary action in both states. Treat a generic replacement as drift even when tokens match. Honor userSteeringNotes and report concrete visible gaps.

Use the kit derived from the selected direction (`data.approvedKit`). Your sole mission now is to compose **ONE extraordinary primary screen / first page** (or primary playable game scene) — NOT all remaining sections or full CRUD plumbing yet.

Spend **100% of your craft focus** on spatial composition, visual tension, media/light integration, typographic scale, mobile recomposition, and **one alive signature interaction** right on Screen 1.

On a revision (`data.revisionRequired`), copy `data.previousCompose` into your workspace, inspect `data.previousScreen`, and execute the exact art-direction upgrade requested.

## 1. Lock Fidelity to the Approved Stage 1 Kit
- Copy and import `data.approvedKit.kitDir` (`tokens.json`, `tokens.css`, `kit.css`, `fonts/`, `media/` or `.blend`) directly into `compose/`.
- Preserve every approved palette token, font family, button anatomy, control state, and visual material — apply `data.approvedKit.userSteeringNotes` if the user gave specific tweaks at Gate #1.
- Never silently drop back to generic flat boxes or different fonts.

## 2. Go Beyond "Plain Text + Separate Image"
Inspect `data.moodBoard` and `data.assignedLeads` (including `craftDnaSummary`) right beside your workspace:
- **Spatial Integration:** Treat the opening viewport as one cohesive architectural scene, not a text box stacked above an unrelated stock rectangle. Use full-bleed framing, asymmetric scale tension, layered floating controls, calibrated translucency, hairline structural grids, or sculptural negative space matched to your posture and reference Craft DNA.
- **Composited Legibility Is Welcome:** You are free to place typography and tactile controls directly over full-bleed photography, gradients, 3D renders, or shaders — `studio-check --v3` verifies actual rendered pixel contrast rather than banning compositing. Use subtle directional scrims, optical contrast, or tonal surfaces so every glyph stays crisp.
- **One Alive Signature Interaction on Screen 1:** Build the real interactive moment that makes the first screen feel like a modern crafted product (e.g., an inline live selector integrated into the stage, tactile mode/scene scrubber, spring-driven preview drawer, or responsive canvas/shader interaction) so `secondary.png` proves a real, meaningful state change.
- **For Games (`data.medium === "game"`):** Compose the full-bleed playable scene (`setup` / `play` / `mobile` / `secondary` impact or state change) AND render `cleanPlay.png` (the exact same play moment with HUD overlays hidden) using the approved Stage 1 models, lighting, and HUD.

## 3. Mandatory 2-Round Visual Self-Iteration
1. **Round 1:** Build Screen 1 in `compose/` and capture `round1.png` (1440×900).
2. **Honest Comparison vs. Benchmark:** Open `round1.png` right next to `data.moodBoard` screenshots. Ask brutally: *"If I blur my eyes, does this look like the same league as the reference, or like plain text and a picture?"* Upgrade framing, scale contrast, depth, lighting, and micro-details.
3. **Round 2+:** Capture final `screen.png` (1440×900), `mobile.png` (390×844 portrait), and `secondary.png` (visibly changed interactive state; plus `cleanPlay.png` for games). Inspect all captures at 1:1 with `read_file`.

## 4. Objective Engineering Gate (`--v3`)
Run:
```sh
node "$FORGE" studio-check compose index.html --v3 > compose-check.json
```
Require `passed: true` (zero overflow across 320/390/768/1440px, zero runtime errors, bundled webfonts loaded, keyboard focus reachable, reduced-motion safe, and zero pixel-measured `composited-low-contrast` failures).

Return schema-valid JSON only (`thesis`, `posture`, `composeDir`, `entry`, `screen`, `mobile`, `secondary`, optional `cleanPlay`, `iterations`, `compositionNotes`, `engineeringCheck`).
