# AppForge architecture and verification

## Active workflow in 3.11

The [coordinator](../plugins/appforge/skills/appforge/SKILL.md) owns one private journal and real worker identities. Fresh staged commissions use `artDirection:6` inside `appforge/3`. Version 3.10 retains `artDirection:5`, its assigned count and its original research and visit requirements. Versions 3.7 to 3.9 retain `artDirection:4` without mandatory second states or scope extensions. Version 3.6 runs retain `artDirection:3` with the former baseline, comparison and rendering contracts. Version 3.5 records retain `artDirection:2`, their working packet schemas and archived guides. Version 3.4 journals retain `artDirection:1`, including their saved guides and two-panel contracts. Missing flags keep the earlier role schemas, sampling rules and approvals. A small edit of an existing product does not restart discovery. The workflow below takes precedence for new commissions. The rest of this document describes earlier implementations.

| Phase | Durable record | Decision |
| --- | --- | --- |
| Product editor | Product description, assumptions, unknowns, visual evidence, inventory and journeys | Check the brief against every entry and the requested level count |
| Researcher | Offline portfolio, shortlist, signal, source crops, typography and colour measurements | Confirm two visible, testable comparisons on the primary task and evidence from three fields of enquiry |
| Designers in parallel | Editable application, typeset name or mark, licences, usage sheet, trials and change of state | Require source attribution, transformation and actual output at two scales |
| Curator | Small mark, opening, comparison, material and removal tests, corrections and recommendation | Return only the work that needs repair, then wait for the user |
| System designer, composer and critic | Selected kit, key screen, changed state, phone view and design notes | Check fidelity and engineering, optionally wait for the requested second approval |
| Engineer | Versioned product, run instructions, limitations and evidence gallery | Match every destination and each journey’s success and recovery to the actual build |
| Art and runtime reviewers in parallel | Inspected IDs, independent challenge, findings and requested corrections | Accept together, send a concrete revision or report an external blocker |

`lib/commission.js` validates scope and source relationships. After discovery, each competitor's inside view records an action, consequence, transferable decision, exclusions and destination IDs. The research extension can append journeys and destinations only once. Link every addition to a peer view or a further inspected direct product. The revised map drives design and release. A visual restudy preserves the approved scope. The trial links a creator post to one destination, independently of the interaction source and palette. Browser builds record a response on a planned screen. A motion response requires visible input evidence and frame samples on desktop and phone, with and without reduced motion. Reading can stay static. A sequence of central dialogs carrying the main task needs repair unless expressly requested.

`lib/direction-task.js` supplies concise role instructions from `agents/directed`. A separate look.json lets reviewers open the work without reading suggestions first. For matching opening captures, pack also shuffles same-size openings into mixedOpenings. It preserves the top of each page, actual pixel scale and visible brand, and omits the evaluator's labels. A researcher can also supply an optional peerTests[].phone PNG at 390 × 844. For a complete mobile set the reviewer sees mixedPhones in the same order. Only matching sizes qualify, independently on each device. The private review-copy export uses lib/opening-views.js to produce a fresh shuffle with on-demand names. Source URLs and original images remain in the portfolio. None of these comparisons travel with the published product. The host still controls what each worker actually sees. The coordinator can continue an existing researcher, selected designer or engineer within the same assignment. The author of a competing proposal cannot cross into another direction, and reviewers always require independent sessions. Both release reviewers work from the same build and evidence and perform their own challenges.

The editor identifies the visitor's first question and classifies the entry as introduction, catalogue, detail, reading, workspace or play. Two direct comparisons must represent that same stage. `needsOpening` covers new public visits, introductions and photographic catalogues or details in earlier runs. These use an assigned peer for composition. Interface colour for introductions, catalogues and detail pages always draws on comparable product interfaces, including non-photographic work, unless a binding identity determines the palette. The researcher and curator verify the actual category, item, colour and context. Software checks the source ids and stage. The editor records documentary, authored or open visual evidence. Each designer receives the brief, constraints, relevant inventory, assumptions, unknowns and a specific journey. The portfolio covers comparable work, adjacent fields and creator communities. Assign two to five genuinely relevant leads per study. A forecast stays labelled. Do not select an uninformative crop just to represent each category in each decision. Keep source frames and photographs intended for use in separate stores. The compact task points to the original packet for any photo terms needed at admission.

