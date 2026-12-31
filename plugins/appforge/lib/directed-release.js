// Check reports against the exact artifact that will be shipped. Browser previews
// of the chosen identity never count as a native game's runtime evidence.
const path = require('node:path')
const { assert, inside, read, hash, files, write, snapshot, evidencePng: png } = require('./files')
const artwork = require('./artwork')
const release = require('./release-proof')

function kitScope(report, medium, readingOnly) {
  assert(report.medium === medium, 'Run kit-canvas-check for the requested medium')
  assert(
    !report.reading || (readingOnly && medium === 'web'),
    'Use --reading only when every journey is reading',
  )
  if (medium === 'web' && !readingOnly)
    assert(report.keyboardCheck?.interactiveCount > 0, 'Demonstrate the task with a live control')
  assert(report.kitCanvas && report.passed && report.blockingCount === 0, 'Fix the kit-canvas-check failures')
}

// A change of encoding, invisible RGB or a stray pixel cannot prove a second
// view. The critic replays the task to check the meaning of the change.
function changedPixels(a, b) {
  let changed = false
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3] && !b[i + 3]) continue
    if (a.readUInt32BE(i) === b.readUInt32BE(i)) continue
    if (changed) return true
    changed = true
  }
  return false
}

function screenFrames(frames) {
  for (const [label, before, after, width, height] of [
    ['desktop', frames.screen, frames.secondary, 1440, 900],
    ['phone', frames.mobile, frames.mobileSecondary, 390, 844],
  ]) {
    const a = png(before)
    const b = png(after)
    assert(
      [a, b].every((im) => im.width === width && im.height === height),
      'Capture both ' + label + ' states at ' + width + ' × ' + height,
    )
    assert(changedPixels(a.data, b.data), 'Show the changed ' + label + ' state of the same task')
  }
}

function engineering(report, directory, entry, kit = false) {
  const expected = kit ? [390, 1440] : [320, 390, 768, 1440]
  assert(
    report.mode === 'v3' &&
      !!report.kitCanvas === kit &&
      report.source === hash(JSON.stringify(files(directory))) &&
      report.entry === entry,
    'Use the current ' +
      (kit ? 'kit-canvas-check' : 'studio-check --v3') +
      ' report for this source and entry',
  )
  assert(
    report.passed === true &&
      report.blockingCount === 0 &&
      expected.every((w) =>
        report.states?.some(
          (row) => row.width === w && row.errors === 0 && row.overflow === false && row.fontFailures === 0,
        ),
      ) &&
      report.motionCheck?.reducedMotionSafe === true,
    'Check every target width, fonts and reduced motion',
  )
  assert(report.webfontCheck?.loadedFamilies?.length, 'Verify the approved local fonts in the actual runtime')
  assert(
    [390, 1440].every((w) => report.compositedContrast?.[w]?.failures?.length === 0),
    'Fix measured low contrast on layered text at desktop and phone sizes',
  )
  return {
    keyboard: report.keyboardCheck,
    fonts: report.webfontCheck.loadedFamilies,
    issues: report.advisoryIssues?.map(({ width, code, count }) => ({ width, code, count })),
  }
}

function presentation(report, brief, discovery, credits, manifest, context) {
  const comparison = require('./task-comparison')
  const peer = comparison.reference(context)
  const documentary =
    require('./commission').needsOpening(discovery) && discovery.visualEvidence === 'documentary'
  for (const row of report.states || []) {
    require('./design-review').enforce(row.presentation, brief, row.width + 'px')
    const extra = comparison.navigation(peer, row.presentation.lines, brief).filter((f) => f.blocking)
    assert(
      !extra.length,
      'Recheck route labels at ' + row.width + 'px: ' + extra.map((f) => f.evidence).join(', '),
    )
    // A later shot, full-page capture or thumbnail elsewhere cannot replace
    // the evidence approved on the actual first desktop and phone screens.
    if (documentary && [390, 1440].includes(row.width)) {
      const visible = row.presentation.media
      assert(
        visible.some((f) =>
          credits ? credits[manifest[f]]?.kind === 'photograph' : /\.(?:png|webp|avif|jpe?g)$/i.test(f),
        ),
        'Keep the approved photographic subject visible on arrival at ' + row.width + 'px',
      )
    }
  }
}
function evidence(discovery, game, d, src, product, dest, brief, credits, manifest, context) {
  const reports = d.proofs.map((file) => inside(src, file))
  const browser = discovery.gameSpec?.runtime !== 'engine'
  const report = browser && read(inside(src, d.engineeringCheck))
  const diagnostics = browser ? engineering(report, product, d.entry) : null
  const polish = browser && discovery.baseline
  if (polish)
    assert(report.polish?.previous, 'Inspect before and after with polish SOURCE ENTRY NEW_DIR PREVIOUS_DIR')
  if (browser && discovery.visualEvidence)
    presentation(
      report,
      brief,
      discovery,
      credits,
      manifest || (credits && require('./commission').needsOpening(discovery) ? files(product) : null),
      context,
    )
  const coverage = release.verify({
    discovery,
    game,
    source: product,
    entry: d.entry,
    proofs: reports,
    dest,
    brief,
    credits,
    paired: !!polish,
    feedback: d.feedback,
  })
  if (polish) {
    const ru = /[а-яё]/i.test(discovery.purpose + discovery.inventory[0].title)
    coverage.polish = require('./polish').admit(
      report,
      path.dirname(inside(src, d.engineeringCheck)),
      dest,
      ru,
    )
  }
  return { diagnostics, coverage }
}

function build(s, d, src, dest) {
  const source = path.join(dest, 'product')
  const manifest = snapshot(inside(src, d.source), source)
  const digest = hash(JSON.stringify(manifest))
  assert(
    !s.build || s.build.digest !== digest,
    'Apply the reviewers’ corrections before resubmitting this build',
  )
  const credits = artwork.carry(s, source, d.inputs, s.build || s.compose, true)
  const { diagnostics, coverage } = evidence(
    s.discovery,
    s.game,
    d,
    src,
    source,
    path.join(dest, 'coverage'),
    require('./design-review').instructions(s),
    credits,
    manifest,
    s,
  )
  const first = coverage.items[0]
  const changed = coverage.items[1] || coverage.journeys[0].success
  const result = {
    entry: d.entry,
    summary: d.summary,
    ...(d.feedback && { feedback: d.feedback }),
    limitations: d.limitations,
    run: d.run,
    source,
    digest,
    credits,
    diagnostics,
    coverage,
    screen: first.desktop || first.engine,
    mobile: first.phone,
    secondary: changed.desktop || changed.engine,
  }
  write(path.join(dest, 'BUILD.json'), result)
  return result
}

function review(s, d) {
  if (d.verdict === 'accept') {
    assert(
      !d.fixes.length && d.checked.length === s.discovery.realViews.length,
      'Accept only after inspecting every planned view with no unresolved fixes',
    )
  } else assert(d.fixes.length && d.findings.length, 'Give a reproducible finding and concrete next step')
}
module.exports = { engineering, kitScope, screenFrames, evidence, build, review, presentation }
