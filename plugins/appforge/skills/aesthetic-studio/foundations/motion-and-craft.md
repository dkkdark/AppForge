# Motion, Tactility & Experimental Craft

Modern digital design is **felt**, not just read. A static wireframe with "no animation" and zero surface depth immediately looks dated next to contemporary studio work.

## 1. Tactile Controls & Purposeful Motion
- **Responsive curves:** Avoid robotic linear transitions. Use snappy deceleration (`cubic-bezier(0.22, 1, 0.36, 1)`) for entrances/reveals and crisp spring-like overshoots or fast tactile press feedback (`120–180ms` for hovers/presses, `260–420ms` for view/panel transitions).
- **Modern native CSS primitives:** Use `@starting-style` for smooth mount transitions, View Transitions (`document.startViewTransition` with graceful fallback) for route/tab switches, `scroll-timeline` / `IntersectionObserver` choreography where it clarifies narrative rhythm, and subtle `transform: scale(0.98)` active press response on primary tactile buttons.
- **Reduced motion invariant:** Always wrap non-essential animations and transforms inside `@media (prefers-reduced-motion: reduce)` so motion degrades cleanly to crisp opacity/state swaps without breaking layout. (`forge.js studio-check` verifies this automatically.)

## 2. Calm Restraint & Real Physical Light (Zero Box Clutter)
- **Restraint beats widget spam:** Do NOT add rounded borders, gray pill wrappers, or shadows to every element just to "look designed." Great references (Dornbracht, Vitsœ, teenage engineering, Linear) achieve authority through **pure canvas grounds, crisp hairline dividers, oversized breathing room, and real light on physical materials**.
- When surfaces DO step in elevation (modals, pricing calculators, sticky bars), derive a calm tonal ladder using `color-mix(in oklab, ...)` or OKLCH (`--ground`, `--surface`, `--hairline`, `--ink`, `--ink-muted`, `--accent`).

## 3. Real Photography, 3D & Experimental Craft
For physical-world domains, real light beats code-drawn schematics every time:
- **Real open-licensed photography (`forge.js media-search` / `media-fetch`):** architectural interiors, real craft materials, sunlit fixtures, hands and tools — bundled locally and visually inspected.
- **Headless Blender 3D studio renders:** photorealistic studio-lit hardware, valves, ceramics, or architectural forms rendered via Blender (`Cycles`/`EEVEE`) on pure black or stone grounds with crisp raking light.
- **Minimalist `<svg>` & `<canvas>`:** use only for ultra-crisp geometric brand marks, hairline architectural icons (like teenage engineering's thin wireframe nav), or subtle atmospheric motion — NEVER as fake neon floorplans or cartoon diagrams pretending to be hero photography.
- **No AI image-gen mockups:** never generate UI mockups, textures, or icons via AI image generators.
