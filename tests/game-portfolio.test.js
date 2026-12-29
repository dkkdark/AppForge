const craftFixture = require('./craft-fixture')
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
  craftFixture.paint(im, true)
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
          : 'https://studio' + i + '.itch.io/horse-sim-' + i,
      image: rel,
      take: 'Studied distinct silhouette rhythm, negative sky space and tactile pixel bevel detail #' + (i + 1),
      doNotCopy: boundaries[i],
    }
  })

  const cropRoles = [
    ['character-or-hero', 'g01', 'Compact 3/4 silhouette with matte gouache coat planes, clear leg separation, zero flat vector clip-art'],
    ['world-ground-lighting', 'g02', 'Layered dusky pasture horizon leaving 42% clear sky behind actor for instant figure-ground contrast'],
    ['hud-status-meter', 'g04', 'Segmented 5-notch carved trait meter with discrete fill steps, high contrast ink border, zero neon glow'],
    ['primary-action-control', 'g05', 'Chamfered tactile brass-and-timber confirm button with 3px pressed depression state and clear hit target'],
    ['menu-or-choice-panel', 'g07', 'Ledger pedigree panel framing multi-generation bloodline tree, coat swatches, and separated stud fee'],
    ['title-type-and-numerals', 'g09', 'Condensed archival display lettering paired with tabular numerals for speed, stamina, and generation count'],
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
<body><h1>Game Visual Reference Portfolio — Horse Breeding Simulator</h1>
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
<section><h2>Composition & Element Provenance</h2><p>Each screen (setup, play, outcome) and each game element traces to distinct harvested inspirations to prevent empty 2-line slides.</p></section>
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
        observedInSource: 'Herd roster rail on left beside full-scale parent comparison pasture and trait meters',
        appliedHere: 'Live stable stall strip beside paired parent portraits, 5-bar stats, and coat allele chips',
        baseModelReflexRejected: 'Empty slide with only two names and prev/next arrows',
      },
      {
        screen: 'play',
        sourceId: 'g05',
        observedInSource: 'Paired parent profiles framing a dense genetics forecast matrix and tactile confirm trigger',
        appliedHere: 'Full breeding workspace showing 3-generation pedigree links, coat odds swatches, and segmented stat ranges',
        baseModelReflexRejected: 'Sparse 2-line cream card over 70% empty background',
      },
      {
        screen: 'outcome',
        sourceId: 'g07',
        observedInSource: 'Distinct smaller foal anatomy beside dam with compact studbook registration card',
        appliedHere: 'Proportionally drawn long-legged newborn foal beside dam with inherited trait deltas and lineage record',
        baseModelReflexRejected: 'Scaled-down adult horse vector pasted into empty victory frame',
      },
    ],
    elementProvenance: [
      {
        element: 'character-or-hero',
        sourceId: 'g01',
        observedInSource: 'Layered matte gouache coat planes and clear negative gaps between legs',
        appliedInCode: 'Distinct adult and foal anatomy silhouettes with shaded far legs and coat-pattern markings',
        rationale: 'Makes inherited coats and foal growth visually unmistakable without text narration',
      },
      {
        element: 'world-ground-lighting',
        sourceId: 'g02',
        observedInSource: 'Deep slate treeline framing a warm sky band behind the paddock rail',
        appliedInCode: 'Multi-plane sunlit pasture depth keeping 42% quiet sky behind parent silhouettes',
        rationale: 'Separates dark and light horse coats cleanly against the world',
      },
      {
        element: 'hud-status-meter',
        sourceId: 'g04',
        observedInSource: 'Carved 5-notch segmented trait bar aligned to a shared baseline',
        appliedInCode: 'Five-trait segmented bars (Speed, Stamina, Sprint, Jump, Temperament) rendered in both setup and play',
        rationale: 'Transfers the cropped trait-bar mechanic directly into live gameplay screens',
      },
      {
        element: 'primary-action-control',
        sourceId: 'g05',
        observedInSource: 'Chamfered tactile timber-and-brass trigger with recessed inner rule and pressed state',
        appliedInCode: 'Bespoke beveled breeding commit trigger with separated stud fee and balance readout',
        rationale: 'Feels like a crafted game instrument rather than a generic web button with an arrow',
      },
      {
        element: 'title-type-and-numerals',
        sourceId: 'g09',
        observedInSource: 'Condensed archival title lettering paired with crisp tabular figures',
        appliedInCode: 'Distinct display typography per direction paired with tabular numerals for traits and season year',
        rationale: 'Eliminates generic Arial overlays and prevents typographic monoculture across options',
      },
    ],
  }
}

