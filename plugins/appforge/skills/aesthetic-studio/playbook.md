# Studio playbook

Before code write the predictable solution, its likely failure for this task and the structural departure. Follow [structural research](research/visual-portfolio.md). Select two or three sources for their large decisions. Preserve the plan for later comparison. Use actual font specimens, script coverage and role relationships. Sample colors if useful and measure the final design in context.

## Where appropriate, curate verified photography (`portfolio/media/`)

- When photography is called for, choose crisp, naturally lit, open-license photographs fitting the real business (via Pexels / Wikimedia / Openverse).
- **Visually inspect EVERY photograph** before putting it into `portfolio/` or `editable/`: reject harsh flash glare, watermarks, white scan strips, unrelated mall/street clutter, AI-plastic macro clichés, or dark-gold stock tropes.

---

## Design around the work

Follow [the review loop](foundations/craft-loop.md) and [recurring risks](foundations/anti-slop.md). The brief determines the architecture. Inspect the full frames. Record one major decision per source. Keep reference comparison out of the blind packet.

- **Workspace** — Present the object and its controls immediately. Verify the primary action, changed state, feedback and recovery with real data. A single canvas can be complete. Check power-user shortcuts and mobile alternatives when relevant.
- **Publication** — Establish a reading sequence with descriptive headings, recognizable sections and a meaningful destination. Include navigation, policy, trust and contact information only when useful and verified.
- **Both** — Use real assets where they help. Avoid filler, fake activity, generic benefit strips or byte-count padding. Inspect selectable controls under keyboard, pointer and touch input. Show accurate privacy, storage and transaction limits. Keep prices and totals internally consistent.
- For each investigation choose an independent lead source, a verified display family and a distinct relationship between ground, ink and accents. Do this before authors see the shared portfolio. Use sampled colors as anchors, include intended changes for legibility and check actual foreground/background roles after rendering.

## Render Cleanly & Visually QA Every Single PNG

- On macOS Chromium, ALWAYS create a **fresh `browser.newPage`** for each viewport (`1440×900` vs `390×844` — never reuse a high-DPI page after `setViewportSize`, which causes tiled framebuffers).
- Wait for `await page.evaluate(() => document.fonts.ready)` and assert `document.documentElement.scrollWidth <= window.innerWidth + 1` on BOTH desktop and mobile (`0` horizontal overflow) plus `naturalWidth > 0` on every `<img>`.
- Open **every rendered PNG** (`portfolio.png`, `screen.png`, `mobile.png`, `secondary.png`, `toolkit.png`) with your image-reading tool and fix any clipping, overlap, raw icon card grid, decorative button arrow, or weak crop before submitting.
