const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { PNG } = require('pngjs')
const session = require('../plugins/appforge/lib/session')
const workflow = require('../plugins/appforge/lib/workflow')
const studioCheck = require('../plugins/appforge/lib/studio-check')
const scouting = require('../plugins/appforge/lib/scouting')
const { write, read } = require('../plugins/appforge/lib/files')

function drawPng(file, w, h, seed) {
  const img = new PNG({ width: w, height: h })
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      img.data[i] = (x * 3 + seed * 47) % 256
      img.data[i + 1] = (y * 5 + seed * 29) % 256
      img.data[i + 2] = ((x ^ y) + seed * 71) % 256
      img.data[i + 3] = 255
    }
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, PNG.sync.write(img))
  return file
}

function makeScouting20(dir) {
  const today = new Date().toISOString().slice(0, 10)
  const rows = []
  let seed = 1
  const add = (id, category, sector, url, creator, date = today) => {
    const image = `scout-${id}.png`
    drawPng(path.join(dir, image), 320, 240, seed++)
    rows.push({
      id,
      category,
      sector,
      title: `Work ${id}`,
      url,
      creator,
      date,
      image,
      observation: `Distinct visual craft observation for ${id} at 1:1 scale`,
      transfer: `Adapt visual rhythm from ${id} to target product`,
      avoid: `Do not copy brand assets of ${id}`,
    })
  }
  // 4 direct (distinct root domains)
  add('d1', 'direct', 'orthodontics', 'https://clinic-alpha.ru/', 'Alpha')
  add('d2', 'direct', 'orthodontics', 'https://clinic-beta.ru/', 'Beta')
  add('d3', 'direct', 'orthodontics', 'https://clinic-gamma.com/', 'Gamma')
  add('d4', 'direct', 'orthodontics', 'https://clinic-delta.org/', 'Delta')
  // 6 adjacent across 3 fields (distinct root domains)
  add('a1', 'adjacent', 'architecture', 'https://arch-one.design/', 'ArchOne')
  add('a2', 'adjacent', 'architecture', 'https://arch-two.studio/', 'ArchTwo')
  add('a3', 'adjacent', 'editorial', 'https://journal-one.press/', 'JournalOne')
  add('a4', 'adjacent', 'editorial', 'https://journal-two.pub/', 'JournalTwo')
  add('a5', 'adjacent', 'product-studio', 'https://bobbin.now/', 'Jeffrey Lin')
  add('a6', 'adjacent', 'product-studio', 'https://linear-style.app/', 'StudioSix')
  // 10 social across 4 platforms
  add('s1', 'social', 'tactile-ui', 'https://x.com/ljyjeffrey/status/100001', 'Jeffrey Lin')
  add('s2', 'social', 'editorial-grid', 'https://www.layers.to/layers/studio-grid-2', 'Clara Voss')
  add('s3', 'social', 'color-surface', 'https://www.cosmos.so/e/300003', 'Kenji Sato')
  add('s4', 'social', 'display-type', 'https://fontsinuse.com/uses/400004', 'Mila Novak')
  add('s5', 'social', 'motion-ui', 'https://www.behance.net/gallery/500005/kinetic', 'Tomasz K')
  add('s6', 'social', 'packaging', 'https://www.pinterest.com/pin/600006/', 'Nora Lind')
  add('s7', 'social', 'web-launch', 'https://godly.website/website/700007', 'Studio Seven')
  add('s8', 'social', 'web-launch', 'https://www.curated.design/web/800008', 'Studio Eight')
  add('s9', 'social', 'type-poster', 'https://www.are.na/block/900009', 'Amina Chen')
  add('s10', 'social', 'interface', 'https://www.instagram.com/p/demo1010/', 'Diego Ruiz')
  return rows
}

test('scouting blocks GOV.UK and developer docs from visual references', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-nogov-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const rows = makeScouting20(dir)
  rows[5].url = 'https://design-system.service.gov.uk/components/checkboxes/'
  assert.throws(
    () => scouting.check(rows, dir),
    /Do not use utilitarian government portals or developer docs/,
  )
})

