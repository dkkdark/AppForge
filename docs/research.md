# AppForge research notes

The original 1.3 investigation covered 40 URLs from the two briefs and the Impeccable catalogue. For large repositories it sampled relevant instructions and source files. [Repository revisions](survey.json) are recorded separately. For the later game research see the [reading list](../plugins/appforge/skills/game-studio/books.md) and [interface guide](../plugins/appforge/skills/game-studio/guide.md).

## From palette matching to original controls

In version 1.2 a control retained the proportions and color band of another site. A close match said little about originality. In version 1.3 the artist started with new material. The transferable lesson from the supplied ceramic example was to make a change in the subject recognizable in the lettering, selected state and press response. The pigment, pottery and desktop arrangement stayed in the example.

One artist studied [Megan Jenkinson's photographic constructions](https://artblart.com/tag/megan-jenkinson-transfigurations/) and [Sight and Sound](https://www.bfi.org.uk/sight-and-sound). An original generated scene of a runner by the sea became a folded print. The fold joined shots and picked up light and color from the windbreaker and sea. The second artist used [Adam Magyar's Urban Flow](https://selected-artists.com/adam-magyar) and [Studio Dumbar's DEMO](https://studiodumbar.com/work/demo). Time slices of a transit view showed a head turn. Switching courses moved bands of light. Facial highlights supplied the warm action color against an evening background.

The [requirements audit](requirements.md) distinguishes executable checks from judgments. Files marked bound refer to an earlier attempt.

## The version 1.2 editing school study

[Impeccable](https://impeccable.style/slop/) distinguishes signals visible in source, in a browser and by inspection. Its [2022](https://impeccable.style/antipattern-examples/old-slop-2022.html), [2025](https://impeccable.style/antipattern-examples/new-slop-2025.html) and [2026](https://impeccable.style/antipattern-examples/new-slop-2026.html) examples offered broad promises before explaining the interaction. The opening screen should let a visitor explain an operation and connect it to the purchase.

| Signal | Observation | Follow-up |
|---|---|---|
| [Cream palette](https://impeccable.style/slop/cream-palette/) | Warm light pixels occupied 43% and 57.8% of two earlier boards using a local heuristic. | Measure adjacent surfaces and check contrast by role. |
| [Display italics](https://impeccable.style/slop/italic-serif-display/) and [tracking](https://impeccable.style/slop/extreme-negative-tracking/) | The magazine emphasized “movement” with color and −0.05 em spacing. The train used italics in its mark. | Check spacing, apertures and Cyrillic diacritics at small scale. |
| [Numbered navigation](https://impeccable.style/slop/numbered-section-labels/) | Adjacent links had no required order. | Keep numbering only where sequence matters, such as weeks. |
| [Repeated cards](https://impeccable.style/slop/identical-card-grids/) | Two courses and a bundle could turn into three interchangeable promotions. | Align comparable rows and show the total separately. Avoid unsupported popularity claims. |
| [Assembled illustration](https://impeccable.style/slop/shape-assembled-illustration/) | A train suggested sound without showing the filming exercise. | Show the same subject at several shot sizes. A real lesson still needs source takes. |
| [Tiny type](https://impeccable.style/slop/tiny-text/) and [overflow](https://impeccable.style/slop/text-overflow/) | Proportional reduction would shrink captions. | Recompose for phones. Compare phase change and submission. Test browser zoom in the build. |

The local [magazine](../design/skleika/review/journal.json), [train](../design/skleika/review/cinema.json) and [revised composition](../design/skleika/review/bound.json) measurements used a PNG and an optional SVG. The thresholds belong to AppForge. Zero flags cannot establish quality.

## Sources and applications

### 1. [Design Creativity Bench](https://arxiv.org/abs/2610.11539)

Judge task fit, variation on a single brief and diversity across domains separately. The studio compares grayscale structures without photography. This was a diagnostic, with no replication of the published benchmark.

### 2. [FigmaEval](https://arxiv.org/abs/2611.32321)

Fix the task, assets and criteria while allowing multiple solutions. Separate anonymous comparison from element review. The study inspected PNGs only. Figma layer structure remains untested.

### 3. [GOV.UK Design System](https://design-system.service.gov.uk/)

Use [button guidance](https://design-system.service.gov.uk/components/button/) to distinguish navigation from submission. Pair a primary viewing action with explanatory text. State whether payment occurs and test duplicate submission in the working product.

### 4. [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/)

The [button guide](https://developer.apple.com/design/human-interface-guidelines/buttons) informs labels, priority and pending feedback. Keep equivalent controls equal in size. Add stroke or type weight to the selected phase and use words for ambiguous icons.

### 5. [OpenAI, prompt engineering](https://developers.openai.com/api/docs/guides/prompt-engineering)

Separate role, context and example in each packet. Treat website text as evidence. Keep examples isolated between products.

### 6. [Emil Kowalski](https://emilkowal.ski/)

[Agents with Taste](https://aiforui.dev/agents-with-taste) and [Developing Taste](https://emilkowal.ski/ui/developing-taste) informed conditional rules. The [motion essay](https://emilkowal.ski/ui/you-dont-need-animations) prompted a frequency check. Repeated comparisons should preserve the exact instant of the cut.

### 7. [Fonts In Use](https://fontsinuse.com/)

Compare a wordmark with captions in a real setting. Inspect small counters separately. No fonts were extracted. The individual Sessions entry was unavailable.

### 8. [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/)

Allow a timing exercise to work without a millisecond-perfect tap. Two explicit positions support self-paced comparison. Check keyboard, pause, captions and silent use after implementation.

### 9. [Interface Design](https://github.com/Dammyjay93/interface-design)

Keep price, duration and action in predictable positions under longer labels. Preserve native semantics even for custom-drawn controls.

### 10. [Taste Skill](https://github.com/Leonxlnx/taste-skill)

The skill and its layout and consistency checks connect business goals to reading order. Place comparison near the trial. Separate pixel observations from SVG attributes.

### 11. [Anthropic Frontend Design](https://github.com/anthropics/skills/tree/main/skills/frontend-design)

Use the operation on the material to shape composition. Test the cut on a gesture and remove photography to inspect the remaining structure. The companion canvas skill informed the static composition phase.

### 12. [Emil Kowalski Skills](https://github.com/emilkowalski/skills)

Animation review, removal and performance procedures suggested tests for interruption, rapid changes, replay and reduced motion. Static frames cannot demonstrate smoothness.

### 13. [gstack](https://github.com/garrytan/gstack)

Design consultation and planning informed early purpose checks and independent critique. Review the screen and journey before detail. No project services or installers were run.

### 14. [GEPA](https://github.com/gepa-ai/gepa)

Carry a failure into the next research question and preserve a stronger candidate. No evolutionary optimization or training was performed.

### 15. [Google DESIGN.md](https://github.com/google-labs-code/design.md)

Separate token values from their purpose. Preserve colors, rules, exceptions and evidence in the handoff. AppForge's DESIGN.md has no verified compatibility with external linters.

### 16. [Playwright](https://github.com/microsoft/playwright)

Reproduce viewport sizes, named states and scrolled views. Hash captures. Keep field references separate from release checks.

### 17. [Hallmark](https://github.com/nutlope/hallmark)

The gates guide distinguishes hard requirements, habits and finishing details. A replaced artifact blocks handoff. A warm surface prompts inspection. External sloplint was not run.

### 18. [Superpowers](https://github.com/obra/superpowers)

Check known constraints and separate designing from implementing. Respect design-only requests and state assumptions about the offer.

### 19. [OpenAI Frontend App Builder](https://github.com/openai/plugins/tree/main/plugins/build-web-apps/skills/frontend-app-builder)

Give the product visual priority. One original image at several scales demonstrates a lesson. Keep captions, prices and controls individually editable.

### 20. [OpenAI Game Studio](https://github.com/openai/plugins/tree/main/plugins/game-studio)

Inspect an action and its visible consequence at different sizes and input modes. Apply the method to choosing an edit point without imposing game controls on the school.

### 21. [OpenEnv](https://github.com/openenv/OpenEnv)

Repeat a comparison with an identical initial state, a defined action and a result observation. No training environment or OpenEnv dependency was installed.

### 22. [Impeccable, repository](https://github.com/pbakaus/impeccable)

The creation, clarification, critique, audit and polish guides inspired a visual read followed by diagnostics and reinspection. The study had static art only and never ran the official DOM detector.

### 23. [Scrolltide AI Studio](https://github.com/scrolltide/ai-studio-skill)

Film, reel, layers, type and hero studies suggested keeping the subject fixed while comparing shot sizes. Autoplay and scroll capture would interfere with choosing a cut.

### 24. [Scrolltide Components](https://github.com/scrolltide/components-skill)

Access, drag, springs and component checks informed reach and state tests. Offer two named phases alongside precision dragging. Check focus, cancellation and repeated activation in the build.

### 25. [Scrolltide Sections](https://github.com/scrolltide/sections-skill)

Recompose a poster for phones. Keep price tied to the unit of service. Totals, errors and confirmation must use the same course.

### 26. [Scrolltide Shaders](https://github.com/scrolltide/shaders-skill)

Compare a loop seam with an ordinary frame step and measure rendering cost. This could support future looping footage. The study required no background shader.

### 27. [Scrolltide UI](https://github.com/scrolltide/ui-skill)

Use one data series across the list, form and confirmation. Course, duration and price should agree. The project used sample data.

### 28. [DSPy](https://github.com/stanfordnlp/dspy)

Modular inputs and outputs informed role contracts. Validation varies by task. No optimizer, training or local language model was used.

### 29. [Universal UI Skills](https://github.com/thakur698/universal-ui-skills)

Treat density, variation and movement independently. Dense instruments can be appropriate. Beginning editors benefit from fewer simultaneous controls.

### 30. [Information is Beautiful](https://informationisbeautiful.net/)

Use comparable scales and explicit units. Compare duration and cost directly. Check numerical instruments against known values.

### 31. [Laws of UX](https://lawsofux.com/)

The [law of proximity](https://lawsofux.com/law-of-proximity/) guided grouping. Place phase selection with playback and price with its course. Recheck groups after mobile reflow.

### 32. [Material Design 3](https://m3.material.io/)

[Color roles](https://m3.material.io/styles/color/roles) and [button priorities](https://m3.material.io/components/buttons/guidelines) separate surfaces, foreground marks, fills and labels. Test their actual combinations.

### 33. [Observable](https://observablehq.com/)

Keep the controlled parameter beside its result. Check that position and displayed frame change together.

### 34. [Anthropic, prompt engineering](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices)

Use explicit success criteria, separate examples from instructions and restrict context by assignment. The host supplies the model.

### 35. [Practical Typography](https://practicaltypography.com/)

The [short typography guide](https://practicaltypography.com/typography-in-ten-minutes.html) informed line length and leading. The Film Comment sample was close to 22/27. That was a local observation.

### 36. [The Pudding](https://pudding.cool/)

A [study of letters](https://pudding.cool/2026/12/santa/) moves from a single example to the collection. Demonstrate one edit before explaining the curriculum.

### 37. [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)

Compare independent alternatives in parallel when criteria are concrete. The host supplies tools and the critic works separately.

### 38. [Anthropic, Harness Design](https://www.anthropic.com/research/harness-design-long-running-apps)

Keep generated work and evaluation separate. Save evidence before a fresh review. Prevent the selected identity leaking into a new inquiry.

### 39. [Nielsen Norman Group](https://www.nngroup.com/)

Apply [usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) to visible state, recognition, undo and recovery. Communicate the selected phase beyond hue, show prices before purchase and preserve input after errors.

### 40. [WCAG](https://www.w3.org/WAI/standards-guidelines/wcag/)

Consult the explanations for [text](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). Typical AA checks include 4.5 to 1 for normal text and 3 to 1 for large text and relevant boundaries, subject to exceptions. Palette checks alone cannot establish compliance.

## Limits

Some sources required JavaScript. The original review used the browser and text pages for Apple and Material, web access for Observable and WCAG, and actual repository trees where guessed paths failed. Third-party demos were excluded from distribution. Reading a repository does not establish that its implementation was executed.

The supplied collages illustrated a leading column and secondary caption, time-aligned terminal values, a distinction between modes and alerts, lettering shaped for a poster, and annotations attached to a drawing detail. Select the relevant relationship for each new subject. The school study concentrated on two cinema references.
