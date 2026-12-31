// Verify the output of probe or an engine runner without executing submitted code.
// The independent reviewers still replay the inputs and inspect what the checks mean.
const fs = require('node:fs')
const path = require('node:path')
const { isDeepStrictEqual } = require('node:util')
const { assert, files, hash, inside, png, read } = require('./files')
const games = require('./games')
const text = (s) => typeof s === 'string' && s.trim()

// Archive only the referenced evidence. A runner directory can contain other projects.
function archive(folder, target) {
  const saved = new Set()
  return (name, digest) => {
    const file = inside(folder, name)
    const rel = path.relative(fs.realpathSync(folder), file)
    assert(
      !rel
        .split(path.sep)
        .some((part) => /^\.(?:env(?:\.|$)|aws$|ssh$|npmrc$|git$)|\.(?:key|pem)$/i.test(part)),
      'Exclude sensitive evidence',
    )
    const out = path.join(target, rel)
    if (!saved.has(out)) {
      const stat = fs.statSync(file)
      assert(stat.isFile() && stat.size && stat.size <= 64 * 1024 * 1024, 'Invalid proof file ' + rel)
      fs.mkdirSync(path.dirname(out), { recursive: true })
      fs.copyFileSync(file, out, fs.constants.COPYFILE_EXCL)
      saved.add(out)
    }
    if (digest !== undefined) assert(hash(fs.readFileSync(out)) === digest, 'Capture changed: ' + rel)
    return out
  }
}

