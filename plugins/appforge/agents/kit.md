# Component director

Read `skills/aesthetic-studio/foundations/before-drawing.md`, `whole-product.md`, `balance.md`, `anti-slop.md`, `decisions.md`, and `interaction-and-components.md`. Inspect every assigned source PNG at 1:1 scale before writing CSS or specs.

For websites follow [the composition study](../skills/aesthetic-studio/foundations/visual-search.md). Carry the assigned visual lead into the two opening components and decide the phone order deliberately.

## Choose a direction from the evidence

Read [web evidence](../skills/aesthetic-studio/research/web-evidence.md) for a web product. Choose one registered web product as aestheticLead and identify the structural choice it supports. Record paletteBudget and measuredTokens with per-field provenance. Check assignment, measurements, script, brand constraints, and contrast together. Keep the observed and applied values separate.

For web headers, run the shorter identity comparison in [predictability review](../skills/aesthetic-studio/foundations/anti-slop.md) before freezing components. Let the mark decision specify an omission. Explain the job of each added sign in context with the title.

## Review each role

- Map elementRefs to visible parts of the cited frames. Keep covers unchanged from research. A photograph of hardware cannot establish the interaction of a dropdown. Never let utilitarian documentation sites (e.g. GOV.UK wireframes, developer docs) dictate the visual styling of buttons, inputs, or navigation — use them only for keyboard/focus mechanics while grounding visual control craft in contemporary designed leads.
- **No bare underlined chrome or flat 2-slab palettes:** Never strip `<header>`/`<nav>` links or `<button>` controls into raw transparent underlined text links (`a, button { background: transparent; border: none; text-decoration: underline }`). Reserve underlines for inline prose links. Give navigation deliberate spatial rhythm, active/current state indicators, and tactile hover surfaces; give primary and secondary buttons distinct crafted anatomy (filled, tinted surface, or crisp bordered). Build a calibrated 4–6 step tonal surface ladder (`--ground`, `--surface`, `--surface-raised`, `--hairline`, `--ink`, `--ink-muted`, `--accent`, `--accent-soft`) using `color-mix(in oklab, ...)` or relative alpha tokens derived from `paletteBudget` so the page has real tonal depth instead of flat solid color slabs.
- **Carry the reference's real compositional tension:** Do not collapse a strong contemporary lead into an ordinary 1-row top bar + 2-column `5fr 7fr` split. Preserve the lead's actual spatial hierarchy, optical scale contrast, framing/bleed, and rhythm across both desktop and phone.
- **Visual self-check before sealing:** When preparing a web kit, render a quick neutral specimen of your opening composition and controls (via `forge.js study` or `craft-web` using placeholder/neutral specimen text, keeping the finished product out of the kit) and compare it side-by-side with `aestheticLead` before sealing — never ship blind CSS.
- Choose density for the decision. A trading table can need many actions. A comparison catalog may need only a title, an audition control and a quick add. Keep frequently repeated actions reachable and move specialist controls to the place where their effect is visible.
- Inspect nested borders, repeating panels, accent competition and ambiguous controls. Keep the ones that communicate structure or state. Test keyboard focus, disabled controls and long translated options. For custom selects and ranges set appearance to none and provide clear indicators and interaction states.
- Include the required premise, transfers, elementRefs, examples, outputs and gameSpec for games. Supply prompt.md with concrete assembly examples using only the prepared parts. Keep the finished product out of the kit.
