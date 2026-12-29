const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const api = require('../plugins/appforge/lib/preflight')
const balance = require('../plugins/appforge/lib/balance')
const renderChecks = require('../plugins/appforge/lib/render-checks')
const { write, read } = require('../plugins/appforge/lib/files')
const balanceFixture = require('./balance-fixture')

function pngBuf(width, height, seed = 1) {
  const im = new PNG({ width, height })
  for (let n = 0; n < im.data.length; n += 4) {
    im.data[n] = (n + seed * 37) % 256
    im.data[n + 1] = (n * 3 + seed * 19) % 256
    im.data[n + 2] = (seed * 73) % 256
    im.data[n + 3] = 255
  }
  return PNG.sync.write(im)
}

function makeBase(t, kind = 'web', fullPage = false) {
  const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'ucraft-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const [src, run, spec, kit, out] = ['src', 'run', 'spec', 'kit', 'out'].map(
    (n) => path.join(root, n),
  )
  for (const dir of [src, spec, kit]) fs.mkdirSync(dir)
  const today = new Date().toISOString().slice(0, 10)
  const sources = [
    {
      id: 'prodA',
      image: 'prodA.png',
      title: 'Store A',
      url: 'https://store-a.example.org/catalog',
      kind,
      locator: 'catalog header',
      covers: [
        'headings',
        'buttons',
        'inputs',
        'navigation',
        'surfaces',
        'hudControls',
        'actors',
        'feedback',
      ],
      observation: 'Persistent spec filter rail with dark slate ink #14171a',
    },
    {
      id: 'prodB',
      image: 'prodB.png',
      title: 'Store B',
      url: 'https://store-b.example.org/item',
      kind,
      locator: 'item sheet',
      covers: [
        'headings',
        'buttons',
        'inputs',
        'captions',
        'surfaces',
        'hudControls',
        'feedback',
      ],
      observation: 'Audio demo toggle beside price and checkout bar',
    },
    {
      id: 'pin1',
      image: 'pin1.png',
      title: 'Pin grid',
      url: 'https://www.pinterest.com/pin/445566778/',
      kind: 'art',
      locator: 'full frame',
      covers: ['surfaces', 'playfield'],
      observation: `Studio Pin | ${today} | deep charcoal band #14171a with brass highlight #d4a348`,
    },
    {
      id: 'cosmos1',
      image: 'cosmos1.png',
      title: 'Cosmos type study',
      url: 'https://www.cosmos.so/e/99887766',
      kind: 'type',
      locator: 'headline block',
      covers: ['headings', 'captions', 'hudType'],
      observation: `Type Author | ${today} | tight grotesque scale with crisp tabular figures #f5f2eb`,
    },
  ]
  for (let i = 0; i < sources.length; i++)
    fs.writeFileSync(path.join(src, sources[i].image), pngBuf(64, 64, i + 1))
  write(path.join(src, 'sources.json'), sources)
  fs.writeFileSync(path.join(src, 'brief.md'), 'Instrument shop / game test')
  if (kind === 'web') {
    if (fullPage) {
      write(path.join(src, 'product.json'), {
        fullPage: true,
        surfaces: [
          {
            id: 'screen',
            source: 'prodA',
            entry: 'Browse catalog and filter by body type',
            outcome: 'Matching instruments update immediately',
            returnTo: 'Open a specific instrument detail',
          },
          {
            id: 'secondary',
            source: 'prodB',
            entry: 'Inspect instrument specs and play demo tone',
            outcome: 'Full technical sheet and add-to-bag state visible',
            returnTo: 'Open cart drawer',
          },
          {
            id: 'cart',
            source: 'prodB',
            entry: 'Review selected instruments and accessories',
            outcome: 'Total persists after reload',
            returnTo: 'Return to filtered catalog',
          },
        ],
      })
    } else {
      write(path.join(src, 'product.json'), {
        scope: 'component',
        reason: 'Single comparator component',
      })
    }
  }
  const ids = ['form', 'color', 'type', 'mark', 'interaction', 'narrow']
  if (kind === 'game') ids.push('technique', 'motion', 'consequence')
  if (kind === 'web' && fullPage)
    ids.push('view-screen', 'view-secondary', 'view-cart')
  const order = {
    ...(kind === 'web' && fullPage ? balanceFixture.system('prodA') : {}),
    premise: {
      categoryDefault:
        'Generic white e-commerce grid with red sale badges and carousel hero',
      restrainedDefault:
        'Light warm paper background, thin horizontal divider under top nav, left serif headline',
      departure:
        'Dark studio-rack workspace with split showroom stage, pinned spec index and brass accent',
      surfaceArchetype: 'studio-rack-showroom',
      axes: {
        atmosphere:
          'Dark matte charcoal studio stage #14171a with warm cream ink #f5f2eb',
        navigation:
          'Compact top utility strip paired with sticky left rack-filter column',
        entryDominance:
          'Full-width live instrument workbench with audible preview right at entry',
        typeVoice:
          'Industrial sans headings paired with tabular technical spec numerals',
      },
    },
    elementRefs:
      kind === 'game'
        ? {
            hudControls: {
              sources: ['prodA'],
              anatomy: 'In-world dial and vector buttons from prodA',
              selectors: ['stage.svg'],
            },
            hudType: {
              sources: ['cosmos1'],
              anatomy: 'Crisp tabular numerals from cosmos1',
              selectors: ['stage.svg'],
            },
            playfield: {
              sources: ['pin1'],
              anatomy: 'Dark charcoal stage band from pin1',
              selectors: ['stage.svg'],
            },
            actors: {
              sources: ['prodA'],
              anatomy: 'Contrasting bevelled pieces from prodA',
              selectors: ['stage.svg'],
            },
            feedback: {
              sources: ['prodB'],
              anatomy: 'Impact pulse and tension cue from prodB',
              selectors: ['stage.svg'],
            },
          }
        : {
            buttons: {
              sources: ['prodA', 'prodB'],
              anatomy:
                'Sharp 0px hardware buttons with solid hover inversion from prodA/prodB',
              selectors: ['.rack-stage'],
            },
            inputs: {
              sources: ['prodA'],
              anatomy:
                'Custom appearance:none search and select controls from prodA',
              selectors: ['.rack-stage'],
            },
            headings: {
              sources: ['cosmos1'],
              anatomy: 'Tight grotesque display headings from cosmos1',
              selectors: ['.rack-shell'],
            },
            captions: {
              sources: ['prodB', 'cosmos1'],
              anatomy: 'Tabular mono captions and prices from prodB/cosmos1',
              selectors: ['.spec-row'],
            },
            surfaces: {
              sources: ['pin1'],
              anatomy:
                'Deep charcoal studio ground with brass border from pin1',
              selectors: ['.rack-shell', '.rack-stage'],
            },
            navigation: {
              sources: ['prodA'],
              anatomy: 'Compact top strip + sticky left filter rail from prodA',
              selectors: ['.rack-shell'],
            },
          },
    examples: [
      {
        id: 'rack-shell',
        sources: ['prodA', 'pin1'],
        do: '<main class="rack-shell"><section class="rack-stage">Instrument</section></main>',
        avoid:
          'Never replace .rack-shell with a generic white hero banner or ad-hoc card classes',
      },
      {
        id: 'spec-row',
        sources: ['prodB', 'cosmos1'],
        do: '<div class="spec-row"><span>Scale</span><strong>25.5"</strong></div>',
        avoid: 'Do not use inline style attributes or invented utility classes',
      },
    ],
    ...(kind === 'game'
      ? {
          gameSpec: {
            coreChoice:
              'High-arc lob clears the barrier slowly vs low-spin shot threads the narrow gap fast',
            feelLoop: {
              input:
                'Drag directly on the stage to set vector and pull tension',
              anticipation:
                'String stretches and subtle pitch hum rises with tension',
              motion: 'Projectile glides with air drag and spin curve',
              contact: '40ms hitstop, impact ring burst, and ricochet impulse',
              audio:
                'WebAudio percussive thud and harmonic chime scaled by speed',
              settle:
                'Board dust settles and turn indicator shifts diegetically',
            },
            diegeticWorld:
              'Tension markings on the stage floor and glowing boundary notches replace web text panels',
            assetVariety:
              'Four distinct obstacle silhouettes with varied bevels and grain textures',
            antiTriviality:
              'Waiting loses on turn clock; repeating one shot hits the shifted blocker in stage 2',
          },
        }
      : {}),
    components: ids.map((id) => ({
      id,
      sources: id === 'view-screen' ? ['prodA', 'pin1'] : ['prodB', 'cosmos1'],
      observed: 'Observed ' + id,
      apply: 'Apply ' + id,
      check: 'Check ' + id,
    })),
    outputs: kind === 'game' ? ['main.js'] : ['index.html', 'app.js'],
  }
  order.transfers = []
  const origs = ['prodA', 'prodB', 'pin1', 'cosmos1']
  const basePairs = [
    ['prodA', ['form', 'interaction']],
    ['prodB', ['color', 'narrow']],
    ['pin1', ['color', 'form']],
    ['cosmos1', ['type', 'mark']],
  ]
  for (const [srcId, comps] of basePairs) {
    for (const cid of comps) {
      const c = order.components.find((x) => x.id === cid)
      if (!c.sources.includes(srcId)) c.sources.push(srcId)
      order.transfers.push({
        component: cid,
        source: srcId,
        take: 'Pattern from ' + srcId + ' for ' + cid,
        leave: 'Original brand marks',
        change: 'Adapted ' + srcId + ' into ' + cid,
      })
    }
  }
  const extra = order.components.slice(6)
  for (let i = 0; i < Math.ceil(extra.length / 4) * 4; i++) {
    const srcId = origs[i % 4]
    const c =
      extra[i] ||
      order.components.find(
        (x) =>
          !order.transfers.some(
            (tr) => tr.source === srcId && tr.component === x.id,
          ),
      )
    if (!c.sources.includes(srcId)) c.sources.push(srcId)
    order.transfers.push({
      component: c.id,
      source: srcId,
      take: 'Scale for ' + c.id,
      leave: 'Source copy',
      change: 'Transform ' + srcId + ' on ' + c.id,
    })
  }
  write(path.join(spec, 'order.json'), order)
  write(path.join(kit, 'order.json'), order)
  const promptText =
    'Build strictly from [prodA], [prodB], [pin1], [cosmos1].\nExample:\n```html\n<main class="rack-shell"><section class="rack-stage"><div class="spec-row"></div></section></main>\n```\nDo not invent CSS classes or inline styles; return any missing state gap upstream.'
  fs.writeFileSync(path.join(spec, 'prompt.md'), promptText)
  if (kind === 'web') {
    write(path.join(kit, 'sources.json'), sources)
    fs.writeFileSync(
      path.join(kit, 'kit.css'),
      '/* @ref prodA,prodB,pin1,cosmos1 | Studio dark ground #14171a, cream ink #f5f2eb, brass #d4a348 */.rack-shell { background: #14171a; color: #f5f2eb; }\n/* @ref prodA,pin1 | Stage block */.rack-stage { border: 1px solid #d4a348; }\n/* @ref prodB,cosmos1 | Technical row */.spec-row { display: flex; }',
    )
  } else {
    write(path.join(kit, 'decisions.json'), {
      kind: 'game',
      sources,
      inventory: { stage: '#14171a' },
      rules: [
        {
          keys: ['stage'],
          values: ['#14171a'],
          sources: origs,
          reason: 'Dark studio playfield grounded in references',
        },
      ],
    })
    fs.writeFileSync(path.join(kit, 'stage.svg'), '<svg/>')
  }
  return { root, src, run, spec, kit, out, order, sources }
}

