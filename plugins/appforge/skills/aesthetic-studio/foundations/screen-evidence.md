# Evidence for every visible decision

Use this in every new web design and build. The coordinator must show both the source portfolio before design and an interactive decision report for every proposed design at choice and the final delivery. A gallery of inspirations alone is incomplete. Keep the report outside the public product. Write the user-facing decision text in the language of the request. Technical evidence and reviewer notes can stay in English.

## Before assembly

The director commits sources and reasons before authoring. Plan the reading order, each area, control, label, icon, asset, gesture and state. Relate each to an inspected source in the assignment. Include what would be lost if the choice changed. Keep exact CSS declarations and scripted decisions in the existing [rule map](decisions.md). Split independent rules, including focus and reduced motion. Name stable data-decision identifiers for repeated controls, changing views or reordered items. Never put a visible source credit or design rationale in the product UI as a substitute for this report.

A social work may supply only a palette, material, shape, type rhythm, mood or style. A silk scarf can motivate a color proportion. It does not demonstrate a button's keyboard behavior. Cite an independent interaction source as well. If a choice comes from the user's brief, original experimentation, safety or accessibility, say so and describe the relevant observed comparison. Never assign authorship to a reference that only informed a comparison. Locate new evidence upstream if the approved sources leave a gap.

## Writer

Every author and builder must write a decisionFile in the response directory, outside editable and outside the product. It is a path relative to the response JSON, for example "notes.json". Complete the following steps before sending.

1. Finalize the editable files including references.json. Use meaningful stable data-decision values for changing elements. Two controls with the same label need different IDs. Preserve an ID when one button changes from open to close. Assign different IDs if a slot changes purpose. Otherwise the browser uses the page path and element ancestry.
2. On trusted local work run `node "$FORGE" probe editable plan.json capture`. Use the directory of the actual product for a build. Include desktop and phone. For every realView include a step with that exact id, fullPage true, and relevant assertions at both widths. Also capture the opening viewport and all distinct changed states including menus, keyboard focus, validation, recovery and dialogs. A cropped region is supplementary. Use the actual probe PNG files for the submitted screen, mobile, secondary and views/<slug>[-mobile].png. Match the destination step IDs. The toolkit is separate. Run additional plans if necessary.
3. Run `node "$FORGE" decision-draft capture [more-capture-directories...] > notes.json` from the response directory. Use exactly the reports submitted in proofs for a build. The command measures elements and leaves all creative fields blank. Add "probes":["capture"] with all relative probe directory paths to the author notes. The build always reads its actual proofs. The elements list is a reading aid. Its removal cannot change which decisions are required.
4. The LLM writes a separate entry in decisions for every ID. Include even small marks and controls in repeated rows. Shared visual rules can be cited multiple times. Give the particular placement, meaning or consequence for each instance. Describe the whole screen on the body, including reading order, density, grid, negative space and what comes next. Explain each container's relationship to what surrounds it. Cover pseudo-elements, custom illustrations, native dropdown options and other internal details in their owning element. Document scripted changes in dynamic.json too. Recheck every state against evidence after any render change.
5. For a non-HTML editable visual study in quick or full mode only, supply boards instead of probes. Map screen, mobile and secondary to arrays of visible areas. Each needs id, tag, role, action (boolean), label and rect [x,y,width,height] in actual PNG pixels. Include each control and layout region. The reviewer must compare the map with the actual board. Production web builds always use probes.

### One row per ID

- **choice** describes what the user sees, its position, size, typography, color, spacing, hierarchy or behavior. State which values were measured, inferred or chosen.
- **why** explains the specific need, the alternative and its consequence. A differently numbered generic reason is a failure.
- **phone** states the narrow behavior and reason, including a deliberate absence or invariant.
- **states** states what changes, stays fixed and why. Include accessibility, focus and error handling for controls. A decorative mark can be static. Do not invent actions.
- **citations** is a nonempty array. Each citation needs source (approved evidence ID), region ([x,y,width,height] on that source PNG), observed (what can actually be seen there), inspiration (which relationship was adapted, how and where the analogy ends). Give separate citations for different influences. A whole-page box is credible for a whole composition, rarely for a button. No imaginary influences, copied stock explanations, speculative measurements or inferred interaction from one still.

For example, the same source may show two adjacent disclosure rows. The first opens a short preparation list because a visitor needs it before leaving home. The second keeps a long fee breakdown collapsed because it would push the contact action off screen. Explain the two consequences separately. Use the actual request, states and pixels.

## Independent comparison and handoff

The blind jury sees no reasoning. The independent comparison reviewer and the final art reviewer open decisionIndex and its adjacent decisions.json. Inspect each highlighted region at each width and changed state. Check against the original source images and their observation, then the rule map. Inspect the remaining image for omissions, especially icon-only controls, custom drawing, duplicate IDs across steps and regions outside the viewport. The DOM inventory cannot establish the truth of an artistic explanation or see inside every custom renderer.

Submit decisionReview with one entry per decision ID, each containing id, a specific independent finding and verdict supported, unsupported or unclear. For a gap name its owner and the required correction. Return a revision or rejection if anything is unsupported, ambiguous, missing or repeated as boilerplate. Put the correction into the benchmark repair and summary or final actions too. Do not approve on the strength of the automated count. Export the approved report with its local frames, reference regions and rule map. Send the decisions link alongside the portfolio and workflow.
