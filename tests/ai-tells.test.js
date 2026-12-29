const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const studioCheck = require('../plugins/appforge/lib/studio-check')

test('studio-check flags uppercase kickers, button arrows, nav sublabels, beige-serif reflex, and dual CTA cliche while passing clean reference-grade UI', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-aitells-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

  const aiSlopDir = path.join(dir, 'slop')
  fs.mkdirSync(aiSlopDir)
  fs.writeFileSync(
    path.join(aiSlopDir, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  body { margin: 0; background: #F7F5F0; color: #1B1916; font: 16px/1.5 sans-serif; }
  header { display: flex; justify-content: space-between; align-items: center; padding: 16px 40px; }
  nav { display: flex; gap: 24px; }
  nav a { text-decoration: none; color: inherit; display: flex; flex-direction: column; }
  nav a small { font-size: 12px; opacity: 0.65; }
  main { padding: 48px 40px; }
  .kicker { font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; margin: 0 0 12px; }
  h1 { font: 500 56px/1.05 Georgia, serif; margin: 0 0 28px; }
  .actions { display: flex; gap: 16px; }
  .btn-solid { background: #1B1916; color: #fff; border: 0; padding: 14px 24px; font-size: 15px; transition: opacity .15s; }
  .btn-ghost { background: transparent; color: #1B1916; border: 1px solid #1B1916; padding: 14px 24px; font-size: 15px; transition: opacity .15s; }
</style></head>
<body>
  <header>
    <span>Master</span>
    <nav>
      <a href="#home"><span>Home</span><small>approach and craft</small></a>
      <a href="#pricing"><span>Pricing</span><small>rates and estimate</small></a>
    </nav>
  </header>
  <main>
    <p class="kicker">MOSCOW · PLUMBING CRAFT</p>
    <h1>Quiet Precision</h1>
    <div class="actions">
      <button class="btn-solid" type="button">Estimate job →</button>
      <button class="btn-ghost" type="button">Urgent call</button>
    </div>
  </main>
</body></html>`,
  )
  const slopRes = await studioCheck.run(aiSlopDir, 'index.html', { requireWebfont: false })
  const codes = new Set(slopRes.aiTells.map((i) => i.code))
  assert.ok(codes.has('inspect-uppercase-kicker'), 'Expected inspect-uppercase-kicker')
  assert.ok(codes.has('inspect-button-arrows'), 'Expected inspect-button-arrows')
  assert.ok(codes.has('inspect-nav-sublabels'), 'Expected inspect-nav-sublabels')
  assert.ok(codes.has('inspect-beige-serif-slop'), 'Expected inspect-beige-serif-slop')
  assert.ok(codes.has('inspect-dual-cta-cliche'), 'Expected inspect-dual-cta-cliche')

  // Clean reference-grade site (pure white canvas, clean grotesque, zero kickers, zero nav sublabels, zero button arrows, single understated action)
  const cleanDir = path.join(dir, 'clean')
  fs.mkdirSync(cleanDir)
  fs.writeFileSync(
    path.join(cleanDir, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  body { margin: 0; background: #FFFFFF; color: #111111; font: 16px/1.5 Helvetica, Arial, sans-serif; }
  header { display: flex; justify-content: space-between; align-items: center; padding: 20px 48px; border-bottom: 1px solid #e5e5e5; }
  nav { display: flex; gap: 28px; }
  nav a { text-decoration: none; color: inherit; transition: opacity .15s; }
  nav a:focus-visible, button:focus-visible { outline: 2px solid #111; outline-offset: 3px; }
  main { padding: 72px 48px; max-width: 760px; }
  h1 { font: 600 44px/1.1 Helvetica, Arial, sans-serif; margin: 0 0 20px; }
  p { margin: 0 0 28px; color: #444; }
  button { background: #111111; color: #FFFFFF; border: 0; padding: 14px 26px; font-size: 15px; transition: opacity .15s; }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style></head>
<body>
  <header>
    <strong>Andrey Kovalev</strong>
    <nav>
      <a href="#pricing">Pricing</a>
      <a href="#works">Works</a>
      <a href="#contact">Contact</a>
    </nav>
  </header>
  <main>
    <h1>Plumbing installation and repair in Moscow</h1>
    <p>Faucet mounting, concealed manifolds, and leak repair with a two-year warranty.</p>
    <button type="button">Request a visit</button>
  </main>
</body></html>`,
  )
  const cleanRes = await studioCheck.run(cleanDir, 'index.html', { requireWebfont: false })
  assert.equal(cleanRes.passed, true, JSON.stringify(cleanRes.blockingIssues))
  assert.equal(cleanRes.aiTellsCount, 0, 'Clean reference-grade site should trigger 0 AI tells, got: ' + JSON.stringify(cleanRes.aiTells))
})

test('numbered inline chapter links and a text link next to a button are not subtitles or ghost buttons', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-chapters-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><meta charset="utf-8"><style>
    body { background: white; margin: 0; font: 16px sans-serif }
    nav a,main a { display:inline-flex; gap:8px; align-items:center; text-decoration:none }
    nav span {display:block}
    main a { padding:8px 10px; height:40px; box-sizing:border-box }
    .primary {background:blue; color:white}
    .link {border-bottom:1px solid grey}
    .sr {position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);color:white;background:white}
  </style><header><nav><a href="#a"><span>01</span>Обзор</a></nav></header>
  <main><h1>Тренировки</h1><a class="primary" href="#a">Выбрать формат</a>
  <a class="link" href="#b">Свободные окна<span class="sr">на неделю</span></a></main>`)
  const result = await studioCheck.run(dir, 'index.html', {requireWebfont:false})
  assert.deepEqual(result.aiTells, [])
  assert.ok(!result.advisoryIssues.some(i => i.code === 'check-text-contrast'))
})

test('the first paint of an animated view must not hide defects from the audit', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-reveal-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><meta charset="utf-8"><style>
    @keyframes reveal {from {opacity:0} to {opacity:1}}
    main {animation:reveal 80ms 250ms both}
    body {margin:0}
  </style><main><h1>Bookshop</h1><button>Order →</button><select><option>Hardcover</option></select></main>`)
  const result = await studioCheck.run(dir, 'index.html', {requireWebfont:false})
  assert.deepEqual(result.blockingIssues.filter(i => i.code === 'check-native-control-leak').map(i => i.width), [320,390,768,1440])
  assert.ok(result.aiTells.some(i => i.code === 'inspect-button-arrows'))
})
