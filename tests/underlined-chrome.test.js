const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { launch } = require('../plugins/appforge/lib/probe')
const { renderChecks } = require('../plugins/appforge/lib/render-checks')
const blueprint = require('../plugins/appforge/lib/blueprint')

test('renderChecks flags bare underlined nav chrome and button controls while allowing inline prose links', async (t) => {
  const browser = await launch()
  t.after(() => browser.close())
  const page = await browser.newPage()

  const badHtml = `
    <style>
      body { margin: 0; background: #f8f4ee; color: #1f1e1d; font: 16px/1.5 sans-serif; }
      header { display: flex; justify-content: space-between; padding: 12px 24px; }
      nav { display: flex; gap: 20px; }
      a, button { border: none; background: transparent; color: inherit; text-decoration: underline; padding: 0; min-height: 44px; }
    </style>
    <header>
      <span>Clinic Example</span>
      <nav aria-label="Sections">
        <a href="#visit">First visit</a>
        <a href="#list">My questions (0)</a>
      </nav>
    </header>
    <main>
      <h1>Questions</h1>
      <button type="button">Clear list</button>
    </main>
  `
  await page.setContent(badHtml)
  const badReport = await page.evaluate(renderChecks)
  const badHit = badReport.issues.find((i) => i.name === 'inspect-underlined-chrome')
  assert.ok(badHit, 'Expected inspect-underlined-chrome on bare underlined nav + button')
  assert.equal(badHit.count, 2)
  assert.ok(badHit.examples.includes('bare underlined navigation links'))
  assert.ok(badHit.examples.includes('bare underlined button control'))

  const goodHtml = `
    <style>
      body { margin: 0; background: #f8f4ee; color: #1f1e1d; font: 16px/1.5 sans-serif; }
      header { display: flex; justify-content: space-between; align-items: center; padding: 12px 24px; }
      nav { display: flex; gap: 12px; }
      nav a { text-decoration: none; padding: 8px 14px; border-radius: 999px; background: color-mix(in oklab, #1f1e1d 6%, transparent); color: inherit; }
      p a { text-decoration: underline; color: #1b4ce8; }
      button { border: 1px solid color-mix(in oklab, #1f1e1d 20%, transparent); background: #fff; color: #1f1e1d; padding: 10px 18px; border-radius: 8px; text-decoration: none; }
    </style>
    <header>
      <span>Clinic Example</span>
      <nav aria-label="Sections">
        <a href="#visit">First visit</a>
        <a href="#list">My questions (0)</a>
      </nav>
    </header>
    <main>
      <h1>Questions</h1>
      <p>Read the <a href="#terms">full preparation guide</a> before arriving.</p>
      <button type="button">Clear list</button>
    </main>
  `
  await page.setContent(goodHtml)
  const goodReport = await page.evaluate(renderChecks)
  assert.equal(
    goodReport.issues.some((i) => i.name === 'inspect-underlined-chrome'),
    false,
    'Crafted nav, crafted button, and underlined inline prose link should pass cleanly',
  )
})

test('validateKitControls blocks blanket transparent underlined button reset while allowing crafted controls', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-kit-craft-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

  fs.writeFileSync(
    path.join(dir, 'kit.css'),
    'a, button { border: none; background: transparent; text-decoration: underline; }\n',
  )
  assert.throws(
    () => blueprint.validateKitControls(dir, { 'kit.css': 'x' }),
    /Raw-HTML control degradation/,
  )

  fs.writeFileSync(
    path.join(dir, 'kit.css'),
    'p a { text-decoration: underline; }\nbutton { border: 1px solid #1f1e1d; background: #fff; text-decoration: none; }\n',
  )
  assert.doesNotThrow(() => blueprint.validateKitControls(dir, { 'kit.css': 'x' }))
})
