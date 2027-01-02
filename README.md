# AppForge 3.11.0

AppForge is a Codex plugin for designing and building a website, app or game from a brief. Type `$appforge` and describe the product in your own language. Attach any existing identity files or examples and say what you want to keep. The coordinator presents a private visual portfolio, a product map and three editable brand boards together. **Production waits for your choice.**

```text
$appforge Build a website for a risograph studio. Let visitors pick two inks, compare their overlap and download the print brief. The attached images show the level of detail I want in the brand boards.
```

Select a letter in the chat or describe a change. A separate approval of the key screen is optional. Ask for boards only to stop at the choice, or for design only to stop after the kit and working key screen.

A familiar, well-resolved product can be the right answer. AppForge compares the same task in two real products and checks the proposed experience against both at the board, key screen and release stages. A hard-to-read name, a lost selection or a weaker comparison needs correction. There is no score for novelty. See [Familiarity, authorship and finish](plugins/appforge/skills/appforge/craft.md).

## What happens in a commission

1. A product editor identifies the audience, outcomes, constraints and open assumptions. The map accounts for every requested section, screen, important state and playable level. Each journey includes success, recovery and whether the person needs to act or can simply read. The editor records the primary journey, the visitor's first question and the purpose of the opening page. Introducing an offer, searching a catalogue and doing a lesson call for different screens.
2. A researcher inspects real work by other makers. The default set is six examples drawn from comparable products, different adjacent disciplines and two creator communities. Each has a local frame, credit, source link, observed detail, potential use and limit. A current trend requires independent dated evidence. A broader aesthetic or a forecast is labelled separately. Two direct products supply an opening and a consequential inside view each. Before design, the researcher can extend the original inventory with justified journeys and screens. One cited collection shows a technique across at least two works or frames. Its close-ups, original post and test decision are included even when the approach was set aside. Study the layout and interface colours of the same kind of working product. Separate them from colours in the photography. Preserve a specified identity. When fit, material or process informs the choice, use real photographs from the first proposal.
3. The three default proposals range from familiar to experimental. A uses the best established patterns. B tests a specific change to the experience. C tests an expressive composition, original graphic treatment or interaction. The offer and evidence stay comparable. Independent designers explore meaningful tradeoffs. They can share a proven structure or a typeset name. Each makes a finished application, a second sheet showing use at another scale, and separate lettering and reproduction trials. No drawing notes or swatch keys go over the work. The curator first reads a small mark in isolation, then sees the opening and the changed state before learning the rationale. Compare composition, density, typography, photographs and the way links look beside the real products at the same scale. The review tests spacing and letterforms at working size and the result of removing a predictable group of decorative devices. A linked photo or title may be all that a visitor needs. A repeated button-shaped invitation to the same destination can send an otherwise working design back for repair. Interchangeable proposals, invented steps and weak material evidence go back for a focused correction.
4. You receive a portable comparison. When the screenshots match in size, you can first look at real sites and proposals in random order and reveal the sources afterwards. The same order carries over to the phone view when available. For public sites try the first decision and scroll to two supporting topics drawn from the actual competition. The review includes real captures on a desktop, a short laptop and a phone. Inspect full-size art, switch between states, trace the origins of each decision and compare the tradeoffs. Choose a direction or request changes. Production uses only the approved identity.
5. The team builds a working kit, composes and critiques a key screen, then implements the full inventory. Each planned destination must have runtime evidence. Verify continuity across screens, avoid centring the whole task in a succession of dialogs and replay deliberate motion with reduced motion enabled. Two independent reviewers examine art direction and functionality, including a return or recovery path. The delivery separates the working product from the editable identity, references and evidence.

The workflow uses editable design tools, original vector drawing, typography, authorised photography and real 3D geometry. Generative image tools are excluded. If an essential visual or runtime is unavailable the team reports the visible limitation, attempted approach and specific tool, asset or permission needed. Measurements and file checks support professional judgement. They cannot establish artistic quality, rights or provenance on their own.

For a requested count use `directions` from 2 to 6. Use `singleView:true` only for an explicitly limited web view. The extra scroll evidence applies to introductions, catalogues and product pages. Games, reading and workspaces follow their actual tasks. Existing journals retain their original scope.

## Sources and finishing

The [source guide](plugins/appforge/skills/appforge/sources.md) connects decisions to real flows, lettering, subject matter, icon sets and available tools. Paid accounts are optional. Inspect the work behind the link and respect the licence for each asset. Reuse one search across all three proposals.

- `font-search` includes ordinary faces by default. An exact available name comes first. `--niche` is optional. [Compare actual type](plugins/appforge/skills/aesthetic-studio/foundations/typography-sourcing.md) using `type-study STUDY.json NEW_DIR` on local files. It checks the glyphs in the supplied text.
- `icon-fetch tabler search,x NEW_DIR` or `icon-fetch phosphor magnifying-glass,x NEW_DIR` downloads selected SVGs with their MIT licence. Compare at the control's working size. Use the actual product vocabulary.
- [Inspect the implemented product twice](plugins/appforge/skills/appforge/polish.md). Run `polish product index.html initial`, inspect, correct and run `polish product index.html final initial`. Each name is a private folder next to the product. The second report includes the engineering checks and an eight-width comparison. The journey evidence covers other states.