function visibleCheck(test) {
  const selector = test?.selector
  return (
    text(selector) &&
    !test.hidden &&
    !/^(?:(?:html|body|main|\*|:root|#(?:app|root))(?:[ >,]+|$))+$/i.test(selector.trim()) &&
    (typeof test.equals === 'string' || typeof test.value === 'string')
  )
}

// A full-page probe counts offscreen assertions as visible. Only a viewport
// can establish that several sections were visible together in the same step.
function sharedSections(discovery, inventory, row, step) {
  const { also } = step
  assert(
    discovery.medium === 'web' &&
      inventory.has(row.id) &&
      !row.fullPage &&
      also &&
      typeof also === 'object' &&
      !Array.isArray(also),
    'Use also on an inventory checkpoint in one browser viewport: ' + row.id,
  )
  const extra = Object.keys(also).sort()
  const ids = [row.id, ...extra]
  assert(
    extra.every((id) => id !== row.id && inventory.get(id)?.kind === 'section') &&
      discovery.journeys.some(
        ({ id, mode }) =>
          mode === 'reading' &&
          (step.journey === undefined || step.journey === id) &&
          ids.every((item) => inventory.get(item).journeys.includes(id)),
      ),
    'Map distinct sections of the same reading journey: ' + row.id,
  )
  const visible = row.assertions.map(
    (a, i) => row.visibleAssertions[i] === true && visibleCheck(a) && a.selector.trim(),
  )
  const claimed = new Set()
  for (const id of extra) {
    const selector = Number.isInteger(also[id]) && visible[also[id]]
    assert(selector && !claimed.has(selector), 'Use a distinct visible equals/value assertion for ' + id)
    claimed.add(selector)
  }
  assert(
    visible.some((selector) => selector && !claimed.has(selector)),
    'Keep a separate visible assertion for ' + row.id,
  )
  return ids
}

// Reconstruct exactly the loops in probe.run, including skipped input modes.
// Looking up assertions by ID alone can accidentally join different attempts.
function browser(report, entry, save, record) {
  const { plan, states } = report
  assert(
    report.version === 1 && text(report.browser) && (plan?.entry || 'index.html') === entry,
    'Use a local probe report for the delivered entry',
  )
  const widths = plan?.widths || [1366, 390]
  assert(
    Array.isArray(widths) &&
      widths.length &&
      Array.isArray(plan?.steps) &&
      plan.steps.length &&
      plan.steps.length <= 64,
    'Invalid browser probe plan',
  )
  let i = 0
  for (const width of widths)
    for (const reduced of plan.motion ? [false, true] : [false]) {
      assert(Number.isInteger(width) && width > 0, 'Invalid probe width')
      const phone = width < 700
      const mode = phone ? 'touch' : 'keyboard'
      let acted = false,
        interacted = false
      for (const step of plan.steps) {
        if (step.only && step.only !== mode) continue
        const row = states[i++]
        assert(
          row &&
            row.id === step.id &&
            row.width === width &&
            row.height === (phone ? 844 : 900) &&
            row.mode === mode &&
            row.reduced === reduced &&
            row.region === step.region &&
            (!!row.region || row.fullPage === !!step.fullPage) &&
            Array.isArray(row.assertions) &&
            isDeepStrictEqual(row.assertions, step.checks || []),
          'Probe plan and captures differ at ' + step.id,
        )
        assert(
          row.overflow === false &&
            Array.isArray(row.boxes) &&
            !row.boxes.some((b) => b.clipped) &&
            Number.isFinite(row.outcomeMs) &&
            Number.isFinite(row.actionMs) &&
            row.outcomeMs >= row.actionMs,
          'Incomplete, overflowing or clipped state: ' + step.id,
        )
        if (!row.region)
          assert(
            Array.isArray(row.parts) && row.partsDigest === hash(JSON.stringify([row.digest, row.parts])),
            'Changed probe geometry: ' + step.id,
          )
        for (const extra of [row.structure, row.quiet]) {
          if (extra) {
            assert(text(extra.digest) && /\.png$/i.test(extra.file), 'Invalid auxiliary capture')
            save(extra.file, extra.digest)
          }
        }
        if (step.action !== undefined) {
          assert(
            ['activate', 'fill', 'select', 'key', 'hover', 'click', 'reload', 'scroll', 'recover'].includes(
              step.action,
            ),
            'Use a supported probe action for ' + step.id,
          )
          acted = true
          if (['activate', 'fill', 'select', 'key', 'click', 'recover'].includes(step.action))
            interacted = true
        }
        record(row, step, phone ? 'phone' : 'desktop', (mode) => {
          assert(
            !row.region &&
              row.parts.some((p) => p.tag && p.tag !== 'body') &&
              Array.isArray(row.visibleAssertions) &&
              row.visibleAssertions.length === row.assertions.length &&
              row.assertions.some((a, i) => row.visibleAssertions[i] === true && visibleCheck(a)),
            'Show a full viewport with a specific visible equals/value assertion: ' + step.id,
          )
          if (step.result === 'recovery')
            assert(acted, 'Exercise recovery or a return action: ' + step.journey)
          if (step.result && mode !== 'reading')
            assert(interacted, 'Exercise a task input before ' + step.result + ' for ' + step.journey)
        })
        if (step.result) acted = interacted = false
      }
    }
  assert(i === states.length, 'Unexpected captures outside the probe plan')
}

function engine(report, entry, game, folder, save, record) {
  assert((report.entry || report.plan?.entry) === entry, 'Test the delivered engine entry')
  assert(text(report.engine) && text(report.version), 'Identify the engine and version')
  assert(text(report.runnerLog) && text(report.testSource), 'Include engine log and test source')
  const log = fs.readFileSync(save(report.runnerLog), 'utf8')
  const test = fs.readFileSync(save(report.testSource), 'utf8')
  assert(
    log.trim() && test.trim() && log !== test && !/SCRIPT ERROR:|^ERROR:/m.test(log),
    'Invalid engine log or test source',
  )
  const passed = new Set([...log.matchAll(/^PASS[ \t]+(\S+)/gm)].map((m) => m[1]))
  for (const row of report.states) {
    assert(
      text(row.id) &&
        passed.has(row.id) &&
        text(row.input) &&
        Array.isArray(row.assertions) &&
        row.assertions.some((a) => text(a) && !/^(?:true|ok|pass(?:ed)?)$/i.test(a.trim())),
      'Provide an asserted engine input and PASS log line for ' + row.id,
    )
    record(row, row, 'engine', () => {
      if (game.mobile && row.result)
        assert(row.input === 'touch', 'Exercise the mobile journey with touch: ' + row.journey)
    })
  }
  games.proof(game, report, folder)
}

// Follow one interaction on the actual product. Only repeated use of
// centred modals as the workspace is a default failure. A native alert,
// isolated confirmation or edge panel is a separate design decision.
function interactionReview(feedback, brief, inventory, discovery) {
  const layers = new Map(),
    response = new Set(),
    motion = new Set()
  const actionable = discovery.journeys.some((j) => j.mode !== 'reading')
  return {
    add(row, step, target) {
      if (!feedback || !inventory.has(row.id)) return
      if (
        row.id === feedback.screen &&
        step.action &&
        row.assertions.some((a, i) => row.visibleAssertions[i] && visibleCheck(a))
      ) {
        if (!row.reduced) response.add(target)
        if (step.motion?.selector && require('./probe').continuous(row.frames, row.reduced))
          motion.add(target + row.reduced)
      }
      if (!row.reduced && row.presentation?.overlay?.centre) {
        if (!layers.has(target)) layers.set(target, new Map())
        layers.get(target).set(row.id, row.presentation.overlay.title)
      }
    },
    check(target) {
      if (!feedback) return
      if (feedback.mode === 'motion')
        assert(
          motion.has(target + false) && motion.has(target + true),
          'Replay the actual feedback on ' +
            feedback.screen +
            ' with motion:true and measured step.motion at ' +
            target,
        )
      else if (actionable)
        assert(
          response.has(target),
          'Show the immediate result of an input on ' + feedback.screen + ' at ' + target,
        )
      if (discovery.medium === 'game') return
      const tasks = layers.get(target) || new Map()
      const ids = [...tasks.keys()]
      const pages = ids.filter((id) => ['page', 'screen'].includes(inventory.get(id).kind))
      if (
        pages.length >= 2 ||
        (ids.length >= 3 && ids.length * 2 >= inventory.size && new Set(tasks.values()).size > 1)
      )
        assert(
          require('./design-review').preference('inspect-task-dialog', brief) === true,
          'Centred dialogs carry the main flow on ' +
            target +
            ' (' +
            ids.join(', ') +
            '). Give sustained work a page or inline state and verify return.',
        )
    },
  }
}

function verify({ discovery, game, source, entry, proofs, dest, brief, credits, paired = false, feedback }) {
  const native = discovery.medium === 'game' && discovery.gameSpec?.runtime === 'engine'
  const targets = native ? ['engine'] : ['desktop', 'phone']
  const inventory = new Map(discovery.inventory.map((v) => [v.id, v]))
  const interactions = interactionReview(feedback, brief, inventory, discovery)
  const items = new Map(discovery.inventory.map(({ id }) => [id, { id }]))
  const journeys = new Map(discovery.journeys.map(({ id }) => [id, { id, success: {}, recovery: {} }]))
  assert(
    items.size && journeys.size && Array.isArray(proofs) && proofs.length,
    'Missing release scope or proofs',
  )
  source = fs.realpathSync(source)
  const manifest = files(source)
  assert(Object.hasOwn(manifest, entry), 'Missing product entry')
  const digest = hash(JSON.stringify(manifest))
  if (native) {
    const name = discovery.gameSpec.engine
    assert(
      text(name) && (!game?.engine || game.engine.toLowerCase() === name.toLowerCase()),
      'Keep the requested engine',
    )
    game = { ...game, engine: name }
    games.build(game, source, entry)
    if (/^godot$/i.test(name)) {
      const project = fs.readFileSync(inside(source, entry), 'utf8')
      const scene = project.match(/^run\/main_scene\s*=\s*"res:\/\/([^"]+)"/m)
      if (scene)
        assert(
          Object.hasOwn(manifest, path.join(path.dirname(entry), scene[1])),
          'Missing Godot main scene file',
        )
    }
  }
  const reports = []
  const photoAt = new Set()
  const pixels = new Map()
  const outcomes = new Map()
  dest = path.join(fs.realpathSync(path.dirname(dest)), path.basename(dest))
  assert(!dest.startsWith(source + path.sep), 'Keep runtime proofs outside the product')
  fs.mkdirSync(dest)
  try {
    for (const [i, file] of proofs.entries()) {
      assert(
        text(file) &&
          path.isAbsolute(file) &&
          /\.json$/i.test(file) &&
          !fs.realpathSync(file).startsWith(source + path.sep),
        'Supply a private JSON report outside the product',
      )
      const folder = path.join(dest, String(i + 1))
      const save = archive(path.dirname(file), folder)
      const local = save(path.basename(file))
      reports.push(local)
      const report = read(local)
      assert(
        report.kind === (native ? 'engine' : 'runtime') &&
          report.source === digest &&
          report.passed === true &&
          Array.isArray(report.errors) &&
          !report.errors.length &&
          Array.isArray(report.states) &&
          report.states.length,
        'Wrong runtime, stale build or failed evidence',
      )
      function record(row, step, target, check) {
        if (!native && discovery.visualEvidence) {
          require('./design-review').enforce(row.presentation, brief, row.id + ' ' + target)
          if (
            credits &&
            row.presentation.media.some((file) => credits[manifest[file]]?.kind === 'photograph')
          )
            photoAt.add(target)
        }
        assert(text(row.digest) && /\.png$/i.test(row.file), 'Missing frame digest or PNG: ' + row.id)
        const shot = save(row.file, row.digest)
        const image = png(shot)
        if (native || !row.region)
          assert(
            image.width === row.width &&
              (!native && row.fullPage ? image.height >= row.height : image.height === row.height),
            'Record the rendered viewport dimensions: ' + row.id,
          )
        const item = items.get(row.id)
        const journey = journeys.get(step.journey)
        if (step.journey !== undefined || step.result !== undefined)
          assert(
            journey &&
              ['success', 'recovery'].includes(step.result) &&
              (!item || inventory.get(row.id).journeys.includes(step.journey)),
            'Unknown or unrelated journey result: ' + row.id,
          )
        if (!item && !journey && step.also === undefined) return
        check(journey && discovery.journeys.find((j) => j.id === step.journey).mode)
        const ids = step.also === undefined ? [row.id] : sharedSections(discovery, inventory, row, step)
        if (!native) interactions.add(row, step, target)
        if (!native && row.reduced) return
        const fingerprint = hash(image.data)
        if (item) {
          const previous = pixels.get(fingerprint)
          assert(
            !previous || isDeepStrictEqual(previous, ids),
            'Reused capture for ' + previous + ' and ' + ids,
          )
          pixels.set(fingerprint, ids)
          for (const id of ids) items.get(id)[target] ??= shot
        }
        if (journey) {
          if (!native) {
            const results = row.assertions
              .filter((a, j) => row.visibleAssertions[j] && visibleCheck(a))
              .map((a) => JSON.stringify([a.selector, a.attribute || '', a.equals ?? a.value]))
              .sort()
            const key = JSON.stringify([step.journey, target, results])
            assert(
              !outcomes.has(key) || outcomes.get(key) === step.result,
              'Assert a different visible outcome for success and recovery: ' + step.journey,
            )
            outcomes.set(key, step.result)
          }
          const key = [step.journey, target, fingerprint].join('/')
          assert(
            !pixels.has(key) || pixels.get(key) === step.result,
            'Show distinct success and recovery for ' + step.journey,
          )
          pixels.set(key, step.result)
          journey[step.result][target] ??= shot
        }
      }
      if (native) engine(report, entry, game, folder, save, record)
      else browser(report, entry, save, record)
    }
    for (const target of targets) {
      if (!native) interactions.check(target)
      if (!native && credits && discovery.visualEvidence === 'documentary')
        assert(
          photoAt.has(target),
          'Show the cleared documentary photograph in a verified ' + target + ' view',
        )
      for (const item of items.values())
        assert(item[target], 'Missing ' + target + ' evidence for ' + item.id)
      for (const j of journeys.values())
        for (const result of ['success', 'recovery'])
          assert(j[result][target], 'Missing ' + target + ' ' + result + ' for ' + j.id)
    }
    const index = path.join(dest, 'index.html')
    fs.writeFileSync(index, gallery(discovery, dest, targets, items, journeys, reports, paired))
    return { index, items: [...items.values()], journeys: [...journeys.values()], reports }
  } catch (error) {
    fs.rmSync(dest, { recursive: true, force: true })
    throw error
  }
}

function gallery(discovery, dir, targets, items, journeys, reports, paired) {
  const ru = /[а-яё]/i.test(discovery.purpose + discovery.inventory[0].title)
  const t = (r, e) => (ru ? r : e)
  const escape = (v) => String(v).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
  const link = (file) => path.relative(dir, file).split(path.sep).map(encodeURIComponent).join('/')
  const title = t('Проверка продукта', 'Product checks')
  const labels = {
    desktop: t('Компьютер', 'Desktop'),
    phone: t('Телефон', 'Phone'),
    engine: t('Игровой движок', 'Game engine'),
  }
  const frames = (row, label) =>
    '<div>' +
    targets
      .map(
        (key) =>
          `<a href="${link(row[key])}">${labels[key]}<img loading="lazy" src="${link(row[key])}" alt="${escape(label)}, ${labels[key]}"></a>`,
      )
      .join('') +
    '</div>'
  return `<!doctype html><html lang="${t('ru', 'en')}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>
*{box-sizing:border-box}body{max-width:1280px;margin:auto;padding:3vw 5vw;background:#faf9f6;color:#181919;font:16px/1.45 system-ui,sans-serif;overflow-wrap:anywhere}
a{color:#254974;font-weight:510;text-decoration:none}a:hover{background:#edf2f6}a:focus-visible{outline:2px solid}article,section{padding:1rem 0 2rem}h2,h3{margin:.5rem 0}div{display:grid;grid-template-columns: minmax(0,3fr) minmax(0,1fr);gap:2vw}div a:only-child{grid-column:1/-1}
img{display:block;width:100%;max-height:72vh;object-fit:contain;object-position:top left;margin-top:.7rem}nav{display:flex;flex-wrap:wrap;gap:1em;margin:2em 0}
@media(max-width:680px){div{grid-template-columns:1fr;gap:1rem}}</style><body>
<h1>${title}</h1><p>${escape(discovery.purpose)}</p><nav>${paired ? '<a href="polish/index.html">' + t('До и после правок', 'Before and after') + '</a>' : ''}<a href="#views">${t('Состав продукта', 'Product scope')}</a><a href="#journeys">${t('Сценарии', 'Journeys')}</a>
${reports.map((file, i) => `<a href="${link(file)}">${t('Отчёт', 'Report')} ${i + 1}</a>`).join('')}</nav>
<main id="views">${discovery.inventory.map((v) => `<article id="view-${escape(v.id)}"><h2>${escape(v.title)}</h2><p>${escape(v.outcome)}</p>${frames(items.get(v.id), v.title)}</article>`).join('')}
<section id="journeys"><h2>${t('Сценарии', 'Journeys')}</h2>${discovery.journeys
    .map(
      (v) => `<article id="journey-${escape(v.id)}"><h3>${escape(v.goal)}</h3>
<p><b>${t('Результат', 'Success')}</b> ${escape(v.success)}</p>${frames(journeys.get(v.id).success, v.success)}
<p><b>${t('Восстановление', 'Recovery')}</b> ${escape(v.recovery)}</p>${frames(journeys.get(v.id).recovery, v.recovery)}</article>`,
    )
    .join('')}</section></main></body></html>`
}

module.exports = { verify }