function ballot(run) {
  const rows = read(path.join(run, 'plan.json')).order.components.map((c) => ({
    axis: c.id,
    source: c.sources[0],
    region: 'region ' + c.id,
    standard: 'standard ' + c.id,
    observed:
      (fs.existsSync(path.join(run, 'proof.json')) ? 'rendered ' : 'kit ') +
      c.id +
      c.sources.map((s) => ' [' + s + ']').join(''),
    verdict: 'meets',
    repair: '',
  }))
  return { rows, verdict: 'accept', summary: 'Checked all axes' }
}

test('Supports modern curation platforms (cosmos, layers, godly) while keeping recency and balance', () => {
  const now = Date.parse('2026-12-28')
  const list = [
    { kind: 'web', id: 'w1', url: 'https://shop-a.example.org/' },
    { kind: 'web', id: 'w2', url: 'https://shop-b.example.org/' },
    {
      kind: 'art',
      id: 'p1',
      url: 'https://www.pinterest.com/pin/1234567/',
      observation: 'Creator One | 2026-10-01 | palette bands',
    },
    {
      kind: 'type',
      id: 'c1',
      url: 'https://www.cosmos.so/e/88776655',
      observation: 'Creator Two | 2026-11-12 | grotesque scale',
    },
    {
      kind: 'art',
      id: 'l1',
      url: 'https://layers.to/layers/rack-controls-2026',
      observation: 'Creator Three | 2026-12-01 | tactile slider',
    },
  ]
  assert.equal(balance.origins(list, 'web', now).size, 5)
  assert.equal(
    balance.origins(
      list.filter((s) => s.id !== 'p1'),
      'web',
      now,
    ).size,
    4,
  )
  assert.throws(
    () =>
      balance.origins(
        [
          ...list.slice(0, 2),
          list[3],
          {
            ...list[4],
            url: 'https://www.cosmos.so/e/88776656',
          },
        ],
        'web',
        now,
      ),
    /two independent social platforms/,
  )
})

