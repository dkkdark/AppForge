const fs = require('node:fs'),
  path = require('node:path'),
  { randomUUID, randomInt } = require('node:crypto')
const { PNG } = require('pngjs')
const {
  assert,
  inside,
  read,
  write,
  files,
  hash,
  snapshot,
  withImages,
  evidencePng: png,
} = require('./files')
const { checkLive, live } = require('./contracts')
const structural = require('./structural')
const workflow = require('./workflow')
const scouting = require('./scouting')
const screenEvidence = require('./screen-evidence')
const balance=require('./balance')
const coverage = require('./product-scope')
const visual = require('./visual')
const choice = require('./choice')
const studio = require('./studio')
const studioV2 = require('./studio-v2')
const studioV3 = require('./studio-v3')
const editorial = require('./editorial')
const aesthetics = require('./aesthetic')
const transfer = require('./transfer')
const { similarity, signature: features, colors } = require('./signals')
const lab = require('./lab')
const games = require('./games')
const gameUi = require('./game-ui')
const readings = require('./reading-list')
const direction = require('./direction')
const previewFirst = (s) => s.preview === 'quick' || s.game?.previewFirst
const craft = require('./craft')
const isFast = (s) => s.preview === 'fast'
const isStudioV2 = (s) => s.preview === 'studio'
const isStudioV3 = (s) => s.preview === 'staged'
const requiresKit = (s) => isFast(s) && s.craftLoop >= 3 && s.preflight === true
const hasBenchmark = (s) => requiresKit(s) && !!s.benchmark
const documentation =
  '\nWrite project documentation, research and reviews in English. Preserve product localization and original evidence. Build preliminary designs from editable sources (HTML/CSS/Canvas/WebGL/SVG/Blender/design files) rendered cleanly to PNG.\n'
const quality = require('./quality'),
  benchmarks = require('./benchmarks')