function drawDistinctGamePng(file, { width = 640, height = 360, variant = 'pasture', seed = 0 } = {}) {
  const im = new PNG({ width, height })
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let c
      if (variant === 'pasture') {
        c = y < height * 0.45 ? 0x9ec5d8ff : 0x5d8b46ff
        if (x < width * 0.22 && y > 36) c = 0x3f2920ff
        else if (y > height - 64) c = 0xeae2d2ff
        else if (Math.hypot(x - width * 0.62, y - height * 0.56) < 42 + (seed % 9)) c = 0xc8553dff
      } else {
        c = 0x3b1818ff
        if (x > 34 && x < width - 34 && y > 28 && y < height - 28) c = 0xf5ecdfff
        if (Math.abs(x - width * 0.5) < 4 && y > 28 && y < height - 28) c = 0x5c3a2eff
        if (x > 60 && x < width * 0.44 && y > 70 && y < 140 + (seed % 15)) c = 0x1d2538ff
        if (x > width * 0.56 && x < width - 60 && y > 160 && y < 220 + (seed % 17)) c = 0xc4a344ff
      }
      im.data.writeUInt32BE(c, 4 * (width * y + x))
    }
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  craftFixture.paint(im, true)
  fs.writeFileSync(file, PNG.sync.write(im))
  return file
}

