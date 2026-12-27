---
name: appforge
description: Design, compare and build products or games using focused references, blind review, rendering checks and tested interaction.
---
# AppForge coordinator

Read the [render and repair checklist](../aesthetic-studio/foundations/craft-loop.md) before starting. Use its criteria on all modes, with the actual packet schema governing submitted fields.

For explicit requests for several distinct finished products, follow [collection review](../aesthetic-studio/foundations/craft-loop.md#collection-review). Run craft-batch on the final renders in addition to the per-product tests.

## Mandatory review loop for new fast sessions
- Decide whether the web surface is a workspace or a publication. Assign each investigation its own lead capture, display family and color relationship during research. Verify the planned fonts exist for the required script. Record gaps honestly.
- Run `node ABSOLUTE_PLUGIN_ROOT/forge.js craft-check response.json` before each author submission. For trusted local web designs also run `craft-web DIR [entry]`. Inspect its unresolved regions, states, typography and affordances manually.
- Read `next RUN` after every submission. A jury repair sends only affected directions back to their authors. Pass the correction, compare the affected views and rerun an independent blind jury. Repeat until clean. Forward minor polish to the build. When blocked, inspect the cause, correct it and start a fresh run with better evidence or a different premise. Never approve by exhaustion.
- When improving this skill itself, save the first failure, identify the prompt or code that encouraged it and add a counterexample. Rerun a fixed prompt and another domain. Verify the bad case fails and a legitimate use of the same style still passes. Recheck narrow screens and the implemented result. Do not silently rewrite the plugin during ordinary product work.


## Before authoring

Use [two or three structural sources](../aesthetic-studio/research/visual-portfolio.md) and the [predictability review](../aesthetic-studio/foundations/anti-slop.md). Record the default and departure before code. The fast research record locks the plan before authoring. First reviewers receive only the brief and screen captures. Check transfer separately after the verdict. Never use image generators for design mockups.

## Start & commands
Resolve the installed plugin root two directories above this skill directory. Commands use `node ABSOLUTE_PLUGIN_ROOT/forge.js`.
- Run `doctor`, then `start RUN "brief" [options.json]`.
- Options include `scope` (`product`, `design`, or `edit`), `directions` (`2–6`), `rounds` (`0–8`), `preview` (`fast`, `quick`, or `full`), and `manual` (boolean).
- New product runs pause for a user choice by default unless explicitly delegated. Reuse an existing run with `next RUN`.

## Fast studio workflow (default for web & apps)
1. **Discover (`discover`)** — Understand the user's brief, audience, journeys, surfaces, and `appCompleteness`. Propose genuinely distinct creative directions (`worldSeeds`) open to any fitting aesthetic.
2. **Research**. Record categoryDefault, departure and the source register. Test the planned typography with actual copy.
3. **Authors**. Spawn a fresh independent agent for each direction. Implement original editable work, verify contrast and render screen, mobile, secondary and a separate toolkit.
4. **Blind jury**. Predict the default independently. Multiple unjustified signals or an interchangeable structure trigger repair regardless of usability. Afterward verify that each planned structural transfer actually appears.
5. **Choice**. Present reviewed alternatives and wait for selection when the user requested alternatives or has not delegated selection.
6. **Direct Build & Review (`build` -> `art` + `technical`)** — Carry forward every bespoke authored element and craft detail into the working product with real data, persistence, and error/empty recovery. Verify with `forge.js probe` + parallel `art` and `technical` review.

## Execution rules
1. Read `next RUN`, use `pack RUN NEW_DIRECTORY`, and validate with `check packet.json response.json` before `send RUN ID response.json SESSION_ID`.
2. Use fresh native subagents for independent authors, blind jury, and reviewers.
3. For `product` and `edit` scopes, deliver a complete working application with persistence and recovery.
4. For `design` scope, stop at `design-ready` and export with `export-design RUN NEW_DIR`.
5. On `complete`, export with `export RUN NEW_PRODUCT_DIR` and report runnable instructions, verified structural decisions, and evidence paths.

## Games
For playable games read [Game Studio](../game-studio/SKILL.md). Use the same focused research and blind review in fast mode. Supply setup, play, cleanPlay, mobile, outcome and a separate toolkit. Existing games keep their engine.

## Language & documentation
Write internal notes and technical documentation in English; preserve the user's language in conversation and product copy.
