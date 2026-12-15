const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { PNG } = require('pngjs')
const mod = '../plugins/appforge/lib/'
const { start, load, packet, submit, pack } = require(mod + 'session')
const { exportBoards, contrastFast, sameWireframe } = require(mod + 'studio')
const { inspect, scanSource } = require(mod + 'inspect')
const { search } = require(mod + 'lab')
const { files: manifestOf, hash } = require(mod + 'files')

function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'appforge-fast-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

function drawPng(dir, name, { width = 480, height = 300, kind = 'studio', seed = 1 } = {}) {
  const im = new PNG({ width, height })
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 250,
        g = 251,
        b = 255
      if (kind === 'purple-slop') {
        r = 14
        g = 18
        b = 34
        if ((x - 240) ** 2 + (y - 140) ** 2 < 9000) {
          r = 145
          g = 72
          b = 235
        }
      } else if (kind === 'cobalt-lime') {
        r = 22
        g = 52
        b = 158
        if (x > 30 && x < 150 && y > 180 && y < 230) {
          r = 215
          g = 250
          b = 98
        }
      } else if (kind === 'clone-dark' || kind === 'clone-light') {
        const dark = kind === 'clone-dark'
        r = dark ? 20 : 248
        g = dark ? 44 : 247
        b = dark ? 148 : 244
        // Exact same 3-band split-hero skeleton in inverted polarities (like Встречная vs взаимно)
        const line = y === 26 || y === 196 || y === 236 || y === 268
        const leftText = x > 24 && x < 175 && y > 62 && y < 145 && y % 12 < 6
        const rightBox = x > 215 && x < 445 && y > 50 && y < 170
        if (line || leftText || rightBox) {
          r = dark ? 235 : 28
          g = dark ? 240 : 28
          b = dark ? 248 : 42
        }
      } else if (kind === 'warm-beige') {
        r = 244
        g = 242
        b = 237
        if (x > 40 && x < 180 && y > 80 && y < 130) {
          r = 28
          g = 28
          b = 42
        }
      } else if (kind === 'dark-sidebar') {
        if (x < 96) {
          r = 18
          g = 28
          b = 36
        } else {
          r = 246
          g = 247
          b = 249
        }
      } else if (kind === 'studio') {
        // Luminous white ground + textured optical glass object with color gradient
        const dx = x - (240 + seed * 35)
        const dy = y - 145
        if (dx * dx + dy * dy < 6400) {
          r = Math.min(255, Math.max(0, 40 + ((x * seed * 7 + y * 3) % 140)))
          g = Math.min(255, Math.max(0, 90 + ((x * 5 + y * seed * 9) % 130)))
          b = 240
        } else if (y > 220) {
          r = 241
          g = 244
          b = 252
        }
      } else if (kind === 'dark-studio') {
        r = 11 + ((x + y + seed) % 5)
        g = 13 + ((x * 2 + y + seed) % 5)
        b = 18 + ((x + y * 2) % 6)
        if (x > 140 + seed * 3 && x < 320 + seed * 3 && y > 60 && y < 220) {
          r = 230
          g = 110 + ((y + seed * 7) % 90)
          b = 30 + ((x + seed * 5) % 40)
        }
      }
      const i = 4 * (width * y + x)
      im.data[i] = r
      im.data[i + 1] = g
      im.data[i + 2] = b
      im.data[i + 3] = 255
    }
  }
  const file = path.join(dir, name)
  fs.writeFileSync(file, PNG.sync.write(im))
  return file
}

function makeAuthorFiles(dir, tag, kind) {
  const sub = path.join(dir, tag)
  fs.mkdirSync(path.join(sub, 'editable'), { recursive: true })
  fs.writeFileSync(
    path.join(sub, 'editable', 'index.html'),
    `<!doctype html><html><body><h1>${tag}</h1></body></html>`,
  )
  drawPng(sub, 'screen.png', { width: 480, height: 300, kind, seed: tag.length })
  drawPng(sub, 'mobile.png', { width: 220, height: 420, kind, seed: tag.length + 2 })
  drawPng(sub, 'secondary.png', { width: 480, height: 300, kind, seed: tag.length + 4 })
  drawPng(sub, 'toolkit.png', { width: 420, height: 280, kind, seed: tag.length + 6 })
  return sub
}

