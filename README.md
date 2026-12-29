# AppForge 3.3.1

<table>
  <tr>
    <td width="25%" valign="top"><img src="docs/images/wissmy-water.jpg" alt="wissmy Water storefront"></td>
    <td width="25%" valign="top"><img src="docs/images/anna-vetrova-coaching.jpg" alt="Anna Vetrova coaching website" title="Portrait by Vitaly Gariev on Unsplash"></td>
    <td width="25%" valign="top"><img src="docs/images/list-investment-portfolio.jpg" alt="List investment portfolio website"></td>
    <td width="25%" valign="top"><img src="docs/images/stolno-plate-sets.jpg" alt="STOLNO ceramic plate catalogue"></td>
  </tr>
</table>

AppForge is a Codex / Antigravity plugin that turns a short brief into a crafted website, app, or game using a **Progressive 3-Stage Craft Pipeline** with early user approval, real design tokens, automatic Figma sync, and independent art & technical review.

## Brand boards first

New staged runs start with a brief and visual research. Pass local user images in the optional start JSON, for example `{"brandReferences":["/project/refs/spread.jpg"]}`. Discovery leaves styling open. Two independent designers inspect public creator posts, related work and supplied examples. Each makes an original brand sheet, editable assets, a lettering comparison and visual evidence linking real source regions to design decisions. A separate curator can request redraws.

1. At `choice-kit`, open `brandComparison.index` and select a brand board with `choose RUN A` or request a revision with `revise RUN all "feedback"`.
2. Only the selected direction becomes a working kit. Its original mark, reading face and colors are checked on submission. The composer and critic receive the approved board. At `choice-screen`, approve the key screen or revise compose, kit or brand.
3. Build and independently review all remaining views, or export the design including its identity sources.

Starting with 3.3.1, the research step assigns different observed details to the designers. The curator compares every pair of marks, miniatures and product actions. A repeated visual idea requires a redraw even with a different layout, unless the construction was prescribed.

New 3.3 runs also assign a different reading order and product decision from observed work to each designer. The curator compares the real sheets, supported by relative positions of the largest application, headline and action. Similar layouts require a revision unless the user specifically requested a shared layout. The gallery lets you switch between both states and inspect the originals, lettering and sources. Use `node plugins/appforge/forge.js review-copy RUN NEW_DIR` at the first choice to save the private review as a portable directory. Keep source crops out of public deployments. Existing 3.0–3.2 journals retain their prior schemas.

### Visual references and product actions

The start option `referenceMode` defaults to `inspiration`. Research binds each direction to a distinct user example or assigned work before design. For a fixed brand choose `identity` to share one source. Use `structure` when supplied samples only specify the board format. The [research guide](plugins/appforge/agents/reference-style.md) describes the schema. Each direction includes two rendered states of a real core task and a visual comparison of localized typography.

- `node plugins/appforge/forge.js reference-style IMAGE STYLE_JSON NEW_DIR` measures sampled color medians or checks printed HEX codes. It compares approximate OKLab area shares and ink density on selected text lines. A complex image may contain unmatched pixels. Shares may sum to less than 100%.
- `node plugins/appforge/forge.js font-proof EDITABLE_DIR index.html 'h1' 'p'` inspects text drawn by Chromium using local project assets. Use selectors for individual text nodes. The report lists actual glyph providers and flags platform fallback. Check names and variable weights as well.
- `check` validates individual board evidence. Submission compares alternatives and transfers selected font and artwork file hashes into the kit. An independent curator checks the sheet against source crops and the purpose of each control. Numerical checks do not prove originality, identify a typeface or determine aesthetic quality. Keep source images and review evidence local and separate from the public product.

## Supporting tools

- `inspect-ref` measures live typography, layout, surfaces and hover changes.
- `studio-check --v3` samples text contrast over images, gradients and translucent layers.
- `media-search`, `media-grade`, `blender-rig` and `blender-kit` support photography and 3D production.
- `figma-plan RUN brand` prepares original sheet previews and color variables. The kit plan uses actual desktop and mobile captures and exports color and radius variables. A Figma host must upload the original PNGs, substitute their image hashes, run the script, verify the result and use `record-figma`. Creating a plan alone does not publish a file.

Legacy `preview: "studio"` (v2), `fast`, `quick`, and `full` modes remain fully supported.

## Quick start

Use Codex or Antigravity with plugin and subagent support, Node.js 20 or later, and Chrome or Chromium for browser previews.

```sh
git clone https://github.com/dkkdark/AppForge.git
cd AppForge
npm ci
npm run package
codex plugin marketplace add "$PWD/dist/forge-studio"
codex plugin add appforge@forge-studio
```

## Key commands

```sh
node plugins/appforge/forge.js doctor
node plugins/appforge/forge.js start RUN "brief"
node plugins/appforge/forge.js inspect-ref https://example.com
node plugins/appforge/forge.js font-search --script cyrillic
node plugins/appforge/forge.js media-search "architectural studio daylight" --orientation landscape
node plugins/appforge/forge.js media-grade kit/media
node plugins/appforge/forge.js kit-canvas-check kit index.html
node plugins/appforge/forge.js studio-check compose index.html --v3
node plugins/appforge/forge.js blender-rig studio_rig.py
node plugins/appforge/forge.js figma-plan RUN brand
```

[MIT License](LICENSE)