Three parallel studies normally explore familiar conventions, a controlled experiment and a bolder treatment. A requested count of two still works. Each sees the same offer and facts in `extension.shared`. One research pass supplies `signal.collection`, a credited visual series in an adjacent or creator post. Two separate readable crops, the original and the transfer decision travel together. The original source frames stay available even when the approach was declined.

For public websites each `peerTests[].beyond` links a lower capture, observation, visitor question and concrete answer to a distinct target in the completed inventory. The map includes a secondary goal. A focused `singleView:true` order, reading, workspaces and play keep their own boundaries. For targeted restudies the original inventory survives. `baseline.sections` carries the two accepted targets to design and review. For HTML samples the browser scrolls actual `data-visit` regions into view and rejects hidden, label-only and duplicated answers. The private gallery links separate laptop and phone captures to the reviewed work. The curator reports what was present at each destination. Neither pixel measurements nor string matches can establish editorial relevance.

`lib/sheet-render.js` uses offline Chromium and actual glyph providers to record the application (`data-sheet`), its other states and sizes (`data-uses`) and construction work (`data-trials`). Each measured crop has a panel owner. A receipt binds all exports to their editable tree. Native work has individual exports, a visible transcript and listed photos for direct inspection. The state record can preserve an unaffected hero during a correction to another panel. Two proposals can share the natural opening. An identical image or a decorative reskin still requires a substantive revision.

For these HTML samples, pass `--sample` to `sheet-render` on trusted local work. The separate `lib/entry-sample.js` capture runs the private demo offline with fresh desktop, touch and short laptop contexts (1440 × 900, 390 × 844 and 1280 × 720). It checks the opening and representative hover states. Credited documentary photography must be visible on the main board and in all three viewports. The curator still checks the subject and framing, acts on the controls and verifies return. Submission reads the receipt and never executes the sample. The screen and release retain this opening evidence requirement when documentary photographs establish the offer.

`lib/task-comparison.js` binds the two independent source ids to actual judgements on each proposal, the working screen and release art review. For each peer the research packet records layout, navigation and the frequency of filled and outlined route labels. Reviewers describe a visible difference separately from task completion. Compare the chosen composition source with the board, live route, key screen and release. A repeated boxed label duplicating a linked subject on a public product page can block approval when the corresponding peer uses none and the client did not request one. An isolated action, a meaningful data label or a keyboard focus indicator has a different role. A failed or unverified test needs repair before acceptance. A screen with a residual parity gap must be revised. A source excerpt or a duplicate verdict sentence cannot substitute for observing the work. Look for useful shared conventions before calling similar framing a reskin. These rules check continuity of the evidence. The reviewer determines its adequacy.

`lib/type-study.js` compares real local files at a common measure and inspects Chromium glyph providers for the supplied copy. `lib/icon-fetch.js` retrieves selected static SVGs and pinned licence notices. The per-asset credit tracks the original URL and licence through the kit, screen and release. Neither tool prescribes a font or icon family.

`lib/polish.js` uses the existing offline browser checks to capture the opening viewport at eight widths, including mobile, tablet and wide desktop. The reviewer sees both passes at identical dimensions. At release the engineering report must match the shipped tree. The verifier checks image digests, dimensions and the pass pair, rebuilds a private gallery from the checked images and leaves both sets out of the product. An unchanged frame is allowed. Check changed and recovery views through the separate runtime evidence. Native games use target engine captures and replay.

The optional `mark: null` indicates a visible typeset name. HTML receipts include its text. A required supplied asset still needs a byte match. A readable neutral ink can supplement an open palette where normal text contrast with a working colour reaches 4.5 to 1. Required identities stay fixed. Always check actual rendered colour pairs.