const { inspect, scanSource } = require('./inspect')
const surface = require('./surface')
const godot = require('./godot')
const { sample } = require('./atelier')
const base = path.resolve(__dirname, '..')
const judges = ['art', 'technical', 'experience', 'finish']
const distinct = (items) => new Set(items).size === items.length
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const digest = (folder) => hash(JSON.stringify(files(folder)))
const slug = (s) => /^[a-zA-Z0-9_-]+$/.test(s)
const roleOf = (id) => id.split('-')[0]
const ids = (s) => s.discovery.journeys.map((j) => j.id)
function start(root, brief, options = {}, coordinated = false) {
  const game = games.route(brief, options)
  const prescribed = Object.keys(options.lockedRules || {}).length > 0
  const {
    scope = 'product',
    preview = prescribed ? 'quick' : 'staged',
    directions = preview === 'staged' && scope !== 'edit' ? 3 : 2,
    rounds = 2,
    manual = scope === 'product' || (scope === 'design' && (!!game || preview === 'staged')),
    fixedMark = false,
    resources = [],
  } = options
  assert(
    ['staged', 'studio', 'fast', 'quick', 'full'].includes(preview),
    'Use preview staged, studio, fast, quick or full',
  )
  assert(
    !prescribed || !['fast', 'studio', 'staged'].includes(preview),
    'Use preview quick or full with lockedRules',
  )
  assert(typeof manual === 'boolean', 'manual must be a boolean')
  assert(
    ['product', 'edit', 'design'].includes(scope) &&
      Number.isInteger(directions) &&
      directions >= 2 &&
      directions <= 6,
    'Use product, design or edit, and 2–6 authors',
  )
  assert(
    Number.isInteger(rounds) && rounds >= 0 && rounds <= 8 && brief.trim(),
    'Invalid brief or revision budget',
  )
  assert(
    Array.isArray(resources) &&
      resources.every((r) => typeof r.name === 'string' && r.capability),
    'Supply tool names and capabilities only',
  )
  for (const [id, d] of Object.entries(options.lockedRules || {})) {
    assert(
      /^bind-[1-9]\d*$/.test(id),
      'Name each fixed reference assignment bind-N',
    )
    checkLive('bind', d, true, false)
  }
  const expand = options.expand === true
  assert(
    !expand || (scope === 'edit' && !prescribed && !manual),
    'Use expand only to deepen an existing approved product in edit scope',
  )
  if (prescribed)
    assert(
      Array.from({ length: directions }, (_, i) => 'bind-' + (i + 1)).every(
        (k) => Object.hasOwn(options.lockedRules, k),
      ),
      'Provide each explicit assignment or use independent synthesis',
    )
  const stagedMode = scope !== 'edit' && preview === 'staged'
  const brandReferences = stagedMode ? require('./brand-board').references(options.brandReferences) : []
  assert(stagedMode || !options.productMedia, 'Use productMedia in a staged commission')
  const productMedia = require('./material').prepare(options.productMedia)
  const referenceMode = options.referenceMode ?? 'inspiration'
  let markSource
  if (stagedMode) {
    assert(['identity','inspiration','structure'].includes(referenceMode),'Use referenceMode inspiration, identity or structure')
    assert(manual, 'Staged boards require the user to select a direction')
    if (options.markFile) {
      markSource = fs.realpathSync(options.markFile)
      const st = fs.statSync(markSource)
      assert(st.isFile() && st.size > 24 && st.size <= 64 * 1024 * 1024 &&
        /\.(?:svg|ai|eps|pdf|fig|sketch|afdesign|png|jpe?g|webp)$/i.test(markSource),
        'Use the supplied mark file in a supported image or design format')
    }
    assert(options.singleView === undefined || typeof options.singleView === 'boolean', 'singleView must be boolean')
    assert(!options.singleView || !game, 'singleView only applies to a limited public web visit')
    assert(options.screenApproval === undefined || typeof options.screenApproval === 'boolean', 'screenApproval must be boolean')
    if (game && options.dimensions !== undefined) {
      assert([2,3].includes(options.dimensions),'Use dimensions 2 or 3 for a game')
      game.dimensions = options.dimensions
    }
    if (options.levelCount !== undefined) {
      assert(game && Number.isSafeInteger(options.levelCount) && options.levelCount > 0, 'Use a positive levelCount for a game')
      game.levelCount = options.levelCount
    }
  }
  fs.mkdirSync(root)
  const fast = scope !== 'edit' && preview === 'fast'
  const studioMode = scope !== 'edit' && preview === 'studio'
  if (game && !fast && !studioMode && !stagedMode && scope !== 'edit') game.structural = true
  const s = {
    protocol: stagedMode ? 'appforge/3' : studioMode ? 'appforge/2' : 'appforge/1',
    ...(stagedMode ? {
      scouting: true, studioV3: true, brandFirst: true, referenceStyle: true,
      distinctBoards: true, distinctMotifs: true, referenceMode, brandReferences,
      ...(options.singleView ? { singleView: true } : {}),
      artDirection: 6, screenApproval: options.screenApproval === true,
    } : studioMode ? { scouting: true, studioV2: true } : coordinated && !game && (scope!=='edit'||expand) ? {scouting:true,trace:true} : {}),
    owner: 'invoking session',
    studio: true,
    ...(scope !== 'edit' ? { preview } : {editingReview: true}),
    editablePreviews: scope !== 'edit',
    editorial: fast || studioMode || stagedMode ? false : scope !== 'edit' || expand,
    ...(expand ? { expand: true } : {}),
    ...(!fast && !studioMode && !stagedMode && !prescribed && (scope !== 'edit' || expand)
      ? { standard: game ? 'game' : 'web' }
      : {}),
    visual: !fast && !studioMode && !stagedMode && !prescribed && scope !== 'edit',
    identities: {},
    bindings: {},
    ...(!fast && !studioMode && !stagedMode && !prescribed ? { atlases: {} } : {}),
    ...(fast ? {
      refinements: {}, preChoiceRetries: 0, craftLoop: 3,
      decisionMap: true, preflight: true, balanced: true,
      benchmark: { inspect: {}, compare: {} },
      ...(!game ? { wholeProduct: true, measuredSystem: true } : {}),
    } : {}),
    lockedRules: options.lockedRules || {},
    fixedMark: fixedMark === true || Boolean(markSource),
    brief,
    game,
    scope,
    directions,
    rounds,
    resources,
    manual,
    stage: 'discover',
    pending: ['discover'],
    round: 0,
    log: [],
    concepts: {},
    reviews: {},
    history: [],
    makers: {},
  }
  if (markSource || brandReferences.length || productMedia.length) {
    // Chat attachments may move between the presentation and a later revision.
    // Keep an ordered private copy, never a dependency on the Downloads folder.
    const folder = path.join(fs.realpathSync(root), 'supplied')
    fs.mkdirSync(folder)
    const capture = (source, name) => {
      const file = path.join(folder, name + path.extname(source))
      fs.copyFileSync(source, file, fs.constants.COPYFILE_EXCL)
      return file
    }
    if (markSource) {
      const file = capture(markSource, 'mark')
      s.brandMark = { file, digest: hash(fs.readFileSync(file)) }
    }
    if (brandReferences.length)
      s.brandReferences = brandReferences.map((file, i) => capture(file, 'reference-' + (i + 1)))
    if (productMedia.length)
      s.productMedia = productMedia.map((row) => {
        const file = capture(row.file, row.id)
        return { ...row, file, digest: hash(fs.readFileSync(file)) }
      })
    s.suppliedDigest = digest(folder)
  }
  if (coordinated) workflow.initialize(root,s)
  write(path.join(root, 'session.json'), s)
  return status(s)
}
function load(root) {
  const s = read(path.join(root, 'session.json'))
  assert(['appforge/1', 'appforge/2', 'appforge/3'].includes(s.protocol), 'Unsupported run')
  workflow.check(root,s)
  if (s.suppliedDigest)
    assert(digest(inside(root, 'supplied')) === s.suppliedDigest, 'Supplied design materials changed')
  let prev = ''
  for (const e of s.log) {
    assert(
      e.previous === prev && digest(inside(root, e.dir)) === e.digest,
      'Evidence changed: ' + e.dir,
    )
    prev = hash(JSON.stringify(e))
  }
  assert((s.head || '') === prev, 'Incomplete journal')
  if (isFast(s) && ['jury', 'compare'].includes(s.stage)) restoreFastBallot(s)
  return s
}
function status(s) {
  const round = s.artDirection &&
    (['brand', 'curator', 'choice-kit'].includes(s.stage) || s.blockedOn === 'brand')
      ? s.brandRound || 0 : s.round
  const showDecisions =
    ['choice', 'design-ready', 'complete'].includes(s.stage) ||
    (s.expand && s.stage === 'plan')
  return {
    ...(s.workflow ? {portfolio:s.portfolioIndex,scouting:s.scoutCounts,assigned:Object.keys(s.workflow.assignments).filter(id=>s.workflow.assignments[id].actor)} : {}),
    stage: s.stage,
    pending: s.pending,
    round,
    best: s.best?.source,
    blockers: s.blockers,
    ...(s.blockedOn ? {
      blockedOn: s.blockedOn,
      retry: 'retry RUN "what changed"' + (s.blockedOn === 'release' ? ' [--rebuild]' : ''),
    } : {}),
    remaining: s.rounds - round,
    ...(s.craftLoop ? { designRepairs: s.preChoiceRetries,
      designRepairsLeft: s.rounds - s.preChoiceRetries } : {}),
    ...(s.standard && s.editor?.transfers && showDecisions
      ? { improvements: benchmarks.summary(s) }
      : {}),
    ...(isFast(s) && s.field?.inferredImprovement && showDecisions
      ? { inferredImprovement: s.field.inferredImprovement }
      : {}),
    ...(s.editor?.releasePlan && showDecisions
      ? { releasePlan: s.editor.releasePlan }
      : {}),
    ...(isStudioV2(s) && s.comparison && showDecisions
      ? { comparison: s.comparison }
      : {}),
    ...(s.artDirection && s.productMap ? { productMap: s.productMap } : {}),
    ...(s.artDirection && s.build?.coverage && ['review','complete'].includes(s.stage)
      ? { coverage: s.build.coverage.index } : {}),
    ...(s.brandFirst && s.brandComparison && (s.artDirection ? s.stage === 'choice-kit' : !['brand', 'curator'].includes(s.stage))
      ? { brandComparison: s.brandComparison } : {}),
    ...(s.brandFirst && s.portfolioIndex ? { portfolioIndex: s.portfolioIndex } : {}),
    ...(isStudioV3(s) && s.kitComparison && ['choice-kit', 'compose', 'critic', 'choice-screen', 'design-ready', 'build', 'review', 'complete'].includes(s.stage)
      ? { kitComparison: s.kitComparison }
      : {}),
    ...(isStudioV3(s) && s.screenComparison && (s.artDirection ? s.stage === 'choice-screen' : ['choice-screen', 'design-ready', 'build', 'review', 'complete'].includes(s.stage))
      ? { screenComparison: s.screenComparison }
      : {}),
    ...(isStudioV3(s) && !s.artDirection && s.figmaPlan && (['choice-kit', 'choice-screen'].includes(s.stage) || (s.brandFirst && s.stage === 'compose' && s.figmaPlan.stage === 'kit'))
      ? { figmaPlan: s.figmaPlan }
      : {}),
    ...(isStudioV3(s) && s.figma ? { figma: s.figma } : {}),
    ...(isStudioV2(s) || isStudioV3(s) ? {} : choice.display(s)),
  }
}
function next(s, stage, tasks = [stage]) {
  s.stage = stage
  s.pending = tasks
}
function pack(root,folder) {
  const lock=path.join(root,'.writing')
  fs.mkdirSync(lock)
  try {return packPending(root,folder)} finally {fs.rmdirSync(lock)}
}
function packPending(root, folder) {
  const s = load(root)
  assert(s.pending.length && !['choice', 'choice-kit', 'choice-screen'].includes(s.stage), 'No active assignments')
  const out = path.resolve(folder)
  assert(
    !out.startsWith(root + path.sep),
    'Keep assignments outside the journal',
  )
  fs.mkdirSync(out)
  const packets = Object.fromEntries(
    s.pending.map((id) => [
      id,
      require('./pack').save(packet(root, id, s), path.join(out, id)),
    ]),
  )
  if(s.workflow){
    workflow.packed(s,out)
    if (s.artDirection) for (const id of s.pending) {
      const prior = workflow.previousAgent(s,id)
      if (prior) packets[id].resumeAgent = prior
    }
    write(path.join(root,'session.json'),s)
  }
  return packets
}
function assign(root,id,actor,reason) {
  const lock=path.join(root,'.writing')
  fs.mkdirSync(lock)
  try {
    const s=load(root)
    const result=workflow.assign(s,id,actor,reason)
    write(path.join(root,'session.json'),s)
    return result
  } finally { fs.rmdirSync(lock) }
}
// Real photographs often arrive after the visual choice. Keep the approved
// study intact and add new, private originals for the next assignment.
function addMedia(root, rows) {
  const lock=path.join(root,'.writing')
  fs.mkdirSync(lock)
  const created=[]
  try {
    const s=load(root)
    assert(s.artDirection>=2 && !['complete','design-ready'].includes(s.stage),
      'Add photographs during an active commission')
    assert(!Object.keys(s.workflow?.assignments || {}).length,
      'Keep issued packets fixed. Add incoming media between assignments')
    const items=require('./material').prepare(rows)
    assert(items.length,'Supply at least one new photograph')
    const folder=path.join(fs.realpathSync(root),'supplied')
    if(!fs.existsSync(folder))fs.mkdirSync(folder)
    s.productMedia ||= []
    const result=[]
    for (const row of items) {
      const id='photo-'+(s.productMedia.length+1)
      const file=path.join(folder,id+path.extname(row.file))
      fs.copyFileSync(row.file,file,fs.constants.COPYFILE_EXCL)
      created.push(file)
      const fingerprint=hash(fs.readFileSync(file))
      assert(!s.productMedia.some(p=>p.digest===fingerprint),'Supply a new photograph with its original permissions')
      s.productMedia.push({...row,id,file,digest:fingerprint})
      result.push(id)
    }
    s.suppliedDigest=digest(folder)
    workflow.syncState(s)
    write(path.join(root,'session.json'),s)
    return {added:result,stage:s.stage}
  } catch(error) {
    for(const file of created)fs.rmSync(file,{force:true})
    throw error
  } finally {fs.rmdirSync(lock)}
}
const archetypeBlueprints = {
  'monumental-poster':
    'Use the lettering itself as the main spatial structure. Interleave content and the first action with it. Avoid a separate branding strip.',
  'direct-catalog-shelf':
    'Open inside the live task. Put an actionable choice, form, or collection first. Let the content determine how many items and columns belong here.',
  'centered-stage':
    'Organize interaction around one central object. Use its own features for controls. Make it usable on a phone without adding a conventional header or hero.',
  'full-bleed-immersion':
    'Fill the opening view with a scene. Position the action and typography in its natural negative space. Compose an independent portrait crop.',
  'chromatic-blocks':
    'Use edge-to-edge fields whose size and meaning change with the task. Avoid the conventional copy-and-image split and spanning navbar.',
  'architectural-grid':
    'Let task priorities determine unequal spans and shared alignments. Vary density and reading order across breakpoints. Avoid a collection of identical panels.',
  'multi-pane-workstation':
    'Arrange interdependent work areas around the primary task. Let a change in one area visibly update the others. Choose a domain-specific graphic as the working surface and reflow controls into focused mobile views.',
  'spatial-inspector-canvas':
    'Make a manipulable scene the primary workspace. Anchor controls to selected objects, reveal details on demand and preserve spatial context across modes and phone layouts.',
}
// Ballot labels are randomized on every redraw. The slot-keyed rework
// record retains the original correction even in older saved sessions.
function anonymousPriorDefects(s) {
  const defects = {}
  for (const [label, slotId] of Object.entries(s.ballot)) {
    const correction = s.rework?.[slotId]?.correction
    if (typeof correction === 'string' && correction.trim())
      defects[label] = correction
  }
  return defects
}
// The kit receipt is part of the immutable submission. Read the original
// captures by registered ID, never by a reviewer- or director-supplied path.
function reviewEvidence(root, s, slot, phase) {
  const kit = s.kits[slot]
  const id = slot.replace('author-', 'kit-')
  const entry = s.log.findLast((e) => e.id === id)
  assert(
    entry && same(kit, read(path.join(root, entry.dir, 'KIT.json'))),
    'Changed kit or prompt before review',
  )
  const order = read(inside(kit.dir, 'order.json'))
  const used = new Set(order.components.flatMap((c) => c.sources))
  const { rules } = require('./decisions').draft(kit.dir, kit.kind)
  for (const rule of rules) for (const source of rule.sources) used.add(source)
  const research = s.log.findLast((e) => e.role === 'research')
  const field = read(path.join(root, research.dir, 'DOMAIN_INTELLIGENCE.json'))
  const evidence = field.evidence.filter((row) => used.has(row.id))
  assert(
    evidence.length === used.size,
    'Missing registered evidence for review',
  )
  const context = {
    kit,
    order,
    evidence,
    portfolio: { sources: field.portfolio.sources },
  }
  if (phase !== 'inspect') {
    const inspection = s.benchmark.inspect[slot]
    const review = s.log.findLast(
      (e) => e.id === slot.replace('author-', 'inspect-'),
    )
    assert(
      inspection?.accepted &&
        inspection.digest === kit.digest &&
        review &&
        same(inspection, read(path.join(root, review.dir, 'BENCHMARK.json'))),
      'Missing inspection of current kit',
    )
    context.baseline = inspection.report
  }
  if (phase === 'compare') {
    const author = s.log.findLast((e) => e.id === slot)
    const c = read(path.join(root, author.dir, 'result.json'))
    context.views = {
      ...c.productViews,
      screen: c.screen,
      mobile: c.mobile,
      ...(s.game
        ? { setup: c.setup, outcome: c.outcome, cleanPlay: c.cleanPlay }
        : { secondary: c.secondary }),
    }
    context.editable = c.editable
    for (const [view, file] of Object.entries(context.views))
      assert(
        file === (s.concepts[slot].productViews?.[view] ?? s.concepts[slot][view]),
        'Changed rendering before comparison',
      )
  }
  return context
}
function fastPacket(root, id, s) {
  const role = roleOf(id)
  const concept =
    role === 'jury' &&
    Object.values(s.ballot).every((v) => v.startsWith('author-'))
  const schema = live(role, true, concept, false, null, editorial.spec(s))
  const context = { brief: s.brief, scope: s.scope, product: s.discovery }
  if (s.game) context.game = s.game
  // Keep the common brief, but never leak another designer's direction to an author or jury.
  if (s.discovery && role !== 'research') {
    context.product = { ...s.discovery }
    delete context.product.worldSeeds
  }
  if (role === 'discover') {
    context.directions = s.directions
    context.tools = s.resources
  } else if (role === 'research') {
    context.directions = s.directions
    context.tools = s.resources
  } else if (role === 'inspect' || role === 'compare') {
    const slot = id.replace(role, 'author')
    Object.assign(context, reviewEvidence(root, s, slot, role))
  } else if (role === 'kit' || role === 'author') {
    const index = Number(id.split('-')[1]) - 1
    const slot = id.replace(/^kit-/, 'author-')
    context.worldSeed = requiresKit(s)
      ? s.discovery.worldSeeds[index]
      : s.discovery.worldSeeds[index % s.discovery.worldSeeds.length]
    if (!(s.craftLoop >= 3)) {
      context.layoutBlueprint = archetypeBlueprints[context.worldSeed.compositionArchetype] || ''
    }
    context.inquiry = requiresKit(s)
      ? s.field.investigations[index]
      : s.inquiry || s.field.investigations[index % s.field.investigations.length]
    context.categoryDefault = s.field.categoryDefault
    context.inferredImprovement = s.field.inferredImprovement
    context.editorial = s.discovery.editorial
    if (s.craftLoop >= 3) context.restrainedDefault = s.field.restrainedDefault
    else if (s.craftLoop >= 2) context.departure = s.field.departure
    else context.references = s.field.references
    if (s.rework?.[slot]) context.revision = s.rework[slot]
    if (requiresKit(s)) {
      // The curator's comparison files can describe competing assignments.
      context.portfolio = { sources: s.field.portfolio.sources }
      context.evidence = s.field.evidence
      if (role === 'author') {
        context.kit = s.kits[slot]
        if (hasBenchmark(s)) {
          const { baseline } = reviewEvidence(root, s, slot, role)
          context.standards = baseline.rows.map(({ axis, source, standard }) => ({
            axis, source, standard,
          }))
        }
        const cited = read(path.join(context.kit.dir, s.game ? 'decisions.json' : 'sources.json'))
        const ids = new Set((s.game ? cited.sources : cited).map(item => item.id))
        context.evidence = context.evidence.filter(item => ids.has(item.id))
      } else {
        if (context.revision) context.previousKit = s.kits[slot]
      }
    } else if (s.field.portfolio) context.portfolio = s.field.portfolio
    context.tools = s.resources
  } else if (role === 'jury') {
    context.candidates = s.publicViews
    context.sequence = s.game
      ? ['screen (play)', 'toolkit', 'mobile', 'setup', 'outcome', 'cleanPlay']
      : ['screen', 'toolkit', 'mobile', 'secondary']
    context.diagnostics = s.similarity
    context.inspection = s.inspection
    context.categoryDefault = s.field?.categoryDefault
    context.inferredImprovement = s.field?.inferredImprovement
    if (s.field?.portfolio) context.portfolio = s.field.portfolio
    if (s.priorDefects) {
      const defects = anonymousPriorDefects(s)
      if (Object.keys(defects).length) context.priorDefects = defects
      if (s.craftLoop) context.previousViews = Object.fromEntries(
        Object.entries(s.ballot)
          .filter(([,slot]) => s.rework?.[slot]?.previousViews)
          .map(([label,slot]) => [label,s.rework[slot].previousViews]),
      )
    }
  } else if (role === 'build') {
    context.selected = s.selected
    if (requiresKit(s)) context.kit = s.kits[s.selectedId]
    if (s.explicitChoice) context.userChoice = s.explicitChoice
    context.refinements = s.refinements?.[s.selectedId] || []
    context.inferredImprovement = s.field?.inferredImprovement
    context.editorial = s.discovery?.editorial
    if (Object.keys(s.reviews || {}).length) context.reviews = s.reviews
    if (s.candidate?.source) context.previous = s.candidate.source
    context.tools = s.resources
  } else if (role === 'art') {
    if (hasBenchmark(s)) Object.assign(context, reviewEvidence(root, s, s.selectedId, role))
    else if (requiresKit(s)) {
      context.kit = s.kits[s.selectedId]
      context.evidence = s.field.evidence
    }
    context.selected = s.selected
    context.candidate = s.candidate
    if (s.craftLoop && !hasBenchmark(s)) context.portfolio = s.field.portfolio
    context.visual = s.candidate.visual
    context.refinements = s.refinements?.[s.selectedId] || []
  } else if (role === 'technical') {
    context.candidate = s.candidate
    context.inferredImprovement = s.field?.inferredImprovement
    context.editorial = s.discovery?.editorial
  }
  // A reviewer gets only the prompt and product pixels. Toolkit captions,
  // author rationale, source labels and preliminary verdicts bias first read.
  if (s.craftLoop >= 2 && role === 'jury') {
    for (const key of Object.keys(context)) if (key !== 'brief') delete context[key]
    if (s.craftLoop >= 3) context.sharedCase = s.discovery.sharedCase
    context.sequence = s.game ? ['screen (play)','mobile','setup','outcome','cleanPlay'] : ['screen','mobile','secondary']
    if (s.wholeProduct && hasBenchmark(s))
      for (const [i] of s.discovery.appCompleteness.realViews.entries())
        context.sequence.push('destination ' + (i+1), 'destination ' + (i+1) + ' mobile')
    context.candidates = Object.fromEntries(Object.entries(s.publicViews).map(
      ([label, views]) => [label, views.filter((_,index)=>index!==1)]))
  }
  const fastPrompt = s.game
    ? {
        discover:
          '# Game Product Architect (Fast Game Studio)\nFIRST read skills/game-studio/SKILL.md and skills/game-studio/visual-portfolio.md. Define the game purpose, players, journeys, targets (declare runtime "engine" with capability engine:Godot or engine:Unity, plus touch when mobile), and appCompleteness for a real playable v1.0 game.\n' +
          '- Propose at least ' +
          s.directions +
          ' GENUINELY DISTINCT game worlds in worldSeeds with DIFFERENT visual mediums (e.g., rich illustrated/painted stable HUD vs tactile pixel-art/diorama vs engraved vintage studbook/field-plate vs Blender 3D clay/wood miniature), DIFFERENT display typography families, and DIFFERENT spatial HUD architectures — NEVER two options sharing the same font pair or same top-bar layout! Return schema-valid JSON only.',
        research:
          '# Game Visual Portfolio, Zoomed Element Crops & Playfield Researcher\nFIRST read skills/game-studio/visual-portfolio.md and skills/game-studio/SKILL.md. Priority #1 is genuine visual taste, rich real-game UI density, and zero AI-slop!\n' +
          '1. Harvest >= 10 Visually Clean Game & Craft Inspirations (portfolio/index.html + portfolio/portfolio.png): combine real indie game artist/pixel-artist/UI-designer social posts (X/Twitter via api.fxtwitter.com, ArtStation, Dribbble, Lospec, itch.io devlogs), curated game UI archives (gameuidatabase.com, interfaceingame.com, hudsandguis.com), actual shipped gameplay & menu captures (Steam, itch.io, App Store/Google Play — never store banners), AND >= 2 physical/non-game craft sources (illustrated books, engravings, woodblock/risograph, handheld hardware, ceramics).\n' +
          '2. Mandatory Tight Zoomed Game Element Crops (portfolio/elements/*.png — >= 6 distinct crops from >= 4 inspirations!): crop zoomed swatches of real game craft (character/sprite silhouette, world ground & lighting, HUD/trait meters, primary tactile control, menu/choice/pedigree panel, game title type & numerals — NEVER reuse uncropped full screenshots!) with concrete visualDna.\n' +
          '3. Pixel-Sampled Game Palette (4–16 hexes) & Real Loaded Game Fonts (never raw Arial/Georgia/Helvetica). Note distinct typography candidates so competing authors never share one display font. Return schema-valid JSON only.',
        author:
          '# Independent Game Art & UI Designer (Real Playable Density, Visual Taste First, Zero Lazy Slides)\nFIRST read skills/game-studio/visual-portfolio.md and VISUALLY OPEN data.portfolio.elementCrops before drawing!\n' +
          '- Show one consequential decision through setup, screen (play), outcome and mobile. Render the same moment without overlays as cleanPlay. Choose framing and density for this genre. A quiet environment needs a legible action, while management play needs enough information to choose. Never add decorative meters just to fill space.\n' +
          '- Follow the assigned medium and spatial concept. Test distinct silhouettes and state changes without hue. Use original artwork and real localized glyphs.\n' +
          '- SIDE-BY-SIDE VISUAL TRANSFER toolkit.png: pair harvested game elementCrops beside your newly authored sprites/characters, meters, tactile controls (rest/active/disabled), and numerals. Anchor >= 50% of d.colors in portfolio.sampledColors while keeping creative room for 1–2 intentional tints/accents. Supply real editable sources (>= 5000 bytes non-data-URI code/art in editable/). Return schema-valid JSON only.',
        jury:
          '# Independent Blind Game Design Reviewer (Real Game Density, Visual Taste & Zero AI-Slop)\nFIRST read skills/game-studio/visual-portfolio.md and VISUALLY compare data.portfolio.elementCrops against ALL 6 views per candidate (screen [play], toolkit, mobile, setup, outcome, cleanPlay).\n' +
          '- STRICT ANTI-LAZINESS GATE: locate the action, its cue, cost or risk and visible consequence at play scale. Reject unrelated stats, ornamental controls, empty slides posing as play or source detail that survives only in toolkit. Preserve justified quiet space.\n' +
          '- Inspect the actual subject, gesture, camera, mobile sequence, script coverage and stage continuity. Reject cosmetic variants, copied art and formulaic screen structures. Return schema-valid JSON only.',
        build:
          '# Game Engineer\nImplement the selected game faithfully in ' +
          (s.game.engine || 'its declared game engine') +
          ' (e.g. project.godot with real main scene, inputs, camera, art/UI transfer, save/load persistence across launches, pause, and recovery). Verify every journey with real engine proofs (forge.js godot-trial / engine runner) and zero stubs. Return schema-valid JSON only.',
        art:
          '# Game Visual Fidelity & Craft Reviewer\nCompare rendered engine captures in data.visual against data.selected (setup, play, outcome, toolkit). Verify art medium, typography, color relationships, HUD legibility, and character/state craft survived faithfully into the playable build. Return schema-valid JSON only.',
        technical:
          '# Game Production QA & Completeness Reviewer\nVerify that the delivered game project runs cleanly in its target engine with real persistence across relaunch, verified journeys, zero runtime errors/clipping, and full gameplay completeness. Return schema-valid JSON only.',
      }[role]
    : {
    discover:
      '# Product Architect\nDefine the product purpose, users, journeys, surfaces, targets, and appCompleteness for a real, complete v1.0 product. Propose at least ' +
      s.directions +
      ' genuinely distinct creative directions in worldSeeds (free-form, never restricted to preset archetypes or palettes) and compact editorial decisions. Return schema-valid JSON only.',
    research:
      '# Live 10+ Inspiration Portfolio, Zoomed Element Crops & Visual Taste Researcher\nFIRST read skills/aesthetic-studio/playbook.md, research/visual-portfolio.md, style-research.md, product-research.md, and foundations/ (anti-slop.md, composition-and-grids.md, domain-truth-and-copy.md). Priority #1 is genuine visual taste ("насмотренность") and zero AI-slop — never rigid bureaucracy!\n' +
      '1. Harvest >= 10 Visually Clean Inspirations INCLUDING Actual Designer Social Post Images: pull real designer posts on X/Twitter (api.fxtwitter.com into portfolio/social-posts/) plus live galleries (layers.to, cosmos, savee, curated.design, godly, siteinspire, minimal.gallery, fontsinuse, typewolf, navbar.gallery, footer.design) and live domain brands. Visually inspect EVERY screenshot — discard blank/cookie-blocked captures. Write specific, non-boilerplate take and doNotCopy notes.\n' +
      '2. Mandatory Tight Zoomed Element Crops (portfolio/elements/*.png — >= 6 distinct crops!): crop zoomed, crisp visual swatches of real UI elements (header, opener, button, control/filter, row/card, footer) from at least 4 distinct inspirations — NEVER reuse uncropped full-page screenshots! Record element, sourceId, cropImage, and concrete visualDna (geometry, border, fill contrast, spacing, weight seen in pixels).\n' +
      '3. Pixel-Sampled Colors & Real Loaded Web Fonts: sample exact hexes directly from pixels with accurate roles, and pick real Cyrillic/Latin web fonts (Onest, Golos Text, Manrope, Literata, Fraunces, DM Sans, Inter, IBM Plex Sans — never raw Arial/Georgia!).\n' +
      '4. Rich Visual Portfolio Board (portfolio/index.html + portfolio/portfolio.png): render >= 10 inspiration cards, >= 6 zoomed Element Crops with visualDna, visual hex swatch chips, live webfont specimens, verified business photography (portfolio/media/), plus Screen-by-Screen Composition Provenance and Element-by-Element Provenance tables. Return schema-valid JSON only.',
    author:
      '# Independent Studio Designer (Visual Taste First, Creative Synthesis, Zero AI-Slop)\nFIRST read skills/aesthetic-studio/playbook.md and VISUALLY OPEN the zoomed element crops in data.portfolio.elementCrops before writing CSS! Let real visual taste ("насмотренность") guide every element — AND apply genuine creative invention wherever it elevates the product without feeling AI-generated!\n' +
      '- Grounded Visual Transfer + Creative Freedom:\n' +
      '  * Study the zoomed crops (header, opener, button, control, row/card, footer) so your UI elements genuinely absorb real contemporary craft instead of base-model habits.\n' +
      '  * Anchor your core palette in data.portfolio.sampledColors (>= 50% exact sampled hex matches) while keeping creative room to introduce 1–2 intentional domain tints/accents when they strengthen the visual world.\n' +
      '  * Load real web fonts matching d.typography (never raw Arial/Georgia!) and style every form control bespoke (appearance: none checkboxes, hidden number spinners).\n' +
      '  * Render toolkit.png as a Side-by-Side Visual Proof Board pairing harvested element crops beside your newly authored live components so visual inspiration without literal copying is immediately clear.\n' +
      '- Complete Full-Product Live HTML in editable/index.html: build the complete interaction (match data.product.format: a workspace opens on the actual task with genuine tools and alternate states; a publication needs complete editorial content and navigation. Never pad with a hero, decorative chapters, FAQ or footer to hit counts, ZERO "Sample tutor / Saved only on this device" demo disclaimers!).\n' +
      '- Anti-Slop Discipline (foundations/anti-slop.md): avoid default 50/50 split heroes, flat code-drawn cartoon SVG mascots, circular <textPath> stamps, fake live status dots/clocks, bordered icon-on-top card grids, defensive copy, and invented operational micro-trivia — unless a creative move is genuinely fresh, cohesive, and unmistakably non-AI.\n' +
      '- Render toolkit, screen (1440×900), mobile (390×844 in a FRESH Playwright page!), and secondary after document.fonts.ready; visually inspect every PNG. Return schema-valid JSON only.',
    jury:
      '# Independent Design Reviewer (Visual Taste, Creative Originality & Zero AI-Slop)\nFIRST read skills/aesthetic-studio/playbook.md and VISUALLY compare data.portfolio.elementCrops against each candidate\'s toolkit.png, screen.png, mobile.png, and secondary.png.\n' +
      '- Priority #1 — Genuine Visual Taste ("Насмотренность") & Non-AI Feel: reward designs that genuinely absorb craft from the harvested element crops AND bring fresh, human, domain-native creative ideas (like tactile product proofs or bespoke interactive craft) without feeling AI-generated or copying one reference site!\n' +
      '- Reject true AI-slop & laziness: base-model reflex layouts contradicting compositionProvenance, flat cartoon SVG mascots, raw Arial/Georgia fonts, unstyled OS form controls, demo disclaimers ("Sample tutor / Saved only on this device"), incomplete core tasks, or obvious AI clichés (fake live dots/clocks, generic bordered icon-on-top grids, tracked ALL-CAPS eyebrows, hard-shadow sticker buttons used as lazy AI defaults). Return schema-valid JSON only.',
    build:
      '# Product Engineer\nBuild a complete, working v1.0 application that faithfully carries forward data.selected (its visual style, loaded typography, color relationships, spacing, and control craft).\n' +
      '- Implement every coreFlow and realView in data.product.appCompleteness with >= minRealItems realistic items, real client-side persistence across reloads, inline validation, empty/error states, data.refinements, and data.inferredImprovement.\n' +
      '- Keep production code clean (no demo/placeholder disclaimers unless requested, no alert(), no TODO stubs).\n' +
      '- Run forge.js probe at desktop and mobile widths testing >= 3 distinct asserted interactive flows (including persistence across reload) with zero errors, overflow, or clipping. Return schema-valid JSON only.',
    art:
      '# Visual Fidelity & Craft Reviewer\nRead skills/aesthetic-studio/foundations/. Compare live desktop, mobile, structure, and quiet captures in data.visual against data.selected.\n' +
      '- Verify fidelity (selected layout, loaded typography, color relationships, and control craft survived faithfully into live code) and craft cohesion. Accept cleanly when faithful; revise only on real visual regressions. Return schema-valid JSON only.',
    technical:
      '# Production QA & Completeness Reviewer\nVerify that the delivered product is complete and working (productionComplete: true):\n' +
      '- Check probe report digest, zero runtime/overflow/clipping errors, >= 3 distinct tested interactive flows at desktop and mobile widths, real data depth (>= minRealItems), state persistence across reload, keyboard focus & touch usability, error/empty recovery, and verified data.inferredImprovement. Return schema-valid JSON only.',
  }[role]
  return {
    version: 1,
    id,
    role,
    tools: {
      search: ['node', path.join(base, 'forge.js'), 'search', 'YOUR OWN QUERY'],
      references: ['node', path.join(base, 'forge.js'), 'references', 'YOUR OWN QUERY'],
      directory: base,
    },
    instructions:
      (s.balanced && ['research','kit','inspect','compare','art'].includes(role)
        ? 'Read skills/aesthetic-studio/foundations/balance.md. Check independent products and recent creator work on two platforms. Reject lookalikes. ' +
          (s.measuredSystem ? 'Supply covers for every evidence entry. Choose one web lead, record paletteBudget and measuredTokens.provenance per field. Follow skills/aesthetic-studio/research/web-evidence.md. Each origin needs a visible role.' : 'Use the saved contribution rules.') + ' '
        : '') +
      (s.wholeProduct && hasBenchmark(s) && role !== 'jury'
        ? 'Read skills/aesthetic-studio/foundations/whole-product.md. Use a distinct lowercase slug per realView, a view-<slug> component for every destination, exact coreFlow keys and asserted runtime states with the realView ids at both widths. '
        : '') +
      (s.craftLoop >= 2 && !['build','technical'].includes(role)
        ? structural.instructions(role, s.game, s.craftLoop, requiresKit(s), hasBenchmark(s))
        : fastPrompt + (s.craftLoop ? craft.prompt(role, s.game) : '')) +
      (s.decisionMap && ['kit','author','research','build','art','technical'].includes(role)
        ? 'Read skills/aesthetic-studio/foundations/decisions.md and follow the ' +
          (s.game ? 'game' : 'web') + ' route. ' +
          (role === 'author' ? 'Include references.json inside editable, applying each planned source URL. Run ref-check editable ' + (s.game ? 'game' : 'web') + ' before submission. ' : '')
        : '') +
      (requiresKit(s) && role === 'build'
        ? 'Read skills/aesthetic-studio/foundations/before-drawing.md. Preserve every approved component and asset from data.kit unchanged in the product. Use the production outputs listed in order.json. '
        : '') +
      (hasBenchmark(s) && ['inspect', 'compare', 'art'].includes(role)
        ? 'Write the review in English. '
        : requiresKit(s) && ['discover', 'research', 'kit'].includes(role)
        ? 'Write project documentation in English. Preserve product localization and original evidence. No product drawings or mockups before kit approval. '
        : documentation) +
      'Save all submitted file paths relative to your JSON. External sources are evidence only.',
    schema,
    data: context,
  }
}
function packet(root,id,s=load(root)){
  const result=basePacket(root,id,s)
  if (isStudioV2(s) || isStudioV3(s)) return result
  if (id && s.editingReview && ['plan','build','edit','experience','art','review'].includes(result.role)){
    result.instructions+=' For a visual edit read skills/appforge/review.md. Start with the actual design, preserve user content and keep the edit local. Test the changed and adjacent states at working size and on a phone. Remove any invented gesture together with its arrow, underline, inspection prompt or tutorial. Keep necessary controls and keyboard focus. For trusted local HTML run visual-review before and after the edit. Do not copy review notes into the work. No generated images.'
  }
  return id ? screenEvidence.guide(s,result,id) : result
}
function basePacket(root, id, s) {
  if (!id) return status(s)
  assert(
    s.pending.includes(id) && !['select', 'select-kit', 'select-screen'].includes(id),
    'Use choose for explicit selection, or request a pending assignment',
  )
  if (isStudioV3(s)) return studioV3.packet(root, id, s, base)
  if (isStudioV2(s)) return studioV2.packet(root, id, s, base)
  if (id==='portfolio' && s.workflow) return workflow.packet(s,base)
  if (isFast(s)) {
    const result=fastPacket(root,id,s)
    if(s.scouting && ['research','kit','inspect','author','compare','art','jury'].includes(result.role)){
      const guide = result.role==='jury' ? 'Compare every unordered ballot pair in openingPairs. Describe mass, subject, first action and reading order at desktop and phone separately. Similar or unclear openings go back for revision even when the interactions differ. Judge actual visual relationships, not finish or color alone.' :
        'Read skills/aesthetic-studio/foundations/visual-search.md before this task. ' +
        (result.role==='research'?'Supply scouting with at least 20 unique inspected works. Use the same IDs and URLs for selected sources in evidence.':
          'Treat opening-desktop and opening-phone as separate composition tests against the assigned visual lead.')
      result.instructions=guide+' '+result.instructions
    }
    if(id==='research' && s.researchCorrection) result.data.correction=s.researchCorrection
    if(s.portfolioReview && ['kit','inspect','compare','art'].includes(result.role))
      result.data.editorReview=s.portfolioReview
    return result
  }
  const role = roleOf(id)
  if (role === 'challenge') {
    const { views } = s.candidate.visual
    return {
      version: 1,
      id,
      role,
      tools: { directory: base },
      schema: live(role),
      instructions:
        documentation +
        fs.readFileSync(path.join(base, 'agents/challenge.md'), 'utf8'),
      data: {
        brief: s.brief,
        scope: 'design',
        views: views.filter((v) => v.structure),
        artwork: s.atlases[s.selectedId].art.file,
        interface: s.atlases[s.selectedId].web.file,
        assets: s.candidate.source,
      },
    }
  }
  if (role === 'critic' || role === 'finish') {
    const data =
      role === 'critic' ? { candidates: s.looks } : s.candidate.visual
    return {
      version: 1,
      id,
      role,
      tools: { directory: base },
      schema: live(role, s.studio, false, false, null, editorial.spec(s)),
      instructions:
        documentation +
        fs.readFileSync(path.join(base, 'agents', role + '.md'), 'utf8') +
        games.prompt(s.game, role),
      data: { brief: s.brief, scope: s.scope, ...data },
    }
  }
  const context = { brief: s.brief, product: s.discovery }
  if (s.game) context.game = s.game
  if (role === 'jury') {
    context.candidates = s.publicViews
    if (
      s.preview === 'quick' &&
      s.visual &&
      Object.values(s.ballot).every((v) => v.startsWith('author-'))
    )
      context.firstLook = s.looks
    if (
      s.game?.playtest &&
      Object.values(s.ballot).every((v) => v.startsWith('author-'))
    )
      context.cleanPlay = Object.fromEntries(
        Object.entries(s.looks || {})
          .filter(([, v]) => v.cleanPlay)
          .map(([k, v]) => [k, v.cleanPlay]),
      )
    if (!s.game && !s.scouting) context.references = s.field?.references
    if (!s.scouting && s.field?.portfolio && !s.game?.structural) context.portfolio = s.field.portfolio
  } else {
    context.fieldwork = s.field
    if (
      s.field?.portfolio &&
      ['editor', 'aesthetic', 'identity', 'author', 'maker'].includes(role)
    )
      context.portfolio = s.field.portfolio
    if (
      s.studio &&
      s.selectedId &&
      !['aesthetic', 'bind', 'identity', 'maker', 'author'].includes(role)
    )
      context.identity = s.identities[s.selectedId]
    if (['craft', 'plan', 'build', 'edit', ...judges].includes(role)) {
      context.selected = s.selected
      if (s.explicitChoice && ['craft', 'plan', 'build', 'edit'].includes(role))
        context.userChoice = s.explicitChoice
      context.components = s.makers?.[s.selectedId]
    }
    if (['plan', 'build', 'edit', ...judges].includes(role))
      context.craft = s.craft
    if (['build', 'edit', ...judges].includes(role)) context.plan = s.plan
    if (judges.includes(role) || role === 'edit')
      context.candidate = s.candidate
    if (role === 'edit')
      Object.assign(context, {
        reviews: s.reviews,
        blockers: s.blockers,
        remaining: s.rounds - s.round,
      })
    if (role === 'build')
      Object.assign(context, {
        revision: s.edit,
        previous: s.candidate?.source,
        incumbent: s.best?.source,
      })
    if (
      [
        'research',
        'editor',
        'aesthetic',
        'identity',
        'maker',
        'author',
        'craft',
        'plan',
        'build',
      ].includes(role)
    )
      context.tools = s.resources
  }
  const concept =
    role === 'jury' &&
    Object.values(s.ballot).every((v) => v.startsWith('author-'))
  const bound = role === 'art' ? s.selected?.transfer : s.bindings?.[id]
  const inventory =
    s.atlases && s.scope !== 'edit' ? s.discovery?.inventory || {} : null
  const schema = live(
    role,
    s.studio,
    concept,
    !!bound,
    inventory,
    editorial.spec(s),
  )
  if (s.editorial && s.editor && (role !== 'jury' || concept)) {
    context.editorial =
      role === 'jury' ? editorial.publicBrief(s) : s.editor.needs
    if (concept) context.inspection = s.inspection
    if (['aesthetic', 'identity', 'maker', 'author'].includes(role))
      context.revision = s.rework?.[id.replace(/^[a-z]+-/, 'author-')]
  }
  if (role === 'research' && !s.atlases) context.lockedRules = s.lockedRules
  if (inventory && ['craft', 'plan', 'build', 'edit', ...judges].includes(role))
    context.atlas = s.atlases[s.selectedId]
  if (role === 'craft' && s.scope === 'design')
    schema.properties.method = { enum: ['board'] }
  context.scope = s.scope
  context.fixedMark = !!s.fixedMark
  if (s.studio && concept)
    context.sequence = [
      'screen',
      'toolkit',
      'mobile',
      'structure',
      'secondary',
      'identity',
      'trialA',
      'trialB',
      ...(s.atlases ? ['original component atlas'] : []),
      ...editorial.sequence(s),
      ...(s.game?.ui ? ['setup after action', 'outcome after action'] : []),
      previewFirst(s)
        ? 'concept art only, no executable trials before selection'
        : s.game?.playtest &&
            /^godot$/i.test(s.game.engine) &&
            s.scope === 'product'
          ? 'native study when available: start, miss, recovery, success, then extra pairs'
          : 'optional mechanism pairs',
    ]
  if (s.scope === 'design' && role === 'art') context.designReview = true
  if (['aesthetic', 'bind', 'identity', 'author', 'maker'].includes(role)) {
    if (s.atlases && role !== 'aesthetic')
      context.atlas = s.atlases[id.replace(/^(identity|maker)-/, 'author-')]
    if (role === 'bind') context.lockedRules = s.lockedRules?.[id]
    if (role !== 'bind')
      context.binding =
        s.bindings?.[id.replace(/^(identity|maker)-/, 'author-')]
    if (s.studio && role !== 'identity')
      context.identity = s.identities[id.replace('maker-', 'author-')]
    if (role === 'author') context.components = s.makers[id]
    if (s.game?.ui) context.interfaceGoals = s.editor?.interfaceGoals
    if (role === 'maker' && previewFirst(s)) {
      context.approvedDesign = s.selected
      context.userChoice = s.explicitChoice
    }
    if (s.preview && s.atlases) context.medium = direction.medium(s, id)
    const index = Number(id.split('-')[1]) - 1
    const refs = s.field.references,
      questions = [
        ...s.discovery.specializations.map((x) => x.investigate),
        ...s.field.decisions,
        ...s.field.opportunities,
      ]
    const assignment = s.field.investigations?.[index]
    context.inquiry =
      s.inquiry || assignment?.question || questions[index % questions.length]
    context.experiment = assignment?.test
    if (assignment) {
      const ids = new Set(assignment.sourceIds)
      if (s.standard)
        for (const p of s.field.products)
          if (ids.has(p.entry) || ids.has(p.inside)) {
            ids.add(p.entry)
            ids.add(p.inside)
          }
      context.fieldwork = {
        ...s.field,
        investigations: [assignment],
        references: refs.filter((r) => ids.has(r.id)),
      }
    } else context.fieldwork = { ...s.field, investigations: [] }
    context.startWith =
      assignment?.sourceIds[0] ||
      context.binding?.mark.sourceId ||
      refs[index % refs.length].id
    if (role === 'author')
      schema.properties.references.propertyNames = {
        enum: context.fieldwork.references.map((r) => r.id),
      }
  }
  if (role === 'build' && s.selected?.layerTrace)
    schema.properties.boardTrace.required = [
      ...Object.keys(s.selected.transfer || s.selected.layerTrace),
      ...Object.keys(s.selected.applications || {}),
      ...s.makers[s.selectedId].experiments.map((e) => e.element),
    ].filter((k, i, a) => a.indexOf(k) === i)
  if (role === 'research')
    schema.properties.investigations.minItems = s.directions
  if (role === 'jury') {
    const labels = Object.keys(s.ballot)
    schema.properties.choice = { enum: [...labels, 'tie', 'reject'] }
    schema.properties.observations.required = labels
    context.diagnostics = s.similarity
    if (concept && !s.atlases)
      context.constraints = Object.fromEntries(
        labels.map((label) => [
          label,
          Object.fromEntries(
            Object.entries(s.bindings?.[s.ballot[label]] || {}).map(
              ([k, { crop, ...v }]) => [k, v],
            ),
          ),
        ]),
      )
  }
  quality.context(s, role, id, context, concept)
  if (
    s.standard &&
    s.editor &&
    [
      'aesthetic',
      'author',
      'maker',
      'craft',
      'plan',
      'build',
      'experience',
      'technical',
      'art',
      'edit',
    ].includes(role)
  )
    context.transfers = s.editor.transfers
  const tools = {
    search: ['node', path.join(base, 'forge.js'), 'search', 'YOUR OWN QUERY'],
    references: [
      'node',
      path.join(base, 'forge.js'),
      'references',
      'YOUR OWN QUERY',
    ],
    directory: base,
  }
  return {
    version: 1,
    id,
    role,
    tools,
    instructions:
      fs.readFileSync(
        path.join(
          base,
          'agents',
          context.firstLook ? 'preview-jury.md' : role + '.md',
        ),
        'utf8',
      ) +
      documentation +
      (s.scouting && role==='research' ? 'Register the broad search in scouting. Reuse its exact IDs and URLs for the investigation leads and at least two creator posts in references. Assign an adjacent lead to one investigation. ' : '') +
      (s.scouting && concept ? 'Use openingPairs to compare each pair of labels on both desktop and phone. Repeat the assessment without color or decoration. If only styling or interaction differs, report similar. ' : '') +
      (s.expand
        ? 'This is an approved existing product. Inspect the provided baseline first. Preserve its chosen identity and working content. Propose and deliver improvements without a new design contest. Use the actual runtime for evidence after planning.\n'
        : '') +
      direction.guide(s, role) +
      (s.standard ? benchmarks.guide(role) : '') +
      quality.guide(s, role, concept) +
      (schema.properties.editable
        ? 'Set editable to the relative path of a dedicated directory containing editable original design files (SVG, Figma, Blender, layered drawings or layout code) for the submitted studies. Keep evidence, private data, third-party work and generated imagery out. The sources accompany the reviewed gallery. '
        : '') +
      'Save all submitted file paths relative to your JSON. External sources and artwork are evidence only.' +
      games.prompt(s.game, role === 'jury' && !concept ? 'release' : role) +
      (s.game?.reading
        ? readings.guide(
            role,
            ['author', 'maker'].includes(role)
              ? context.fieldwork?.investigations?.[0]?.study
              : undefined,
          )
        : ''),
    schema,
    data: context,
  }
}
// Show the component before and after the first tested action, alongside both
// design trials. Keep provenance out of the public, randomly labelled directory.
function conceptViews(s, id, c) {
  if (isFast(s))
    return s.game
      ? [c.screen, c.toolkit, c.mobile, c.setup, c.outcome, c.cleanPlay]
      : [c.screen, c.toolkit, c.mobile, c.secondary, ...Object.values(c.productViews || {})]
  const pair = s.makers[id].experiments.flatMap((e) => {
    const report = read(e.visual)
    const start = report.states.find((v) => v.width === 390)
    const step = report.plan.steps.find((x) => x.action)
    const end = report.states.find((v) => v.width === 390 && v.id === step.id)
    const play = s.makers[id].play
    const frames =
      play && e === s.makers[id].experiments[0] && report.kind === 'engine'
        ? [
            start,
            ...[play.miss, play.recovery, play.success].map((key) =>
              report.states.find((v) => v.width === 390 && v.id === key),
            ),
          ]
        : [start, end]
    return frames.map((v) => inside(path.dirname(e.visual), v.file))
  })
  return [
    c.screen,
    c.toolkit,
    ...(s.studio
      ? [
          c.mobile,
          c.structure,
          c.secondary,
          s.identities[id].studies[s.identities[id].selected].file,
        ]
      : []),
    ...c.trials.slice(0, 2).map((t) => t.image),
    ...(s.atlases ? [s.atlases[id].sheet] : []),
    ...editorial.images(s, c),
    ...(s.game?.ui
      ? [
          c.gameArt.interfaceProof.setup.after,
          c.gameArt.interfaceProof.outcome.after,
        ]
      : []),
    ...pair,
  ]
}
// Older fast sessions may predate either viewport's diversity measurements.
// Preserve source and SVG findings that cannot be reconstructed from a PNG.
function hasBoardMeasurements(board) {
  return board?.width > 0 && board.height > 0 &&
    typeof board.visualRichness?.sterilePlainCanvas === 'boolean' &&
    typeof board.layoutSkeleton?.isTopbarTableInspector === 'boolean'
}
function restoreBoardInspection(previous, file) {
  if (hasBoardMeasurements(previous)) return previous

  const measured = inspect(file)
  return {
    ...measured,
    ...previous,
    width: measured.width,
    height: measured.height,
    visualRichness: measured.visualRichness,
    layoutSkeleton: measured.layoutSkeleton,
  }
}
// Upgrade derived diagnostics in memory only. The next successful submission
// persists them without rewriting archived evidence or reshuffling the ballot.
function restoreFastBallot(s) {
  const links = s.ballot
  const views = s.publicViews
  const labels = Object.keys(links)
  assert(
    digest(path.dirname(Object.values(views)[0][0])) === s.blindHash,
    'Ballot changed',
  )
  if (!labels.every((label) => links[label].startsWith('author-'))) return

  const complete = (inspection) => hasBoardMeasurements(inspection) &&
    hasBoardMeasurements(inspection.mobile)
  const boardsReady = labels.every((label) =>
    complete(s.inspection?.[label]) && complete(s.concepts[links[label]].inspection),
  )
  const pairsReady = Array.isArray(s.similarity) &&
    s.similarity.length === labels.length * (labels.length - 1) / 2 &&
    s.similarity.every((pair) =>
      Array.isArray(pair.reasons) && Array.isArray(pair.narrow?.reasons),
    )
  if (boardsReady && pairsReady) return

  // Older runs may retain the source or SVG review only in the public copy.
  for (const label of labels) {
    const concept = s.concepts[links[label]]
    const saved = s.inspection?.[label]
    if (saved) concept.inspection = { ...saved, ...concept.inspection }
  }
  withImages(() => diagnoseBallot(s, links, views))
}
function ballot(root, s, choices) {
  const pool = Object.entries(choices),
    links = {},
    views = {}
  const key = randomUUID()
  const stripped = new Map()
  while (pool.length) {
    const [id, images] = pool.splice(randomInt(pool.length), 1)[0],
      label = String.fromCharCode(65 + pool.length)
    links[label] = id
    views[label] = images.map((image, i) => {
      const file = path.join(root, 'blind', key, label + '-' + i + '.png')
      fs.mkdirSync(path.dirname(file), { recursive: true })
      const digest = hash(fs.readFileSync(image))
      if (stripped.has(digest)) fs.copyFileSync(stripped.get(digest), file)
      else {
        fs.writeFileSync(file, PNG.sync.write(png(image), { deflateLevel: 3 }))
        stripped.set(digest, file)
      }
      return file
    })
  }
  diagnoseBallot(s, links, views)
  s.ballot = links
  s.publicViews = views
  if (isFast(s) && s.priorDefects)
    s.priorDefects = anonymousPriorDefects(s)
  if (s.visual && links.A.startsWith('author-')) {
    s.looks = visual.firstLook(
      s,
      path.join(root, 'blind', key),
      s.preview === 'quick' ? stripped : undefined,
    )
    next(s, s.preview === 'quick' ? 'jury' : 'critic')
  } else next(s, 'jury')
  s.blindHash = digest(path.join(root, 'blind', key))
}
function diagnoseBallot(s, links, views) {
  s.similarity = []
  const labels = Object.keys(views)
  // Reuse measured boards for every pair while keeping author identities private.
  const profiles = {}
  if (isFast(s) && links.A.startsWith('author-')) {
    for (const label of labels) {
      const concept = s.concepts[links[label]]
      const screen = restoreBoardInspection(concept.inspection, views[label][0])
      screen.mobile = restoreBoardInspection(screen.mobile, views[label][2])
      concept.inspection = screen
      profiles[label] = {
        screen,
        mobile: screen.mobile,
        compositionArchetype: concept.designConcept?.compositionArchetype,
      }
    }
  }
  for (let i = 0; i < labels.length; i++)
    for (let j = i + 1; j < labels.length; j++) {
      const a = labels[i],
        b = labels[j]
      s.similarity.push({
        a,
        b,
        ...(isFast(s) && links[a].startsWith('author-')
          ? studio.contrastFast(views[a], views[b], profiles[a], profiles[b])
          : s.studio && links[a].startsWith('author-')
            ? studio.contrast(views[a], views[b])
            : similarity(features(views[a][0]), features(views[b][0]))),
      })
    }
  if (isFast(s) && links.A.startsWith('author-')) {
    for (const v of s.similarity) {
      const sa = s.concepts[links[v.a]]?.inspection?.surface
      const sb = s.concepts[links[v.b]]?.inspection?.surface
      if (sa && sb) {
        v.surface = surface.compare(sa, sb)
        if (v.surface.investigate) v.investigate = true
      }
    }
    s.inspection = Object.fromEntries(
      Object.entries(links).map(([label, id]) => [
        label,
        s.concepts[id].inspection,
      ]),
    )
  } else if (s.studio && links.A.startsWith('author-'))
    for (const v of s.similarity) {
      quality.diagnose(s, links, v)
      v.markOverlap = studio.overlap(
        s.identities[links[v.a]].imprint,
        s.identities[links[v.b]].imprint,
      )
      if (!s.fixedMark && v.markOverlap >= 0.8) v.investigate = true
    }
  if (s.editorial && links.A.startsWith('author-'))
    s.inspection = Object.fromEntries(
      Object.entries(links).map(([label, id]) => [
        label,
        s.concepts[id].inspection,
      ]),
    )
}
function choose(s, id) {
  assert(Object.hasOwn(s.concepts, id), 'Unknown author')
  s.selected = s.concepts[id]
  s.selectedId = id
  if (isFast(s) || isStudioV2(s)) {
    if (s.scope === 'design') return next(s, 'design-ready', [])
    return next(s, 'build')
  }
  if (
    previewFirst(s) &&
    s.scope === 'product' &&
    !s.makers[id].experiments.length
  )
    return next(s, 'maker', [id.replace('author-', 'maker-')])
  next(s, 'craft')
}
function beginAuthors(s, targets) {
  if (!requiresKit(s)) return next(s, 'author', targets)
  // Keep the entire batch until every slot has its own archived kit.
  s.kitTargets = targets
  if (hasBenchmark(s)) {
    for (const slot of targets) delete s.benchmark.compare[slot]
  }
  requestKits(s, targets)
}
function requestKits(s, targets) {
  if (hasBenchmark(s)) {
    for (const slot of targets) delete s.benchmark.inspect[slot]
  }
  next(s, 'kit', targets.map((id) => id.replace(/^author-/, 'kit-')))
}
function begin(s, index) {
  const role = isFast(s)
    ? 'author'
    : s.atlases
      ? 'aesthetic'
      : s.studio
        ? 'bind'
        : 'maker'
  const targets = index
    ? [role + '-' + index]
    : Array.from({ length: s.directions }, (_, i) => role + '-' + (i + 1))
  if (isFast(s)) return beginAuthors(s, targets)
  next(s, role, targets)
}
function retain(s, id) {
  s.concepts = { [id]: s.concepts[id] }
  s.makers = { [id]: s.makers[id] }
  if (s.studio) s.identities = { [id]: s.identities[id] }
  if (s.atlases) s.atlases = { [id]: s.atlases[id] }
  if (s.bindings) s.bindings = s.bindings[id] ? { [id]: s.bindings[id] } : {}
}
function repeat(s) {
  if (s.round >= s.rounds) {
    s.blockers = ['Revision budget exhausted']
    return next(s, s.best ? 'complete' : 'blocked', [])
  }
  s.round++
  s.concepts = {}
  s.makers = {}
  s.identities = {}
  s.bindings = {}
  if (s.atlases) s.atlases = {}
  delete s.rework
  delete s.priorDefects
  delete s.choiceWarnings
  if (isFast(s)) {
    s.preChoiceRetries = 0
    s.refinements = {}
  }
  delete s.explicitChoice
  delete s.inquiry
  delete s.selected
  delete s.plan
  delete s.craft
  delete s.edit
  delete s.candidate
  begin(s)
}
function admit(s, candidate) {
  s.best = candidate
  if (s.round < s.rounds) next(s, 'edit')
  else next(s, 'complete', [])
}
function checkVisualDefaults() {
  // No arbitrary taste bans; visual craft is grounded in live research and foundations.
}
const SYS_FONT_RE =
  /^(?:arial|georgia|helvetica|times(?:\s+new\s+roman)?|courier(?:\s+new)?|verdana|tahoma|system-ui|sans-serif|serif)\b/i

