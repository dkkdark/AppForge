const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { PNG } = require('pngjs')
const { start, load, packet, submit } = require('../plugins/appforge/lib/session')
const { live } = require('../plugins/appforge/lib/contracts')

function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'appforge-game-portfolio-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

function drawPng(file, { width = 460, height = 280, bg = 0xf4efe6ff, fg = 0x1e2a3aff, accent = 0xd96b27ff, seed = 0 } = {}) {
  const im = new PNG({ width, height })
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let c = bg
      const dx = x - (90 + ((seed * 29) % (width - 180)))
      const dy = y - (70 + ((seed * 23) % (height - 140)))
      if (dx * dx + dy * dy < 38 * 38) c = accent
      else if (x > 20 && x < width - 20 && y > 18 && y < 44 + (seed % 7) * 2) c = fg
      im.data.writeUInt32BE(c, 4 * (width * y + x))
    }
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, PNG.sync.write(im))
  return file
}

function buildGamePortfolio(folder) {
  const pfDir = path.join(folder, 'portfolio')
  const elDir = path.join(pfDir, 'elements')
  fs.mkdirSync(elDir, { recursive: true })
  const boundaries = [
    'Avoid cloning the blue mascot silhouette and night-sky badge from g01',
    'Never reproduce the isometric cabin geometry or store logo from g02',
    'Skip the floating gold ribbon banner and serif title lockup from g03',
    'Omit the glossy red heart counter and top pill rail seen in g04',
    'Exclude the handheld speaker grille molding and shell branding from g05',
    'Reject the multi-tab shop drawer and coin currency icon set from g06',
    'Leave out the parchment corner curls and stamp borders from g07',
    'Do not borrow the cloud parallax sprite sheet or day banner from g08',
    'Keep out the arcade scoreboard outline and blinking arrows from g09',
    'Do not reuse the woodland tree frame or bottom dock icons from g10',
  ]
  const inspirations = Array.from({ length: 10 }, (_, i) => {
    const id = 'g' + String(i + 1).padStart(2, '0')
    const rel = 'portfolio/' + id + '.png'
    drawPng(path.join(folder, rel), {
      bg: i % 2 ? 0xf5ecdfff : 0x1d2538ff,
      fg: i % 2 ? 0x222638ff : 0xf4d58dff,
      accent: 0xc8553dff + i * 0x00070300,
      seed: i + 1,
    })
    return {
      id,
      source: i < 3
        ? 'https://x.com/indieartist' + i + '/status/' + (2000000000 + i)
        : i < 6
          ? 'https://www.gameuidatabase.com/gameData.php?id=' + (100 + i)
          : 'https://studio' + i + '.itch.io/owl-world-' + i,
      image: rel,
      take: 'Studied distinct silhouette rhythm, negative sky space and tactile pixel bevel detail #' + (i + 1),
      doNotCopy: boundaries[i],
    }
  })

  const cropRoles = [
    ['character-or-hero', 'g01', 'Compact 3/4 owl silhouette with matte gouache feather planes, quiet eye glint, zero symmetrical vector cheeks'],
    ['world-ground-lighting', 'g02', 'Layered dusky pine horizon leaving 42% clear negative sky behind the perch for instant figure-ground contrast'],
    ['hud-status-meter', 'g04', 'Diegetic 5-notch carved wood pip bar anchored to top-left corner with crisp dark ink outline and zero neon glow'],
    ['primary-action-control', 'g05', 'Chamfered tactile brass-and-cream handheld trigger key with 3px pressed depression state and clear thumb reach'],
    ['menu-or-choice-panel', 'g07', 'Slide-up field-journal tray framing three forage items with cost badges separated from owned stock counter'],
    ['title-type-and-numerals', 'g09', 'Custom geometric display lettering paired with tabular numerals for day count and energy delta without Arial'],
  ]
  const elementCrops = cropRoles.map(([element, sourceId, visualDna], i) => {
    const rel = 'portfolio/elements/' + element + '.png'
    drawPng(path.join(folder, rel), {
      width: 320,
      height: 180,
      bg: 0xeae2d2ff,
      fg: 0x263147ff,
      accent: 0x3b8a6eff + i * 0x05020000,
      seed: 10 + i,
    })
    return { element, sourceId, cropImage: rel, visualDna }
  })

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600;800&family=Silkscreen&family=Onest:wght@400;600&display=swap">
<style>body{font-family:'Onest',sans-serif;background:#f5ecdf;color:#1d2538;margin:0;padding:32px}
.sw{display:inline-block;width:44px;height:44px}.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:12px}</style></head>
<body><h1>Game Visual Reference Portfolio — Nocturne Owl Pet</h1>
<p>Curated 10+ game art, indie social posts, GameUI Database, and physical craft inspirations with 6 tight zoomed game element crops.</p>
<div class="swatches">
  <span class="sw" style="background:#f5ecdf"></span>
  <span class="sw" style="background:#1d2538"></span>
  <span class="sw" style="background:#c8553d"></span>
  <span class="sw" style="background:#f4d58d"></span>
  <span class="sw" style="background:#3b8a6e"></span>
</div>
<div class="grid">${inspirations.map((x) => `<figure><img src="${x.id}.png" alt="${x.id}"><figcaption>${x.id}: ${x.take}</figcaption></figure>`).join('\n')}</div>
<section><h2>Zoomed Game Element Crops</h2>${elementCrops.map((c) => `<figure><img src="elements/${c.element}.png" alt="${c.element}"><figcaption>${c.element} (${c.sourceId}): ${c.visualDna}</figcaption></figure>`).join('\n')}</section>
<section><h2>Composition & Element Provenance</h2><p>Each screen (setup, play, outcome) and each game element traces to distinct harvested inspirations to prevent generic AI mobile templates.</p></section>
</body></html>`.padEnd(2800, ' ')

  fs.writeFileSync(path.join(pfDir, 'index.html'), html)
  drawPng(path.join(pfDir, 'portfolio.png'), { width: 800, height: 600, seed: 42 })

  return {
    index: 'portfolio/index.html',
    screenshot: 'portfolio/portfolio.png',
    inspirations,
    elementCrops,
    sampledColors: [
      { hex: '#f5ecdf', role: 'paper', sourceId: 'g01' },
      { hex: '#1d2538', role: 'ink', sourceId: 'g02' },
      { hex: '#c8553d', role: 'primary-accent', sourceId: 'g04' },
      { hex: '#f4d58d', role: 'highlight', sourceId: 'g05' },
      { hex: '#3b8a6e', role: 'world-foliage', sourceId: 'g07' },
    ],
    typography: {
      display: 'Fraunces',
      body: 'Onest',
      sourceIds: ['g09', 'g04'],
    },
    compositionProvenance: [
      {
        screen: 'setup',
        sourceId: 'g02',
        observedInSource: 'Open dusky branch perch framing the owl slightly off-center with bottom forage tray',
        appliedHere: 'Asymmetric twilight window perch with tactile slide-up forage shelf in thumb arc',
        baseModelReflexRejected: 'Centered symmetrical front-facing mascot above 3 equal circular buttons',
      },
      {
        screen: 'play',
        sourceId: 'g05',
        observedInSource: 'Single direct-touch world object lifted toward character while peripheral HUD recedes',
        appliedHere: 'Drag-to-beak berry interaction on clear sky negative space with diegetic wood pip gauge',
        baseModelReflexRejected: 'Three neon rainbow top bars cluttering the character forehead',
      },
      {
        screen: 'outcome',
        sourceId: 'g07',
        observedInSource: 'Compact field-journal stamp card showing feather growth without blocking the habitat',
        appliedHere: 'Bottom-anchored plumage log entry revealing earned feather badge and clear next return cue',
        baseModelReflexRejected: 'Full-screen glossy victory popup with generic floating stars',
      },
    ],
    elementProvenance: [
      {
        element: 'character-or-hero',
        sourceId: 'g01',
        observedInSource: 'Layered matte gouache feather planes and asymmetrical 3/4 ear-tuft posture',
        appliedInCode: 'Layered SVG owl rig with tilted head, folded wing rest state, and quiet eye highlight',
        rationale: 'Reads cleanly at thumb scale without falling into generic big-eyed AI cartoon style',
      },
      {
        element: 'world-ground-lighting',
        sourceId: 'g02',
        observedInSource: 'Deep indigo pine silhouettes framing a warm sunlit cream horizon strip behind actor',
        appliedInCode: 'Two-layer foreground branch vignette isolating 42% bright sky backdrop behind the owlet',
        rationale: 'Preserves figure-ground separation in grayscale and bright outdoor phone glare',
      },
      {
        element: 'hud-status-meter',
        sourceId: 'g04',
        observedInSource: 'Carved 5-pip segmented notch meter with discrete step readability',
        appliedInCode: 'Five-segment hunger/rest notches tucked along the top-left perch beam',
        rationale: 'Shows exact care increment without smooth generic gradient bars',
      },
      {
        element: 'primary-action-control',
        sourceId: 'g05',
        observedInSource: 'Chamfered tactile handheld pad with clear 3px downward press offset',
        appliedInCode: 'Bespoke rounded-rect tactile keys with dark ink base bevel and thumb-width hit targets',
        rationale: 'Feels like a crafted physical toy rather than three glossy web circles',
      },
      {
        element: 'title-type-and-numerals',
        sourceId: 'g09',
        observedInSource: 'Warm serif display wordmark paired with crisp tabular day numerals',
        appliedInCode: 'Fraunces display title and Onest tabular counters across setup, play and outcome',
        rationale: 'Integrates typography into the storybook craft world instead of raw Arial overlays',
      },
    ],
  }
}

test('games require a 10+ inspiration visual portfolio with 6 zoomed elementCrops and propagate it to artists and jury', (t) => {
  const dir = temp(t)
  const root = path.join(dir, 'run')
  const folder = path.join(dir, 'work')
  fs.mkdirSync(folder, { recursive: true })
  const send = (id, data, actor = id) => {
    const file = path.join(folder, id + '-' + Math.random().toString(36).slice(2) + '.json')
    fs.writeFileSync(file, JSON.stringify(data))
    return submit(root, id, file, actor)
  }

  start(root, 'make a mobile game tamagochi about owls')
  const s0 = load(root)
  assert.equal(s0.game.portfolio, true)
  assert.equal(s0.game.mobile, true)
  assert.equal(s0.preview, 'quick')

  // Legacy game runs without game.portfolio remain compatible
  const legacyResearchSchema = live('research', true, false, false, null, {
    standard: 'game',
    preview: 'quick',
    editablePreviews: true,
    visual: true,
    game: { playtest: true, ui: true },
    items: [],
    labels: [],
  })
  assert(!legacyResearchSchema.required.includes('portfolio'))

  send('discover', {
    domains: [['games', 'virtual pets']],
    productTypes: ['mobile game'],
    intentions: ['Raise a pet owl in short daily visits'],
    surfaces: ['Portrait phone and tablet'],
    interactions: ['Tap care trigger', 'Drag berry to owlet'],
    purpose: 'Read an owlet posture, tend needs, and watch plumage evolve.',
    audience: ['Casual players on phones'],
    journeys: [
      { id: 'care', goal: 'Feed hungry owlet', success: 'Owlet eats and hunger pip fills', recovery: 'Berry returns to tray' },
      { id: 'return', goal: 'Return next day to see growth', success: 'Earned feather persists', recovery: 'Offline decay stays bounded' },
    ],
    content: ['Owlet stages', 'Forage tray'],
    constraints: ['Mobile owl virtual pet'],
    assumptions: ['Portrait offline save'],
    unknowns: ['Target phone model'],
    specializations: [{ need: 'Readable owl gaze', investigate: 'Silhouette at thumb scale', test: 'Grayscale readability' }],
    targets: [{ surface: 'Portrait phone and tablet', runtime: 'engine', capabilities: ['engine:Godot', 'touch'], unavailable: [] }],
    inventory: { owlet: 'Interactive owl character rig', tray: 'Forage item selector' },
  })

  const rPkt = packet(root, 'research')
  assert(rPkt.schema.required.includes('portfolio'))
  assert.match(rPkt.instructions, /skills\/game-studio\/visual-portfolio\.md/)
  assert.match(rPkt.instructions, /elementCrops/)

  const storeRefs = [
    ['ref-steam-1', 'https://store.steampowered.com/app/1333910/', 'game art'],
    ['ref-itch-1', 'https://managore.itch.io/windowframe', 'game art'],
    ['ref-itch-1b', 'https://managore.itch.io/windowframe', 'game art'],
    ['ref-ios-1', 'https://apps.apple.com/us/app/finch-self-care-pet/id1528595748', 'mobile pet'],
    ['ref-ios-1b', 'https://apps.apple.com/us/app/finch-self-care-pet/id1528595748', 'mobile pet'],
    ['ref-steam-2', 'https://store.steampowered.com/app/413150/', 'game interface'],
    ['ref-itch-2', 'https://managore.itch.io/roguelight', 'game interface'],
    ['ref-android-2', 'https://play.google.com/store/apps/details?id=jp.co.hit_point.nekoatsume', 'mobile pet'],
    ['ref-android-2b', 'https://play.google.com/store/apps/details?id=jp.co.hit_point.nekoatsume', 'mobile pet'],
  ].map(([id, source, discipline], i) => {
    const rel = 'refs/' + id + '.png'
    drawPng(path.join(folder, rel), { seed: 30 + i })
    return {
      id,
      discipline,
      source,
      title: 'Title ' + id,
      credit: 'Creator ' + id,
      rights: 'Private visual analysis only',
      date: '2026-12-26',
      image: rel,
      region: '0,0,120,90',
      observation: 'Clear framing and silhouette separation in ' + id,
      measurement: '460x280',
      hypothesis: 'Keep sky quiet behind subject',
      principle: 'Protect focal silhouette',
      impression: 'Calm contrast',
      transfer: 'Separate HUD from actor',
      limit: 'Still frame only',
    }
  })

  const portfolio = buildGamePortfolio(folder)
  const researchPayload = {
    workflows: [
      { journey: 'care', object: 'berry', before: 'Hungry owl', action: 'Lift berry', after: 'Full pip', costOfError: 'Retryable', source: 'https://managore.itch.io/windowframe' },
      { journey: 'return', object: 'owl', before: 'Day 1', action: 'Reopen nest', after: 'Day 2 feather', costOfError: 'Unclear growth', source: 'https://play.google.com/store/apps/details?id=jp.co.hit_point.nekoatsume' },
    ],
    investigations: [
      {
        question: 'Does the owl face stay readable while lifting food?',
        sourceIds: ['ref-steam-1', 'ref-itch-1', 'ref-ios-1'],
        test: 'Compare setup and play silhouettes at phone scale',
        study: {
          gameSource: 'https://managore.itch.io/windowframe',
          levelSource: 'https://book.leveldesignbook.com/process/blockout',
          systems: 'loops',
          levels: 'space',
          prediction: 'Clear negative sky above perch keeps gaze visible',
          readingLimit: 'Bibliography only',
          menus: {
            setup: { ref: 'ref-steam-1', detail: 'Single compact tool strip', principle: 'Keep actor dominant' },
            outcome: { ref: 'ref-ios-1', detail: 'Focused day log card', principle: 'Keep progress concise' },
          },
          observation: 'Compact strip preserves figure-ground readability',
          limit: 'Static frame',
        },
      },
      {
        question: 'Can returning players tell a completed care action from a pending one?',
        sourceIds: ['ref-steam-2', 'ref-itch-2', 'ref-android-2'],
        test: 'Compare discrete notch meters vs smooth fills',
        study: {
          gameSource: 'https://managore.itch.io/roguelight',
          levelSource: 'https://book.leveldesignbook.com/process/blockout',
          systems: 'loops',
          levels: 'space',
          prediction: '5 discrete notches make each action step unmistakable',
          readingLimit: 'Bibliography only',
          menus: {
            setup: { ref: 'ref-steam-2', detail: 'Clear item cost badge', principle: 'Separate price from stock' },
            outcome: { ref: 'ref-android-2', detail: 'Compact album badge', principle: 'Show concrete earned reward' },
          },
          observation: 'Discrete step counters remove ambiguity',
          limit: 'Static frame',
        },
      },
    ],
    products: [
      { name: 'Finch', url: 'https://apps.apple.com/us/app/finch-self-care-pet/id1528595748', relationship: 'direct', entry: 'ref-ios-1', inside: 'ref-ios-1b', returnPath: 'daily log', visual: 'warm', function: 'care', content: 'pet', limit: 'store' },
      { name: 'Neko Atsume', url: 'https://play.google.com/store/apps/details?id=jp.co.hit_point.nekoatsume', relationship: 'direct', entry: 'ref-android-2', inside: 'ref-android-2b', returnPath: 'album', visual: 'yard', function: 'visit', content: 'cats', limit: 'store' },
      { name: 'Windowframe', url: 'https://managore.itch.io/windowframe', relationship: 'adjacent', entry: 'ref-itch-1', inside: 'ref-itch-1b', returnPath: 'stage', visual: 'crisp', function: 'frame', content: 'puzzle', limit: 'store' },
    ],
    audienceEvidence: ['Mobile sessions are short one-handed visits'],
    domainRules: ['Missed drag leaves berry available'],
    objects: ['Owlet', 'Perch', 'Berry'],
    decisions: ['Which care action to tend first'],
    opportunities: ['Express mood via ear-tuft and head tilt'],
    gaps: ['Motion timing deferred to Godot trial'],
    references: storeRefs,
    portfolio,
  }

  // Reject uncropped full-page reuse in elementCrops
  const uncroppedBad = structuredClone(researchPayload)
  uncroppedBad.portfolio.elementCrops[0].cropImage = uncroppedBad.portfolio.inspirations[0].image
  assert.throws(() => send('research', uncroppedBad), /uncropped full-page/)

  // Reject raw Arial/Helvetica typography in portfolio
  const sysFontBad = structuredClone(researchPayload)
  sysFontBad.portfolio.typography.display = 'Arial'
  assert.throws(() => send('research', sysFontBad), /real loaded web fonts/)

  // Valid rich game portfolio passes
  const afterResearch = send('research', researchPayload)
  assert.equal(afterResearch.stage, 'editor')
  const editorPkt = packet(root, 'editor')
  assert.equal(editorPkt.data.portfolio.elementCrops.length, 6)

  // Verify author schema for game includes compositionProvenance & elementProvenance
  const gameAuthorSchema = live('author', true, false, false, { owlet: 'rig' }, {
    standard: 'game',
    preview: 'quick',
    editablePreviews: true,
    visual: true,
    game: s0.game,
    items: ['setup', 'play', 'outcome'],
    labels: [],
  })
  assert(gameAuthorSchema.required.includes('compositionProvenance'))
  assert(gameAuthorSchema.required.includes('elementProvenance'))
})