`lib/design-review.js` examines visible words, generated CSS content, repeated devices, vector clues and redundant controls. It measures the visible effect of eligible photos with a second capture. The check is conservative for layered backgrounds and compares up to five large candidates. Use an ordinary image layer for a documentary subject. A native export, outlined letters or a path that resembles an arrow still need visual judgement. The host can run `visual-review` on an existing browser project. A focus ring or a link in running text serves a different purpose from a decorative underline in a menu. An explicit ban also applies to current navigation and inline links. Use another visible cue and keep keyboard focus. Inspect isolated strokes when requested and repeated high-level rules by default. Genuine data rows are a separate case.

`lib/surface-craft.js` supplies compact, advisory evidence from the rendered layout. It locates such details as the angle of a framed image, oversized background numbering, repeated headings, split title weight and colour, artistically ambiguous SVG gaps, short last lines and the estimated centre of ink in simple controls. Browser measurements are deliberately limited. See the [editing guide](../plugins/appforge/skills/appforge/craft.md) for native review, typography, genre and interaction.

`lib/design-pressure.js` selects short challenges by stage and user goal. Repairs can use one relevant section of the [field guide](../plugins/appforge/skills/appforge/diagnostics.md). A first-look packet exposes only the work. The curator then checks the specific focus of each direction, private captions against isolated crops, material, typography, copy, structure, gesture and consequence. A system that relies on its explanation or swaps only colour goes back. Use targeted changes, including only a state or trial when appropriate. Keep the comparison sheets separate from the private technical evidence. Only an explicit user choice unlocks implementation.

The editor records a mode per journey. After the blind reading the curator checks the focal goal against the proposed implementation. Selection applies this mode only to the illustrated journey. Other goals, their expected outcomes and the inventory stay fixed. A continuous reading flow can use scrolling and a return to the same place. Bookings, edits and other transactions still need an input. Games always require actions. When the client reopens a direction the initial plan applies again.

`lib/material.js` and `lib/artwork.js` check photo declarations, transferred files and licences. New originals can join between batches. A cleared photo does not establish a true claim about the person or product in it. Previously declared study files cannot be promoted by renaming or relabelling them. Inspect transformed assets and provisional copy during review as byte comparisons cannot prove their origin.

`lib/release-proof.js` cross-checks browser plans, visible results and archived frames or an engine runner, log, assertions and frames. `lib/directed-release.js` binds diagnostics to the entry and source digest. A successful local test makes no claim about a deployment, an unavailable service or an untested device. The coordinator exports the private map, visual portfolio, identity and evidence separately from the launchable files.

The executable regression cases are in `tests/editorial-review.test.js`, `tests/production-direction.test.js`, `tests/directed-workflow.test.js`, `tests/sheet-render.test.js` and `tests/release-proof.test.js`. They use synthetic inputs, test-only choices and locally installed fonts. The archived contract is exercised separately in `tests/staged-workflow.test.js`. Set `APPFORGE_TEST_BLENDER=1` and `APPFORGE_GODOT` to the Godot executable to include the optional real tool checks.

## Historical fast studio pipeline in 1.14

In 1.14 web and game sessions used fast previews by default. Existing journals retain their packet contracts. The [checklist](../plugins/appforge/skills/aesthetic-studio/foundations/craft-loop.md) explains the visual inspection and its limits.

1. Discovery separates task workspaces from publications. Research assigns distinct lead sources, color relationships and localized display families before independent authors draw. Sampled colors must occur in their cited PNG. `sample` returns the nearest observed pixel to each cluster centroid.
2. Authors submit four web views or six game views. `craft-check response.json` verifies declared pairs and their presence in screenshot regions. `craft-web DIR [entry]` opens trusted local web code offline in Chromium at 320, 390, 768 and 1440 CSS pixels. It reports possible text contrast issues, small targets, tiny text and unresolved composites. Investigate these even when the mechanical run passes. Keep `probe` for interactive assertions and versioned trial receipts.
3. New fast sessions record `CRAFT_CHECK.json` and `CRAFT_REVIEW.json` in the journal. A blind jury reviews each axis, checks the sources and resolves similarities. The coordinator redelivers affected slots with their prior views. A fresh jury gets reshuffled labels. Repairs can repeat up to `rounds` times independently of implementation revisions. Exhaustion with an unresolved defect blocks delivery. Refinements accompany the chosen build.
4. Design scope ends with the reviewed selection. Product scope proceeds to build and independent technical and art reviews. `inspect-board` reports limited visual measurements. Its clean status alone never constitutes design approval.