function discoverPayload() {
  return {
    domains: [['finance', 'portfolio-advisory']],
    productTypes: ['interactive advisory site'],
    intentions: ['stress-test risk', 'book consultation'],
    surfaces: ['web'],
    interactions: ['click scenario toggle', 'inspect fee table'],
    purpose: 'Show transparent investment portfolio stress-testing and advisory fees.',
    audience: ['individual investors'],
    journeys: [
      {
        id: 'stress',
        goal: 'Test portfolio crypto-loss scenario',
        success: 'Portfolio units update immediately',
        recovery: 'Reset scenario to baseline',
      },
    ],
    content: ['fee schedule', 'interactive scenario'],
    constraints: ['Russian product copy'],
    assumptions: ['Illustrative demo numbers clearly labeled'],
    unknowns: ['Client portfolio size'],
    specializations: [
      {
        need: 'Make 5% risk tangible',
        investigate: 'Physical unit visualization',
        test: 'Trigger crypto zero-out',
      },
    ],
    targets: [
      {
        surface: 'web',
        runtime: 'browser',
        capabilities: ['html', 'css', 'js'],
        unavailable: [],
      },
    ],
    worldSeeds: [
      {
        name: 'Full-Bleed Optical Immersion',
        movement: 'Optical Studio / Physical Refraction',
        compositionArchetype: 'full-bleed-immersion',
        groundMode: 'crisp-white',
        brandMarkStyle: 'pure-wordmark',
        material: 'Refractive glass panes with soft caustics',
        ground: 'Pure luminous white studio canvas #FFFFFF',
        signatureObject: 'Fanned glass plates where accent marks crypto allocation',
        antiSlopAvoid: 'No dark sidebar, no warm beige, no icon+text cliché, no split-hero boilerplate',
      },
      {
        name: 'Monumental Obsidian Poster',
        movement: 'Spatial Dark-Studio / Luminous Obsidian',
        compositionArchetype: 'monumental-poster',
        groundMode: 'deep-dark',
        brandMarkStyle: 'oversized-masthead',
        material: 'True obsidian matte surface with 1px top-lit aluminum hairlines',
        ground: 'Deep neutral obsidian #090A0F',
        signatureObject: 'Calibrated horizontal risk rail intersecting oversized display type',
        antiSlopAvoid: 'No purple-indigo glow blobs, no generic split-hero + 3-row table template',
      },
    ],
    appCompleteness: {
      coreFlows: ['stress-test-crypto', 'edit-asset-allocations', 'save-and-reload-plan'],
      realViews: ['portfolio-stage', 'allocation-editor', 'saved-plan-drawer'],
      minRealItems: 6,
      persistence: 'localStorage saves custom allocations and stress scenarios across page reloads',
    },
    editorial: [
      {
        id: 'demo-scenario',
        question: 'What happens if the crypto share drops to zero?',
        decision: 'include',
        evidence: 'sample',
        note: 'Label illustrative example clearly beside numbers',
      },
    ],
  }
}

function researchPayload() {
  return {
    categoryDefault:
      'Generic fintech hero with navy gradient, stock 3D coins, and 3 identical bordered feature cards.',
    inferredImprovement: {
      gap: 'Static fee pages hide how a 5% volatile allocation affects total capital.',
      decision: 'Provide an interactive one-click crypto zero-out simulation right on Screen 1.',
      journey: 'stress',
      test: 'Clicking the scenario button reduces the highlighted crypto units and shows loss impact.',
    },
    references: [
      {
        id: 'ref-a',
        title: 'Stripe Press optical craft',
        source: 'https://press.stripe.com/',
        discipline: 'editorial-web',
        observation: 'Physical book objects breathe directly on luminous white grounds.',
        avoid: 'Heavy promotional carousel',
        opportunity: 'Use tactile refractive plates for portfolio slices',
      },
      {
        id: 'ref-b',
        title: 'Linear precision hierarchy',
        source: 'https://linear.app/',
        discipline: 'product-interface',
        observation: 'Tight neo-grotesk tracking and disciplined tabular numbers.',
        avoid: 'Over-dark marketing clichés',
        opportunity: 'Pair tabular currency figures directly with visual units',
      },
    ],
    investigations: [
      {
        question: 'How can refractive glass plates unify brand mark, hero, CTA, and 5% risk chart?',
        angle: 'Optical studio sculpture on open alabaster ground',
        avoid: 'Bordered cards or generic flat rectangles',
      },
      {
        question: 'How can a calibrated dark-studio risk instrument convey immediate calm authority?',
        angle: 'Spatial obsidian rail with tabular numeric readouts',
        avoid: 'Purple neon glow or SaaS sidebar chrome',
      },
    ],
    gaps: [],
  }
}