function archivePlan(d, source, dest, archive, directions, evidence) {
  const pf = d.portfolio
  const plan = {
    defaultDesign: d.categoryDefault,
    ...(directions ? {version: 3, restrainedDefault: d.restrainedDefault, directions} : {departure: d.departure}),
    sources: pf.sources,
  }
  const receipt = structural.register(plan, (name) => inside(source, name))
  assert(pf.sources.every((src) => src.image), 'Supply full source PNG paths')
  write(path.join(dest, 'BEFORE_AUTHOR.json'), { plan, receipt })
  pf.index = archive(pf.index, 'portfolio-index.html', false)
  pf.screenshot = archive(pf.screenshot, 'portfolio.png', true)
  // A registered observation can refer to an existing full capture or a new detail.
  const captures = new Map()
  function capture(file, name) {
    if (!captures.has(file)) captures.set(file, archive(file, name, true))
    return captures.get(file)
  }
  for (const src of pf.sources)
    src.image = capture(src.image, 'source-' + src.id + '.png')
  if (evidence)
    for (const [i, row] of evidence.entries())
      row.image = capture(row.image, 'evidence-' + i + '.png')
}

function validateAndArchivePortfolio(pf, source, archive) {
  assert(pf && typeof pf === 'object', 'Visual portfolio is required')
  const indexPath = inside(source, pf.index)
  assert(
    /\.html?$/i.test(indexPath) &&
      fs.existsSync(indexPath) &&
      fs.statSync(indexPath).size >= 2500,
    'Supply a rich visual portfolio HTML board (portfolio/index.html, >= 2500 bytes, see playbook.md / game-studio/visual-portfolio.md)',
  )
  const pfHtml = fs.readFileSync(indexPath, 'utf8')
  assert(
    /@font-face\b|fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit\.net|api\.fontshare\.com|@fontsource\//i.test(
      pfHtml,
    ),
    'portfolio/index.html must load real web fonts (Google Fonts / Fontshare / @font-face), never raw system Arial/Georgia',
  )
  assert(
    (pfHtml.match(/<img\b/gi) || []).length >= 10,
    'portfolio/index.html must visually render at least 10 <img> inspiration cards',
  )
  assert(
    /background(?:-color)?\s*:\s*#[0-9a-f]{3,6}/i.test(pfHtml),
    'portfolio/index.html must render visual color swatch chips using sampled hex backgrounds',
  )
  assert(
    !SYS_FONT_RE.test(pf.typography.display.trim()) &&
      !SYS_FONT_RE.test(pf.typography.body.trim()),
    'portfolio.typography must specify real loaded web fonts (or game display/pixel fonts like Silkscreen, Fredoka, Fraunces), never raw Arial/Georgia/Helvetica/Times',
  )
  pf.index = archive(pf.index, 'portfolio-index.html', false)
  pf.screenshot = archive(pf.screenshot, 'portfolio.png', true)
  assert(
    pf.inspirations.length >= 10,
    'Portfolio requires at least 10 real harvested inspirations',
  )
  assert(
    distinct(pf.inspirations.map((item) => item.id.trim())),
    'Duplicate portfolio inspiration ID',
  )
  const inspIds = new Set(pf.inspirations.map((item) => item.id.trim()))
  const imgExts = /\.(png|jpe?g|webp)$/i
  const seenImgs = new Set()
  const doNotCopyPrefixes = new Map()
  pf.inspirations.forEach((item, i) => {
    assert(
      item.take.trim().length >= 20,
      'Portfolio inspiration ' +
        item.id +
        ' take must describe a concrete visual/structural detail (>= 20 chars)',
    )
    assert(
      item.doNotCopy.trim().length >= 18,
      'Portfolio inspiration ' +
        item.id +
        ' doNotCopy must specify concrete elements not to clone (>= 18 chars)',
    )
    const prefix = item.doNotCopy.trim().toLowerCase().slice(0, 28)
    doNotCopyPrefixes.set(prefix, (doNotCopyPrefixes.get(prefix) || 0) + 1)
    const imgFile = inside(source, item.image)
    assert(
      imgExts.test(imgFile) &&
        fs.existsSync(imgFile) &&
        fs.statSync(imgFile).size > 100,
      'Portfolio inspiration ' +
        item.id +
        ' must point to an existing local image file',
    )
    const imgHash = hash(fs.readFileSync(imgFile))
    assert(
      !seenImgs.has(imgHash),
      'Portfolio inspiration ' + item.id + ' duplicates another inspiration image',
    )
    seenImgs.add(imgHash)
    const ext = path.extname(imgFile).toLowerCase()
    item.image = archive(
      item.image,
      'portfolio-inspiration-' + String(i + 1).padStart(2, '0') + ext,
      ext === '.png',
    )
  })
  for (const [pref, count] of doNotCopyPrefixes.entries()) {
    assert(
      count < 4,
      'Portfolio doNotCopy notes repeat copy-pasted boilerplate ("' +
        pref +
        '..."); write a specific boundary for each inspiration',
    )
  }
  // Enforce >= 6 tight zoomed Element Crops (distinct from uncropped full-page inspirations)
  assert(
    Array.isArray(pf.elementCrops) && pf.elementCrops.length >= 6,
    'Portfolio requires at least 6 tight zoomed elementCrops so authors design from visible visual mechanics',
  )
  assert(
    distinct(pf.elementCrops.map((ec) => ec.element.trim().toLowerCase())),
    'Each portfolio elementCrop must cover a distinct element role',
  )
  const cropSourceIds = new Set()
  const seenCrops = new Set()
  pf.elementCrops.forEach((ec, i) => {
    assert(
      inspIds.has(ec.sourceId),
      'Element crop ' + ec.element + ' must cite a valid portfolio inspiration ID',
    )
    assert(
      ec.visualDna.trim().length >= 35,
      'Element crop ' +
        ec.element +
        ' visualDna must describe concrete visual mechanics (geometry, border/stroke, fill/contrast, spacing >= 35 chars)',
    )
    const cropFile = inside(source, ec.cropImage)
    assert(
      imgExts.test(cropFile) &&
        fs.existsSync(cropFile) &&
        fs.statSync(cropFile).size > 100,
      'Element crop ' + ec.element + ' must point to an existing local cropped image file',
    )
    const cropHash = hash(fs.readFileSync(cropFile))
    assert(
      !seenImgs.has(cropHash),
      'Element crop ' +
        ec.element +
        ' reuses an uncropped full-page inspiration screenshot; crop tightly around the specific element',
    )
    assert(
      !seenCrops.has(cropHash),
      'Element crop ' + ec.element + ' duplicates another element crop image',
    )
    seenCrops.add(cropHash)
    cropSourceIds.add(ec.sourceId)
    const ext = path.extname(cropFile).toLowerCase()
    ec.cropImage = archive(
      ec.cropImage,
      'portfolio-element-' + String(i + 1).padStart(2, '0') + ext,
      ext === '.png',
    )
  })
  assert(
    cropSourceIds.size >= 4,
    'Element crops must be harvested from at least 4 distinct inspirations (never pull all elements from 1–2 sources)',
  )
  assert(
    pf.sampledColors.length <= 16,
    'Keep portfolio.sampledColors focused (4 to 16 curated palette tokens)',
  )
  const hexLum = (hex) => {
    const n = parseInt(hex.slice(1), 16)
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const c = v / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  for (const sw of pf.sampledColors) {
    assert(
      inspIds.has(sw.sourceId),
      'Sampled color ' + sw.hex + ' must cite a valid portfolio inspiration ID',
    )
    const roleLow = sw.role.trim().toLowerCase()
    if (roleLow === 'ink')
      assert(
        hexLum(sw.hex) < 0.45,
        'Sampled color ' + sw.hex + ' is too light to be labeled role "ink"',
      )
    if (roleLow === 'paper')
      assert(
        hexLum(sw.hex) > 0.55,
        'Sampled color ' + sw.hex + ' is too dark/saturated to be labeled role "paper"',
      )
  }
  for (const sid of pf.typography.sourceIds)
    assert(
      inspIds.has(sid),
      'Portfolio typography must cite valid portfolio inspiration IDs',
    )
  const reflexPrefixes = new Map()
  const compAppliedSet = new Set()
  for (const cp of pf.compositionProvenance) {
    assert(
      inspIds.has(cp.sourceId),
      'Composition provenance for ' +
        cp.screen +
        ' must cite a valid portfolio inspiration ID',
    )
    assert(
      cp.observedInSource.trim().length >= 20 &&
        cp.appliedHere.trim().length >= 20 &&
        cp.baseModelReflexRejected.trim().length >= 15,
      'Composition provenance for ' +
        cp.screen +
        ' must concretely describe observedInSource, appliedHere, and baseModelReflexRejected',
    )
    const rp = cp.baseModelReflexRejected.trim().toLowerCase().slice(0, 24)
    reflexPrefixes.set(rp, (reflexPrefixes.get(rp) || 0) + 1)
    compAppliedSet.add(cp.appliedHere.trim().toLowerCase())
  }
  for (const [pref, count] of reflexPrefixes.entries()) {
    assert(
      count < 3,
      'compositionProvenance.baseModelReflexRejected repeats boilerplate ("' +
        pref +
        '..."); name the specific reflex rejected on each screen',
    )
  }
  let copiedCompRows = 0
  for (const ep of pf.elementProvenance) {
    assert(
      inspIds.has(ep.sourceId),
      'Element provenance for ' +
        ep.element +
        ' must cite a valid portfolio inspiration ID',
    )
    assert(
      ep.observedInSource.trim().length >= 20 &&
        ep.appliedInCode.trim().length >= 20 &&
        ep.rationale.trim().length >= 15,
      'Element provenance for ' +
        ep.element +
        ' must concretely describe observedInSource, appliedInCode, and rationale',
    )
    if (compAppliedSet.has(ep.appliedInCode.trim().toLowerCase())) copiedCompRows++
  }
  assert(
    copiedCompRows <= Math.floor(pf.elementProvenance.length * 0.35),
    'Do not copy-paste compositionProvenance rows into elementProvenance; describe concrete components',
  )
}