test('studio-check blocks bare underlined chrome and missing webfont, and passes crafted prototype', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-scheck-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

  const badDir = path.join(dir, 'bad')
  fs.mkdirSync(badDir)
  fs.writeFileSync(
    path.join(badDir, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;font:16px sans-serif}header nav{display:flex;gap:16px}header a{text-decoration:underline;background:transparent;border:0;min-height:44px;display:inline-flex;align-items:center}</style>
</head><body><header><nav><a href="#a">Visit</a><a href="#b">Questions</a></nav></header><main><h1>Dry page</h1></main></body></html>`,
  )
  const badRes = await studioCheck.run(badDir, 'index.html', { requireWebfont: true })
  assert.equal(badRes.passed, false)
  assert.ok(badRes.blockingIssues.some((i) => i.code === 'inspect-underlined-chrome'))
  assert.ok(badRes.blockingIssues.some((i) => i.code === 'missing-webfont'))

  const goodDir = path.join(dir, 'good')
  fs.mkdirSync(goodDir)
  fs.writeFileSync(
    path.join(goodDir, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  :root{--g:#111214;--s:#1b1d22;--ink:#f4f3ef;--acc:#7aa2ff}
  body{margin:0;background:var(--g);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
  header{display:flex;justify-content:space-between;align-items:center;padding:16px 24px;border-bottom:1px solid rgba(255,255,255,.12)}
  nav{display:flex;gap:10px}
  nav a{text-decoration:none;color:var(--ink);background:var(--s);padding:8px 16px;border-radius:999px;transition:background .18s ease}
  nav a:focus-visible,button:focus-visible{outline:2px solid var(--acc);outline-offset:3px}
  button{background:var(--acc);color:#111214;border:0;border-radius:10px;padding:12px 20px;font-weight:600;transition:transform .15s ease}
  @media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style></head>
<body><header><strong>Studio</strong><nav><a href="#visit">Visit</a><a href="#list">List (0)</a></nav></header>
<main style="padding:32px 24px"><h1>Crafted</h1><button type="button">Add question</button></main></body></html>`,
  )
  const goodRes = await studioCheck.run(goodDir, 'index.html', { requireWebfont: false })
  assert.equal(goodRes.passed, true, JSON.stringify(goodRes.blockingIssues))
  assert.equal(goodRes.keyboardCheck.visibleFocusCue, true)
  assert.equal(goodRes.motionCheck.reducedMotionSafe, true)
  assert.ok(goodRes.motionCheck.controlsWithMotion >= 2)
  assert.ok(goodRes.surfaceCheck.distinctSurfaces >= 2)
})