function authorPayload(
  tag,
  movement,
  archetype = 'full-bleed-immersion',
  groundMode = 'crisp-white',
  brandMarkStyle = 'pure-wordmark',
) {
  return {
    thesis: `${tag} uses an original contemporary spatial architecture with authentic brand typography.`,
    movement,
    designConcept: {
      compositionArchetype: archetype,
      groundMode,
      brandMarkStyle,
      brandTreatment: 'Pure stylized neo-grotesk wordmark with custom kerning, zero unnecessary icon',
      focalCraft: 'Full-scale sculptural glass centerpiece with real caustics on pure #FFFFFF studio ground',
      distinctiveDetail: 'Interactive 20-unit optical risk bar updating live on Screen 1',
    },
    signatureInteraction: 'Click scenario toggle to dim the amber crypto pane and update loss total.',
    colors: {
      ground: '#ffffff',
      surface: '#f3f5fc',
      ink: '#0f172a',
      primary: '#1d4ed8',
      accent: '#ff7a00',
    },
    typography: {
      display: 'Onest SemiBold -0.03em',
      body: 'Onest Regular 16px/1.45',
      scaleRule: 'Display 52px / Structural 20px / Meta 13px with tabular-nums',
    },
    antiSlopCheck: {
      avoidedCliche: 'Zero dark sidebar, zero cream-serif stack, zero flat clipart cards',
      swapLabelTest: 'Fanned optical risk units tie directly to portfolio composition',
      squintTest: 'Single sculptural centerpiece balances crisp left typography and right readout',
    },
    screen: 'screen.png',
    mobile: 'mobile.png',
    secondary: 'secondary.png',
    toolkit: 'toolkit.png',
    editable: 'editable',
    tools: [
      { name: 'Chromium', usedFor: 'High-DPI render of editable HTML/CSS', license: 'BSD', cost: '0' },
    ],
  }
}

test('fast studio mode is default for web products, while games keep quick mode', (t) => {
  const dir = sandbox(t)
  const webRoot = path.join(dir, 'web-run')
  start(webRoot, 'Create a modern investment portfolio website')
  assert.equal(load(webRoot).preview, 'fast')

  const gameRoot = path.join(dir, 'game-run')
  start(gameRoot, '3D mobile puzzle game')
  assert.equal(load(gameRoot).preview, 'quick')

  assert.throws(
    () => start(path.join(dir, 'bad'), 'site', { preview: 'invalid' }),
    /fast, quick or full/,
  )
})

