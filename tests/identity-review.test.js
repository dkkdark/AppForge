const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { launch } = require('../plugins/appforge/lib/probe')
const { renderChecks } = require('../plugins/appforge/lib/render-checks')
const { scanSource } = require('../plugins/appforge/lib/inspect')

const sample = `<style>
header a,p{display:flex;align-items:center;gap:8px}
small{font-size:12px;border-left:1px solid}
.hero-kicker{letter-spacing:.06em;font-size:12px;text-transform:uppercase}
i{border-radius:50%;width:6px;height:6px;background:orange}
@media(max-width:500px){small{display:none}}
</style>
<header><a href="/"><svg width="26" height="26"></svg><span>Тонцех</span><small>Шоурум · Москва</small></a></header>
<main><p class="hero-kicker"><i></i>Студийный шоурум</p><h1>Инструменты</h1></main>`

test('source hints recognise a compound selector and a secondary brand caption', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-identity-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.writeFileSync(path.join(dir, 'index.html'), sample)
  const report = scanSource(dir)
  assert.equal(report.brandIconStamps.length, 1)
  assert.equal(report.microEyebrowSpam.length, 1)
  fs.writeFileSync(path.join(dir, 'index.html'), sample.replace(/<small>.*?<\/small>/, '').replace('.06em', '0em'))
  const basic = scanSource(dir)
  assert.deepEqual(basic.brandIconStamps, [])
  assert.deepEqual(basic.microEyebrowSpam, [])
})

test('identity review compares visible text locally and distinguishes live controls', async t => {
  const browser = await launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  const names = async html => {
    await page.setContent(html.replaceAll('hero-kicker', 'arbitrary'))
    const report = await page.evaluate(renderChecks)
    assert.doesNotMatch(JSON.stringify(report), /шоурум|Москва|Тонцех/i)
    return report.issues.map(i => i.name).filter(s => /brand-descriptor|heading-prefix|repeated-identity/.test(s)).sort()
  }
  const both = ['inspect-brand-descriptor', 'inspect-heading-prefix', 'inspect-repeated-identity']
  assert.deepEqual(await names(sample), both)
  assert.deepEqual(await names(sample.replace('i{','p::before{content:"";').replace('<i></i>', '')), both)
  assert.deepEqual(await names(sample.replace('<i></i>', '')), [both[0], both[2]])
  assert.deepEqual(await names(sample.replace('<small>', '</a><button>').replace('</small></a>', '</button>').replace('<p ', '<p role="status" ')), [])
  assert.deepEqual(await names(sample.replace('<small>', '<small hidden>').replace('<p ', '<p aria-live="polite" ')), [])
  await page.setViewportSize({width:390,height:844})
  assert.deepEqual(await names(sample), [both[1]])
})
