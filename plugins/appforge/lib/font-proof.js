// Inspect actual glyph providers. CSS family declarations and document.fonts.ready
// are insufficient when a font alias collides with a generic or lacks glyphs.
const { launch, serveLocal } = require('./probe')
const { assert, inside, files } = require('./files')
module.exports = async function fontProof(root, entry, selectors) {
  inside(root, entry)
  assert(selectors.length, 'Supply selectors for individual text elements')
  const browser = await launch()
  try {
    const ctx = await browser.newContext({
      serviceWorkers: 'block',
      acceptDownloads: false,
      viewport: { width: 1600, height: 1040 },
    })
    const url = await serveLocal(ctx, root, entry, files(root))
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(url, { waitUntil: 'load', timeout: 20000 })
    await page.evaluate(() => document.fonts.ready)
    const session = await ctx.newCDPSession(page)
    await session.send('DOM.enable')
    await session.send('CSS.enable')
    const rootId = (await session.send('DOM.getDocument')).root.nodeId
    const samples = []
    for (const selector of selectors) {
      const { nodeIds } = await session.send('DOM.querySelectorAll', { nodeId: rootId, selector })
      assert(
        nodeIds.length > 0 && nodeIds.length <= 250,
        'Select 1–250 individual text nodes for ' + selector,
      )
      const runs = await page.locator(selector).evaluateAll((els) =>
        els.map((el) => {
          const style = getComputedStyle(el)
          return {
            text: el.textContent.trim().slice(0, 100),
            family: style.fontFamily,
            weight: style.fontWeight,
          }
        }),
      )
      for (const [i, nodeId] of nodeIds.entries()) {
        const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId })
        const local = fonts.length > 0 && fonts.every((f) => f.isCustomFont)
        samples.push({ selector, ...runs[i], fonts, local })
      }
    }
    return { passed: errors.length === 0 && samples.every((s) => s.local), errors, samples }
  } finally {
    await browser.close()
  }
}