test('Studio v2 runs full 6-agent live Art-Director + Visual League Critic loop with direct revision and export', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-sv2-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const run = path.join(dir, 'run')

  // Explicit Studio v2 mode stays supported
  const st0 = session.start(run, 'Personal orthodontist site in Kazan', { scope: 'design', preview: 'studio', manual: true }, true)
  assert.equal(st0.stage, 'discover')
  assert.equal(session.load(run).preview, 'studio')
  assert.equal(session.load(run).protocol, 'appforge/2')

  const dispatch = (id, actor, payload, workDir) => {
    const batch = path.join(dir, `pack-${id}-${actor}`)
    if (!fs.existsSync(batch)) session.pack(run, batch)
    session.assign(run, id, actor)
    const file = path.join(workDir, `${id}-${actor}.json`)
    write(file, payload)
    return session.submit(run, id, file, actor)
  }

  // 1. Discover — rejects missing experimental posture
  const badDiscover = {
    purpose: 'Help adults prepare for a first orthodontic visit',
    audience: ['Adults considering orthodontics'],
    journeys: [{ id: 'prep', goal: 'Save questions', success: 'List persists', recovery: 'Manual copy' }],
    realViews: ['doctor', 'visit', 'questions', 'list'],
    coreFlows: ['Inspect visit terms', 'Select and save questions'],
    constraints: ['Fictional sample'],
    unknowns: ['Existing scans'],
    postures: [
      { name: 'Warm Editorial', archetype: 'editorial-kinetic', experimental: false, premise: 'Editorial story', signatureMove: 'Asymmetric spread', tradeoff: 'Longer scroll' },
      { name: 'Calm Tactile', archetype: 'spatial-tactile', experimental: false, premise: 'Tactile cards', signatureMove: 'Floating ledger', tradeoff: 'Less photography' },
    ],
  }
  const dBatch = path.join(dir, 'pack-discover')
  session.pack(run, dBatch)
  session.assign(run, 'discover', 'agent-discover')
  const badDiscFile = path.join(dir, 'bad-disc.json')
  write(badDiscFile, badDiscover)
  assert.throws(() => session.submit(run, 'discover', badDiscFile, 'agent-discover'), /experimental: true/)

  const goodDiscover = structuredClone(badDiscover)
  goodDiscover.postures[1].archetype = 'wildcard-experimental'
  goodDiscover.postures[1].experimental = true
  const goodDiscFile = path.join(dir, 'good-disc.json')
  write(goodDiscFile, goodDiscover)
  assert.equal(session.submit(run, 'discover', goodDiscFile, 'agent-discover').stage, 'research')

  // 2. Research — 20 contemporary references + moodBoard + fontCandidates
  const resDir = path.join(dir, 'res')
  fs.mkdirSync(resDir)
  const scoutingRows = makeScouting20(resDir)
  const researchPayload = {
    scouting: scoutingRows,
    moodBoard: [
      { id: 'a5', whyStrong: 'Tactile spatial clarity and crisp micro-surfaces', craftLesson: 'Layered sheet depth', avoid: 'Do not copy calendar' },
      { id: 's1', whyStrong: 'Modern personal product craft and spring motion', craftLesson: 'Tactile controls', avoid: 'Do not copy branding' },
      { id: 's2', whyStrong: 'Editorial asymmetric framing and bold scale', craftLesson: 'Asymmetric type tension', avoid: 'Do not copy layout verbatim' },
    ],
    fontCandidates: [
      { display: 'Cormorant Garamond', body: 'Golos Text', mono: 'IBM Plex Mono', script: 'cyrillic', vibe: 'Refined editorial', source: 'Google Fonts OFL' },
      { display: 'Unbounded', body: 'Geologica', mono: 'JetBrains Mono', script: 'cyrillic', vibe: 'Expressive kinetic spatial', source: 'Google Fonts OFL' },
    ],
    directions: [
      { leadIds: ['s2', 'a3'], visualTarget: 'Asymmetric editorial spread with calibrated warm tones', antiDrynessNote: 'No flat solid slabs or underlined nav' },
      { leadIds: ['a5', 's1'], visualTarget: 'Interactive tactile ledger with spring motion', antiDrynessNote: 'Avoid dry FAQ wireframes' },
    ],
  }
  const stRes = dispatch('research', 'agent-research', researchPayload, resDir)
  assert.equal(stRes.stage, 'studio')
  assert.deepEqual(stRes.pending, ['studio-1', 'studio-2'])
  assert.ok(fs.existsSync(stRes.portfolio))

  // 3. Parallel Live Art-Directors (studio-1 and studio-2)
  const makeStudioWork = (slot, seedBase, rev = 1) => {
    const wDir = path.join(dir, `${slot}-r${rev}`)
    const proto = path.join(wDir, 'prototype')
    fs.mkdirSync(proto, { recursive: true })
    fs.writeFileSync(path.join(proto, 'index.html'), `<!doctype html><html><body><h1>${slot} rev ${rev}</h1></body></html>`)
    drawPng(path.join(wDir, 'iter1.png'), 320, 200, seedBase + 1)
    drawPng(path.join(wDir, 'screen.png'), 320, 200, seedBase + 2 + rev * 10)
    drawPng(path.join(wDir, 'mobile.png'), 180, 340, seedBase + 3 + rev * 10)
    drawPng(path.join(wDir, 'secondary.png'), 320, 200, seedBase + 4 + rev * 10)
    write(path.join(wDir, 'studio-check.json'), {
      passed: true,
      blockingCount: 0,
      aiTellsCount: rev === 1 && slot === 'studio-2' ? 1 : 0,
      aiTells: rev === 1 && slot === 'studio-2' ? [{width:1440, code:'inspect-hero-clutter'}] : [],
      states: [{ width: 320 }, { width: 390 }, { width: 768 }, { width: 1440 }],
      webfontCheck: { loadedFamilies: ['Unbounded', 'Geologica'] },
      motionCheck: { controlsTotal: 4, controlsWithMotion: 4, reducedMotionSafe: true },
      surfaceCheck: { distinctSurfaces: 4, hairlines: 6, shadows: 3 },
      advisoryIssues: [],
    })
    return {
      workDir: wDir,
      payload: {
        thesis: `Cohesive living design for ${slot} rev ${rev}`,
        posture: slot === 'studio-1' ? 'Warm Editorial' : 'Calm Tactile (Experimental)',
        prototypeDir: 'prototype',
        entry: 'index.html',
        screen: 'screen.png',
        mobile: 'mobile.png',
        secondary: 'secondary.png',
        fontsBundled: [{ family: slot === 'studio-1' ? 'Cormorant Garamond' : 'Unbounded', role: 'display', source: 'font-fetch Google Fonts OFL', scriptVerified: 'cyrillic + ₽' }],
        iterations: [
          { round: 1, screen: 'iter1.png', critiqueAgainstRefs: 'Round 1 felt too flat next to moodBoard', upgradeApplied: 'Added 5-step OKLCH tonal ladder and spring hover states' },
          { round: 2, screen: 'screen.png', critiqueAgainstRefs: 'Matches reference craft bar across desktop and phone', upgradeApplied: 'Refined typographic scale contrast and mobile sheet rhythm' },
        ],
        designSpec: {
          composition: `${slot} asymmetric opening composition`,
          typography: `${slot} bundled expressive Cyrillic pairing`,
          paletteAndSurfaces: `${slot} 5-step color-mix oklab tonal ladder`,
          controlsAndNavigation: `${slot} tactile pill nav and elevated buttons`,
          motionAndTactility: `${slot} cubic-bezier spring transitions with reduced-motion fallback`,
          mediaAndCraft: `${slot} custom SVG geometry and framed portrait`,
          mobileRecomposition: `${slot} portrait sheet choreography at 390px`,
          experimentalBet: `${slot} live interactive question ledger on frame 1`,
        },
        engineeringCheck: 'studio-check.json',
      },
    }
  }

  const sBatch = path.join(dir, 'pack-studio-1')
  session.pack(run, sBatch)
  const w1 = makeStudioWork('studio-1', 10, 1)
  const w2 = makeStudioWork('studio-2', 50, 1)
  session.assign(run, 'studio-1', 'agent-studio-1')
  session.assign(run, 'studio-2', 'agent-studio-2')
  const f1 = path.join(w1.workDir, 'res.json')
  const f2 = path.join(w2.workDir, 'res.json')
  write(f1, w1.payload)
  write(f2, w2.payload)
  session.submit(run, 'studio-1', f1, 'agent-studio-1')
  const stCrit = session.submit(run, 'studio-2', f2, 'agent-studio-2')
  assert.equal(stCrit.stage, 'critic')

  // 4. Visual League Critic — rejects invalid pass when leagueParity is below-references, then requests 1-hop revise on studio-2 only!
  const cBatch1 = path.join(dir, 'pack-critic-1')
  session.pack(run, cBatch1)
  session.assign(run, 'critic', 'agent-critic-1')
  const badCritic = {
    assessments: {
      A: { leagueParity: 'matches-or-exceeds', craftVitality: 'alive', typographyAndPalette: 'Strong serif + warm ladder', compositionAndMotion: 'Confident editorial rhythm', decision: 'pass', artDirectionFix: '' },
      B: { leagueParity: 'below-references', craftVitality: 'dry-or-wireframe', typographyAndPalette: 'Flat surface', compositionAndMotion: 'Static controls', decision: 'pass', artDirectionFix: '' },
    },
    openingPairs: [{ a: 'A', b: 'B', desktop: 'Editorial portrait vs interactive ledger', phone: 'Top crop vs docked card', verdict: 'distinct' }],
    recommended: 'A',
    reason: 'A matches references',
  }
  const badCritFile = path.join(dir, 'bad-critic.json')
  write(badCritFile, badCritic)
  assert.throws(() => session.submit(run, 'critic', badCritFile, 'agent-critic-1'), /aiTellAudit/)
  const tellAudit = { finding: 'revise', evidence: 'Five boxed chips crowd the header' }
  badCritic.assessments.B.aiTellAudit = { '1440:inspect-hero-clutter': tellAudit }
  write(badCritFile, badCritic)
  assert.throws(() => session.submit(run, 'critic', badCritFile, 'agent-critic-1'), /unresolved AI tell/)
  tellAudit.finding = 'matches-lead'
  tellAudit.leadId = 'a3'
  write(badCritFile, badCritic)
  assert.throws(() => session.submit(run, 'critic', badCritFile, 'agent-critic-1'), /assigned visual lead/)
  tellAudit.leadId = 'a5'
  write(badCritFile, badCritic)
  assert.throws(() => session.submit(run, 'critic', badCritFile, 'agent-critic-1'), /must be marked decision: "revise"/)

  const reviseCritic = structuredClone(badCritic)
  reviseCritic.assessments.B.aiTellAudit['1440:inspect-hero-clutter'] = {
    finding: 'revise', evidence: 'Five boxed chips crowd the header'
  }
  reviseCritic.assessments.B.decision = 'revise'
  reviseCritic.assessments.B.artDirectionFix = 'Elevate surface depth with hairline cards and responsive spring hover states to match Bobbin reference'
  const revCritFile = path.join(dir, 'rev-critic.json')
  write(revCritFile, reviseCritic)
  const stRework = session.submit(run, 'critic', revCritFile, 'agent-critic-1')
  // Direct 1-hop return ONLY to studio-2!
  assert.equal(stRework.stage, 'studio')
  assert.deepEqual(stRework.pending, ['studio-2'])

  // 5. studio-2 revises and passes fresh critic
  const w2Rev = makeStudioWork('studio-2', 50, 2)
  const stCrit2 = dispatch('studio-2', 'agent-studio-2-rev', w2Rev.payload, w2Rev.workDir)
  assert.equal(stCrit2.stage, 'critic')

  const passCritic = {
    assessments: {
      A: { leagueParity: 'matches-or-exceeds', craftVitality: 'alive', typographyAndPalette: 'Expressive serif + calibrated ladder', compositionAndMotion: 'Strong asymmetric editorial spread', decision: 'pass', artDirectionFix: '' },
      B: { leagueParity: 'matches-or-exceeds', craftVitality: 'alive', typographyAndPalette: 'Bold Unbounded display + layered dark surface', compositionAndMotion: 'Tactile ledger with spring motion', decision: 'pass', artDirectionFix: '' },
    },
    openingPairs: [{ a: 'A', b: 'B', desktop: 'Asymmetric editorial spread vs spatial tactile ledger', phone: 'Editorial crop vs floating bottom bar', verdict: 'distinct' }],
    recommended: 'B',
    reason: 'Both match reference league; B delivers the strongest experimental bet',
  }
  const stChoice = dispatch('critic', 'agent-critic-2', passCritic, dir)
  assert.equal(stChoice.stage, 'choice')
  assert.equal(stChoice.comparison.options.length, 2)

  // 6. User chooses B -> design-ready -> workflow audit passes -> export-design works!
  const stReady = session.submit(run, 'select', 'B')
  assert.equal(stReady.stage, 'design-ready')
  const audit = workflow.audit(session.load(run))
  assert.equal(audit.done, true)
  // Compact agent count: discover + research + studio-1 + studio-2 + critic-1 + studio-2-rev + critic-2 = 7 (with a full revision cycle!)
  assert.equal(audit.steps.length, 7)

  const outDir = path.join(dir, 'exported-design')
  const review = workflow.deliver(session.load(run), outDir)
  const exported = require('../plugins/appforge/lib/studio').exportBoards(session.load(run), outDir)
  assert.equal(exported.stage, 'design-ready')
  assert.ok(fs.existsSync(path.join(outDir, 'system.json')))
  assert.ok(fs.existsSync(path.join(outDir, 'prototype/index.html')))
  assert.ok(fs.existsSync(review.portfolio))
  assert.ok(fs.existsSync(review.decisions))
})

test('review gallery exposes every view, the runnable file and design notes as relative URLs', () => {
  const page = require('../plugins/appforge/lib/studio-comparison')('/demo/gallery', [{
    label: 'A', posture: '<em>Photo</em>', thesis: 'Training',
    desktop: '/demo/gallery/desk.png', mobile: '/demo/gallery/phone.png',
    secondary: '/demo/case 1/detail.png', liveHtml: '/demo/case 1/index.html',
    spec: '/demo/case 1/spec/index.html',
  }], 'Сайт тренера')
  for (const link of ['desk.png','phone.png','../case%201/detail.png','../case%201/index.html','../case%201/spec/index.html'])
    assert.ok(page.includes('href="' + link + '"'))
  assert.match(page, /Открыть сайт/)
  assert.doesNotMatch(page, /<em>|\/demo\//)
})
