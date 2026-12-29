# Commission the parts before drawing a screen

For new designs follow [source roles and contemporary evidence](balance.md) before commissioning, during inspection and at final comparison. Use the same rules for web and games.

For any web product read [whole product coverage](whole-product.md) first. Standalone web research now requires product.json and the full set of paired captures. Every planned destination is also an independent review axis. Existing receipts retain their original scope.

Use this order for a new AppForge design. It supersedes any instruction to draw product roughs during research or to backfill sources. Reading an existing screen or testing a type specimen is fine. Keep written alternatives until the handoff. No generated concept images. Each role passes its own assignment forward through the coordinator. Use distinct real agent sessions. Never ask an author to write their own constraints.

## Who decides what

1. **Discover** inspects real content and writes the brief, the common hard case and alternatives as actions and consequences. Predict both the category cliché and the safe stripped version. Exclude stylistic suggestions unless required by the user.
2. **Researcher** builds the evidence base, browsable portfolio and a question for each director. Open the sources and inspect actual frames. Pick two or three independent works that change a major decision. Add exact crops, changed states, original materials, measurements or font specimens only for gaps. Identify the region and what is really there. Keep proposals out of the observations. For each lead, say which part of the task would change without it. Identify exclusions and rights. A library of attractive thumbnails without an operational difference is inadequate.
3. **Component director** per direction reads only that commission. Decide the representation, visual technique, hierarchy, behavior and small details in writing. Then prepare the actual parts and the prompt for a different author. Supply order.json and reusable files, never a finished page, composed product mockup or screenshot. In fast sessions all directors must finish before any author receives files. Keep directions independent.
4. **Independent inspector** compares each proposed role against the strongest appropriate frame and sets its acceptance standard under [reference comparison](benchmark.md). No author receives an unchecked assignment.
5. **Author** gets a copy of the prescribed parts, original evidence and the director's instructions. Assemble, run and render. Implement the content, logic, state machine and tests in the declared files. Never add art, cosmetic elements or unplanned behavior. If a necessary state or cue is missing, return its use case and failure upstream. Work on unrelated behavior while it is resolved.
6. **Blind reader** receives only the neutral task, common input and anonymous captures. Ask what could have been generated for any similar prompt. Point to a specific interchangeable choice or a surprising useful one. Describe the first action, predicted consequence, actual change and phone behavior. Inspect material inconsistencies and false cues. Freeze that reading before showing any attribution.
7. **Independent comparison reviewer** checks actual renders against the frozen standards, per [reference comparison](benchmark.md). A weaker or unknown row prevents release.
8. **Coordinator and technical reviewer** compare that reading with the original prediction and actual interaction. Reverse-check from every rendered region to the source, including inherited defaults, empty states and game frames. Look for an unused approved sheet, different class combination, engine override, unexplained accent, invented source or literal imitation. Revise upstream, reissue and retest. Never edit a stored kit to fit output. If evidence itself is missing, start with new research. Preserve the failed run.

## Director's contract

For each decision ask **which source shows this in this role, what did I see there, and what would fail without it?** Name a specific region, state or interval. Separate measured values from intentional adaptations. If the role is supported but the value is adapted, show the original, constraint, new value and a test. Treat a platform default as a source to inspect. Keep accessibility, rights and explicit user constraints. Find compatible evidence. Remove unsupported choices. Do not paper over gaps by citing the whole portfolio.

Use [decision records](decisions.md) for all individual values. Group only choices inherited from the same observation. Before implementing parts write order.json with a components array. Each entry has a unique id, sources (array of registered IDs), observed, apply and check. Use all of these roles and add others as needed.

- form covers scale, order, dominant relationship, negative space, reading path and what was dropped.
- color covers exact grounds, ink, states, contrast, materials and how light changes them.
- type covers actual files, script, weight, size, rhythm, casing, numbers, fallbacks and wrapping.
- mark covers the smallest visible details, such as a rule, focus ring, underline, corner, cursor, texture, icon or deliberate omission.
  For web work, compare the proposed identity and title with the shorter version in [predictability review](anti-slop.md) before signing off on this role. A mark may be omitted. Verify that a borrowed visual signal still has the same job.