test('Rejects ungrounded author prompts, missing premise, invented CSS classes, and JS styling escapes', (t) => {
  const { src, run, spec, kit, out, order } = makeBase(t, 'web', false)
  api.research(src, run, 'web', 'researcher')

  // 1. Missing premise fails
  const noPremise = { ...order }
  delete noPremise.premise
  write(path.join(spec, 'order.json'), noPremise)
  assert.throws(() => api.plan(run, spec, 'director'), /premise/)

  // 2. Prompt without reference citations / concrete examples fails
  write(path.join(spec, 'order.json'), order)
  const goodPrompt = fs.readFileSync(path.join(spec, 'prompt.md'), 'utf8')
  fs.writeFileSync(path.join(spec, 'prompt.md'), 'Make a clean modern website.')
  assert.throws(() => api.plan(run, spec, 'director'), /reference IDs/)
  fs.writeFileSync(
    path.join(spec, 'prompt.md'),
    'Use [prodA] and [pin1] nicely. Do not improvise.',
  )
  assert.throws(() => api.plan(run, spec, 'director'), /assembly examples/)
  fs.writeFileSync(path.join(spec, 'prompt.md'), goodPrompt)

  api.plan(run, spec, 'director')
  api.approve(run, kit)
  api.inspectKit(run, ballot(run), 'inspector')
  api.assign(run, out, 'author')

  // 3. Invented CSS class fails; js-* hook class and kit classes pass
  fs.writeFileSync(
    path.join(out, 'index.html'),
    '<link rel="stylesheet" href="./kit.css"><main class="rack-shell invented-hero">Hi</main>',
  )
  fs.writeFileSync(path.join(out, 'app.js'), 'console.log("ok")')
  assert.throws(() => api.complete(run, out), /approved kit CSS classes/)

  fs.writeFileSync(
    path.join(out, 'index.html'),
    '<link rel="stylesheet" href="./kit.css"><main class="rack-shell js-root"><section class="rack-stage">Hi</section></main>',
  )
  // 4. JS styling escape hatches fail
  for (const badJs of [
    'el.cssText = "color:red"',
    'el.setProperty("--bg", "#fff")',
    'document.createElementNS("http://www.w3.org/2000/svg", "svg")',
  ]) {
    fs.writeFileSync(path.join(out, 'app.js'), badJs)
    assert.throws(() => api.complete(run, out), /visual overrides/)
  }
  fs.writeFileSync(
    path.join(out, 'app.js'),
    'document.querySelector(".js-root")',
  )
  assert.equal(api.complete(run, out).passed, true)
})

