const craftFixture = require('./craft-fixture')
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
const { search, references } = require(mod + 'lab')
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
  craftFixture.paint(im, false)
  fs.writeFileSync(file, PNG.sync.write(im))
  return file
}

function catalogStyle(displayFont) {
  return `:root{--ground:#ffffff;--surface:#f3f5fc;--ink:#0f172a;--primary:#1d4ed8;--accent:#ff7a00}body{margin:0;font-family:'${displayFont}',sans-serif;background:var(--ground);color:var(--ink);line-height:1.5}header,section,footer{max-width:1240px;margin:0 auto;padding:28px 32px}main{background:var(--surface)}nav{display:flex;gap:24px;align-items:center}button{background:var(--primary);color:var(--ground);border:0;border-radius:10px;padding:10px 18px;font-weight:600;cursor:pointer}.row{display:flex;justify-content:space-between;align-items:center;gap:20px;border-bottom:1px solid var(--surface);padding:14px 0;background:var(--ground)}.meta{display:flex;align-items:center;gap:14px;font-variant-numeric:tabular-nums}.faq{border-bottom:1px solid var(--surface);padding:14px 0}footer{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;background:var(--ink);color:var(--ground)}`
}
function realisticAuthorHtml(tag, extra = '', displayFont = 'Onest', receipt) {
  const fontUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(displayFont)}:wght@400;600;700&display=swap`
  const styles = receipt
    ? '<link rel="stylesheet" href="style.css">'
    : `<link rel="stylesheet" href="${fontUrl}"><style>${catalogStyle(displayFont)}</style>`
  const pad = Array.from(
    { length: 24 },
    (_, i) =>
      `<article class="row"><div><h3>Service item ${i + 1} for ${tag}</h3><p>Complete factual specification, transparent turnaround, material details, and verifiable pricing row number ${i + 1} in the main catalog.</p></div><div class="meta"><span>48 h</span><strong>$${20 + i * 5}</strong><button type="button" data-item="${i + 1}">Add</button></div></article>`,
  ).join('\n')
  const faqs = Array.from(
    { length: 5 },
    (_, i) =>
      `<article class="faq"><h3>Common question ${i + 1}</h3><p>Direct factual operational answer explaining timelines, quality inspection, cancellation policy, and accountability without filler.</p></article>`,
  ).join('\n')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${tag}</title>${styles}</head><body><header><nav><a href="#hero">${tag}</a><a href="#catalog">Catalog</a><a href="#process">Method</a><a href="#faq">FAQ</a><a href="#contacts">Contacts</a><button type="button" id="openPlan">Your plan</button></nav></header><main><section id="hero"><h1>${tag}</h1><p>Complete interactive product built strictly from pixel-sampled colors and harvested layout geometry.</p><button type="button" id="cta1">Start scenario</button></section><section id="catalog"><h2>Interactive catalog and pricing</h2><input type="search" aria-label="Search" placeholder="Search items" /><div class="list">${pad}</div></section><section id="process"><h2>How the workflow and inspection operate</h2><p>Step-by-step operational explanation paired with transparent material notes and live schedule recalculation.</p></section><section id="faq"><h2>Policies, guarantees, and common questions</h2>${faqs}</section></main><footer id="contacts"><div><h3>${tag} Studio</h3><p>Main street 24, daily 09:00 to 21:00, direct support line +1 555 014 2890.</p></div><div><h3>Services</h3><p>Primary catalog, scheduled pickup, specialist inspection, and flexible rescheduling.</p></div><div><h3>Accountability</h3><p>Written inspection receipt before work begins, transparent pricing, and verified local persistence.</p></div></footer>${extra}</body></html>`
}

function makeAuthorFiles(dir, tag, kind, displayFont = 'Onest', receipt) {
  const sub = path.join(dir, tag)
  const editable = path.join(sub, 'editable')
  const html = realisticAuthorHtml(tag, '', displayFont, receipt)
  if (receipt) craftFixture.assemble(editable, receipt, html)
  else {
    fs.mkdirSync(editable, { recursive: true })
    fs.writeFileSync(path.join(editable, 'index.html'), html)
  }
  drawPng(sub, 'screen.png', { width: 480, height: 300, kind, seed: tag.length })
  drawPng(sub, 'mobile.png', { width: 220, height: 420, kind, seed: tag.length + 2 })
  drawPng(sub, 'secondary.png', { width: 480, height: 300, kind, seed: tag.length + 4 })
  drawPng(sub, 'toolkit.png', { width: 420, height: 280, kind, seed: tag.length + 6 })
  if (receipt) {
    const capture = path.join(sub,'views')
    fs.mkdirSync(capture)
    for (const [i,key] of discoverPayload().appCompleteness.realViews.entries()) {
      drawPng(capture,key+'.png',{width:720,height:340,kind:['clone-light','dark-sidebar','warm-beige'][i],seed:30+i})
      drawPng(capture,key+'-mobile.png',{width:220,height:340,kind:['clone-light','dark-sidebar','warm-beige'][i],seed:40+i})
    }
  }
  return sub
}

