// Staged workflow, protocol appforge/3. The artDirection flag preserves the
// recorded contracts of older journals. New runs require a board selection.
// The second approval is opt-in. Runtime proof traces back to discovery.
const fs = require('node:fs')
const path = require('node:path')
const Ajv = require('ajv')
const { assert, inside, read, write, hash, snapshot, evidencePng: png } = require('./files')
const brand = require('./brand-board')
const composition = require('./board-composition')
const scouting = require('./scouting')
const { platforms } = require('./balance')
const figmaSync = require('./figma-sync')
const commission = require('./commission')
const { productionSchema } = require('./direction-task')
const release = require('./directed-release')
const artwork = require('./artwork')

const ajv = new Ajv({ allErrors: true })
const text = { type: 'string', pattern: '\\S', maxLength: 6000 }
const norm = (s) =>
  String(s || '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
const escape = (s) => String(s || '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const relLink = (folder, file) =>
  escape(path.relative(folder, file).split(path.sep).map(encodeURIComponent).join('/'))

const ARCHETYPES = [
  'spatial-tactile',
  'editorial-kinetic',
  'procedural-canvas',
  'high-density-tool',
  'expressive-luxury',
  'wildcard-experimental',
]

const UTILITARIAN_DOC_HOSTS = [
  /(^|\.)gov\.uk$/i,
  /(^|\.)designsystem\.digital\.gov$/i,
  /(^|\.)clipboardjs\.com$/i,
  /(^|\.)developer\.mozilla\.org$/i,
  /(^|\.)w3\.org$/i,
  /(^|\.)doc\.wikimedia\.org$/i,
]

function obj(properties, optional = []) {
  return {
    type: 'object',
    properties,
    additionalProperties: false,
    required: Object.keys(properties).filter((k) => !optional.includes(k)),
  }
}

function checkSchema(schema, data, label) {
  const validate = ajv.compile(schema)
  assert(validate(data), `Invalid ${label}: ` + JSON.stringify(validate.errors?.slice(0, 6)))
}

function discoverSchema(directions, isGame, brandFirst) {
  const schema = obj(
    {
      purpose: text,
      medium: { enum: isGame ? ['game'] : ['web'] },
      audience: { type: 'array', minItems: 1, items: text },
      journeys: {
        type: 'array',
        minItems: 1,
        items: obj({
          id: { type: 'string', pattern: '^[a-zA-Z0-9_-]+$', maxLength: 64 },
          goal: text,
          success: text,
          recovery: text,
        }),
      },
      realViews: {
        type: 'array',
        minItems: 2,
        items: { type: 'string', pattern: '^[a-zA-Z0-9_-]+$', maxLength: 64 },
      },
      coreFlows: { type: 'array', minItems: 1, items: text },
      constraints: { type: 'array', items: text },
      unknowns: { type: 'array', items: text },
      postures: {
        type: 'array',
        minItems: directions,
        maxItems: directions,
        items: obj({
          name: text,
          archetype: { enum: ARCHETYPES },
          experimental: { type: 'boolean' },
          premise: text,
          signatureMove: text,
          tradeoff: text,
        }),
      },
      ...(isGame
        ? {
            gameSpec: obj({
              engine: text,
              dimensions: { enum: [2, 3] },
              coreLoop: text,
              inputMode: text,
            }),
          }
        : {}),
    },
    isGame ? [] : ['gameSpec'],
  )
  if (brandFirst) {
    delete schema.properties.postures
    schema.required = schema.required.filter((k) => k !== 'postures')
  }
  return schema
}

const benchmarkRowSchema = obj({
  id: { type: 'string', pattern: '^[a-zA-Z0-9_-]+$', maxLength: 120 },
  category: { enum: ['direct', 'adjacent', 'social'] },
  sector: text,
  title: text,
  url: text,
  creator: text,
  date: { type: 'string', pattern: '^(archive|[0-9]{4}-[0-9]{2}-[0-9]{2})$' },
  image: text,
  observation: text,
  transfer: text,
  avoid: text,
})

function researchSchema(directions, brandFirst, referenceStyle, distinctBoards, distinctMotifs) {
  const schema = obj({
    scouting: {
      type: 'array',
      minItems: 6,
      maxItems: 24,
      items: benchmarkRowSchema,
    },
    moodBoard: {
      type: 'array',
      minItems: 3,
      maxItems: 5,
      items: obj({
        id: text,
        whyStrong: text,
        craftLesson: text,
        craftDnaSummary: text,
        avoid: text,
      }),
    },
    fontCandidates: {
      type: 'array',
      minItems: 2,
      items: obj(
        {
          display: text,
          body: text,
          mono: { type: 'string', maxLength: 200 },
          script: text,
          vibe: text,
          source: text,
        },
        ['mono'],
      ),
    },
    directions: {
      type: 'array',
      minItems: directions,
      maxItems: directions,
      items: obj({
        leadIds: { type: 'array', minItems: 2, maxItems: 4, items: text },
        visualTarget: text,
        elementCraftFocus: text,
      }),
    },
  })
  if (brandFirst) {
    delete schema.properties.fontCandidates
    schema.required = schema.required.filter((k) => k !== 'fontCandidates')
    schema.properties.directions.items = obj({
      leadIds: {
        ...schema.properties.directions.items.properties.leadIds,
        uniqueItems: true,
      },
      ...(referenceStyle ? { style: require('./reference-style').schema } : {}),
      ...(distinctBoards
        ? {
            study: obj({
              sourceId: text,
              structure: text,
              ...(distinctMotifs ? { origin: text } : {}),
              flowIndex: { type: 'integer', minimum: 0 },
              decision: text,
            }),
          }
        : {}),
    })
  }
  return schema
}

function kitSchema() {
  return obj({
    thesis: text,
    posture: text,
    kitDir: text,
    entry: text,
    desktop: text,
    mobile: text,
    fontsBundled: {
      type: 'array',
      minItems: 1,
      items: obj({
        family: text,
        role: { enum: ['display', 'body', 'mono', 'accent'] },
        source: text,
        scriptVerified: text,
      }),
    },
    mediaProof: obj({
      kind: {
        enum: ['photography', 'blender-3d', 'procedural-canvas', 'vector-craft', '2d-sprites'],
      },
      summary: text,
      assets: { type: 'array', minItems: 1, items: text },
    }),
    elementInventory: {
      type: 'array',
      minItems: 4,
      items: text,
    },
    kitCheck: text,
  })
}

function composeSchema(isGame) {
  return obj(
    {
      thesis: text,
      posture: text,
      composeDir: text,
      entry: text,
      screen: text,
      mobile: text,
      secondary: text,
      ...(isGame ? { cleanPlay: text } : { cleanPlay: { type: 'string', maxLength: 400 } }),
      iterations: {
        type: 'array',
        minItems: 2,
        items: obj({
          round: { type: 'integer', minimum: 1 },
          screen: text,
          critiqueAgainstRefs: text,
          upgradeApplied: text,
        }),
      },
      compositionNotes: obj({
        spatialSystem: text,
        elementFidelity: text,
        mediaAndLight: text,
        typographyAndRhythm: text,
        signatureInteraction: text,
      }),
      engineeringCheck: text,
    },
    isGame ? [] : ['cleanPlay'],
  )
}

function criticSchema(edition) {
  const schema = obj({
    ...require('./task-comparison').fields(edition),
    leagueParity: {
      enum: ['matches-or-exceeds', 'close-with-gaps', 'below-references'],
    },
    kitFidelity: { enum: ['faithful', 'drifted'] },
    axes: obj({
      elementCraft: text,
      mediaAndLight: text,
      spatialComposition: text,
      typographyAndRhythm: text,
      interactiveVitality: text,
    }),
    strongestReferenceGap: text,
    decision: { enum: ['pass', 'revise'] },
    artDirectionFix: { type: 'string', maxLength: 6000 },
  })
  if (edition >= 2) schema.properties.repairStage = { enum: ['kit', 'compose'] }
  return schema
}

const readingOnly = (s) =>
  !s.game && s.discovery.journeys.length > 0 && s.discovery.journeys.every((j) => j.mode === 'reading')

function buildSchema() {
  return obj({
    source: text,
    entry: text,
    engineeringCheck: text,
    screen: text,
    mobile: text,
    secondary: text,
    summary: text,
    limitations: { type: 'array', items: text },
  })
}

function reviewSchema() {
  return obj({
    verdict: { enum: ['accept', 'revise'] },
    fidelitySummary: text,
    findings: { type: 'array', items: text },
    fixes: { type: 'array', items: text },
  })
}

function checkBenchmarkScouting(rows, root, directed = false) {
  assert(Array.isArray(rows) && rows.length >= 6, 'Provide at least six inspected works in scouting')
  const counts = { direct: 0, adjacent: 0, social: 0 }
  const topics = new Set()
  const networks = new Set()
  const seen = new Set()
  const once = (k, v) => {
    const token = k + ':' + v
    assert(v && !seen.has(token), 'Repeated or missing ' + k + ' in scouting: ' + v)
    seen.add(token)
  }
  const socialPlatform = (url) => {
    const u = new URL(url)
    return platforms.find(([host, post]) => host.test(u.hostname) && post.test(u.pathname))
  }
  for (const r of rows) {
    const u = new URL(r.url)
    const host = u.hostname.replace(/^www\./, '')
    assert(/^https?:$/.test(u.protocol) && !u.username && !u.password, 'Use a public work URL: ' + r.id)
    assert(
      directed || !UTILITARIAN_DOC_HOSTS.some((re) => re.test(host)),
      `Do not use utilitarian government portals or developer docs (${host}) as visual references (${r.id}).`,
    )
    once('id', r.id)
    once('url', directed ? commission.workKey(r.url) : host + u.pathname.replace(/\/+$/, ''))
    once('observation', norm(r.observation))
    once('transfer', norm(r.transfer))
    const frame = png(inside(root, r.image))
    assert(Math.min(frame.width, frame.height) >= 240, 'Save a readable full frame for ' + r.id)
    once('frame', hash(frame.data))
    if (r.category === 'social') {
      const net = socialPlatform(r.url)
      assert(net, 'Use a direct creator post URL for social reference: ' + r.id)
      networks.add(String(net[0]))
      once('author', norm(r.creator))
    } else if (r.category === 'adjacent') {
      topics.add(norm(r.sector))
    }
    counts[r.category]++
  }
  assert(counts.direct >= 2, 'Inspect at least 2 direct works in the field')
  assert(counts.adjacent >= 2, 'Inspect at least 2 adjacent high-craft works')
  assert(
    counts.social >= 2 && networks.size >= 2,
    'Inspect at least 2 contemporary creator works across 2+ platforms',
  )
  return {
    total: rows.length,
    ...counts,
    adjacentFields: topics.size,
    platforms: networks.size,
  }
}

function validateV3Report(report, widths = [320, 390, 768, 1440]) {
  assert(
    report?.passed === true &&
      report.blockingCount === 0 &&
      Array.isArray(report.states) &&
      widths.every((w) => report.states.some((st) => st.width === w && !st.errors && !st.overflow)),
    `Submit a passing engineering report covering widths ${widths.join('/')}`,
  )
}

// Check local files without updating the coordinator's journal.
function checkCommission(p, d, src, cropDir, restudy = false) {
  if (p.artDirection >= 3 && p.role === 'curator') {
    composition.review(
      {
        artDirection: p.artDirection,
        field: { peerTests: p.data.peerTests },
        brief: p.data.brief,
        distinctMotifs: true,
        referenceMode: p.data.referenceMode,
        brandReferences: p.data.userReferences,
        brands: Object.fromEntries(p.data.boards.map((b) => [b.slot, b])),
      },
      d,
    )
    return { valid: true }
  }
  if (p.artDirection >= 3) require('./task-comparison').check(p.role, p.data.peerTests, d)
  if (p.artDirection >= 2 && p.role === 'kit') {
    release.kitScope(read(inside(src, d.kitCheck)), p.data.medium, p.data.readingOnly)
    release.presentation(read(inside(src, d.kitCheck)), p.data.brief)
    return { valid: true }
  }
  if (p.artDirection >= 2 && p.role === 'compose') {
    release.presentation(
      read(inside(src, d.engineeringCheck)),
      p.data.brief,
      p.data.productContext || p.data.discovery,
      undefined,
      undefined,
      p.data,
    )
    release.screenFrames({
      screen: inside(src, d.screen),
      secondary: inside(src, d.secondary),
      mobile: inside(src, d.mobile),
      mobileSecondary: inside(src, d.mobileSecondary),
    })
    return { valid: true }
  }
  if (p.role === 'build') {
    const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'forge-build-'))
    try {
      const { coverage } = release.evidence(
        p.data.discovery,
        p.data.game,
        d,
        src,
        inside(src, d.source),
        path.join(dir, 'coverage'),
        p.data.brief,
        undefined,
        undefined,
        p.data,
      )
      return { valid: true, destinations: coverage.items.length, journeys: coverage.journeys.length }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  }
  if (p.role === 'discover') {
    const plan = commission.discover(d, p.data.game)
    return { valid: true, destinations: plan.inventory.length, journeys: plan.journeys.length }
  }
  if (p.role !== 'research') return { valid: true }
  if (p.data.revisit) {
    const { revisit, ...data } = p.data
    return require('./revisit').materialize(revisit, d, src, (field, dir) =>
      checkCommission({ ...p, data }, field, dir, cropDir, true),
    )
  }
  const { referenceMode, userReferences: brandReferences } = p.data
  const stats = checkBenchmarkScouting(d.scouting, src, true)
  commission.validateResearch(d, stats)
  const discovery = commission.afterResearch(p.data.discovery, d, p.data.game, restudy)
  commission.matchArrival(d, discovery, referenceMode)
  const field = {
    ...d,
    signal: structuredClone(d.signal),
    directions: structuredClone(d.directions),
    ...(d.peerTests ? { peerTests: structuredClone(d.peerTests) } : {}),
    scouting: d.scouting.map((r) => ({ ...r, image: inside(src, r.image) })),
  }
  const state = {
    artDirection: p.artDirection || 1,
    distinctMotifs: true,
    referenceMode,
    brandReferences,
    discovery,
    field,
  }
  composition.checkStudies(state)
  const dir = cropDir
    ? path.resolve(cropDir)
    : fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'forge-research-'))
  if (cropDir) fs.mkdirSync(dir)
  let success = false
  try {
    require('./opening-views').archivePhones(field.peerTests, src, dir)
    require('./opening-views').archiveInside(field, src, dir)
    commission.subjects(field, dir)
    const style = require('./reference-style')
    state.styleTargets = d.directions.map((v, i) => style.prepare(state, v, i, dir))
    style.validateSet(state)
    success = true
    return {
      valid: true,
      stats,
      ...(field.extension
        ? {
            destinations: discovery.inventory.length,
            journeys: discovery.journeys.length,
            ...(cropDir ? { inside: field.peerTests.map((t) => t.inside.image) } : {}),
          }
        : {}),
      ...(cropDir && field.signal?.collection
        ? { styleFrames: field.signal.collection.frames.map((f) => f.crop) }
        : {}),
      ...(cropDir && field.peerTests?.[0]?.beyond
        ? { beyond: field.peerTests.map((t) => t.beyond.image) }
        : {}),
      ...(cropDir && field.peerTests ? { peers: field.peerTests.map((t) => t.crop) } : {}),
      ...(cropDir && field.peerTests?.some((t) => t.phone)
        ? { phones: field.peerTests.map((t) => t.phone || null) }
        : {}),
      measurements: state.styleTargets.map((t, i) => ({
        colors: t.colors.map((c) => c.value),
        display: t.display.density,
        body: t.body.density,
        ...(cropDir
          ? {
              crops: {
                subject: field.directions[i].study.subjectCrop,
                field: t.fieldFile,
                display: t.display.crop,
                body: t.body.crop,
              },
            }
          : {}),
      })),
    }
  } finally {
    if (!cropDir || !success) fs.rmSync(dir, { recursive: true, force: true })
  }
}

