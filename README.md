# AppForge 1.14.1

<table>
  <tr>
    <td width="33%"><img src="docs/images/wissmy-water.jpg" alt="wissmy Water storefront"></td>
    <td width="33%"><img src="docs/images/anna-vetrova-coaching.jpg" alt="Anna Vetrova coaching website" title="Portrait by Vitaly Gariev on Unsplash"></td>
    <td width="33%"><img src="docs/images/stolno-plate-sets.jpg" alt="STOLNO ceramic plate catalogue"></td>
  </tr>
</table>

AppForge is a Codex plugin for designing, building and reviewing products from a brief. The model in the current conversation coordinates independent agents and uses the host's authorized tools. The plugin needs no separate language model, API key or personal preference profile. Node.js manages the journal, evidence, tests and exports.

## Fast Studio workflow & Modern Anti-Slop Craft (v1.14)

New web and app runs default to `"preview": "fast"`, cutting design-to-choice time by 3–5× while raising originality and visual craft:
- **4 lean pre-choice barriers instead of 6+**: `discover` (with distinct contemporary `worldSeeds` and compact `editorial` decisions) -> lean `research` (`categoryDefault` + `inferredImprovement`, no 6-screenshot scraping wall) -> parallel 1-pass `author-1..N` (4 crisp boards: `screen`, `mobile`, `secondary`, `toolkit` + `editable/` source, replacing separate `aesthetic` / `identity` / `maker` handoffs) -> blind Creative Director `jury`.
- **Zero infinite retry loops**: `jury` separates `blockingDefects` from non-blocking `refinements` (which forward straight to `build`), and automatic pre-choice repairs are capped at **1 round max**.
- **Direct build & 2-reviewer gate**: After `choose`, web/app runs go directly to `build` (skipping throwaway `maker`, `craft`, and `plan` labs) followed by 2 parallel reviewers (`art` + `technical`) and **immediate `complete`** on pass (no wasted `edit` turn).
- **Design review** compares desktop and mobile composition independently. Authors receive the same content and their own visual assignment. Source checks cover repeated logo lockups, ornamental heading stops and action arrows. Palette flags require visual review. The [studio guide](plugins/appforge/skills/aesthetic-studio/modern-craft.md) describes the checks. Run `node plugins/appforge/forge.js doctor` to identify a local build by version, directory and engine digest.
- **Backwards compatibility**: Games default to `"preview": "quick"` (preserving Blender/Godot/UI-reading trials), and `"preview": "quick"` or `"full"` remain supported when explicitly requested.

## What agents decide before design (legacy quick/full modes)

In 1.13 the research agent compares two states in each of three real products. A separate editor examines the captures, proposes missing improvements and identifies a test for each visual, functional and content decision. The choice response includes these proposals and links. Artists study different evidence and show the same core task. An independent reviewer checks the proposals against the resulting product.

Games also get a release plan sized against comparable titles. Test the menu, an early tactic, a counterexample, adaptation, recovery, mastery and return with real engine inputs. See [fieldwork](plugins/appforge/skills/fieldwork/products.md), [materials](plugins/appforge/skills/aesthetic-studio/material.md) and [game progression](plugins/appforge/skills/game-studio/progression.md). For a substantive expansion within an approved design set options to `{"scope":"edit","expand":true}`. This runs product comparison, independent proposals and release tests on the existing product. Existing journals and scoped repairs retain their original contracts.

## Get started

Select `$appforge` in a new chat. Describe the task in your own language. Project resources, technical documentation and research notes use English. Product copy follows the brief.

> $appforge Design a tool for comparing radio drama takes. Let the director hear the differences and save a list of passages to record again. Infer the remaining details.

By default, the coordinator presents two reviewed directions and waits for your choice before implementation. Open the local gallery to inspect each full-size image. Reply with “Choose B”, “Revise A with more space for photographs” or explicitly delegate the choice. Decisions stay within this project.

- For drawings only, request design without implementation. The design workflow ends at `design-ready` and uses `export-design`.
- For a local change, say what must remain intact. Edit mode preserves the direction and skips the competition.
- For a new game, compare static screens first. Only the selected direction advances to a playable study.

## Quick and full selection

Games use `"preview": "quick"` by default. Web and app runs can opt into this mode. The two artists keep separate references, editable model or component sheets, identity studies and alternative layouts. A fresh jury reviews usability and the underlying structure together. Mark, geometry, mobile layout and interaction comparisons stay active. Local corrections return to the affected author. Product experiments and release checks run after selection for the chosen concept. Set `"preview": "full"` to retain separate visual review and earlier non-game product experiments. Existing sessions keep their saved workflow.