function gameStyle(displayFont) {
  return `@font-face { font-family:'${displayFont}'; src:local('${displayFont}') }
  @font-face { font-family:'Onest'; src:local('Onest') }
  .chestnut { background:#c8553d }
  .palomino { background:#f4d58d }
  .smoky { background:#1d2538 }
  body { margin:0; font-family:'Onest',sans-serif; background:#f5ecdf; color:#1d2538; }
  h1, h2 { font-family:'${displayFont}',sans-serif; }
  .hud-bar { display:grid; grid-template-columns:repeat(5,1fr); gap:8px; padding:12px; background:#1d2538; color:#f5ecdf; }
  .meter { height:10px; background:#3b8a6e; border:1px solid #1d2538; }
  .pedigree-tree { display:grid; grid-template-columns:repeat(3,1fr); gap:14px; padding:16px; }
  .coat-swatch { display:inline-block; width:24px; height:24px; border:2px solid #1d2538; }
  .roster-strip { display:flex; gap:10px; padding:12px; }
`
}
function makeFastGameAuthor(folder, tag, displayFont, seedBase, receipt) {
  const edDir = path.join(folder, 'editable')
  const richHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="style.css"></head><body>
<header class="hud-bar"><h1>${tag}</h1><span>Spring · Year 1</span><span>Treasury 2,400</span><span>Stalls 6/8</span></header>
<main>
  <section class="roster-strip">${Array.from({ length: 6 }, (_, i) => `<article><h3>Horse #${i + 1}</h3><div class="meter"></div><span>Speed ${72 + i * 3} / Stamina ${70 + i * 4}</span></article>`).join('\n')}</section>
  <section class="pedigree-tree">
    <div><h2>Sire Lineage</h2><p>G1: Copper Ridge × Starlight · G2: Ironclad × Meadow Lark · Alleles Ee Aa Dd</p></div>
    <div><h2>Coat Probability</h2><span class="coat-swatch chestnut"></span><span>Chestnut 45%</span><span class="coat-swatch palomino"></span><span>Palomino 30%</span><span class="coat-swatch smoky"></span><span>Smoky Black 25%</span></div>
    <div><h2>Projected Foal Stats</h2><div class="meter"></div><div class="meter"></div><div class="meter"></div><div class="meter"></div><div class="meter"></div></div>
  </section>
</main></body></html>`.padEnd(5600, ' ')
  craftFixture.assemble(edDir, receipt, richHtml)

  const variant = seedBase === 10 ? 'pasture' : 'folio'
  drawDistinctGamePng(path.join(folder, 'screen.png'), { width: 640, height: 360, variant, seed: seedBase + 1 })
  drawDistinctGamePng(path.join(folder, 'cleanPlay.png'), { width: 640, height: 360, variant, seed: seedBase + 15 })
  drawDistinctGamePng(path.join(folder, 'setup.png'), { width: 640, height: 360, variant, seed: seedBase + 23 })
  drawDistinctGamePng(path.join(folder, 'outcome.png'), { width: 640, height: 360, variant, seed: seedBase + 31 })
  drawDistinctGamePng(path.join(folder, 'mobile.png'), { width: 390, height: 680, variant, seed: seedBase + 7 })
  drawDistinctGamePng(path.join(folder, 'toolkit.png'), { width: 640, height: 420, variant, seed: seedBase + 19 })

  return {
    thesis: `${tag} delivers dense playable breeding HUD craft grounded in harvested game crops.`,
    movement: tag + ' Game Art Direction',
    designConcept: {
      compositionArchetype: seedBase === 10 ? 'pasture-hud-stage' : 'engraved-studbook-ledger',
      groundMode: seedBase === 10 ? 'sunlit-paddock' : 'dark-oxblood-folio',
      brandMarkStyle: seedBase === 10 ? 'carved-stable-emblem' : 'condensed-archival-masthead',
      brandTreatment: 'Custom game title lettering integrated into the habitat frame',
      focalCraft: 'Multi-layer horse anatomy paired with live trait bars and coat allele odds',
      distinctiveDetail: 'Interactive 3-generation pedigree tree and segmented trait comparison bars',
      visualMedium: seedBase === 10 ? 'Crisp layered pixel-art pasture sim' : 'Engraved botanical studbook plate',
    },
    signatureInteraction: 'Select parents from herd strip to preview live coat-allele swatches and 5-trait projections.',
    contrastPairs: craftFixture.pairs,
    colors: {
      ground: '#f5ecdf',
      ink: '#1d2538',
      accent: '#c8553d',
      highlight: '#f4d58d',
      creativeTint: '#5c4b8a',
    },
    typography: {
      display: displayFont + ' 700',
      body: 'Onest 500',
      scaleRule: 'Display 34px / Trait label 13px / Tabular figures 15px',
    },
    gameCraft: {
      artMedium: seedBase === 10 ? 'Layered pixel-art stable diorama with timber HUD' : 'Engraved copperplate studbook folio with brass clasps',
      playableHudDensity: 'Herd roster strip, 5 segmented stat bars, coat allele probability swatches, 3-gen pedigree tree, season and treasury HUD',
      characterAndStateCraft: 'Distinct long-legged foal anatomy beside dam on outcome, distinct mare/stallion posture and coat markings on setup and play',
      worldToHudSeparation: 'Quiet sky and parchment margins keep animal silhouettes readable with HUD toggled off in cleanPlay',
      removedClutter: 'Removed tutorial paragraphs, generic web navbars, and decorative tracked eyebrows',
    },
    compositionProvenance: [
      {
        screen: 'setup',
        sourceId: 'g02',
        observedInSource: 'Herd roster rail on left beside full-scale parent comparison pasture and trait meters',
        appliedHere: 'Left herd roster strip beside paired parent portraits, 5-bar stats, and coat allele chips',
        baseModelReflexRejected: 'Empty slide with only two names and prev/next arrows',
      },
      {
        screen: 'play',
        sourceId: 'g05',
        observedInSource: 'Paired parent profiles framing a dense genetics forecast matrix and tactile confirm trigger',
        appliedHere: 'Full breeding workspace showing 3-generation pedigree links, coat odds swatches, and segmented stat ranges',
        baseModelReflexRejected: 'Sparse 2-line cream card over 70% empty background',
      },
      {
        screen: 'outcome',
        sourceId: 'g07',
        observedInSource: 'Distinct smaller foal anatomy beside dam with compact studbook registration card',
        appliedHere: 'Proportionally drawn long-legged newborn foal beside dam with inherited trait deltas and lineage record',
        baseModelReflexRejected: 'Scaled-down adult horse vector pasted into empty victory frame',
      },
    ],
    elementProvenance: [
      {
        element: 'character-or-hero',
        sourceId: 'g01',
        observedInSource: 'Layered matte gouache coat planes and clear negative gaps between legs',
        appliedInCode: 'Distinct adult and foal anatomy silhouettes with shaded far legs and coat-pattern markings',
        rationale: 'Makes inherited coats and foal growth visually unmistakable without text narration',
      },
      {
        element: 'world-ground-lighting',
        sourceId: 'g02',
        observedInSource: 'Deep slate treeline framing a warm sky band behind the paddock rail',
        appliedInCode: 'Multi-plane sunlit pasture depth keeping 42% quiet sky behind parent silhouettes',
        rationale: 'Separates dark and light horse coats cleanly against the world',
      },
      {
        element: 'hud-status-meter',
        sourceId: 'g04',
        observedInSource: 'Carved 5-notch segmented trait bar aligned to a shared baseline',
        appliedInCode: 'Five-trait segmented bars (Speed, Stamina, Sprint, Jump, Temperament) rendered in both setup and play',
        rationale: 'Transfers the cropped trait-bar mechanic directly into live gameplay screens',
      },
      {
        element: 'primary-action-control',
        sourceId: 'g05',
        observedInSource: 'Chamfered tactile timber-and-brass trigger with recessed inner rule and pressed state',
        appliedInCode: 'Bespoke beveled breeding commit trigger with separated stud fee and balance readout',
        rationale: 'Feels like a crafted game instrument rather than a generic web button with an arrow',
      },
      {
        element: 'title-type-and-numerals',
        sourceId: 'g09',
        observedInSource: 'Condensed archival title lettering paired with crisp tabular figures',
        appliedInCode: 'Distinct display typography paired with tabular numerals for traits and season year',
        rationale: 'Eliminates generic Arial overlays and prevents typographic monoculture across options',
      },
    ],
    antiSlopCheck: {
      avoidedCliche: 'Zero tracked dash eyebrows, zero empty 2-line slides, zero identical web topbars across options',
      swapLabelTest: 'Coat swatches, pedigree tree, and 5-trait bars clearly belong only to a horse breeding simulator',
      squintTest: 'Animal silhouettes and tactile breeding action dominate while dense HUD groups cleanly along edges',
    },
    screen: 'screen.png',
    setup: 'setup.png',
    outcome: 'outcome.png',
    cleanPlay: 'cleanPlay.png',
    mobile: 'mobile.png',
    toolkit: 'toolkit.png',
    editable: 'editable',
    tools: [{ name: 'Playwright', usedFor: 'Render game boards from editable sources', license: 'Apache-2.0', cost: '0' }],
  }
}

test('fast game studio end-to-end: two major references, withheld rationale, independent kits and declared font checks, blind jury, and choice gallery', (t) => {
  const dir = temp(t)
  const root = path.join(dir, 'run')
  const folder = path.join(dir, 'work')
  fs.mkdirSync(folder, { recursive: true })
  const send = (id, data, baseDir = folder, actor = id) => {
    const file = path.join(baseDir, id + '-' + Math.random().toString(36).slice(2) + '.json')
    fs.writeFileSync(file, JSON.stringify(data))
    return submit(root, id, file, actor)
  }

  // Explicit fast studio mode with portfolio: true for games
  start(root, 'create a game horses breeding simulator', { preview: 'fast' })
  const s0 = load(root)
  assert.equal(s0.preview, 'fast')
  assert.equal(s0.game.portfolio, true)

  // 1. Discover requires engine target + distinct worldSeeds
  const dPkt = packet(root, 'discover')
  assert.match(dPkt.instructions, /skills\/game-studio\/visual-portfolio\.md/)
  send('discover', {
    domains: [['games', 'horse breeding']],
    productTypes: ['simulation game'],
    intentions: ['Breed horses and inherit coats and stats across generations'],
    surfaces: ['desktop and mobile stable'],
    interactions: ['Browse herd roster', 'Compare parent genetics', 'Register newborn foal'],
    purpose: 'Pair mares and stallions, inspect coat/stat odds, and raise distinct bloodlines.',
    audience: ['Strategy and animal-sim players'],
    journeys: [
      { id: 'breed', goal: 'Compare parents and breed', success: 'Foal inherits coats and stats', recovery: 'Cancel pairing without spending stud fee' },
      { id: 'raise', goal: 'Advance seasons and continue bloodline', success: 'Matured foal joins breeding roster across reload', recovery: 'Hire outside stud when herd is related' },
    ],
    content: ['Herd roster', '5-trait comparison meters', 'Coat probability swatches', '3-generation pedigree tree'],
    constraints: ['Playable Godot horse breeding simulator'],
    assumptions: ['Offline single-player save'],
    unknowns: ['Preferred art medium'],
    specializations: [{ need: 'Readable coat genetics', investigate: 'Allele chips + live foal forecast', test: 'Hide labels and check coat contrast' }],
    targets: [{ surface: 'desktop and mobile stable', runtime: 'engine', capabilities: ['engine:Godot', 'pointer'], unavailable: [] }],
    sharedCase: 'Pair the two starters and compare the resulting foal',
    worldSeeds: [
      { observation:'Which parent carries each trait', form:'Align two pedigrees around the foal',tradeoff:'Less pasture',changedCondition:'No inherited traits',consequence:'Drop the pedigree'},
      { observation:'Coat color changes at maturity', form:'Follow a foal growing through seasons',tradeoff:'Only one parent in focus',changedCondition:'Adults only',consequence:'Drop seasonal ghosting'},
    ],
    appCompleteness: {
      coreFlows: ['select-parents', 'inspect-genetics-forecast', 'register-foal-and-advance-season'],
      realViews: ['setup-paddock', 'play-forecast', 'outcome-birth-log'],
      minRealItems: 6,
      persistence: 'Godot local JSON save persists herd, pedigree, and season across relaunch',
    },
    editorial: [
      { id: 'genetics', question: 'How are coat odds communicated?', decision: 'include', evidence: 'artifact', note: 'Show explicit coat swatches and percentages' },
    ],
  })

  // Inspectable structural references are locked before drawing.
  const rPkt = packet(root, 'research')
  assert.match(rPkt.instructions, /skills\/game-studio\/visual-portfolio\.md/)
  const portfolio = buildGamePortfolio(folder)
  const researchData = {
    categoryDefault: 'Generic mobile horse card carousel with glossy popups',
    inferredImprovement: {
      gap: 'Players lose sight of parent coat markings and trait deltas during breeding confirmation',
      decision: 'Keep both parent profiles, 5-trait bars, coat swatches, and pedigree links visible together',
      journey: 'breed',
      test: 'Verify parent stats, coat odds, and stud fee read cleanly without modal switching',
    },
    portfolio,
    references: [
      { id: 'r1', title: 'Ranch of Rivershine', source: 'https://store.steampowered.com/app/1559600', discipline: 'game ui', observation: 'Paired parent columns with trait meters', avoid: 'Cramped stacked panels', opportunity: 'Pair 5-trait bars with coat swatches' },
      { id: 'r2', title: 'Interface in Game RDR2', source: 'https://interfaceingame.com/games/red-dead-redemption-2/', discipline: 'archival catalog', observation: 'Facing catalog pages with heavy numerals', avoid: 'Weapon clutter', opportunity: 'Adapt facing spread for pedigree & genetics' },
    ],
    investigations: [
      { displayFamily: 'Silkscreen', leadSourceId: 'g02', colorRelationship: 'Pale ink over broad dark timber bands', question: 'How to show 5-trait comparisons without obscuring horse coats?', angle: 'Timber edge HUD vs engraved ledger columns', avoid: 'Empty 2-line slide' },
      { displayFamily: 'Fraunces', leadSourceId: 'g05', colorRelationship: 'Ochre and copper separating generations on paper', question: 'How to make foal inheritance immediately readable on birth?', angle: 'Distinct foal anatomy beside dam with trait deltas', avoid: 'Scaled-down adult vector' },
    ],
    gaps: ['Motion timing deferred to Godot build'],
  }

  craftFixture.focused(researchData,true)
  const repeated=structuredClone(researchData)
  repeated.portfolio.sources[1].image=repeated.portfolio.sources[0].image
  assert.throws(()=>send('research', repeated),/Duplicate source pixels/)
  const tooMany=structuredClone(researchData)
  tooMany.portfolio.sources.push(...tooMany.portfolio.sources)
  assert.throws(()=>send('research',tooMany),/more than 3/)
  const afterResearch = send('research', researchData)
  assert.equal(afterResearch.stage, 'kit')
  assert.deepEqual(afterResearch.pending, ['kit-1', 'kit-2'])
  const prompts = [
    'Frame the projected foal with both pedigrees. Check the inherited coat beside both parents.',
    'Keep the growing foal in view as seasons change. Test the mature coat on mobile.',
  ]
  for (const [i, id] of afterResearch.pending.entries()) {
    const { inquiry, evidence } = packet(root, id).data
    const baseDir = path.join(folder, id)
    const kit = craftFixture.prepareKit(baseDir, evidence, 'game', gameStyle(inquiry.displayFamily), prompts[i])
    send(id, kit, baseDir)
  }
  assert.deepEqual(load(root).pending, ['inspect-1', 'inspect-2'])
  for (const id of load(root).pending) {
    const { data } = packet(root, id)
    assert.equal(data.order.components.length, 9)
    assert.equal(data.views, undefined)
    send(id, craftFixture.benchmark(data))
  }
  assert.deepEqual(load(root).pending, ['author-1', 'author-2'])
  const first = packet(root, 'author-1').data.kit
  const second = packet(root, 'author-2').data.kit
  assert.deepEqual([first.prompt, second.prompt], prompts)
  assert.equal(first.kind, 'game')

  // Parallel authors must use the assigned components and declared display face.
  const a1Dir = path.join(folder, 'author1')
  const a2Dir = path.join(folder, 'author2')
  const a1Payload = makeFastGameAuthor(a1Dir, 'Meadow Pixel Ranch', 'Silkscreen', 10, first)
  const a2Payload = makeFastGameAuthor(a2Dir, 'Copperplate Studbook', 'Fraunces', 30, second)

  craftFixture.focused(a1Payload,true)
  craftFixture.focused(a2Payload,true)
  // Lazy thin editable code (< 5000 bytes) rejected
  const origHtml = fs.readFileSync(path.join(a1Dir, 'editable', 'index.html'), 'utf8')
  fs.writeFileSync(path.join(a1Dir, 'editable', 'index.html'), '<html><body><h1>Lazy 2-line slide</h1><p>Speed 84</p></body></html>')
  assert.throws(() => send('author-1', a1Payload, a1Dir, 'artist-1'), /too thin/)
  fs.writeFileSync(path.join(a1Dir, 'editable', 'index.html'), origHtml)

  // Identical cleanPlay and screen rejected
  const sameClean = structuredClone(a1Payload)
  sameClean.cleanPlay = 'screen.png'
  assert.throws(() => send('author-1', sameClean, a1Dir, 'artist-1'), /cleanPlay must differ/)

  const ed = path.join(a1Dir, 'editable')
  const css = path.join(ed, 'style.css')
  const approved = fs.readFileSync(css)
  fs.appendFileSync(css, '.meter { height:1px }')
  craftFixture.refreshReferences(ed, 'game')
  assert.throws(() => send('author-1', a1Payload, a1Dir, 'artist-1'), /Changed approved component/)
  fs.writeFileSync(css, approved)
  craftFixture.refreshReferences(ed, 'game')
  // Valid author-1 passes
  send('author-1', a1Payload, a1Dir, 'artist-1')

  // Reject declaring a font the HTML does not load.
  const clonedFontA2 = structuredClone(a2Payload)
  clonedFontA2.typography.display = 'Silkscreen 700'
  assert.throws(() => send('author-2', clonedFontA2, a2Dir, 'artist-2'), /declared display font|assigned in your investigation/)

  // Valid author-2 with distinct display font ('Fraunces') passes -> straight to blind jury!
  const afterAuthors = send('author-2', a2Payload, a2Dir, 'artist-2')
  assert.equal(afterAuthors.stage, 'jury')

  // No toolkit or notes reach first review.
  const jPkt = packet(root, 'jury')
  assert.deepEqual(jPkt.data.sequence,['screen (play)','mobile','setup','outcome','cleanPlay'])
  assert.deepEqual(Object.keys(jPkt.data).sort(),['brief','candidates','sequence','sharedCase'])
  assert.equal(jPkt.data.candidates.A.length,5)
  let afterJury = send('jury', {
    choice: 'A',
    distinctPremises: true,
    layoutDiversityPassed: true,
    layoutDiversityEvidence: 'Pixel pasture timber HUD vs dark oxblood copperplate studbook spread with distinct fonts',
    difference: 'Pixel diorama pasture sim with Silkscreen vs engraved archival studbook with Fraunces',
    reason: 'Both pass game density, visual transfer against elementCrops, and typography divergence.',
    admission: {
      A: {
        firstRead: 'Dense pixel-art paddock with 5-notch trait bars and coat allele odds',
        ...craftFixture.subjectReview(true),
        craftCohesion: true,
        craftEvidence: 'Cropped trait meters and chamfered timber trigger visibly transfer into play and setup',
        antiSlopPassed: true,
        antiSlopEvidence: 'Zero empty slides, zero tracked eyebrows, distinct foal anatomy on outcome',
        taskClarity: true,
        blockingDefects: [],
        refinements: ['Sharpen pedigree line contrast by 10%'],
        decision: 'pass',
        action: 'Carry pixel pasture HUD and coat swatches into Godot build',
      },
      B: {
        firstRead: 'Engraved equestrian ledger pairing 3-generation pedigree with coat probability swatches',
        ...craftFixture.subjectReview(true),
        craftCohesion: true,
        craftEvidence: 'Archival typography and ruled catalog columns directly echo RDR2 crop without copying',
        antiSlopPassed: true,
        antiSlopEvidence: 'Rich playable density across all leaves and distinct display font from option A',
        taskClarity: true,
        blockingDefects: [],
        refinements: [],
        decision: 'pass',
        action: 'Preserve copperplate pedigree layout and wax coat badges',
      },
    },
  }, folder, 'jury-1')

  assert.deepEqual(afterJury.pending, ['compare-1', 'compare-2'])
  for (const id of afterJury.pending) {
    const { data, instructions } = packet(root, id)
    assert.match(instructions, /benchmark.md/)
    assert.deepEqual(Object.keys(data.views), ['screen', 'mobile', 'setup', 'outcome', 'cleanPlay'])
    const slot = id.replace('compare-', 'author-')
    const concept = load(root).concepts[slot]
    for (const [view, file] of Object.entries(data.views)) assert.equal(file, concept[view])
    assert(!JSON.stringify(data).includes(prompts[id === 'compare-1' ? 1 : 0]))
    afterJury = send(id, craftFixture.benchmark(data))
  }
  // 5. Choice exposes gallery (Setup / Gameplay / Outcome / HUD off / Mobile / Controls) + Visual Portfolio link!
  assert.equal(afterJury.stage, 'choice')
  assert(afterJury.portfolio && fs.existsSync(afterJury.portfolio.index))
  const galleryHtml = fs.readFileSync(afterJury.gallery, 'utf8')
  assert.match(galleryHtml, /Setup/)
  assert.match(galleryHtml, /Gameplay/)
  assert.match(galleryHtml, /Outcome/)
  assert.match(galleryHtml, /HUD off/)
  assert.match(galleryHtml, /Controls and details/)
  assert.equal(submit(root, 'select', 'A').stage, 'build')
  const build = packet(root, 'build')
  assert.deepEqual(build.data.kit, load(root).kits[load(root).selectedId])
  const product = path.join(folder, 'product')
  fs.cpSync(build.data.selected.editable, product, { recursive: true })
  fs.appendFileSync(path.join(product, 'style.css'), '.meter { height:1px }')
  const buildResponse = {
    source: 'product', entry: 'index.html',
    implemented: { breed: 'parent picker', raise: 'season control' },
    implementedFlows: { pair: 'pair parents' },
    realViewsBuilt: ['select', 'breed', 'register'],
    realItemCount: 6, persistenceVerified: true,
    fidelityNotes: 'Match parent strips', inferredOutcome: 'Traits stay visible',
    proofs: [], limitations: [], blocked: [],
    tools: [{ name: 'Godot', usedFor: 'runtime', license: 'MIT', cost: 'free' }],
  }
  assert.throws(() => send('build', buildResponse, folder, 'compare-1'), /Reviewer cannot implement/)
  assert.throws(() => send('build', buildResponse), /Changed approved component/)

  // Isolate the production review contract from the external engine trial.
  const production = load(root)
  production.stage = 'review'
  production.pending = ['art', 'technical']
  production.candidate = { visual: { views: [{ file: production.selected.screen }] } }
  fs.writeFileSync(path.join(root, 'session.json'), JSON.stringify(production))
  const art = packet(root, 'art')
  assert.match(art.instructions, /benchmark.md/)
  assert.deepEqual(art.data.kit, build.data.kit)
  assert.deepEqual(art.data.baseline, production.benchmark.inspect[production.selectedId].report)
  assert.deepEqual(art.data.evidence, production.field.evidence)
  const report = {
    ...craftFixture.subjectReview(true),
    verdict: 'accept', fidelity: true, antiSlopPassed: true, craftCohesion: true,
    findings: [{ region: 'stable', observation: 'Forecast visible', consequence: 'Parent choice clear' }],
    actions: [], uncertainty: 'Synthetic review contract',
  }
  assert.throws(() => send('art', report), /benchmark/)
  report.benchmark = craftFixture.benchmark(art.data, 'unknown')
  assert.throws(() => send('art', report), /unresolved craft repair/)
  report.verdict = 'revise'
  assert.deepEqual(send('art', report).pending, ['technical'])
  assert.match(load(root).reviews.art.actions.join(' '), /Keep the quantity/)
})

test('legacy quick game runs keep portfolio schema compatibility and backwards support', () => {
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

  const upgradedQuickSchema = live('research', true, false, false, null, {
    standard: 'game',
    preview: 'quick',
    editablePreviews: true,
    visual: true,
    game: { playtest: true, ui: true, portfolio: true },
    items: [],
    labels: [],
  })
  assert(upgradedQuickSchema.required.includes('portfolio'))
})