function buildMoodBoardHtml(s, moodBoard, dest) {
  const dir = path.join(dest, 'portfolio')
  fs.mkdirSync(dir, { recursive: true })
  const byId = new Map(s.field.scouting.map((r) => [r.id, r]))
  const rows = moodBoard.map((m, i) => {
    const ref = byId.get(m.id)
    const imgName = `lead-${i + 1}.png`
    fs.copyFileSync(ref.image, path.join(dir, imgName))
    return {
      ...m,
      title: ref.title,
      url: ref.url,
      sector: ref.sector,
      creator: ref.creator,
      image: imgName,
    }
  })
  write(path.join(dir, 'mood-board.json'), rows)
  const cards = rows
    .map(
      (r) => `<article class="card">
        <a href="${r.image}" target="_blank" rel="noopener"><img src="${r.image}" alt="${escape(r.title)}"></a>
        <div class="meta"><small>${escape(r.sector)} · ${escape(r.creator)}</small>
        <h2><a href="${escape(r.url)}" target="_blank" rel="noopener">${escape(r.title)}</a></h2>
        <p><b>Why this sets the bar:</b> ${escape(r.whyStrong)}</p>
        <p><b>Craft DNA:</b> ${escape(r.craftDnaSummary)}</p>
        <p><b>Craft lesson:</b> ${escape(r.craftLesson)}</p>
        <p><b>Avoid:</b> ${escape(r.avoid)}</p></div>
      </article>`,
    )
    .join('')
  const index = path.join(dir, 'index.html')
  fs.writeFileSync(
    index,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AppForge · Benchmark &amp; Craft DNA</title>
<style>
  *{box-sizing:border-box}body{margin:0;padding:4vw 5vw;background:#0f1012;color:#f3f2ee;font:15.5px/1.5 system-ui,-apple-system,sans-serif}
  h1{font:600 clamp(30px,4.2vw,58px)/1.05 system-ui,sans-serif;letter-spacing:-.03em;margin:0 0 12px}
  .sub{color:#a8abb2;max-width:70ch;margin:0 0 28px}.sub a{color:#9cc2ff}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:26px}
  .card{background:#17191d;border:1px solid rgba(255,255,255,.09);border-radius:14px;overflow:hidden}
  .card img{width:100%;aspect-ratio:16/10;object-fit:cover;display:block;background:#0a0b0d}
  .meta{padding:18px 20px}.meta small{color:#8f95a0}.meta h2{font-size:19px;margin:6px 0 10px}
  .meta a{color:inherit;text-decoration:none}.meta p{margin:7px 0;color:#d6d8de;font-size:14px}
</style>
<h1>Benchmark &amp; Craft DNA</h1>
<p class="sub">${escape(s.brief)} · <a href="scouting/index.html">Browse all ${s.scoutCounts.total} curated works</a></p>
<div class="grid">${cards}</div></html>`,
  )
  s.portfolioIndex = index
  return index
}

function buildKitComparisonHtml(root, s) {
  const dir = path.join(root, 'kit-comparison')
  fs.mkdirSync(dir, { recursive: true })
  const ru = /[а-яё]/i.test(s.brief)
  const slots = Array.from({ length: s.directions }, (_, i) => 'kit-' + (i + 1))
  const options = slots.map((slot, i) => {
    const label = String.fromCharCode(65 + i)
    const k = s.kits[slot]
    const desk = path.join(dir, `${label}-kit-desktop.png`)
    const mob = path.join(dir, `${label}-kit-mobile.png`)
    fs.copyFileSync(k.desktop, desk)
    fs.copyFileSync(k.mobile, mob)
    return {
      label,
      slot,
      posture: k.posture,
      thesis: k.thesis,
      desktop: desk,
      mobile: mob,
      liveHtml: path.join(k.kitDir, k.entry),
      tokens: path.join(k.kitDir, 'tokens.json'),
      elements: k.elementInventory,
      mediaKind: k.mediaProof.kind,
    }
  })

  const figmaUrl = s.figma?.stages?.kit?.url || s.figma?.url || ''
  const copy = ru
    ? {
        title: 'Этап 1 · Полотно элементов (Craft Kit)',
        sub: 'Оцените кнопки, состояния, шрифты, цвета, меню и визуальный материал до вёрстки страниц.',
        desk: 'Полотно (Desktop)',
        mob: 'Мобильные элементы',
        open: 'Открыть живое полотно',
        tokens: 'Токены JSON',
        figma: 'Открыть в Figma',
      }
    : {
        title: 'Stage 1 · Craft Kit (Element Canvas)',
        sub: 'Review buttons, states, typography, palette, menus, and visual materials before composing any page.',
        desk: 'Element Canvas (Desktop)',
        mob: 'Mobile Controls',
        open: 'Open Live Canvas',
        tokens: 'Tokens JSON',
        figma: 'Open in Figma',
      }

  const cards = options
    .map(
      (o) => `<article>
        <div class="head"><span class="badge">${escape(o.label)}</span><h2>${escape(o.posture)}</h2></div>
        <a class="frame desktop" href="${relLink(dir, o.desktop)}"><img src="${relLink(dir, o.desktop)}" alt="${escape(o.label)} desktop kit"></a>
        <a class="frame mobile" href="${relLink(dir, o.mobile)}"><img src="${relLink(dir, o.mobile)}" alt="${escape(o.label)} mobile kit"></a>
        <nav>
          <a class="primary" href="${relLink(dir, o.liveHtml)}" target="_blank" rel="noopener">${copy.open}</a>
          <a href="${relLink(dir, o.tokens)}" target="_blank" rel="noopener">${copy.tokens}</a>
        </nav>
        <p>${escape(o.thesis)}</p>
        <small>${escape(o.mediaKind)} · ${escape(o.elements.join(' · '))}</small>
      </article>`,
    )
    .join('')

  const index = path.join(dir, 'index.html')
  fs.writeFileSync(
    index,
    `<!doctype html><html lang="${ru ? 'ru' : 'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${copy.title}</title>
<style>
  *{box-sizing:border-box}body{margin:auto;max-width:1760px;padding:3vw;background:#f4f4f2;color:#141618;font:16px/1.45 system-ui,sans-serif}
  h1{font-size:clamp(28px,3.8vw,52px);line-height:1.06;letter-spacing:-.035em;margin:0 0 8px}
  .sub{color:#4c5258;margin:0 0 22px;max-width:74ch}.sub a{color:#1029ad;margin-left:14px;font-weight:600}
  input{position:absolute;opacity:0;width:1px;height:1px}
  label{display:inline-flex;min-height:42px;align-items:center;margin-right:22px;cursor:pointer;border-bottom:3px solid transparent;color:#52585e;font-weight:500}
  input:checked+label{border-color:#1029ad;color:#1029ad}
  main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(500px,100%),1fr));gap:2.5vw;border-top:1px solid #c5c9cd;padding-top:24px;margin-top:6px}
  .head{display:flex;align-items:center;gap:12px;margin-bottom:14px}
  .badge{width:32px;height:32px;border-radius:999px;background:#141618;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:14px}
  h2{font-size:19px;margin:0}
  .frame{display:none;background:#e3e5e7;border-radius:10px;overflow:hidden;border:1px solid rgba(0,0,0,.08)}
  #desk:checked~main .desktop,#mob:checked~main .mobile{display:block}
  img{width:100%;display:block}.mobile img{max-width:360px;margin:auto}
  nav{display:flex;gap:14px;margin-top:14px;flex-wrap:wrap}
  nav a{display:inline-flex;align-items:center;min-height:40px;color:#1029ad;text-decoration:none;font-weight:550}
  nav a.primary{background:#141618;color:#fff;padding:0 16px;border-radius:8px}
  p{color:#353a3f;margin:12px 0 6px}small{color:#666d74}
</style>
<h1>${copy.title}</h1>
<p class="sub">${copy.sub}${figmaUrl ? ` <a href="${escape(figmaUrl)}" target="_blank" rel="noopener">${copy.figma}</a>` : ''}</p>
<input type="radio" name="view" id="desk" checked><label for="desk">${copy.desk}</label>
<input type="radio" name="view" id="mob"><label for="mob">${copy.mob}</label>
<main>${cards}</main></html>`,
  )
  const map = Object.fromEntries(options.map((o) => [o.label, o.slot]))
  s.kitComparison = { index, options, map }
  return s.kitComparison
}

// A refocused direction may have new leads outside the original shortlist.
function screenReferences(s) {
  if (!(s.artDirection >= 2)) return s.field.moodBoard
  const index = Number(s.selectedKitId.split('-')[1]) - 1
  const shortlist = new Map(s.field.moodBoard.map((row) => [row.id, row]))
  const sources = new Map(s.field.scouting.map((row) => [row.id, row]))
  return s.field.directions[index].leadIds.map(
    (id) => shortlist.get(id) || { id, craftDnaSummary: sources.get(id).transfer },
  )
}

function materialNote(s) {
  const note = s.artDirection >= 2 && s.selectedKit.mediaProof?.summary
  return note ? '<p class="sub">' + escape(note) + '</p>' : ''
}

function buildCraftBoard(root, s) {
  const dir = path.join(root, 'league-board')
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  const byId = new Map(s.field.scouting.map((r) => [r.id, r]))
  const refs = screenReferences(s).map((m, i) => {
    const ref = byId.get(m.id)
    const img = `ref-${i + 1}.png`
    fs.copyFileSync(ref.image, path.join(dir, img))
    return { ...m, title: ref.title, img, whyStrong: m.whyStrong || ref.observation }
  })
  const c = s.compose
  const kitImg = 'approved-kit.png'
  const desk = 'screen-desktop.png'
  const mob = 'screen-mobile.png'
  const sec = 'screen-secondary.png'
  const phoneAfter = c.mobileSecondary ? 'screen-mobile-secondary.png' : null
  fs.copyFileSync(s.selectedKit.desktop, path.join(dir, kitImg))
  fs.copyFileSync(c.screen, path.join(dir, desk))
  fs.copyFileSync(c.mobile, path.join(dir, mob))
  fs.copyFileSync(c.secondary, path.join(dir, sec))
  if (phoneAfter) fs.copyFileSync(c.mobileSecondary, path.join(dir, phoneAfter))
  let clean = null
  if (c.cleanPlay) {
    clean = 'screen-clean-play.png'
    fs.copyFileSync(c.cleanPlay, path.join(dir, clean))
  }

  const refHtml = refs
    .map(
      (r) =>
        `<figure><img src="${r.img}" alt="${escape(r.title)}"><figcaption><b>${escape(r.title)}</b> — ${escape(r.whyStrong)}<br><small>${escape(r.craftDnaSummary)}</small></figcaption></figure>`,
    )
    .join('')

  const html = path.join(dir, 'index.html')
  fs.writeFileSync(
    html,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Stage 2 · Visual Craft League Board</title>
<style>
  *{box-sizing:border-box}body{margin:0;padding:28px;background:#0e0f12;color:#f4f4f2;font:15px/1.5 system-ui,sans-serif}
  h1{margin:0 0 18px}.layout{display:grid;grid-template-columns:1fr 1.45fr;gap:28px;align-items:start}
  figure{margin:0 0 18px;background:#181a1f;padding:12px;border-radius:10px}
  img{width:100%;display:block;border-radius:6px;margin-bottom:8px}
  .cand{background:#181a1f;padding:18px;border-radius:12px}.shots{display:grid;grid-template-columns:2fr 1fr;gap:12px}
  .shots img:nth-child(n+${phoneAfter ? 5 : 3}){grid-column:1/-1}
</style>
<h1>Stage 2 · Key Screen vs. Benchmark References</h1>
<div class="layout">
  <div class="refs"><h2>Benchmark References</h2>${refHtml}<h2>Approved Stage 1 Craft Kit</h2><figure><img src="${kitImg}" alt="Approved Kit"></figure></div>
  <div class="cand"><h2>Stage 2 Key Screen — ${escape(c.posture)}</h2><p>${escape(c.thesis)}</p>
    <div class="shots"><img src="${desk}" alt="Desktop"><img src="${mob}" alt="Mobile"><img src="${sec}" alt="Changed state">${phoneAfter ? `<img src="${phoneAfter}" alt="Changed phone state">` : ''}${clean ? `<img src="${clean}" alt="Clean play">` : ''}</div>
  </div>
</div></html>`,
  )
  s.craftBoard = {
    html,
    kitImage: path.join(dir, kitImg),
    screen: path.join(dir, desk),
    mobile: path.join(dir, mob),
    secondary: path.join(dir, sec),
    ...(phoneAfter ? { mobileSecondary: path.join(dir, phoneAfter) } : {}),
    ...(clean ? { cleanPlay: path.join(dir, clean) } : {}),
  }
  return s.craftBoard
}

function buildScreenReviewHtml(root, s) {
  const dir = path.join(root, 'screen-comparison')
  fs.mkdirSync(dir, { recursive: true })
  const ru = /[а-яё]/i.test(s.brief)
  const c = s.compose
  const desk = path.join(dir, 'desktop.png')
  const mob = path.join(dir, 'mobile.png')
  const sec = path.join(dir, 'secondary.png')
  const phoneAfter = c.mobileSecondary ? path.join(dir, 'mobile-secondary.png') : null
  fs.copyFileSync(c.screen, desk)
  fs.copyFileSync(c.mobile, mob)
  fs.copyFileSync(c.secondary, sec)
  if (phoneAfter) fs.copyFileSync(c.mobileSecondary, phoneAfter)
  const figmaUrl = s.figma?.stages?.compose?.url || s.figma?.url || ''
  const copy = ru
    ? {
        title: 'Ключевой экран',
        sub: 'Попробуйте основное действие и сравните результат на большом экране и телефоне. Укажите, что изменить, или подтвердите экран в чате.',
        open: 'Открыть рабочий макет',
        kit: 'Элементы интерфейса',
        board: 'Сравнение с референсами',
        figma: 'Открыть в Figma',
        gap: 'На что обратить внимание',
      }
    : {
        title: 'Stage 2 · Key Screen Composition',
        sub: 'Approve the composition, visual tension, typography, and signature interaction before expanding into all sections.',
        open: 'Open Live Key Screen',
        kit: 'Approved Craft Kit',
        board: 'Reference Comparison Board',
        figma: 'Open in Figma',
        gap: 'What to watch',
      }

  if (s.artDirection >= 2) {
    copy.title = ru ? 'Ключевой экран' : 'Key screen'
    copy.sub = readingOnly(s)
      ? ru
        ? 'Сравните, как читается текст на большом экране и телефоне. Проверьте, легко ли вернуться к нужной строке.'
        : 'Compare reading on desktop and phone. Check whether you can return to the same line.'
      : ru
        ? copy.sub
        : 'Try the task on desktop and phone. Reply in chat with your approval or any changes.'
  }
  const index = path.join(dir, 'index.html')
  fs.writeFileSync(
    index,
    `<!doctype html><html lang="${ru ? 'ru' : 'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${copy.title}</title>
<style>
  *{box-sizing:border-box}body{margin:auto;max-width:1680px;padding:3vw;background:#f4f4f2;color:#141618;font:16px/1.5 system-ui,sans-serif}
  h1{font-size:clamp(28px,3.6vw,50px);letter-spacing:-.035em;margin:0 0 8px}
  .sub{color:#4c5258;margin:0 0 20px;max-width:78ch}
  nav{display:flex;gap:14px;flex-wrap:wrap;margin:0 0 24px}
  nav a{display:inline-flex;align-items:center;min-height:42px;padding:0 16px;border-radius:8px;text-decoration:none;font-weight:550;background:#e4e6e8;color:#141618}
  nav a.primary{background:#141618;color:#fff}
  .grid{display:grid;grid-template-columns:2fr 1fr;gap:24px;align-items:start}
  .grid img{width:100%;display:block;border-radius:10px;border:1px solid rgba(0,0,0,.08)}
  .full{grid-column:1/-1}
  .gap{margin-top:24px;padding:18px 20px;background:#fff;border-left:4px solid #1029ad;border-radius:8px}
  @media(max-width:860px){.grid{grid-template-columns:1fr}}
</style>
<h1>${copy.title} — ${escape(c.posture)}</h1>
<p class="sub">${copy.sub}</p>
${materialNote(s)}
<nav>
  <a class="primary" href="${relLink(dir, path.join(c.composeDir, c.entry))}" target="_blank" rel="noopener">${copy.open}</a>
  <a href="${relLink(dir, path.join(s.selectedKit.kitDir, s.selectedKit.entry))}" target="_blank" rel="noopener">${copy.kit}</a>
  <a href="${relLink(dir, s.craftBoard.html)}" target="_blank" rel="noopener">${copy.board}</a>
  ${figmaUrl ? `<a href="${escape(figmaUrl)}" target="_blank" rel="noopener">${copy.figma}</a>` : ''}
</nav>
<div class="grid">
  <a href="desktop.png"><img src="desktop.png" alt="Desktop"></a>
  <a href="mobile.png"><img src="mobile.png" alt="Mobile"></a>
  <a${phoneAfter ? '' : ' class="full"'} href="secondary.png"><img src="secondary.png" alt="Changed desktop state"></a>
  ${phoneAfter ? '<a href="mobile-secondary.png"><img src="mobile-secondary.png" alt="Changed phone state"></a>' : ''}
</div>
${s.criticReview?.strongestReferenceGap ? `<div class="gap"><b>${copy.gap}</b> ${escape(s.criticReview.strongestReferenceGap)}</div>` : ''}
</html>`,
  )
  s.screenComparison = {
    index,
    desktop: desk,
    mobile: mob,
    secondary: sec,
    ...(phoneAfter ? { mobileSecondary: phoneAfter } : {}),
    liveHtml: path.join(c.composeDir, c.entry),
    kitHtml: path.join(s.selectedKit.kitDir, s.selectedKit.entry),
    craftBoard: s.craftBoard.html,
    figmaUrl: figmaUrl || null,
  }
  return s.screenComparison
}

function buildSpecHtml(s, dest) {
  const dir = path.join(dest, 'spec')
  fs.mkdirSync(dir, { recursive: true })
  const c = s.compose
  const k = s.selectedKit
  const ru = s.artDirection && /[а-яё]/i.test(s.brief)
  const tr = (r, en) => (ru ? r : en)
  const axis = {
    spatialSystem: tr('Композиция', 'Composition'),
    elementFidelity: tr('Детали', 'Details'),
    mediaAndLight: tr('Изображения и свет', 'Images and light'),
    typographyAndRhythm: tr('Шрифт и ритм', 'Typography and rhythm'),
    signatureInteraction: tr('Действие и результат', 'Action and outcome'),
  }
  const title = tr('Айдентика и ключевой экран', 'Design System &amp; Key Screen Spec')
  if (s.selectedBrand) fs.copyFileSync(s.selectedBrand.board, path.join(dir, 'brand-board.png'))
  if (s.selectedBrand?.uses) fs.copyFileSync(s.selectedBrand.uses, path.join(dir, 'applications.png'))
  const iterRows = c.iterations
    .map((it, i) => {
      const name = `iter-${i + 1}.png`
      fs.copyFileSync(it.screen, path.join(dir, name))
      const label = tr('Версия', 'Round') + ' ' + it.round
      return `<article><h3>${label}</h3><a href="${name}"><img src="${name}" alt="${label}"></a><p>${escape(it.critiqueAgainstRefs)}</p><p>${escape(it.upgradeApplied)}</p></article>`
    })
    .join('')
  const notes = Object.entries(c.compositionNotes)
    .map(([key, val]) => `<div><dt>${escape(axis[key] || key)}</dt><dd>${escape(val)}</dd></div>`)
    .join('')
  const file = path.join(dir, 'index.html')
  write(path.join(dir, 'spec.json'), {
    protocol: 'appforge/3',
    ...(s.selectedBrand
      ? {
          identity: {
            board: 'brand-board.png',
            ...(s.selectedBrand.uses
              ? { uses: 'applications.png', provisional: s.selectedBrand.provisional }
              : {}),
            name: s.selectedBrand.name,
            signatureRule: s.selectedBrand.signatureRule,
          },
        }
      : {}),
    posture: c.posture,
    thesis: c.thesis,
    kitElements: k.elementInventory,
    mediaProof: k.mediaProof,
    fontsBundled: k.fontsBundled,
    compositionNotes: c.compositionNotes,
    figma: s.figma || null,
  })
  const screens = []
  if (s.artDirection) {
    for (const [image, name, label] of [
      [c.mobile, 'phone.png', tr('На телефоне', 'Phone')],
      [c.secondary, 'changed.png', tr('Изменение на компьютере', 'Changed desktop view')],
      [c.mobileSecondary, 'phone-changed.png', tr('Изменение на телефоне', 'Changed phone view')],
      [c.cleanPlay, 'play.png', tr('Игровая сцена', 'Play scene')],
    ]) {
      if (!image) continue
      fs.copyFileSync(image, path.join(dir, name))
      screens.push(
        `<article><h3>${label}</h3><a href="${name}"><img src="${name}" alt="${label}"></a></article>`,
      )
    }
  }
  fs.writeFileSync(
    file,
    `<!doctype html><html lang="${tr('ru', 'en')}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  *{box-sizing:border-box}body{margin:0 auto;max-width:1240px;padding:40px 28px;background:#faf9f6;color:#17181a;font:16px/1.55 system-ui,sans-serif}
  h1{font-size:34px;letter-spacing:-.03em;margin:0 0 8px}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:16px}
  dl>div{background:#fff;border:1px solid #e3e1da;border-radius:12px;padding:16px}dt{font-weight:700;font-size:12px;text-transform:uppercase;color:#62666f;margin-bottom:6px}dd{margin:0}
  .iters{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:20px}.iters img{width:100%;border-radius:10px;border:1px solid #ddd}
</style>
  <style>body{overflow-wrap:anywhere}.screens{display:flex;flex-wrap:wrap;gap:24px}.screens article{flex:1 1 270px}.screens img{max-width:100%;max-height:480px}a{color:inherit}</style>
<h1>${title} — ${escape(c.posture)}</h1>
<p>${escape(c.thesis)}</p>
${s.selectedBrand ? '<img style="max-width:100%" src="brand-board.png" alt="Approved identity">' : ''}
${s.selectedBrand?.uses ? '<img style="max-width:100%" src="applications.png" alt="' + tr('Применение', 'In use') + '">' + (s.selectedBrand.provisional || []).map((x) => '<p>' + escape(x) + '</p>').join('') : ''}
${s.artDirection ? '<p>' + escape(s.selectedBrand.signatureRule) + '</p><p>' + escape(s.selectedBrand.exception) + '</p>' : ''}
${materialNote(s)}
<h2>${tr('Решения в макете', 'Composition decisions')}</h2><dl>${notes}</dl>
<h2>${tr('Проверка экрана', 'Visual Iterations')}</h2><div class="iters">${iterRows}</div><div class="screens">${screens.join('')}</div></html>`,
  )
  return file
}

function packet(root, id, s, base) {
  const task = studioPacket(root, id, s, base)
  if (s.artDirection >= 2 && ['kit', 'compose', 'critic'].includes(task.role))
    task.data.readingOnly = readingOnly(s)
  return s.artDirection ? require('./direction-task').prepare(s, task) : task
}

function studioPacket(root, id, s, base) {
  const role = id.split('-')[0]
  const readGuide = (rel) => (s.artDirection ? '' : fs.readFileSync(path.join(base, rel), 'utf8'))
  const tools = { directory: base }
  const isGame = Boolean(s.game)

  if (role === 'discover') {
    return {
      version: 3,
      id,
      role,
      tools,
      schema: discoverSchema(s.directions, isGame, s.brandFirst),
      instructions: s.brandFirst
        ? readGuide('agents/brand-discovery.md')
        : readGuide('agents/discover.md') +
          `\n\n## AppForge 3.0 Staged Mode (${isGame ? 'Game' : 'Web/App'})\n` +
          `Propose ${s.directions} genuinely contrasting Design Postures (at least ONE \`experimental: true\`). Stage 1 will build lightweight Craft Kits (Element Canvases / Model+HUD Sheets) for fast user approval BEFORE any page or full scene is composed.`,
      data: {
        brief: s.brief,
        scope: s.scope,
        directions: s.directions,
        medium: isGame ? 'game' : 'web',
        game: s.game || null,
      },
    }
  }

  if (role === 'research') {
    return {
      version: 3,
      id,
      role,
      tools,
      schema: researchSchema(
        s.directions,
        s.brandFirst,
        s.referenceStyle,
        s.distinctBoards,
        s.distinctMotifs,
      ),
      instructions: s.brandFirst
        ? readGuide('agents/brand-research.md') +
          (s.referenceStyle ? '\n' + readGuide('agents/reference-style.md') : '') +
          (s.distinctBoards ? '\n' + readGuide('agents/research-composition.md') : '')
        : readGuide('agents/research.md') +
          '\n\n## AppForge 3.0 Focused Benchmark & Craft DNA (6–10 High-Signal Works)\n' +
          'Instead of spending 15 minutes scraping 20+ screenshots, curate **6–10 extraordinary references** (>=2 direct, >=2 adjacent, >=2 contemporary creator posts from X/Layers/Cosmos/Godly/Curated/Fonts In Use across >=2 platforms; zero GOV.UK or docs). Run `node "$FORGE" inspect-ref <url>` on live web leads and distill their real **Craft DNA** (spatial model, H1/body ratio, surface/border/shadow/blur recipes, and hover deltas) into `moodBoard[].craftDnaSummary`.',
      data: {
        brief: s.brief,
        userReferences: s.brandReferences,
        referenceMode: s.referenceMode,
        discovery: s.discovery,
        directions: s.directions,
        medium: isGame ? 'game' : 'web',
      },
    }
  }

  if (s.brandFirst && (role === 'brand' || role === 'curator')) return brand.packet(s, id, base)

  if (role === 'kit') {
    const idx = Number(id.split('-')[1]) - 1
    const posture = s.brandFirst
      ? {
          name: s.selectedBrand.name,
          premise: s.selectedBrand.idea,
          signatureMove: s.selectedBrand.signatureRule,
        }
      : s.discovery.postures[idx]
    const dirBrief = s.field.directions[idx]
    const byId = new Map(s.field.scouting.map((r) => [r.id, r]))
    const leads = dirBrief.leadIds.map((lid) => byId.get(lid)).filter(Boolean)
    const moodRefs = s.field.moodBoard.map((m) => ({
      ...m,
      image: byId.get(m.id)?.image,
      title: byId.get(m.id)?.title,
      url: byId.get(m.id)?.url,
    }))
    const correction = s.rework?.[id]?.fix || null
    return {
      version: 3,
      id,
      role,
      tools,
      schema: kitSchema(),
      instructions: readGuide('agents/kit-canvas.md'),
      data: {
        brief: s.brief,
        ...(s.brandFirst ? { approvedBrand: s.selectedBrand, userSteeringNotes: s.kitNotes } : {}),
        medium: isGame ? 'game' : 'web',
        gameSpec: s.discovery.gameSpec || null,
        realViews: s.discovery.realViews,
        coreFlows: s.discovery.coreFlows,
        posture,
        direction: dirBrief,
        assignedLeads: leads,
        moodBoard: moodRefs,
        fontCandidates: s.field.fontCandidates,
        ...(correction
          ? {
              userRevisionRequested: correction,
              previousKit: s.kits[id].kitDir,
              previousDesktop: s.kits[id].desktop,
            }
          : {}),
      },
    }
  }

  if (role === 'compose') {
    const idx = Number(s.selectedKitId.split('-')[1]) - 1
    const posture = s.brandFirst
      ? {
          name: s.selectedBrand.name,
          premise: s.selectedBrand.idea,
          signatureMove: s.selectedBrand.signatureRule,
        }
      : s.discovery.postures[idx]
    const dirBrief = s.field.directions[idx]
    const byId = new Map(s.field.scouting.map((r) => [r.id, r]))
    const leads = dirBrief.leadIds.map((lid) => byId.get(lid)).filter(Boolean)
    const moodRefs = s.field.moodBoard.map((m) => ({
      ...m,
      image: byId.get(m.id)?.image,
      title: byId.get(m.id)?.title,
      url: byId.get(m.id)?.url,
    }))
    const correction = s.rework?.compose?.fix || null
    return {
      version: 3,
      id,
      role,
      tools,
      schema: composeSchema(isGame),
      instructions: readGuide('agents/composer.md'),
      data: {
        brief: s.brief,
        ...(s.brandFirst ? { approvedBrand: s.selectedBrand, userSteeringNotes: s.kitNotes } : {}),
        medium: isGame ? 'game' : 'web',
        gameSpec: s.discovery.gameSpec || null,
        realViews: s.discovery.realViews,
        coreFlows: s.discovery.coreFlows,
        journeys: s.discovery.journeys,
        posture,
        direction: dirBrief,
        assignedLeads: leads,
        moodBoard: moodRefs,
        approvedKit: {
          slot: s.selectedKitId,
          kitDir: s.selectedKit.kitDir,
          entry: s.selectedKit.entry,
          desktop: s.selectedKit.desktop,
          mobile: s.selectedKit.mobile,
          fontsBundled: s.selectedKit.fontsBundled,
          mediaProof: s.selectedKit.mediaProof,
          elementInventory: s.selectedKit.elementInventory,
          userSteeringNotes: s.kitNotes || '',
        },
        ...(correction
          ? {
              revisionRequired: correction,
              previousCompose: s.compose?.composeDir,
              previousScreen: s.compose?.screen,
            }
          : {}),
      },
    }
  }

  if (role === 'critic') {
    const b = s.craftBoard || buildCraftBoard(root, s)
    return {
      version: 3,
      id,
      role,
      tools,
      schema: criticSchema(s.artDirection),
      instructions: readGuide('agents/craft-critic.md'),
      data: {
        brief: s.brief,
        ...(s.brandFirst ? { approvedBrand: s.selectedBrand, userSteeringNotes: s.kitNotes } : {}),
        medium: isGame ? 'game' : 'web',
        craftBoard: b.html,
        moodBoard: screenReferences(s),
        approvedKitImage: b.kitImage,
        ...(s.artDirection >= 2 ? { approvedKit: s.selectedKit } : {}),
        candidate: {
          posture: s.compose.posture,
          thesis: s.compose.thesis,
          screen: b.screen,
          mobile: b.mobile,
          secondary: b.secondary,
          ...(s.artDirection >= 2
            ? {
                mobileSecondary: b.mobileSecondary,
                composeDir: s.compose.composeDir,
                entry: s.compose.entry,
              }
            : {}),
          ...(b.cleanPlay ? { cleanPlay: b.cleanPlay } : {}),
          compositionNotes: s.compose.compositionNotes,
          engineeringDiagnostics: {
            webfontCheck: s.compose.engineeringReport?.webfontCheck,
            motionCheck: s.compose.engineeringReport?.motionCheck,
            surfaceCheck: s.compose.engineeringReport?.surfaceCheck,
            compositedContrast: s.compose.engineeringReport?.compositedContrast,
            advisoryIssues: s.compose.engineeringReport?.advisoryIssues || [],
          },
        },
      },
    }
  }

  if (role === 'build') {
    return {
      version: 3,
      id,
      role,
      tools,
      schema: buildSchema(),
      instructions:
        readGuide('agents/build.md') +
        '\n\n## AppForge 3.0 Stage 3: Full Product Expansion\n' +
        'Start directly from `data.approvedScreen.composeDir` and `data.approvedKit.kitDir`. Carry forward 100% of the approved Stage 1 tokens, controls, fonts, and media/models AND 100% of the approved Stage 2 Key Screen composition into ALL remaining `realViews` and `coreFlows` (or full engine build for games). Every secondary section must match Stage 1 element craft and Stage 2 visual rhythm. Verify with `node "$FORGE" studio-check <buildDir> <entry> --v3`.',
      data: {
        brief: s.brief,
        ...(s.brandFirst ? { approvedBrand: s.selectedBrand, userSteeringNotes: s.kitNotes } : {}),
        medium: isGame ? 'game' : 'web',
        discovery: s.discovery,
        approvedKit: s.selectedKit,
        approvedScreen: s.compose,
      },
    }
  }

  if (role === 'art' || role === 'technical') {
    return {
      version: 3,
      id,
      role,
      tools,
      schema: reviewSchema(),
      instructions:
        readGuide(role === 'art' ? 'agents/art.md' : 'agents/technical.md') +
        (role === 'art'
          ? '\n\n## Stage 3 Craft Consistency Check\nVerify that ALL secondary views/sections inherit the approved Stage 1 Craft Kit tokens/controls and maintain the same visual bar as the approved Stage 2 Key Screen.'
          : ''),
      data: {
        brief: s.brief,
        ...(s.brandFirst ? { approvedBrand: s.selectedBrand, userSteeringNotes: s.kitNotes } : {}),
        approvedKit: s.selectedKit,
        approvedScreen: s.compose,
        build: s.build,
      },
    }
  }

  throw Error('Unknown AppForge 3.0 role: ' + id)
}

function accept(s, role, id, d, source, dest, actor, root, archive, helpers) {
  const { next } = helpers
  const isGame = Boolean(s.game)

  if (role === 'discover') {
    if (s.artDirection) {
      checkSchema(commission.discoverySchema(s.game, s.artDirection), d, 'discover')
      d = commission.discover(d, s.game)
      s.productMap = require('./portfolio').product(s.brief, d, dest)
    } else checkSchema(discoverSchema(s.directions, isGame, s.brandFirst), d, 'discover')
    if (!s.brandFirst) {
      const names = new Set(d.postures.map((p) => norm(p.name)))
      const archetypes = new Set(d.postures.map((p) => p.archetype))
      assert(names.size === d.postures.length, 'Give each posture a distinct name')
      assert(archetypes.size === d.postures.length, 'Give each posture a distinct archetype')
      assert(
        d.postures.some((p) => p.experimental === true),
        'Mark at least one posture with experimental: true',
      )
    }
    s.discovery = d
    write(path.join(dest, 'PRODUCT_UNDERSTANDING.json'), d)
    return next(s, 'research')
  }

  if (role === 'research') {
    const schema = researchSchema(
      s.directions,
      s.brandFirst,
      s.referenceStyle,
      s.distinctBoards,
      s.distinctMotifs,
    )
    if (s.researchRequest) {
      const revisit = require('./revisit')
      const request = revisit.context(s)
      checkSchema(
        revisit.schema(
          commission.researchSchema(schema, s.directions, s.artDirection, s.game, s.discovery, s.singleView),
          request.slots,
        ),
        d,
        'revised research',
      )
      delete s.researchRequest
      return revisit.materialize(request, d, source, (field, dir) => {
        accept(s, role, id, field, dir, dest, actor, root, archive, { ...helpers, retake: request.slots })
        return next(s, 'brand', request.slots)
      })
    }
    const research = s.artDirection
      ? commission.researchSchema(schema, s.directions, s.artDirection, s.game, s.discovery, s.singleView)
      : schema
    // Early first-visit studies recorded a page role but no control counts.
    // Revisiting one author must preserve the other author's original sources.
    // New sources and new commissions always supply the full comparison.
    if (
      helpers.retake &&
      s.artDirection >= 4 &&
      s.field?.peerTests?.every((t) => t.arrival && !t.appearance) &&
      d.peerTests?.every((t, i) => t.sourceId === s.field.peerTests[i]?.sourceId && !t.appearance)
    ) {
      const peer = research.properties.peerTests.items
      peer.required = peer.required.filter((key) => key !== 'appearance')
    }
    checkSchema(research, d, 'research')
    const stats = checkBenchmarkScouting(d.scouting, source, s.artDirection)
    if (s.artDirection) {
      commission.validateResearch(d, stats)
      s.discovery = commission.afterResearch(s.discovery, d, s.game, !!helpers.retake)
      commission.matchArrival(d, s.discovery, s.referenceMode)
    }
    s.scoutCounts = stats
    const byId = new Map(d.scouting.map((r) => [r.id, r]))
    const moodIds = new Set()
    for (const m of d.moodBoard) {
      assert(byId.has(m.id) && !moodIds.has(m.id), 'Cite distinct scouted IDs in moodBoard: ' + m.id)
      moodIds.add(m.id)
    }
    for (const dir of d.directions) {
      assert(
        dir.leadIds.every((lid) => byId.has(lid)),
        'Cite registered scouted IDs in direction.leadIds',
      )
    }
    if (!(s.artDirection >= 3))
      assert(
        d.directions[0].leadIds[0] !== d.directions[1].leadIds[0],
        'Assign different primary visual leads to Direction 1 and Direction 2',
      )
    if (s.brandFirst && !s.artDirection) {
      const first = d.directions.map((dir) => dir.leadIds[0])
      assert(
        first.every((k) => byId.get(k).category === 'social') && new Set(first).size === first.length,
        'Assign each identity a distinct creator post as the primary lead',
      )
      assert(
        [...moodIds].some((k) => byId.get(k).category === 'social'),
        'Include creator work in the shortlist',
      )
    }
    const scoutingDir = path.join(dest, 'portfolio', 'scouting')
    d.scouting = scouting.save(d.scouting, source, scoutingDir, stats).map((r) => ({
      ...r,
      image: path.join(scoutingDir, r.image),
    }))
    s.field = d
    if (s.artDirection) {
      require('./opening-views').archivePhones(d.peerTests, source, dest)
      require('./opening-views').archiveInside(d, source, dest)
      commission.subjects(d, dest)
    }
    if (s.distinctBoards) composition.checkStudies(s)
    if (s.referenceStyle) {
      s.styleTargets = d.directions.map((dir, i) =>
        helpers.retake && !helpers.retake.includes('brand-' + (i + 1))
          ? s.styleTargets[i]
          : require('./reference-style').prepare(s, dir, i, dest),
      )
      require('./reference-style').validateSet(s)
    }
    if (s.artDirection) {
      s.portfolioIndex = require('./portfolio').save(s, dest)
      if (s.artDirection >= 5) s.productMap = path.join(path.dirname(s.portfolioIndex), 'product.html')
    } else buildMoodBoardHtml(s, d.moodBoard, dest)
    write(path.join(dest, 'DOMAIN_INTELLIGENCE.json'), d)
    if (s.brandFirst) return next(s, 'brand', brand.slots(s))
    const targets = Array.from({ length: s.directions }, (_, i) => 'kit-' + (i + 1))
    return next(s, 'kit', targets)
  }

  if (s.brandFirst && role === 'brand') {
    checkSchema(brand.schema(s.brandReferences.length, s.referenceStyle, s.artDirection), d, 'brand')
    s.brands ??= {}
    if (s.artDirection && s.brands[id] && s.rework?.[id]?.fix) {
      s.brandChecks ??= {}
      const old = s.brands[id]
      s.brandChecks[id] = {
        request: s.rework[id].fix,
        before: old.board,
        ...(s.artDirection >= 2 ? { beforeUses: old.uses, beforeTrials: old.trials } : {}),
        ...(s.artDirection >= 4 && commission.needsOpening(s.discovery) && !old.artwork?.native
          ? { beforeSample: path.join(old.editable, 'demo.html') }
          : {}),
      }
    }
    s.brands[id] = brand.archive(s, id, d, source, dest)
    if (s.rework) delete s.rework[id]
    if (!s.pending.length) return next(s, 'curator')
    return
  }
  if (s.brandFirst && role === 'curator') {
    checkSchema(brand.packet(s, id, path.join(__dirname, '..')).schema, d, 'curator')
    if (s.referenceStyle) {
      for (const [slot, report] of Object.entries(d.fidelity)) {
        if (report.verdict !== 'match' || (s.artDirection && !report.grounded))
          assert(
            d.revisions.some((r) => r.slot === slot),
            'Return the drifting board for revision: ' + slot,
          )
      }
    }
    if (s.distinctBoards) composition.review(s, d)
    s.curator = d
    delete s.brandChecks
    if (d.revisions.length) {
      const fixes = Object.fromEntries(d.revisions.map(({ slot, fix }) => [slot, { fix }]))
      assert(Object.keys(fixes).length === d.revisions.length, 'Group fixes by slot')
      if ((s.brandRound || 0) >= s.rounds) {
        if (s.artDirection) s.blockedOn = 'brand'
        s.blockers = d.revisions.map((r) => r.slot + ' ' + r.fix)
        return next(s, 'blocked', [])
      }
      s.brandRound = (s.brandRound || 0) + 1
      Object.assign((s.rework ??= {}), fixes)
      return next(s, 'brand', Object.keys(fixes))
    }
    s.brandComparison = brand.gallery(root, s)
    if (!s.artDirection) s.figmaPlan = figmaSync.generatePlan(root, s, 'brand')
    if (s.manual) return next(s, 'choice-kit', ['select-kit'])
    return selectBrand(s, d.recommended, '', helpers)
  }
  if (role === 'kit') {
    checkSchema(
      s.artDirection ? productionSchema(role, kitSchema(), s.discovery, s.artDirection) : kitSchema(),
      d,
      'kit',
    )
    const kitSrc = inside(source, d.kitDir)
    const prefix = d.kitDir.replace(/\/+$/, '') + '/'
    const stripPrefix = (p) => (p.startsWith(prefix) ? p.slice(prefix.length) : p)
    const relEntry = stripPrefix(d.entry)
    inside(kitSrc, relEntry)
    inside(kitSrc, 'tokens.json')
    if (s.brandFirst) brand.verifyKit(s.selectedBrand, kitSrc)
    const relAssets = d.mediaProof.assets.map(stripPrefix)
    for (const asset of relAssets) inside(kitSrc, asset)
    d = {
      ...d,
      entry: relEntry,
      mediaProof: { ...d.mediaProof, assets: relAssets },
    }
    const kitDest = path.join(dest, 'kit')
    const kitManifest = snapshot(kitSrc, kitDest)
    const kitDigest = hash(JSON.stringify(kitManifest))
    if (s.rework?.[id]?.digest) {
      assert(kitDigest !== s.rework[id].digest, 'Revise the Stage 1 Craft Kit files after feedback')
    }

    const report = read(inside(source, d.kitCheck))
    if (s.artDirection >= 2) release.kitScope(report, s.discovery.medium, readingOnly(s))
    else {
      assert(!report.reading, 'Reading mode requires a new commission')
      if (report.tokenSummary)
        assert(report.tokenSummary.colors >= 3, 'This journal requires three color tokens')
    }
    if (s.artDirection) {
      release.engineering(report, kitDest, relEntry, true)
      if (s.artDirection >= 2) release.presentation(report, require('./design-review').instructions(s))
      d.credits = artwork.carry(s, kitDest, d.inputs, s.kits?.[id] || s.selectedBrand)
    }
    assert(
      report?.passed === true && report.blockingCount === 0 && report.kitCanvas === true,
      'Submit a passing kit-canvas-check report',
    )

    const desktop = archive(d.desktop, 'kit-desktop.png', true)
    const mobile = archive(d.mobile, 'kit-mobile.png', true)
    const mPng = png(mobile)
    assert(mPng.width < mPng.height, 'Submit a portrait phone screenshot for kit mobile')
    assert(hash(png(desktop).data) !== hash(mPng.data), 'kit desktop and mobile captures must differ')

    s.kits ??= {}
    s.kits[id] = {
      ...d,
      kitDir: kitDest,
      kitDigest,
      desktop,
      mobile,
      kitReport: report,
    }
    write(path.join(dest, 'CRAFT_KIT.json'), s.kits[id])
    if (s.artDirection && s.rework) delete s.rework[id]

    if (!s.pending.length) {
      if (s.brandFirst) {
        if (!s.artDirection) s.figmaPlan = figmaSync.generatePlan(root, s, 'kit')
        return selectKit(s, id, s.kitNotes, helpers)
      }
      buildKitComparisonHtml(root, s)
      s.figmaPlan = figmaSync.generatePlan(root, s, 'kit')
      if (s.manual) {
        return next(s, 'choice-kit', ['select-kit'])
      }
      return selectKit(s, 'kit-1', '', helpers)
    }
    return
  }

  if (role === 'compose') {
    checkSchema(
      s.artDirection
        ? productionSchema(role, composeSchema(isGame), s.discovery, s.artDirection)
        : composeSchema(isGame),
      d,
      'compose',
    )
    const compSrc = inside(source, d.composeDir)
    const prefix = d.composeDir.replace(/\/+$/, '') + '/'
    const relEntry = d.entry.startsWith(prefix) ? d.entry.slice(prefix.length) : d.entry
    inside(compSrc, relEntry)
    d = { ...d, entry: relEntry }
    const compDest = path.join(dest, 'compose')
    const compManifest = snapshot(compSrc, compDest)
    const compDigest = hash(JSON.stringify(compManifest))
    if (s.rework?.compose?.digest) {
      assert(compDigest !== s.rework.compose.digest, 'Revise Stage 2 composition files after feedback')
    }

    const report = read(inside(source, d.engineeringCheck))
    validateV3Report(report)
    if (s.artDirection) {
      release.engineering(report, compDest, relEntry)
      d.credits = artwork.carry(s, compDest, d.inputs, s.selectedKit)
      if (s.artDirection >= 2)
        release.presentation(
          report,
          require('./design-review').instructions(s),
          s.discovery,
          d.credits,
          compManifest,
          s,
        )
    }

    const screen = archive(d.screen, 'screen.png', true)
    const mobile = archive(d.mobile, 'mobile.png', true)
    const secondary = archive(d.secondary, 'secondary.png', true)
    const mobileSecondary =
      s.artDirection >= 2 ? archive(d.mobileSecondary, 'mobile-secondary.png', true) : null
    const cleanPlay = d.cleanPlay ? archive(d.cleanPlay, 'clean-play.png', true) : null
    if (mobileSecondary) release.screenFrames({ screen, secondary, mobile, mobileSecondary })
    else {
      const mPng = png(mobile)
      assert(mPng.width < mPng.height, 'Submit a portrait phone screenshot for Stage 2 mobile')
      assert(
        hash(png(screen).data) !== hash(png(secondary).data),
        'Stage 2 secondary.png must show a visibly changed interactive state',
      )
    }
    if (cleanPlay) {
      assert(
        hash(png(screen).data) !== hash(png(cleanPlay).data),
        'cleanPlay must differ from HUD play frame',
      )
    }

    const archivedIters = d.iterations.map((it, i) => ({
      ...it,
      screen: archive(it.screen, `iter-${i + 1}.png`, true),
    }))
    if (s.artDirection) {
      assert(
        hash(png(archivedIters.at(-1).screen).data) === hash(png(screen).data),
        'Include the actual final screen as the last iteration',
      )
    }
    if (archivedIters.length > 1)
      assert(
        hash(png(archivedIters[0].screen).data) !== hash(png(archivedIters.at(-1).screen).data),
        'Stage 2 self-iteration must visibly evolve the composition between Round 1 and the final round',
      )

    const noteVals = Object.values(d.compositionNotes).map(norm)
    assert(
      new Set(noteVals).size === noteVals.length,
      'Write distinct craft notes across all 5 composition axes',
    )

    s.compose = {
      ...d,
      composeDir: compDest,
      composeDigest: compDigest,
      screen,
      mobile,
      secondary,
      ...(mobileSecondary ? { mobileSecondary } : {}),
      ...(cleanPlay ? { cleanPlay } : {}),
      iterations: archivedIters,
      engineeringReport: report,
    }
    s.compose.specFile = buildSpecHtml(s, dest)
    write(path.join(dest, 'KEY_SCREEN.json'), s.compose)
    if (s.artDirection && s.rework) delete s.rework.compose
    buildCraftBoard(root, s)
    return next(s, 'critic')
  }

  if (role === 'critic') {
    checkSchema(criticSchema(s.artDirection), d, 'critic')
    if (s.artDirection >= 3) require('./task-comparison').check(role, s.field.peerTests, d)
    if (d.leagueParity === 'below-references' || d.kitFidelity === 'drifted') {
      assert(
        d.decision === 'revise',
        'A Stage 2 screen with leagueParity: "below-references" or kitFidelity: "drifted" must be marked decision: "revise"',
      )
    }
    if (d.decision === 'revise') {
      assert(d.artDirectionFix.trim(), 'Provide a concrete artDirectionFix when revising Stage 2')
    } else assert(!d.repairStage, 'Use repairStage only when requesting a revision')
    s.criticReview = d
    write(path.join(dest, 'CRAFT_CRITIC.json'), d)

    if (d.decision === 'revise') {
      const stage = d.repairStage || 'compose'
      if (s.round >= s.rounds) {
        s.stage = 'blocked'
        s.pending = []
        if (s.artDirection) s.blockedOn = stage
        s.blockers = [s.artDirection ? d.artDirectionFix : 'compose: visual craft revision budget exhausted']
        return
      }
      s.round++
      return queueScreenRepair(s, stage, d.artDirectionFix.trim(), next)
    }

    buildScreenReviewHtml(root, s)
    if (!s.artDirection) s.figmaPlan = figmaSync.generatePlan(root, s, 'compose')
    if (s.manual && (!s.artDirection || s.screenApproval)) {
      return next(s, 'choice-screen', ['select-screen'])
    }
    return approveScreen(s, helpers)
  }

  if (role === 'build') {
    if (s.artDirection) {
      checkSchema(productionSchema(role, null, s.discovery, s.artDirection), d, role)
      s.build = release.build(s, d, source, dest)
      s.reviews = {}
      return next(s, 'review', ['art', 'technical'])
    }
    checkSchema(buildSchema(), d, 'build')
    const srcDir = inside(source, d.source)
    inside(srcDir, d.entry)
    const buildDir = path.join(dest, 'product')
    snapshot(srcDir, buildDir)
    const checkReport = read(inside(source, d.engineeringCheck))
    validateV3Report(checkReport)
    const screen = archive(d.screen, 'screen.png', true)
    const mobile = archive(d.mobile, 'mobile.png', true)
    const secondary = archive(d.secondary, 'secondary.png', true)
    s.build = {
      ...d,
      source: buildDir,
      screen,
      mobile,
      secondary,
      engineeringReport: checkReport,
    }
    write(path.join(dest, 'BUILD.json'), s.build)
    return next(s, 'review', ['art', 'technical'])
  }

  if (role === 'art' || role === 'technical') {
    checkSchema(
      s.artDirection ? productionSchema(role, null, s.discovery, s.artDirection) : reviewSchema(),
      d,
      role,
    )
    if (s.artDirection >= 3) require('./task-comparison').check(role, s.field.peerTests, d)
    if (s.artDirection) release.review(s, d)
    s.reviews[role] = d
    write(path.join(dest, `${role.toUpperCase()}_REVIEW.json`), d)
    if (!s.pending.length) {
      const blocked = Object.entries(s.reviews).filter(([, v]) => v.verdict === 'blocked')
      if (blocked.length) {
        s.blockedOn = 'release'
        s.blockers = blocked.map(([k, v]) => k + ': ' + v.fixes.join(', '))
        return next(s, 'blocked', [])
      }
      const failed = ['art', 'technical'].filter((k) => s.reviews[k]?.verdict === 'revise')
      if (failed.length) {
        if (s.round >= s.rounds) {
          s.stage = 'blocked'
          s.pending = []
          if (s.artDirection) s.blockedOn = 'build'
          s.blockers = failed.map((k) => `${k}: ${s.reviews[k].fixes.join('; ')}`)
          return
        }
        s.round++
        return next(s, 'build')
      }
      s.best = {
        ...(s.artDirection ? { coverage: s.build.coverage.index, run: s.build.run } : {}),
        source: s.build.source,
        entry: s.build.entry,
        limitations: s.build.limitations,
        proofs: {
          screen: s.build.screen,
          mobile: s.build.mobile,
          secondary: s.build.secondary,
        },
        specFile: s.compose.specFile,
      }
      s.stage = 'complete'
      s.pending = []
    }
    return
  }

  throw Error('Unknown AppForge 3.0 submission role: ' + id)
}

function selectBrand(s, slot, notes, helpers) {
  assert(s.brands[slot], 'Choose a displayed brand')
  s.selectedBrand = s.brands[slot]
  // Only the demonstrated journey can differ between directions. Retain the
  // original plan across reselection, including every other transactional goal.
  const mode = s.curator?.fidelity?.[slot]?.journeyMode
  if (s.artDirection >= 2 && !s.game && mode) {
    const index = s.selectedBrand.interaction.flowIndex
    s.plannedModes ??= s.discovery.journeys.map((j) => j.mode || 'action')
    s.discovery = {
      ...s.discovery,
      journeys: s.discovery.journeys.map((j, i) => ({ ...j, mode: i === index ? mode : s.plannedModes[i] })),
    }
  }
  s.selectedKitId = slot.replace('brand-', 'kit-')
  s.kitNotes = String(notes || '').trim()
  return helpers.next(s, 'kit', [s.selectedKitId])
}

function selectKit(s, slot, notes, helpers) {
  assert(s.kits?.[slot], 'Unknown Stage 1 kit: ' + slot)
  s.selectedKit = s.kits[slot]
  s.selectedKitId = slot
  s.kitNotes = String(notes || '').trim()
  return helpers.next(s, 'compose')
}

function approveScreen(s, helpers) {
  assert(s.compose, 'Missing Stage 2 composition to approve')
  s.selected = s.compose
  s.selectedId = s.selectedKitId
  if (s.scope === 'design') return helpers.next(s, 'design-ready', [])
  if (s.artDirection) s.round = 0
  return helpers.next(s, 'build')
}

function queueScreenRepair(s, stage, fix, next) {
  s.rework ??= {}
  if (stage === 'kit') {
    s.rework[s.selectedKitId] = { digest: s.selectedKit.kitDigest, fix }
    // Keep the previous screen available for a focused retest after the kit.
    // The chosen brand and the user's steering stay attached to this slot.
    if (s.artDirection >= 2) s.rework.compose = { fix }
    return next(s, 'kit', [s.selectedKitId])
  }
  s.rework.compose = { digest: s.compose.composeDigest, fix }
  return next(s, 'compose')
}

// A new remedy allows one targeted attempt after the automatic budget runs out.
// Retain the actual findings. A retry never selects or approves a direction.
function retry(s, reason, mode, next) {
  const stage = s.blockedOn
  assert(
    typeof reason === 'string' && reason.trim() && (!mode || (stage === 'release' && mode === '--rebuild')),
    'Use retry RUN "what changed" after resolving the blocker. Only a blocked release accepts --rebuild.',
  )
  const note = reason.trim()
  s.resumeNote = note
  s.resumeTarget = stage
  delete s.blockedOn
  delete s.blockers
  if (stage === 'brand') {
    const fixes = s.curator.revisions
    s.rework ??= {}
    for (const { slot, fix } of fixes) s.rework[slot] = { fix: fix + '\n' + note }
    return next(
      s,
      'brand',
      fixes.map((r) => r.slot),
    )
  }
  if (stage === 'compose' || (s.artDirection >= 2 && stage === 'kit'))
    return queueScreenRepair(s, stage, s.criticReview.artDirectionFix + '\n' + note, next)
  assert(stage === 'build' || stage === 'release', 'Unknown repair stage')
  if (
    stage === 'build' ||
    mode === '--rebuild' ||
    Object.values(s.reviews).some((v) => v.verdict === 'revise')
  )
    return next(s, 'build')
  s.reviews = {}
  return next(s, 'review', ['art', 'technical'])
}

function handleGate(root, s, id, arg, feedback, helpers) {
  function remember(key) {
    if (!(s.artDirection >= 2)) return
    const record = (s.designNotes ??= {})
    const items = (record[key] ??= [])
    if (items.at(-1) !== feedback.trim()) items.push(feedback.trim())
  }
  const refocus = s.artDirection && id === 'revise' && helpers.mode === '--research'
  if (s.artDirection && id === 'revise' && helpers.mode)
    assert(
      refocus && (s.stage === 'choice-kit' || String(arg).toLowerCase() === 'brand'),
      'Use --research for brand changes',
    )
  const redraw = (slots) => {
    s.brandRound = 0
    if (refocus) {
      s.researchRequest = { slots, feedback: feedback.trim() }
      return helpers.next(s, 'research')
    }
    return helpers.next(s, 'brand', slots)
  }
  if (s.brandFirst && s.stage === 'choice-kit') {
    const key = String(arg || '')
      .trim()
      .toUpperCase()
    const slot = key === 'AUTO' ? s.curator.recommended : s.brandComparison.map[key]
    if (s.artDirection) {
      assert(key !== 'AUTO', 'Wait for the user to select a displayed direction')
      assert(slot || (id === 'revise' && key === 'ALL'), 'Choose a displayed brand label')
    }
    if (id === 'revise') {
      assert(feedback?.trim() && (slot || key === 'ALL'), 'Specify a displayed label or all and feedback')
      const targets = key === 'ALL' ? brand.slots(s) : [slot]
      for (const target of targets) remember(target)
      s.rework ??= {}
      for (const target of targets) s.rework[target] = { fix: feedback.trim() }
      return redraw(targets)
    }
    s.explicitKitChoice = key
    return selectBrand(s, slot, feedback, helpers)
  }
  if (s.stage === 'choice-kit') {
    assert(s.kitComparison, 'Stage 1 kit comparison not ready')
    if (id === 'revise') {
      assert(typeof feedback === 'string' && feedback.trim(), 'Supply Stage 1 kit feedback before revising')
      const targets =
        arg === 'all'
          ? Object.values(s.kitComparison.map)
          : [
              s.kitComparison.map[
                String(arg || '')
                  .trim()
                  .toUpperCase()
              ] || (s.kits?.[arg] ? arg : null),
            ]
      assert(targets.every(Boolean), 'Unknown kit label: ' + arg)
      s.rework ??= {}
      for (const slot of targets) {
        s.rework[slot] = {
          digest: s.kits[slot].kitDigest,
          fix: feedback.trim(),
        }
      }
      return helpers.next(s, 'kit', targets)
    }
    const key = String(arg || '')
      .trim()
      .toUpperCase()
    const slot = key === 'AUTO' ? 'kit-1' : s.kitComparison.map[key] || (s.kits?.[arg] ? arg : null)
    assert(slot, 'Choose a displayed Stage 1 kit (A or B): ' + arg)
    s.explicitKitChoice = key
    return selectKit(s, slot, feedback, helpers)
  }

  if (s.stage === 'choice-screen') {
    assert(s.compose, 'Stage 2 composition not ready')
    if (id === 'revise') {
      assert(typeof feedback === 'string' && feedback.trim(), 'Supply Stage 2 feedback before revising')
      if (s.brandFirst) remember(s.selectedKitId.replace('kit-', 'brand-'))
      if (s.brandFirst && String(arg).toLowerCase() === 'brand') {
        const slot = s.selectedKitId.replace('kit-', 'brand-')
        s.rework = { [slot]: { fix: feedback.trim() } }
        s.brandRound = 0
        delete s.compose
        delete s.screenComparison
        delete s.selectedKit
        if (s.artDirection) {
          if (s.plannedModes) {
            s.discovery.journeys = s.discovery.journeys.map((j, i) => ({ ...j, mode: s.plannedModes[i] }))
            delete s.plannedModes
          }
          delete s.selectedBrand
          delete s.explicitKitChoice
          delete s.criticReview
          delete s.kits
          delete s.craftBoard
          delete s.figmaPlan
        }
        return redraw([slot])
      }
      if (
        String(arg || '')
          .trim()
          .toLowerCase() === 'kit'
      ) {
        return queueScreenRepair(s, 'kit', feedback.trim(), helpers.next)
      }
      return queueScreenRepair(s, 'compose', feedback.trim(), helpers.next)
    }
    if (s.artDirection)
      assert(
        String(arg || '')
          .trim()
          .toLowerCase() === 'approve',
        'Use approve after an explicit screen choice',
      )
    s.explicitScreenChoice = String(arg || 'approve').trim()
    return approveScreen(s, helpers)
  }

  throw Error('No active user gate at stage: ' + s.stage)
}

function refreshGalleries(root, s) {
  if (s.brandFirst && s.brandComparison) s.brandComparison = brand.gallery(root, s)
  if (!s.brandFirst && s.kits && Object.keys(s.kits).length === s.directions) buildKitComparisonHtml(root, s)
  if (s.compose && s.craftBoard) buildScreenReviewHtml(root, s)
}

function exportBoards(s, dest) {
  assert(s.stage === 'design-ready' && s.scope === 'design', 'Only reviewed designs can be exported')
  fs.mkdirSync(dest, { recursive: true })
  const copy = (src, name) => fs.copyFileSync(src, path.join(dest, name), fs.constants.COPYFILE_EXCL)
  if (s.selectedBrand) {
    copy(s.selectedBrand.board, 'brand-board.png')
    if (s.selectedBrand.uses) copy(s.selectedBrand.uses, 'applications.png')
    snapshot(s.selectedBrand.editable, path.join(dest, 'identity'))
  }
  copy(s.selectedKit.desktop, 'kit-desktop.png')
  copy(s.selectedKit.mobile, 'kit-mobile.png')
  for (const key of ['screen', 'mobile', 'secondary', 'mobileSecondary', 'cleanPlay']) {
    if (s.compose[key]) copy(s.compose[key], key + '.png')
  }
  snapshot(s.selectedKit.kitDir, path.join(dest, 'kit'))
  snapshot(s.compose.composeDir, path.join(dest, 'compose'))
  write(path.join(dest, 'system.json'), {
    protocol: 'appforge/3',
    posture: s.compose.posture,
    thesis: s.compose.thesis,
    kitEntry: path.join('kit', s.selectedKit.entry),
    screenEntry: path.join('compose', s.compose.entry),
    fontsBundled: s.selectedKit.fontsBundled,
    mediaProof: s.selectedKit.mediaProof,
    elementInventory: s.selectedKit.elementInventory,
    compositionNotes: s.compose.compositionNotes,
    criticReview: s.criticReview,
    figma: s.figma || null,
  })
  return { stage: s.stage, folder: path.resolve(dest), implementation: false }
}

module.exports = {
  checkCommission,
  retry,
  packet,
  accept,
  handleGate,
  refreshGalleries,
  exportBoards,
  checkBenchmarkScouting,
}