## Independent product decisions in 1.13

Fresh original design and product journals persist a standard of web or game. Static binding assignments, isolated edits and existing runs retain their contracts. The research and editor actors are independent. Compare at least three products and examine six distinct frames. The original source attribution stays in the private research record. Each inquiry needs its own evidence set and the related product states. The editor connects observed gaps to included content, journeys, decisions and tests. The release reviewer evaluates the mapped assertions. The choice and completion responses include a compact summary with source links. Only the accepted candidate's verified improvements belong in the delivered summary.

- `reference-audit FILE` checks a research response with relative references. To validate proposals too, include the editor's needs and transfers in the same file.
- `inspect-pair A.png B.png` flags repeated surface techniques. The live comparison also uses independent observations of the task, material and controls. The photo placement check compares low-frequency detail at corresponding visible crops and can require a clearer match after heavy grading or occlusion.
- `game-depth DIR` checks a successful engine report with eight linked states and a tactical counterexample. During submission the runtime verifies the source digest, releasePlan coverage, captured frames and journey assertions. A separate reviewer replays actual inputs. Frame checks cannot establish fun, originality or factual accuracy on their own.

## Scope and ownership

AppForge was built in a new workspace from two specifications. Compatibility with an unrelated earlier implementation or arbitrary historical sessions has not been established. Keep earlier run directories and use their original protocol. Use edit scope and the target project's tests for a local change.

The [coordinator](../plugins/appforge/skills/appforge/SKILL.md) runs in the invoking model. [Role files](../plugins/appforge/agents) describe assignments dispatched through Node.js. The host supplies independent sessions and any available design tools. A role file cannot grant permissions or install applications. Session identifiers, rights, tool availability and the truth of imported reports need independent verification. A digest only detects change after recording.

## Workflow

| Phase | Evidence and checks |
|---|---|
| Discovery | [Contracts](../plugins/appforge/lib/contracts.js) capture the audience, open-ended domain vocabulary, journeys, constraints and runtime capabilities. |
| Research | [Session routing](../plugins/appforge/lib/session.js) separates assignments, stores real images and records observed actions, consequences, source regions, limitations and rights. |
| Editorial | The [editor](../plugins/appforge/agents/editor.md) identifies missing information for each decision. |
| Drawing | Independent [artists](../plugins/appforge/agents/aesthetic.md) construct families from real materials. Authors compose distinct screens and states. |
| Comparison | Anonymous PNGs, alternatives, mobile views and blind review precede a design choice. |
| Craft | Compare color area, OKLCH, contrast, controls, focus, press and color-vision simulations. |
| Delivery | Connect objectives to code and tests. Inspect composition, meaning, components, optical details, motion and opportunities to remove clutter. |
| Review | Technical, experience and art reviewers inspect evidence separately. A failed revision preserves a previously accepted build. |

Edit scope skips the full survey and design competition. Use a full run for a change of concept. If the art premise fails, a new inquiry gets the reason. When rounds run out the result is an accepted earlier version or a blocker. Exact duplicate boards and reused trial implementations fail automatically. [Similarity diagnostics](../plugins/appforge/lib/signals.js) compare colors, geometry, structure, fonts and element order. Small edits can evade exact comparisons. Reviewers retain responsibility for interpretation.

## Preview modes in 1.12

New runs default to quick. Full keeps separate critical review in original design runs and earlier experiments on non-game products. Stored runs without the new mode keep their contracts. Quick mode combines the blind first read and comparative judgment in one [jury assignment](../plugins/appforge/agents/preview-jury.md). A shared evaluator may miss an objection a second person would catch. Keep full mode for design work that needs the second perspective.

The original mark, layout edges, desktop and narrow signatures, separate layer judgments, premise comparison and collision checks still run. A failing slot can resume at author for local corrections or aesthetic for deeper changes. Passing slots stay in place. UI misses still veto a pass. Evidence hashes and all post-choice checks remain active.

