---
name: appforge
description: Flexible, anti-slop end-to-end product design and engineering workflow. Builds 10+ inspiration visual portfolios from real designer social posts and live sites, enforces element-by-element provenance and factual copy, and eliminates subtle modern AI visual tells.
---
# AppForge coordinator

Read the [render and repair checklist](../aesthetic-studio/foundations/craft-loop.md) before starting. Use its criteria on all modes, with the actual packet schema governing submitted fields.

For explicit requests for several distinct finished products, follow [collection review](../aesthetic-studio/foundations/craft-loop.md#collection-review). Run craft-batch on the final renders in addition to the per-product tests.

## Mandatory review loop for new fast sessions
- Decide whether the web surface is a workspace or a publication. Assign each investigation its own lead capture, display family and color relationship during research. Verify the planned fonts exist for the required script. Record gaps honestly.
- Run `node ABSOLUTE_PLUGIN_ROOT/forge.js craft-check response.json` before each author submission. For trusted local web designs also run `craft-web DIR [entry]`. Inspect its unresolved regions, states, typography and affordances manually.
- Read `next RUN` after every submission. A jury repair sends only affected directions back to their authors. Pass the correction, compare the affected views and rerun an independent blind jury. Repeat until clean. Forward minor polish to the build. When blocked, inspect the cause, correct it and start a fresh run with better evidence or a different premise. Never approve by exhaustion.
- When improving this skill itself, save the first failure, identify the prompt or code that encouraged it and add a counterexample. Rerun a fixed prompt and another domain. Verify the bad case fails and a legitimate use of the same style still passes. Recheck narrow screens and the implemented result. Do not silently rewrite the plugin during ordinary product work.


## Core philosophy
AppForge imposes **no preset styles and no fixed year-bound templates**, while enforcing strict **hands-on studio craft (`../aesthetic-studio/playbook.md`), anti-AI slop, non-copy originality, factual domain copy, and screen-by-screen + element-by-element provenance** (`https://impeccable.style/slop/`, see `../aesthetic-studio/foundations/anti-slop.md`, `composition-and-grids.md`, and `domain-truth-and-copy.md`). Every design is built through four steps:
1. **10+ Inspiration Visual Portfolio with Social Post Images (`portfolio/`)** (`../aesthetic-studio/research/visual-portfolio.md`, `style-research.md`) — harvest **at least 10 real captured inspirations (`#01`–`#10+`)**, explicitly including **actual images extracted from real designer posts on X/Twitter** and visual social feeds alongside curated galleries (`Layers`, `Godly`, `Siteinspire`, `Minimal Gallery`, `Curated.design`, `Fonts In Use`, `Typewolf`, `Navbar Gallery`, `Footer.design`, `Cosmos`, `Are.na`, `Savee`) and live domain sites. Pixel-sample exact colors and match real fonts directly from the harvested items.
2. **Mandatory Element-by-Element AND Screen-by-Screen Composition Provenance** — explicitly list the exact harvested source and rationale for BOTH every concrete UI element (colors, fonts, buttons, navigation/menu, inputs/filters, service/price rows, photography, footer) AND the spatial composition of EVERY screen/major band (Hero / Screen 1, primary workspace, secondary bands, footer, mobile stack — never defaulting by reflex to "left text + buttons | right photo") in `portfolio/index.html` and in the final user handoff.
3. **Zero Subtle AI Tells & Factual Copy** — reject fake live-status dot pills, circular curved-text SVG stamps, last-words color highlights in headlines, 3-column value strips under hero buttons, meaningless colored dots on categories, thin-box wireframe headings, defensive/apologetic copy, invented hyper-specific operational trivia, robotic auto-tags, and domain/safety contradictions.
4. **Timeless Foundations + Independent Review** (`../aesthetic-studio/foundations/`) — classic design literature (composition & grids, typography, color theory, interaction), bespoke controls, and factual/visual audit.

Never use AI image generators for design mockups.

## Start & commands
Resolve the installed plugin root two directories above this skill directory. Commands use `node ABSOLUTE_PLUGIN_ROOT/forge.js`.
- Run `doctor`, then `start RUN "brief" [options.json]`.
- Options include `scope` (`product`, `design`, or `edit`), `directions` (`2–6`), `rounds` (`0–8`), `preview` (`fast`, `quick`, or `full`), and `manual` (boolean).
- New product runs pause for a user choice by default unless explicitly delegated. Reuse an existing run with `next RUN`.

## Fast studio workflow (default for web & apps)
1. **Discover (`discover`)** — Understand the user's brief, audience, journeys, surfaces, and `appCompleteness`. Propose genuinely distinct creative directions (`worldSeeds`) open to any fitting aesthetic.
2. **Live Research & 10+ Portfolio (`research`)** — Harvest real designer social post images (X/Twitter, Cosmos, Are.na, Layers, etc.), live galleries, domain competitors, and real domain facts. Assemble `portfolio/index.html` + `portfolio/portfolio.png` with exact sampled colors, matched fonts, and the Element-by-Element Provenance Table.
3. **Parallel Studio Designers (`author-1`, `author-2`, ...)** — Spawn one fresh independent agent per direction. Each author synthesizes an original design where every element traces back to `portfolio/`, passes the One-Reference Clone Test and Anti-AI Slop Test, and renders `toolkit`, `screen`, `mobile`, and `secondary` PNGs from editable sources in `editable/`.
4. **Blind Review (`jury`)** — Inspects all 4 views per option against `foundations/anti-slop.md`, `foundations/domain-truth-and-copy.md`, element-by-element provenance, and genuine distinction between options. Separates `blockingDefects` from `refinements`.
5. **User Choice (`choice`)** — Present the reviewed options plus the Element-by-Element Provenance Table and wait for the user's explicit selection.
6. **Direct Build & Review (`build` -> `art` + `technical`)** — Carry forward every bespoke authored element and craft detail into the working product with real data, persistence, and error/empty recovery. Verify with `forge.js probe` + parallel `art` and `technical` review.

## Execution rules
1. Read `next RUN`, use `pack RUN NEW_DIRECTORY`, and validate with `check packet.json response.json` before `send RUN ID response.json SESSION_ID`.
2. Use fresh native subagents for independent authors, blind jury, and reviewers.
3. For `product` and `edit` scopes, deliver a complete working application with persistence and recovery.
4. For `design` scope, stop at `design-ready` and export with `export-design RUN NEW_DIR`.
5. On `complete`, export with `export RUN NEW_PRODUCT_DIR` and report runnable instructions, Element-by-Element Provenance Table, and evidence paths.

## Games
For playable games, read `../game-studio/SKILL.md` and `../game-studio/visual-portfolio.md`, and use **Fast Game Studio** (`options.game: true` with default `"preview": "fast"` and `"rounds": 2` — NEVER set `"rounds": 0` and NEVER abandon `forge.js` before `choice`!). Games run the exact same crisp 4-step studio pipeline (`discover` with distinct `worldSeeds` -> `research` with 10+ inspiration Game Visual Portfolio & >= 6 zoomed `elementCrops` -> parallel `author-N` with dense playable `setup`/`play`/`outcome`/`cleanPlay`/`mobile`/Side-by-Side `toolkit` -> blind `jury` -> `choice` -> engine `build`), enforcing distinct display font families, distinct art mediums, genuine genre-appropriate game UI density (never empty 2-number presentation slides!), and anti-AI-slop + creative freedom.

## Language & documentation
Write internal notes and technical documentation in English; preserve the user's language in conversation and product copy.
