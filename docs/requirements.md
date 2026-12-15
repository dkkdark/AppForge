# AppForge requirements audit

This audit records the two original specifications and the evidence available on December 12, 2026. Later changes are identified separately. End-to-end improvement in design quality remains unproven. Compare independent runs on fresh briefs before drawing that conclusion.

Code refers to an executable check in the [runtime](../plugins/appforge/lib). A procedure is a responsibility assigned to an [agent](../plugins/appforge/agents). An example is a saved outcome. Retrieve the active schema with `next RUN ID`. The `schema ROLE` command returns only the base contract.

## First specification

| Section | Subject | Implementation or procedure | Limits |
|---|---|---|---|
| 1 | Scope | [Contracts](../plugins/appforge/lib/contracts.js) separate product meaning from runtime. [Benchmarks](../plugins/appforge/lib/bench.js) cover eight domains. | Task coverage cannot establish quality across all domains. |
| 2 | Audit | [Architecture](architecture.md), [routing](../plugins/appforge/lib/session.js) and [CLI](../plugins/appforge/forge.js) document the handoffs below. | The original workspace had no earlier Python runtime for comparison. |
| 3 | Prompts | Role packets separate instructions, schema, data and tools. Revised English roles include procedures and failure conditions. | No cross-model comparison. A role version alone does not freeze its exact wording. |
| 4 | Classification | Discovery accepts arbitrary terms and nested paths. [Tests](../tests/session.test.js) cover an unfamiliar hybrid domain and missing hardware. | The supported runtimes are browser, device, engine and external. New runtimes need adapters. |
| 5 | Purpose | [Discovery](../plugins/appforge/agents/discover.md) saves PRODUCT_UNDERSTANDING.json. [Research](../plugins/appforge/agents/research.md) examines users, decisions, risks and mistakes. | Initial audience descriptions are hypotheses. Reconcile them with evidence and verify quotes. |
| 6 | Specialization | Need, investigate and test fields describe open questions. The [engineering skill](../plugins/appforge/skills/product-engineering/SKILL.md) covers games, reading, editing and transitions. | A schema cannot guarantee that an agent tested every hypothesis. |
| 7 | Domain | Journey coverage is checked. DOMAIN_INTELLIGENCE.json stores rules, objects, decisions, workflows, audience, opportunities and gaps. | Verify the current rules against primary sources. |
| 8 | Fieldwork | [Fieldwork](../plugins/appforge/skills/fieldwork/SKILL.md) and [probe](../plugins/appforge/lib/probe.js) support captures, regions, states, styles, credit and permissions. VISUAL_FIELDWORK.json records references. | 12–24 works is a guide for large studies. Different files can depict the same work. Access and video evidence vary. |
| 9 | Decomposition | REFERENCE_DECOMPOSITION.json connects IDs, regions, observations, measurements, hypotheses, principles, impressions, transfers, limits and PNG hashes. | A still cannot establish source code or duration. Numerical crops are verified later. |
| 10 | Retrieval | [Index](../plugins/appforge/lib/knowledge.json), [search](../plugins/appforge/lib/lab.js) and [survey](research.md). Up to five keyword matches with limits and links. | Research leads require inspection. Retrieval completeness and book coverage remain unmeasured. |
| 11 | Experiments | [Five trials](../evidence/techniques.json), [construction comparison](../evidence/component/submission.json) and [color study](../evidence/rehearsal/refined/study.json) illustrate reusable conditions and exceptions. | Findings stay local. Independent verification applies only to reviewed work. |
| 12 | Authors | Assignments isolate questions, materials and drawings. [Two directions](../design/skleika/README.md) were produced for one brief. | The coordinator must provide separate contexts and real session IDs. There is no filesystem isolation between artists. |
| 13 | Color | COLOR_DIRECTION.json, [atelier](../plugins/appforge/lib/atelier.js), [signals](../plugins/appforge/lib/signals.js) and [proofs](../plugins/appforge/lib/proofs.js) cover roles, variants, OKLCH, contrast and coverage. See [measurements](../evidence/takt/colors.json). | Flat swatches cannot establish legibility over photos or the quality of adjacent colors. |
| 14 | Visual language | VISUAL_GRAMMAR.json and the full author result describe type, geometry, material, components, states and adaptation. | Verify actual fonts, licenses, localization and new screens. |
| 15 | Boards | [Drawing checks](../plugins/appforge/lib/aesthetic.js) inspect independent sources, original inventory regions and distinct states. [Studio](../plugins/appforge/lib/studio.js) checks PNG sets. | Review authorship, originality, transitions and tool provenance visually. |
| 16 | Design system | The planner receives accepted drawings, craft, trials and exceptions. DESIGN.md records rules and boardTrace connects components. | The format is specific to AppForge. External lint compatibility is unverified. |
| 17 | Roles | Product, design and edit have separate routes. The [coordinator](../plugins/appforge/skills/appforge/SKILL.md) distributes independent assignments. | The engine fixes the main sequence. Independence depends on the host. |
| 18 | Composition | Authors supply screens and stripped structure. The [first pass](../plugins/appforge/skills/product-engineering/SKILL.md) checks hierarchy, grouping and scale. | Actual reading order needs observation. |
| 19 | Meaning | The second pass connects object, input and consequence. See [scale checks](../evidence/takt/scale.log). | Verify numerical results against independent expected values. |
| 20 | Components | The [maker](../plugins/appforge/agents/maker.md) compares constructions, original art and experimental fragments. See [variants](../evidence/component). | Browser experiments alone cannot establish native behavior. |
| 21 | Detail | The fourth pass permits PRESERVE. [Inspection](../plugins/appforge/lib/inspect.js) flags PNG features and simple SVG attributes. | Thresholds depend on scale, medium and content. |
| 22 | Interaction | The fifth pass and probe cover input, transitions, timing and reduced motion. See [audio tests](../evidence/takt/release-checks/results.json). | Simulated touch and digital signals cannot measure haptics, loudspeaker latency or perception. |
| 23 | Subtraction | [Editing](../plugins/appforge/agents/edit.md) supports ADD, REMOVE, MERGE, REPLACE, PRESERVE and RETHINK. | Reasons and expected effects still need a genuine before-and-after comparison. |
| 24 | Mechanics | Maker, engineering and [experience](../plugins/appforge/agents/experience.md) compare initial conditions, choice outcomes, replay and recovery. | No full mechanics tournament or human enjoyment test has been established. |
| 25 | Reviews | Art, [technical](../plugins/appforge/agents/technical.md) and experience have separate roles. Design ends with art. Edit uses technical and experience review. | JSON validation cannot establish the truth of an observation. |
| 26 | Blind comparison | The ballot randomizes labels, rewrites PNGs and permits ties or rejection. Bench separates calibration and holdout. | Recognizable imagery can reveal provenance. No calibrated human preference set is available. |
| 27 | Repetition | Compare measures pixels and report structure, geometry, type and order. See [archived comparison](../evidence/takt/comparison.json). | Fingerprint is pairwise. Evaluate false positives with matched cross-domain baselines. |
| 28 | Substitution | The [jury](../plugins/appforge/skills/blind-review/SKILL.md) describes what remains recognizable without the brand. | One similarity score cannot establish the suitability of a familiar layout. |
| 29 | Preferences | Excluded. The current project's selection and reasons stay in its journal. | No personal profile, preference learning or weight updates. |
| 30 | Strategies | The [survey](research.md) covers DSPy, GEPA and OpenEnv. A bench report never automatically promotes the winner. | No optimizer or training was run. Use independent evaluations and fixed controls. |
| 31 | Engineering | Start, next, send, choose, explore and export use digests, a journal, retry limits and preservation of accepted work. | The journal is not a signature. Arbitrary migration is unverified. |
| 32 | Execution | [Browser evidence](../plugins/appforge/lib/probe.js) includes captures, CSS, accessibility snapshots, geometry, actions and timing. | Servers, hardware and engines need their own tools. Importing a report cannot run its tests. |
| 33 | Iteration | Repeat, admit and edit preserve an accepted version after a regression. Rounds are bounded. | Matching IDs and counts cannot guarantee identical conditions. Round limits do not cap financial cost. |
| 34 | External methods | [Repository records](survey.json) cover 20 revisions and inspected files. The [survey](research.md) records applications. | Check rights separately for code, fonts and other assets. |
| 35 | Complete route | See the handoff below. Local changes skip the contest. Static projects stop after art review. | No universal platform test or closed learning loop. |
| 36 | Benchmarking | Bench tasks, prepare, pair and report cover equal budgets, randomized order, 15 dimensions, time, cost and interventions. | Eleven modes include baseline, legacy, synthesis and full. Legacy needs an archived build. Identical fixtures test only the evaluator. |
| 37 | Deliverables | The next table covers 21 outputs. | Some are partial. Personal memory was excluded. |
| 38 | Readiness | Recorded results, caveats and next tests appear below. | Taste, novelty and enjoyment remain empirical questions. |

