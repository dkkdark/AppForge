// Studio v2 workflow engine: live Art-Director prototyping loop, real font
// bundling (font-fetch), flexible design postures + mandatory experimental bet,
// compact 8-item System Design Spec (zero per-DOM-node bureaucracy), automated
// Playwright engineering/a11y gate (studio-check), and Side-by-Side Visual
// League Critic comparing live renders directly against top scouted references.
const fs = require('node:fs')
const path = require('node:path')
const Ajv = require('ajv')
const { assert, inside, read, write, hash, snapshot, evidencePng: png } = require('./files')
const scouting = require('./scouting')
const studio = require('./studio')

const ajv = new Ajv({ allErrors: true })
const text = { type: 'string', pattern: '\\S', maxLength: 6000 }
const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase()
const escape = (s) => String(s || '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')

const ARCHETYPES = [
  'spatial-tactile',
  'editorial-kinetic',
  'procedural-canvas',
  'high-density-tool',
  'expressive-luxury',
  'wildcard-experimental',
]

function obj(properties, optional = []) {
  return {
    type: 'object',
    properties,
    additionalProperties: false,
    required: Object.keys(properties).filter((k) => !optional.includes(k)),
  }
}

function discoverSchema(directions) {
  return obj({
    purpose: text,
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
  })
}

function researchSchema(directions) {
  return obj({
    scouting: scouting.schema,
    moodBoard: {
      type: 'array',
      minItems: 3,
      maxItems: 6,
      items: obj({
        id: text,
        whyStrong: text,
        craftLesson: text,
        avoid: text,
      }),
    },
    fontCandidates: {
      type: 'array',
      minItems: 2,
      items: obj({
        display: text,
        body: text,
        mono: { type: 'string', maxLength: 200 },
        script: text,
        vibe: text,
        source: text,
      }, ['mono']),
    },
    directions: {
      type: 'array',
      minItems: directions,
      maxItems: directions,
      items: obj({
        leadIds: { type: 'array', minItems: 2, maxItems: 4, items: text },
        visualTarget: text,
        antiDrynessNote: text,
      }),
    },
  })
}

function studioSchema() {
  return obj({
    thesis: text,
    posture: text,
    prototypeDir: text,
    entry: text,
    screen: text,
    mobile: text,
    secondary: text,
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
    designSpec: obj({
      composition: text,
      typography: text,
      paletteAndSurfaces: text,
      controlsAndNavigation: text,
      motionAndTactility: text,
      mediaAndCraft: text,
      mobileRecomposition: text,
      experimentalBet: text,
    }),
    engineeringCheck: text,
  })
}

function validateReport(report) {
  const widths = [320, 390, 768, 1440]
  assert(report?.passed === true && Array.isArray(report.states) &&
    widths.every(w => report.states.some(state => state.width === w && !state.errors && !state.overflow)) &&
    report.blockingCount === 0 && Array.isArray(report.aiTells) &&
    report.aiTellsCount === report.aiTells.length &&
    report.aiTells.every(t => widths.includes(t.width) && /^inspect-[a-z-]+$/.test(t.code)),
    'Submit the full passing studio-check report with all four widths and aiTells')
}

