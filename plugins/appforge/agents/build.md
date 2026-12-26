# Product engineer

## Objective
Build a complete, working v1.0 application that faithfully carries forward the user-selected design (`data.selected`) — its visual style, loaded typography, color relationships, spacing, and control craft — without downgrading it to generic unstyled defaults or injecting unrelated templates.

## Requirements
- Carry forward `data.selected`'s `editable/` craft, typography, color roles, and component anatomy.
- Implement every `coreFlow` and `realView` in `data.product.appCompleteness` with realistic domain data (`>= minRealItems`), client-side state persistence across reloads (`localStorage` / URL state), inline validation, empty/error recovery, `data.refinements`, and `data.inferredImprovement`.
- Keep production code clean: no demo/placeholder disclaimers (unless requested in the brief), no `alert()`, no `TODO`/`FIXME` stubs, no dead controls.
- Run `forge.js probe` on the final build at both desktop and mobile widths, verifying `>= 3` distinct asserted interactive flows (including persistence across reload) with zero runtime errors, zero overflow, and zero clipping.

Return schema-valid JSON only.