test('upgraded inspect-board detects purple-glow slop, dark-sidebar shell, and modern techniques are searchable', (t) => {
  const dir = sandbox(t)
  const purple = drawPng(dir, 'purple.png', { kind: 'purple-slop' })
  const pOut = inspect(purple)
  assert(pOut.findings.some((f) => f.pattern === 'purple-glow-slop'))
  assert.equal(pOut.slopScore.level, 'watch')

  const sidebar = drawPng(dir, 'sidebar.png', { kind: 'dark-sidebar' })
  const sOut = inspect(sidebar)
  assert(sOut.findings.some((f) => f.pattern === 'dark-sidebar-shell'))

  const beige = drawPng(dir, 'beige.png', { kind: 'warm-beige' })
  const bOut = inspect(beige)
  assert(bOut.findings.some((f) => f.pattern === 'warm-beige-ground'))

  const cobaltLime = drawPng(dir, 'cobalt-lime.png', { kind: 'cobalt-lime' })
  const clOut = inspect(cobaltLime)
  assert(clOut.findings.some((f) => f.pattern === 'cobalt-lime-cliche'))

  // Polarity-invariant structure overlap catches dark-blue vs white clones of the same 3-band split-hero
  const cloneDark = drawPng(dir, 'clone-dark.png', { kind: 'clone-dark' })
  const cloneLight = drawPng(dir, 'clone-light.png', { kind: 'clone-light' })
  const clonePair = contrastFast(
    [cloneDark, cloneDark, cloneDark, cloneDark],
    [cloneLight, cloneLight, cloneLight, cloneLight],
  )
  assert(clonePair.structureOverlap >= 0.84)
  assert(clonePair.polarityInvariantLayout >= 0.85)
  assert.equal(clonePair.investigate, true)
  assert(clonePair.narrow.structureOverlap >= 0.84)

  // Static scanner catches tiny <svg> icon beside wordmark & 2-col split-hero violation
  const badSrc = path.join(dir, 'bad-src')
  fs.mkdirSync(badSrc, { recursive: true })
  fs.writeFileSync(
    path.join(badSrc, 'index.html'),
    `<style>.hero{display:grid;grid-template-columns:1fr 1.2fr}</style><header><a class="logo"><svg width="20" height="20"></svg><span>Brand</span></a></header>`,
  )
  const scan = scanSource(badSrc, 'Exchange app', {
    archetype: 'monumental-poster',
    brandMarkStyle: 'pure-wordmark',
  })
  assert(scan.brandIconStamps.length >= 1)
  assert(scan.splitHeroViolations.length >= 1)

  const clean = drawPng(dir, 'studio.png', { kind: 'studio' })
  const cOut = inspect(clean)
  assert.equal(cOut.slopScore.level, 'clean')

  assert(
    search('pure wordmark typography anti slop icon').some(
      (x) => x.id === 'pure-wordmark-identity',
    ),
  )
  assert(
    search('break split hero full bleed monumental').some(
      (x) => x.id === 'break-split-hero-grid',
    ),
  )
  assert(
    search('beyond beige saturated poster ground').some(
      (x) => x.id === 'beyond-beige-grounds',
    ),
  )
})

test('fine grain on unrelated layouts does not trigger a clone verdict', (t) => {
  const dir = sandbox(t)
  const draw = (horizontal) => {
    const image = new PNG({ width: 360, height: 360 })
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        const coordinate = horizontal ? y : x
        const base = coordinate > 100 && coordinate < 180 ? 30 : 230
        const i = (y * image.width + x) * 4
        image.data.fill(base + ((x + y) % 2) * 6, i, i + 3)
        image.data[i + 3] = 255
      }
    }
    const file = path.join(dir, horizontal ? 'horizontal.png' : 'vertical.png')
    fs.writeFileSync(file, PNG.sync.write(image))
    return file
  }
  const first = draw(true)
  const second = draw(false)
  const pair = contrastFast(Array(4).fill(first), Array(4).fill(second))
  assert(pair.structureOverlap < 0.6)
  assert(!sameWireframe(pair))
})

test('fast studio recognizes a recolored race layout and checks the phone independently', () => {
  // Desktop measurements from the two registration boards with opposite grounds.
  const pair = {
    colorOverlap: 0.036,
    coarseLayout: 0.257,
    polarityInvariantLayout: 0.945,
    structureOverlap: 0.834,
    edgeOverlap: 0.638,
  }
  assert(sameWireframe(pair))
  assert(!sameWireframe({ ...pair, edgeOverlap: 0.38, structureOverlap: 0.42 }))
  assert(sameWireframe({ ...pair, edgeOverlap: 0.56, narrow: { structureOverlap: 0.9 } }))
})

test('inspect registration identity, heading punctuation and action icons without flagging navigation', (t) => {
  const dir = sandbox(t)
  fs.writeFileSync(path.join(dir, 'index.html'), [
    '<div class="brand"><img src="logo.png"><span>Волна</span></div>',
    '<h1>Волна<span>.</span></h1><i></i><h2>Готово</h2>',
    '<button>Подать заявку<svg><use href="#arrow"/></svg></button>',
    '<button>Отправить <span>↗</span></button>',
    '<button class="next">Next →</button><button>→</button>',
    '<h2>A.B.</h2><h2>42,195 км</h2>',
  ].join(''))
  const scan = scanSource(dir, '', { brandMarkStyle: 'integrated-monogram' })
  assert.equal(scan.brandIconStamps.length, 1)
  assert.equal(scan.decorativeArrows.length, 2)
  assert.equal(scan.headingDots.length, 1)
  assert.equal(scan.displayItalics.length, 0)
  assert.equal(scanSource(dir, '', { fixedMark: true, brandMarkStyle: 'pure-wordmark' }).brandIconStamps.length, 0)
})