test('Full-page web products require >=3 surfaces, screen-full/mobile-full captures, and blind anti-slop fields', (t) => {
  const { src, run, spec, kit, out, root } = makeBase(t, 'web', true)
  api.research(src, run, 'web', 'researcher')
  api.plan(run, spec, 'director')
  api.approve(run, kit)
  api.inspectKit(run, ballot(run), 'inspector')
  api.assign(run, out, 'author')
  fs.writeFileSync(
    path.join(out, 'index.html'),
    '<link rel="stylesheet" href="./kit.css"><main class="rack-shell"><section class="rack-stage"><div class="spec-row">A</div></section></main>',
  )
  fs.writeFileSync(path.join(out, 'app.js'), 'const ok = true')

  const shots = path.join(root, 'shots')
  fs.mkdirSync(shots)
  const writeShot = (name, w, h, seed) =>
    fs.writeFileSync(path.join(shots, name + '.png'), pngBuf(w, h, seed))
  writeShot('screen', 1440, 900, 1)
  writeShot('mobile', 390, 844, 2)
  writeShot('secondary', 1440, 900, 3)
  writeShot('secondary-mobile', 390, 844, 4)
  writeShot('cart', 1440, 900, 5)
  writeShot('cart-mobile', 390, 844, 6)
  // Missing screen-full.png and mobile-full.png fails!
  assert.throws(() => api.proof(run, shots), /screen-full\.png/)
  writeShot('screen-full', 1440, 2200, 7)
  writeShot('mobile-full', 390, 3100, 8)
  api.proof(run, shots)

  // Blind reading without anti-slop pre-commitment fields fails!
  assert.throws(
    () =>
      api.blind(
        run,
        { reading: 'Looks good', retest: 'Check mobile', verdict: 'accept' },
        'reader',
      ),
    /predictedDefault/,
  )
  api.blind(
    run,
    {
      reading:
        'Dark rack stage separates specs from controls cleanly across full page',
      predictedDefault:
        'White e-commerce grid with top nav hairline and sale pills',
      grayscaleRead:
        'Left rack column and bold studio stage keep silhouette distinct without color',
      slopRisks:
        'No generic hero or repeated decorative cards; footer links stay legible',
      retest: 'Verify mobile cart persistence after reload',
      verdict: 'accept',
    },
    'reader',
  )
  api.compare(run, ballot(run), 'judge')
  assert.equal(api.finish(run).passed, true)
})