A fresh game regression replay used the saved two-direction rug scenes and mapped the previous reviews to the joint schema. The former final reviewer tasks occupied 12,172 and 16,594 bytes. The joint task occupied 20,351 bytes. Both runs measured mark overlap 0.521 and layout edge overlap 0.469. All six main viewports per option matched their authored pixels. This compares serialized task inputs on one fixture. It does not estimate model token counts, cold-start wall time or design quality.

The submitted postcard screen measured 63.5% warm light pixels. The rail was 234 pixels wide at 1440 pixels. The SVG also established a display serif. A combination of a persistent dark side rail, dominant warm surface and extensive flat regions now triggers a rework request in independent non-game directions. Specific constraints may justify an exception for review. These are heuristic observations. No font identity is inferred from a bitmap. A reader must still judge the actual task and media.

## Choice before implementation

A new product pauses at `choice` by default. Game runs do this for both product and design scopes. Set `manual: true` for an explicit vote in a non-game design run. The user's explicit delegation permits `manual: false`. Prior sessions use their stored settings.

At choice, `next RUN` returns the ordered options and an offline gallery. The gallery contains original PNGs without source research paths or author rationale. Opening a file never selects it. The coordinator presents the options in chat.

- `choose RUN B` and `choose RUN 2` select the second displayed option. Its label travels in userChoice. With explicit delegation and an unambiguous recommendation use `choose RUN auto`.
- `revise RUN B "Clarify the cost"` returns one option. Use `all` for both. Preserved options keep their public labels even when a jury sees a reshuffled ballot. An explicit revision does not spend the automatic retry budget.
- For game changes use `--boards` for local presentation, `--play` for mechanics within the same direction, or neither for new art direction. Repeat the configured independent review and wait again.

## Game design and testing

The [game workflow](../plugins/appforge/skills/game-studio/SKILL.md) starts with engine discovery and stills. Native experiments begin only after selection in new projects. Use options such as `{"game":true,"engine":"Godot","mobile":true}`. Set game to false for an adjacent product such as a shop.

Each inquiry cites an actual game and a level resource. The new reading flag adds two exercise IDs, a prediction and a statement of access limits. [The catalogue](../plugins/appforge/skills/game-studio/books.md) combines systems and level design readings. A chapter can also serve as the level source. The chosen maker must retain both study URLs, cite both exercises and report separate observations for the rule and the layout. The code checks references and structure. Reviewers must check that the observations follow from the evidence.

An anonymous first reader examines setup, play and outcome before the supporting art. For touch, the predicted position is normalized to the frame. The verifier compares it with the artist's rectangle. It also checks a purchase against the intended balance, price and remainder. Changed images must preserve dimensions and show a difference in the declared feedback region. A changed pixel cannot prove a meaningful response. Review in-world signs even when hiding the overlay changes no pixels.

For a retrospective, run `ui-audit RUN NEW_DIR` with a fresh directory outside RUN. Pass only the packet and its images to a new reader. Validate with `check NEW_DIR/packet.json response.json`. This is a format check. It leaves the ballot unchanged. Older sessions may have no changed frames or editorial goals.

For Godot 4 set APPFORGE_GODOT to the executable if discovery fails. Run `godot-trial DIR NEW_OUT` only with inspected local code. A native study uses synthetic input and verifies ordered miss, recovery and success states in both variants. Verify the delivered project, exports, real devices and human play separately.

## Visual review

1. Compare normalized URLs and files for independent artwork. Verify authenticity and the actual relationship by inspection. Retouching can change a digest.
2. The author identifies one of two desktop studies in alternative and supplies a narrow view. Compare the same content under a different hierarchy. Edge comparison can detect exact recoloring. A critic sees both layouts, a structural view, another task and the original source before the jury.
3. For a browser build, start with the whole first viewport. At each width, [probe](../plugins/appforge/lib/probe.js) also captures structure without media and quiet with temporarily simplified CSS. The page source stays intact. The finish reviewer receives up to four distinct states per width per report and any alternative. Use test records because captures can reveal private data.