## Deliverables from section 37

| Item | Deliverable | Evidence |
|---|---|---|
| 1 | Architecture audit | Section 2 and handoff below. |
| 2 | Open classification | Section 4 and a previously unknown domain test. |
| 3 | Routing | Negative cases cover missing runtime, omitted elements and invalid regions. |
| 4 | English instructions | Role-specific procedures. Cross-model evaluation remains open. |
| 5 | Product understanding | Section 5. Audience evidence follows discovery. |
| 6 | Specialization | Open schema and procedure in section 6. |
| 7 | Multimodal research | Captures and metrics in section 8. |
| 8 | Reference analysis | IDs, regions and checksums in section 9. |
| 9 | Contextual search | Keyword retrieval and task-based selection in section 10. |
| 10 | Independent authors | Separate packets and actor checks in section 12. |
| 11 | Color and type | Studies and examples in sections 13–14. |
| 12 | Visual language | Author record and VISUAL_GRAMMAR.json. |
| 13 | Component and screen boards | Route tests in section 15. Artistic review is still required. |
| 14 | Design passes | Six procedures and pass records in sections 18–23. The agent determines order. |
| 15 | Subtraction | REMOVE and rollback after regression were tested. |
| 16 | Multiple reviewers | Sections 25–26 and a test preventing self-approval. |
| 17 | Design memory | Only project history and reviewed techniques. Personal memory excluded. |
| 18 | Model repetition | Partial. Cross-domain evaluation remains open. |
| 19 | Tests and benchmarks | Executable tests and paired setup in section 36. |
| 20 | Compatibility | [Migration limits](architecture.md#scope-and-ownership). No arbitrary automatic migration. |
| 21 | Real outcomes | Builds and saved frames checked separately below. |

## Second specification, executable techniques

The first five [survey entries](survey.json) record Scrolltide revisions and inspected files. [Research notes](research.md) 23–27 explain the methods. A listing of LICENSE cannot establish rights for a specific asset. The review did not execute every external demo.

| Requirement | Implementation | Limit |
|---|---|---|
| Empirical analysis | Field, probe, sample and contrast expose geometry, states, colors and selected CSS. | Measurements describe rendered pages. Source access and representativeness require separate evidence. |
| Library | [Experiments](../plugins/appforge/techniques), a [reviewed component](../plugins/appforge/library/meter-accent-rail/3/verified.json), technique.json and self-contained HTML. | Published studies use html@1 without external dependencies and a [license allowlist](../plugins/appforge/lib/lab.js). |
| Discovery | [Lab workflow](../plugins/appforge/skills/design-lab/SKILL.md) runs from observation through original implementation, trial, review and publication. See [submission](../evidence/component/submission.json) and [review](../evidence/component/review.json). | Interpretation, identity and rights need independent checks. |
| Context | Search for “rhythm touch” to find a verified beat control, experimental options and leads. | The agent chooses the query and may reject any result. Word matches alone cannot determine suitability. |
| Experiments | [52 recorded states](../evidence/techniques.json) cover column-proof, damped-position, interval-marks, phase-lens and light-field. | The summary omits full screenshots. The results cannot generalize to every device. |
| Progressive disclosure | Each role receives its own packet. Artists receive their assigned references. | Unscoped searches can expose shared sources. Later-stage packets can be large. |
| Timing and meaning | Plans cover taps, keyboard, WebGL recovery, exact values, frame sampling and reduced motion. | Built-in motion checks sample one property 16 times. Complex effects and clipping require separate tests. |
| Integrity | Validate, inspect and publish check metadata, variants, actions, hashes, verifier version and independent review. Publication replays the experiment. | Re-run after verifier changes. A license string or actor ID alone cannot prove rights or identity. |

## Handoff and failure modes

1. The coordinator records the brief in session.json. The packet separates the active contract, procedure, available tools and evidence.
2. Discovery records journeys and inventory. Research adds captures and questions. Authors receive separate sources and a shared factual context. Planning must resolve conflicts between assumptions and later findings.
3. The general route runs aesthetic, identity, maker for product scope, then author. Complete lockedRules use bind instead of aesthetic. The handoff traces artwork through applications, boardTrace and RENDERED_COMPONENTS.json. A fixed inventory or unnecessary board on a small task can encourage uniformity. New games defer maker until choice.
4. The jury sees shuffled work without author explanations. Craft checks colors and controls. Static work ends after art review. The planner and builder receive the approved direction. Rejected options remain in the journal.
5. The build receives reports and independent reviews. An editor may preserve it. Version comparisons need matching inputs, actions and expected results. A local change runs discovery, planning, build and review with optional repair.
6. Retain old directories and start a fresh run for new features. Transfer approved materials with provenance. Manual journal changes undermine verification. Never submit archived examples as fresh answers.

The role revisions drew on [OpenAI's prompt guidance](https://developers.openai.com/api/docs/guides/prompt-engineering), [Anthropic's prompt guidance](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices), [agent workflow patterns](https://www.anthropic.com/research/building-effective-agents) and [long-running development](https://www.anthropic.com/research/harness-design-long-running-apps). Their effectiveness in this workflow requires separate evaluation.

## Archived results

The original snapshot passed 13 tests, including locked and independent directions. Synthetic role responses and archived reports covered substituted artwork, missing elements and unchanged transitions. Test counts have grown since then. Six saved reports passed source and PNG hash checks. That audit inspected stored files without rerunning Chrome.

| Evidence | Widths in pixels | Frames |
|---|---|---:|
| [Rehearsal tool](../evidence/rehearsal/verified/report.json) | 1366 and 390 | 40 |
| [Takt](../evidence/takt/release/report.json) | 1366 and 390 | 16 |
| Phase [one](../evidence/phase/test-0/report.json) and [two](../evidence/phase/test-1/report.json) | 1280 and 390 | 8 |
| Accent [one](../evidence/component/run/test-0/report.json) and [two](../evidence/component/run/test-1/report.json) | 1280 and 390 | 12 |
| **Total** | | **76** |

The [18 additional checks](../evidence/takt/release-checks/results.json) match the same source hash. The 52 experiment states overlap these 76 frames. Keep the two totals separate. The published component uses the English trial and independent review from version three.

## Next evaluations

Run an unfamiliar brief from the installed plugin and verify interruption recovery. Compare independent runs with the same model, budget and plan. Keep failures, time and costs, and obtain blind human judgments on held-out tasks. Financial cost remains unknown. More authors, images and retries cost time and context. Evaluate a real target device, a connected service, accessibility with users and both dense and intentionally restrained interfaces.

## Editing school study

A design-only run in .forge/lens kept two workshops and their evidence separate from shared material. It defined seven task-specific elements. Each artist captured two sources, regions, rights, transformation rules and limits. [Paper fold](../design/skleika/fold/board.png) and [time slice](../design/skleika/window/board.png) used separate built-in image generation requests. Each direction included three graphic and color trials, two scales, two compositions and five control images. The first workshop restored Cyrillic legibility on a textured control. See [local inventory](../design/skleika/README.md) and [lineage](../design/skleika/final/lineage.json).

In product scope, rendered links a real element to its capture. An invalid frame number blocked a metronome handoff. The school stayed in design scope. One brief and two artists sharing a parent model cannot demonstrate cross-domain diversity. The images were generated for the study. No teachers, course programs, recordings or invoices were verified.

## AppForge 1.3.0 distribution changes

The original audit compared extracted files against 1.1.0 using SHA-256. Documentation, tests and boards were kept separately.

- Added [plugins/appforge/agents/aesthetic.md](../plugins/appforge/agents/aesthetic.md)
- Added [plugins/appforge/agents/bind.md](../plugins/appforge/agents/bind.md)
- Added [plugins/appforge/lib/aesthetic.js](../plugins/appforge/lib/aesthetic.js)
- Added [plugins/appforge/lib/fingerprint.js](../plugins/appforge/lib/fingerprint.js)
- Added [plugins/appforge/lib/inspect.js](../plugins/appforge/lib/inspect.js)
- Added [plugins/appforge/lib/transfer.js](../plugins/appforge/lib/transfer.js)
- Added [plugins/appforge/skills/aesthetic-studio/SKILL.md](../plugins/appforge/skills/aesthetic-studio/SKILL.md)
- Added [plugins/appforge/skills/fieldwork/transfer.md](../plugins/appforge/skills/fieldwork/transfer.md)
- Changed [plugins/appforge/.codex-plugin/plugin.json](../plugins/appforge/.codex-plugin/plugin.json)
- Changed [plugins/appforge/agents/art.md](../plugins/appforge/agents/art.md)
- Changed [plugins/appforge/agents/author.md](../plugins/appforge/agents/author.md)
- Changed [plugins/appforge/agents/build.md](../plugins/appforge/agents/build.md)
- Changed [plugins/appforge/agents/craft.md](../plugins/appforge/agents/craft.md)
- Changed [plugins/appforge/agents/discover.md](../plugins/appforge/agents/discover.md)
- Changed [plugins/appforge/agents/edit.md](../plugins/appforge/agents/edit.md)
- Changed [plugins/appforge/agents/experience.md](../plugins/appforge/agents/experience.md)
- Changed [plugins/appforge/agents/identity.md](../plugins/appforge/agents/identity.md)
- Changed [plugins/appforge/agents/jury.md](../plugins/appforge/agents/jury.md)
- Changed [plugins/appforge/agents/maker.md](../plugins/appforge/agents/maker.md)
- Changed [plugins/appforge/agents/plan.md](../plugins/appforge/agents/plan.md)
- Changed [plugins/appforge/agents/research.md](../plugins/appforge/agents/research.md)
- Changed [plugins/appforge/agents/technical.md](../plugins/appforge/agents/technical.md)
- Changed [plugins/appforge/forge.js](../plugins/appforge/forge.js)
- Changed [plugins/appforge/lib/bench.js](../plugins/appforge/lib/bench.js)
- Changed [plugins/appforge/lib/contracts.js](../plugins/appforge/lib/contracts.js)
- Changed [plugins/appforge/lib/session.js](../plugins/appforge/lib/session.js)
- Changed [plugins/appforge/lib/studio.js](../plugins/appforge/lib/studio.js)
- Changed [plugins/appforge/skills/appforge/SKILL.md](../plugins/appforge/skills/appforge/SKILL.md)
- Changed [plugins/appforge/skills/blind-review/SKILL.md](../plugins/appforge/skills/blind-review/SKILL.md)
- Changed [plugins/appforge/skills/design-lab/SKILL.md](../plugins/appforge/skills/design-lab/SKILL.md)
- Changed [plugins/appforge/skills/identity-studio/SKILL.md](../plugins/appforge/skills/identity-studio/SKILL.md)
- Changed [plugins/appforge/skills/product-engineering/SKILL.md](../plugins/appforge/skills/product-engineering/SKILL.md)
