---
name: game-studio
description: Design and verify original games in the selected browser or engine, including native Godot touch trials, mobile game art and playable feedback. Use with AppForge game packets.
---
# Game studio

For a complete design or product request, start with the [AppForge coordinator](../appforge/SKILL.md#required-on-every-invocation). With an `artDirection` packet, use only its current role instructions and output schema. Return the result to the coordinator. Familiar conventions may be the best fit. Use the [craft guide](../appforge/craft.md) for an optical issue or a predictable combination of effects. The procedures below support other assignments and saved journals.

For legacy component assignments use [independent component preparation](../aesthetic-studio/foundations/before-drawing.md) before any product rendering. Use fresh agents for source research, each component direction, each author and the blind reading. The component director writes the assignment for the author.

Use [game evidence](play-evidence.md) for the appropriate medium. Require [evidence for each decision](../aesthetic-studio/foundations/decisions.md) before handoff. Keep the evidence out of the blind jury.


Start with [finding the form](../aesthetic-studio/foundations/subject.md). Read the [render and repair checklist](../aesthetic-studio/foundations/craft-loop.md) before starting. Use its criteria on all modes, with the actual packet schema governing submitted fields.

For modeled subjects read only the three-dimensional section of [observed techniques](../aesthetic-studio/practice.md). Select a practice after looking at real games and physical materials. Distinguish objects by construction before adding decoration.


Use [progression](progression.md) for product scope, range, the release test and independent replay when the assignment includes gameArc or progressionKeys.

For explicit requests for several distinct finished products, follow [collection review](../aesthetic-studio/foundations/craft-loop.md#collection-review). Run craft-batch on the final renders in addition to the per-product tests.

## Design selection before any gameplay work
Use editable artwork only. Avoid image generation for all previews and components. For 3D games set dimensions to 3, verify Blender with doctor and read [Editable Blender previews](blender.md). Model a component plate, then render the proposed views from the actual scene. Include the .blend file and camera list with each option. For 2D use original vector sources or layered drawings. Keep reference captures separate.

Every game commission must feel like a real game, never a web page wrapping a canvas:
- Full-bleed viewport playfield (no website header, footer, marketing chrome, or explanatory text slabs around the stage).
- Lock `order.gameSpec` before assembly: `coreChoice` (two distinct tactical moves from the same start with opposing risks/costs), `feelLoop` (`input`, `anticipation`, `motion`, `contact`, `audio`, `settle`), `diegeticWorld` (state shown directly inside the world so `cleanPlay` is legible without HUD), `assetVariety` (multiple silhouette/material variants so repeating terrain, obstacles or pieces never look like cloned primitives), and `antiTriviality` (why doing nothing and spamming one input both fail, plus what escalates in a later stage).
- Supply `contact.png` (mid-action impact or near-miss moment) alongside `setup.png`, `screen.png`, `cleanPlay.png`, `mobile.png`, and `outcome.png`.

For a fresh game prepare independent static previews only. No level code or gameplay experiments before selection. Show the player what happens before, during and after a meaningful interaction. Supply contentViews.setup, contentViews.play and contentViews.outcome, both sizes, plus a readable toolkit of usable elements and states. Choose an appropriate setting, interaction and consequence for the genre. Clean play is the same drawing with any HUD layer removed. Sketch space and possible inputs as hypotheses. Label the work as concepts in chat. Wait for the user to choose. The maker instructions below apply only after selection in product scope. Existing engine trial records in old runs remain valid.

## Runtime
Use the host model, existing permissions and the coordinator's independent roles. Run doctor. For an existing project respect its engine. For new games check explicit constraints and installed engines. Try APPFORGE_GODOT, PATH, Applications and authorized project tool locations. Verify the executable with --version. For Godot 4 set APPFORGE_GODOT to its absolute executable path for trials. Identify missing SDKs separately from missing engines. Do not copy another game's code, assets or settings. Pass options game true, engine e.g. "Godot", mobile boolean. For a tool about games use game false. Record runtime engine with an engine:NAME capability and touch for mobile. An engine can export to web if requested. A graphics library, interactive web page or video alone cannot satisfy a game delivery. Keep missing required runners visible.

## Fieldwork before drawing
Use [game research](visual-portfolio.md) before drawing. Inspect two or three full works and explain their effect on the projection, material system, spatial layout or player decision. Record the likely default and the departure before authoring. Review game grammar and rights independently.

## Read the consequence

Look at a play frame and its consequence without labels. Track the body, carried object, contact points and environment. At arrival, a character still reaching for an absent object is evidence of a reused pose. If danger comes from the environment, check whether a state change is readable in that environment. Ask what could be left quiet. Preserve all information needed for a real choice, including the cost and recovery. Fit the density to that choice.

## Boards and review
For phones design the portrait composition first. Use mobile for the phone and screen for a wide tablet. Draw a second real moment on secondary. Include phone and tablet versions of the duel and outcome through editorial items. For landscape-only projects use a portrait study of reachability as well as native landscape evidence. Keep thumbs clear of characters, tells and score. Inspect safe areas and text at actual size. Verify each planned transfer on the rendered scenes. In gameArt give concrete rules, what you deleted and all visible labels. Reviewers inspect the mobile composition, silhouettes, gestures and readable state changes before decoration. Judge the full scene and the isolated elements. Check each label for a job. In jury gameFit supply a specific visual finding per field. Rework a shared template, disconnected assets or a mere change of hue.

## Native Godot experiment
For maker on Godot use this instead of the browser trial. Build a small self-contained study outside the full product. Use only original, verified local code. It runs with the host's privileges. Inspect any dependencies first. Run node ABSOLUTE_PLUGIN_ROOT/forge.js godot-trial DIR NEW_OUT. The trial folder contains study.gd, trial.json and optional local source files. No generated project metadata. The runner supplies a temporary project and captures actual frames in a graphical Godot 4 window. Use procedural content, system fonts or load files at runtime without editor imports. Do not use headless dummy rendering.

study.gd extends Control or Node3D. Implement prepare(index) for zero-based variants after _ready, _input(event) for InputEventScreenTouch with pressed true, and observe() returning a short string computed from actual state. Use get_viewport().get_visible_rect().size. Draw or render after changes. Supply exactly two different variant descriptions, 3–16 checkpoints with an expected state shared by both variants. First step observes, subsequent tap coordinates are fractions of the viewport. Example trial.json

```json
{"id":"turn-arc","variants":["preview path","destination only"],"steps":[{"id":"ready","expect":"ready"},{"id":"commit","tap":[0.3,0.75],"expect":"claimed"},{"id":"retry","tap":[0.8,0.75],"expect":"ready"}]}
```

For gestures, tap sets initial contact. Optionally add holdFrames (1–60 frames before movement or release) and drag (1–30 normalized [x,y] pairs, one per frame). Handle InputEventScreenDrag and release at the final position. Check a short miss, crossing a threshold and recovery. Synthetic frames do not establish human reaction time or gesture velocity.

Include failure, recovery and an outcome tied to actual play. Render both variants in portrait at 390×844 and 768×1024. The runner verifies state strings and changes of frame. Keep the entire output unchanged as trial. Inspect the PNGs and logs. These are synthetic touches, not physical measurements. For other engines test mechanics in the target runtime, keep the design lab comparative control study separate and never count it as delivery. For craft use the nonbrowser method with actual PNGs.

If a graphical trial times out with a partial sequence of PASS lines and no script error, check whether an obscured window stopped drawing. Retry in isolation. If necessary use RenderingServer.call_deferred("force_draw") from the study’s _process callback for the capture run only. Require a fresh complete run. Keep this workaround out of the shipped game.

## After explicit selection
Implement the selected game in its real engine. For Godot export the editable project with project.godot and a working main scene, resources, inputs, camera, animation, state, save/load, pause, recovery and restart. Prepare platform export presets without secrets. For Unity include ProjectSettings, Packages and Assets. Use product-engineering for evidence. In each engine report include engine, version, runnerLog and testSource as relative file paths for the latter two, actual sized PNGs, per-state width and input ("touch" for tested touch). Verify every journey inside the engine, including persistence across launches and preventing repeated reward redemption. Check device performance, interruption and lifecycle separately. Never represent simulated touches, editor captures or untested exports as a device run. Record absent signing, templates or hardware exactly.

## Gameplay first
Use play.md for the source index and frame test. Apply the playable test only after selection. For a fresh product, investigate mechanics and level design during research. After design selection try a simple engine blockout before detailed production art. The earlier atlas and identity stages explore materials, poses and real objects, without committing to menu layouts. Teach with a safe encounter, reveal a changed constraint, then test mastery under pressure. Test the changed encounter in the engine. Avoid staging a fake result. Reviewers observe without access to authors' explanations. Compare a HUD-free capture to the exact same moment with overlays. Preserve the literal gesture and verified cues through implementation. For a game about something other than combat or an existing game, adapt the decision and stakes to that game.

## Interface checks
In UI-enabled packets use the few exercises delivered to your role. For background and first-party sources use ui-lessons ROLE. Do not send the full catalogue to every agent. Research must include actual menu details on two assigned captures per inquiry, in addition to playable scenes. Study both the default and consequence of a selection. Where available, prefer a specific mechanism and an excluded feature to adjectives. In the compact packet keep the same reference IDs. The editor provides neutral goals. The author follows interface.md, a blind critic uses reading.md. Keep target rectangles, author answers and predicted values out of the reviewer packet. The toolkit and changed states are part of the design preview. No code or executable game tests before approval.

## Systems and levels
For packets with game.reading use [the English reading list](books.md). Inspect only the relevant entries from `reading-list systems` and `reading-list levels`. A table of contents can identify a subject. Limit claims to accessible material. Use English sources for research and project documentation. Keep user text, product localization and quoted evidence faithful. Reuse readings across roles. Before selection, express the prediction through static design. Only the chosen direction proceeds to a test. Keep actual results in play.systemResult and play.layoutResult, including counterexamples. A rule can govern turn order, available knowledge or movement without an economy. See [interface exercises](guide.md) for authoring and first reads.