Use `node "$FORGE"` before these commands with FORGE set to the absolute path of the plugin's forge.js.

## Editing an existing design

Point the coordinator to the actual work and state what should survive. It inspects the rendered work and the task someone is trying to complete. In the [editing review](plugins/appforge/skills/appforge/review.md) the designer removes invented steps, checks what the words add, examines the real subject and retries difficult states. The test for an inspection button is whether a better crop or the next view in normal reading order already supplies the detail. Keep genuine controls, clear inline links, keyboard focus and the user's specified conventions. The checks flag concrete issues for correction. They do not predict authorship.

The [field guide](plugins/appforge/skills/appforge/diagnostics.md) contains 66 checks in 11 sections. On a correction the worker receives at most one relevant section. The ordinary path skips the long checklist. A curator compares each direction's opening, specific subject or gesture and actual consequence. Only the chosen direction determines how to test the illustrated journey.

Register separately credited photographs with [productMedia](plugins/appforge/skills/appforge/review.md#photographs). Distinguish client originals, cleared publishable material and private study images. Record what each frame actually shows. Use real photos for a documentary claim. The edited product must replace a study and resolve provisional copy before release.

## Install from source

Use a host with independent worker sessions, Node.js 20 or later and Chrome or Chromium. Visual research requires access to actual work. Native releases require the target engine.

```sh
git clone https://github.com/dkkdark/AppForge.git
cd AppForge
npm ci
npm run package
codex plugin marketplace add "$PWD/dist/forge-studio"
codex plugin add appforge@forge-studio
node "$PWD/plugins/appforge/forge.js" doctor --brief 3.11.0
```

A packaged marketplace already includes runtime dependencies. Register its extracted `forge-studio` directory with `codex plugin marketplace add` and install `appforge@forge-studio`. Start a fresh conversation to load the updated skills.

## Working with the coordinator

[Coordinator](plugins/appforge/skills/appforge/SKILL.md) · [Research](plugins/appforge/agents/directed/research.md) · [Drawing](plugins/appforge/agents/directed/brand.md) · [Browser capture](plugins/appforge/agents/sheet-render.md) · [Figma transfer](plugins/appforge/skills/appforge/figma.md) · [Runtime evidence](plugins/appforge/agents/release-proof.md)

The CLI stores a private run. The host supplies the designers, exposed tools and actual user decision. Use `next RUN` to resume. Keep the journal, worker folders, review and release in separate locations. When intentionally working from the source checkout, set `FORGE="$PWD/plugins/appforge/forge.js"`. In a plugin session use the executable beside the loaded skill. The doctor identifies different project copies without switching to them.

| Command after `node "$FORGE"` | Purpose |
| --- | --- |
| `doctor --brief 3.11.0` | Check the version, active path, browser, tools and any conflicting project checkout |
| `start RUN "brief" [options.json]` | Begin the commission |
| `sheet-render editable index.html capture --sample` | Measure the board and inspect a trusted local sample in editable/demo.html on desktop and phone |
| `add-media RUN PHOTOS.json` | Add an array of new photo records between assignments |
| `type-study STUDY.json NEW_DIR` | Compare licensed faces on the same strings and check rendered glyph providers |
| `icon-fetch FAMILY NAMES NEW_DIR [WEIGHT]` | Fetch selected Tabler or Phosphor SVGs and the release notice |
| `polish PROJECT ENTRY NEW_DIR [PREVIOUS_DIR]` | Capture private browser proofs and compare two passes at eight widths |
| `visual-review PROJECT [entry.html] ["brief"]` | Inspect an offline browser project for disposable interface copy and visual devices |
| `pack RUN NEW_DIR` | Prepare one batch of independent tasks |
| `assign RUN ID SESSION_ID` | Record an actual worker |
| `check PACKET/packet.json OUTPUT/response.json` | Preflight the response |
| `send RUN ID OUTPUT/response.json SESSION_ID` | Admit the work and advance |
| `review-copy RUN NEW_DIR` | Save the private comparison, portfolio, editable sources and map |
| `figma-board RUN A OUTPUT.html [uses]` | Prepare an offline transfer of a finished HTML application or its usage sheet |
| `revise RUN A "feedback"` | Redraw A while keeping the other work |
| `revise RUN A "change the palette" --research` | Revisit the evidence for A, then redraw only A |
| `choose RUN B` | Record the user's selection of B |
| `retry RUN "what changed"` | Resume a blocked correction with a new remedy. For restored release access, add `--rebuild` if the product must change |
| `workflow RUN` | Audit pending jobs, evidence and approvals |
| `export RUN NEW_PRODUCT_DIR` | Deliver the product and a separate `.review` directory |

Use `brandReferences` for absolute local PNG, JPEG or WebP paths. Set `referenceMode` to `structure` for examples of a board’s scope or finish, `inspiration` for influences, or `identity` for a prescribed system. Set `markFile` to an existing logo file to preserve it byte for byte. Use `game`, `engine`, `mobile`, `dimensions` and `levelCount` when the brief specifies them. Use `screenApproval:true` if a second review is requested. Use `scope:"design"` with `export-design` to deliver only the reviewed design. Existing journals and explicit older preview modes retain their contracts.

Run `npm test` to verify the workflow. [Architecture and tests](docs/architecture.md) · [MIT License](LICENSE)