test('fast mode end-to-end: 1-pass authors, jury refinements forwarded without redraw, direct build and immediate completion', async (t) => {
  const dir = sandbox(t)
  const root = path.join(dir, 'run')
  const writeJson = (folder, name, obj) => {
    const file = path.join(folder, name)
    fs.writeFileSync(file, JSON.stringify(obj, null, 2))
    return file
  }

  start(root, 'Investment portfolio stress-test landing page', { rounds: 2 })
  assert.equal(load(root).stage, 'discover')

  // 1. discover rejects identical compositionArchetypes across worldSeeds
  const dupLayout = discoverPayload()
  dupLayout.worldSeeds[1].compositionArchetype = dupLayout.worldSeeds[0].compositionArchetype
  assert.throws(
    () => submit(root, 'discover', writeJson(dir, 'bad-discover.json', dupLayout), 'coord'),
    /compositionArchetypes/,
  )
  let st = submit(root, 'discover', writeJson(dir, 'discover.json', discoverPayload()), 'coord')
  assert.equal(st.stage, 'research')

  // 2. research -> parallel author-1 & author-2 (skips editor, aesthetic, identity, maker!)
  st = submit(root, 'research', writeJson(dir, 'research.json', researchPayload()), 'researcher')
  assert.equal(st.stage, 'author')
  assert.deepEqual(st.pending, ['author-1', 'author-2'])

  // Pack verifies compact task.json works cleanly
  const packed = pack(root, path.join(dir, 'packed-authors'))
  assert(packed['author-1'].task < 10000)
  const task = JSON.parse(fs.readFileSync(path.join(dir, 'packed-authors/author-1/task.json')))
  assert.deepEqual(task.data.product.content, discoverPayload().content)
  assert.equal(packet(root, 'author-1').data.product.worldSeeds, undefined)

  // 3. parallel 1-pass authors: hard gates reject display italics and demo disclaimers
  const a1Dir = makeAuthorFiles(dir, 'a1', 'studio')
  const a2Dir = makeAuthorFiles(dir, 'a2', 'dark-studio')
  fs.writeFileSync(
    path.join(a1Dir, 'editable', 'index.html'),
    '<!doctype html><html><body><h1>Say it in <em>chocolate.</em></h1></body></html>',
  )
  assert.throws(
    () =>
      submit(
        root,
        'author-1',
        writeJson(a1Dir, 'response.json', authorPayload('Glass Studio', 'Optical Studio / Physical Refraction', 'full-bleed-immersion', 'crisp-white')),
        'artist-1',
      ),
    /Display italic/,
  )
  fs.writeFileSync(
    path.join(a1Dir, 'editable', 'index.html'),
    '<!doctype html><html><body><h1>Glass Studio</h1><footer>Concept shop · Assortments and prices are illustrative</footer></body></html>',
  )
  assert.throws(
    () =>
      submit(
        root,
        'author-1',
        writeJson(a1Dir, 'response.json', authorPayload('Glass Studio', 'Optical Studio / Physical Refraction', 'full-bleed-immersion', 'crisp-white')),
        'artist-1',
      ),
    /Demo\/prototype/,
  )
  fs.writeFileSync(
    path.join(a1Dir, 'editable', 'index.html'),
    '<!doctype html><html><body><h1>Glass Studio</h1></body></html>',
  )
  submit(
    root,
    'author-1',
    writeJson(a1Dir, 'response.json', authorPayload('Glass Studio', 'Optical Studio / Physical Refraction', 'full-bleed-immersion', 'crisp-white', 'pure-wordmark')),
    'artist-1',
  )
  st = submit(
    root,
    'author-2',
    writeJson(a2Dir, 'response.json', authorPayload('Obsidian Rail', 'Spatial Dark-Studio / Luminous Obsidian', 'monumental-poster', 'deep-dark', 'oversized-masthead')),
    'artist-2',
  )
  assert.equal(st.stage, 'jury')

  // 4. Jury passes both with non-blocking refinements -> goes straight to choice (NO redraw!)
  const juryPacket = packet(root, 'jury')
  assert.deepEqual(juryPacket.data.sequence, ['screen', 'toolkit', 'mobile', 'secondary'])
  const juryResponse = {
    choice: 'A',
    distinctPremises: true,
    layoutDiversityPassed: true,
    layoutDiversityEvidence: 'Full-bleed luminous optical stage vs monumental full-width obsidian masthead',
    difference: 'Luminous full-bleed optical sculpture vs monumental obsidian typographic poster',
    reason: 'Both pass layout diversity and anti-slop; A has stronger immediate visual intrigue.',
    admission: {
      A: {
        firstRead: 'Sculptural glass portfolio centerpiece with pure stylized wordmark',
        craftCohesion: true,
        craftEvidence: 'Refractive glass optics, pure wordmark, and tabular risk strip feel genuinely studio-crafted',
        antiSlopPassed: true,
        antiSlopEvidence: 'Pure white ground, zero dark sidebar, zero beige, zero icon-stamping',
        taskClarity: true,
        blockingDefects: [],
        refinements: ['Tighten mobile CTA vertical margin by 4px'],
        decision: 'pass',
        action: 'Preserve pure wordmark and optical centerpiece into live build',
      },
      B: {
        firstRead: 'Monumental full-width obsidian masthead with calibrated risk rail',
        craftCohesion: true,
        craftEvidence: 'Architectural grid, corner nav, and precision rail avoid generic split-hero chrome',
        antiSlopPassed: true,
        antiSlopEvidence: 'True obsidian neutral ground without purple glow or icon clutter',
        taskClarity: true,
        blockingDefects: [],
        refinements: ['Add keyboard shortcut hint on desktop'],
        decision: 'pass',
        action: 'Preserve monumental type scale and hairline contrast',
      },
    },
  }
  st = submit(root, 'jury', writeJson(dir, 'jury.json', juryResponse), 'jury-1')
  assert.equal(st.stage, 'choice')
  assert.equal(st.options.length, 2)
  assert(st.inferredImprovement)

  // 5. User chooses A -> goes STRAIGHT to build (skips maker, craft, plan!)
  st = submit(root, 'select', 'A')
  assert.equal(st.stage, 'build')
  const buildPacket = packet(root, 'build')
  assert(buildPacket.data.refinements.length === 1)

  // 6. Build real HTML product and create hash-verified desktop + mobile probe proof
  const prodDir = path.join(dir, 'site')
  fs.mkdirSync(prodDir, { recursive: true })
  fs.writeFileSync(
    path.join(prodDir, 'index.html'),
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;padding:24px;font-family:system-ui,sans-serif;background:#fff;color:#0f172a}
button{padding:12px 20px;background:#1d4ed8;color:#fff;border:0;font-size:16px;cursor:pointer}</style></head>
<body><h1>Portfolio</h1><p id="val">1 000 000</p>
<button id="toggle" onclick="document.getElementById('val').textContent='950 000'">Zero crypto</button></body></html>`,
  )
  const proofDir = path.join(dir, 'proof')
  fs.mkdirSync(proofDir, { recursive: true })
  const d1 = drawPng(proofDir, 'view-1.png', { width: 1280, height: 900, kind: 'studio', seed: 11 })
  const ds1 = drawPng(proofDir, 'structure-1.png', { width: 1280, height: 900, kind: 'studio', seed: 12 })
  const dq1 = drawPng(proofDir, 'quiet-1.png', { width: 1280, height: 900, kind: 'studio', seed: 13 })
  const m1 = drawPng(proofDir, 'view-2.png', { width: 390, height: 844, kind: 'studio', seed: 14 })
  const ms1 = drawPng(proofDir, 'structure-2.png', { width: 390, height: 844, kind: 'studio', seed: 15 })
  const mq1 = drawPng(proofDir, 'quiet-2.png', { width: 390, height: 844, kind: 'studio', seed: 16 })
  const d2 = drawPng(proofDir, 'view-3.png', { width: 1280, height: 900, kind: 'studio', seed: 17 })
  const d3 = drawPng(proofDir, 'view-4.png', { width: 1280, height: 900, kind: 'studio', seed: 18 })
  const sha = (f) => hash(fs.readFileSync(f))
  writeJson(proofDir, 'report.json', {
    version: 1,
    kind: 'runtime',
    source: hash(JSON.stringify(manifestOf(prodDir))),
    plan: { entry: 'index.html', widths: [1280, 390], steps: [{ id: 'stress' }, { id: 'edit-alloc' }, { id: 'reload-persist' }] },
    passed: true,
    errors: [],
    states: [
      {
        id: 'stress',
        width: 1280,
        height: 900,
        file: 'view-1.png',
        digest: sha(d1),
        structure: { file: 'structure-1.png', digest: sha(ds1) },
        quiet: { file: 'quiet-1.png', digest: sha(dq1) },
        assertions: [{ selector: '#val', equals: '950 000' }],
        boxes: [],
      },
      {
        id: 'edit-alloc',
        width: 1280,
        height: 900,
        file: 'view-3.png',
        digest: sha(d2),
        assertions: [{ selector: '#alloc', equals: '10%' }],
        boxes: [],
      },
      {
        id: 'reload-persist',
        width: 1280,
        height: 900,
        file: 'view-4.png',
        digest: sha(d3),
        assertions: [{ selector: '#saved', equals: 'Saved' }],
        boxes: [],
      },
      {
        id: 'stress',
        width: 390,
        height: 844,
        file: 'view-2.png',
        digest: sha(m1),
        structure: { file: 'structure-2.png', digest: sha(ms1) },
        quiet: { file: 'quiet-2.png', digest: sha(mq1) },
        assertions: [{ selector: '#val', equals: '950 000' }],
        boxes: [],
      },
    ],
  })
  const buildBody = {
    source: 'site',
    entry: 'index.html',
    implemented: { stress: 'Interactive crypto zero-out updates total to 950 000' },
    implementedFlows: {
      'stress-test-crypto': 'Updates 20 units and net balance live',
      'edit-asset-allocations': 'Full interactive slider + rebalancing editor',
      'save-and-reload-plan': 'Persists custom plan in localStorage across reloads',
    },
    realViewsBuilt: ['portfolio-stage', 'allocation-editor', 'saved-plan-drawer'],
    realItemCount: 8,
    persistenceVerified: true,
    fidelityNotes: 'Preserved luminous ground, upright typography hierarchy, and direct scenario toggle',
    inferredOutcome: 'One-click crypto stress test works on desktop and mobile',
    proofs: ['proof'],
    tools: [{ name: 'Playwright', usedFor: 'Runtime verification', license: 'Apache-2.0', cost: '0' }],
    limitations: [],
    blocked: [],
  }
  // Stub check: alert() in product source is rejected programmatically
  const stubDir = path.join(dir, 'stub-site')
  fs.mkdirSync(stubDir, { recursive: true })
  fs.writeFileSync(path.join(stubDir, 'index.html'), '<button onclick="alert(1)">Buy</button>')
  assert(scanSource(stubDir, 'Build a real shop', { production: true }).stubs.length === 1)

  st = submit(root, 'build', writeJson(dir, 'build.json', buildBody), 'builder-1')
  assert.equal(st.stage, 'review')
  assert.deepEqual(st.pending, ['art', 'technical'])

  // 7. Parallel art + technical accept -> IMMEDIATE complete (NO wasted edit turn!)
  submit(
    root,
    'art',
    writeJson(dir, 'art.json', {
      verdict: 'accept',
      fidelity: true,
      antiSlopPassed: true,
      craftCohesion: true,
      findings: [{ region: 'hero', observation: 'Clean luminous ground with pure wordmark', consequence: 'Matches chosen direction' }],
      actions: [],
      uncertainty: 'Synthetic test render',
    }),
    'art-reviewer-1',
  )
  st = submit(
    root,
    'technical',
    writeJson(dir, 'tech.json', {
      verdict: 'accept',
      inferredVerified: true,
      productionComplete: true,
      findings: [{ region: 'stress', observation: 'All 3 flows and reload persistence verified', consequence: 'Production-complete v1.0 verified' }],
      actions: [],
      uncertainty: 'Synthetic test render',
    }),
    'tech-reviewer-1',
  )
  assert.equal(st.stage, 'complete')
})

test('fast mode caps pre-choice automatic retries to 1 round and supports design-only export', (t) => {
  const dir = sandbox(t)
  const root = path.join(dir, 'design-run')
  const writeJson = (folder, name, obj) => {
    const file = path.join(folder, name)
    fs.writeFileSync(file, JSON.stringify(obj, null, 2))
    return file
  }

  start(root, 'Editorial design only', { scope: 'design', manual: true, rounds: 4 })
  submit(root, 'discover', writeJson(dir, 'd.json', discoverPayload()), 'coord')
  submit(root, 'research', writeJson(dir, 'r.json', researchPayload()), 'researcher')

  const a1Dir = makeAuthorFiles(dir, 'd1', 'studio')
  const a2Dir = makeAuthorFiles(dir, 'd2', 'dark-studio')
  submit(root, 'author-1', writeJson(a1Dir, 'r.json', authorPayload('D1', 'Optical Studio', 'full-bleed-immersion', 'crisp-white', 'pure-wordmark')), 'artist-1')
  submit(root, 'author-2', writeJson(a2Dir, 'r.json', authorPayload('D2', 'Spatial Dark-Studio', 'monumental-poster', 'deep-dark', 'oversized-masthead')), 'artist-2')

  const failB = {
    choice: 'A',
    distinctPremises: true,
    layoutDiversityPassed: false,
    layoutDiversityEvidence: 'Both options used the same top bar and headline-left/object-right split hero',
    difference: 'Light vs dark twin of same split-hero wireframe',
    reason: 'B needs a genuinely different layout architecture instead of dark mode of A',
    admission: {
      A: {
        firstRead: 'Clear',
        craftCohesion: true,
        craftEvidence: 'Unified',
        antiSlopPassed: true,
        antiSlopEvidence: 'Clean',
        taskClarity: true,
        blockingDefects: [],
        refinements: [],
        decision: 'pass',
        action: 'Keep',
      },
      B: {
        firstRead: 'Cloned wireframe with icon+text stamping',
        craftCohesion: false,
        craftEvidence: 'Same split-hero grid as A with generic tiny icon stamped onto rows',
        antiSlopPassed: true,
        antiSlopEvidence: 'Clean ground',
        taskClarity: true,
        blockingDefects: ['Recompose using Monumental Full-Width Typography archetype'],
        refinements: [],
        decision: 'revise',
        action: 'Break the split-hero wireframe and drop the tiny logo icon',
      },
    },
  }
  // Round 1 jury failure reopens ONLY the failing slot (preChoiceRetries becomes 1)
  let st = submit(root, 'jury', writeJson(dir, 'j1.json', failB), 'jury-1')
  assert.equal(st.stage, 'author')
  assert.equal(st.pending.length, 1)
  const retrySlot = st.pending[0]
  assert.equal(load(root).preChoiceRetries, 1)

  // Author repairs in the same slot (allowed to reuse same actor context!)
  const repDir = makeAuthorFiles(dir, 'repaired', 'dark-studio')
  drawPng(repDir, 'screen.png', { width: 480, height: 300, kind: 'dark-studio', seed: 19 })
  const isSlot1 = retrySlot === 'author-1'
  st = submit(
    root,
    retrySlot,
    writeJson(
      repDir,
      'r.json',
      authorPayload(
        'Repaired',
        isSlot1 ? 'Optical Studio' : 'Spatial Dark-Studio',
        isSlot1 ? 'full-bleed-immersion' : 'monumental-poster',
        isSlot1 ? 'crisp-white' : 'deep-dark',
        isSlot1 ? 'pure-wordmark' : 'oversized-masthead',
      ),
    ),
    isSlot1 ? 'artist-1' : 'artist-2',
  )
  assert.equal(st.stage, 'jury')
  assert(packet(root, 'jury').data.priorDefects)

  // Even if jury-2 STILL flags a defect, the 1-retry cap prevents infinite loops and advances to choice with a warning!
  st = submit(root, 'jury', writeJson(dir, 'j2.json', failB), 'jury-2')
  assert.equal(st.stage, 'choice')

  // Choosing in design scope goes directly to design-ready and exports cleanly
  st = submit(root, 'select', 'A')
  assert.equal(st.stage, 'design-ready')
  const exp = exportBoards(load(root), path.join(dir, 'exported'))
  assert.equal(exp.stage, 'design-ready')
  assert(fs.existsSync(path.join(dir, 'exported', 'system.json')))
  assert(fs.existsSync(path.join(dir, 'exported', 'screen.png')))
})
