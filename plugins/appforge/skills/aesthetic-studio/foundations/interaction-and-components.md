# Foundations: Interaction, Controls & Component Craft

Timeless principles of usability, control anatomy, and interactive behavior.

## Core references
- Don Norman — *The Design of Everyday Things*
- Steve Krug — *Don't Make Me Think*
- Adam Wathan & Steve Schoger — *Refactoring UI*
- Apple Human Interface Guidelines & contemporary product studios (Linear, Arc, Raycast, Bobbin)
- WAI-ARIA Authoring Practices Guide (APG) & automated Playwright a11y checks (`forge.js studio-check`) — invisible behavioral guardrails, never dry wireframe styling
- Contemporary interaction essays (Rauno Freiberg, Emil Kowalski on tactile craft, spring physics, and purposeful motion)

## Principles to apply
1. **Clear affordances & feedback (Norman):** interactive elements should look clearly interactive, and every user action should produce immediate, proportionate feedback.
2. **Bespoke Control Anatomy — ZERO Unstyled Browser Defaults or Bare Underlined Chrome:**
   - Never leave raw browser-default `<input type="checkbox">`, `<input type="radio">`, `<select>`, or `<input type="number">` up/down spinner arrows inside a crafted UI — they immediately clash with the visual system.
   - Never degrade `<header>`/`<nav>` navigation items or `<button>` controls into bare transparent underlined text links (`text-decoration: underline` with zero surface, border, or active-state craft). Reserve underlines for inline prose links inside body copy; give navigation deliberate spacing, active indicators, and hover surfaces, and give primary/secondary buttons distinct tactile anatomy grounded in contemporary UI references.
   - Always style custom checkboxes/toggles with `appearance: none` + custom vector checkmark/indicator, suppress native number spinners (`::-webkit-inner-spin-button { -webkit-appearance: none; }`, `appearance: textfield`), and provide clean `−` / `+` steppers or bespoke selectors aligned with the harvested visual portfolio.
   - Define explicit states for every control: `default`, `hover`, `active/pressed`, `focus-visible`, `selected`, and `disabled`.
3. **Ergonomics & touch targets:** keep controls comfortable to click and tap (`>= 44px` on touch devices), use clear outcome labels, and make destructive actions distinct or reversible.
4. **Purposeful motion:** animate only when motion clarifies spatial change or tactile feedback. Keep frequent actions snappy and interruptible, and respect `prefers-reduced-motion`.
5. **Complete product states:** design for real use — empty states, filtering, validation, error recovery, and persisted state across reloads.
6. **Authentic media & clean cropping:** match photography to the actual business environment (workshop, hands, real interiors, real customer cases — not mismatched museum flat-lays) and visually verify every image crop has zero white archive borders or clipped subjects.
