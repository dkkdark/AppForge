const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { PNG } = require('pngjs')
const session = require('../plugins/appforge/lib/session')
const workflow = require('../plugins/appforge/lib/workflow')
const studioCheck = require('../plugins/appforge/lib/studio-check')
const refInspect = require('../plugins/appforge/lib/ref-inspect')
const mediaFetch = require('../plugins/appforge/lib/media-fetch')
const blender = require('../plugins/appforge/lib/blender')
const { write } = require('../plugins/appforge/lib/files')

// Exercise the exact stored 3.3 packet contract even as the default evolves.
// Only the fixture removes new flags, never a user's saved run.
function saved33(run, brief, options, coordinated) {
  // 3.3 saved its own two-author count in the journal.
  const status = session.start(run, brief, { directions: 2, ...options }, coordinated)
  const state = session.load(run)
  delete state.artDirection
  delete state.screenApproval
  workflow.syncState(state)
  write(path.join(run, 'session.json'), state)
  return status
}

function drawPng(file, w, h, seed, tint = null) {
  const img = new PNG({ width: w, height: h })
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if (tint) {
        img.data[i] = Math.min(255, Math.max(0, tint[0] + ((x + seed) % 15)))
        img.data[i + 1] = Math.min(255, Math.max(0, tint[1] + ((y + seed) % 15)))
        img.data[i + 2] = Math.min(255, Math.max(0, tint[2] + (((x ^ y) + seed) % 15)))
      } else {
        img.data[i] = (x * 3 + seed * 47) % 256
        img.data[i + 1] = (y * 5 + seed * 29) % 256
        img.data[i + 2] = ((x ^ y) + seed * 71) % 256
      }
      img.data[i + 3] = 255
    }
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, PNG.sync.write(img))
  return file
}

function makeLeanBenchmark(dir) {
  const today = new Date().toISOString().slice(0, 10)
  let seed = 1
  const add = (id, category, sector, url, creator) => {
    const image = `bench-${id}.png`
    drawPng(path.join(dir, image), 320, 240, seed++)
    return {
      id,
      category,
      sector,
      title: `Benchmark ${id}`,
      url,
      creator,
      date: today,
      image,
      observation: `Observed spatial and material craft on ${id}`,
      transfer: `Translate craft structure from ${id}`,
      avoid: `Do not copy branding of ${id}`,
    }
  }
  return [
    add('d1', 'direct', 'coffee-roaster', 'https://roaster-alpha.co/', 'Roaster Alpha'),
    add('d2', 'direct', 'coffee-roaster', 'https://roaster-beta.studio/', 'Roaster Beta'),
    add('a1', 'adjacent', 'architecture', 'https://snohetta-ref.com/', 'Snohetta'),
    add('a2', 'adjacent', 'type-foundry', 'https://dinamo-ref.com/', 'Dinamo'),
    add('s1', 'social', 'tactile-ui', 'https://x.com/ljyjeffrey/status/200001', 'Jeffrey Lin'),
    add('s2', 'social', 'controls', 'https://www.layers.to/layers/grids-controls-200002', 'Pedro Lopes'),
  ]
}

test('ref-inspect extracts Craft DNA (spatial model, H1/body ratio, blur/shadows, and live hover delta)', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-dna-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const pagePath = path.join(dir, 'ref.html')
  fs.writeFileSync(
    pagePath,
    `<!doctype html><html><head><meta charset="utf-8"><style>
      body{margin:0;background:#101214;color:#f5f5f3;font:16px/1.5 system-ui,sans-serif}
      header{position:fixed;top:0;left:0;right:0;height:64px;display:flex;align-items:center;justify-content:space-between;padding:0 32px;backdrop-filter:blur(12px)}
      header nav a{color:#f5f5f3;text-decoration:none;transition:opacity 180ms ease}
      header nav a:hover{opacity:0.6}
      .stage{position:relative;width:100vw;height:100vh;overflow:hidden}
      .stage svg{position:absolute;inset:0;width:100%;height:100%}
      .overlay{position:relative;z-index:2;padding:180px 48px}
      h1{font-size:72px;line-height:1.02;letter-spacing:-0.03em;margin:0 0 20px}
      button{background:#ffffff;color:#101214;border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:14px 26px;box-shadow:0 8px 24px rgba(0,0,0,.28);transition:background-color 160ms ease,transform 160ms ease}
      button:hover{background:#d7e3ff;transform:translateY(-2px)}
    </style></head><body>
      <header><strong>Atelier</strong><nav><a href="#work">Work</a></nav></header>
      <main class="stage">
        <svg viewBox="0 0 1440 900" preserveAspectRatio="none"><rect width="1440" height="900" fill="#182230"/></svg>
        <div class="overlay"><h1>Spatial Craft</h1><button type="button">Explore</button></div>
      </main>
    </body></html>`,
  )
  const report = await refInspect.inspectRef(pathToFileURL(pagePath).href)
  assert.equal(report.craftDna.spatialModel.heroLayout, 'full-bleed-integrated')
  assert.equal(report.craftDna.spatialModel.edgeToEdgeMedia, true)
  assert.ok(report.craftDna.spatialModel.textOverMediaCount >= 1)
  assert.equal(report.craftDna.typographyDna.h1ToBodyRatio, 4.5)
  assert.equal(report.craftDna.surfaceDna.usesBackdropBlur, true)
  assert.ok(report.craftDna.surfaceDna.radiiScale.includes(999))
  assert.ok(report.craftDna.interactionDna.primaryCtaHoverDelta.changedProps.includes('backgroundColor'))
})

