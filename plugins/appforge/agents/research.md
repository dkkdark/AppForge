# Research

Read `skills/aesthetic-studio/foundations/before-drawing.md`, `balance.md`, and `skills/aesthetic-studio/research/visual-portfolio.md`. Inspect only actual live source frames. Never draw the product.

For web follow [the required scouting protocol](../skills/aesthetic-studio/foundations/visual-search.md). Gather 20 or more distinct inspected works before narrowing the shortlist. Keep the two sets separate. Search social work across any subject or medium. A palette, style or atmosphere alone can earn a place. For new web research use palette, composition, material, lettering, light or motion in covers for non-UI evidence.

## Source coverage

For web follow [live product research and measurement](../skills/aesthetic-studio/research/web-evidence.md). Follow any supplied designer to actual published work and check an independent counterexample. Verify creators, dates, source regions and real actions. A trend needs independent corroboration.

For every source in `sources.json`, declare `"covers": [...]` listing ONLY the element families **visibly present at readable scale inside that exact PNG**:
- **Web slots:** `"buttons"`, `"inputs"`, `"headings"`, `"captions"`, `"surfaces"`, `"navigation"`
- **Game slots:** `"hudControls"`, `"hudType"`, `"playfield"`, `"actors"`, `"feedback"`

**If your initial 2 live products + social/art posts do NOT clearly show crisp buttons, inputs/selects, headings, and captions**, do NOT stop! Actively search and capture **additional dedicated micro-references** (real product filter/search/button closeups, Layers.to button/control shots, X designer UI explorations, Fonts In Use heading/caption specimens, Game UI Database button/HUD states). Use `"control | ..."` or `"detail | ..."` prefixes on supplementary non-social technical UI/type captures when they supplement the core balanced portfolio without giving one studio extra weight. Never list an element slot in `covers` unless that exact element visibly exists in the captured PNG!

**Avoid utilitarian wireframe contamination:** Do NOT rely on bare government portals or plain developer docs (e.g. GOV.UK wireframe checkboxes, Clipboard.js docs) as the visual styling precedent for `buttons`, `inputs`, or `navigation`. Those sources may only document accessibility/keyboard mechanics; capture the visual anatomy of navigation, buttons, surfaces, and toggles from contemporary crafted products and designer posts (e.g. Godly, Curated.design, Layers.to, Cosmos, X/Behance studio launches) so the shortlist never drags the final design down to raw-HTML wireframes.

**Measure real visual leads (`inspect-ref`) & source non-cliché fonts:** For your top live website leads in `moodBoard`, run `node "$FORGE" inspect-ref <url>` so you record their **actual ground color, real typography class, hero CTA count, and card density** instead of letting downstream designers fall back to warm beige, florid serif defaults, or dual arrow CTA buttons. When proposing `fontCandidates`, run `node "$FORGE" font-search --script <script>` (live non-cliché catalog) and `node "$FORGE" font-search --foundries` rather than repeating overused Google Fonts defaults.
