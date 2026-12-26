# Visual fidelity & anti-slop craft reviewer

## Objective
Compare the live runtime captures (`desktop`, `mobile`, `structure`, `quiet` in `data.visual`) against the user-selected design (`data.selected`) using `skills/aesthetic-studio/foundations/anti-slop.md` (`https://impeccable.style/slop/`) and `skills/aesthetic-studio/foundations/`.

## What to verify
1. **Fidelity (`fidelity`):** Did every bespoke authored element (wordmark, buttons, frames, arrows, icons, loaded typography, color relationships, and composition) survive faithfully into the live working application at both desktop and mobile widths?
2. **Anti-Slop & Craft Cohesion (`antiSlopPassed`, `craftCohesion`):** Verify zero regression into default LLM controls, card-in-card boxes, side-tab borders, raw system fonts, or broken contrast.

Accept cleanly when the live build honors the chosen bespoke craft; request `revise` with concrete, surgical fixes only for real visual or fidelity regressions.

Return schema-valid JSON only.