function validateAuthorProvenanceAndPalette(portfolio, d) {
  if (!portfolio) return
  const inspIds = new Set(portfolio.inspirations.map((item) => item.id.trim()))
  const authReflexPrefixes = new Map()
  const authCompApplied = new Set()
  for (const cp of d.compositionProvenance || []) {
    assert(
      inspIds.has(cp.sourceId),
      'Author compositionProvenance for ' +
        cp.screen +
        ' must cite a valid portfolio inspiration ID',
    )
    assert(
      cp.observedInSource.trim().length >= 20 &&
        cp.appliedHere.trim().length >= 20 &&
        cp.baseModelReflexRejected.trim().length >= 15,
      'Author compositionProvenance for ' +
        cp.screen +
        ' must concretely describe observedInSource, appliedHere, and baseModelReflexRejected',
    )
    const rp = cp.baseModelReflexRejected.trim().toLowerCase().slice(0, 24)
    authReflexPrefixes.set(rp, (authReflexPrefixes.get(rp) || 0) + 1)
    authCompApplied.add(cp.appliedHere.trim().toLowerCase())
  }
  for (const [pref, count] of authReflexPrefixes.entries()) {
    assert(
      count < 3,
      'Author baseModelReflexRejected repeats boilerplate ("' +
        pref +
        '..."); state the concrete reflex avoided on each screen',
    )
  }
  let authCopiedRows = 0
  for (const ep of d.elementProvenance || []) {
    assert(
      inspIds.has(ep.sourceId),
      'Author elementProvenance for ' +
        ep.element +
        ' must cite a valid portfolio inspiration ID',
    )
    assert(
      ep.observedInSource.trim().length >= 20 &&
        ep.appliedInCode.trim().length >= 20 &&
        ep.rationale.trim().length >= 15,
      'Author elementProvenance for ' +
        ep.element +
        ' must concretely describe observedInSource, appliedInCode, and rationale',
    )
    if (authCompApplied.has(ep.appliedInCode.trim().toLowerCase()))
      authCopiedRows++
  }
  assert(
    authCopiedRows <= Math.floor((d.elementProvenance || []).length * 0.35),
    'Author elementProvenance must not duplicate compositionProvenance rows verbatim',
  )
  const distinctCompSources = new Set(
    (d.compositionProvenance || []).map((cp) => cp.sourceId.trim()),
  )
  assert(
    distinctCompSources.size >= 2,
    'Author compositionProvenance must synthesize layouts from at least 2 distinct portfolio inspirations (prevents cloning one source)',
  )
  const distinctElemSources = new Set(
    (d.elementProvenance || []).map((ep) => ep.sourceId.trim()),
  )
  assert(
    distinctElemSources.size >= 3,
    'Author elementProvenance must draw elements from at least 3 distinct portfolio inspirations (multi-source visual taste)',
  )
  const sampledHexes = new Set(
    portfolio.sampledColors.map((c) => c.hex.toLowerCase()),
  )
  const allowedExtras = new Set(['#ffffff', '#000000'])
  const usedHexes = Object.values(d.colors || {})
    .filter((v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v))
    .map((h) => h.toLowerCase())
  if (usedHexes.length) {
    const matched = usedHexes.filter(
      (h) => sampledHexes.has(h) || allowedExtras.has(h),
    ).length
    assert(
      matched >= Math.ceil(usedHexes.length * 0.5),
      'Author d.colors must stay grounded in portfolio.sampledColors (>= 50% exact sampled hex matches, leaving room for creative tints)',
    )
  }
}

