# AppForge 1.14.1

<table>
  <tr>
    <td width="33%"><img src="docs/images/wissmy-water.jpg" alt="wissmy Water storefront"></td>
    <td width="33%"><img src="docs/images/anna-vetrova-coaching.jpg" alt="Anna Vetrova coaching website" title="Portrait by Vitaly Gariev on Unsplash"></td>
    <td width="33%"><img src="docs/images/stolno-plate-sets.jpg" alt="STOLNO ceramic plate catalogue"></td>
  </tr>
</table>

**Design and build websites, apps, and games in Codex.** AppForge gives you reviewed design options and waits for your choice before implementing a new project.

## Quick start

Use Codex with plugin and subagent support, Node.js 20 or later, and Chrome or Chromium for browser previews.

```sh
git clone https://github.com/dkkdark/AppForge.git
cd AppForge
npm ci
npm run package
codex plugin marketplace add "$PWD/dist/forge-studio"
codex plugin add appforge@forge-studio
```

Keep the cloned folder in place so Codex can find the registered marketplace. Open a new Codex chat in the folder where you want to work and try this prompt.

> $appforge Build a storefront for a ceramics studio. Shoppers should be able to filter plate sets by size and compare prices. Show me two design options first.

## How it works

1. **Start with a brief.** Tell AppForge who the product is for and what people need to do. For a new website or app, it reviews comparable products and gives separate design agents the same brief.
2. **Choose a direction.** AppForge compares the resulting designs on desktop and mobile, including a key interaction such as adding an item to a cart. Review the options in a preview gallery, then choose one or ask for a revision.
3. **Build and verify.** AppForge implements the approved design from its editable source. Separate reviewers check the visual result against the approved design and test the main interactions in the browser.

## Use it on your project

| Goal | Example prompt |
| --- | --- |
| Review designs before building | `$appforge Show me two design options for a booking page. Stop after the design review.` |
| Improve an existing project | `$appforge Simplify the checkout in this project. Keep the current visual style and test the updated flow.` |

See the [Game Studio guide](plugins/appforge/skills/game-studio/SKILL.md) for game projects and engine requirements. The [technical documentation](docs/architecture.md) covers the workflow and verification in more detail.

[MIT License](LICENSE)