test('Games require gameSpec (coreChoice, feelLoop, diegeticWorld, assetVariety, antiTriviality) and contact.png', (t) => {
  const { src, run, spec, kit, out, order, root } = makeBase(t, 'game', false)
  api.research(src, run, 'game', 'researcher')
  const noGameSpec = { ...order }
  delete noGameSpec.gameSpec
  write(path.join(spec, 'order.json'), noGameSpec)
  assert.throws(() => api.plan(run, spec, 'director'), /gameSpec/)
  write(path.join(spec, 'order.json'), order)

  api.plan(run, spec, 'director')
  api.approve(run, kit)
  api.inspectKit(run, ballot(run), 'inspector')
  api.assign(run, out, 'author')
  fs.writeFileSync(path.join(out, 'main.js'), 'export const play = () => 1')

  const shots = path.join(root, 'game-shots')
  fs.mkdirSync(shots)
  const w = (name, width, height, seed) =>
    fs.writeFileSync(
      path.join(shots, name + '.png'),
      pngBuf(width, height, seed),
    )
  w('screen', 1280, 720, 1)
  w('mobile', 390, 844, 2)
  w('setup', 1280, 720, 3)
  w('outcome', 1280, 720, 4)
  w('cleanPlay', 1280, 720, 5)
  assert.throws(() => api.proof(run, shots), /Missing view contact/)
  w('contact', 1280, 720, 6)
  api.proof(run, shots)
})

