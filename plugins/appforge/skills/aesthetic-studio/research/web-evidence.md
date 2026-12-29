# Web evidence

Start with [the 20-work search](../foundations/visual-search.md). Use these technical steps on the strongest candidates.

Inspect an actual page doing the job. Capture first action, difficult data, changed state and narrow layout. A design gallery can lead to the page. A device mockup cannot establish keyboard behavior. Revisit the source after interaction and compare computed values.

- Use the live product for density, placement, visual hierarchy, navigation and responsive order. For image comparison inspect the [IMatch Viewer](https://www.photools.com/help/imatch/content/en/topics/viewer.htm) selection and film strip. For physical type tests use `forge.js font-search` / `forge.js font-fetch` and inspect the rendered specimen with real glyphs and numerals. Replace these examples for unrelated tasks.
- **Accessibility & keyboard mechanics belong in the automated gate (`forge.js studio-check`), NOT in visual references:** never include government portals (GOV.UK, USWDS) or plain developer documentation sites (Clipboard.js, MDN, Wikimedia Codex) as visual styling leads. Draw visual craft, control anatomy, navigation, and surface depth strictly from contemporary designed products and creators.
- Trace ground, inks, accent roles, alpha and effects, actual rendered family per script, weight, tracking, leading, optical scale, line length, gaps, boundaries, underline offset, icons and image crops. Inspect hover, focus, selected, unavailable, failure and restoration. For every custom path and scripted change identify its source. Use [the map](../foundations/decisions.md) once per shared rule.
- Test the actual HTML with long content, keyboard and touch, missing storage and a return visit. Compare an exported artifact with its preview. Check target shape, not just color contrast. A focus rectangle stretching across empty space can pass both color and file checks.


## Find a real design decision

Start with the user's example and the task it solves. Follow the designer to a shipped product or a first-party process note. If a profile is unavailable, record that gap, then try the published product. For example, [@ljyjeffrey](https://x.com/ljyjeffrey) leads to [Bobbin](https://bobbin.now/). Compare its daily digest and activity calendar. Decide whether the visitor needs today's change, a recurring pattern, or both. Preserve only a relationship that helps the new task. A maker's name, a gallery ranking or a screenshot cannot establish whether AI was used.

Use the [research channels](style-research.md) to find a counterexample from another creator. Search for the activity, the hardest state, and the medium in the target language. Inspect at least two independent live products and two recent credited creators. Check publication dates on original pages. Store direct work URLs, original credits, observed regions and distinct captures. Never count a profile, AI showcase, prompt gallery, generated mockup, undated repost or stock template as evidence of contemporary practice. Describe what you could actually verify. Archive older work separately when it explains a useful convention.

## Capture measurements with Playwright

Use `node PLUGIN_ROOT/forge.js measure HTTPS_URL plan.json NEW_DIR` on an authorized public page. Use `measure LOCAL_DIR plan.json NEW_DIR` for the working implementation. Choose selectors after inspecting that page. Each must resolve to one visible element. Optional step fields `action` and `selector` support click, hover or focus before reading. Use field and probe separately for full interaction checks. For example, this plan checks the desktop geometry of a catalog.

```json
{
  "widths": [1440],
  "steps": [{
    "id": "screen",
    "measure": {
      "displayFontSize": "main h1",
      "bodyFontSize": "body",
      "buttonHeight": { "selector": "#filter-stock", "equals": "44px" },
      "buttonPadding": "#filter-stock",
      "buttonRadius": "#filter-stock",
      "sectionGap": { "selector": ".catalog-grid", "property": "paddingBottom" }
    }
  }]
}
```

Omit `equals` during discovery. Check `report.json` for errors and read `states[].measurements` beside the captured PNG. Keep each live source in its own report. The default gap property is rowGap. For separated sections use columnGap, marginTop, marginBottom, paddingTop or paddingBottom as appropriate. Record a separate phone checkpoint. Compare the output against the planned applied sizes using `equals` and recheck interaction with zoom and longer copy. Raw dimensions cannot establish that the source fits the task.

For new full web commissions set `order.aestheticLead` and `measuredTokens.source` to the same registered web product ID. Supply the six fields above as original computed pixel strings in `order.measuredTokens`. For **each** field add a corresponding row in `measuredTokens.provenance`. For example, a title may have `displayFontSize` of `"64.05px"` and the following provenance row.

```json
{
  "displayFontSize": {
    "source": "product-detail",
    "locator": "Desktop 1440 × 900, product h1 before scrolling",
    "applied": "52px",
    "reason": "Fit the longer Cyrillic title while keeping the first audition control visible."
  }
}
```

Use the actual ID of the measured frame, including a supplementary control or detail frame when necessary. Cite visible headings for display type and buttons for button geometry. Keep intentional changes in applied. The validator checks roles, identifiers and units. Reviewers verify source values, fit and actual rendered dimensions against the reports.

## Figma and browser comparison

When given a Figma file, inspect the named frame, component variants, variables and a rendered capture with the Figma connector. Keep the node link, state and viewport with the observation. Respect the user's existing library. For a requested experiment without a source file, use a separate draft to test editable text, currency, focus and selected controls. Compare at 1× against browser output. Check that the actual fonts and weights are available on both sides. A specimen created during the task is a test artifact and never an independent reference. If Figma is unavailable, use a local HTML specimen with the same strings and report the gap. Verify keyboard, touch, scroll and resizing in the browser in either case.

Before release, test the longest navigation labels with two-digit counters at 320 and 390 CSS pixels. A hidden overflow rule can conceal a clipped basket even when page width passes. Check deliberate scroll rails separately. Record the original failure, repaired screenshot and a passing counterexample in another domain.