See [Observed techniques](plugins/appforge/skills/aesthetic-studio/practice.md) for source studies in photography, typography, layout, form and materials. Use `search "blender stylized silhouette"` or `search "photography subject crop"` for a short list. For media-led apps, a photo study can require a real, authorized image and its source. A warm palette alone never blocks a layout.

## Editable previews

Use original models, vector drawings or layered files for every preliminary design. Image generation is excluded. Store the source files with each option. For a new 3D game AppForge requires [Blender scenes and camera lists](plugins/appforge/skills/game-studio/blender.md). Set `APPFORGE_BLENDER` to an absolute executable path when Blender is outside Applications or PATH. Set `dimensions` to 3 in the options file if the brief leaves the medium ambiguous.

To reproduce a camera set from a trusted local proposal, run the following command from the repository root with a new output directory.

```sh
node plugins/appforge/forge.js blender-preview A.blend A-views.json rerender-A
```

The renders describe a proposal. Engine work begins after selection.

## Books, techniques and evidence

- [Game systems, levels and interface design systems](plugins/appforge/skills/game-studio/books.md) contains nine books, seven supporting readings and a worked example. Each entry describes its access limits and an exercise.
- [Gameplay research](plugins/appforge/skills/game-studio/play.md) connects a design decision to an observable outcome.
- [23 interface exercises](plugins/appforge/skills/game-studio/guide.md) cover legibility, typography, interaction, motion and independent review. An agent gets two to four exercises for its role.
- [Source survey](docs/research.md), [requirements audit](docs/requirements.md) and [architecture](docs/architecture.md) document earlier studies and the limits of automated checks.

For games, each research direction uses actual screenshots from Steam, itch.io and a mobile store. The researcher connects a rule to a spatial decision using two readings. The artist illustrates setup, play, outcome, controls and changed states. A reviewer predicts a first touch and, where relevant, the price, balance and remainder. A mismatch sends the affected direction back for repair. Phone views come first on mobile.

After approval, the maker tests the selected prediction in the engine. A Godot trial compares two variants with synthetic input at phone and tablet sizes. It records misses, recovery and success. Delivery also requires the editable project and evidence from its runtime. Exports, signing and physical-device tests depend on local tools and hardware. See the [Game Studio protocol](plugins/appforge/skills/game-studio/SKILL.md).

## Design review

The [product editor](plugins/appforge/agents/editor.md) identifies missing evidence for real decisions. A consulting service might need a sample deliverable. A video tool might need an original clip and the exported edit. Label illustrative examples. Verify factual claims and usage rights.

Each [artist](plugins/appforge/skills/aesthetic-studio/SKILL.md) examines a work of art, an interface and product material. They draw a family of controls and states before composing screens. Authors test the same content in alternative layouts at two sizes. The [preview jury](plugins/appforge/agents/preview-jury.md) sees anonymous work without author explanations and can return a weak direction independently. Explicit `lockedRules` are reserved for a supplied specification.

For a browser build, the [finish reviewer](plugins/appforge/agents/finish.md) also inspects views without media and with simplified styles. Where the comparison is inconclusive, a [challenger](plugins/appforge/agents/challenge.md) can draw an alternative while the previous build remains intact. See [visual review](docs/architecture.md#visual-review).

## Installation

Use Codex with plugin and subagent support, Node.js 20+ and Chrome or Chromium. Set `APPFORGE_CHROME` for a custom browser path and `APPFORGE_GODOT` for the Godot 4 executable. External tools such as Figma and Blender depend on the session. AppForge does not install them.

Extract AppForge-1.14.1.zip into a permanent directory. From the parent of the extracted forge-studio directory run

```sh
codex plugin marketplace add "$PWD/forge-studio"
codex plugin add appforge@forge-studio
```

Keep the registered directory in place. Use a fresh project for new protocol features. Existing runs retain their paths and workflow flags.

## Development

```sh
npm ci
npm test
npm run package
node plugins/appforge/forge.js doctor
node plugins/appforge/forge.js reading-list books
node plugins/appforge/forge.js reading-list systems
node plugins/appforge/forge.js reading-list levels
node plugins/appforge/forge.js reading-list interface
node plugins/appforge/forge.js ui-lessons critic
node plugins/appforge/forge.js search "rhythm touch"
```

The marketplace builds into `dist/forge-studio`. It includes the plugin, skills, English resources, verified component and runtime dependencies. The repository keeps historical products and original test captures separately under `evidence/`. The immutable records can contain localized product content. They are excluded from the plugin.

Use `pack RUN NEW_DIR` to prepare all pending tasks in one pass. Each agent reads its own compact task and uses the full packet for details. Use `ui-audit RUN NEW_DIR` for an independent retrospective at game choice. See the [command and evidence guide](docs/architecture.md) for validation, revisions, test plans and benchmarks.