test('craft-web inspects below-the-fold contrast, distorted images, and unlabelled buttons', async (t) => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'cweb-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.writeFileSync(path.join(dir, 'sq.png'), pngBuf(200, 200, 9))
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    `<!doctype html><meta charset="utf-8"><style>
      body{margin:0;background:#ffffff;color:#111111;font:16px/1.4 sans-serif}
      .tall{height:1400px}
      .bad-below{color:#cccccc;background:#ffffff}
      .stretched{width:320px;height:80px;object-fit:fill;display:block}
    </style><div class="tall">Top ok</div>
    <p class="bad-below">Low contrast below the fold</p>
    <img class="stretched" src="sq.png" alt="stretched">
    <button type="button" style="width:40px;height:40px"></button>`,
  )
  const res = await renderChecks.web(dir, 'index.html')
  const desktop = res.states.find((s) => s.width === 1440)
  const names = desktop.renderChecks.issues.map((i) => i.name)
  assert.ok(
    desktop.renderChecks.belowFoldIssues > 0,
    'Must detect below-the-fold issues',
  )
  assert.ok(
    names.includes('check-text-contrast'),
    'Must catch below-the-fold low contrast',
  )
  assert.ok(
    names.includes('check-image-aspect'),
    'Must catch distorted object-fit:fill image',
  )
  assert.ok(
    names.includes('check-unlabelled-control'),
    'Must catch empty button without label',
  )
})

test('Rejects citing a non-UI surface/poster photo for buttons or inputs, and blocks native OS <select> leaks', async (t) => {
  const { src, run, spec, kit, order } = makeBase(t, 'web', false)
  api.research(src, run, 'web', 'researcher')

  // 1. Citing pin1 (covers: surfaces, playfield) for buttons MUST fail!
  const badButtons = structuredClone(order)
  badButtons.elementRefs.buttons.sources = ['pin1']
  write(path.join(spec, 'order.json'), badButtons)
  assert.throws(
    () => api.plan(run, spec, 'director'),
    /Source pin1 does not cover buttons/,
  )

  // 2. Missing elementRefs entirely MUST fail!
  const noElemRefs = structuredClone(order)
  delete noElemRefs.elementRefs
  write(path.join(spec, 'order.json'), noElemRefs)
  assert.throws(() => api.plan(run, spec, 'director'), /elementRefs/)

  // 3. Valid elementRefs passes plan, then native unstyled .rack-select in kit.css MUST fail kit-seal!
  write(path.join(spec, 'order.json'), order)
  api.plan(run, spec, 'director')
  const origCss = fs.readFileSync(path.join(kit, 'kit.css'), 'utf8')
  fs.writeFileSync(
    path.join(kit, 'kit.css'),
    origCss +
      '\n/* @ref prodA,pin1,cosmos1 | Unstyled select #14171a #f5f2eb #d4a348 missing appearance:none */\n.rack-select { background: #14171a; color: #f5f2eb; border: 1px solid #d4a348; }',
  )
  assert.throws(
    () => api.approve(run, kit),
    /Native <select> leak on \.rack-select/,
  )

  // 4. Adding appearance: none fixes kit-seal!
  fs.writeFileSync(
    path.join(kit, 'kit.css'),
    origCss +
      '\n/* @ref prodA,pin1,cosmos1 | Custom appearance:none select #14171a #f5f2eb #d4a348 */\n.rack-select { -webkit-appearance: none; appearance: none; background: #14171a; color: #f5f2eb; border: 1px solid #d4a348; }',
  )
  api.approve(run, kit)

  // 5. craft-web catches native OS <select> leak in rendered DOM and fails passed!
  const webDir = fs.mkdtempSync(
    path.join(require('node:os').tmpdir(), 'natsel-'),
  )
  t.after(() => fs.rmSync(webDir, { recursive: true, force: true }))
  fs.writeFileSync(
    path.join(webDir, 'index.html'),
    `<!doctype html><meta charset="utf-8"><style>
      body{margin:0;background:#111;color:#fff;font:16px sans-serif}
      .raw-sel{background:#eee;color:#111;border:1px solid #111;padding:6px 10px}
    </style><select class="raw-sel" aria-label="Sort"><option>Default</option></select>`,
  )
  const badRes = await renderChecks.web(webDir, 'index.html')
  assert.equal(badRes.passed, false)
  assert.ok(
    badRes.states[0].renderChecks.issues.some(
      (i) => i.name === 'check-native-control-leak',
    ),
  )
})