For a local build and a prepared probe plan, run

```sh
node plugins/appforge/forge.js probe PRODUCT PLAN.json PROOF
node plugins/appforge/forge.js visual-audit PROOF "Original brief" ALTERNATIVE > packet.json
# An independent reviewer saves a response using the packet schema.
node plugins/appforge/forge.js visual-verdict packet.json response.json
```

ALTERNATIVE contains desktop.png and mobile.png matching the first frames. Omit it for an initial diagnosis. The standalone audit does not upload data or update a run.

Three or more combined signals including type emphasis and repeated button shapes trigger a comparison. On wide screens the test looks for single-color boundaries spanning at least 90% of the width. At least two boundaries separated by a quarter of the height, all matching within 3% of the viewport height, call for a different composition. These are narrow heuristics. Where the other checks pass and budget remains, a challenger draws alternatives and a fresh finish reviewer evaluates them. An unresolved comparison without an accepted build blocks export.

For automatic selection, the combined presence of four emphasis devices across widths can return a build for revision. Signals include multicolor headlines, spaced capitals, large italics and groups of three or more round or pill-shaped actions. One signal alone cannot stop release. Explicit user selection overrides this additional editorial rule. Preserve the reviewer's original judgment.

## Editorial and artistic evidence

CONTENT_PLAN.json gives each question a check, location and include, defer or omit decision. A sample needs a clear label at both sizes. An artifact is an original state, drawing or operation result. A verified claim needs a supplied PNG, source and rights. A field screenshot cannot stand in for the original.

[Editorial validation](../plugins/appforge/lib/editorial.js) checks journey coverage, files, sizes and in-bounds crops. It performs no OCR. Reviewers check truth, consent, captions, relevance and visible private material. Each included topic gets contentViews. In product scope contentCaptures connect to actual frames. Design exports contain content.json and paired content-ID-desktop.png and content-ID-mobile.png files.

[Aesthetic review](../plugins/appforge/lib/aesthetic.js) archives two independent sources, original drawings, inventory regions and distinct states. Substituting a source for the board, missing elements or repeating a state blocks handoff. The identity artist compares constructions. In quick product mode the maker tests the selected concept. Full non-game product mode retains the earlier mechanism trials. Game makers always follow the selection rule above. The applications map supplies real crops. The rendered map connects these to implementation frames and coordinates. Reviewers compare the original, the applied drawing and the working result. Adapt geometry for legibility and verify the change.

The jury sees diagnostic evidence about all options. SVG checks read simple inherited attributes and inline styles without execution. Paths, external styles, transforms and raster lettering need inspection. Each option requires admission before ranking. A revision preserves passing alternatives and returns the affected work with its own notes. Fixed rules restart at identity. Exhausted retries block an incomplete comparison.

For a supplied specification only, provide a complete lockedRules mapping and follow the [transfer procedure](../plugins/appforge/skills/fieldwork/transfer.md). Design scope runs craft, board-proof and art. Supplements use the extra- prefix at export. Keep research images in the session. Export approved drawings and measurements with `export-design`.

## Commands and reproducibility

Run commands through `node plugins/appforge/forge.js`.

1. `start RUN "brief" [options.json]` creates a new run. Options include scope, directions from 2 to 6, rounds from 0 to 8, manual and available resources with name and capability.
2. `next RUN` returns pending work. `next RUN ID` returns a full packet. `pack RUN NEW_DIR` prepares all pending assignments in one pass. Use task.json first and packet.json for the complete schema. Identical images use zero-based indices. Decoded image caching is local to one operation and limited to 96 MiB.
3. Keep each response and its relative files in an isolated directory. `check packet.json response.json` validates shape. `send RUN ID response.json SESSION_ID` verifies evidence and records a result. Resume with next. `explore RUN "question"` opens a new inquiry during craft or plan. `export RUN NEW_DIR` delivers an approved build at complete.
4. `trial EXPERIMENT NEW_TRIAL` executes variants from technique.json. `publish NEW_TRIAL REVIEW.json LIBRARY` replays a reviewed trial in a fresh browser. The [lab](../plugins/appforge/skills/design-lab/SKILL.md) keeps versions immutable. Search returns up to five keyword matches. Use English queries.
5. `probe SOURCE PLAN.json NEW_PROOF` tests static browser builds. See the [archived plan](../evidence/takt/scenarios.json). Test live services, devices and external systems independently. Store only authorized evidence. Never put secrets, private captures or the journal in an export.