test('studio-check --v3 allows layered composited hero aesthetics while catching real pixel low-contrast failures', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-v3check-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

  // Full-bleed dark gradient hero with white composited headline + frosted pill + arrow CTA (like The Class / Pentagram)
  const expressive = path.join(dir, 'expressive')
  fs.mkdirSync(expressive)
  fs.writeFileSync(
    path.join(expressive, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>
      body{margin:0;background:#111;color:#fff;font:16px/1.5 system-ui,sans-serif}
      main{min-height:100vh;background:linear-gradient(135deg,#0f172a,#1e293b);padding:80px 48px}
      h1{font-size:64px;margin:0 0 24px;color:#ffffff;text-shadow:0 2px 12px rgba(0,0,0,.35)}
      button{background:rgba(255,255,255,.14);backdrop-filter:blur(10px);color:#ffffff;border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:14px 26px;transition:transform 150ms ease}
      button:focus-visible{outline:2px solid #fff;outline-offset:3px}
      @media(prefers-reduced-motion:reduce){*{transition:none!important}}
    </style></head><body><main><h1>Exercise the body.</h1><button type="button">Try now →</button></main></body></html>`,
  )
  const goodRes = await studioCheck.run(expressive, 'index.html', {
    requireWebfont: false,
    mode: 'v3',
  })
  assert.equal(goodRes.passed, true, JSON.stringify(goodRes.blockingIssues))
  assert.equal(goodRes.aiTellsCount, 0)
  assert.equal(goodRes.compositedContrast[1440].failures.length, 0)

  // Low-contrast composited text over bright background MUST be detected by pixel sampling
  const badContrast = path.join(dir, 'bad-contrast')
  fs.mkdirSync(badContrast)
  fs.writeFileSync(
    path.join(badContrast, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>
      body{margin:0;background:#f5f5f5;font:16px/1.5 system-ui,sans-serif}
      main{min-height:100vh;background:linear-gradient(180deg,#fafafa,#efefef);padding:80px 48px}
      p{color:#d8d8d8;font-size:16px}
    </style></head><body><main><p>Hard to read text on bright gradient</p></main></body></html>`,
  )
  const badRes = await studioCheck.run(badContrast, 'index.html', {
    requireWebfont: false,
    mode: 'v3',
  })
  assert.ok(badRes.compositedContrast[1440].failures.length >= 1)
  assert.ok(badRes.advisoryIssues.some((i) => i.code === 'composited-low-contrast'))
})

test('kit-canvas-check validates tokens.json, tokens.css and interactive controls on Stage 1 Element Canvas', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-kitcheck-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;padding:32px;background:#fff;color:#111;font:16px system-ui}button,input,a{transition:opacity .15s;margin:6px}button{background:#111;color:#fff;border:0;padding:10px 18px}a{text-decoration:none;color:#111}</style>
    </head><body><h1>Kit</h1><nav><a href="#a">One</a><a href="#b">Two</a></nav><button>Primary</button><button>Secondary</button><input aria-label="Name"></body></html>`,
  )
  // Missing tokens.json and tokens.css -> fails
  const failRes = await studioCheck.checkKitCanvas(dir, 'index.html', {
    requireWebfont: false,
  })
  assert.equal(failRes.passed, false)
  assert.ok(failRes.blockingIssues.some((i) => i.code === 'missing-tokens-json'))
  assert.ok(failRes.blockingIssues.some((i) => i.code === 'missing-tokens-css'))

  write(path.join(dir, 'tokens.json'), {
    colors: {
      ground: '#FFFFFF',
      surface: '#F3F4F6',
      ink: '#111111',
      accent: '#1434A4',
    },
    typography: {
      display: { family: 'Unbounded', weight: 300, size: 48 },
      body: { family: 'Golos Text', weight: 400, size: 16 },
    },
    radii: { control: 10 },
    motion: { fast: '150ms cubic-bezier(0.22,1,0.36,1)' },
  })
  fs.writeFileSync(path.join(dir, 'tokens.css'), ':root{--ground:#fff;--ink:#111;--accent:#1434A4}')
  const passRes = await studioCheck.checkKitCanvas(dir, 'index.html', {
    requireWebfont: false,
  })
  assert.equal(passRes.passed, true, JSON.stringify(passRes.blockingIssues))
  assert.equal(passRes.kitCanvas, true)
  assert.equal(passRes.tokenSummary.colors, 4)
})

test('media-grade detects clashing color temperatures vs coherent photo sets and blender-rig emits AgX script', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-media-grade-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const clashDir = path.join(dir, 'clash')
  drawPng(path.join(clashDir, 'warm.png'), 120, 90, 1, [220, 170, 110])
  drawPng(path.join(clashDir, 'cold.png'), 120, 90, 2, [100, 145, 220])
  const clash = await mediaFetch.analyzeCohesion(clashDir)
  assert.equal(clash.cohesive, false)
  assert.ok(clash.warmthSpread > 50)

  const matchDir = path.join(dir, 'match')
  drawPng(path.join(matchDir, 'a.png'), 120, 90, 1, [190, 185, 175])
  drawPng(path.join(matchDir, 'b.png'), 120, 90, 2, [182, 178, 170])
  const matched = await mediaFetch.analyzeCohesion(matchDir)
  assert.equal(matched.cohesive, true)

  const rig = blender.writeStudioRig(path.join(dir, 'studio_rig.py'))
  const src = fs.readFileSync(rig.rigFile, 'utf8')
  assert.match(src, /AgX/)
  assert.doesNotMatch(src, /use_nodes/)
})

function measuredStyle(source) {
  return {
    source,
    field: [0, 0, 320, 220],
    colors: [
      { role: 'ground', rect: [0, 0, 10, 10], printed: '' },
      { role: 'ink', rect: [11, 11, 6, 6], printed: '' },
    ],
    display: {
      rect: [10, 10, 104, 28],
      sourceName: source === 's2' ? 'Art Face' : 'Unbounded',
      traits: 'wide',
      match: 'exact',
    },
    body: {
      rect: [10, 54, 104, 23],
      sourceName: 'Golos Text',
      traits: 'open',
      match: 'exact',
    },
  }
}
function drawReference(file, seed, game, sheet = false) {
  const img = new PNG({ width: sheet ? 1200 : 320, height: sheet ? 800 : 240 })
  const [ink, paper] = game ? [0x1e1a16ff, 0xe8e2d6ff] : [0x1434a4ff, 0xffffffff]
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++) {
      const isInk =
        (sheet && y > 420 && y < 550 && x < 980) ||
        (x > 470 && x < 530 && y < 110) ||
        (x >= 10 &&
          x < 114 &&
          ((y >= 10 && y < 36 && (x - 10) % 24 < 8) || (y >= 54 && y < 76 && (x - 10) % 18 < 5))) ||
        (y >= 90 && y < 145 && x >= 12 + seed && x < 100 + seed) ||
        (x > 140 && x < 280 && y > 95 && y < 160 && x % 8 < 3)
      img.data.writeUInt32BE(isInk ? ink : paper, 4 * (x + y * img.width))
    }
  fs.writeFileSync(file, PNG.sync.write(img))
  return file
}

function brandStage(dir, run, dispatch, game = false) {
  const batch = path.join(dir, 'packet-brand')
  session.pack(run, batch)
  assert.deepEqual(session.packet(run).pending, ['brand-1', 'brand-2'])
  const pkt = session.packet(run, 'brand-1')
  assert.equal(pkt.data.study.sourceId, 's1')
  assert.equal(pkt.data.userReferences.length, game ? 0 : 1)
  assert.equal(pkt.schema.properties.userLessons.minItems, game ? 0 : 1)
  assert.equal(pkt.data.sources[0].transfer, undefined)
  assert.throws(() => session.packet(run, 'kit-1'), /pending/)
  const work = path.join(dir, 'artwork')
  fs.mkdirSync(path.join(work, 'src'), { recursive: true })
  const make = (seed) => {
    const second = game && seed === 2
    drawReference(path.join(work, 'sheet.png'), seed, game && !second, true)
    const font = Buffer.alloc(500)
    font.write('wOF2')
    if (second) font[5] = 12
    fs.writeFileSync(path.join(work, 'src/face.woff2'), font)
    drawPng(path.join(work, 'trials.png'), 320, 180, seed + 7)
    fs.writeFileSync(path.join(work, 'src/mark.svg'), '<svg>' + seed + '</svg>')
    const cite = (sourceId, x) => ({
      sourceId,
      sourceRect: [0, 0, 120, 100],
      boardRect: [x, 0, 190, 200],
      observed: 'Offset baseline',
      transformed: 'Rotated imprint',
      rejected: 'Centered seal',
    })
    const response = {
      name: 'Trial ' + seed,
      idea: 'Sheet',
      board: 'sheet.png',
      editable: 'src',
      mark: 'mark.svg',
      trials: 'trials.png',
      palette: game && !second ? ['#E8E2D6', '#1E1A16'] : ['#FFFFFF', '#1434A4'],
      textFamily: 'Golos Text',
      typeVerdict: 'Cap width',
      typeProof: {
        display: {
          rect: [10, 10, 104, 28],
          family: second ? 'Art Face' : 'Unbounded',
          weight: 300,
          file: 'face.woff2',
          reason: 'width',
        },
        body: {
          rect: [10, 54, 104, 23],
          family: 'Golos Text',
          weight: 400,
          file: 'face.woff2',
          reason: 'open',
        },
      },
      interaction: {
        flowIndex: 0,
        object: 'lot',
        mechanism: seed === 1 ? 'move seal' : 'hinge',
        before: 'Open',
        after: 'Stamped',
        beforeRect: [800, 400, 80, 110],
        afterRect: [800, 510, 80, 110],
      },
      signatureRule: 'Cut',
      exception: 'Thin strokes',
      decisions: {
        composition: cite('s1', 0),
        imagery: cite('s2', 480),
        action: { ...cite('d1', 800), boardRect: [800, 400, 190, 240] },
      },
      large: seed === 3 || second ? [680, 100, 480, 500] : [0, 300, 480, 500],
      small: [600, 400, 120, 100],
      nameCovered: 'Angle still visible',
      userLessons: game ? [] : ['The name is drawn by hand'],
    }
    return response
  }
  for (const n of [1, 2]) {
    const id = 'brand-' + n,
      actor = 'artist-' + n
    session.assign(run, id, actor)
    const file = path.join(work, 'result.json')
    const submit = (d) => {
      write(file, d)
      return session.submit(run, id, file, actor)
    }
    if (n === 1) {
      let invalid = make(n)
      invalid.decisions.imagery.sourceRect[0] = 3000
      assert.throws(
        () => require('../plugins/appforge/lib/brand-board').checkPacket(pkt, invalid, work),
        /in-bounds/,
      )
      assert.throws(() => submit(invalid), /in-bounds/)
      invalid = make(n)
      invalid.decisions.imagery.sourceId = 's1'
      assert.throws(() => submit(invalid), /two creator platforms/)
      invalid = make(n)
      invalid.interaction.flowIndex = 200
      assert.throws(() => submit(invalid), /real coreFlows/)
      invalid = make(n)
      invalid.interaction.flowIndex = 1
      assert.throws(() => submit(invalid), /assigned study/)
      invalid = make(n)
      invalid.interaction.afterRect = invalid.interaction.beforeRect
      assert.throws(() => submit(invalid), /two different product states/)
      invalid = make(n)
      invalid.palette[0] = '#fddfab'
      assert.throws(() => submit(invalid), /anchor palette/)
      invalid = make(n)
      invalid.typeProof.display.family = 'Fallback'
      assert.throws(() => submit(invalid), /named display/)
      invalid = make(n)
      drawPng(path.join(work, 'sheet.png'), 1200, 800, 55)
      assert.throws(() => submit(invalid), /rendered pixels/)
    } else {
      assert.throws(() => submit(make(1)), /distinct or revised/)
      const bad = make(2)
      bad.interaction.mechanism = 'Move seal'
      assert.throws(() => submit(bad), /different interaction mechanism/)
    }
    submit(make(n))
  }
  const critique = {
    compositionComparison: 'Distinct focal positions',
    motifs: {
      'brand-1/brand-2': {
        comparison: 'A moving edge versus an unfolding corner',
        verdict: 'different',
        constraint: '',
      },
    },
    layoutConstraint: '',
    actionComparison: 'Different motion and silhouette',
    fidelity: Object.fromEntries(
      ['brand-1', 'brand-2'].map((k) => [
        k,
        {
          color: 'Paper matches',
          type: 'Matched height',
          productFit: 'Tangible',
          verdict: 'match',
        },
      ]),
    ),
    observations: { 'brand-1': 'Cut', 'brand-2': 'Ink' },
    recommended: 'brand-2',
    revisions: [],
  }
  assert.equal(session.packet(run).stage, 'curator')
  if (!game) {
    const bad = structuredClone(critique)
    bad.fidelity['brand-2'].verdict = 'generic'
    assert.throws(() => dispatch('curator', 'eyes-1', bad, dir), /for revision/)
    const corrected = path.join(dir, 'curator-edited.json')
    write(corrected, critique)
    assert.throws(() => session.submit(run, 'curator', corrected, 'eyes-1'), /Repeated board composition/)
    assert.deepEqual(session.packet(run, 'curator').data.layoutCollisions, [['brand-1', 'brand-2']])
    write(corrected, {
      ...bad,
      revisions: [{ slot: 'brand-2', fix: 'Replace default lettering' }],
    })
    const retry = session.submit(run, 'curator', corrected, 'eyes-1')
    assert.deepEqual(retry.pending, ['brand-2'])
    assert.equal(session.packet(run, 'brand-2').data.feedback, 'Replace default lettering')
    dispatch('brand-2', 'artist-3', make(3), work)
  }
  const gate = dispatch('curator', 'eyes-2', critique, dir)
  assert.equal(gate.stage, 'choice-kit')
  assert.equal(gate.brandComparison.options.length, 2)
  assert.ok(fs.existsSync(gate.brandComparison.options[0].evidence))
  const copy = require('../plugins/appforge/lib/brand-gallery').portable(
    session.load(run),
    path.join(dir, 'private'),
  )
  assert.ok(fs.existsSync(path.join(dir, 'private/A/before.png')))
  assert.ok(fs.existsSync(path.join(dir, 'private/B/field.png')))
  assert.ok(!fs.readFileSync(copy.index, 'utf8').includes(dir))
  assert.equal(gate.figmaPlan.stage, 'brand')
  assert.match(fs.readFileSync(gate.figmaPlan.scriptPath, 'utf8'), /createVariableCollection/)
  session.recordFigma(
    run,
    'AbC123DeF456',
    'https://www.figma.com/design/AbC123DeF456?node-id=1-2',
    'brand',
    '1:2',
  )
  assert.match(fs.readFileSync(gate.brandComparison.index, 'utf8'), /figma\.com\/design\/AbC123DeF456/)
  return gate
}

function sendSelectedKit(run, dir, slot, kit) {
  const b = session.packet(run, slot).data.approvedBrand
  assert.ok(b.board.endsWith('board.png'))
  session.pack(run, path.join(dir, 'pack-kit'))
  session.assign(run, slot, 'agent-' + slot)
  const response = path.join(kit.w, 'res.json')
  write(response, kit.payload)
  const send = () => session.submit(run, slot, response, 'agent-' + slot)
  assert.throws(send, /original approved mark/)
  fs.copyFileSync(path.join(b.editable, b.mark), path.join(kit.w, 'kit', 'mark.svg'))
  assert.throws(send, /original display asset/)
  fs.copyFileSync(path.join(b.editable, 'face.woff2'), path.join(kit.w, 'kit', 'face.woff2'))
  const tokenPath = path.join(kit.w, 'kit', 'tokens.json')
  const tokens = JSON.parse(fs.readFileSync(tokenPath, 'utf8'))
  write(tokenPath, { ...tokens, typography: {} })
  assert.throws(send, /reading family/)
  write(tokenPath, { ...tokens, colors: {} })
  assert.throws(send, /brand colors/)
  write(tokenPath, tokens)
  const status = send()
  assert.equal(status.figmaPlan.images.length, 1)
  const script = fs.readFileSync(status.figmaPlan.scriptPath, 'utf8')
  assert.match(script, /UPLOAD_MOBILE/)
  assert.doesNotMatch(script, /Primary \/ Default/)
  return status
}

test('AppForge 3.3 staged pipeline runs full 3-gate web product workflow with automatic Figma sync and export', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-v3-web-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const run = path.join(dir, 'run')

  const ref = drawReference(path.join(dir, 'reference.png'), 1, false)
  const st0 = saved33(
    run,
    'Сайт кофейного обжарщика в Москве',
    {
      scope: 'product',
      manual: true,
      brandReferences: [ref],
      referenceMode: 'identity',
    },
    true,
  )
  assert.ok(!session.packet(run, 'discover').schema.properties.postures)
  assert.equal(st0.stage, 'discover')
  assert.equal(session.load(run).preview, 'staged')
  assert.equal(session.load(run).protocol, 'appforge/3')

  const dispatch = (id, actor, payload, workDir) => {
    const batch = path.join(dir, `pack-${id}-${actor}`)
    if (!fs.existsSync(batch)) session.pack(run, batch)
    session.assign(run, id, actor)
    const file = path.join(workDir, `${id}-${actor}.json`)
    write(file, payload)
    return session.submit(run, id, file, actor)
  }

  // 0. Discover
  const stRes = dispatch(
    'discover',
    'ag-disc',
    {
      purpose: 'Help home baristas choose roasted coffee lots and set delivery cadence',
      medium: 'web',
      audience: ['Specialty coffee drinkers in Moscow'],
      journeys: [
        {
          id: 'order',
          goal: 'Pick roast and grind',
          success: 'Order saved',
          recovery: 'Edit lot',
        },
      ],
      realViews: ['hero', 'lots', 'brew-guide', 'subscription'],
      coreFlows: ['Compare flavor notes', 'Configure bag weight and grind'],
      constraints: ['Russian copy', 'Local sample data'],
      unknowns: ['Exact shipping zones'],
    },
    dir,
  )
  assert.equal(stRes.stage, 'research')

  // 0b. Research (6 lean high-craft benchmarks + Craft DNA)
  const resDir = path.join(dir, 'res')
  fs.mkdirSync(resDir)
  const bench = makeLeanBenchmark(resDir)
  const stKit = dispatch(
    'research',
    'ag-res',
    {
      scouting: bench,
      moodBoard: [
        {
          id: 'a1',
          whyStrong: 'Pure architectural daylight',
          craftLesson: 'Full-width editorial rhythm',
          craftDnaSummary: 'h1/body 4.2x, #FFFFFF ground, 0 hero cards',
          avoid: 'Hidden menu',
        },
        {
          id: 'a2',
          whyStrong: 'Stage + edge rail authority',
          craftLesson: 'Vertical index + integrated controls',
          craftDnaSummary: 'edge-rail header, #EAEAE6 stage, 999px pills',
          avoid: 'Tiny 9px body',
        },
        {
          id: 's1',
          whyStrong: 'Tactile modern control physics',
          craftLesson: 'Crisp layered surface depth',
          craftDnaSummary: '1px inner border, 160ms spring hover',
          avoid: 'Dense dashboard',
        },
      ],
      directions: [
        {
          study: {
            origin: 'Edge of the printing plate',
            sourceId: 's1',
            flowIndex: 0,
            structure: 'Framed leading edge',
            decision: 'Position',
          },
          leadIds: ['s1', 'a1'],
          style: measuredStyle('user:1'),
        },
        {
          study: {
            origin: 'Folded corner of a sheet',
            sourceId: 's2',
            flowIndex: 0,
            structure: 'Tall central stack',
            decision: 'Rotation',
          },
          leadIds: ['s2', 'a2'],
          style: measuredStyle('user:1'),
        },
      ],
    },
    resDir,
  )
  assert.equal(stKit.stage, 'brand')
  brandStage(dir, run, dispatch)
  assert.deepEqual(session.submit(run, 'select', 'B', 'Keep button radius at 10px').pending, ['kit-2'])
  const makeKit = (slot, seed) => {
    const w = path.join(dir, `${slot}-w`)
    const kDir = path.join(w, 'kit')
    fs.mkdirSync(path.join(kDir, 'media'), { recursive: true })
    fs.writeFileSync(
      path.join(kDir, 'index.html'),
      `<!doctype html><html><body><h1>${slot}</h1></body></html>`,
    )
    fs.writeFileSync(path.join(kDir, 'tokens.css'), ':root{--ground:#fff;--accent:#1434A4}')
    write(path.join(kDir, 'tokens.json'), {
      colors: {
        ground: '#FFFFFF',
        surface: '#F3F4F6',
        ink: '#111111',
        accent: '#1434A4',
      },
      typography: {
        display: { family: 'Unbounded', weight: 300, size: 52 },
        body: { family: 'Golos Text', weight: 400, size: 16 },
      },
      radii: { control: 10, card: 16 },
    })
    drawPng(path.join(kDir, 'media/hero.png'), 320, 200, seed)
    drawPng(path.join(w, 'kit-desktop.png'), 420, 300, seed + 1)
    drawPng(path.join(w, 'kit-mobile.png'), 200, 380, seed + 2)
    write(path.join(w, 'kit-check.json'), {
      passed: true,
      blockingCount: 0,
      kitCanvas: true,
      states: [{ width: 390 }, { width: 1440 }],
    })
    return {
      w,
      payload: {
        thesis: `Tactile element canvas for ${slot}`,
        posture: slot === 'kit-1' ? 'Daylight Roastery Ledger' : 'Chromatic Roaster Stage',
        kitDir: 'kit',
        entry: 'index.html',
        desktop: 'kit-desktop.png',
        mobile: 'kit-mobile.png',
        fontsBundled: [
          {
            family: 'Unbounded',
            role: 'display',
            source: 'font-fetch',
            scriptVerified: 'cyrillic + ₽',
          },
        ],
        mediaProof: {
          kind: 'photography',
          summary: 'Color-graded roastery daylight study',
          assets: ['media/hero.png'],
        },
        elementInventory: ['palette-surfaces', 'buttons-all-states', 'navigation-menu', 'inputs-toggles'],
        kitCheck: 'kit-check.json',
      },
    }
  }
  const stCompose = sendSelectedKit(run, dir, 'kit-2', makeKit('kit-2', 40))
  assert.equal(stCompose.stage, 'compose')
  assert.deepEqual(stCompose.pending, ['compose'])
  const compPkt = session.packet(run, 'compose')
  assert.equal(compPkt.data.approvedKit.slot, 'kit-2')
  assert.equal(compPkt.data.approvedKit.userSteeringNotes, 'Keep button radius at 10px')

  // 2. Stage 2: Key Screen Composition
  const makeCompose = (rev) => {
    const w = path.join(dir, `compose-r${rev}`)
    const cDir = path.join(w, 'compose')
    fs.mkdirSync(cDir, { recursive: true })
    fs.writeFileSync(
      path.join(cDir, 'index.html'),
      `<!doctype html><html><body><h1>Stage 2 r${rev}</h1></body></html>`,
    )
    drawPng(path.join(w, 'r1.png'), 360, 225, 70 + rev)
    drawPng(path.join(w, 'screen.png'), 360, 225, 80 + rev * 5)
    drawPng(path.join(w, 'mobile.png'), 190, 360, 90 + rev * 5)
    drawPng(path.join(w, 'secondary.png'), 360, 225, 100 + rev * 5)
    write(path.join(w, 'check.json'), {
      mode: 'v3',
      passed: true,
      blockingCount: 0,
      states: [{ width: 320 }, { width: 390 }, { width: 768 }, { width: 1440 }],
    })
    return {
      w,
      payload: {
        thesis: `Full-bleed key screen composition rev ${rev}`,
        posture: 'Chromatic Roaster Stage',
        composeDir: 'compose',
        entry: 'index.html',
        screen: 'screen.png',
        mobile: 'mobile.png',
        secondary: 'secondary.png',
        iterations: [
          {
            round: 1,
            screen: 'r1.png',
            critiqueAgainstRefs: 'Needed stronger optical scale tension',
            upgradeApplied: 'Integrated live roast dial onto full-bleed stage',
          },
          {
            round: 2,
            screen: 'screen.png',
            critiqueAgainstRefs: 'Matches reference layering and breathing room',
            upgradeApplied: 'Calibrated pixel contrast and mobile bottom bar',
          },
        ],
        compositionNotes: {
          spatialSystem: 'Edge rail + full-bleed concrete-cobalt stage',
          elementFidelity: '100% Stage 1 kit-2 tokens and 10px control radius',
          mediaAndLight: 'Unified directional daylight photography',
          typographyAndRhythm: 'Unbounded 4.2x scale contrast with Golos Text',
          signatureInteraction: 'Live interactive roast dial switching tasting profile on frame 1',
        },
        engineeringCheck: 'check.json',
      },
    }
  }
  const c1 = makeCompose(1)
  const stCritic = dispatch('compose', 'ag-compose-1', c1.payload, c1.w)
  assert.equal(stCritic.stage, 'critic')

  // Critic rejects invalid pass when leagueParity === below-references, then requests surgical revision
  const critBatch1 = path.join(dir, 'pack-crit-1')
  session.pack(run, critBatch1)
  session.assign(run, 'critic', 'ag-crit-1')
  const badCrit = {
    leagueParity: 'below-references',
    kitFidelity: 'faithful',
    axes: {
      elementCraft: 'Crisp controls',
      mediaAndLight: 'Flat lighting',
      spatialComposition: 'Separated boxes',
      typographyAndRhythm: 'Good Cyrillic',
      interactiveVitality: 'Working dial',
    },
    strongestReferenceGap: 'Dinamo stage has deeper tactile separation',
    decision: 'pass',
    artDirectionFix: '',
  }
  write(path.join(dir, 'bad-crit.json'), badCrit)
  assert.throws(
    () => session.submit(run, 'critic', path.join(dir, 'bad-crit.json'), 'ag-crit-1'),
    /must be marked decision: "revise"/,
  )

  const revCrit = {
    ...badCrit,
    decision: 'revise',
    artDirectionFix: 'Integrate headline and roast dial into a single unified stage without split boxes',
  }
  write(path.join(dir, 'rev-crit.json'), revCrit)
  const stRevComp = session.submit(run, 'critic', path.join(dir, 'rev-crit.json'), 'ag-crit-1')
  assert.equal(stRevComp.stage, 'compose')

  // Revised Stage 2 passes critic -> User Gate #2 (`choice-screen`)!
  const c2 = makeCompose(2)
  dispatch('compose', 'ag-compose-2', c2.payload, c2.w)
  const stGate2 = dispatch(
    'critic',
    'ag-crit-2',
    {
      leagueParity: 'matches-or-exceeds',
      kitFidelity: 'faithful',
      axes: {
        elementCraft: '100% faithful to approved kit-2 tactile buttons and tokens',
        mediaAndLight: 'Cohesive lighting with crisp shadows',
        spatialComposition: 'Unified architectural stage with generous air',
        typographyAndRhythm: 'Authoritative Cyrillic scale contrast',
        interactiveVitality: 'Live roast dial visibly transforms stage state',
      },
      strongestReferenceGap: 'Dinamo still has slightly richer custom micro-motion on hover scrub',
      decision: 'pass',
      artDirectionFix: '',
    },
    dir,
  )
  assert.equal(stGate2.stage, 'choice-screen')
  assert.ok(fs.existsSync(stGate2.screenComparison.index))
  assert.ok(fs.existsSync(stGate2.figmaPlan.scriptPath))

  // User approves Stage 2 Key Screen -> Stage 3 Build!
  const stBuild = session.submit(run, 'select', 'approve')
  assert.equal(stBuild.stage, 'build')

  // 3. Stage 3: Full Product Build + Art & Technical Review
  const bDir = path.join(dir, 'build-w')
  const prod = path.join(bDir, 'product')
  fs.mkdirSync(prod, { recursive: true })
  fs.writeFileSync(
    path.join(prod, 'index.html'),
    '<!doctype html><html><body><h1>Complete Coffee Store</h1></body></html>',
  )
  drawPng(path.join(bDir, 'screen.png'), 360, 225, 130)
  drawPng(path.join(bDir, 'mobile.png'), 190, 360, 131)
  drawPng(path.join(bDir, 'secondary.png'), 360, 225, 132)
  write(path.join(bDir, 'check.json'), {
    mode: 'v3',
    passed: true,
    blockingCount: 0,
    states: [{ width: 320 }, { width: 390 }, { width: 768 }, { width: 1440 }],
  })
  const stRev = dispatch(
    'build',
    'ag-build',
    {
      source: 'product',
      entry: 'index.html',
      engineeringCheck: 'check.json',
      screen: 'screen.png',
      mobile: 'mobile.png',
      secondary: 'secondary.png',
      summary: 'Expanded Stage 1 kit + Stage 2 key screen into all 4 views with localStorage persistence',
      limitations: ['Local sample catalog'],
    },
    bDir,
  )
  assert.equal(stRev.stage, 'review')
  assert.deepEqual(stRev.pending, ['art', 'technical'])

  const rBatch = path.join(dir, 'pack-rev')
  session.pack(run, rBatch)
  session.assign(run, 'art', 'ag-art')
  session.assign(run, 'technical', 'ag-tech')
  write(path.join(dir, 'art.json'), {
    verdict: 'accept',
    fidelitySummary: 'All secondary sections match Stage 1 kit and Stage 2 bar',
    findings: [],
    fixes: [],
  })
  write(path.join(dir, 'tech.json'), {
    verdict: 'accept',
    fidelitySummary: 'Persistence, keyboard focus, and 4 widths pass cleanly',
    findings: [],
    fixes: [],
  })
  session.submit(run, 'art', path.join(dir, 'art.json'), 'ag-art')
  const stDone = session.submit(run, 'technical', path.join(dir, 'tech.json'), 'ag-tech')
  assert.equal(stDone.stage, 'complete')

  const audit = workflow.audit(session.load(run))
  assert.equal(audit.done, true)
  const exportDir = path.join(dir, 'final-export')
  const review = workflow.deliver(session.load(run), exportDir)
  assert.ok(fs.existsSync(review.report))
  assert.ok(fs.existsSync(review.portfolio))
  assert.ok(fs.existsSync(review.decisions))
})

test('AppForge 3.3 staged pipeline supports Games (Stage 1 Model+HUD Kit -> Stage 2 Play/cleanPlay -> design export)', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-v3-game-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const run = path.join(dir, 'run')

  const st0 = saved33(run, '3D tactical puzzle game in Godot', { scope: 'design', manual: true }, true)
  assert.equal(st0.stage, 'discover')
  assert.equal(session.load(run).preview, 'staged')
  assert.ok(session.load(run).game)

  const dispatch = (id, actor, payload, workDir) => {
    const batch = path.join(dir, `pack-${id}-${actor}`)
    if (!fs.existsSync(batch)) session.pack(run, batch)
    session.assign(run, id, actor)
    const file = path.join(workDir, `${id}-${actor}.json`)
    write(file, payload)
    return session.submit(run, id, file, actor)
  }

  dispatch(
    'discover',
    'g-disc',
    {
      purpose: 'Tactical 3D tile shifting puzzle with diegetic stone weights',
      medium: 'game',
      audience: ['Tactical puzzle players'],
      journeys: [
        {
          id: 'turn',
          goal: 'Slide stone and trigger chain',
          success: 'Clear board',
          recovery: 'Undo move',
        },
      ],
      realViews: ['title', 'playfield', 'outcome'],
      coreFlows: ['Select stone', 'Trigger weighted slide'],
      constraints: ['Godot 4 3D'],
      unknowns: ['Camera tilt'],
      gameSpec: {
        engine: 'Godot',
        dimensions: 3,
        coreLoop: 'Tilt and slide counterweights',
        inputMode: 'touch and mouse',
      },
    },
    dir,
  )

  const resDir = path.join(dir, 'res')
  fs.mkdirSync(resDir)
  dispatch(
    'research',
    'g-res',
    {
      scouting: makeLeanBenchmark(resDir).map((r, i) => {
        if (r.category === 'social') drawReference(path.join(resDir, r.image), i, r.id === 's1')
        return r
      }),
      moodBoard: [
        {
          id: 'a1',
          whyStrong: 'Clean architectural light',
          craftLesson: 'Readable cast shadows',
          craftDnaSummary: 'directional key light, calm ground',
          avoid: 'Noisy textures',
        },
        {
          id: 'a2',
          whyStrong: 'High-contrast cobalt stage',
          craftLesson: 'Crisp numeric HUD',
          craftDnaSummary: 'minimal HUD chrome',
          avoid: 'Tiny labels',
        },
        {
          id: 's1',
          whyStrong: 'Tactile press response',
          craftLesson: 'Spring button feel',
          craftDnaSummary: 'layered shadow press',
          avoid: 'Clutter',
        },
      ],
      directions: [
        {
          study: {
            origin: 'Edge of the printing plate',
            sourceId: 's1',
            flowIndex: 0,
            structure: 'Framed leading edge',
            decision: 'Position',
          },
          leadIds: ['s1', 'a1'],
          style: measuredStyle('s1'),
        },
        {
          study: {
            origin: 'Folded corner of a sheet',
            sourceId: 's2',
            flowIndex: 0,
            structure: 'Tall central stack',
            decision: 'Rotation',
          },
          leadIds: ['s2', 'a2'],
          style: measuredStyle('s2'),
        },
      ],
    },
    resDir,
  )

  const makeGameKit = (slot, seed) => {
    const w = path.join(dir, `${slot}-gw`)
    const kDir = path.join(w, 'kit')
    fs.mkdirSync(path.join(kDir, 'models'), { recursive: true })
    fs.writeFileSync(
      path.join(kDir, 'index.html'),
      `<!doctype html><html><body><h1>${slot}</h1></body></html>`,
    )
    write(path.join(kDir, 'tokens.json'), {
      colors: {
        ground: '#E8E2D6',
        stone: '#B9A990',
        ink: '#1E1A16',
        accent: '#C85A28',
      },
      typography: {
        display: { family: 'Unbounded', weight: 300, size: 42 },
        hud: { family: 'Golos Text', weight: 400, size: 16 },
      },
    })
    drawPng(path.join(kDir, 'models/turnaround.png'), 320, 240, seed)
    drawPng(path.join(w, 'kit-desktop.png'), 420, 300, seed + 1)
    drawPng(path.join(w, 'kit-mobile.png'), 200, 380, seed + 2)
    write(path.join(w, 'kit-check.json'), {
      passed: true,
      blockingCount: 0,
      kitCanvas: true,
      medium: 'game',
      states: [{ width: 390 }, { width: 1440 }],
    })
    return {
      w,
      payload: {
        thesis: `3D model turnaround & HUD kit for ${slot}`,
        posture: slot === 'kit-1' ? 'Sunlit Travertine Diorama' : 'Cobalt Lacquer Automaton',
        kitDir: 'kit',
        entry: 'index.html',
        desktop: 'kit-desktop.png',
        mobile: 'kit-mobile.png',
        fontsBundled: [
          {
            family: 'Unbounded',
            role: 'display',
            source: 'font-fetch',
            scriptVerified: 'latin + digits',
          },
        ],
        mediaProof: {
          kind: 'blender-3d',
          summary: 'Cycles AgX 3-point turntable of stone & brass weights',
          assets: ['models/turnaround.png'],
        },
        elementInventory: [
          'hero-stone-model',
          'brass-weight-prop',
          'silhouette-strip',
          'hud-buttons-and-counter',
        ],
        kitCheck: 'kit-check.json',
      },
    }
  }

  brandStage(dir, run, dispatch, true)
  assert.deepEqual(session.submit(run, 'select', 'A').pending, ['kit-1'])
  sendSelectedKit(run, dir, 'kit-1', makeGameKit('kit-1', 21))
  const cw = path.join(dir, 'g-comp')
  const cDir = path.join(cw, 'compose')
  fs.mkdirSync(cDir, { recursive: true })
  fs.writeFileSync(
    path.join(cDir, 'index.html'),
    '<!doctype html><html><body><h1>Play Scene</h1></body></html>',
  )
  drawPng(path.join(cw, 'r1.png'), 360, 225, 160)
  drawPng(path.join(cw, 'screen.png'), 360, 225, 161)
  drawPng(path.join(cw, 'clean.png'), 360, 225, 162)
  drawPng(path.join(cw, 'mobile.png'), 190, 360, 163)
  drawPng(path.join(cw, 'secondary.png'), 360, 225, 164)
  write(path.join(cw, 'check.json'), {
    mode: 'v3',
    passed: true,
    blockingCount: 0,
    states: [{ width: 320 }, { width: 390 }, { width: 768 }, { width: 1440 }],
  })

  dispatch(
    'compose',
    'g-comp',
    {
      thesis: 'Playable diorama scene using approved travertine kit',
      posture: 'Sunlit Travertine Diorama',
      composeDir: 'compose',
      entry: 'index.html',
      screen: 'screen.png',
      cleanPlay: 'clean.png',
      mobile: 'mobile.png',
      secondary: 'secondary.png',
      iterations: [
        {
          round: 1,
          screen: 'r1.png',
          critiqueAgainstRefs: 'Shadows too soft',
          upgradeApplied: 'Crisp sun angle + diegetic floor marks',
        },
        {
          round: 2,
          screen: 'screen.png',
          critiqueAgainstRefs: 'Clear figure-ground readability',
          upgradeApplied: 'Tuned HUD counter spacing',
        },
      ],
      compositionNotes: {
        spatialSystem: 'Full-bleed 3D isometric board with floating corner counter',
        elementFidelity: 'Exact Stage 1 travertine/brass assets and HUD buttons',
        mediaAndLight: 'Cycles AgX raking daylight with crisp cast shadows',
        typographyAndRhythm: 'Bold tabular move counter in Unbounded',
        signatureInteraction: 'Weighted chain reaction shifting 3 blocks on tap',
      },
      engineeringCheck: 'check.json',
    },
    cw,
  )

  const gGate2 = dispatch(
    'critic',
    'g-crit',
    {
      leagueParity: 'matches-or-exceeds',
      kitFidelity: 'faithful',
      axes: {
        elementCraft: 'Approved stone & brass pieces preserved',
        mediaAndLight: 'Crisp sunlit cast shadows',
        spatialComposition: 'Clean full-bleed playfield, legible without HUD',
        typographyAndRhythm: 'Sharp tabular counter',
        interactiveVitality: 'Chain impact clearly visible in secondary frame',
      },
      strongestReferenceGap: 'Reference diorama has subtle dust motes in sunlight beam',
      decision: 'pass',
      artDirectionFix: '',
    },
    dir,
  )
  assert.equal(gGate2.stage, 'choice-screen')

  const gReady = session.submit(run, 'select', 'approve')
  assert.equal(gReady.stage, 'design-ready')
  const exportDir = path.join(dir, 'game-design-export')
  workflow.deliver(session.load(run), exportDir)
  const exp = require('../plugins/appforge/lib/studio').exportBoards(session.load(run), exportDir)
  assert.equal(exp.stage, 'design-ready')
  assert.ok(fs.existsSync(path.join(exportDir, 'brand-board.png')))
  assert.ok(fs.existsSync(path.join(exportDir, 'kit/tokens.json')))
  assert.ok(fs.existsSync(path.join(exportDir, 'compose/index.html')))
  assert.ok(fs.existsSync(path.join(exportDir, 'cleanPlay.png')))
  assert.ok(fs.existsSync(path.join(exportDir, 'system.json')))
})

test('AppForge 3.2 separates inspiration from brand constraints and rejects cosmetic variants', () => {
  const style = require('../plugins/appforge/lib/reference-style')
  const a = {
    source: 'user:1',
    colors: [{ value: '#ff4400' }, { value: '#221111' }],
    shares: [42, 38],
    display: { sourceName: 'Face', match: 'exact' },
  }
  const b = {
    ...a,
    source: 'u',
    colors: [{ value: '#211111' }, { value: '#fe4400' }],
    shares: [38, 42],
  }
  const s = {
    brandReferences: ['a'],
    referenceMode: 'inspiration',
    styleTargets: [a, b],
  }
  assert.throws(() => style.validateSet(s), /Color roles/)
  b.colors[0].value = '#00ff00'
  assert.throws(() => style.validateSet(s), /display construction/)
  b.display = { sourceName: 'Second', match: 'exact' }
  style.validateSet(s)
  s.brandReferences.push('b')
  assert.throws(() => style.validateSet(s), /distinct supplied/)
  s.referenceMode = 'identity'
  assert.throws(() => style.validateSet(s), /one specified/)
  s.styleTargets = [a, a]
  style.validateSet(s)
})
test('AppForge 3.2 detects system font fallback in live text even with a declared family', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-fallback-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  fs.writeFileSync(
    path.join(root, 'index.html'),
    '<meta charset="utf-8"><h1 style="font-family:MissingFace,serif">Обжарка 250 ₽</h1>',
  )
  const proof = await require('../plugins/appforge/lib/font-proof')(root, 'index.html', ['h1'])
  assert.equal(proof.passed, false)
  assert.ok(proof.samples[0].fonts.some((f) => !f.isCustomFont && f.glyphCount > 0))
})
test('AppForge 3.2 measures tilted colored lettering with the chosen pigment and rejects false printed HEX', (t) => {
  const style = require('../plugins/appforge/lib/reference-style')
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-rotate-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const file = drawReference(path.join(root, 'ref.png'), 1, false)
  const spec = measuredStyle('user:1')
  spec.display.inkRole = 'ink'
  spec.display.angle = 1
  const sample = style.measure(file, spec, root)
  assert.ok(sample.display.density > 20 && sample.display.density < 50)
  assert.ok(fs.existsSync(sample.fieldFile))
  spec.colors[0].printed = '#000000'
  assert.throws(() => style.measure(file, spec, root), /Printed HEX conflicts/)
})

test('AppForge 3.3 catches the shared risograph layout at unequal scales and ignores a different focal arrangement', () => {
  const c = require('../plugins/appforge/lib/board-composition')
  const layout = (width, height, large, rect, boardRect) =>
    c.geometry(
      { width, height },
      {
        large,
        typeProof: { display: { rect } },
        decisions: { action: { boardRect } },
      },
    )
  const a = layout(1700, 1480, [76, 125, 686, 970], [807, 120, 824, 749], [72, 1133, 1558, 305])
  const b = layout(2240, 1560, [80, 80, 990, 1400], [1248, 75, 893, 188], [1150, 428, 1090, 930])
  assert.ok(c.repeated(a, b))
  assert.ok(!c.repeated(a, { ...b, application: [0.3, 0.01, 0.68, 0.37] }))
  const s = {
    brief: 'Use the same mandated layout',
    brands: { a: { geometry: a }, b: { geometry: b } },
  }
  assert.throws(
    () => c.review(s, { layoutConstraint: 'Use the same poster', revisions: [] }),
    /explicit shared/,
  )
  c.review(s, { layoutConstraint: s.brief, revisions: [] })
  c.review(s, { layoutConstraint: '', revisions: [{ slot: 'a' }] })
})
test('AppForge 3.3 rejects cloned research studies and unknown flow indices', () => {
  const c = require('../plugins/appforge/lib/board-composition')
  const dir = (structure, decision) => ({
    leadIds: ['one'],
    study: { sourceId: 'one', structure, decision, flowIndex: 0 },
  })
  const s = {
    field: { directions: [dir('Rings', 'Start'), dir('rings', 'Stop')] },
    discovery: { coreFlows: ['Listen'] },
  }
  assert.throws(() => c.checkStudies(s), /reading order/)
  s.field.directions[1] = dir('Column', 'Start')
  assert.throws(() => c.checkStudies(s), /different decisions/)
  s.field.directions[1] = dir('Column', 'Stop')
  c.checkStudies(s)
  s.field.directions[1].study.flowIndex = 1
  assert.throws(() => c.checkStudies(s), /coreFlows/)
})

test('Independent layouts can still repeat the same mark and motion', () => {
  const c = require('../plugins/appforge/lib/board-composition')
  const s = {
    distinctMotifs: true,
    brief: 'A pianist presents his songs',
    brands: {
      a: {
        geometry: {
          application: [0.04, 0.05, 0.91, 0.56],
          lettering: [0.33, 0.04, 0.34, 0.1],
          action: [0.04, 0.63, 0.92, 0.21],
        },
      },
      b: {
        geometry: {
          application: [0, 0, 1, 0.68],
          lettering: [0.04, 0.5, 0.42, 0.06],
          action: [0.04, 0.74, 0.72, 0.23],
        },
      },
    },
  }
  assert.deepEqual(c.collisions(s), [])
  const pair = {
    verdict: 'same',
    comparison: 'Both use a three-key monogram and depress the middle key.',
    constraint: '',
  }
  const critique = {
    motifs: { 'a/b': pair },
    revisions: [],
    layoutConstraint: '',
  }
  assert.throws(() => c.review(s, critique), /Repeated visual idea/)
  c.review(s, { ...critique, revisions: [{ slot: 'b' }] })
  pair.verdict = 'prescribed'
  pair.constraint = 'three keys'
  assert.throws(() => c.review(s, critique), /prescribed motif/)
  c.review({ ...s, brief: 'Use three keys in both designs' }, critique)
  pair.verdict = 'different'
  pair.constraint = ''
  c.review(s, critique)
  // Previous journals can still be reviewed with their original packets.
  c.review({ ...s, distinctMotifs: false }, { revisions: [], layoutConstraint: '' })
  assert.deepEqual(c.pairs({ brands: { c: {}, b: {}, a: {} } }), [
    ['a', 'b'],
    ['a', 'c'],
    ['b', 'c'],
  ])
})

test('New studies require distinct observed details', () => {
  const c = require('../plugins/appforge/lib/board-composition')
  const a = {
    leadIds: ['1'],
    study: {
      sourceId: '1',
      origin: 'Три клавиши',
      structure: 'Name first',
      decision: 'Select',
      flowIndex: 0,
    },
  }
  const b = {
    leadIds: ['2'],
    study: {
      sourceId: '2',
      origin: 'ТРИ-КЛАВИШИ',
      structure: 'Songs first',
      decision: 'Expand',
      flowIndex: 1,
    },
  }
  const s = {
    distinctMotifs: true,
    field: { directions: [a, b] },
    discovery: { coreFlows: ['Browse', 'Return'] },
  }
  assert.throws(() => c.checkStudies(s), /different observed detail/)
  b.study.origin = 'A sustained sound'
  c.checkStudies(s)
})