function criticSchema({ labels, candidates }) {
  const assessment = (candidate) => {
    const flags = candidate.check?.aiTells || []
    const audit = Object.fromEntries(flags.map(({ width, code }) => [
      width + ':' + code,
      obj({
        finding: { enum: ['matches-lead', 'false-positive', 'revise'] },
        evidence: text,
        leadId: text,
      }, ['leadId']),
    ]))
    return obj({
      leagueParity: { enum: ['matches-or-exceeds', 'below-references'] },
      craftVitality: { enum: ['alive', 'dry-or-wireframe'] },
      typographyAndPalette: text,
      compositionAndMotion: text,
      decision: { enum: ['pass', 'revise'] },
      artDirectionFix: { type: 'string', maxLength: 6000 },
      ...(flags.length ? { aiTellAudit: obj(audit) } : {}),
    })
  }
  return obj({
    assessments: {
      type: 'object',
      required: labels,
      additionalProperties: false,
      properties: Object.fromEntries(candidates.map(c => [c.label, assessment(c)])),
    },
    openingPairs: {
      type: 'array',
      minItems: (labels.length * (labels.length - 1)) / 2,
      maxItems: (labels.length * (labels.length - 1)) / 2,
      items: obj({
        a: { enum: labels },
        b: { enum: labels },
        desktop: text,
        phone: text,
        verdict: { enum: ['distinct', 'similar', 'unclear'] },
      }),
    },
    recommended: { enum: labels },
    reason: text,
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

function checkSchema(schema, data, label) {
  const validate = ajv.compile(schema)
  assert(validate(data), `Invalid ${label}: ` + JSON.stringify(validate.errors?.slice(0, 6)))
}

function buildMoodBoardHtml(s, scoutingDir, moodBoard, dest) {
  const dir = path.join(dest, 'portfolio')
  fs.mkdirSync(dir, { recursive: true })
  const byId = new Map(s.field.scouting.map((r) => [r.id, r]))
  const rows = moodBoard.map((m, i) => {
    const ref = byId.get(m.id)
    const imgName = `lead-${i + 1}.png`
    fs.copyFileSync(ref.image, path.join(dir, imgName))
    return { ...m, title: ref.title, url: ref.url, sector: ref.sector, creator: ref.creator, image: imgName }
  })
  write(path.join(dir, 'mood-board.json'), rows)
  const cards = rows
    .map(
      (r) => `<article class="card">
        <a href="${r.image}" target="_blank" rel="noopener"><img src="${r.image}" alt="${escape(r.title)}"></a>
        <div class="meta"><small>${escape(r.sector)} · ${escape(r.creator)}</small>
        <h2><a href="${escape(r.url)}" target="_blank" rel="noopener">${escape(r.title)} ↗</a></h2>
        <p><b>Why this sets the bar:</b> ${escape(r.whyStrong)}</p>
        <p><b>Craft lesson:</b> ${escape(r.craftLesson)}</p>
        <p><b>Avoid:</b> ${escape(r.avoid)}</p></div>
      </article>`,
    )
    .join('')
  const index = path.join(dir, 'index.html')
  fs.writeFileSync(
    index,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Studio v2 Mood &amp; Craft Board</title>
<style>
  *{box-sizing:border-box}body{margin:0;padding:4vw 5vw;background:#111214;color:#f3f2ee;font:16px/1.5 system-ui,-apple-system,sans-serif}
  h1{font:600 clamp(32px,4.5vw,64px)/1.05 system-ui,sans-serif;letter-spacing:-.03em;margin:0 0 12px}
  .sub{color:#a8abb2;max-width:70ch;margin:0 0 28px}
  .sub a{color:#9cc2ff}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:28px}
  .card{background:#191b1f;border:1px solid rgba(255,255,255,.1);border-radius:14px;overflow:hidden}
  .card img{width:100%;aspect-ratio:16/10;object-fit:cover;display:block;background:#0a0b0d}
  .meta{padding:18px 20px}
  .meta small{color:#8f95a0}
  .meta h2{font-size:20px;margin:6px 0 12px}
  .meta a{color:inherit;text-decoration:none}
  .meta p{margin:8px 0;color:#d6d8de;font-size:14.5px}
</style>
<h1>Mood &amp; Craft Board</h1>
<p class="sub">${escape(s.brief)} · <a href="scouting/index.html">Browse all ${s.scoutCounts.total} scouted references →</a></p>
<div class="grid">${cards}</div></html>`,
  )
  s.portfolioIndex = index
  return index
}

function buildSpecHtml(slot, d, dest) {
  const dir = path.join(dest, 'spec')
  fs.mkdirSync(dir, { recursive: true })
  const iterRows = d.iterations
    .map((it, i) => {
      const name = `iter-${i + 1}.png`
      fs.copyFileSync(it.screen, path.join(dir, name))
      return `<article><h3>Round ${it.round}</h3><img src="${name}" alt="Round ${it.round}"><p><b>Self-critique vs references:</b> ${escape(it.critiqueAgainstRefs)}</p><p><b>Upgrade applied:</b> ${escape(it.upgradeApplied)}</p></article>`
    })
    .join('')
  const specRows = Object.entries(d.designSpec)
    .map(([k, v]) => `<div><dt>${escape(k)}</dt><dd>${escape(v)}</dd></div>`)
    .join('')
  const fontRows = d.fontsBundled
    .map((f) => `<li><b>${escape(f.family)}</b> (${escape(f.role)}) — ${escape(f.source)} · verified: ${escape(f.scriptVerified)}</li>`)
    .join('')
  const file = path.join(dir, 'index.html')
  write(path.join(dir, 'spec.json'), { thesis: d.thesis, posture: d.posture, fontsBundled: d.fontsBundled, designSpec: d.designSpec })
  fs.writeFileSync(
    file,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>System Design Spec · ${escape(slot)}</title>
<style>
  *{box-sizing:border-box}body{margin:0 auto;max-width:1280px;overflow-wrap:anywhere;padding:40px 28px;background:#faf9f6;color:#17181a;font:16px/1.55 system-ui,sans-serif}
  h1{font-size:36px;letter-spacing:-.03em;margin:0 0 8px}
  .thesis{font-size:19px;color:#3d4149;max-width:70ch;margin:0 0 28px}
  dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:18px;margin:0 0 36px}
  dl>div{background:#fff;border:1px solid #e3e1da;border-radius:12px;padding:18px}
  dt{font-weight:700;text-transform:uppercase;font-size:12px;letter-spacing:.06em;color:#62666f;margin-bottom:6px}
  dd{margin:0}
  .iters{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:24px}
  .iters img{width:100%;border-radius:10px;border:1px solid #ddd;display:block;margin:10px 0}
</style>
<h1>System Design Spec — ${escape(d.posture)}</h1>
<p class="thesis">${escape(d.thesis)}</p>
<h2>Bundled Webfonts</h2><ul>${fontRows}</ul>
<h2>8 System Decisions</h2><dl>${specRows}</dl>
<h2>Visual Self-Iteration Loop</h2><div class="iters">${iterRows}</div></html>`,
  )
  return file
}

function buildLeagueBoard(root, s) {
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
  const labels = []
  const map = {}
  const slots = Array.from({ length: s.directions }, (_, i) => 'studio-' + (i + 1))
  const cands = slots.map((slot, i) => {
    const label = String.fromCharCode(65 + i)
    labels.push(label)
    map[label] = slot
    const c = s.concepts[slot]
    const desk = `${label}-desktop.png`
    const mob = `${label}-mobile.png`
    const sec = `${label}-secondary.png`
    fs.copyFileSync(c.screen, path.join(dir, desk))
    fs.copyFileSync(c.mobile, path.join(dir, mob))
    fs.copyFileSync(c.secondary, path.join(dir, sec))
    return { label, slot, posture: c.posture, thesis: c.thesis, desk, mob, sec, designSpec: c.designSpec, check: c.engineeringReport }
  })
  const refHtml = refs
    .map((r) => `<figure><img src="${r.img}" alt="${escape(r.title)}"><figcaption><b>${escape(r.title)}</b> — ${escape(r.whyStrong)}</figcaption></figure>`)
    .join('')
  const candHtml = cands
    .map(
      (c) => `<section class="cand">
        <h2>Candidate ${c.label} — ${escape(c.posture)}</h2>
        <p>${escape(c.thesis)}</p>
        <div class="shots"><img src="${c.desk}" alt="${c.label} desktop"><img class="mob" src="${c.mob}" alt="${c.label} mobile"><img src="${c.sec}" alt="${c.label} secondary"></div>
      </section>`,
    )
    .join('')
  const html = path.join(dir, 'index.html')
  fs.writeFileSync(
    html,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Visual League Comparison Board</title>
<style>
  *{box-sizing:border-box}body{margin:0;padding:28px;background:#0e0f12;color:#f4f4f2;font:15px/1.5 system-ui,sans-serif}
  h1{margin:0 0 18px}
  .layout{display:grid;grid-template-columns:1fr 1.35fr;gap:28px;align-items:start}
  .refs figure{margin:0 0 20px;background:#181a1f;padding:12px;border-radius:10px}
  .refs img{width:100%;display:block;border-radius:6px;margin-bottom:8px}
  .cand{background:#181a1f;padding:18px;border-radius:12px;margin-bottom:24px}
  .shots{display:grid;grid-template-columns:2fr 1fr;gap:12px}
  .shots img{width:100%;border-radius:8px;display:block}
  .shots img:last-child{grid-column:1/-1}
</style>
<h1>Side-by-Side Visual League Review</h1>
<div class="layout"><div class="refs"><h2>Top Scouted References (Benchmark Bar)</h2>${refHtml}</div><div><h2>Our Live Candidates</h2>${candHtml}</div></div></html>`,
  )
  s.ballot = { labels, map, leagueBoard: html, candidates: cands }
  return s.ballot
}

function packet(root, id, s, base) {
  const role = id.split('-')[0]
  const readGuide = (rel) => fs.readFileSync(path.join(base, rel), 'utf8')
  const tools = { directory: base }

  if (role === 'discover') {
    return {
      version: 2,
      id,
      role,
      tools,
      schema: discoverSchema(s.directions),
      instructions:
        readGuide('agents/discover.md') +
        '\n\n## Studio v2 Mode (Design Postures + Mandatory Experimental Bet)\n' +
        'Read `skills/aesthetic-studio/foundations/design-postures.md`. Define `realViews`, `coreFlows`, and exactly ' +
        s.directions +
        ' polar `postures` from distinct archetypes. Mark at least ONE posture with `experimental: true` so the studio always pushes into fresh contemporary territory instead of playing it safe.',
      data: { brief: s.brief, scope: s.scope, directions: s.directions },
    }
  }

  if (role === 'research') {
    return {
      version: 2,
      id,
      role,
      tools,
      schema: researchSchema(s.directions),
      instructions:
        readGuide('agents/research.md') +
        '\n\n## Studio v2 Visual Scouting (Zero GOV.UK / Docs Contamination)\n' +
        'Gather >= 20 contemporary references across direct, adjacent, and social channels (Godly, Curated.design, Layers, Cosmos, X, Behance, Fonts In Use). NEVER include gov.uk, USWDS, MDN, W3C, or Clipboard.js in visual scouting — accessibility mechanics are enforced automatically by `studio-check`. Curate 3–6 strongest references into `moodBoard` (this sets the visual league bar), propose >= 2 expressive open-source `fontCandidates` (check script/Cyrillic via `forge.js font-search`), and assign distinct `leadIds` to each direction.',
      data: { brief: s.brief, discovery: s.discovery, directions: s.directions },
    }
  }

  if (role === 'studio') {
    const idx = Number(id.split('-')[1]) - 1
    const posture = s.discovery.postures[idx]
    const dirBrief = s.field.directions[idx]
    const byId = new Map(s.field.scouting.map((r) => [r.id, r]))
    const leads = dirBrief.leadIds.map((lid) => byId.get(lid)).filter(Boolean)
    const moodRefs = s.field.moodBoard.map((m) => ({ ...m, image: byId.get(m.id)?.image, title: byId.get(m.id)?.title, url: byId.get(m.id)?.url }))
    const correction = s.rework?.[id]?.fix || null
    return {
      version: 2,
      id,
      role,
      tools,
      schema: studioSchema(),
      instructions: readGuide('agents/studio.md'),
      data: {
        brief: s.brief,
        realViews: s.discovery.realViews,
        coreFlows: s.discovery.coreFlows,
        journeys: s.discovery.journeys,
        posture,
        direction: dirBrief,
        assignedLeads: leads,
        moodBoard: moodRefs,
        fontCandidates: s.field.fontCandidates,
        ...(correction ? {
          criticRevisionRequired: correction,
          previousPrototype: s.concepts[id].prototypeDir,
          previousScreen: s.concepts[id].screen,
        } : {}),
      },
    }
  }

  if (role === 'critic') {
    const b = s.ballot || buildLeagueBoard(root, s)
    return {
      version: 2,
      id,
      role,
      tools,
      schema: criticSchema(b),
      instructions: readGuide('agents/league-critic.md'),
      data: {
        brief: s.brief,
        leagueBoard: b.leagueBoard,
        moodBoard: s.field.moodBoard,
        candidates: b.candidates.map((c) => ({
          label: c.label,
          visualLeads: s.field.directions[Number(c.slot.split('-')[1]) - 1].leadIds.map(id => {
            const { title, image } = s.field.scouting.find(r => r.id === id)
            return { id, title, image }
          }),
          posture: c.posture,
          thesis: c.thesis,
          screen: path.join(path.dirname(b.leagueBoard), c.desk),
          mobile: path.join(path.dirname(b.leagueBoard), c.mob),
          secondary: path.join(path.dirname(b.leagueBoard), c.sec),
          designSpec: c.designSpec,
          engineeringDiagnostics: {
            webfontCheck: c.check?.webfontCheck,
            motionCheck: c.check?.motionCheck,
            surfaceCheck: c.check?.surfaceCheck,
            aiTells: c.check?.aiTells || [],
            advisoryIssues: c.check?.advisoryIssues || [],
          },
        })),
      },
    }
  }

  if (role === 'build') {
    return {
      version: 2,
      id,
      role,
      tools,
      schema: buildSchema(),
      instructions:
        readGuide('agents/build.md') +
        '\n\n## Studio v2 Production Build\nCarry forward 100% of the winning prototype (bundled webfonts, tonal surface ladder, custom SVG/Canvas/motion, tactile controls, all realViews and persistence). Run `node "$FORGE" studio-check <buildDir> <entry>` and save the passing JSON report as `engineeringCheck`.',
      data: {
        brief: s.brief,
        discovery: s.discovery,
        selected: s.selected,
      },
    }
  }

  if (role === 'art' || role === 'technical') {
    return {
      version: 2,
      id,
      role,
      tools,
      schema: reviewSchema(),
      instructions: readGuide(role === 'art' ? 'agents/art.md' : 'agents/technical.md'),
      data: {
        brief: s.brief,
        selected: s.selected,
        build: s.build,
      },
    }
  }

  throw Error('Unknown Studio v2 role: ' + id)
}

function accept(s, role, id, d, source, dest, actor, root, archive, helpers) {
  const { next, choose } = helpers

  if (role === 'discover') {
    checkSchema(discoverSchema(s.directions), d, 'discover')
    const names = new Set(d.postures.map((p) => norm(p.name)))
    const archetypes = new Set(d.postures.map((p) => p.archetype))
    assert(names.size === d.postures.length, 'Give each posture a distinct name')
    assert(archetypes.size === d.postures.length, 'Give each posture a distinct archetype')
    assert(
      d.postures.some((p) => p.experimental === true),
      'Mark at least one posture with experimental: true so the studio explores a bold approach',
    )
    s.discovery = d
    write(path.join(dest, 'PRODUCT_UNDERSTANDING.json'), d)
    return next(s, 'research')
  }

  if (role === 'research') {
    checkSchema(researchSchema(s.directions), d, 'research')
    const stats = scouting.check(d.scouting, source)
    s.scoutCounts = stats
    const byId = new Map(d.scouting.map((r) => [r.id, r]))
    const moodIds = new Set()
    for (const m of d.moodBoard) {
      assert(byId.has(m.id) && !moodIds.has(m.id), 'Cite distinct scouted IDs in moodBoard: ' + m.id)
      moodIds.add(m.id)
    }
    for (const dir of d.directions) {
      assert(dir.leadIds.every((lid) => byId.has(lid)), 'Cite registered scouted IDs in direction.leadIds')
    }
    assert(
      d.directions[0].leadIds[0] !== d.directions[1].leadIds[0],
      'Assign different primary visual leads to the first two directions',
    )
    const scoutingDir = path.join(dest, 'portfolio', 'scouting')
    d.scouting = scouting.save(d.scouting, source, scoutingDir, stats).map((r) => ({
      ...r,
      image: path.join(scoutingDir, r.image),
    }))
    s.field = d
    buildMoodBoardHtml(s, scoutingDir, d.moodBoard, dest)
    write(path.join(dest, 'DOMAIN_INTELLIGENCE.json'), d)
    const targets = Array.from({ length: s.directions }, (_, i) => 'studio-' + (i + 1))
    return next(s, 'studio', targets)
  }

  if (role === 'studio') {
    checkSchema(studioSchema(), d, 'studio')
    const protoSrc = inside(source, d.prototypeDir)
    const dirPrefix = d.prototypeDir.replace(/\/+$/, '') + '/'
    const relEntry = d.entry.startsWith(dirPrefix) ? d.entry.slice(dirPrefix.length) : d.entry
    inside(protoSrc, relEntry)
    d = { ...d, entry: relEntry }
    const protoDest = path.join(dest, 'prototype')
    const protoManifest = snapshot(protoSrc, protoDest)
    const protoDigest = hash(JSON.stringify(protoManifest))
    if (s.rework?.[id]?.digest) {
      assert(protoDigest !== s.rework[id].digest, 'Revise the prototype files after critic feedback')
    }

    const checkFile = inside(source, d.engineeringCheck)
    const checkReport = read(checkFile)
    validateReport(checkReport)

    const screen = archive(d.screen, 'screen.png', true)
    const mobile = archive(d.mobile, 'mobile.png', true)
    const secondary = archive(d.secondary, 'secondary.png', true)
    const mPng = png(mobile)
    assert(mPng.width < mPng.height, 'Submit a portrait phone screenshot for mobile')
    assert(
      hash(png(screen).data) !== hash(png(secondary).data),
      'secondary.png must show a visibly changed interactive state',
    )

    const archivedIters = d.iterations.map((it, i) => ({
      ...it,
      screen: archive(it.screen, `iter-${i + 1}.png`, true),
    }))
    assert(
      hash(png(archivedIters[0].screen).data) !== hash(png(archivedIters.at(-1).screen).data),
      'Visual self-iteration loop must visibly evolve the design between Round 1 and the final round',
    )

    const specValues = Object.values(d.designSpec).map(norm)
    assert(new Set(specValues).size === specValues.length, 'Write distinct system decisions across all 8 designSpec fields')

    const specFile = buildSpecHtml(id, { ...d, iterations: archivedIters }, dest)
    s.concepts[id] = {
      ...d,
      prototypeDir: protoDest,
      prototypeDigest: protoDigest,
      screen,
      mobile,
      secondary,
      iterations: archivedIters,
      engineeringReport: checkReport,
      specFile,
    }
    write(path.join(dest, 'STUDIO_DESIGN.json'), s.concepts[id])

    if (!s.pending.length) {
      buildLeagueBoard(root, s)
      return next(s, 'critic')
    }
    return
  }

  if (role === 'critic') {
    const b = s.ballot
    assert(b, 'Missing Visual League Board')
    checkSchema(criticSchema(b), d, 'critic')
    const collisions = scouting.contrasts(b.labels, d.openingPairs)
    const failedSlots = new Set()
    for (const label of b.labels) {
      const a = d.assessments[label]
      for (const audit of Object.values(a.aiTellAudit || {})) {
        if (audit.finding === 'revise')
          assert(a.decision === 'revise', `Candidate ${label} has an unresolved AI tell and must be revised`)
        if (audit.finding === 'matches-lead') {
          const direction = s.field.directions[Number(b.map[label].split('-')[1]) - 1]
          assert(direction.leadIds.includes(audit.leadId),
            `Candidate ${label} must cite an assigned visual lead ID`)
        }
      }
      if (a.leagueParity === 'below-references' || a.craftVitality === 'dry-or-wireframe') {
        assert(
          a.decision === 'revise',
          `Candidate ${label} failed leagueParity or craftVitality and must be marked decision: "revise"`,
        )
      }
      if (a.decision === 'revise') {
        assert(a.artDirectionFix.trim(), `Provide concrete artDirectionFix for Candidate ${label}`)
        failedSlots.add(b.map[label])
      }
    }
    for (const col of collisions) {
      failedSlots.add(b.map[col.b])
    }
    s.criticReview = d
    write(path.join(dest, 'LEAGUE_CRITIC.json'), d)

    if (failedSlots.size > 0) {
      if (s.round >= s.rounds) {
        s.stage = 'blocked'
        s.pending = []
        s.blockers = [...failedSlots].map((slot) => `${slot}: visual league revision budget exhausted`)
        return
      }
      s.round++
      s.rework ??= {}
      const targets = [...failedSlots]
      for (const slot of targets) {
        const label = Object.entries(b.map).find(([, v]) => v === slot)?.[0]
        const fix = d.assessments[label]?.artDirectionFix || collisions.map((c) => c.critique).join(' ')
        s.rework[slot] = { digest: s.concepts[slot].prototypeDigest, fix }
      }
      return next(s, 'studio', targets)
    }

    // All candidates passed Visual League Parity & Craft Vitality!
    const compDir = path.join(dest, 'comparison')
    fs.mkdirSync(compDir, { recursive: true })
    const options = b.labels.map((label) => {
      const slot = b.map[label]
      const c = s.concepts[slot]
      const desk = path.join(compDir, `${label}-desktop.png`)
      const mob = path.join(compDir, `${label}-mobile.png`)
      fs.copyFileSync(c.screen, desk)
      fs.copyFileSync(c.mobile, mob)
      return {
        label,
        slot,
        posture: c.posture,
        thesis: c.thesis,
        desktop: desk,
        mobile: mob,
        secondary: c.secondary,
        liveHtml: path.join(c.prototypeDir, c.entry),
        spec: c.specFile,
      }
    })
    const compIndex = path.join(compDir, 'index.html')
    fs.writeFileSync(compIndex, require('./studio-comparison')(compDir, options, s.brief))
    s.comparison = { index: compIndex, options }

    if (s.manual) {
      return next(s, 'choice', ['select'])
    }
    return choose(s, b.map[d.recommended])
  }

  if (role === 'build') {
    checkSchema(buildSchema(), d, 'build')
    const srcDir = inside(source, d.source)
    inside(srcDir, d.entry)
    const buildDir = path.join(dest, 'product')
    snapshot(srcDir, buildDir)
    const checkReport = read(inside(source, d.engineeringCheck))
    validateReport(checkReport)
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
        proofs: { screen: s.build.screen, mobile: s.build.mobile, secondary: s.build.secondary },
        specFile: s.selected.specFile,
      }
      s.stage = 'complete'
      s.pending = []
    }
    return
  }

  throw Error('Unknown Studio v2 submission role: ' + id)
}

function exportBoards(s, dest) {
  assert(s.stage === 'design-ready' && s.scope === 'design', 'Only reviewed designs can be exported')
  const selected = s.selected
  fs.mkdirSync(dest, { recursive: true })
  const copy = (src, name) => fs.copyFileSync(src, path.join(dest, name), fs.constants.COPYFILE_EXCL)
  for (const key of ['screen', 'mobile', 'secondary']) if (selected[key]) copy(selected[key], key + '.png')
  snapshot(selected.prototypeDir, path.join(dest, 'prototype'))
  write(path.join(dest, 'system.json'), {
    protocol: 'appforge/studio-v2',
    posture: selected.posture,
    thesis: selected.thesis,
    entry: path.join('prototype', selected.entry),
    fontsBundled: selected.fontsBundled,
    designSpec: selected.designSpec,
    criticReview: s.criticReview,
  })
  return { stage: s.stage, folder: path.resolve(dest), implementation: false }
}

module.exports = {
  ARCHETYPES,
  packet,
  accept,
  exportBoards,
  buildLeagueBoard,
}