- interaction covers first action, gesture, discovery, feedback, cost, failure and recovery.
- narrow covers the changed composition, hit areas and preservation of the central task when dimensions change.
- Games also require technique (projection, anatomy, unit, edge, shadow, construction and layer detail), motion (input, response, contact, timing and rest), consequence (visible trade-off, near miss, scoring and retry).

Set outputs to an exact array of relative author filenames. If production differs, buildOutputs is its complete list of variable files. Keep assets and drawing code in the common kit.

Also include these required blueprint sections in `order.json` before sealing:
- `premise`: `{ categoryDefault, restrainedDefault, departure, surfaceArchetype, axes: { atmosphere, navigation, entryDominance, typeVoice } }` — explicitly predicts both the category cliché and the "clean/minimal" fallback (e.g. light paper + hairline top nav + left headline), then locks a structural break across all four axes so different products never collapse into one habit.
- `elementRefs`: **Zero Own-Style enforcement.** Every visual element family (`buttons`, `inputs`, `headings`, `captions`, `surfaces`, `navigation` for web; `hudControls`, `hudType`, `playfield`, `actors`, `feedback` for games) MUST be mapped to `{ sources, anatomy, selectors }` where every cited source visibly contains that exact element type (`covers` in `sources.json`). Never cite a poster or hardware macro to justify invented generic HTML buttons or inputs — if a reference for buttons, inputs/selects, headings, or captions is missing, gather dedicated UI/type micro-references first! Every `<select>` in `kit.css` MUST declare `appearance: none` with reference-grounded custom indicator/radius (zero OS default dropdown leaks).
- `examples`: at least two concrete assembly examples (`{ id, sources, do, avoid }`) showing exact kit-class markup or scene/HUD patterns the author must follow and the exact substitutions to avoid.
- For `kind === "game"`, `gameSpec`: `{ coreChoice, feelLoop: { input, anticipation, motion, contact, audio, settle }, diegeticWorld, assetVariety, antiTriviality }` — guarantees real tactical choices, physical/audio game feel, full-bleed diegetic play (not a web page with a canvas), non-cloned asset variation, and non-trivial mechanics.

The downstream `prompt.md` must cite at least two registered reference IDs (e.g. `[src-id]`), provide concrete copy-ready assembly examples (exact DOM/scene blueprints using only approved kit classes and assets), and state explicit forbidden substitutions plus gap-escalation rules. Authors may only use CSS classes defined in the issued kit stylesheet (plus `js-*` hook classes) and may never override styles via inline `style`, `.cssText`, `.setProperty`, `document.styleSheets`, or `createElementNS`. Do not delegate taste to the next agent. Short explicit examples are more useful than aesthetic adjectives.

**Web** — use the [web bank](../research/web-evidence.md). Supply sources.json, local fonts and rights, authorized media, annotated compiled CSS and any reusable behaviors. Cover every selector, media rule, pseudo-state and type face. Record runtime choices in dynamic.json. Authors link the issued stylesheet from HTML and use prescribed classes. Put canvas, SVG artwork and variable visual behavior in the kit. Inspect the final computed values, keyboard states and real text at both widths.

**Games** — use the [game bank](../../game-studio/play-evidence.md). Inspect input sequences and physical construction separately. Supply decisions.json plus real reusable art or rendering components, tuning and interaction rules. Distinguish observed timing from tuning to be tested. Freeze actual parameters, fonts and visual assets with the rules. Check two intentional moves from the same start, a near miss, contact, feedback without explanation, progression and retry. A design report shows construction, play, stripped play and consequence. Test a commissioned playable in its engine on a separate copy to keep caches out of the handoff.

## Running it

New web trials and coordinated runs need [a separate broad search](visual-search.md). For standalone web trials supply scouting.json before kit-research. Reviews use the selected evidence only.

