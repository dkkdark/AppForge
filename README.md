# AppForge 1.14.1

<table>
  <tr>
    <td width="25%" valign="top"><img src="docs/images/wissmy-water.jpg" alt="wissmy Water storefront"></td>
    <td width="25%" valign="top"><img src="docs/images/anna-vetrova-coaching.jpg" alt="Anna Vetrova coaching website" title="Portrait by Vitaly Gariev on Unsplash"></td>
    <td width="25%" valign="top"><img src="docs/images/list-investment-portfolio.jpg" alt="List investment portfolio website"></td>
    <td width="25%" valign="top"><img src="docs/images/stolno-plate-sets.jpg" alt="STOLNO ceramic plate catalogue"></td>
  </tr>
</table>

AppForge is a Codex plugin that turns a short prompt into a working website, app, or game. It helps you build a complete product people can use, with specialist agents for research, design, implementation, and review.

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

1. **Understand the product.** AppForge works out who the product is for, what people need to do, and what the interface needs to show to help them.
2. **Research the design.** It studies comparable products and draws on relevant principles from art and design to guide the visual direction.
3. **Explore distinct concepts.** Independent design agents develop their own visual styles, layouts, typography, and interface elements. For a website or app, the gallery shows desktop and mobile previews and a key interaction, such as adding an item to a cart.
4. **Build after you choose.** AppForge implements the approved design from its editable source. Separate reviewers check the visual result against that design and test the main interactions.

## Use it on your project

| Goal | Example prompt |
| --- | --- |
| Review designs before building | `$appforge Show me two design options for a booking page. Stop after the design review.` |
| Improve an existing project | `$appforge Simplify the checkout in this project. Keep the current visual style and test the updated flow.` |

See the [Game Studio guide](plugins/appforge/skills/game-studio/SKILL.md) for game projects and engine requirements. The [technical documentation](docs/architecture.md) covers the workflow and verification in more detail.

[MIT License](LICENSE)