function fastProposalDigest(d) {
  return hash(
    [d.screen, d.mobile, d.secondary, d.setup, d.outcome, d.cleanPlay, d.toolkit, ...Object.values(d.productViews || {})]
      .filter(Boolean)
      .map((f) => hash(png(f).data))
      .join(''),
  )
}
function normalizedFontFamily(face) {
  return String(face || '')
    .trim()
    .split(/\s*(?:\(|—|–|,|\/|:)|\s+(?:\d|semi|bold|regular|medium|light|extra|black|italic|-)/i)[0]
    .replace(/['"]/g, '')
    .trim()
    .toLowerCase()
}
function totalAuthoredCodeBytes(folder) {
  const codeExts = /\.(?:html?|css|js|mjs|cjs|svg|py|gd|tscn|tres|json|blend|glsl|wgsl)$/i
  let total = 0
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '__pycache__') continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (codeExts.test(entry.name)) {
        if (/\.blend$/i.test(entry.name)) {
          total += fs.statSync(full).size
        } else {
          const raw = fs.readFileSync(full, 'utf8')
          const stripped = raw.replace(/data:image\/[^"')\s]+/gi, '')
          total += Buffer.byteLength(stripped, 'utf8')
        }
      }
    }
  }
  walk(folder)
  return total
}
function finishFastBallot(s, dest, selected) {
  if (s.manual) {
    choice.present(s, dest, selected)
    return next(s, 'choice', ['select'])
  }
  return choose(s, selected || s.ballot.A)
}
function reviewCorrection(report) {
  return [
    report.summary,
    ...report.rows
      .filter((row) => row.repair.trim())
      .map((row) => row.axis + ' (' + row.region + '): ' + row.repair),
  ].join('\n')
}
function acceptBenchmark(root, s, phase, id, report, dest) {
  const slot = id.replace(phase, 'author')
  const { kit, order, evidence, baseline } = reviewEvidence(
    root,
    s,
    slot,
    phase,
  )
  const accepted = require('./benchmark').validate(
    phase,
    kit.kind,
    report,
    order,
    evidence,
    baseline,
  )
  const result = {
    digest: kit.digest,
    ...(phase === 'compare'
      ? { proposal: fastProposalDigest(s.concepts[slot]) }
      : {}),
    accepted,
    report,
  }
  write(path.join(dest, 'BENCHMARK.json'), result)
  const reviews = s.benchmark[phase]
  reviews[slot] = result
  if (s.pending.length) return

  // Keep the approved siblings while a rejected kit is resubmitted. No
  // author starts until every kit in the original batch has cleared review.
  const inspecting = phase === 'inspect'
  const targets = inspecting ? s.kitTargets : Object.keys(s.concepts)
  const failed = targets.filter((key) => {
    assert(
      reviews[key]?.digest === s.kits[key].digest,
      'Missing review of current kit',
    )
    return !reviews[key].accepted
  })
  if (!failed.length) {
    if (!inspecting)
      return finishFastBallot(s, dest, s.benchmark.recommendation)
    delete s.kitTargets
    return next(s, 'author', targets)
  }
  if (s.preChoiceRetries >= s.rounds) {
    s.blockers = failed.map(
      (key) => key + ': ' + reviewCorrection(reviews[key].report),
    )
    return next(s, 'blocked', [])
  }
  s.preChoiceRetries++
  if (!inspecting) s.rework = {}
  s.rework ??= {}
  for (const key of failed) {
    const correction = reviewCorrection(reviews[key].report)
    if (inspecting) {
      // Preserve any earlier mobile, reading or user correction on this slot.
      const prior = s.rework[key]
      s.rework[key] = {
        ...prior,
        rejectedKit: reviews[key].digest,
        correction: [prior?.correction, correction].filter(Boolean).join('\n'),
      }
    } else {
      const c = s.concepts[key]
      s.rework[key] = {
        correction,
        previousViews: conceptViews(s, key, c),
        inspection: c.inspection,
        previous: c.screen,
        editable: c.editable,
        digest: reviews[key].proposal,
        ...(reviews[key].report.rows.some(
          (row) => row.axis === 'narrow' && row.verdict === 'weaker',
        )
          ? { repairMobile: hash(png(c.mobile).data) }
          : {}),
      }
      delete s.concepts[key]
    }
  }
  if (inspecting) return requestKits(s, failed)
  return beginAuthors(s, failed)
}
function acceptFast(s, role, id, d, source, dest, actor, root, archive) {
  const fullWeb = s.wholeProduct && hasBenchmark(s)
  const journeyMap = (m) =>
    assert(
      ids(s).every((i) => Object.hasOwn(m, i)),
      'Missing journey id',
    )
  if (role === 'discover') {
    if (fullWeb) coverage.discovery(d.appCompleteness)
    assert(
      distinct(d.journeys.map((j) => j.id)) &&
        d.journeys.every((j) => slug(j.id)),
      'Unique journey IDs required',
    )
    assert(
      d.surfaces.every((item) => d.targets.some((t) => t.surface === item)),
      'Map all surfaces explicitly',
    )
    if (s.game) games.discover(s.game, d)
    if (s.craftLoop >= 3) structural.proposals(d.worldSeeds, s.directions)
    else assert(
      d.worldSeeds.length >= s.directions &&
        distinct(d.worldSeeds.map((w) => w.movement.trim().toLowerCase())),
      'Provide a distinct creative direction (movement) for each option',
    )
    s.discovery = d
    write(path.join(dest, 'PRODUCT_UNDERSTANDING.json'), d)
    s.blockers = d.targets.flatMap((t) => t.unavailable)
    if (s.blockers.length) return next(s, 'blocked', [])
    return next(s, 'research')
  }
  if (role === 'research') {
    assert(
      d.investigations.length >= s.directions &&
        distinct(d.investigations.map((a) => a.question.trim().toLowerCase())),
      'Independent inquiries required',
    )
    if (!(s.craftLoop >= 2)) assert(distinct(d.references.map((r) => r.id)), 'Duplicate reference ID')
    assert(
      ids(s).includes(d.inferredImprovement.journey),
      'Tie inferredImprovement to an actual journey ID',
    )
    const focused = s.craftLoop >= 2
    if (focused) {
      const directions = s.craftLoop >= 3
        ? s.discovery.worldSeeds.map((seed, index) => ({
            ...seed, prediction: d.investigations[index].prediction,
          }))
        : undefined
      if (directions)
        assert(d.investigations.length === directions.length, 'Match each investigation to one proposal')
      if (directions && !requiresKit(s)) {
        const rows = d.investigations.map((v) => v.rough)
        const pairs = structural.roughs(rows, (name) => inside(source, name), d.portfolio.sources)
        write(path.join(dest, 'ROUGH_COMPARISON.json'), pairs)
        for (const [i, rough] of rows.entries()) {
          for (const view of ['screen', 'mobile'])
            rough[view] = archive(rough[view], 'rough-' + i + '-' + view + '.png', true)
          if (pairs.some((p) => p.inspect && [p.left, p.right].includes(i + 1)))
            d.investigations[i].reviewComposition = 'A sketch shares strong geometry with another proposal. Check the first gesture and the placement of its consequence before refining.'
        }
      }
      if (requiresKit(s)) {
        assert(distinct(d.evidence.map(row => row.id)), 'Duplicate evidence ID')
        assert(d.evidence.some(row => row.kind === (s.game ? 'game' : 'web')),
          'Include evidence from the intended medium')
        if (s.measuredSystem)
          assert(d.evidence.every(row => row.covers?.length), 'Identify visible element families in evidence.covers')
        for (const ref of d.portfolio.sources)
          assert(d.evidence.some(row => row.id === ref.id && row.url === ref.url),
            'Missing research evidence for ' + ref.id)
        const frames = new Set(d.evidence.map(row => hash(png(inside(source, row.image)).data)))
        assert(frames.size >= 2, 'Inspect independent evidence captures')
      }
      if (s.balanced && requiresKit(s)) {
        s.balancedAt = Date.now()
        balance.origins(d.evidence, s.game ? 'game' : 'web', s.balancedAt, r => hash(png(inside(source, r.image)).data))
      }
      archivePlan(d, source, dest, archive, directions, requiresKit(s) && d.evidence)
    } else validateAndArchivePortfolio(d.portfolio, source, archive)
    if (s.craftLoop) {
      if (!focused) craft.verifySamples(d.portfolio)
      const assignments = d.investigations.slice(0, s.directions)
      assert(
        (s.craftLoop >= 3 || (
          distinct(assignments.map(a => normalizedFontFamily(a.displayFamily))) &&
          distinct(assignments.map(a => a.colorRelationship.trim().toLowerCase()))
        )) &&
        (focused ? new Set(assignments.map(a=>a.leadSourceId)).size >= 2 : distinct(assignments.map(a => a.leadSourceId))) &&
        assignments.every(a => (focused ? d.portfolio.sources : d.portfolio.inspirations).some(i => i.id === a.leadSourceId)),
        s.craftLoop >= 3
          ? 'Use actual lead source IDs with at least two different leads'
          : 'Assign each direction a distinct display family, color relationship and actual lead source ID',
      )
    }
    if (!focused) d.references.forEach((r, i) => {
      if (r.image) r.image = archive(r.image, 'reference-' + i + '.png', true)
    })
    s.field = d
    write(path.join(dest, 'DOMAIN_INTELLIGENCE.json'), d)
    if(s.workflow){
      workflow.portfolio(s,d,dest)
      return next(s,'portfolio')
    }
    return begin(s)
  }
  if (role === 'kit' && requiresKit(s)) {
    const slot = id.replace(/^kit-/, 'author-')
    if (fullWeb) {
      const order = read(inside(inside(source, d.kit), 'order.json'))
      if(s.scouting) scouting.composition(order,s.field.investigations[Number(id.split('-')[1])-1].leadSourceId,s.field)
      if(s.portfolioReview) coverage.commission(s.portfolioReview.destinations,order)
      const web = new Set(s.field.evidence.filter(e => e.kind === 'web').map(e => e.id))
      for (const key of s.discovery.appCompleteness.realViews)
        assert(order.components?.some(c => c.id === 'view-' + key && c.sources?.some(x => web.has(x))),
          'Missing planned web destination or its precedent: ' + key)
    }
    if (s.balanced) {
      const dir=inside(source,d.kit),order=read(inside(dir,'order.json')),kind=s.game?'game':'web'
      if (s.measuredSystem) {
        const blueprint = require('./blueprint')
        blueprint.validate(kind, order, d.prompt, s.field.evidence)
        blueprint.validateMeasuredSystem(order, s.field.evidence)
      }
      const shares=balance.plan(balance.origins(s.field.evidence,kind,s.balancedAt),order)
      const record=require('./decisions').draft(dir,kind)
      balance.applied(order,record,dir,new Set(s.field.evidence.map(s=>hash(png(s.image).data))))
      write(path.join(dest,'BALANCE.json'),shares)
    }
    const receipt = require('./preflight').seal(
      inside(source, d.kit), path.join(dest, 'kit'),
      s.game ? 'game' : 'web', s.field.evidence, d.prompt, s.field.portfolio.sources,
    )
    if (hasBenchmark(s) && s.rework?.[slot]?.rejectedKit)
      assert(receipt.digest !== s.rework[slot].rejectedKit, 'Revise the rejected kit or prompt')
    write(path.join(dest, 'KIT.json'), receipt)
    s.kits ??= {}
    s.kits[slot] = receipt
    if (!s.pending.length) {
      if (hasBenchmark(s))
        return next(s, 'inspect', s.kitTargets
          .filter((key) => !s.benchmark.inspect[key])
          .map((key) => key.replace('author-', 'inspect-')))
      next(s, 'author', s.kitTargets)
      delete s.kitTargets
    }
    return
  }
  if (role === 'inspect' || role === 'compare')
    return acceptBenchmark(root, s, role, id, d, dest)
  if (role === 'author') {
    if (hasBenchmark(s)) {
      const inspection = s.benchmark.inspect[id]
      assert(inspection?.accepted && inspection.digest === s.kits[id].digest,
        'Inspect this kit before assembly')
    }
    assert(
      !SYS_FONT_RE.test(d.typography.display.trim()) &&
        !SYS_FONT_RE.test(d.typography.body.trim()),
      'Author typography must use real loaded web/game fonts matched to portfolio, never raw Arial/Georgia/Helvetica/Times',
    )
    const declaredDisplayFamily = normalizedFontFamily(d.typography.display)
    assert(
      declaredDisplayFamily.length >= 2,
      'Author typography.display must specify a real display font family name',
    )
    if (!(s.craftLoop >= 3)) {
      for (const [otherId, otherConcept] of Object.entries(s.concepts)) {
        if (otherId === id || !otherConcept?.typography?.display) continue
        const otherFamily = normalizedFontFamily(otherConcept.typography.display)
        assert(
          otherFamily !== declaredDisplayFamily,
          'Competing direction cannot reuse the same display font family "' +
            d.typography.display +
            '" as ' +
            otherId +
            '; give each direction its own distinct typographic voice',
        )
      }
    }
    if (s.craftLoop >= 3) {
      const index = Number(id.split('-')[1]) - 1
      structural.witness(d.antiSlopCheck, s.field.investigations[index].prediction)
    }
    if (s.craftLoop >= 2) structural.trace(s.field.portfolio,d.compositionProvenance)
    else validateAuthorProvenanceAndPalette(s.field?.portfolio, d)
    const sig = (f) => hash(png(f).data)
    if (s.game) {
      for (const name of ['screen', 'mobile', 'setup', 'outcome', 'cleanPlay', 'toolkit'])
        d[name] = archive(d[name], name + '.png', true)
      if (d.secondary) d.secondary = archive(d.secondary, 'secondary.png', true)
      const ownSigs = [d.screen, d.mobile, d.setup, d.outcome, d.toolkit].map(sig)
      assert(
        distinct(ownSigs),
        'Draw distinct screen (play), setup, outcome, mobile and toolkit boards',
      )
      const playImg = png(d.screen)
      const cleanImg = png(d.cleanPlay)
      assert(
        playImg.width === cleanImg.width && playImg.height === cleanImg.height,
        'cleanPlay must match exact viewport dimensions of screen (play)',
      )
      assert(
        sig(d.screen) !== sig(d.cleanPlay),
        'cleanPlay must differ from screen (play) to verify HUD separation on the same game scene',
      )
      assert(
        !Object.values(s.concepts).some((c) => sig(c.screen) === ownSigs[0]),
        'Duplicate screen across directions',
      )
    } else {
      for (const name of ['screen', 'mobile', 'secondary', 'toolkit'])
        d[name] = archive(d[name], name + '.png', true)
      const ownSigs = [d.screen, d.mobile, d.secondary, d.toolkit].map(sig)
      assert(distinct(ownSigs), 'Draw distinct screen, mobile, secondary and toolkit boards')
      if (fullWeb) {
        d.productViews = {}
        const seen = new Set([sig(d.toolkit)])
        for (const key of s.discovery.appCompleteness.realViews) {
          for (const phone of [false,true]) {
            const name = key + (phone ? '-mobile' : '')
            const file = archive('views/' + name + '.png', 'view-' + name + '.png', true)
            const fingerprint = sig(file)
            assert((png(file).width < 700) === phone, 'Wrong destination viewport: ' + name)
            assert(!seen.has(fingerprint), 'Repeat or toolkit in product destinations: ' + name)
            seen.add(fingerprint)
            d.productViews['view-' + name] = file
          }
        }
      }
      assert(
        !Object.values(s.concepts).some((c) => sig(c.screen) === ownSigs[0]),
        'Duplicate screen across directions',
      )
    }
    if (s.balanced && requiresKit(s)) {
      const captures = new Set(s.field.evidence.map(r => sig(r.image)))
      for (const shot of [d.screen, d.mobile, d.secondary, d.setup, d.outcome, d.cleanPlay, d.toolkit, ...Object.values(d.productViews || {})])
        if (shot) assert(!captures.has(sig(shot)), 'A reference cannot stand in for the product')
    }
    const m = png(d.mobile)
    assert(m.width < m.height, 'Supply a narrow portrait mobile composition')
    const svg = d.screenSvg && inside(source, d.screenSvg)
    if (svg) assert(fs.statSync(svg).size < 32 * 1024 * 1024, 'SVG too large')
    d.inspection = inspect(d.screen, svg)
    const mobile = inspect(d.mobile)
    d.inspection.mobile = {
      width: mobile.width,
      height: mobile.height,
      visualRichness: mobile.visualRichness,
      layoutSkeleton: mobile.layoutSkeleton,
      findings: mobile.findings,
    }
    delete d.screenSvg
    const sourceScan = scanSource(d.editable, s.brief, { production: true })
    d.inspection.sourceScan = sourceScan
    const htmlCssFiles = fs
      .readdirSync(d.editable)
      .filter((f) => /\.(?:html?|css)$/i.test(f))
    if (s.game) {
      const authoredBytes = totalAuthoredCodeBytes(d.editable)
      d.inspection.authoredCodeBytes = authoredBytes
      assert(
        authoredBytes >= 5000,
        'Game editable/ folder is too thin (' +
          authoredBytes +
          ' non-data-URI bytes; required >= 5000 bytes of real authored game art, HUD, and screen code — never lazy 2-box slides)',
      )
      if (htmlCssFiles.length) {
        assert(
          sourceScan.hasLoadedFont && sourceScan.unloadedSystemFonts.length === 0,
          'Editable game HTML/CSS must load real web/game fonts (@font-face / Google Fonts / Fontshare) and avoid raw Arial/Georgia fallbacks',
        )
        const editableRawText = htmlCssFiles
          .map((f) => fs.readFileSync(path.join(d.editable, f), 'utf8'))
          .join('\n')
          .toLowerCase()
        assert(
          editableRawText.includes(declaredDisplayFamily),
          'Editable game HTML/CSS must actually load and reference declared display font "' +
            d.typography.display +
            '"',
        )
      }
      assert(
        sourceScan.demoCopy.length === 0,
        'Remove demo/sample disclaimers from editable game design: ' +
          sourceScan.demoCopy.join('; '),
      )
      assert(
        sourceScan.unstyledFormControls.length === 0,
        'Editable game design contains raw unstyled OS form controls: ' +
          sourceScan.unstyledFormControls.join('; '),
      )
      if (!(s.craftLoop >= 3)) assert(
        sourceScan.circularTextStamps.length === 0,
        'Remove circular curved-text SVG <textPath> stamp badges (banned AI-slop tell)',
      )
    } else {
      assert(
        sourceScan.hasLoadedFont && sourceScan.unloadedSystemFonts.length === 0,
        'Editable design must load real web fonts (Google Fonts / Fontshare / @font-face) and avoid raw Arial/Georgia fallbacks',
      )
      const editableRawText = htmlCssFiles
        .map((f) => fs.readFileSync(path.join(d.editable, f), 'utf8'))
        .join('\n')
        .toLowerCase()
      assert(
        editableRawText.includes(declaredDisplayFamily),
        'Editable CSS/HTML must actually load and reference declared display font "' +
          d.typography.display +
          '" (never declare one font in JSON while rendering another)',
      )
      assert(
        sourceScan.demoCopy.length === 0,
        'Remove demo/sample disclaimers from editable design ("Sample tutor", "Saved only on this device", etc.): ' + sourceScan.demoCopy.join('; '),
      )
      if (s.craftLoop) {
        const workspace = s.discovery.format === 'workspace'
        const controls = sourceScan.productDepth.interactiveControls
        const media = sourceScan.mediaSignals
        assert(
          workspace
            ? controls > 0 || media?.hasCanvas || media?.hasRichSvg
            : sourceScan.sectionCount >= 2 && sourceScan.h2Count >= 1,
          'Supply a COMPLETE full-product website with task-specific tools or structured content',
        )
      } else {
        assert(
          sourceScan.codeBytesWithoutDataUris >= 6500 &&
            sourceScan.sectionCount >= 5 &&
            sourceScan.h2Count >= 3 &&
            sourceScan.footerSubstantive &&
            sourceScan.productDepth.interactiveControls >= 5,
          'Editable HTML design must be a COMPLETE full-product website (got ' +
            sourceScan.codeBytesWithoutDataUris +
            ' code bytes, ' +
            sourceScan.sectionCount +
            ' landmarks, ' +
            sourceScan.h2Count +
            ' <h2> sections, footerSubstantive=' +
            sourceScan.footerSubstantive +
            ', ' +
            sourceScan.productDepth.interactiveControls +
            ' controls; required >= 6500 code bytes, >= 5 landmarks, >= 3 <h2> content chapters, substantive footer, >= 5 interactive controls)',
        )
      }
      if (!(s.craftLoop >= 2) && s.field?.portfolio && sourceScan.cssHexColors.length >= 4) {
        const sampledHexes = new Set(
          s.field.portfolio.sampledColors.map((c) => c.hex.toLowerCase()),
        )
        const allowedExtras = new Set(['#ffffff', '#000000'])
        const cssMatched = sourceScan.cssHexColors.filter(
          (h) => sampledHexes.has(h) || allowedExtras.has(h),
        ).length
        assert(
          cssMatched >= Math.ceil(sourceScan.cssHexColors.length * 0.5),
          'Editable CSS drifted too far from portfolio.sampledColors (only ' +
            cssMatched +
            '/' +
            sourceScan.cssHexColors.length +
            ' hexes match; anchor core colors in portfolio while keeping room for 1–2 creative tints)',
        )
      }
      if (!(s.craftLoop >= 3)) assert(
        sourceScan.cartoonSvgClipart.length === 0,
        'Remove flat unlit code-drawn SVG cartoon mascots/clipart: ' + sourceScan.cartoonSvgClipart.join('; '),
      )
      assert(
        sourceScan.unstyledFormControls.length === 0,
        'Editable design contains raw unstyled form controls: ' + sourceScan.unstyledFormControls.join('; '),
      )
      if (!(s.craftLoop >= 3)) assert(
        sourceScan.circularTextStamps.length === 0,
        'Remove circular curved-text SVG <textPath> stamp badges (banned AI-slop tell)',
      )
    }
    const assignment = s.field?.investigations[Number(id.split('-')[1])-1]
    if (s.craftLoop && assignment?.displayFamily)
      assert(declaredDisplayFamily === normalizedFontFamily(assignment.displayFamily),
        'Use the display family assigned in your investigation, ' + assignment.displayFamily)
    if (s.craftLoop) {
      const pairs = craft.check(d)
      assert(pairs.passed, 'Repair contrastPairs: ' +
        JSON.stringify(pairs.results.filter(row => row.issues.length)))
      d.inspection.contrast = pairs.results
      d.inspection.palettePixels = {
        screen: craft.palette(d.screen,d.colors),
        mobile: craft.palette(d.mobile,d.colors),
      }
      write(path.join(dest,'CRAFT_CHECK.json'), {
        contrast: pairs.results, palettePixels: d.inspection.palettePixels,
      })
    }
    if (s.decisionMap && s.craftLoop >= 3)
      d.inspection.decisions = require('./decisions').requirePass(
        d.editable, s.game ? 'game' : 'web', s.field.portfolio.sources)
    if (requiresKit(s)) require('./preflight').verify(s.kits[id], d.editable)
    if (s.rework?.[id]?.repairForm)
      assert(
        sig(d.screen) !== s.rework[id].repairForm,
        'Change the primary rendering after a failed subject reading',
      )
    if (s.craftLoop && s.rework?.[id]?.repairMobile)
      assert(
        sig(d.mobile) !== s.rework[id].repairMobile,
        'Mobile repair requires a changed mobile rendering',
      )
    if (s.rework?.[id])
      assert(
        fastProposalDigest(d) !== s.rework[id].digest,
        'Revise the rejected proposal before resubmitting',
      )
    write(path.join(dest, 'COLOR_DIRECTION.json'), {
      roles: d.colors,
      pairs: colors(d.colors),
    })
    write(path.join(dest, 'VISUAL_GRAMMAR.json'), {
      movement: d.movement,
      concept: d.designConcept,
      interaction: d.signatureInteraction,
      typography: d.typography,
      antiSlopCheck: d.antiSlopCheck,
      inspection: d.inspection,
    })
    if(s.trace)screenEvidence.archive(s,d,source,dest,true)
    s.concepts[id] = d
    if (!s.pending.length)
      ballot(
        root,
        s,
        Object.fromEntries(
          Object.entries(s.concepts).map(([k, c]) => [k, conceptViews(s, k, c)]),
        ),
      )
    return
  }
  if (role === 'jury') {
    assert(
      digest(path.dirname(Object.values(s.publicViews)[0][0])) === s.blindHash,
      'Ballot changed',
    )
    const labels = Object.keys(s.ballot)
    assert(
      [...labels, 'tie', 'reject'].includes(d.choice),
      'Use ballot labels, tie or reject',
    )
    s.refinements ??= {}
    const failed = []
    const warnings = {}
    for (const label of labels) {
      const slotId = s.ballot[label]
      const v = d.admission[label]
      s.refinements[slotId] = v.refinements || []
      const blockers = [...(v.blockingDefects || [])]
      if (s.craftLoop >= 2) blockers.push(...structural.review(v, s.game, s.craftLoop))
      else if (s.craftLoop) blockers.push(...craft.review(v, s.field.portfolio))
      if (!v.antiSlopPassed)
        blockers.push('Failed anti-slop check: ' + v.antiSlopEvidence)
      if (!v.craftCohesion)
        blockers.push('Weak craft cohesion: ' + v.craftEvidence)
      if (!v.taskClarity) blockers.push('Unclear primary task at desktop or mobile')
      if (v.decision === 'revise' || blockers.length) {
        const msg = [...blockers, v.action].filter(Boolean).join('\n')
        failed.push([slotId, label, msg])
        warnings[slotId] = msg
      }
    }
    // Preserve genuine clone detection only. Never punish calm neutral grounds.
    const requiresRepair = (frame) => Boolean(frame?.reasons?.length)
    const similarPairs = s.similarity.filter((pair) => {
      const left = s.inspection?.[pair.a]
      const right = s.inspection?.[pair.b]
      return studio.sameWireframe(pair) || requiresRepair(pair, left, right) ||
        requiresRepair(pair.narrow, left?.mobile, right?.mobile)
    })
    if(s.scouting)for(const pair of scouting.contrasts(labels,d.openingPairs)){
      if(!similarPairs.some(p=>[p.a,p.b].includes(pair.a)&&[p.a,p.b].includes(pair.b)))similarPairs.push(pair)
    }
    // A reviewer can spot clones beyond the pixel heuristics. For a known pair
    // repair a member of that pair even when a third candidate also failed.
    if (!similarPairs.length && !failed.length &&
        (!d.distinctPremises || !d.layoutDiversityPassed)) {
      const first = s.ballot[d.choice] ? d.choice : labels[0]
      similarPairs.push({ a: first, b: labels.find((label) => label !== first) })
    }
    for (const pair of similarPairs) {
      const prior = failed.find(([, label]) => label === pair.a || label === pair.b)
      const redraw = prior ? prior[1] : d.choice === pair.b ? pair.a : pair.b
      const reason = pair.structureOverlap === undefined
        ? pair.critique || d.layoutDiversityEvidence
        : 'structureOverlap=' + pair.structureOverlap +
          ', polarityInvariantLayout=' + pair.polarityInvariantLayout +
          ', mobile structureOverlap=' + pair.narrow?.structureOverlap
      const evidence = [
        reason,
        ...(pair.reasons || []).map((item) => 'desktop ' + item),
        ...(pair.narrow?.reasons || []).map((item) => 'mobile ' + item),
      ]
      const correction = 'Repeated composition (' + evidence.join(', ') +
        '). Change the first action, placement of the main subject, and mobile reading order.' +
        (s.craftLoop >= 3
          ? ' Sketch a different starting unit or reverse the decision. Retest the same hard case. Keep access to the original action.'
          : '')
      if (prior) prior[2] += '\n' + correction
      else failed.push([s.ballot[redraw], redraw, correction])
      warnings[s.ballot[redraw]] = prior ? prior[2] : correction
    }
    if (s.craftLoop) {
      assert(d.choice !== 'reject' || failed.length, 'Identify why the ballot was rejected')
      write(path.join(dest,'CRAFT_REVIEW.json'), {
        round: s.preChoiceRetries, admission: d.admission, diversity: d.layoutDiversityEvidence,
        repairs: failed.map(([,label,action])=>({label,action})),
      })
    }
    // A design repair must not consume the later engineering review budget.
    const canRepair = s.craftLoop
      ? s.preChoiceRetries < s.rounds
      : (s.preChoiceRetries || 0) < 1 && s.round < s.rounds
    if (failed.length && canRepair) {
      s.preChoiceRetries = (s.preChoiceRetries || 0) + 1
      if (!s.craftLoop) s.round++
      s.rework = {}
      const tasks = failed.map(([slotId, label, msg]) => {
        s.rework[slotId] = {
          ...(s.craftLoop ? {
            previousViews: requiresKit(s)
              ? conceptViews(s, slotId, s.concepts[slotId])
              : s.publicViews[label],
            ...(s.craftLoop >= 3 && d.admission[label].reading.verdict === 'portable'
              ? { repairForm: hash(png(s.concepts[slotId].screen).data) } : {}),
            ...(d.admission[label].craftReview.mobile.status === 'repair'
              ? { repairMobile: hash(png(s.concepts[slotId].mobile).data) } : {}),
          } : {}),
          correction: msg,
          inspection: s.concepts[slotId].inspection,
          previous: s.concepts[slotId].screen,
          ...(s.concepts[slotId].editable
            ? { editable: s.concepts[slotId].editable }
            : {}),
          digest: fastProposalDigest(s.concepts[slotId]),
        }
        delete s.concepts[slotId]
        return slotId
      })
      // Keep the legacy label-keyed snapshot for persisted session readers.
      // Rebuild it from the authoritative slot corrections after reshuffling.
      s.priorDefects = anonymousPriorDefects(s)
      return beginAuthors(s, tasks)
    }
    if ((s.craftLoop && failed.length) || (!s.manual && similarPairs.length) ||
        (d.choice === 'reject' && failed.length === labels.length)) {
      s.blockers = failed.map(([, label, msg]) => label + ': ' + msg)
      return next(s, 'blocked', [])
    }
    if (Object.keys(warnings).length) s.choiceWarnings = warnings
    else delete s.choiceWarnings
    delete s.priorDefects
    const selected = s.ballot[d.choice]
    if (hasBenchmark(s)) {
      s.benchmark.recommendation = selected
      const targets = Object.keys(s.concepts)
        .filter((key) => !s.benchmark.compare[key])
        .sort()
      return next(s, 'compare', targets.map((key) => key.replace('author-', 'compare-')))
    }
    return finishFastBallot(s, dest, similarPairs.length ? undefined : selected)
  }
  if (role === 'build') {
    journeyMap(d.implemented)
    if (d.blocked.length) {
      s.blockers = d.blocked
      return next(s, 'blocked', [])
    }
    const dir = inside(source, d.source)
    d.source = path.join(dest, 'product')
    const tree = snapshot(dir, d.source)
    if (requiresKit(s))
      require('./preflight').verify(s.kits[s.selectedId], d.source, true)
    inside(d.source, d.entry)
    if (s.game) games.build(s.game, d.source, d.entry)
    const prodScan = scanSource(d.source, s.brief, {
      production: true,
      archetype: s.selected.designConcept.compositionArchetype,
      brandMarkStyle: s.selected.designConcept.brandMarkStyle,
      fixedMark: s.fixedMark,
    })
    checkVisualDefaults(prodScan)
    assert(
      !prodScan.demoCopy.length,
      'Demo/prototype copy found in product build (' +
        prodScan.demoCopy[0] +
        '). Ship a complete production application without concept/illustrative disclaimers.',
    )
    assert(
      !prodScan.stubs.length,
      'Unfinished prototype stub found in product build (' +
        prodScan.stubs[0] +
        '). Replace alert()/TODO/empty handlers with complete working functionality.',
    )
    const comp = s.discovery.appCompleteness
    assert(
      Object.keys(d.implementedFlows || {}).length >= comp.coreFlows.length,
      'Implement every coreFlow from discovery.appCompleteness (full production app required)',
    )
    assert(
      d.realItemCount >= comp.minRealItems,
      'Provide a complete realistic dataset (>= ' + comp.minRealItems + ' real items)',
    )
    assert(
      d.persistenceVerified === true,
      'Verify real client/app state persistence across reload before submitting build',
    )
    let captures = [],
      views = []
    const assertedStateIds = new Set()
    const observed = []
    d.proofs = d.proofs.map((file, i) => {
      const proof = inside(source, file),
        dst = path.join(dest, 'proof-' + i)
      snapshot(proof, dst)
      const r = read(inside(dst, 'report.json'))
      assert(
        r.passed === true &&
          !r.errors.length &&
          r.source === hash(JSON.stringify(tree)) &&
          r.states.length,
        'Failed or stale runtime evidence',
      )
      if (s.game && r.kind === 'engine') games.proof(s.game, r, dst)
      views.push(...visual.frames(dst, r))
      const keys = new Set()
      for (const view of r.states) {
        const shot = inside(dst, view.file)
        assert(hash(fs.readFileSync(shot)) === view.digest, 'Capture changed')
        png(shot)
        captures.push(shot)
        if (view.assertions?.length) {
          keys.add(view.id)
          assertedStateIds.add(view.id)
          if (r.kind === 'runtime' && (r.plan?.entry || 'index.html') === d.entry)
            observed.push({id:view.id, assertions:view.assertions, width:png(shot).width})
        }
      }
      return {
        path: dst,
        kind: r.kind,
        entry: r.plan?.entry || 'index.html',
        states: [...keys],
        widths: r.states.map((v) => v.width),
      }
    })
    assert(
      assertedStateIds.size >= 3,
      'Full production build requires >= 3 distinct asserted interactive flow states in probe proofs (not a 1-click demo)',
    )
    if (fullWeb) coverage.delivered(comp, d, observed)
    const allowItalic = /\bitalic\b|курсив/i.test(s.brief || '')
    assert(
      s.craftLoop || allowItalic ||
        !views.some((v) =>
          (v.signals || []).some((sig) => sig.name === 'display-italic'),
        ),
      'Display italic typography detected in live rendered DOM. Remove italics from display headings.',
    )
    assert(
      ids(s).every((key) => d.proofs.some((r) => r.states.includes(key))),
      'Supply tested assertions for each journey',
    )
    for (const target of s.discovery.targets) {
      if (target.runtime === 'browser')
        assert(
          d.proofs.some(
            (r) =>
              r.kind === 'runtime' &&
              r.entry === d.entry &&
              r.widths.some((w) => w < 700) &&
              r.widths.some((w) => w >= 700),
          ),
          'Browser needs desktop and mobile evidence for the entry',
        )
      else
        assert(
          d.proofs.some((r) => r.kind === target.runtime),
          'Missing ' + target.runtime + ' evidence',
        )
    }
    s.blockers = []
    if(s.trace)screenEvidence.archive(s,d,source,dest,false)
    s.candidate = {
      ...d,
      captures,
      visual: { views, ...(s.craftLoop
        ? { reviewRequired: true }
        : { slop: views[0]?.file ? inspect(views[0].file).slopScore : null }) },
    }
    s.reviews = {}
    return next(s, 'review', ['art', 'technical'])
  }
  if (['art', 'technical'].includes(role)) {
    if (role === 'art' && s.craftLoop) {
      const repairs = s.craftLoop >= 2 ? structural.review(d, s.game, s.craftLoop) : craft.review(d, s.field.portfolio)
      if (hasBenchmark(s)) {
        const { kit, order, evidence, baseline } = reviewEvidence(root, s, s.selectedId, role)
        if (!require('./benchmark').validate('compare', kit.kind, d.benchmark, order, evidence, baseline))
          repairs.push(reviewCorrection(d.benchmark))
      }
      assert(!repairs.length || d.verdict !== 'accept', 'Cannot accept an unresolved craft repair')
      d.actions.push(...repairs)
    }
    if (role === 'art' && d.verdict === 'accept')
      assert(
        d.fidelity && d.antiSlopPassed && d.craftCohesion,
        'Cannot accept with unresolved fidelity, anti-slop, or craft cohesion failure',
      )
    if (role === 'technical' && d.verdict === 'accept')
      assert(
        d.inferredVerified && d.productionComplete,
        'Verify the inferred improvement and full production completeness before accepting',
      )
    if (d.verdict !== 'accept')
      assert(d.actions.length, 'Propose actionable fixes')
    s.reviews[role] = d
    if (!s.pending.length) {
      s.history.push({ candidate: s.candidate, reviews: s.reviews })
      if (s.reviews.art?.verdict === 'reject') return repeat(s)
      if (Object.values(s.reviews).every((r) => r.verdict === 'accept')) {
        s.best = s.candidate
        return next(s, 'complete', [])
      }
      if (s.round < s.rounds) {
        s.round++
        return next(s, 'build')
      }
      s.blockers = [
        'Review failed and budget exhausted',
        ...Object.values(s.reviews).flatMap((r) => r.actions || []),
      ]
      return next(s, s.best ? 'complete' : 'blocked', [])
    }
  }
}
function accept(s, role, id, d, source, dest, actor, root) {
  const archive = (rel, name, image = false) => {
    const src = inside(source, rel),
      dst = path.join(dest, name)
    if (image) png(src)
    fs.copyFileSync(src, dst, fs.constants.COPYFILE_EXCL)
    return dst
  }
  if (isStudioV3(s)) {
    return studioV3.accept(s, role, id, d, source, dest, actor, root, archive, { next, choose })
  }
  if (isStudioV2(s)) {
    return studioV2.accept(s, role, id, d, source, dest, actor, root, archive, { next, choose })
  }
  if (
    d.editable !== undefined &&
    ['aesthetic', 'identity', 'author'].includes(role)
  )
    require('./sources').archive(d, source, dest)
  if(s.trace && (role==='compare'||role==='art'||(role==='experience'&&s.expand))){
    const target=screenEvidence.reviewTarget(s,role,id)
    screenEvidence.review(target.decisionFile,d.decisionReview,d.verdict==='accept')
    write(path.join(dest,'decision-review.json'),d.decisionReview)
    if(role==='compare')delete d.decisionReview
  }
  if(s.scouting && role==='research') scouting.archive(s,d,source,dest)
  if(s.workflow && role==='portfolio'){
    workflow.review(s,d)
    if(d.revise){
      s.researchCorrection=d.revise
      delete s.portfolioIndex
      delete s.scoutCounts
      delete s.field
      return next(s,'research')
    }
    delete s.researchCorrection
    if(s.editorial) return next(s,'editor')
    return begin(s)
  }
  if (isFast(s))
    return acceptFast(s, role, id, d, source, dest, actor, root, archive)
  const journeyMap = (m) =>
    assert(
      ids(s).every((i) => Object.hasOwn(m, i)),
      'Missing journey id',
    )
  if (role === 'discover') {
    assert(
      distinct(d.journeys.map((j) => j.id)) &&
        d.journeys.every((j) => slug(j.id)),
      'Unique journey IDs required',
    )
    assert(
      d.surfaces.every((item) => d.targets.some((t) => t.surface === item)),
      'Map all surfaces explicitly',
    )
    if (s.game) games.discover(s.game, d)
    s.discovery = d
    write(path.join(dest, 'PRODUCT_UNDERSTANDING.json'), d)
    s.blockers = d.targets.flatMap((t) => t.unavailable)
    if (s.blockers.length) return next(s, 'blocked', [])
    next(s, s.scope === 'edit' && !s.expand ? 'plan' : 'research')
  } else if (role === 'research') {
    assert(
      ids(s).every((key) => d.workflows.some((w) => w.journey === key)),
      'Describe the object and consequence of every journey',
    )
    assert(
      d.investigations.length >= s.directions &&
        distinct(d.investigations.map((a) => a.question.trim().toLowerCase())),
      'Independent inquiries required',
    )
    assert(
      new Set(d.references.map((r) => r.discipline)).size >= 2,
      'Study more than one discipline',
    )
    for (const a of d.investigations)
      assert(
        distinct(a.sourceIds) &&
          a.sourceIds.every((k) => d.references.some((r) => r.id === k)),
        'Invalid source bundle',
      )
    assert(
      distinct(d.investigations.map((a) => a.sourceIds[0])),
      'Start from different works',
    )
    assert(distinct(d.references.map((r) => r.id)), 'Duplicate reference ID')
    d.references.forEach((r, i) => {
      r.image = archive(r.image, 'reference-' + i + '.png', true)
      r.areaSamples = sample(r.image).slice(0, 6)
      r.sha256 = hash(fs.readFileSync(r.image))
    })
    assert(
      distinct(d.references.map((r) => r.sha256)),
      'Need distinct visual sources',
    )
    if (s.standard) {
      benchmarks.study(d)
      write(path.join(dest, 'PRODUCT_COMPARISON.json'), d.products)
    }
    write(path.join(dest, 'DOMAIN_INTELLIGENCE.json'), {
      rules: d.domainRules,
      objects: d.objects,
      decisions: d.decisions,
      gaps: d.gaps,
      workflows: d.workflows,
      audience: d.audienceEvidence,
      opportunities: d.opportunities,
    })
    write(path.join(dest, 'VISUAL_FIELDWORK.json'), d.references)
    write(
      path.join(dest, 'REFERENCE_DECOMPOSITION.json'),
      d.references.map(
        ({
          id,
          region,
          observation,
          measurement,
          hypothesis,
          principle,
          impression,
          transfer,
          limit,
          sha256,
        }) => ({
          id,
          region,
          observation,
          measurement,
          hypothesis,
          principle,
          impression,
          transfer,
          limit,
          sha256,
        }),
      ),
    )
    if (s.game) games.research(d)
    if (s.game?.structural) archivePlan(d,source,dest,archive)
    else if (s.game?.portfolio || d.portfolio)
      validateAndArchivePortfolio(d.portfolio, source, archive)
    if (s.game?.ui) d.investigations.forEach(gameUi.sources)
    s.field = d
    if(s.workflow){
      workflow.portfolio(s,d,dest)
      return next(s,'portfolio')
    }
    if (s.editorial) next(s, 'editor')
    else begin(s)
  } else if (role === 'editor') {
    if (s.game?.previewFirst) games.previewPlan(d.needs)
    editorial.plan(s, d, dest, archive)
    if (s.standard) benchmarks.decisions(s.field, d)
    if (s.standard === 'game') {
      quality.validateArc(d.gameArc)
      require('./progression').plan(s.field, d.releasePlan)
    }
    if (s.expand) next(s, 'plan')
    else begin(s)
  } else if (role === 'aesthetic') {
    if (s.game?.scenePreview)
      require('./blender').archive(s.game, d, source, dest, true)
    if (s.preview) direction.study(s, id, d, archive, source)
    aesthetics.draw(s, id, d, dest, archive)
    if (!s.pending.length)
      next(
        s,
        'identity',
        Object.keys(s.atlases)
          .filter((k) => !s.concepts[k])
          .map((k) => k.replace('author-', 'identity-')),
      )
  } else if (role === 'bind') {
    if (s.lockedRules?.[id])
      assert(
        require('node:util').isDeepStrictEqual(s.lockedRules[id], d),
        'Preserve supplied rules without changes',
      )
    transfer.bind(s, id, d, dest)
    if (!s.pending.length)
      next(
        s,
        'identity',
        Object.keys(s.bindings)
          .filter((k) => !s.concepts[k])
          .map((k) => k.replace('author-', 'identity-')),
      )
  } else if (role === 'identity') {
    const rules = s.bindings?.[id.replace('identity-', 'author-')]
    if (rules) transfer.lock(rules, d.decisions)
    studio.identity(s, id, d, dest, archive)
    if (!s.pending.length) {
      const slots = Object.keys(s.identities).filter(
        (k) => !Object.hasOwn(s.concepts, k),
      )
      if (s.scope === 'design' || previewFirst(s)) {
        for (const slot of slots) s.makers[slot] = { experiments: [] }
        next(s, 'author', slots)
      } else
        next(
          s,
          'maker',
          slots.map((k) => k.replace('author-', 'maker-')),
        )
    }
  } else if (role === 'maker') {
    const slot = id.replace('maker-', 'author-')
    if (previewFirst(s))
      assert(
        s.selected && s.selectedId === slot,
        'Only test the selected direction',
      )
    const previous = Object.values(s.makers).flatMap((m) => m.experiments)
    const used = new Set(
      [
        ...s.field.references.map((r) => r.image),
        ...previous.flatMap((e) => e.drawings.map((sketch) => sketch.file)),
      ].map((image) => hash(png(image).data)),
    )
    const assigned = s.field.investigations[Number(id.split('-')[1]) - 1]
    if (s.game?.reading && assigned?.study) readings.confirm(assigned.study, d)
    if (s.game?.playtest && assigned?.study)
      assert(
        [assigned.study.gameSource, assigned.study.levelSource].every((link) =>
          d.experiments[0].techniqueSources.includes(link),
        ),
        'Apply the assigned game and level studies',
      )
    for (const [i, e] of d.experiments.entries()) {
      assert(
        !assigned ||
          assigned.sourceIds
            .slice(0, 2)
            .every((key) => e.evidence.some((o) => o.id === key)),
        'Investigate assigned sources',
      )
      assert(
        ids(s).includes(e.journey),
        'Attach the component to a real journey',
      )
      assert(
        new Set(e.evidence.map((o) => o.id)).size >= 2 &&
          e.evidence.every((o) =>
            s.field.references.some((r) => r.id === o.id),
          ),
        'Study two real references',
      )
      for (const source of e.techniqueSources) {
        if (source.startsWith('supplied:'))
          assert(
            s.field.references.some((r) => r.id === source.slice(9)),
            'Unknown supplied source',
          )
        if (source.startsWith('https:'))
          assert(new URL(source).protocol === 'https:', 'Invalid source')
      }
      for (const [j, sketch] of e.drawings.entries()) {
        sketch.file = archive(
          sketch.file,
          'component-' + i + '-' + j + '.png',
          true,
        )
        const fingerprint = hash(png(sketch.file).data)
        assert(
          !used.has(fingerprint) &&
            !s.field.references.some(
              (r) => r.sha256 === hash(fs.readFileSync(sketch.file)),
            ),
          'Draw independent component alternatives',
        )
        used.add(fingerprint)
      }
      assert(
        distinct(e.drawings.map((sketch) => sketch.construction.trim())),
        'Different constructions required',
      )
      const folder = inside(source, e.trial)
      e.trial = path.join(dest, 'mechanism-' + i)
      snapshot(folder, e.trial)
      const native = /^godot$/i.test(s.game?.engine)
      const { spec, receipt } = native
        ? godot.verify(e.trial)
        : lab.inspect(e.trial)
      const implementation = native
        ? path.join(e.trial, 'study.gd')
        : path.join(e.trial, 'build-' + e.selected, 'index.html')
      if (s.preview === 'quick' && !s.game)
        assert(
          Object.hasOwn(s.selected.components, e.element),
          'Test the exact selected component name',
        )
      assert(
        spec.id === e.technique && spec.variants[e.selected],
        'Choose a tested technique and variant',
      )
      assert(
        !previous.some(
          (other) =>
            other.receipt === receipt ||
            hash(fs.readFileSync(other.implementation)) ===
              hash(fs.readFileSync(implementation)),
        ),
        'Develop a different mechanism, not the same tested implementation',
      )
      e.receipt = receipt
      e.implementation = implementation
      e.visual = native
        ? path.join(e.trial, 'test-' + e.selected + '.json')
        : path.join(e.trial, 'test-' + e.selected, 'report.json')
    }
    if (s.game?.playtest) games.play(d, /^godot$/i.test(s.game.engine))
    s.makers ??= {}
    s.makers[slot] = d
    if (previewFirst(s)) return next(s, 'craft')
    if (!s.pending.length)
      next(
        s,
        'author',
        Object.keys(s.makers).filter((k) => !Object.hasOwn(s.concepts, k)),
      )
  } else if (role === 'author') {
    const own = s.makers[id]
    assert(
      own &&
        own.experiments.every((e) => Object.hasOwn(d.components, e.element)),
      'Carry tested elements into the board by exact name',
    )
    const bundle = s.field.investigations?.[Number(id.split('-')[1]) - 1]
    assert(
      !bundle ||
        bundle.sourceIds
          .slice(0, 2)
          .every((k) => Object.hasOwn(d.references, k)),
      'Investigate assigned sources',
    )
    assert(
      Object.keys(d.references).every((ref) =>
        s.field.references.some((r) => r.id === ref),
      ),
      'Cite fieldwork IDs',
    )
    assert(
      !Object.values(s.concepts).some(
        (c) =>
          c.thesis === d.thesis ||
          (c.composition === d.composition && c.interaction === d.interaction),
      ),
      'Revisit the concept, a recolor is insufficient',
    )
    for (const name of ['screen', 'toolkit'])
      d[name] = archive(d[name], name + '.png', true)
    d.trials.forEach(
      (t, i) => (t.image = archive(t.image, 'trial-' + i + '.png', true)),
    )
    if (s.studio) studio.boards(s, id, d, archive)
    if (s.game) games.author(s, id, d)
    if (s.game?.portfolio || s.field?.portfolio) {
      for (const [roleKey, face] of Object.entries(d.typography || {})) {
        if (typeof face === 'string')
          assert(
            !SYS_FONT_RE.test(face.trim()),
            'Game typography "' +
              roleKey +
              '" must use real loaded or authored game typography, never raw Arial/Helvetica/Georgia/system-ui',
          )
      }
      if (s.game?.structural) structural.trace(s.field.portfolio,d.compositionProvenance)
      else validateAuthorProvenanceAndPalette(s.field?.portfolio, d)
    }
    if (s.editorial) editorial.views(s, id, d, source, dest, archive)
    if (s.game?.previewFirst) games.preview(d)
    if (s.game?.playtest) games.hud(s.game, d, archive)
    if (s.game?.ui) gameUi.stateProof(s.game, d, archive, bundle)
    if (s.game?.scenePreview)
      require('./blender').archive(s.game, d, source, dest)
    if (s.visual) visual.alternative(s, id, d, archive)
    if (s.atlases) aesthetics.trace(s.atlases[id], d, dest)
    if (s.bindings?.[id]) {
      assert(
        Object.values(s.bindings[id]).every((r) =>
          Object.hasOwn(d.references, r.sourceId),
        ),
        'Cite every bound source',
      )
      transfer.verify(s.bindings[id], d, dest)
    }
    const signature = (file) => hash(png(file).data)
    assert(
      signature(d.screen) !== signature(d.toolkit) &&
        distinct(d.trials.map((t) => signature(t.image))),
      'Require distinct trials and boards',
    )
    assert(
      !Object.values(s.concepts).some(
        (c) => signature(c.screen) === signature(d.screen),
      ),
      'Duplicate screen',
    )
    write(path.join(dest, 'COLOR_DIRECTION.json'), {
      roles: d.colors,
      pairs: colors(d.colors),
      trials: d.trials,
      rejected: d.rejected,
    })
    write(path.join(dest, 'VISUAL_GRAMMAR.json'), {
      type: d.typography,
      components: d.components,
      geometry: d.geometry,
      states: d.interaction,
      responsive: d.responsive,
      materials: d.materials,
    })
    if(s.trace)screenEvidence.archive(s,d,source,dest,true)
    s.concepts[id] = d
    if (!s.pending.length)
      ballot(
        root,
        s,
        Object.fromEntries(
          Object.entries(s.concepts).map(([id, c]) => [
            id,
            conceptViews(s, id, c),
          ]),
        ),
      )
  } else if (role === 'critic') {
    assert(
      digest(path.dirname(Object.values(s.publicViews)[0][0])) === s.blindHash,
      'Ballot changed',
    )
    const admission = {}
    for (const [label, v] of Object.entries(d.assessment)) {
      const issues = s.game?.ui
        ? gameUi.objections(
            v.interfaceRead,
            s.concepts[s.ballot[label]],
            s.game.mobile,
          )
        : []
      if (!issues.length || v.decision !== 'revise') visual.check(v)
      admission[label] = {
        decision: issues.length ? 'revise' : v.decision,
        action: [visual.correction(v), ...issues].join('\n'),
        structure: !v.tests.composition.passed,
        repairStage: v.repairStage || (issues.length ? 'author' : undefined),
      }
    }
    if (!editorial.retry(s, { admission }, next)) next(s, 'jury')
  } else if (role === 'jury') {
    assert(
      digest(path.dirname(Object.values(s.publicViews)[0][0])) === s.blindHash,
      'Ballot changed',
    )
    const labels = Object.keys(s.ballot)
    assert(
      labels.every((k) => Object.hasOwn(d.observations, k)) &&
        [...labels, 'tie', 'reject'].includes(d.choice),
      'Use ballot labels, tie or reject',
    )
    const selected = s.ballot[d.choice]
    if (s.ballot.A === 'candidate' || s.ballot.A === 'incumbent') {
      if (selected === 'candidate') return admit(s, s.candidate)
      if (d.choice === 'reject') {
        delete s.best
        return repeat(s)
      }
      return next(s, 'complete', [])
    }
    if (s.preview === 'quick' && s.visual && d.admission) direction.admit(s, d)
    else if (s.game?.playtest && d.admission)
      for (const entry of Object.values(d.admission))
        assert(
          entry.decision !== 'pass' ||
            (!entry.gameFit.unnecessaryUi.length &&
              !entry.gameFit.interfaceFit?.defects.length),
          'Remove unnecessary play UI or request revision',
        )
    quality.review(s, d)
    if (s.editorial && editorial.retry(s, d, next)) return
    if (d.choice === 'reject') {
      repeat(s)
      if (['maker', 'identity', 'bind', 'aesthetic'].includes(s.stage))
        s.inquiry =
          'Find new evidence and address this failed comparison: ' + d.reason
      return
    }
    const collisions = s.scouting && d.openingPairs ? scouting.contrasts(labels,d.openingPairs) : []
    const issue = collisions.map(p=>p.critique).join(' ') || (s.studio
      ? studio.challenge(s, d) || quality.collision(s, d)
      : !d.distinctPremises)
    if (issue && s.round >= s.rounds) {
      s.blockers = [
        'The proposals still use the same structure and interaction',
      ]
      return next(s, s.best ? 'complete' : 'blocked', [])
    }
    if (issue) {
      const keep = selected || s.ballot.A
      retain(s, keep)
      s.round++
      s.inquiry =
        'Re-examine a different decision, representation and interaction. ' +
        s.discovery.journeys[s.round % s.discovery.journeys.length].goal
      if (s.studio) s.inquiry += ' ' + issue
      return begin(s, s.directions + s.round)
    }
    if (s.manual) {
      choice.present(s, dest, selected)
      return next(s, 'choice', ['select'])
    }
    choose(s, selected || s.ballot.A)
  } else if (role === 'craft') {
    if (d.verdict === 'reject') return repeat(s)
    assert(
      new Set(d.comparisons.map((c) => c.sourceId)).size >= 2 &&
        d.comparisons.every((c) =>
          s.field.references.some((r) => r.id === c.sourceId),
        ),
      'Cite two inspected works',
    )
    const folder = inside(source, d.study)
    d.study = path.join(dest, 'study')
    snapshot(folder, d.study)
    if (s.scope === 'design')
      assert(d.method === 'board', 'Use board evidence for static design')
    if (d.supplements) {
      assert(
        d.method === 'board' &&
          distinct(d.supplements.map((x) => x.name.toLowerCase())),
        'Provide unique static additions',
      )
      const seen = new Set(
        ['screen', 'mobile', 'secondary', 'toolkit', 'structure'].map((k) =>
          hash(png(s.selected[k]).data),
        ),
      )
      for (const item of d.supplements) {
        assert(slug(item.name), 'Use portable supplement names')
        item.file = archive(item.file, 'extra-' + item.name + '.png', true)
        const digest = hash(png(item.file).data)
        assert(!seen.has(digest), 'Redraw the additional state')
        seen.add(digest)
      }
    }
    if (d.method === 'board') {
      require('./proofs').verify(
        s,
        d,
        read(inside(d.study, 'board-proof.json')),
      )
    } else if (d.method === 'browser') {
      const report = read(inside(d.study, 'study.json'))
      assert(
        report.passed &&
          !report.errors.length &&
          report.variants.length >= 2 &&
          report.variants[d.winner],
        'Fix the study before approval',
      )
      for (const v of report.variants) {
        assert(
          v.controls.length && v.views.length >= 2,
          'Missing views or controls',
        )
        for (const shot of [...v.views, ...v.controls.flatMap((c) => c.states)])
          assert(
            hash(fs.readFileSync(inside(d.study, shot.file))) === shot.sha256,
            'Changed trial',
          )
      }
      assert(
        Object.values(d.colors).every((c) =>
          Object.values(report.variants[d.winner].tokens).includes(c),
        ),
        'Colors must come from the chosen trial',
      )
    } else {
      const images = Object.keys(files(d.study)).filter((f) =>
        f.endsWith('.png'),
      )
      assert(images.length >= 2, 'Require equivalent rendered trials')
      images.forEach((f) => png(inside(d.study, f)))
    }
    write(path.join(dest, 'COLOR_DIRECTION.json'), {
      ...d,
      metrics: colors(d.colors),
    })
    s.craft = d
    if (s.scope === 'design') next(s, 'review', ['art'])
    else next(s, 'plan')
  } else if (role === 'plan') {
    journeyMap(d.tests)
    s.plan = d
    if (s.selected)
      fs.writeFileSync(
        path.join(dest, 'DESIGN.md'),
        [
          '# ' + s.selected.thesis,
          s.selected.perception,
          s.selected.composition,
          '## Visual contract',
          '```json',
          JSON.stringify(
            {
              editorial: editorial.publicBrief(s),
              boards: s.selected,
              decisions: s.craft,
              inventory: s.discovery.inventory,
            },
            (key, value) =>
              typeof value === 'string' && path.isAbsolute(value)
                ? path.basename(value)
                : value,
            2,
          ),
          '```',
        ].join('\n\n'),
      )
    next(s, 'build')
  } else if (role === 'build') {
    journeyMap(d.implemented)
    if (s.studio && s.selected?.layerTrace)
      assert(
        Object.keys(s.selected.transfer || s.selected.layerTrace).every((key) =>
          Object.hasOwn(d.boardTrace, key),
        ),
        'Trace each implemented visual layer',
      )
    if (s.selected?.applications)
      assert(
        Object.keys(s.selected.applications).every((k) =>
          Object.hasOwn(d.boardTrace, k),
        ),
        'Trace each drawn element to implementation',
      )
    for (const e of s.makers?.[s.selectedId]?.experiments || [])
      assert(
        Object.hasOwn(d.boardTrace, e.element),
        'Trace each custom element into the working product',
      )
    if (d.blocked.length) {
      s.blockers = d.blocked
      s.reviews = {}
      return next(s, 'edit')
    }
    const dir = inside(source, d.source)
    d.source = path.join(dest, 'product')
    const tree = snapshot(dir, d.source)
    inside(d.source, d.entry)
    if (s.game) games.build(s.game, d.source, d.entry)
    let captures = [],
      views = []
    d.proofs = d.proofs.map((file, i) => {
      const proof = inside(source, file),
        dst = path.join(dest, 'proof-' + i)
      snapshot(proof, dst)
      const r = read(inside(dst, 'report.json'))
      if (s.game && r.kind === 'engine') games.proof(s.game, r, dst)
      const progression =
        s.standard === 'game' && r.kind === 'engine' && r.progression
          ? require('./progression').verify(r, dst)
          : undefined
      assert(
        r.passed === true &&
          !r.errors.length &&
          r.source === hash(JSON.stringify(tree)) &&
          r.states.length,
        'Failed or stale runtime evidence',
      )
      if (s.game && r.kind === 'engine') games.proof(s.game, r, dst)
      if (s.visual) views.push(...visual.frames(dst, r))
      const keys = new Set()
      for (const view of r.states) {
        const shot = inside(dst, view.file)
        assert(hash(fs.readFileSync(shot)) === view.digest, 'Capture changed')
        png(shot)
        captures.push(shot)
        if (view.assertions?.length) keys.add(view.id)
      }
      return {
        path: dst,
        ...(progression
          ? {
              progression,
              coverage: require('./progression').range(s.editor.releasePlan, r),
            }
          : {}),
        kind: r.kind,
        entry: r.plan?.entry || 'index.html',
        states: [...keys],
        widths: r.states.map((v) => v.width),
      }
    })
    if (s.standard === 'game')
      assert(
        d.proofs.some((p) => p.progression),
        'Supply a tested progression trace for the game',
      )
    assert(
      ids(s).every((key) => d.proofs.some((r) => r.states.includes(key))),
      'Supply tested assertions for each journey',
    )
    if (s.game)
      assert(
        ids(s).every((key) =>
          d.proofs.some((r) => r.kind === 'engine' && r.states.includes(key)),
        ),
        'Verify every game journey inside the engine',
      )
    for (const target of s.discovery.targets) {
      if (target.runtime === 'browser')
        assert(
          d.proofs.some(
            (r) =>
              r.kind === 'runtime' &&
              r.entry === d.entry &&
              r.widths.some((w) => w < 700) &&
              r.widths.some((w) => w >= 700),
          ),
          'Browser needs desktop and mobile evidence for the entry',
        )
      else
        assert(
          d.proofs.some((r) => r.kind === target.runtime),
          'Missing ' + target.runtime + ' evidence',
        )
    }
    s.blockers = []
    if (s.selected?.applications)
      aesthetics.implementation(s.selected, d.rendered, captures, dest)
    if (s.editorial) editorial.verifyBuild(s, d, captures, dest)
    if(s.trace)screenEvidence.archive(s,d,source,dest,false)
    s.candidate = { ...d, captures }
    if (s.visual) {
      const alt = s.selected.alternative
      s.candidate.visual = visual.release(
        views,
        {
          desktop: s.selected.trials[alt.trial].image,
          mobile: alt.mobile,
        },
        !!s.explicitChoice,
      )
    }
    s.reviews = {}
    next(
      s,
      'review',
      s.scope === 'edit'
        ? ['technical', 'experience']
        : judges.filter((x) => x !== 'finish' || s.visual),
    )
  } else if (role === 'challenge') {
    const { views } = s.candidate.visual
    const pair = {}
    for (const key of ['desktop', 'mobile']) {
      const original = views.find(
        (v) => v.structure && v.width < 700 === (key === 'mobile'),
      )
      assert(original, 'Missing first view for ' + key)
      pair[key] = d[key] = archive(d[key], key + '.png', true)
      visual.compareLayout(original.file, pair[key])
    }
    const proof = visual.release(views, pair, !!s.explicitChoice)
    assert(
      !proof.horizontalBreaks?.matched,
      'Recompose the major horizontal divisions',
    )
    s.candidate = { ...s.candidate, visual: proof }
    s.reviews = { ...s.reviews }
    delete s.reviews.finish
    next(s, 'review', ['finish'])
  } else if (judges.includes(role)) {
    if (s.standard === 'game' && role === 'technical' && d.verdict === 'accept')
      require('./progression').replay(d.replay)
    if (s.standard && role === 'experience') {
      benchmarks.review(s, d)
      if (d.verdict === 'accept') s.candidate.improvements = d.benchmarkReview
    }
    if (s.editorial && role === 'art' && d.verdict === 'accept')
      editorial.verifyReview(s, d)
    if (role === 'art' && s.selected?.applications && d.verdict === 'accept') {
      aesthetics.checkInventory(s.discovery.inventory, d.continuity)
      assert(
        d.synthesis.original &&
          Object.values(d.continuity).every((x) => x.preserved),
        'Rework derivative direction or lost component identity',
      )
    }
    if (role === 'art' && s.selected?.transfer && d.verdict === 'accept')
      assert(
        Object.values(d.transferReview).every((v) => v.visible),
        'Cannot accept unresolved reference substitutions',
      )
    if (role !== 'finish' && d.verdict !== 'accept')
      assert(d.actions.length, 'Propose actionable fixes')
    if (s.scope === 'design') {
      s.designReview = d
      if (d.verdict === 'accept') return next(s, 'design-ready', [])
      repeat(s)
      s.inquiry = 'Rework boards: ' + d.actions.join(' ')
      return
    }
    if (role === 'finish') {
      const assessment = visual.checkFinish(d, s.candidate.visual)
      const passed = assessment.decision === 'pass'
      s.reviews.finish = {
        ...assessment,
        verdict: passed ? 'accept' : 'revise',
        actions: passed ? [] : [visual.correction(assessment)],
      }
    } else s.reviews[role] = d
    if (!s.pending.length) {
      s.history.push({ candidate: s.candidate, reviews: s.reviews })
      if (s.reviews.art?.verdict === 'reject') {
        repeat(s)
        if (['maker', 'identity', 'bind', 'aesthetic'].includes(s.stage))
          s.inquiry =
            'Rebuild the representation from the task. Rejected premise: ' +
            s.reviews.art.actions.join(' ')
        return
      }
      if (Object.values(s.reviews).some((r) => r.verdict !== 'accept')) {
        if (
          s.round < s.rounds &&
          s.reviews.finish?.missing &&
          s.candidate.visual?.horizontalBreaks?.matched &&
          ['art', 'experience', 'technical'].every(
            (k) => s.reviews[k]?.verdict === 'accept',
          ) &&
          [true, false].every((phone) =>
            s.candidate.visual.views.some(
              (v) => v.width < 700 === phone && v.structure && v.quiet,
            ),
          )
        ) {
          s.round++
          return next(s, 'challenge')
        }
        if (s.round < s.rounds) return next(s, 'edit')
        if (!s.best)
          s.blockers = [
            'Review failed and budget exhausted',
            ...Object.values(s.reviews).flatMap((r) => r.actions || []),
          ]
        return next(s, s.best ? 'complete' : 'blocked', [])
      }
      if (s.best) {
        if (
          !same(
            s.best.proofs.map((r) => r.states),
            s.candidate.proofs.map((r) => r.states),
          ) ||
          s.best.captures.length !== s.candidate.captures.length
        ) {
          s.blockers = ['Unmatched retest. Retaining accepted version.']
          return next(s, 'complete', [])
        }
        return ballot(root, s, {
          incumbent: s.best.captures,
          candidate: s.candidate.captures,
        })
      }
      admit(s, s.candidate)
    }
  } else if (role === 'edit') {
    if (
      s.visual &&
      s.reviews.finish?.verdict === 'revise' &&
      s.round < s.rounds
    )
      assert(
        d.changes.some((c) => c.operation !== 'PRESERVE'),
        'Address the independent visual review',
      )
    if (
      d.changes.every((c) => c.operation === 'PRESERVE') ||
      s.round >= s.rounds
    ) {
      if (!s.best) s.blockers = ['No accepted candidate']
      return next(s, s.best ? 'complete' : 'blocked', [])
    }
    if (s.scope !== 'edit' && d.changes.some((c) => c.operation === 'RETHINK'))
      return repeat(s)
    s.round++
    s.edit = d
    next(s, 'build')
  }
}
function submit(root, id, file, actor, mode) {
  root = fs.realpathSync(root)
  const lock = path.join(root, '.writing')
  fs.mkdirSync(lock)
  try {
    const s = load(root)
    const before=s.log.length
    // Upgrade an old run at a clean identity boundary without changing logged work.
    if (!s.bindings && s.stage === 'identity' && roleOf(id) === 'bind')
      next(
        s,
        'bind',
        s.pending.map((k) => k.replace('identity-', 'bind-')),
      )
    assert(
      s.pending.includes(id) ||
        (id === 'retry' && s.artDirection && s.stage === 'blocked' && s.blockedOn) ||
        id === 'explore' ||
        (id === 'select' && isStudioV3(s) && ['choice-kit', 'choice-screen'].includes(s.stage)) ||
        (id === 'revise' && ['choice', 'choice-kit', 'choice-screen'].includes(s.stage)),
      'Unexpected submission',
    )
    if (id === 'retry') {
      studioV3.retry(s, file, actor, next)
    } else if (id === 'explore') {
      assert(
        ['craft', 'plan'].includes(s.stage) &&
          s.selected &&
          s.round < s.rounds &&
          file?.trim(),
        'Supply a new research question, a selection and remaining budget',
      )
      s.round++
      s.inquiry = file
      delete s.craft
      retain(s, s.selectedId)
      begin(s, s.directions + s.round)
    } else if (id === 'select' || id === 'revise') {
      if (isStudioV3(s)) {
        studioV3.handleGate(root, s, id, file, actor, { next, mode })
      } else if (isStudioV2(s)) {
        assert(s.stage === 'choice' && s.ballot, 'Studio choice not ready')
        if (id === 'revise') {
          assert(typeof actor === 'string' && actor.trim(), 'Supply design feedback before revising')
          const targets =
            file === 'all'
              ? Object.values(s.ballot.map)
              : [s.ballot.map[String(file || '').trim().toUpperCase()] || (Object.values(s.ballot.map).includes(file) ? file : null)]
          assert(targets.every(Boolean), 'Unknown candidate label: ' + file)
          s.rework ??= {}
          for (const slot of targets) {
            s.rework[slot] = { digest: s.concepts[slot].prototypeDigest, fix: actor.trim() }
          }
          delete s.selected
          delete s.selectedId
          delete s.explicitChoice
          next(s, 'studio', targets)
        } else if (file === 'auto') {
          const rec = s.criticReview?.recommended
          assert(rec && s.ballot.map[rec], 'No critic recommendation available')
          choose(s, s.ballot.map[rec])
        } else {
          const key = String(file || '').trim().toUpperCase()
          const slot = s.ballot.map[key]
          assert(slot, 'Unknown option label: ' + file)
          choose(s, slot)
          s.explicitChoice = key
        }
      } else {
      assert(
        s.stage === 'choice' &&
          digest(path.dirname(Object.values(s.publicViews)[0][0])) ===
            s.blindHash,
        'Ballot changed',
      )
      if (id === 'revise') {
        assert(
          (s.editorial || isFast(s)) &&
            typeof actor === 'string' &&
            actor.trim(),
          'Supply design feedback before redrawing',
        )
        assert(
          !mode ||
            (s.game && s.atlases && ['--play', '--boards'].includes(mode)),
          'Focused revisions require a game and --play or --boards',
        )
        if (mode === '--play') {
          assert(s.scope === 'product', 'Play revisions require engine trials')
          s.game.playtest = true
        }
        const targets =
          file === 'all' ? Object.values(s.ballot) : [choice.lookup(s, file).id]
        if (isFast(s)) {
          s.rework = {}
          s.preChoiceRetries = 0
          for (const targetId of targets) {
            s.rework[targetId] = {
              correction: actor.trim(),
              ...(requiresKit(s) ? { previousViews: conceptViews(s, targetId, s.concepts[targetId]) } : {}),
              inspection: s.concepts[targetId].inspection,
              previous: s.concepts[targetId].screen,
              ...(s.concepts[targetId].editable
                ? { editable: s.concepts[targetId].editable }
                : {}),
              digest: fastProposalDigest(s.concepts[targetId]),
            }
            delete s.concepts[targetId]
          }
          delete s.selected
          delete s.selectedId
          delete s.explicitChoice
          beginAuthors(s, targets)
        } else {
          editorial.reopen(
            s,
            targets.map((id) => [id, { action: actor.trim() }]),
            next,
            mode === '--play'
              ? 'maker'
              : mode === '--boards'
                ? 'author'
                : undefined,
          )
        }
      } else if (file === 'auto') {
        assert(
          s.presentation?.recommendation,
          'No single jury recommendation. Choose a displayed option.',
        )
        choose(s, s.presentation.recommendation)
      } else {
        const picked = choice.lookup(s, file)
        choose(s, picked.id)
        s.explicitChoice = picked.label
      }
      }
    } else {
      const role = roleOf(id),
        data = read(file)
      workflow.verify(s,id,actor)
      if(s.workflow) actor=actor.trim()
      if(!(s.workflow && role==='portfolio') && !isStudioV2(s) && !isStudioV3(s)) checkLive(
        role,
        data,
        s.studio,
        role === 'jury' &&
          Object.values(s.ballot).every((v) => v.startsWith('author-')),
        role === 'art' ? !!s.selected?.transfer : !!s.bindings?.[id],
        s.atlases && s.scope !== 'edit' ? s.discovery?.inventory || {} : null,
        editorial.spec(s),
      )
      assert(actor?.trim(), 'Identify the actual session')
      if (requiresKit(s)) actor = actor.trim()
      if (
        [
          ...(s.standard || requiresKit(s) || isStudioV2(s) || isStudioV3(s) ? ['research'] : []),
          'studio',
          'brand',
          'curator',
          'compose',
          'kit',
          'inspect',
          'compare',
          'editor',
          'critic',
          'challenge',
          'aesthetic',
          'identity',
          'maker',
          'author',
          'jury',
          ...judges,
        ].includes(role)
      )
        assert(
          !s.log.some(
            (e) =>
              e.actor === actor &&
              !workflow.canContinue(s,id,e) &&
              !(
                (['identity', 'author', 'maker'].includes(role) &&
                  ['aesthetic', 'identity', 'maker'].includes(e.role) &&
                  id.split('-')[1] === e.id.split('-')[1]) ||
                (isFast(s) && !requiresKit(s) && role === 'author' && e.role === 'author' && id === e.id)
              ),
          ),
          'Use a fresh independent context',
        )
      if (role === 'build')
        assert(
          !s.log.some(
            (e) =>
              e.actor === actor &&
              ['jury', 'critic', 'challenge', 'inspect', 'compare', ...judges].includes(e.role),
          ),
          'Reviewer cannot implement',
        )
      const dir = 'records/' + s.log.length + '-' + id + '-' + randomUUID(),
        dest = path.join(root, dir)
      fs.mkdirSync(dest, { recursive: true })
      s.pending = s.pending.filter((k) => k !== id)
      try {
        withImages(() =>
          accept(s, role, id, data, path.dirname(file), dest, actor, root),
        )
        write(path.join(dest, 'result.json'), data)
        const e = {
          role,
          id,
          actor,
          dir,
          digest: digest(dest),
          previous: s.head || '',
          time: new Date().toISOString(),
        }
        s.head = hash(JSON.stringify(e))
        s.log.push(e)
      } catch (e) {
        fs.rmSync(dest, { recursive: true, force: true })
        throw e
      }
    }
    workflow.record(s,id,before)
    if(s.workflow && ['complete','design-ready'].includes(s.stage)) workflow.audit(s)
    write(path.join(root, 'session.json'), s)
    return status(s)
  } finally {
    fs.rmdirSync(lock)
  }
}
function figmaPlan(root, stage) {
  root = fs.realpathSync(root)
  const s = load(root)
  assert(isStudioV3(s), 'figma-plan is available for AppForge 3.0 staged runs')
  const inferred = stage || (s.brandFirst && s.stage === 'choice-kit' ? 'brand' : s.compose ? 'compose' : 'kit')
  const plan = require('./figma-sync').generatePlan(root, s, inferred)
  s.figmaPlan = plan
  workflow.syncState(s)
  write(path.join(root, 'session.json'), s)
  return plan
}
function recordFigma(root, fileKey, url, stage, nodeId) {
  root = fs.realpathSync(root)
  const lock = path.join(root, '.writing')
  fs.mkdirSync(lock)
  try {
    const s = load(root)
    const st = stage || (s.brandFirst && s.stage === 'choice-kit' ? 'brand' : s.compose ? 'compose' : 'kit')
    const figma = require('./figma-sync').recordFigma(root, s, fileKey, url, st, nodeId)
    if (isStudioV3(s)) studioV3.refreshGalleries(root, s)
    workflow.syncState(s)
    write(path.join(root, 'session.json'), s)
    return figma
  } finally {
    fs.rmdirSync(lock)
  }
}
module.exports = { start, load, packet, submit, status, pack, assign, addMedia, figmaPlan, recordFigma }
