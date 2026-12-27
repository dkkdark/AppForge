const fs = require('node:fs')
const path = require('node:path')
const { assert, inside, png, hash } = require('./files')

// Applied only to fresh runs. Explicit mode resolves ambiguous briefs such as game stores.
function route(brief, opts = {}) {
  const product =
    /(?:^|[^\p{L}])(?:game|игр[ау]|videogame|platformer|платформер|рогалик|roguelike)(?!\p{L})/iu
  const adjacent =
    /(?:сайт|магазин|лендинг|каталог|store|website|landing page|wiki|вики|трекер|tracker|blog|блог)\b|(?:сайт|магазин|лендинг|каталог|вики|трекер|блог)(?!\p{L})/iu
  assert(
    opts.game === undefined || typeof opts.game === 'boolean',
    'game must be boolean',
  )
  const index = brief.search(product)
  if (
    !(
      opts.game ??
      (index >= 0 &&
        !adjacent.test(brief.slice(0, index)) &&
        !/game (?:store|tracker|blog|website|wiki|catalog|launcher)\b/i.test(
          brief,
        ))
    )
  )
    return
  assert(
    opts.mobile === undefined || typeof opts.mobile === 'boolean',
    'mobile must be boolean',
  )
  const engine =
    opts.engine ||
    brief.match(/\b(?:godot|unity|unreal)\b/i)?.[0] ||
    (/годот/iu.test(brief) ? 'Godot' : null)
  assert(
    !engine ||
      (typeof engine === 'string' && engine.trim() && engine.length < 80),
    'Invalid engine',
  )
  return {
    engine,
    ...(opts.scope !== 'edit' &&
    (opts.dimensions === 3 ||
      /(?:^|[^\p{L}\d])3[ -]?[dд](?!\p{L})|тр[её]хмер|three[- ]dimensional/iu.test(
        brief,
      ))
      ? { scenePreview: 'blender' }
      : {}),
    playtest: true,
    ui: true,
    reading: true,
    previewFirst: true,
    portfolio: true,
    mobile:
      opts.mobile ??
      /мобильн|телефон|смартфон|mobile|android|iphone|\bios\b/iu.test(brief),
  }
}
function discover(game, d) {
  const target = d.targets.find((t) => t.runtime === 'engine')
  assert(
    target,
    'Game requires an engine target. Browser evidence alone cannot verify gameplay.',
  )
  const name = target.capabilities
    .find((s) => /^engine:\s*\S/i.test(s))
    ?.slice(7)
    .trim()
  assert(
    name && !/^(?:webgl\d?|browser|html5?|three(\.js)?|canvas)$/i.test(name),
    'Declare the game engine as engine:Godot or engine:Unity in capabilities',
  )
  assert(
    !game.engine || game.engine.toLowerCase() === name.toLowerCase(),
    'Respect the selected engine',
  )
  if (game.mobile)
    assert(
      target.capabilities.some((s) => /touch|касани/i.test(s)),
      'Require touch on the engine target',
    )
  game.engine = name
}
function channel(source) {
  if (!source.startsWith('https://')) return
  const { hostname: h, pathname: p } = new URL(source)
  if (h === 'store.steampowered.com' && /^\/app\/\d+/.test(p)) return 'steam'
  if (h.endsWith('.itch.io') && p.length > 1) return 'itch'
  if (
    (h === 'apps.apple.com' && /\/id\d+/.test(p)) ||
    (h === 'play.google.com' && p === '/store/apps/details')
  )
    return 'mobile'
}
function canonical(source) {
  const u = new URL(source)
  u.hash = ''
  for (const key of [...u.searchParams.keys()])
    if (/^utm_|^(fbclid|gclid)$/i.test(key)) u.searchParams.delete(key)
  u.searchParams.sort()
  return u.origin + u.pathname.replace(/\/$/, '') + u.search
}
function research(d) {
  const leads = new Set()
  const refs = new Map(d.references.map((r) => [r.id, r]))
  for (const a of d.investigations) {
    if (a.study) {
      const game = new URL(a.study.gameSource)
      const level = new URL(a.study.levelSource)
      const lead = canonical(game)
      assert(
        game.protocol === 'https:' &&
          level.protocol === 'https:' &&
          lead !== canonical(level) &&
          !leads.has(lead),
        'Assign distinct primary game studies and cite a level source',
      )
      leads.add(lead)
    }
    const sources = a.sourceIds.map((k) => refs.get(k))
    const channels = new Set(sources.map((r) => channel(r.source)))
    assert(
      ['steam', 'itch', 'mobile'].every((k) => channels.has(k)),
      'Each game inquiry needs Steam, itch.io and mobile store game captures',
    )
    for (const r of sources.filter((r) => channel(r.source))) {
      const rect = r.region.split(',').map(Number)
      const [x, y, w, h] = rect,
        img = png(r.image)
      assert(
        rect.length === 4 &&
          rect.every(Number.isInteger) &&
          x >= 0 &&
          y >= 0 &&
          w >= 16 &&
          h >= 16 &&
          x + w <= img.width &&
          y + h <= img.height,
        'Locate a game observation in PNG pixels x,y,w,h',
      )
    }
  }
}
function play(d, native) {
  const exp = d.experiments[0],
    p = d.play
  const sources = [p.gameSource, p.levelSource].map(canonical)
  assert(
    new Set(sources).size === 2 &&
      [p.gameSource, p.levelSource].every(
        (v) => v.startsWith('https://') && exp.techniqueSources.includes(v),
      ),
    'Cite game and level sources in the first experiment',
  )
  if (native) {
    const steps = JSON.parse(
      fs.readFileSync(path.join(exp.trial, 'trial.json'), 'utf8'),
    ).steps
    const ix = [p.miss, p.recovery, p.success].map((id) =>
      steps.findIndex((s) => s.id === id),
    )
    assert(
      ix[0] > 0 &&
        ix[0] < ix[1] &&
        ix[1] < ix[2] &&
        new Set(ix.map((i) => steps[i].expect)).size === 3,
      'Demonstrate distinct miss, recovery and success in order',
    )
  }
}
function author(s, id, d) {
  const refs =
    s.field.investigations[+id.split('-')[1] - 1]?.sourceIds ||
    s.field.references.map((v) => v.id)
  const channels = new Set(
    s.field.references
      .filter((r) => refs.includes(r.id) && Object.hasOwn(d.references, r.id))
      .map((r) => channel(r.source)),
  )
  assert(
    ['steam', 'itch', 'mobile'].every((k) => channels.has(k)),
    'Trace all three game channels to specific decisions',
  )
  if (s.game.mobile) {
    const img = png(d.mobile)
    assert(
      img.width >= 320 && img.height > img.width,
      'Draw a legible portrait phone frame',
    )
  }
}
// Quantify the overlay, without prescribing a pixel budget for accessibility.
const screens = ['setup', 'play', 'outcome']
function previewPlan(needs) {
  assert(
    screens.every((id) =>
      needs.some(
        (n) =>
          n.id === id && n.decision === 'include' && n.evidence === 'artifact',
      ),
    ),
    'Plan three original game screens: setup, play, outcome',
  )
}
function preview(d) {
  assert(d.gameArt.playView === 'play', 'Show the game in action in play')
  for (const size of ['desktop', 'mobile']) {
    const frames = screens.map((id) => hash(png(d.contentViews[id][size]).data))
    assert(
      new Set(frames).size === screens.length,
      'Show distinct setup, play and outcome frames at both sizes',
    )
  }
}
function hud(game, d, archive) {
  const art = d.gameArt
  const scene =
    art.playView === 'secondary'
      ? d.secondary
      : d.contentViews[art.playView][game.mobile ? 'mobile' : 'desktop']
  const live = png(scene)
  art.cleanPlay = archive(art.cleanPlay, 'clean-play.png', true)
  const clean = png(art.cleanPlay)
  assert(
    live.width === clean.width && live.height === clean.height,
    'Compare identical play viewports',
  )
  let changed = 0
  for (let i = 0; i < live.data.length; i += 4) {
    if (live.data.readUInt32BE(i) !== clean.data.readUInt32BE(i)) changed++
  }
  assert(
    Boolean(changed) === Boolean(art.hud.length),
    'Show only declared HUD differences on the same game frame',
  )
  d.inspection.play = {
    changedPixels: changed,
    totalPixels: live.width * live.height,
    checkGlyphs: art.visibleLabels.filter((label) =>
      /[·•…➜→←↑↓↗›»]|\.{3}/u.test(label),
    ),
  }
}
function build(game, folder, entry) {
  if (/^godot$/i.test(game.engine)) {
    assert(
      path.basename(entry) === 'project.godot',
      'Deliver the Godot project entry',
    )
    const project = fs.readFileSync(inside(folder, entry), 'utf8')
    assert(/^run\/main_scene\s*=/m.test(project), 'Missing Godot main scene')
  }
  if (/^unity$/i.test(game.engine))
    inside(folder, 'ProjectSettings/ProjectVersion.txt')
}
function proof(game, report, folder) {
  assert(
    report.engine?.toLowerCase() === game.engine.toLowerCase() &&
      report.version?.trim(),
    'Identify the actual engine and version',
  )
  for (const file of [report.runnerLog, report.testSource])
    assert(
      fs.statSync(inside(folder, file)).isFile() &&
        fs.statSync(inside(folder, file)).size,
      'Include engine log and test source',
    )
  if (game.mobile)
    assert(
      report.states.some(
        (v) =>
          v.input === 'touch' &&
          v.assertions?.length &&
          v.width === png(inside(folder, v.file)).width,
      ),
      'Show touch assertions on a real engine frame',
    )
}
function prompt(game, role) {
  if (!game) return ''
  const sections = {
    discover: 'Runtime',
    research: 'Fieldwork before drawing',
    editor: 'Economy of words',
    aesthetic: 'Art before screens',
    identity: 'Art before screens',
    maker: 'Native Godot experiment if applicable',
    author: 'Boards and review',
    critic: 'Boards and review',
    jury: 'Boards and review',
  }
  return (
    (game.scenePreview &&
    [
      'aesthetic',
      'author',
      'identity',
      'research',
      'editor',
      'discover',
    ].includes(role)
      ? '\n3D preview. Follow skills/game-studio/blender.md. Build original editable Blender geometry and procedural materials. Use the blender-preview command for source-backed drawings. Forbid generative image tools and painted backplates. Keep engine work after choice.\n'
      : '') +
    require('./game-ui').guide(game, role) +
    '\nGame assignment. Under tools.directory read skills/game-studio/SKILL.md, focusing on ' +
    (sections[role] || 'After explicit selection') +
    '. Reuse prior reading in this session. ' +
    (game.playtest
      ? (['maker', 'research'].includes(role)
          ? 'Use skills/game-studio/play.md with assigned sources. '
          : 'Use the Frame test section of skills/game-studio/play.md. ') +
        'Game requirements override generic web conventions. '
      : '') +
    (game.previewFirst &&
    [
      'research',
      'editor',
      'aesthetic',
      'identity',
      'author',
      'critic',
      'jury',
    ].includes(role)
      ? 'Before choice use static concept art only. Show setup, play and outcome plus toolkit. No game code, executable experiments, prototype or testing claims. Judge the intended gesture from pictures. For author set gameArt.playView to play. '
      : '') +
    (game.engine || 'Select an installed engine') +
    '. ' +
    (game.mobile ? 'Compose for a phone first. ' : '') +
    (role === 'discover'
      ? 'Declare runtime engine and capabilities engine:NAME plus touch when mobile.'
      : game.structural && ['research','aesthetic','identity','author','jury','critic'].includes(role)
        ? (role==='jury'||role==='critic' ? 'Assess predictability using the anonymous screens alone.' :
          'Use skills/game-studio/visual-portfolio.md. Record categoryDefault and departure before drawing. Use two or three portfolio.sources and trace each major effect once. Keep gameplay channel studies separate.')
      : role === 'research'
        ? 'FIRST read skills/game-studio/visual-portfolio.md. Build a rich Game Visual Portfolio (portfolio/index.html + portfolio/portfolio.png) with >= 10 real visually inspected game/artist/craft inspirations (indie game artist X/Twitter posts via api.fxtwitter.com, ArtStation, GameUI Database, Interface in Game, Lospec, itch.io devlogs, physical craft outside games, PLUS Steam, itch.io, and App Store/Google Play game captures) AND >= 6 tight zoomed game elementCrops (portfolio/elements/*.png from >= 4 sources: character/sprite, world ground, HUD meter, primary control, menu panel, title typography — never uncropped full screenshots!), pixel-sampled hex palette, real game fonts (never raw Arial/Helvetica), and compositionProvenance + elementProvenance tables. Also for EACH investigation include at least one actual game URL from store.steampowered.com/app/, a developer.itch.io game and apps.apple.com or play.google.com. region uses x,y,w,h.'
        : ['aesthetic', 'identity'].includes(role)
          ? 'FIRST read skills/game-studio/visual-portfolio.md and VISUALLY OPEN data.portfolio.elementCrops before drawing! Synthesize a distinct, original, non-AI game visual world grounded in the harvested crops (no generic front-facing big-eyed AI mascot or cloned 3-bar + 3-circle mobile template) while keeping creative freedom wide open.'
          : role === 'author'
            ? 'FIRST read skills/game-studio/visual-portfolio.md and VISUALLY OPEN data.portfolio.elementCrops before drawing! Cite all three game channels in references, ground >= 50% of d.colors in portfolio.sampledColors (with room for 1-2 creative tints/accents), use real loaded/authored game typography (never raw Arial/Helvetica/system-ui), fill compositionProvenance (>= 3 screens from >= 2 sources) and elementProvenance (>= 5 elements from >= 3 sources), and render toolkit.png as a Side-by-Side Visual Transfer board pairing harvested game crops beside your newly authored sprites, HUD, controls, and numerals. Show the core playable decision and its consequence on target devices without falling into AI-slop mobile templates.'
            : ['jury', 'critic'].includes(role)
              ? 'Read skills/game-studio/visual-portfolio.md and VISUALLY compare data.portfolio.elementCrops against each candidate\'s toolkit.png and game screens. Priority #1 is genuine visual taste, non-AI feel, and creative originality: reject cloned mobile templates (e.g., both options sharing centered big-eyed mascot + 3 top bars + 3 circular bottom buttons), raw Arial/Helvetica labels over game art, or generic AI cartoon mascots.'
              : role === 'maker' && /^godot$/i.test(game.engine)
                ? 'Use godot-trial instead of HTML trial. Follow the game skill protocol.'
                : '')
  )
}
module.exports = {
  screens,
  previewPlan,
  preview,
  hud,
  play,
  route,
  discover,
  research,
  author,
  build,
  proof,
  prompt,
  channel,
}