In the default fast session use next, pack, check and send. Research supplies evidence and the portfolio. A kit response supplies kit (relative folder) and prompt. Copy cited evidence fields verbatim into the kit, omitting image paths. Use every primary reference. The assigned author runs `node PLUGIN_ROOT/forge.js kit-copy packet.json editable`. Read order.json in data.kit.dir. Only after assembly generate references.json to index the delivered files. Run ref-check and the normal craft and behavior tests. A regenerated manifest cannot change the approved values. Check the same kit at production.

For a separate trial or each independent brief in a collection, use the following commands instead of the legacy sketch receipt. Replace actor arguments with actual session IDs. Use a fresh RUN per revision.

```sh
node "$FORGE" kit-research SOURCE RUN web researcher
node "$FORGE" kit-plan RUN SPEC director
node "$FORGE" kit-seal RUN COMPONENTS
node "$FORGE" kit-inspect RUN inspection.json inspector
node "$FORGE" kit-issue RUN NEW_DEST author
node "$FORGE" ref-draft NEW_DEST web > NEW_DEST/references.json
node "$FORGE" kit-check RUN NEW_DEST
node "$FORGE" kit-proof RUN PRODUCT_PNGS
node "$FORGE" kit-blind RUN reading.json reader
node "$FORGE" kit-compare RUN comparison.json judge
node "$FORGE" kit-finish RUN
```

Replace web with game for both commands on a game. SOURCE contains brief.md, sources.json with image paths to inspected PNGs and optionally assets/. For web include the editor’s [product.json](whole-product.md) before kit-research. RUN/portfolio.html links to the captured evidence. SPEC contains order.json and prompt.md. After kit-plan copy the order exactly into COMPONENTS, implement the reusable parts, and retain the complete sources array including the image fields in this standalone route. The director seals it. Only then commission the author. Assemble between kit-issue and ref-draft. kit-check verifies file integrity only. For a full web project supply fresh desktop and portrait phone PNGs for every destination in product.json according to [the naming rules](whole-product.md), plus `screen-full.png` and `mobile-full.png` when `product.json` sets `fullPage: true`. For an isolated web component include screen, mobile and secondary. For games include screen, mobile, setup, outcome, cleanPlay and `contact.png` (mid-action contact or near-miss frame). Use these names with .png. Other named PNGs in this directory go to the reader too. Exclude source images and notes. Give the reader only RUN/blind and the task. Save a JSON object with `reading`, `retest`, `predictedDefault`, `grayscaleRead`, `slopRisks` (all specific text) and `verdict` (`accept` or `revise`) outside that folder. For inspection and comparison supply the [reference reports](benchmark.md). Use RUN/inspection.json report as the comparison baseline. kit-finish checks that the product, captures and reviews still agree. A rejected review is kept even though the command exits nonzero. Revise in a fresh run.

The checks establish ordering and byte agreement within the local workflow. They cannot authenticate sessions, infer the truth of notes, prove when a person first sketched an idea, judge visual quality or understand arbitrary runtime code. Inspect the source images, computed appearance and actual behavior.

## Regression checks from field trials

- For a control with a directional glyph or an isolated separator, name its exact label in the assignment or register the mark and role in apply. The HTML check catches common uncommissioned glyphs in controls and lone text nodes. Verify generated text, icons and repeated instances in the browser as well. If the mark has a legitimate role in the content, preserve it.
- Identify the actual subject of each illustration before offering another for comparison. Switch both comparison subjects independently. Verify the caption, link and alternative text follow the correct object. Inspect the thinnest contour at actual resolution, especially doubled mask edges, isolated fragments and uprated scans.
- In a rotated playfield, measure touch targets in final screen pixels at the smallest size as well as in engine coordinates. Lay out controls independently if the full board has to shrink. Trace an action through the busiest mark at several angles. Check the last pixel inside a scoring boundary and the first one outside it, with shadows visible.
- Compare the direction of the starting cue, the first tangent of a preview, and the actual initial velocity. Where a gesture instruction and the projected path disagree, retire the instruction when the real preview takes over. Verify both spin directions. Include the short-lived result frame in the proof.
- On a key or classifier separate the observed property, an example and a confirmed identification. Preserve the difference through changes in illustration angle, selection and comparison. A caption should name the distinctive feature and the view when ambiguous.
