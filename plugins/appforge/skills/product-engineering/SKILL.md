---
name: product-engineering
description: Translate a selected AppForge direction into a complete, usable application and independently verify real journeys across browser, native or game runtimes.
---
# Product engineering · 2

For a complete design or product request, start with the [AppForge coordinator](../appforge/SKILL.md#required-on-every-invocation). This specialist guide covers its assigned stage only. When given an agent packet, complete just that assignment and return it to the coordinator.

## Plan and implement
For each editor transfer preserve the proposed outcome through design, real input and persistence. Check the content range using actual entries. If a runtime trial exposes a better way to achieve it within the approved design, propose the change, implement it and record the observed consequence. Include new user constraints in regression tests.
Use the accepted work model as the contract. Map every user goal to a surface, state transition, data invariant and independent test. Name the source of truth. Implement the whole job, including entering, saving where applicable, returning, invalid inputs, permission denial, interruptions and correction. Invent missing reversible details. Avoid fabricated business facts. Distinguish deliberate fiction and real operational data. Expose actual product features only. Remove dead affordances, fabricated activity and sample-only controllers. Maintain the selected composition, type metrics, control feel and state changes across secondary views. Resolve conflicts in favor of correctness, accessibility and explicit user constraints. Explain any exceptions.

Web services need real handlers, schemas, validation and persistence. When live credentials are unavailable, implement a useful self-contained route where appropriate and disclose what remains unconnected. Avoid planning an unsupported substitute for a required integration. Never declare a simulated payment, upload, email, account or remote action successful.

For games prototype alternative rule sets when the core choice is uncertain. Use the same input sequence and initial state, log consequences, preserve playable versions. Compare mastery and failure recovery independently from appearance. Exercise pause, restart, onboarding, progression and controls as applicable. For editorial work follow the real reading path, test content extremes, links and navigation. For creative tools check repeated manipulation, undo, precision and the exported artifact. For hybrid products test each transition across runtimes and shared state.
## Progressive passes
Select by risk, evidence and budget. Keep these passes inside the existing assignment. Run only the relevant ones, starting with the largest unresolved decision. For a narrow edit, inspect the affected path and its dependencies. Use the build's passes array. Name the focus and operation. In reason cite the specific state or region, observed consequence, decision and retest. PRESERVE is valid. Stop when no valuable change remains.

1. **Composition.** Compare first attention, grouping, reading or input order, scale and space across target sizes. Use the selected board and its alternative or render a structural variation if a significant hierarchy remains uncertain. Check a secondary state. Keep density that supports the task.
2. **Meaning.** Trace the important relationship from domain evidence through source data to visible content and user decision. Change one input and predict what must change and what must stay fixed. For static material test comprehension and ordering. Never invent metrics, capabilities or demonstrations.
3. **Components.** Compare the drawing and implemented region at working scale. Check internal hierarchy, affordance, semantics, focus, neighboring controls, extreme content and applicable error or disabled states. Protect familiar behavior. Justify custom construction by a tested benefit.
4. **Details.** Inspect the most consequential ambiguity at actual size. Test relevant labels, glyphs, alignment, numeric units, scale or contrast. Prioritize a specific correction only when an existing cue fails. Check it does not compete with the main decision.
5. **Interaction.** Trace intent, input, immediate feedback, consequence and recovery. Interrupt and repeat when relevant. Compare motion with an immediate response when timing is uncertain. Check the reduced-motion path. In games test control, camera and audiovisual feedback against independent mechanic outcomes.
6. **Subtraction.** Where an element competes, compare matched states with it hidden or merged. Record gains and losses for comprehension, identity and effort. Restore it if removal destroys useful information. Report a failed premise to the editor. Preserve the incumbent and replay affected tests after any change.

## Browser evidence
Run the plugin command `probe SOURCE_DIR PLAN.json NEW_PROOF_DIR` on an isolated static build. Source must contain only the distributable files, no secrets. The browser serves them from a private intercepted origin. Dependencies must be bundled. For services also test the running backend with host tools. Keep test plans and results outside source.

1. Provide entry (default index.html), optional widths and 1–64 steps. Cover desktop and narrow widths. Use a unique step id for each checkpoint and the exact journey ID for its asserted outcome. Use a region selector for a component capture or fullPage for the entire page.
2. Use activate for keyboard or touch, fill with value, key with key, select with value, hover, scroll, click, reload or recover for WebGL. Supply selector for targeted actions. Set the optional `only` field to keyboard or touch for modality-specific product steps. Leave it out for shared checks.
3. Give each check a selector and expected result. Use equals for exact text, attribute with equals, value for form controls or hidden true. Include negative controls and critical restoration paths. A selector alone tests visibility. Use maxMs for meaningful response budgets and waitMs for deliberate observation delays.
4. Top-level motion true adds reduced-motion replay. For sustained motion supply a step motion object with selector and property x, y, width, height or opacity. For other animation inspect intermediate frames via the host.

Read report.json, screenshots and accessible snapshots. Test missing and long content, keyboard order, button activation, touch, reduced motion and failure feedback as relevant. Validate data relationships independently, including computed quantities. Replay previous tests after changes. Never lower acceptance criteria to accommodate a defect.
## Device, engine or external evidence
Use available device, simulator, engine or authorized service tools. Create a proof directory containing actual PNGs and report.json with kind matching the target, source from `digest SOURCE_DIR`, passed boolean, errors array and states. Each state includes id, assertions, relative PNG file and its SHA-256 digest. Include the runner log and test source for independent inspection. Report who ran each check. Identify imported reports as attestations from the external runner.

Resolve every command as node ABSOLUTE_PLUGIN_ROOT/forge.js, two directories above the skill folder. Validate sound, sensor input and other nonvisual effects independently at the relevant signal boundary. Check positions against values by activating several labeled marks across the full usable control travel. Revise any label that maps to the wrong value.

For engine projects follow ../game-studio/SKILL.md as well. Keep imported caches, secrets, signing material and build outputs outside the deliverable source snapshot. Run from a copy of that snapshot. Validate the main scene with a clean import.

For games replay the approved mechanic in the finished level with the actual camera, physics, collisions, HUD and changed play conditions. Re-test the maker's teaching, variation and pressure cases, including recovery. Capture the same play moment with overlays on and off for art review, then verify timing, resource effects and one counterexample to the easiest strategy. A combat screenshot alone does not demonstrate control, balance or learning.