function discoverPayload() {
  return {
    format: 'publication',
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

function makePortfolio(dir) {
  const pfDir = path.join(dir, 'portfolio')
  const fragDir = path.join(pfDir, 'fragments')
  fs.mkdirSync(fragDir, { recursive: true })
  drawPng(pfDir, 'portfolio.png', { width: 420, height: 260, kind: 'studio', seed: 31 })
  const banNotes = [
    'Never clone the vertical ladder specimen grid or top index badge',
    'Avoid copying the solid full-bleed blue poster backdrop',
    'Skip the all-black dark theme wrapper and vertical scale strip',
    'Reject the 5-column dark strip and floating QR modal overlay',
    'Omit the masonry screenshot grid and pro tier filter badges',
    'Drop the currency flag selector and right-to-left form stack',
    'Leave out the fake green live-counter pill and phone frame',
    'Do not borrow the 3-strip horizontal carousel card framing',
    'Avoid the beige-gold palette and intrusive 20% discount popup',
    'Never copy the dark party imagery or italic serif headline',
  ]
  const inspirations = Array.from({ length: 10 }, (_, i) => {
    const num = String(i + 1).padStart(2, '0')
    const fname = `insp-${num}.png`
    drawPng(fragDir, fname, { width: 420, height: 280, kind: i % 2 ? 'dark-studio' : 'studio', seed: 1 + i })
    return {
      id: `insp-${num}`,
      source: `https://example.design/post-${num}`,
      image: `portfolio/fragments/${fname}`,
      take: `Concrete visual and structural ingredient extracted from reference #${num}`,
      doNotCopy: banNotes[i],
    }
  })
  const cardsHtml = inspirations
    .map(
      (item) =>
        `<article><h3>${item.id}</h3><img src="fragments/${path.basename(item.image)}" alt="${item.id}" /><p>${item.take}</p><p>${item.doNotCopy}</p></article>`,
    )
    .join('\n')
  const swatchesHtml = [
    ['#ffffff', 'ground'],
    ['#f3f5fc', 'surface'],
    ['#0f172a', 'ink'],
    ['#1d4ed8', 'primary'],
    ['#ff7a00', 'accent'],
  ]
    .map(([hex, role]) => `<div style="background:${hex};height:72px">${hex} ${role}</div>`)
    .join('\n')
  fs.writeFileSync(
    path.join(pfDir, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"><title>Visual Portfolio</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400;600;700&display=swap"><style>body{font-family:Onest,sans-serif;background:#f3f5fc;color:#0f172a}</style></head><body><h1>Visual Portfolio (10 Real Inspirations)</h1><section>${cardsHtml}</section><section>${swatchesHtml}</section><table><tr><th>Screen</th><th>Source</th><th>Rationale</th></tr><tr><td>Hero</td><td>insp-06</td><td>Centered masthead with asymmetric strip below avoids default left-text/right-photo split</td></tr></table></body></html>`,
  )
  const elemDir = path.join(pfDir, 'elements')
  fs.mkdirSync(elemDir, { recursive: true })
  const elementRoles = [
    ['header', 'insp-05', 'Single-row 72px header with pure wordmark left, 4 links center, and 1 solid CTA pill right'],
    ['opener', 'insp-06', 'Centered bold grotesque masthead above an asymmetric 3-frame photographic strip'],
    ['button', 'insp-07', 'Flat 10px radius solid cobalt fill #1d4ed8 paired with crisp neutral #f3f5fc secondary button'],
    ['control', 'insp-04', 'Dot-free text category pills and 44px bordered search bar with clean focus ring'],
    ['row', 'insp-09', 'Full-width 1px hairline list rows pairing title left with tabular-nums price and stepper right'],
    ['footer', 'insp-10', 'Deep navy 3-column practical footer with calm typographic hierarchy and top hairline'],
  ]
  const elementCrops = elementRoles.map(([element, sourceId, visualDna], i) => {
    const fname = `el-${element}.png`
    drawPng(elemDir, fname, { width: 460, height: 240, kind: i % 2 ? 'studio' : 'dark-studio', seed: 2 + i })
    return {
      element,
      sourceId,
      cropImage: `portfolio/elements/${fname}`,
      visualDna,
    }
  })
  return {
    index: 'portfolio/index.html',
    screenshot: 'portfolio/portfolio.png',
    inspirations,
    elementCrops,
    sampledColors: [
      { hex: '#ffffff', role: 'ground', sourceId: 'insp-01' },
      { hex: '#f3f5fc', role: 'surface', sourceId: 'insp-02' },
      { hex: '#0f172a', role: 'ink', sourceId: 'insp-03' },
      { hex: '#1d4ed8', role: 'primary', sourceId: 'insp-04' },
      { hex: '#ff7a00', role: 'accent', sourceId: 'insp-05' },
    ],
    typography: { display: 'Onest SemiBold', body: 'Onest Regular', sourceIds: ['insp-03', 'insp-04'] },
    compositionProvenance: [
      {
        screen: 'Hero',
        sourceId: 'insp-06',
        observedInSource: 'Centered bold single-color masthead above an edge-to-edge asymmetric photo strip',
        appliedHere: 'Centered Onest H1 with two-button action pair and 3-frame asymmetric visual strip below',
        baseModelReflexRejected: 'Rejected default 50/50 text-left photo-right split hero',
      },
      {
        screen: 'Workspace',
        sourceId: 'insp-08',
        observedInSource: 'Two-column asymmetric index with ruled horizontal rows beside a sticky white calculator card',
        appliedHere: '62/38 desktop grid pairing filterable tabular rows on the left with a sticky calculator on the right',
        baseModelReflexRejected: 'Rejected 3-column boxed SaaS feature card grids',
      },
      {
        screen: 'Process',
        sourceId: 'insp-02',
        observedInSource: 'Soft tinted full-width band alternating calm editorial text and full-bleed photography',
        appliedHere: 'Full-width #f3f5fc surface band separating technical method explanation from crisp photos',
        baseModelReflexRejected: 'Rejected mechanical 01-04 identical hairline icon cards',
      },
      {
        screen: 'Footer',
        sourceId: 'insp-10',
        observedInSource: 'Deep contrast three-column utility footer with crisp top rule and direct practical links',
        appliedHere: 'Structured three-column footer anchoring address, hours, and navigation return',
        baseModelReflexRejected: 'Rejected newsletter-spam mega-footer boilerplate',
      },
    ],
    elementProvenance: [
      {
        element: 'Colors',
        sourceId: 'insp-01',
        observedInSource: 'High-contrast crisp white ground #ffffff with deep navy ink #0f172a and cobalt #1d4ed8',
        appliedInCode: ':root tokens use exact pixel-sampled #ffffff, #f3f5fc, #0f172a, #1d4ed8, #ff7a00',
        rationale: 'Preserves harvested visual cohesion instead of inventing arbitrary base-model hues',
      },
      {
        element: 'Typography',
        sourceId: 'insp-03',
        observedInSource: 'Tight geometric neo-grotesk display headings paired with legible tabular body numerals',
        appliedInCode: 'Loaded Onest 400/600/700 via Google Fonts with -0.03em display tracking and tabular-nums',
        rationale: 'Matches harvested grotesk specimen proportions with full Cyrillic and Latin coverage',
      },
      {
        element: 'Header',
        sourceId: 'insp-05',
        observedInSource: 'Single-row three-zone header placing wordmark left, links center, and one CTA right',
        appliedInCode: '72px sticky header with pure typographic wordmark, four links, and one primary action',
        rationale: 'Keeps top navigation calm without stamping tiny geometric icons beside the logo',
      },
      {
        element: 'Buttons',
        sourceId: 'insp-07',
        observedInSource: 'Solid primary rectangular pill beside a quiet neutral secondary button with 10px radius',
        appliedInCode: '10px radius #1d4ed8 primary fill and #f3f5fc secondary fill with crisp hover contrast',
        rationale: 'Establishes unambiguous action hierarchy without decorative arrows or glow shadows',
      },
      {
        element: 'Filters and inputs',
        sourceId: 'insp-04',
        observedInSource: 'Plain text category pills without colored dots paired with a clean bordered search input',
        appliedInCode: 'Dot-free category tablist and 44px bordered search field with keyboard focus ring',
        rationale: 'Eliminates decorative dot clutter while keeping catalog filtering immediate',
      },
      {
        element: 'Calculator controls',
        sourceId: 'insp-06',
        observedInSource: 'Compact white summary card with segmented mode switch and custom rounded steppers',
        appliedInCode: 'Custom appearance:none checkboxes, hidden number spinners, and live total readout',
        rationale: 'Replaces jarring browser-default inputs with tactile bespoke interactive states',
      },
      {
        element: 'List rows',
        sourceId: 'insp-09',
        observedInSource: 'Full-width ruled rows separating item title, detail, and right-aligned tabular price',
        appliedInCode: '1px horizontal dividers between scannable catalog rows with inline add/stepper controls',
        rationale: 'Improves rapid price comparison compared to repetitive boxed cards',
      },
      {
        element: 'Footer',
        sourceId: 'insp-10',
        observedInSource: 'Three equal practical columns under a clean hairline with calm typographic hierarchy',
        appliedInCode: 'Responsive 3-column footer grid collapsing cleanly to single column at 390px',
        rationale: 'Closes the page cleanly with verifiable address, hours, and contact facts',
      },
    ],
  }
}

function researchPayload(dir) {
  return {
    categoryDefault:
      'Generic fintech hero with navy gradient, stock 3D coins, and 3 identical bordered feature cards.',
    inferredImprovement: {
      gap: 'Static fee pages hide how a 5% volatile allocation affects total capital.',
      decision: 'Provide an interactive one-click crypto zero-out simulation right on Screen 1.',
      journey: 'stress',
      test: 'Clicking the scenario button reduces the highlighted crypto units and shows loss impact.',
    },
    portfolio: makePortfolio(dir),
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
        displayFamily: 'Onest', leadSourceId: 'insp-01',
        colorRelationship: 'Use diluted blue over white with orange for loss.',
        angle: 'Optical studio sculpture on open alabaster ground',
        avoid: 'Bordered cards or generic flat rectangles',
      },
      {
        question: 'How can a calibrated dark-studio risk instrument convey immediate calm authority?',
        displayFamily: 'Literata', leadSourceId: 'insp-02',
        colorRelationship: 'Use white reversed out of dark stock with brass edges.',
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
  displayFont = 'Onest',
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
    contrastPairs: craftFixture.pairs,
    colors: {
      ground: '#ffffff',
      surface: '#f3f5fc',
      ink: '#0f172a',
      primary: '#1d4ed8',
      accent: '#ff7a00',
    },
    typography: {
      display: `${displayFont} SemiBold -0.03em`,
      body: 'Onest Regular 16px/1.45',
      scaleRule: 'Display 52px / Structural 20px / Meta 13px with tabular-nums',
    },
    compositionProvenance: [
      {
        screen: 'Hero',
        sourceId: 'insp-06',
        observedInSource: 'Centered bold single-color masthead above an edge-to-edge asymmetric photo strip',
        appliedHere: 'Centered Onest H1 with two-button action pair and 3-frame asymmetric visual strip below',
        baseModelReflexRejected: 'Rejected default 50/50 text-left photo-right split hero',
      },
      {
        screen: 'Workspace',
        sourceId: 'insp-08',
        observedInSource: 'Two-column asymmetric index with ruled horizontal rows beside a sticky white calculator card',
        appliedHere: '62/38 desktop grid pairing filterable tabular rows on the left with a sticky calculator on the right',
        baseModelReflexRejected: 'Rejected 3-column boxed SaaS feature card grids',
      },
      {
        screen: 'Process',
        sourceId: 'insp-02',
        observedInSource: 'Soft tinted full-width band alternating calm editorial text and full-bleed photography',
        appliedHere: 'Full-width #f3f5fc surface band separating technical method explanation from crisp photos',
        baseModelReflexRejected: 'Rejected mechanical 01-04 identical hairline icon cards',
      },
      {
        screen: 'Footer',
        sourceId: 'insp-10',
        observedInSource: 'Deep contrast three-column utility footer with crisp top rule and direct practical links',
        appliedHere: 'Structured three-column footer anchoring address, hours, and navigation return',
        baseModelReflexRejected: 'Rejected newsletter-spam mega-footer boilerplate',
      },
    ],
    elementProvenance: [
      {
        element: 'Colors',
        sourceId: 'insp-01',
        observedInSource: 'High-contrast crisp white ground #ffffff with deep navy ink #0f172a and cobalt #1d4ed8',
        appliedInCode: ':root tokens use exact pixel-sampled #ffffff, #f3f5fc, #0f172a, #1d4ed8, #ff7a00',
        rationale: 'Preserves harvested visual cohesion instead of inventing arbitrary base-model hues',
      },
      {
        element: 'Typography',
        sourceId: 'insp-03',
        observedInSource: 'Tight geometric neo-grotesk display headings paired with legible tabular body numerals',
        appliedInCode: 'Loaded Onest 400/600/700 via Google Fonts with -0.03em display tracking and tabular-nums',
        rationale: 'Matches harvested grotesk specimen proportions with full Cyrillic and Latin coverage',
      },
      {
        element: 'Header',
        sourceId: 'insp-05',
        observedInSource: 'Single-row three-zone header placing wordmark left, links center, and one CTA right',
        appliedInCode: '72px sticky header with pure typographic wordmark, four links, and one primary action',
        rationale: 'Keeps top navigation calm without stamping tiny geometric icons beside the logo',
      },
      {
        element: 'Buttons',
        sourceId: 'insp-07',
        observedInSource: 'Solid primary rectangular pill beside a quiet neutral secondary button with 10px radius',
        appliedInCode: '10px radius #1d4ed8 primary fill and #f3f5fc secondary fill with crisp hover contrast',
        rationale: 'Establishes unambiguous action hierarchy without decorative arrows or glow shadows',
      },
      {
        element: 'Filters and inputs',
        sourceId: 'insp-04',
        observedInSource: 'Plain text category pills without colored dots paired with a clean bordered search input',
        appliedInCode: 'Dot-free category tablist and 44px bordered search field with keyboard focus ring',
        rationale: 'Eliminates decorative dot clutter while keeping catalog filtering immediate',
      },
      {
        element: 'Calculator controls',
        sourceId: 'insp-06',
        observedInSource: 'Compact white summary card with segmented mode switch and custom rounded steppers',
        appliedInCode: 'Custom appearance:none checkboxes, hidden number spinners, and live total readout',
        rationale: 'Replaces jarring browser-default inputs with tactile bespoke interactive states',
      },
      {
        element: 'List rows',
        sourceId: 'insp-09',
        observedInSource: 'Full-width ruled rows separating item title, detail, and right-aligned tabular price',
        appliedInCode: '1px horizontal dividers between scannable catalog rows with inline add/stepper controls',
        rationale: 'Improves rapid price comparison compared to repetitive boxed cards',
      },
      {
        element: 'Footer',
        sourceId: 'insp-10',
        observedInSource: 'Three equal practical columns under a clean hairline with calm typographic hierarchy',
        appliedInCode: 'Responsive 3-column footer grid collapsing cleanly to single column at 390px',
        rationale: 'Closes the page cleanly with verifiable address, hours, and contact facts',
      },
    ],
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

test('Staged v3 mode is default for web and games, while explicit studio, fast and quick modes stay supported', (t) => {
  const dir = sandbox(t)
  const webRoot = path.join(dir, 'web-run')
  start(webRoot, 'Create a modern investment portfolio website')
  assert.equal(load(webRoot).preview, 'staged')

  const v2WebRoot = path.join(dir, 'v2-web-run')
  start(v2WebRoot, 'Create a modern investment portfolio website', { preview: 'studio' })
  assert.equal(load(v2WebRoot).preview, 'studio')

  const fastWebRoot = path.join(dir, 'fast-web-run')
  start(fastWebRoot, 'Create a modern investment portfolio website', { preview: 'fast' })
  assert.equal(load(fastWebRoot).preview, 'fast')

  const gameRoot = path.join(dir, 'game-run')
  start(gameRoot, '3D mobile puzzle game')
  assert.equal(load(gameRoot).preview, 'staged')

  const fastGameRoot = path.join(dir, 'fast-game-run')
  start(fastGameRoot, '3D mobile puzzle game', { preview: 'fast' })
  assert.equal(load(fastGameRoot).preview, 'fast')

  const quickGameRoot = path.join(dir, 'quick-game-run')
  start(quickGameRoot, '3D mobile puzzle game', { preview: 'quick' })
  assert.equal(load(quickGameRoot).preview, 'quick')

  assert.throws(
    () => start(path.join(dir, 'bad'), 'site', { preview: 'invalid' }),
    /staged, studio, fast, quick or full/,
  )
})

test('inspect-board stays objective without taste bans, clone detection works, and timeless foundations are searchable', (t) => {
  const dir = sandbox(t)
  const purple = drawPng(dir, 'purple.png', { kind: 'purple-slop' })
  assert.equal(inspect(purple).slopScore.level, 'clean')

  const beige = drawPng(dir, 'beige.png', { kind: 'warm-beige' })
  assert.equal(inspect(beige).slopScore.level, 'clean')

  // Polarity-invariant structure overlap still catches clones of the same 3-band layout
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

  // Objective scanner flags raw system fallback fonts when no webfont is loaded
  const badSrc = path.join(dir, 'bad-src')
  fs.mkdirSync(badSrc, { recursive: true })
  fs.writeFileSync(
    path.join(badSrc, 'index.html'),
    `<style>body{font-family:Arial,Helvetica,sans-serif}</style><main><h1>Studio</h1></main>`,
  )
  const scan = scanSource(badSrc, 'Exchange app')
  assert(scan.unloadedSystemFonts.length >= 1)

  const goodSrc = path.join(dir, 'good-src')
  fs.mkdirSync(goodSrc, { recursive: true })
  fs.writeFileSync(
    path.join(goodSrc, 'index.html'),
    `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter&display=swap"><style>body{font-family:Inter,sans-serif}input[type=checkbox]{appearance:none}input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none}</style><main><h1>Studio</h1><input type="checkbox"><input type="number"></main>`,
  )
  const goodScan = scanSource(goodSrc, 'Exchange app')
  assert.equal(goodScan.unloadedSystemFonts.length, 0)
  assert.equal(goodScan.unstyledFormControls.length, 0)

  const rawForm = path.join(dir, 'raw-form')
  fs.mkdirSync(rawForm, { recursive: true })
  fs.writeFileSync(
    path.join(rawForm, 'index.html'),
    `<main><input type="checkbox"><input type="number"></main>`,
  )
  assert.equal(scanSource(rawForm, 'Exchange app').unstyledFormControls.length, 2)

  assert(
    search('live style research pinterest twitter cosmos').some(
      (x) => x.id === 'live-style-research',
    ),
  )
  assert(
    search('typography bringhurst butterick tabular').some(
      (x) => x.id === 'typography-foundations',
    ),
  )
  assert(
    search('color theory albers itten oklch').some(
      (x) => x.id === 'color-theory-foundations',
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

test('scanSource stays free of arbitrary style bans and flags only objective production stubs', (t) => {
  const dir = sandbox(t)
  fs.writeFileSync(path.join(dir, 'index.html'), [
    '<div class="brand"><img src="logo.png"><span>Волна</span></div>',
    '<h1>Волна<span>.</span></h1><h2>Готово</h2>',
    '<button>Подать заявку</button>',
    '<script>alert("stub"); // TODO: implement</script>',
  ].join(''))
  const scan = scanSource(dir, '', { production: true })
  assert.equal(scan.brandIconStamps.length, 0)
  assert.equal(scan.decorativeArrows.length, 0)
  assert.equal(scan.headingDots.length, 0)
  assert.equal(scan.displayItalics.length, 0)
  assert(scan.stubs.length >= 2)
})

test('saved craft v1 fast mode end-to-end: 1-pass authors, jury refinements forwarded without redraw, direct build and immediate completion', async (t) => {
  const dir = sandbox(t)
  const root = path.join(dir, 'run')
  const writeJson = (folder, name, obj) => {
    const file = path.join(folder, name)
    fs.writeFileSync(file, JSON.stringify(obj, null, 2))
    return file
  }

  start(root, 'Investment portfolio stress-test landing page', { preview: 'fast', rounds: 2 })
  writeJson(root,'session.json',{...load(root),craftLoop:1})
  assert.equal(load(root).stage, 'discover')

  // 1. discover rejects identical movements across worldSeeds
  const dupLayout = discoverPayload()
  dupLayout.worldSeeds[1].movement = dupLayout.worldSeeds[0].movement
  assert.throws(
    () => submit(root, 'discover', writeJson(dir, 'bad-discover.json', dupLayout), 'coord'),
    /distinct creative direction/,
  )
  let st = submit(root, 'discover', writeJson(dir, 'discover.json', discoverPayload()), 'coord')
  assert.equal(st.stage, 'research')

  // 2. research rejects missing portfolio, <10 inspirations, boilerplate doNotCopy, or raw Arial/Georgia
  const noPortfolio = researchPayload(dir)
  delete noPortfolio.portfolio
  assert.throws(
    () => submit(root, 'research', writeJson(dir, 'bad-research.json', noPortfolio), 'researcher'),
    /portfolio/,
  )
  const shortPortfolio = researchPayload(dir)
  shortPortfolio.portfolio.inspirations = shortPortfolio.portfolio.inspirations.slice(0, 3)
  assert.throws(
    () => submit(root, 'research', writeJson(dir, 'short-research.json', shortPortfolio), 'researcher'),
    /fewer than 10|at least 10/,
  )
  const boilerPortfolio = researchPayload(dir)
  boilerPortfolio.portfolio.inspirations.forEach((it, idx) => {
    it.doNotCopy = `Exclude original marks, assets and wording of site-${idx}.com`
  })
  assert.throws(
    () => submit(root, 'research', writeJson(dir, 'boiler-research.json', boilerPortfolio), 'researcher'),
    /boilerplate/,
  )
  const sysFontPortfolio = researchPayload(dir)
  sysFontPortfolio.portfolio.typography.display = 'Georgia'
  assert.throws(
    () => submit(root, 'research', writeJson(dir, 'sysfont-research.json', sysFontPortfolio), 'researcher'),
    /real loaded web fonts/,
  )
  // Boilerplate repeated baseModelReflexRejected rejected (coho loophole)
  const boilerReflex = researchPayload(dir)
  boilerReflex.portfolio.compositionProvenance.forEach((cp, idx) => {
    cp.baseModelReflexRejected = `Avoid uniform card layouts. Variation detail number ${idx}`
  })
  assert.throws(
    () => submit(root, 'research', writeJson(dir, 'boiler-reflex.json', boilerReflex), 'researcher'),
    /repeats boilerplate/,
  )
  // Mislabeled light color as "ink" rejected (coho loophole)
  const badRole = researchPayload(dir)
  badRole.portfolio.sampledColors[2] = { hex: '#faf8f6', role: 'ink', sourceId: 'insp-03' }
  assert.throws(
    () => submit(root, 'research', writeJson(dir, 'bad-role.json', badRole), 'researcher'),
    /too light to be labeled role "ink"/,
  )
  // Reusing an uncropped full-page inspiration as an elementCrop is rejected
  const uncroppedElem = researchPayload(dir)
  uncroppedElem.portfolio.elementCrops[0].cropImage = uncroppedElem.portfolio.inspirations[0].image
  assert.throws(
    () => submit(root, 'research', writeJson(dir, 'uncropped-elem.json', uncroppedElem), 'researcher'),
    /reuses an uncropped full-page inspiration/,
  )
  const shared = researchPayload(dir)
  shared.investigations[1].displayFamily = 'Onest (800)'
  assert.throws(() => submit(root, 'research', writeJson(dir,'shared.json',shared), 'researcher'),
    /distinct display family/)
  st = submit(root, 'research', writeJson(dir, 'research.json', researchPayload(dir)), 'researcher')
  assert.equal(st.stage, 'author')
  assert.deepEqual(st.pending, ['author-1', 'author-2'])

  // Pack verifies compact task.json works cleanly and forwards portfolio + elementCrops to authors
  const packed = pack(root, path.join(dir, 'packed-authors'))
  assert(packed['author-1'].task < 26000)
  const task = JSON.parse(fs.readFileSync(path.join(dir, 'packed-authors/author-1/task.json')))
  assert.deepEqual(task.data.product.content, discoverPayload().content)
  assert.equal(packet(root, 'author-1').data.product.worldSeeds, undefined)
  assert.equal(packet(root, 'author-1').data.portfolio.inspirations.length, 10)
  assert.equal(packet(root, 'author-1').data.portfolio.elementCrops.length, 6)

  // 3. parallel 1-pass authors: rejects shallow HTML stubs, demo disclaimers, drifted CSS colors, and cartoon SVG mascots
  const a1Dir = makeAuthorFiles(dir, 'a1', 'studio', 'Onest')
  const a2Dir = makeAuthorFiles(dir, 'a2', 'dark-studio', 'Literata')
  // Shallow stub HTML rejected
  fs.writeFileSync(
    path.join(a1Dir, 'editable', 'index.html'),
    '<!doctype html><html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400;600&display=swap"></head><body><h1>Stub</h1><button>Go</button></body></html>',
  )
  assert.throws(
    () =>
      submit(
        root,
        'author-1',
        writeJson(a1Dir, 'stub-author.json', authorPayload('Glass Studio', 'Optical Studio / Physical Refraction', 'full-bleed-immersion', 'crisp-white', 'pure-wordmark')),
        'artist-1',
      ),
    /COMPLETE full-product website/,
  )
  // Sample/demo disclaimers ("Sample tutor", "Saved only on this device") rejected on author
  fs.writeFileSync(
    path.join(a1Dir, 'editable', 'index.html'),
    realisticAuthorHtml('Glass Studio', '<p>Sample tutor · Saved only on this device. No reservation is made.</p>'),
  )
  assert.throws(
    () =>
      submit(
        root,
        'author-1',
        writeJson(a1Dir, 'demo-copy-author.json', authorPayload('Glass Studio', 'Optical Studio / Physical Refraction', 'full-bleed-immersion', 'crisp-white', 'pure-wordmark')),
        'artist-1',
      ),
    /demo\/sample disclaimers/,
  )
  // Invented pastel rainbow hexes overriding >50% of CSS colors rejected
  fs.writeFileSync(
    path.join(a1Dir, 'editable', 'index.html'),
    realisticAuthorHtml('Glass Studio', '<style>.c1{background:#aecff3}.c2{background:#fed966}.c3{background:#f8cce1}.c4{background:#ceecc4}.c5{background:#ffd4b7}.c6{background:#e2d7ff}</style>'),
  )
  assert.throws(
    () =>
      submit(
        root,
        'author-1',
        writeJson(a1Dir, 'pastel-css.json', authorPayload('Glass Studio', 'Optical Studio / Physical Refraction', 'full-bleed-immersion', 'crisp-white', 'pure-wordmark')),
        'artist-1',
      ),
    /drifted too far from portfolio\.sampledColors/,
  )
  // Flat cartoon SVG mascot clipart rejected
  fs.writeFileSync(path.join(a1Dir, 'editable', 'index.html'), realisticAuthorHtml('Glass Studio'))
  fs.writeFileSync(
    path.join(a1Dir, 'editable', 'mascot.svg'),
    '<svg viewBox="0 0 240 240"><circle cx="120" cy="120" r="80" fill="#ff7a00"/><circle cx="95" cy="100" r="8"/><circle cx="145" cy="100" r="8"/><path d="M90 140 Q120 170 150 140" class="smile"/><path d="M10 10"/><path d="M20 20"/><path d="M30 30"/></svg>',
  )
  assert.throws(
    () =>
      submit(
        root,
        'author-1',
        writeJson(a1Dir, 'mascot-author.json', authorPayload('Glass Studio', 'Optical Studio / Physical Refraction', 'full-bleed-immersion', 'crisp-white', 'pure-wordmark')),
        'artist-1',
      ),
    /cartoon mascots/,
  )
  fs.unlinkSync(path.join(a1Dir, 'editable', 'mascot.svg'))
  // Declaring a display font in JSON that is never loaded in editable/ rejected
  const mismatchFont = authorPayload('Glass Studio', 'Optical Studio / Physical Refraction', 'full-bleed-immersion', 'crisp-white', 'pure-wordmark')
  mismatchFont.typography.display = 'Fraunces SemiBold'
  assert.throws(
    () => submit(root, 'author-1', writeJson(a1Dir, 'mismatch-font.json', mismatchFont), 'artist-1'),
    /must actually load and reference declared display font/,
  )
  // Advisory diagnostics still surface hard-shadow buttons, arrows & kickers to Jury without hard-banning creative directions
  const diagDir = path.join(dir, 'diag-signals')
  fs.mkdirSync(diagDir, { recursive: true })
  fs.writeFileSync(
    path.join(diagDir, 'index.html'),
    '<style>.pill{box-shadow:0 3px 0 #0f172a}.kicker{text-transform:uppercase;letter-spacing:0.12em}</style><button class="pill">Go →</button>',
  )
  const diag = scanSource(diagDir)
  assert.equal(diag.hardShadowButtons.length, 1)
  assert.equal(diag.microEyebrowSpam.length, 1)
  assert.equal(diag.decorativeArrows.length, 1)

  const badColorAuthor = authorPayload('Glass Studio', 'Optical Studio / Physical Refraction', 'full-bleed-immersion', 'crisp-white', 'pure-wordmark')
  badColorAuthor.colors = { ground: '#112233', surface: '#223344', ink: '#334455', primary: '#445566', accent: '#556677' }
  assert.throws(
    () => submit(root, 'author-1', writeJson(a1Dir, 'bad-colors.json', badColorAuthor), 'artist-1'),
    /portfolio\.sampledColors/,
  )
  submit(
    root,
    'author-1',
    writeJson(a1Dir, 'response.json', authorPayload('Glass Studio', 'Optical Studio / Physical Refraction', 'full-bleed-immersion', 'crisp-white', 'pure-wordmark', 'Onest')),
    'artist-1',
  )
  // Reusing the exact same display font family as author-1 is rejected
  const sameFontA2 = authorPayload('Obsidian Rail', 'Spatial Dark-Studio / Luminous Obsidian', 'monumental-poster', 'deep-dark', 'oversized-masthead', 'Onest')
  assert.throws(
    () => submit(root, 'author-2', writeJson(a2Dir, 'same-font.json', sameFontA2), 'artist-2'),
    /same display font family/,
  )
  st = submit(
    root,
    'author-2',
    writeJson(a2Dir, 'response.json', authorPayload('Obsidian Rail', 'Spatial Dark-Studio / Luminous Obsidian', 'monumental-poster', 'deep-dark', 'oversized-masthead', 'Literata')),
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
        craftReview: craftFixture.review(false),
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
        craftReview: craftFixture.review(false),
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
  assert(st.options.every((o) => o.liveHtml && fs.existsSync(o.liveHtml)))
  assert(fs.readFileSync(st.gallery, 'utf8').includes('Open live interactive HTML prototype'))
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
      craftReview: craftFixture.review(),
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

test('saved craft v3 sessions without preflight still accept the original roughs and open authors', (t) => {
  const dir = sandbox(t)
  const root = path.join(dir, 'legacy')
  const { write } = require(mod + 'files')
  start(root, 'Editorial design only', { preview: 'fast', scope: 'design' })
  const saved = load(root)
  delete saved.preflight
  write(path.join(root, 'session.json'), saved)
  const response = path.join(dir, 'result.json')
  write(response, craftFixture.focused(discoverPayload()))
  submit(root, 'discover', response, 'coord')
  const research = craftFixture.focused(researchPayload(dir))
  delete research.evidence
  assert.match(packet(root, 'research').instructions, /craft-roughs/)
  for (const [seed, kind] of ['studio', 'dark-studio'].entries()) {
    const rough = { screen: 'draft-' + seed + '.png', mobile: 'phone-' + seed + '.png' }
    research.investigations[seed].rough = rough
    drawPng(dir, rough.screen, { width: 320, height: 190, kind, seed })
    drawPng(dir, rough.mobile, { width: 160, height: 320, kind, seed })
  }
  write(response, research)
  assert.equal(submit(root, 'research', response, 'researcher').stage, 'author')
  assert(fs.existsSync(packet(root, 'author-1').data.inquiry.rough.mobile))
})

test('fast mode seals independent kits, retries unresolved craft defects and exports only after fresh approval', (t) => {
  const dir = sandbox(t)
  const root = path.join(dir, 'design-run')
  const writeJson = (folder, name, obj) => {
    const file = path.join(folder, name)
    fs.writeFileSync(file, JSON.stringify(craftFixture.focused(obj), null, 2))
    return file
  }

  start(root, 'Editorial design only', { preview: 'fast', scope: 'design', manual: true, rounds: 4 })
  assert.equal(load(root).craftLoop, 3)
  assert.equal(load(root).preflight, true)
  assert.match(packet(root, 'discover').instructions, /specific to this task/)
  submit(root, 'discover', writeJson(dir, 'd.json', discoverPayload()), 'coord')
  assert.doesNotMatch(packet(root, 'research').instructions, /craft-roughs/)
  const research = writeJson(dir, 'r.json', researchPayload(dir))
  const old = JSON.parse(fs.readFileSync(research))
  old.investigations[0].rough = { screen: 'draft.png', mobile: 'narrow.png' }
  const oldFile = path.join(dir, 'old.json')
  fs.writeFileSync(oldFile, JSON.stringify(old))
  assert.throws(() => submit(root, 'research', oldFile, 'researcher'), /additional properties|rough/)
  delete old.investigations[0].rough
  old.evidence[0].url = 'https://other.example.com/'
  fs.writeFileSync(oldFile, JSON.stringify(old))
  assert.throws(() => submit(root, 'research', oldFile, 'researcher'), /Missing research evidence/)
  old.evidence[0].url = old.portfolio.sources[0].url
  old.evidence[0].image = old.evidence[1].image
  fs.writeFileSync(oldFile, JSON.stringify(old))
  assert.throws(() => submit(root, 'research', oldFile, 'researcher'), /independent evidence captures/)
  const afterResearch = submit(root, 'research', research, 'researcher')
  assert.equal(afterResearch.stage, 'kit')
  assert.deepEqual(afterResearch.pending, ['kit-1', 'kit-2'])
  assert.throws(() => packet(root, 'author-1'), /pending assignment/)
  const assignments = path.join(dir, 'assignments')
  pack(root, assignments)
  const brief = JSON.parse(fs.readFileSync(path.join(assignments, 'kit-1', 'task.json')))
  assert.equal(brief.data.product.sharedCase, load(root).discovery.sharedCase)
  assert(!JSON.stringify(brief).includes(old.investigations[1].question))

  const plan = (id, name, change = '') => {
    const folder = path.join(dir, name)
    const { data, instructions } = packet(root, id)
    assert.match(instructions, /before-drawing.md/)
    assert.equal(data.product.worldSeeds, undefined)
    assert.deepEqual(Object.keys(data.portfolio), ['sources'])
    const css = "@font-face{font-family:'Onest';src:local('Onest')}" + catalogStyle('Onest') +
      (id === 'kit-1' ? '.row{gap:12px}' : '.row{gap:18px}') + change
    const prompt = data.worldSeed.form + '. Test the changed value at both widths. ' +
      (data.revision?.correction || '')
    assert(data.evidence.every(row => fs.existsSync(row.image) && path.isAbsolute(row.image)))
    const kit = craftFixture.prepareKit(folder, data.evidence, 'web', css, prompt, data.product.appCompleteness.realViews)
    return writeJson(folder, 'result.json', kit)
  }
  const firstKit = plan('kit-1', 'first')
  const secondKit = plan('kit-2', 'second')
  assert(!JSON.stringify(packet(root, 'kit-1')).includes(old.investigations[1].question))
  assert.throws(() => submit(root, 'kit-1', firstKit, 'researcher'), /fresh independent/)
  const register = path.join(dir, 'first', 'kit', 'sources.json')
  const original = fs.readFileSync(register)
  const altered = JSON.parse(original)
  altered[0].observation += ' and an extra accent'
  fs.writeFileSync(register, JSON.stringify(altered))
  assert.throws(() => submit(root, 'kit-1', firstKit, 'planner-1'), /changed observation/)
  fs.writeFileSync(register, original)
  const partial = submit(root, 'kit-2', secondKit, 'planner-2')
  assert.deepEqual(partial.pending, ['kit-1'])
  assert.throws(() => packet(root, 'author-2'), /pending assignment/)
  assert.throws(() => submit(root, 'kit-1', firstKit, 'planner-2'), /fresh independent/)
  // A saved preflight session predating benchmark review retains its schema and routing.
  const legacy = path.join(dir, 'legacy-preflight')
  fs.cpSync(root, legacy, { recursive: true })
  const saved = load(legacy)
  delete saved.benchmark
  writeJson(legacy, 'session.json', saved)
  assert.deepEqual(submit(legacy, 'kit-1', firstKit, 'planner-1').pending, ['author-1', 'author-2'])

  const review = (id, actor, failure) => {
    const { data, instructions } = packet(root, id)
    assert.match(instructions, /foundations\/benchmark.md/)
    assert.equal(data.product.worldSeeds, undefined)
    assert(data.evidence.every(row => fs.existsSync(row.image)))
    return submit(root, id, writeJson(dir, id + '.json', craftFixture.benchmark(data, failure)), actor)
  }
  assert.deepEqual(submit(root, 'kit-1', firstKit, 'planner-1').pending, ['inspect-1', 'inspect-2'])
  const inspection = packet(root, 'inspect-1').data
  const inspectAssignments = path.join(dir, 'inspect-packets')
  pack(root, inspectAssignments)
  const task = JSON.parse(fs.readFileSync(path.join(inspectAssignments, 'inspect-1', 'task.json')))
  assert.deepEqual(task.data.order, inspection.order)
  assert.deepEqual(task.data.evidence, inspection.evidence)
  assert.deepEqual(task.data.kit, inspection.kit)
  const tampered = load(root)
  tampered.kits['author-1'].prompt += ' Substitute a different kit.'
  assert.throws(() => packet(root, 'inspect-1', tampered), /Changed kit or prompt/)
  assert.equal(inspection.kit.digest, load(root).kits['author-1'].digest)
  assert.equal(inspection.order.components.length, 9)
  assert.equal(inspection.views, undefined)
  assert(!JSON.stringify(inspection).includes(load(root).kits['author-2'].prompt))
  assert.throws(() => review('inspect-1', '  planner-1 '), /fresh independent/)
  assert.throws(() => review('inspect-1', '   '), /actual session/)
  assert.throws(() => packet(root, 'author-1'), /pending assignment/)
  assert.deepEqual(review('inspect-2', 'inspector-2').pending, ['inspect-1'])
  assert.throws(() => packet(root, 'author-2'), /pending assignment/)
  assert.throws(() => review('inspect-1', 'inspector-2'), /fresh independent/)
  // A failure before the first drawing holds the entire original batch.
  const held = path.join(dir, 'held')
  fs.cpSync(root, held, { recursive: true })
  const unknown = writeJson(dir, 'unknown.json', craftFixture.benchmark(inspection, 'unknown'))
  assert.deepEqual(submit(held, 'inspect-1', unknown, 'inspector-1').pending, ['kit-1'])
  assert.throws(() => packet(held, 'author-2'), /pending assignment/)
  const replacementKit = JSON.parse(fs.readFileSync(firstKit))
  replacementKit.prompt += ' Test the narrowest price column with the quantity visible.'
  const repaired = writeJson(path.dirname(firstKit), 'replacement.json', replacementKit)
  assert.deepEqual(submit(held, 'kit-1', repaired, 'new-director').pending, ['inspect-1'])
  const approval = writeJson(dir, 'ok.json', craftFixture.benchmark(packet(held, 'inspect-1').data))
  assert.throws(() => submit(held, 'inspect-1', approval, 'inspector-1'), /fresh independent/)
  assert.deepEqual(submit(held, 'inspect-1', approval, 'new-inspector').pending, ['author-1', 'author-2'])

  assert.deepEqual(review('inspect-1', 'inspector-1').pending, ['author-1', 'author-2'])
  const own = packet(root, 'author-1').data
  const other = packet(root, 'author-2').data
  assert.deepEqual(own.standards, load(root).benchmark.inspect['author-1'].report.rows
    .map(({axis, source, standard}) => ({axis, source, standard})))
  assert.equal(own.baseline, undefined)
  assert.equal(own.layoutBlueprint, undefined)
  assert.equal(own.departure, undefined)
  assert.notEqual(own.worldSeed.form, other.worldSeed.form)
  assert(own.inquiry.prediction)
  assert.equal(own.inquiry.rough, undefined)
  assert.equal(own.product.sharedCase, other.product.sharedCase)
  assert(!JSON.stringify(own).includes(other.worldSeed.form))
  assert(own.kit.prompt.startsWith(own.worldSeed.form))
  assert(other.kit.prompt.startsWith(other.worldSeed.form))
  assert(fs.existsSync(path.join(own.kit.dir, 'order.json')))
  assert.notEqual(own.kit.digest, other.kit.digest)

  const a1Dir = makeAuthorFiles(dir, 'd1', 'studio', 'Onest', own.kit)
  const a2Dir = makeAuthorFiles(dir, 'd2', 'dark-studio', 'Onest', other.kit)
  const a1 = writeJson(a1Dir, 'r.json', authorPayload('D1', 'Optical Studio', 'full-bleed-immersion', 'crisp-white', 'pure-wordmark', 'Onest'))
  const a2 = writeJson(a2Dir, 'r.json', authorPayload('D2', 'Spatial Dark-Studio', 'monumental-poster', 'deep-dark', 'oversized-masthead', 'Onest'))
  for (const actor of ['researcher', 'planner-1', 'planner-2', 'inspector-2'])
    assert.throws(() => submit(root, 'author-1', a1, actor), /fresh independent/)
  // A self-consistent regenerated reference map cannot authorize a different slot's styles.
  const ed = path.join(a1Dir, 'editable')
  const replaceSheet = kit => {
    fs.copyFileSync(path.join(kit.dir, 'style.css'), path.join(ed, 'style.css'))
    craftFixture.refreshReferences(ed, 'web')
  }
  replaceSheet(other.kit)
  assert.throws(() => submit(root, 'author-1', a1, 'artist-1'), /Changed approved component/)
  replaceSheet(own.kit)
  submit(root, 'author-1', a1, 'artist-1')
  assert.throws(() => submit(root, 'author-2', a2, 'artist-1'), /fresh independent/)
  submit(root, 'author-2', a2, 'artist-2')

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
        ...craftFixture.subjectReview(),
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
        ...craftFixture.subjectReview(),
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
  assert.equal(st.stage, 'kit')
  assert.equal(st.pending.length, 1)
  const retryKit = st.pending[0]
  const retrySlot = retryKit.replace('kit-', 'author-')
  const repair = packet(root, retryKit).data
  assert.equal(load(root).preChoiceRetries, 1)
  assert.match(repair.revision.correction, /Break the split-hero/)
  assert.equal(repair.previousKit.digest, load(root).kits[retrySlot].digest)
  const replacement = plan(retryKit, 'repair-kit', '.row{flex-wrap:wrap}')
  const [recheck] = submit(root, retryKit, replacement, 'planner-repair').pending
  assert.deepEqual(review(recheck, 'inspector-repair').pending, [retrySlot])
  const revised = packet(root, retrySlot).data
  assert.deepEqual(revised.revision, repair.revision)
  assert.notEqual(revised.kit.digest, repair.previousKit.digest)
  assert(fs.existsSync(repair.previousKit.dir))

  const isSlot1 = retrySlot === 'author-1'
  const repFont = 'Onest'
  const repairKind = isSlot1 ? 'studio' : 'dark-studio'
  const repDir = makeAuthorFiles(dir, 'repaired', repairKind, repFont, revised.kit)
  drawPng(repDir, 'screen.png', { width: 480, height: 300, kind: repairKind, seed: 1 })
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
        repFont,
      ),
    ),
    'artist-repair',
  )
  assert.equal(st.stage, 'jury')
  assert.deepEqual(Object.keys(packet(root,'jury').data).sort(),['brief','candidates','sequence','sharedCase'])

  // A positive overall vote cannot override a specific failed check.
  const second = structuredClone(failB)
  second.layoutDiversityPassed = true
  second.admission.B = structuredClone(second.admission.A)
  second.admission.B.craftReview.mobile = {
    status: 'repair', evidence: 'The price disappears below the phone action bar. Move it up.'
  }
  const noBudget = path.join(dir,'exhausted')
  fs.cpSync(root,noBudget,{recursive:true})
  const exhausted = load(noBudget)
  exhausted.rounds = 1
  writeJson(noBudget,'session.json',exhausted)
  const blocked = submit(noBudget,'jury',writeJson(dir,'blocked.json',second),'jury-2')
  assert.equal(blocked.stage,'blocked')
  assert.match(blocked.blockers.join(' '), /price disappears/)
  assert.equal(blocked.gallery,undefined)
  st = submit(root, 'jury', writeJson(dir, 'j2.json', second), 'jury-2')
  assert.equal(st.stage, 'kit')
  assert.equal(st.designRepairs, 2)
  assert.equal(st.remaining, 4)
  const mobileKit = st.pending[0]
  assert.match(packet(root, mobileKit).data.revision.correction, /price disappears/)
  const narrow = plan(mobileKit, 'narrow-kit', '@media(max-width:500px){.meta{flex-wrap:wrap}}')
  const [narrowCheck] = submit(root, mobileKit, narrow, 'planner-narrow').pending
  const [slot] = review(narrowCheck, 'inspector-narrow').pending
  const revision = packet(root,slot).data.revision
  assert.match(revision.correction, /price disappears/)
  assert.equal(revision.previousViews.length,10)
  assert(revision.repairMobile)
  const font = 'Onest'
  const again = makeAuthorFiles(dir,'again',slot==='author-1'?'studio':'dark-studio',font,packet(root,slot).data.kit)
  drawPng(again,'mobile.png',{width:220,height:420,kind:slot==='author-1'?'studio':'dark-studio',seed:0})
  const response = authorPayload('Corrected', 'Repair', 'workspace', 'light', 'type', font)
  const corrected = writeJson(again, 'r.json', response)
  assert.throws(() => submit(root, slot, corrected, 'artist-' + slot.slice(-1)), /fresh independent/)
  st = submit(root, slot, corrected, 'artist-narrow')
  assert.equal(st.stage, 'jury')
  const pass = structuredClone(second)
  pass.admission.B.craftReview.mobile = craftFixture.review().mobile
  st = submit(root,'jury',writeJson(dir,'j3.json',pass),'jury-3')
  assert.deepEqual(st.pending, ['compare-1', 'compare-2'])
  assert.equal(st.gallery, undefined)
  assert.throws(() => submit(root, 'select', 'A'), /Unexpected submission/)
  const comparison = packet(root, 'compare-1').data
  assert.equal(Object.keys(comparison.views).length,9)
  assert(fs.existsSync(comparison.views['view-saved-plan-drawer-mobile']))
  assert.equal(comparison.views.secondary, load(root).concepts['author-1'].secondary)
  assert.equal(comparison.kit.digest, load(root).kits['author-1'].digest)
  assert.throws(() => review('compare-1', 'jury-3'), /fresh independent/)
  assert.throws(() => review('compare-1', 'inspector-1'), /fresh independent/)
  assert.deepEqual(review('compare-1', 'reviewer-1').pending, ['compare-2'])
  assert.throws(() => submit(root, 'select', 'auto'), /Unexpected submission/)
  const prior = load(root)
  assert.deepEqual(comparison.baseline, prior.benchmark.inspect['author-1'].report)
  const changed = craftFixture.benchmark(packet(root, 'compare-2').data)
  changed.rows[0].standard = 'Lower the standard for this rendering'
  assert.throws(() => submit(root, 'compare-2', writeJson(dir, 'lower.json', changed), 'reviewer-2'), /original reference and standard/)
  st = review('compare-2', 'reviewer-2', 'weaker')
  assert.deepEqual(st.pending, ['kit-2'])
  assert.equal(st.designRepairs, 3)
  assert.equal(st.gallery, undefined)
  assert.deepEqual(load(root).concepts['author-1'], prior.concepts['author-1'])
  assert.match(packet(root, 'kit-2').data.revision.correction, /Keep the quantity/)
  const phoneKit = plan('kit-2', 'phone-kit', '.row{min-width:0}')
  submit(root, 'kit-2', phoneKit, 'planner-phone')
  assert.throws(() => review('inspect-2', 'reviewer-2'), /fresh independent/)
  st = review('inspect-2', 'inspector-phone', 'unknown')
  assert.deepEqual(st.pending, ['kit-2'])
  assert.equal(st.designRepairs, 4)
  assert.equal(packet(root, 'kit-2').data.revision.previousViews.length, 10)
  assert.throws(() => submit(root, 'kit-2', phoneKit, 'director-extra'), /Revise the rejected kit/)
  const finalKit = plan('kit-2', 'final-kit', '.row{gap:10px}')
  submit(root, 'kit-2', finalKit, 'director-extra')
  assert.deepEqual(review('inspect-2', 'inspector-extra').pending, ['author-2'])
  const finalDir = makeAuthorFiles(dir, 'last', 'dark-studio', font, packet(root, 'author-2').data.kit)
  drawPng(finalDir, 'mobile.png', { width: 220, height: 420, kind: 'dark-studio', seed: 3 })
  const finalResponse = authorPayload('Reflow', 'Repair', 'workspace', 'light', 'type', font)
  st = submit(root, 'author-2', writeJson(finalDir, 'r.json', finalResponse), 'artist-extra')
  assert.equal(st.stage, 'jury')
  assert.deepEqual(Object.keys(packet(root, 'jury').data).sort(), ['brief', 'candidates', 'sequence', 'sharedCase'])
  assert.throws(() => submit(root, 'jury', writeJson(dir, 'repeat.json', pass), 'jury-3'), /fresh independent/)
  st = submit(root, 'jury', writeJson(dir, 'j4.json', pass), 'jury-4')
  assert.deepEqual(st.pending, ['compare-2'])
  assert.equal(st.gallery, undefined)
  st = review('compare-2', 'reviewer-extra')
  assert.equal(st.stage,'choice')
  assert.deepEqual(load(root).benchmark.compare['author-1'], prior.benchmark.compare['author-1'])

  const feedbackRun = path.join(dir, 'feedback')
  fs.cpSync(root, feedbackRun, { recursive: true })
  const chosen = load(feedbackRun).presentation.slots.A
  const feedback = submit(feedbackRun, 'revise', 'A', 'Keep the quantity visible above the fold')
  assert.equal(feedback.stage, 'kit')
  assert.deepEqual(feedback.pending, [chosen.replace('author-', 'kit-')])
  const update = packet(feedbackRun, feedback.pending[0]).data
  assert.equal(update.previousKit.digest, load(root).kits[chosen].digest)
  assert.equal(update.revision.previousViews.length, 10)
  assert.match(update.revision.correction, /quantity visible/)
  assert(fs.existsSync(update.revision.editable))

  // Choosing in design scope goes directly to design-ready and exports cleanly
  st = submit(root, 'select', 'A')
  assert.equal(st.stage, 'design-ready')
  const exp = exportBoards(load(root), path.join(dir, 'exported'))
  assert.equal(exp.stage, 'design-ready')
  assert(fs.existsSync(path.join(dir, 'exported', 'system.json')))
  assert(fs.existsSync(path.join(dir, 'exported', 'screen.png')))
})

test('scanSource checks production demo copy objectively and references returns live-research guidance', (t) => {
  const dir = sandbox(t)
  const bad = path.join(dir, 'bad')
  fs.mkdirSync(bad, { recursive: true })
  fs.writeFileSync(
    path.join(bad, 'index.html'),
    `<!doctype html><html><body>
      <h1>Daily practice</h1>
      <footer>Concept shop · Demo only</footer>
    </body></html>`,
  )
  const badScan = scanSource(bad, 'Build a habit tracker', { production: true })
  assert(badScan.demoCopy.length >= 1, 'Expected production demo disclaimer to be flagged')

  const styleHits = search('live style research twitter pinterest cosmos')
  assert(
    styleHits.some((k) => k.id === 'live-style-research'),
    'Expected live-style-research in knowledge search',
  )
  const productHits = search('live product research components workflows mobbin')
  assert(
    productHits.some((k) => k.id === 'live-product-research'),
    'Expected live-product-research in knowledge search',
  )
  const compHits = search('composition grid gestalt tufte muller-brockmann')
  assert(
    compHits.some((k) => k.id === 'composition-and-grids'),
    'Expected composition-and-grids in knowledge search',
  )
  const interactionHits = search('interaction buttons controls norman krug refactoring ui')
  assert(
    interactionHits.some((k) => k.id === 'interaction-and-components'),
    'Expected interaction-and-components in knowledge search',
  )

  const refOut = references('editorial')
  assert.equal(refOut.mode, 'live-research')
  assert(refOut.guidance.includes('skills/aesthetic-studio/research/style-research.md'))
  assert(refOut.guidance.includes('skills/aesthetic-studio/research/product-research.md'))
})

test('coordinated CLI requires independent assignments, pre-design portfolio and all destinations', t => {
  const dir=sandbox(t)
  const root=path.join(dir,'strict')
  const {execFileSync}=require('node:child_process')
  const cli=(...args)=>JSON.parse(execFileSync(process.execPath,[path.resolve(__dirname,mod,'../forge.js'),...args],{encoding:'utf8',stdio:'pipe'}))
  const {assign}=require(mod+'session')
  const {write}=require(mod+'files')
  const response=path.join(dir,'result.json')
  const fastOpts = path.join(dir, 'fast-opts.json')
  write(fastOpts, { preview: 'fast' })
  cli('start',root,'Styling catalogue', fastOpts)
  assert.throws(()=>assign(root,'discover','worker'),/Pack/)
  write(response,craftFixture.focused(discoverPayload()))
  assert.throws(()=>submit(root,'discover',response,'worker'),/assign/)
  cli('pack',root,path.join(dir,'discovery'))
  cli('assign',root,'discover','worker')
  assert.throws(()=>submit(root,'discover',response,'another'),/assign/)
  assert.equal(cli('send',root,'discover',response,'worker').stage,'research')
  pack(root,path.join(dir,'research'))
  assert.throws(()=>assign(root,'research',' Worker '),/independent/)
  assign(root,'research','researcher')
  const research=craftFixture.focused(researchPayload(dir))
  write(response,research)
  assert.throws(()=>submit(root,'research',response,'researcher'),/scouting/)
  research.scouting=require('./scouting-fixture')(dir,research)
  write(response,research)
  const stage=submit(root,'research',response,'researcher')
  assert.equal(stage.stage,'portfolio')
  assert.equal(stage.scouting.total,20)
  assert(fs.existsSync(path.join(path.dirname(stage.portfolio),'scouting/index.html')))
  assert.throws(()=>packet(root,'kit-1'),/pending/)
  const index=fs.readFileSync(stage.portfolio,'utf8')
  for(const src of research.portfolio.sources) {
    assert(index.includes(src.url) && index.includes(src.without))
  }
  assert(fs.existsSync(path.join(path.dirname(stage.portfolio),'frame-1.png')))
  pack(root,path.join(dir,'review-a'))
  assign(root,'portfolio','editor-a')
  write(response,{revise:'Missing the applied filter state'})
  assert.equal(submit(root,'portfolio',response,'editor-a').stage,'research')
  pack(root,path.join(dir,'research-again'))
  assert.equal(packet(root,'research').data.correction,'Missing the applied filter state')
  assign(root,'research','researcher-b')
  write(response,research)
  submit(root,'research',response,'researcher-b')
  const {sources,destinations}=packet(root,'portfolio').data
  pack(root,path.join(dir,'review-b'))
  assert.throws(()=>assign(root,'portfolio','researcher-b'),/independent/)
  assign(root,'portfolio','editor-b')
  const review={selection:research.scouting.map(({id})=>({id,reason:'Review '+id})), sources:sources.map(({id,decision,without,observation})=>({id,decision,without,observed:observation})),
    destinations:destinations.map(id=>({id,source:sources[0].id,entry:'Select '+id,outcome:'Inspect '+id,returnTo:'List'}))}
  write(response,{...review,sources:review.sources.slice(1)})
  assert.throws(()=>submit(root,'portfolio',response,'editor-b'),/Invalid independent/)
  write(response,review)
  assert.equal(submit(root,'portfolio',response,'editor-b').stage,'kit')
  assert.deepEqual(packet(root,'kit-1').data.editorReview,review)
  pack(root,path.join(dir,'kits'))
  assign(root,'kit-1','designer')
  assert.throws(()=>assign(root,'kit-2','designer'),/fresh independent/)
  assert.equal(cli('workflow',root).done,false)
  assert.throws(()=>cli('export',root,path.join(dir,'out')),/No approved/)
  const state=load(root)
  state.stage='complete'
  state.pending=[]
  write(path.join(root,'session.json'),state)
  assert.throws(()=>load(root),/outside the coordinator/)
})
