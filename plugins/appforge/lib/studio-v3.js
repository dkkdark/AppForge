// AppForge 3.3 staged workflow (`preview: "staged"`,
// `protocol: "appforge/3"`). Works symmetrically for websites, apps, and games:
//   0. Discover + Focused Benchmark (6–14 curated high-craft references + Craft DNA)
//   1. Stage 1: Brand boards and curator (3.0 journals use kits) -> User Gate #1 (`choice-kit`)
//   2. Stage 2: Key Screen / First Scene Composition (ONLY approved direction) + Craft Critic -> User Gate #2 (`choice-screen`)
//   3. Stage 3: Full Product Assembly / Engine Build (inherits 100% of Stage 1 + Stage 2) + Art/Tech Review
const fs = require('node:fs')
const path = require('node:path')
const Ajv = require('ajv')
const { assert, inside, read, write, hash, snapshot, evidencePng: png } = require('./files')
const brand = require('./brand-board')
const composition = require('./board-composition')
const scouting = require('./scouting')
const { platforms } = require('./balance')
const figmaSync = require('./figma-sync')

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

function criticSchema() {
  return obj({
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
}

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

function checkBenchmarkScouting(rows, root) {
  assert(Array.isArray(rows) && rows.length >= 6, 'Provide 6–14 curated high-craft references in scouting')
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
      !UTILITARIAN_DOC_HOSTS.some((re) => re.test(host)),
      `Do not use utilitarian government portals or developer docs (${host}) as visual references (${r.id}).`,
    )
    once('id', r.id)
    once('url', host + u.pathname.replace(/\/+$/, ''))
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
        <h2><a href="${escape(r.url)}" target="_blank" rel="noopener">${escape(r.title)} ↗</a></h2>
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
<p class="sub">${escape(s.brief)} · <a href="scouting/index.html">Browse all ${s.scoutCounts.total} curated works →</a></p>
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
<p class="sub">${copy.sub}${figmaUrl ? ` <a href="${escape(figmaUrl)}" target="_blank" rel="noopener">${copy.figma} ↗</a>` : ''}</p>
<input type="radio" name="view" id="desk" checked><label for="desk">${copy.desk}</label>
<input type="radio" name="view" id="mob"><label for="mob">${copy.mob}</label>
<main>${cards}</main></html>`,
  )
  const map = Object.fromEntries(options.map((o) => [o.label, o.slot]))
  s.kitComparison = { index, options, map }
  return s.kitComparison
}

function buildCraftBoard(root, s) {
  const dir = path.join(root, 'league-board')
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  const byId = new Map(s.field.scouting.map((r) => [r.id, r]))
  const refs = s.field.moodBoard.map((m, i) => {
    const ref = byId.get(m.id)
    const img = `ref-${i + 1}.png`
    fs.copyFileSync(ref.image, path.join(dir, img))
    return { ...m, title: ref.title, img }
  })
  const c = s.compose
  const kitImg = 'approved-kit.png'
  const desk = 'screen-desktop.png'
  const mob = 'screen-mobile.png'
  const sec = 'screen-secondary.png'
  fs.copyFileSync(s.selectedKit.desktop, path.join(dir, kitImg))
  fs.copyFileSync(c.screen, path.join(dir, desk))
  fs.copyFileSync(c.mobile, path.join(dir, mob))
  fs.copyFileSync(c.secondary, path.join(dir, sec))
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
  .shots img:nth-child(n+3){grid-column:1/-1}
</style>
<h1>Stage 2 · Key Screen vs. Benchmark References</h1>
<div class="layout">
  <div class="refs"><h2>Benchmark References</h2>${refHtml}<h2>Approved Stage 1 Craft Kit</h2><figure><img src="${kitImg}" alt="Approved Kit"></figure></div>
  <div class="cand"><h2>Stage 2 Key Screen — ${escape(c.posture)}</h2><p>${escape(c.thesis)}</p>
    <div class="shots"><img src="${desk}" alt="Desktop"><img src="${mob}" alt="Mobile"><img src="${sec}" alt="Interactive state">${clean ? `<img src="${clean}" alt="Clean play">` : ''}</div>
  </div>
</div></html>`,
  )
  s.craftBoard = {
    html,
    kitImage: path.join(dir, kitImg),
    screen: path.join(dir, desk),
    mobile: path.join(dir, mob),
    secondary: path.join(dir, sec),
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
  fs.copyFileSync(c.screen, desk)
  fs.copyFileSync(c.mobile, mob)
  fs.copyFileSync(c.secondary, sec)
  const figmaUrl = s.figma?.stages?.compose?.url || s.figma?.url || ''
  const copy = ru
    ? {
        title: 'Этап 2 · Композиция 1-й страницы',
        sub: 'Проверьте композицию, воздух, типографику и интерактивность первого экрана перед сборкой остальных секций.',
        open: 'Открыть живую страницу',
        kit: 'Утверждённый Craft Kit',
        board: 'Сравнение с референсами',
        figma: 'Открыть в Figma',
        gap: 'Честное замечание критика (где референс ещё сильнее):',
      }
    : {
        title: 'Stage 2 · Key Screen Composition',
        sub: 'Approve the composition, visual tension, typography, and signature interaction before expanding into all sections.',
        open: 'Open Live Key Screen',
        kit: 'Approved Craft Kit',
        board: 'Reference Comparison Board',
        figma: 'Open in Figma',
        gap: 'Honest critic note (where top reference still leads):',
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
<nav>
  <a class="primary" href="${relLink(dir, path.join(c.composeDir, c.entry))}" target="_blank" rel="noopener">${copy.open}</a>
  <a href="${relLink(dir, path.join(s.selectedKit.kitDir, s.selectedKit.entry))}" target="_blank" rel="noopener">${copy.kit}</a>
  <a href="${relLink(dir, s.craftBoard.html)}" target="_blank" rel="noopener">${copy.board}</a>
  ${figmaUrl ? `<a href="${escape(figmaUrl)}" target="_blank" rel="noopener">${copy.figma} ↗</a>` : ''}
</nav>
<div class="grid">
  <a href="desktop.png"><img src="desktop.png" alt="Desktop"></a>
  <a href="mobile.png"><img src="mobile.png" alt="Mobile"></a>
  <a class="full" href="secondary.png"><img src="secondary.png" alt="Interactive state"></a>
</div>
${s.criticReview?.strongestReferenceGap ? `<div class="gap"><b>${copy.gap}</b> ${escape(s.criticReview.strongestReferenceGap)}</div>` : ''}
</html>`,
  )
  s.screenComparison = {
    index,
    desktop: desk,
    mobile: mob,
    secondary: sec,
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
  if (s.selectedBrand) fs.copyFileSync(s.selectedBrand.board, path.join(dir, 'brand-board.png'))
  const iterRows = c.iterations
    .map((it, i) => {
      const name = `iter-${i + 1}.png`
      fs.copyFileSync(it.screen, path.join(dir, name))
      return `<article><h3>Round ${it.round}</h3><img src="${name}" alt="Round ${it.round}"><p><b>Critique vs references:</b> ${escape(it.critiqueAgainstRefs)}</p><p><b>Upgrade:</b> ${escape(it.upgradeApplied)}</p></article>`
    })
    .join('')
  const notes = Object.entries(c.compositionNotes)
    .map(([key, val]) => `<div><dt>${escape(key)}</dt><dd>${escape(val)}</dd></div>`)
    .join('')
  const file = path.join(dir, 'index.html')
  write(path.join(dir, 'spec.json'), {
    protocol: 'appforge/3',
    ...(s.selectedBrand
      ? {
          identity: {
            board: 'brand-board.png',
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
  fs.writeFileSync(
    file,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AppForge 3.0 · Design System &amp; Composition Spec</title>
<style>
  *{box-sizing:border-box}body{margin:0 auto;max-width:1240px;padding:40px 28px;background:#faf9f6;color:#17181a;font:16px/1.55 system-ui,sans-serif}
  h1{font-size:34px;letter-spacing:-.03em;margin:0 0 8px}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:16px}
  dl>div{background:#fff;border:1px solid #e3e1da;border-radius:12px;padding:16px}dt{font-weight:700;font-size:12px;text-transform:uppercase;color:#62666f;margin-bottom:6px}dd{margin:0}
  .iters{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:20px}.iters img{width:100%;border-radius:10px;border:1px solid #ddd}
</style>
<h1>Design System &amp; Key Screen Spec — ${escape(c.posture)}</h1>
<p>${escape(c.thesis)}</p>
${s.selectedBrand ? '<img style="max-width:100%" src="brand-board.png" alt="Approved identity">' : ''}
<h2>5 Composition Craft Axes</h2><dl>${notes}</dl>
<h2>Visual Iterations</h2><div class="iters">${iterRows}</div></html>`,
  )
  return file
}

function packet(root, id, s, base) {
  const role = id.split('-')[0]
  const readGuide = (rel) => fs.readFileSync(path.join(base, rel), 'utf8')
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
      schema: criticSchema(),
      instructions: readGuide('agents/craft-critic.md'),
      data: {
        brief: s.brief,
        ...(s.brandFirst ? { approvedBrand: s.selectedBrand, userSteeringNotes: s.kitNotes } : {}),
        medium: isGame ? 'game' : 'web',
        craftBoard: b.html,
        moodBoard: s.field.moodBoard,
        approvedKitImage: b.kitImage,
        candidate: {
          posture: s.compose.posture,
          thesis: s.compose.thesis,
          screen: b.screen,
          mobile: b.mobile,
          secondary: b.secondary,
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
    checkSchema(discoverSchema(s.directions, isGame, s.brandFirst), d, 'discover')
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
    checkSchema(
      researchSchema(s.directions, s.brandFirst, s.referenceStyle, s.distinctBoards, s.distinctMotifs),
      d,
      'research',
    )
    const stats = checkBenchmarkScouting(d.scouting, source)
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
    assert(
      d.directions[0].leadIds[0] !== d.directions[1].leadIds[0],
      'Assign different primary visual leads to Direction 1 and Direction 2',
    )
    if (s.brandFirst) {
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
    if (s.distinctBoards) composition.checkStudies(s)
    if (s.referenceStyle) {
      s.styleTargets = d.directions.map((dir, i) => require('./reference-style').prepare(s, dir, i, dest))
      require('./reference-style').validateSet(s)
    }
    buildMoodBoardHtml(s, d.moodBoard, dest)
    write(path.join(dest, 'DOMAIN_INTELLIGENCE.json'), d)
    if (s.brandFirst) return next(s, 'brand', brand.slots(s))
    const targets = Array.from({ length: s.directions }, (_, i) => 'kit-' + (i + 1))
    return next(s, 'kit', targets)
  }

  if (s.brandFirst && role === 'brand') {
    checkSchema(brand.schema(s.brandReferences.length, s.referenceStyle), d, 'brand')
    s.brands ??= {}
    s.brands[id] = brand.archive(s, id, d, source, dest)
    if (s.rework) delete s.rework[id]
    if (!s.pending.length) return next(s, 'curator')
    return
  }
  if (s.brandFirst && role === 'curator') {
    checkSchema(brand.packet(s, id, path.join(__dirname, '..')).schema, d, 'curator')
    if (s.referenceStyle) {
      for (const [slot, report] of Object.entries(d.fidelity)) {
        if (report.verdict !== 'match')
          assert(
            d.revisions.some((r) => r.slot === slot),
            'Return the drifting board for revision: ' + slot,
          )
      }
    }
    if (s.distinctBoards) composition.review(s, d)
    s.curator = d
    if (d.revisions.length) {
      const fixes = Object.fromEntries(d.revisions.map(({ slot, fix }) => [slot, { fix }]))
      assert(Object.keys(fixes).length === d.revisions.length, 'Group fixes by slot')
      if ((s.brandRound || 0) >= s.rounds) {
        s.blockers = d.revisions.map((r) => r.slot + ' ' + r.fix)
        return next(s, 'blocked', [])
      }
      s.brandRound = (s.brandRound || 0) + 1
      Object.assign((s.rework ??= {}), fixes)
      return next(s, 'brand', Object.keys(fixes))
    }
    s.brandComparison = brand.gallery(root, s)
    s.figmaPlan = figmaSync.generatePlan(root, s, 'brand')
    if (s.manual) return next(s, 'choice-kit', ['select-kit'])
    return selectBrand(s, d.recommended, '', helpers)
  }
  if (role === 'kit') {
    checkSchema(kitSchema(), d, 'kit')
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

    if (!s.pending.length) {
      if (s.brandFirst) {
        s.figmaPlan = figmaSync.generatePlan(root, s, 'kit')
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
    checkSchema(composeSchema(isGame), d, 'compose')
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

    const screen = archive(d.screen, 'screen.png', true)
    const mobile = archive(d.mobile, 'mobile.png', true)
    const secondary = archive(d.secondary, 'secondary.png', true)
    const cleanPlay = d.cleanPlay ? archive(d.cleanPlay, 'clean-play.png', true) : null
    const mPng = png(mobile)
    assert(mPng.width < mPng.height, 'Submit a portrait phone screenshot for Stage 2 mobile')
    assert(
      hash(png(screen).data) !== hash(png(secondary).data),
      'Stage 2 secondary.png must show a visibly changed interactive state',
    )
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
      ...(cleanPlay ? { cleanPlay } : {}),
      iterations: archivedIters,
      engineeringReport: report,
    }
    s.compose.specFile = buildSpecHtml(s, dest)
    write(path.join(dest, 'KEY_SCREEN.json'), s.compose)
    buildCraftBoard(root, s)
    return next(s, 'critic')
  }

  if (role === 'critic') {
    checkSchema(criticSchema(), d, 'critic')
    if (d.leagueParity === 'below-references' || d.kitFidelity === 'drifted') {
      assert(
        d.decision === 'revise',
        'A Stage 2 screen with leagueParity: "below-references" or kitFidelity: "drifted" must be marked decision: "revise"',
      )
    }
    if (d.decision === 'revise') {
      assert(d.artDirectionFix.trim(), 'Provide a concrete artDirectionFix when revising Stage 2')
    }
    s.criticReview = d
    write(path.join(dest, 'CRAFT_CRITIC.json'), d)

    if (d.decision === 'revise') {
      if (s.round >= s.rounds) {
        s.stage = 'blocked'
        s.pending = []
        s.blockers = ['compose: visual craft revision budget exhausted']
        return
      }
      s.round++
      s.rework ??= {}
      s.rework.compose = {
        digest: s.compose.composeDigest,
        fix: d.artDirectionFix.trim(),
      }
      return next(s, 'compose')
    }

    buildScreenReviewHtml(root, s)
    s.figmaPlan = figmaSync.generatePlan(root, s, 'compose')
    if (s.manual) {
      return next(s, 'choice-screen', ['select-screen'])
    }
    return approveScreen(s, helpers)
  }

  if (role === 'build') {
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
    checkSchema(reviewSchema(), d, role)
    s.reviews[role] = d
    write(path.join(dest, `${role.toUpperCase()}_REVIEW.json`), d)
    if (!s.pending.length) {
      const failed = ['art', 'technical'].filter((k) => s.reviews[k]?.verdict === 'revise')
      if (failed.length) {
        if (s.round >= s.rounds) {
          s.stage = 'blocked'
          s.pending = []
          s.blockers = failed.map((k) => `${k}: ${s.reviews[k].fixes.join('; ')}`)
          return
        }
        s.round++
        return next(s, 'build')
      }
      s.best = {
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
  return helpers.next(s, 'build')
}

function handleGate(root, s, id, arg, feedback, helpers) {
  if (s.brandFirst && s.stage === 'choice-kit') {
    const key = String(arg || '')
      .trim()
      .toUpperCase()
    const slot = key === 'AUTO' ? s.curator.recommended : s.brandComparison.map[key]
    if (id === 'revise') {
      assert(feedback?.trim() && (slot || key === 'ALL'), 'Specify a displayed label or all and feedback')
      const targets = key === 'ALL' ? brand.slots(s) : [slot]
      s.rework ??= {}
      for (const target of targets) s.rework[target] = { fix: feedback.trim() }
      s.brandRound = 0
      return helpers.next(s, 'brand', targets)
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
      if (s.brandFirst && String(arg).toLowerCase() === 'brand') {
        const slot = s.selectedKitId.replace('kit-', 'brand-')
        s.rework = { [slot]: { fix: feedback.trim() } }
        s.brandRound = 0
        delete s.compose
        delete s.screenComparison
        delete s.selectedKit
        return helpers.next(s, 'brand', [slot])
      }
      if (
        String(arg || '')
          .trim()
          .toLowerCase() === 'kit'
      ) {
        s.rework ??= {}
        s.rework[s.selectedKitId] = {
          digest: s.selectedKit.kitDigest,
          fix: feedback.trim(),
        }
        return helpers.next(s, 'kit', [s.selectedKitId])
      }
      s.rework ??= {}
      s.rework.compose = {
        digest: s.compose.composeDigest,
        fix: feedback.trim(),
      }
      return helpers.next(s, 'compose')
    }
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
    snapshot(s.selectedBrand.editable, path.join(dest, 'identity'))
  }
  copy(s.selectedKit.desktop, 'kit-desktop.png')
  copy(s.selectedKit.mobile, 'kit-mobile.png')
  for (const key of ['screen', 'mobile', 'secondary', 'cleanPlay']) {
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
  packet,
  accept,
  handleGate,
  refreshGalleries,
  exportBoards,
  checkBenchmarkScouting,
}