test('Rejects Frankenstein multi-hue palette sprawl and detects card control bloat and nested box clutter', async (t) => {
  const { src, run, spec, kit, order } = makeBase(t, 'web', false)
  api.research(src, run, 'web', 'researcher')

  // Cohesive lead mode with disciplined paletteBudget + measuredTokens
  const cohesive = structuredClone(order)
  cohesive.aestheticLead = 'prodA'
  cohesive.paletteBudget = {
    ground: '#0a0a0a',
    surface: '#141414',
    ink: '#f5f5f5',
    inkMuted: '#999999',
    accent: '#ffffff',
    source: 'prodA',
  }
  cohesive.measuredTokens = {
    source: 'prodA',
    displayFontSize: '48px',
    bodyFontSize: '16px',
    buttonHeight: '44px',
    buttonPadding: '0 22px',
    buttonRadius: '999px',
    sectionGap: '72px',
  }
  write(path.join(spec, 'order.json'), cohesive)
  write(path.join(kit, 'order.json'), cohesive)
  api.plan(run, spec, 'director')

  // 1. Frankenstein kit with 5 clashing chromatic background hues MUST fail kit-seal!
  const frankenCss = [
    '/* @ref prodA,prodB,pin1,cosmos1 | #0a0a0a #141414 #4f3136 #b6b7a2 #774820 #d85333 #e98801 #1d4ed8 #f5f5f5 */',
    '.rack-shell { background: #0a0a0a; color: #f5f5f5; }',
    '/* @ref prodA | plum band #4f3136 */ .rack-stage { background: #4f3136; }',
    '/* @ref pin1 | khaki band #b6b7a2 */ .b1 { background: #b6b7a2; }',
    '/* @ref pin1 | brown band #774820 */ .b2 { background: #774820; }',
    '/* @ref prodB | orange band #e98801 */ .b3 { background: #e98801; }',
    '/* @ref prodB | blue band #1d4ed8 */ .spec-row { background: #1d4ed8; }',
  ].join('\n')
  fs.writeFileSync(path.join(kit, 'kit.css'), frankenCss)
  assert.throws(
    () => api.approve(run, kit),
    /Clashing chromatic background hues/,
  )

  // 2. Clean cohesive monochrome + 1 accent kit passes kit-seal!
  const cleanCss = [
    '/* @ref prodA,prodB,pin1,cosmos1 | Cohesive monochrome studio #0a0a0a #141414 #f5f5f5 #1d4ed8 */',
    '.rack-shell { background: #0a0a0a; color: #f5f5f5; }',
    '/* @ref prodA,pin1 | Surface #141414 */ .rack-stage { background: #141414; }',
    '/* @ref prodB,cosmos1 | Accent #1d4ed8 */ .spec-row { background: #1d4ed8; }',
  ].join('\n')
  fs.writeFileSync(path.join(kit, 'kit.css'), cleanCss)
  api.approve(run, kit)

  // 3. craft-web flags card control bloat (>=5 buttons in article) and nested 4-sided box clutter!
  const clutterDir = fs.mkdtempSync(
    path.join(require('node:os').tmpdir(), 'clutter-'),
  )
  t.after(() => fs.rmSync(clutterDir, { recursive: true, force: true }))
  fs.writeFileSync(
    path.join(clutterDir, 'index.html'),
    `<!doctype html><meta charset="utf-8"><style>
      body{margin:0;background:#111;color:#fff;font:16px sans-serif}
      .box{border:1px solid #666;padding:12px}
      button{min-height:36px;padding:6px 10px;background:#222;color:#fff;border:1px solid #888}
    </style>
    <div class="box"><div class="box"><div class="box">Nested 3 deep</div></div></div>
    <article class="box">
      <button>Open</button><button>Play</button><button>Compare</button><button>Add</button><button>Save</button>
    </article>`,
  )
  const cRes = await renderChecks.web(clutterDir, 'index.html')
  const issues = cRes.states
    .find((s) => s.width === 1440)
    .renderChecks.issues.map((i) => i.name)
  assert.ok(
    issues.includes('check-card-control-bloat'),
    'Must detect bloated 5-button card',
  )
  assert.ok(
    issues.includes('check-border-box-clutter'),
    'Must detect 3-deep nested bordered boxes',
  )
})