## Research and measurements

The [research index](../plugins/appforge/lib/knowledge.json), [repository survey](survey.json) and [reading catalogue](../plugins/appforge/skills/game-studio/reading-list.json) identify leads and inspected sources. Five [experiments](../evidence/techniques.json) produced 52 recorded states. The [English beat control](../plugins/appforge/library/meter-accent-rail/3/verified.json) separates address, accent and current position. It was independently reviewed and replayed for two variants and 12 states.

Historical evidence includes the [first drawing](../evidence/takt/board.png), [original prompt](../evidence/takt/prompt.txt), [revised product](../evidence/takt/product/index.html), [comparison](../evidence/takt/comparison.json) and [colors](../evidence/takt/colors.json). The revision derived its layout from the beat count and pattern. Its sources included a [study of Xenakis](https://dspace.uevora.pt/rdpc/bitstream/10174/4535/1/xenakis-2005-gibson.pdf) and [rhythm research](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0205847). Original measurements covered [16 Chrome states](../evidence/takt/release/report.json), [24 scale hits](../evidence/takt/scale.log), [18 additional checks](../evidence/takt/release-checks/results.json) and [audio scheduling](../evidence/takt/audio.json). Physical latency, listening quality and musician usability remain unmeasured.

## Evaluation without personal profiles

Use `bench tasks` to see tasks and modes. For `bench prepare DIR config.json` provide split (calibration or holdout), brief, model, turns and two modes. Execute both request.json files independently at equal budget. Save product, proof from the same plan and usage.json with model, turns, seconds, interventions and usd. Unknown costs leave the cost report incomplete.

Use `bench pair DIR config.json` to prepare an anonymous pair. Show only public. For `bench report DIR judgment.json`, store judgment outside DIR with by (human or agent), choice (A, B, tie or reject), uncertainty and notes for every dimension. Keep human and model judgments separate.

`fingerprint manifest.json` compares a supplied candidate with comparisons. Each has label, domain, kind and a relative image path to a PNG or report. Optionally add model and structure. Compare palette overlap, regional luminance, edges and, for reports, layout, type and order. Unknown model comparisons stay empty. Results do not alter the jury decision or create cross-project memory. Controlled human evaluations and model training have not been performed.

## Editable preview protocol in 1.11

The coordinator excludes generative imagery from all preliminary visual work. New design runs store editable source files from component, identity and layout studies alongside their approved option. The workflow retains old journal contracts. Source availability is a necessary check. Reviewers must still examine what the files contain.

For a new 3D game the aesthetic and author packets require a Blender render folder. An artist first models the objects and their visible state change. After the identity studies the artist stages those objects in a coherent scene with named cameras. The command in [Editable Blender previews](../plugins/appforge/skills/game-studio/blender.md) renders a shared scene under several cameras and frames. The renderer disables automatic script execution, sequencer and compositor output. It accepts self-contained geometry and procedural materials. Use the command only with trusted scenes. It is not a sandbox for downloaded Blender files.

The renderer records the Blender version, camera, frame, solid counts, dimensions and file hashes. Submission verifies the receipt, image sizes, distinct states, linked controls, pixel correspondence and clean gameplay. Only the artist's explicit rendering command opens a Blender file. Submission never executes the artist's scripts. The receipt detects changes within this workflow. It cannot certify authorship, rule out a fabricated receipt or replace human visual review. For independent reproduction, open the archived scene or run the camera list again in a separate directory. Lighting, noise and device differences may affect pixel comparisons across installations.

The blind review contains flattened images. Once the required review passes, the gallery exposes the corresponding .blend and camera list for each design. The selected scene path is also present in the maker's approvedDesign. Engine geometry, input, animation and performance still need implementation and testing after selection.