test('New web commissions separate source geometry from the design adaptation', (t) => {
  const { src, run, spec, order } = makeBase(t, 'web', true)
  api.research(src, run, 'web', 'researcher')
  const submit = (data) => {
    write(path.join(spec, 'order.json'), data)
    return api.plan(run, spec, 'director')
  }
  for (const key of ['paletteBudget', 'measuredTokens', 'aestheticLead']) {
    const bad = structuredClone(order)
    delete bad[key]
    assert.throws(() => submit(bad), new RegExp(key))
  }
  const mt = order.measuredTokens
  mt.displayFontSize = '64.05px'
  mt.provenance.displayFontSize = {
    source: 'prodB',
    locator: '1440px product title h1',
    applied: '52px',
    reason: 'Fit the longer Cyrillic heading in one line',
  }
  for (const source of ['unregistered', 'pin1']) {
    const bad = structuredClone(order)
    bad.measuredTokens.provenance.displayFontSize.source = source
    assert.throws(() => submit(bad), /measurement source/)
  }
  for (const wrong of ['large', '-4px', '0px', '16px 16px', {}, true]) {
    const bad = structuredClone(order)
    bad.measuredTokens.displayFontSize = wrong
    assert.throws(() => submit(bad), /pixel values/)
  }
  const bad = structuredClone(order)
  delete bad.measuredTokens.provenance
  assert.throws(() => submit(bad), /measurement source/)
  submit(order)
})

test('A clipped cart blocks release while an intentionally scrollable category rail works', async (t) => {
  const root = fs.mkdtempSync(
    path.join(require('node:os').tmpdir(), 'nav-test-'),
  )
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const check = (overflow) => {
    fs.writeFileSync(
      path.join(root, 'index.html'),
      `<style>
      body{margin:0;overflow:hidden}nav{display:flex;overflow-x:${overflow}}
      button{flex:none;width:220px;height:44px}
    </style><nav><button>Каталог</button><button>Корзина 12</button></nav>`,
    )
    return renderChecks.web(root)
  }
  const cropped = await check('hidden')
  assert.equal(cropped.passed, false)
  assert.deepEqual(
    cropped.states
      .filter((s) =>
        s.renderChecks.issues.some((f) => f.name === 'clipped-navigation'),
      )
      .map((s) => s.width),
    [320, 390],
  )
  assert.equal((await check('auto')).passed, true)
})

test('Field and runtime measurements use the actual element and detect changed geometry', async (t) => {
  const { measure } = require('../plugins/appforge/lib/measure')
  const browser = await require('../plugins/appforge/lib/probe').launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.setContent(
    '<button style="height:44px;padding:0 12px">Сравнить</button>',
  )
  const data = await measure(page, {
    buttonHeight: 'button',
    buttonPadding: { selector: 'button', equals: '0 12px' },
  })
  assert.equal(data.buttonHeight.value, '44px')
  await assert.rejects(
    measure(page, {
      buttonHeight: { selector: 'button', equals: '40px' },
    }),
    /expected 40px, got 44px/,
  )
  await assert.rejects(
    measure(page, { unknown: 'button' }),
    /Unknown measured field/,
  )
})

test('Measurement report preserves the two responsive sizes and rejects ambiguous selectors', async (t) => {
  const { capture } = require('../plugins/appforge/lib/measure')
  const root = fs.mkdtempSync(
    path.join(require('node:os').tmpdir(), 'geometry-'),
  )
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const src = path.join(root, 'tour')
  fs.mkdirSync(src)
  fs.writeFileSync(
    path.join(src, 'index.html'),
    `<style>
    h1 { font-size: 64px } @media (max-width:680px) { h1 { font-size: 32px } }
    main { padding-bottom:40px }
  </style><main><h1>Route</h1><button>Map</button><button>Dates</button></main>`,
  )
  const measure = {
    displayFontSize: 'h1',
    sectionGap: { selector: 'main', property: 'paddingBottom', equals: '40px' },
  }
  const plan = { steps: [{ id: 'route', measure }] }
  const out = path.join(root, 'out')
  await capture(src, plan, out)
  const { states } = read(path.join(out, 'report.json'))
  assert.deepEqual(
    states.map((s) => s.measurements.displayFontSize.value),
    ['64px', '32px'],
  )
  for (const row of states) assert(fs.existsSync(path.join(out, row.file)))
  measure.buttonHeight = 'button'
  await assert.rejects(
    capture(src, plan, path.join(root, 'ambiguous')),
    /strict mode violation/,
  )
})
