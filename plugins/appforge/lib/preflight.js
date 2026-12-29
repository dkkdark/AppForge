// No candidate code runs here. The author never supplies the expected values.
const fs = require('node:fs')
const path = require('node:path')
const { isDeepStrictEqual: same } = require('node:util')
const { assert, inside, read, hash, files, snapshot, png } = require('./files')
const { audit } = require('./reference-audit')
const decisions = require('./decisions')
const balance = require('./balance')
const coverage = require('./product-scope')
const blueprint = require('./blueprint')
const text = (v) => typeof v === 'string' && v.trim()
const digest = (x) => hash(JSON.stringify(x))
const get = (dir, file) => read(inside(dir, file))
const loadText = (dir, file) => fs.readFileSync(inside(dir, file), 'utf8')
function validateOrder(kind, sources, order) {
  const required = ['form', 'color', 'type', 'mark', 'interaction', 'narrow']
  if (kind === 'game') required.push('technique', 'motion', 'consequence')
  assert(['web', 'game'].includes(kind), 'Unknown branch')
  assert(Array.isArray(order?.components), 'Expected components in order.json')
  const ids = new Set(),
    links = new Set(sources.map((s) => s.id))
  for (const c of order.components) {
    assert(text(c?.id) && !ids.has(c.id), 'Duplicate or missing component')
    ids.add(c.id)
    assert(
      Array.isArray(c.sources) &&
        c.sources.length &&
        c.sources.every((id) => links.has(id)),
      'Missing reference for ' + c.id,
    )
    assert(
      [c.observed, c.apply, c.check].every(text),
      'Record observation, application and test for ' + c.id,
    )
  }
  for (const id of required) assert(ids.has(id), 'Unplanned component: ' + id)
  const out = order.outputs
  assert(
    order.buildOutputs === undefined ||
      (Array.isArray(order.buildOutputs) &&
        new Set(order.buildOutputs).size === order.buildOutputs.length),
    'List build paths once',
  )
  assert(
    Array.isArray(out) && out.length && new Set(out).size === out.length,
    'List the author files exactly once',
  )
  for (const f of out.concat(order.buildOutputs || [])) {
    assert(
      text(f) &&
        !path.isAbsolute(f) &&
        !f.split(/[\\/]/).some((s) => ['.', '..', ''].includes(s)),
      'Unsafe output',
    )
    assert(
      !/(^|\/)(order|references|decisions|dynamic|sources)\.json$|\.(css|less|scss|styl|woff2?|otf|ttf)$/i.test(
        f,
      ),
      'Styles, fonts and evidence belong to the kit: ' + f,
    )
    if (kind === 'web')
      assert(
        /\.(html?|js|mjs|json|txt|md)$/i.test(f),
        'Preselect visual assets before assembly: ' + f,
      )
    if (kind === 'game')
      assert(
        !/\.(glb|gltf|blend|kra|psd|fig|svg|jpe?g|webp|png|aseprite|gdshader|tres)$/i.test(
          f,
        ),
        'Game assets belong to the kit: ' + f,
      )
  }
}
function inspect(dir, kind, expected, prompt, required = expected) {
  assert(text(prompt), 'Write the author assignment')
  const order = get(dir, 'order.json'),
    manifest = files(dir)
  for (const f of Object.keys(manifest))
    assert(
      !/\.html?$/i.test(f) &&
        f !== 'references.json' &&
        !order.outputs?.includes(f) &&
        !order.buildOutputs?.includes(f),
      'Do not include completed screens or author outputs in kit: ' + f,
    )
  const record = decisions.draft(dir, kind)
  const result = audit(record)
  assert(
    result.passed,
    'Invalid prior decisions: ' + result.issues.slice(0, 6).join(', '),
  )
  validateOrder(kind, record.sources, order)
  blueprint.validate(kind, order, prompt, record.sources, false)
  const used = new Set(record.rules.flatMap((r) => r.sources))
  for (const s of record.sources) {
    const original = expected.find((t) => s.id === t.id)
    assert(
      original && same(original.covers, s.covers) &&
        ['title', 'kind', 'locator', 'observation', 'url'].every(
          (k) => original[k] === s[k],
        ),
      'Unapproved reference or changed observation: ' + s.id,
    )
  }
  for (const s of required)
    assert(used.has(s.id), 'Missing planned source: ' + s.id)
  const assets = Object.keys(manifest)
  assert(
    assets.some((f) =>
      kind === 'web'
        ? /\.css$/i.test(f)
        : !['decisions.json', 'order.json', 'sources.json'].includes(f) &&
          /\.(gd|tscn|blend|svg|css|glb|tres|psd|kra|aseprite|fig|cs|unity|png)$/i.test(
            f,
          ),
    ),
    'Provide reusable components, not just a description',
  )
  if (kind === 'web') {
    decisions.requireInks(record)
    if (order.elementRefs || order.examples)
      blueprint.validateKitControls(dir, manifest)
    if (order.paletteBudget)
      blueprint.validatePaletteDiscipline(dir, manifest, order.paletteBudget)
  }
  return { order, record, manifest }
}
function seal(src, dir, kind, expected, prompt, required = expected) {
  const { manifest } = inspect(src, kind, expected, prompt, required)
  const archived = snapshot(src, dir)
  assert(same(archived, manifest), 'Kit changed during approval')
  return {
    dir: path.resolve(dir),
    kind,
    prompt,
    digest: digest([kind, prompt, archived]),
  }
}
function locked(receipt) {
  const { dir, prompt, kind } = receipt
  const manifest = files(dir)
  assert(
    digest([kind, prompt, manifest]) === receipt.digest,
    'The approved kit or its prompt has changed',
  )
  return { manifest, order: get(dir, 'order.json') }
}
function issue(receipt, dest) {
  const { manifest } = locked(receipt)
  const relative = path.relative(receipt.dir, path.resolve(dest))
  assert(
    relative === '..' || relative.startsWith('..' + path.sep),
    'Keep author work outside the kit',
  )
  assert(!fs.existsSync(dest), 'Issue into a fresh path')
  fs.mkdirSync(dest, { recursive: true })
  for (const name in manifest)
    if (name !== 'order.json') {
      const target = path.join(dest, name)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.copyFileSync(
        inside(receipt.dir, name),
        target,
        fs.constants.COPYFILE_EXCL,
      )
    }
}
// Fast rejection of common escape hatches, followed by an independent render review.
// Dynamic languages, scene geometry and class semantics still require inspection.
function assembly(file, src, kind) {
  if (/\.(html?|[mc]?js)$/i.test(file)) {
    const inline =
      /<(?:style\b|link\b[^>]*href\s*=\s*['"]?(?:https?:|\/\/|data:))|\bstyle\s*=|\.style\b|\.cssText\b|\.setProperty\s*\(|\bdocument\.styleSheets\b|\.createElement\s*\(\s*['"](?:style|link)['"]\s*\)|\.createElementNS\s*\(|\.insertRule\s*\(|\.adoptedStyleSheets\b|\.setAttribute\(\s*['"]style['"]|\b(?:fillStyle|strokeStyle|shadowColor)\s*=/i
    assert(!inline.test(src), 'Move visual overrides to kit: ' + file)
    if (kind === 'web')
      assert(
        !/<(?:svg|canvas|iframe)\b/i.test(src),
        'Use preapproved graphic components: ' + file,
      )
  }
  if (/\.(gd|tscn|godot)$/i.test(file))
    assert(
      !/\b(?:Color|draw_[a-z_]+|add_theme_[a-z_]+_override)\s*\(|\b(?:modulate|self_modulate|theme)\s*=|theme_override\w*\//.test(
        src,
      ),
      'Use approved drawing components: ' + file,
    )
}
function verify(receipt, dir, production = false) {
  const { manifest, order } = locked(receipt),
    actual = files(dir)
  const allowed =
    production && order.buildOutputs?.length
      ? order.buildOutputs
      : order.outputs
  for (const [name, stamp] of Object.entries(manifest))
    if (name !== 'order.json')
      assert(actual[name] === stamp, 'Changed approved component: ' + name)
  for (const f of Object.keys(actual))
    assert(
      (f !== 'order.json' && Object.hasOwn(manifest, f)) ||
        f === 'references.json' ||
        allowed.includes(f),
      'Undeclared file: ' + f,
    )
  let pages = 0
  const kitClasses =
    receipt.kind === 'web' &&
    order.examples &&
    order.strictClasses !== false
      ? blueprint.extractKitClasses(receipt.dir, manifest)
      : null
  for (const name of allowed) {
    assert(actual[name], 'Missing author output: ' + name)
    if (/\.(html?|[mc]?js|gd|tscn|godot)$/i.test(name))
      assembly(name, loadText(dir, name), receipt.kind)
    if (receipt.kind === 'web' && /\.html?$/i.test(name)) {
      pages++
      const htmlSrc = loadText(dir, name)
      if (kitClasses) blueprint.validateHtmlClasses(htmlSrc, kitClasses, name)
      let linked = false
      const visit = (node, control = false) => {
        control ||= ['a', 'button', 'label', 'summary', 'nav'].includes(
          node.tagName,
        )
        if (node.nodeName === '#text') {
          const label = node.value.trim()
          // Ordinary prose and mathematical data may contain the same glyphs.
          // A control or a standalone separator needs a prior role.
          if (control || label.length === 1) {
            for (const mark of label.match(/[←↑→↓↗↘↙↖·•✦✧★☆]/gu) || []) {
              assert(
                receipt.prompt.includes(label) ||
                  order.components.some((c) => c.apply.includes(mark)),
                'Unplanned interface mark ' + mark + ' in ' + name,
              )
            }
          }
        }
        if (node.tagName) {
          const attrs = Object.fromEntries(
            node.attrs.map((a) => [a.name, a.value]),
          )
          assert(
            !['base', 'object', 'embed'].includes(node.tagName),
            'Use preapproved assets: ' + name,
          )
          for (const url of [
            ...(['img', 'source', 'script'].includes(node.tagName) && attrs.src
              ? [attrs.src]
              : []),
            ...(attrs.poster ? [attrs.poster] : []),
            ...(attrs.srcset
              ? attrs.srcset.split(',').map((v) => v.trim().split(/\s/)[0])
              : []),
          ]) {
            const target = path.join(path.dirname(name), url.split(/[?#]/)[0])
            assert(
              Object.hasOwn(manifest, target) ||
                (node.tagName === 'script' && allowed.includes(target)),
              'Use issued media or scripts: ' + url,
            )
          }
          if (node.tagName === 'link' && /\bstylesheet\b/i.test(attrs.rel)) {
            const css = path.join(
              path.dirname(name),
              (attrs.href || '').split(/[?#]/)[0],
            )
            assert(
              /\.css$/i.test(css) && Object.hasOwn(manifest, css),
              'Link the approved stylesheet: ' + name,
            )
            if (
              !Object.hasOwn(attrs, 'disabled') &&
              !/\balternate\b/i.test(attrs.rel)
            )
              linked = true
          }
        }
        for (const child of node.childNodes || []) visit(child, control)
        if (node.content) visit(node.content, control)
      }
      visit(require('parse5').parse(loadText(dir, name)))
      assert(linked, 'Link the approved stylesheet in the HTML: ' + name)
    }
  }
  if (receipt.kind === 'web')
    assert(pages, 'Include HTML in the delivered site')
  const plan = decisions.draft(receipt.dir, receipt.kind)
  const now = decisions.draft(dir, receipt.kind)
  for (const key of ['sources', 'inventory', 'rules'])
    assert(same(plan[key], now[key]), 'Post-hoc change to ' + key)
  if (actual['references.json']) decisions.requirePass(dir, receipt.kind)
  return {
    passed: true,
    digest: receipt.digest,
    decisions: Object.keys(now.inventory).length,
  }
}

// A small, file-backed route for independent briefs. Each revision has a new
// directory. Never accept a portfolio, kit and finished product in one command.
function step(run, stage, data) {
  const file = path.join(run, stage + '.json')
  const event = { stage, at: new Date().toISOString(), ...data }
  fs.writeFileSync(file, JSON.stringify(event, null, 2) + '\n', { flag: 'wx' })
  return event
}
function member(actor, ...others) {
  assert(
    text(actor) && !others.includes(actor.trim()),
    'Use an independent agent session',
  )
  return actor.trim()
}
function research(src, run, kind, actor, scout=false) {
  const sources = get(src, 'sources.json'),
    brief = loadText(src, 'brief.md')
  assert(
    text(brief) && Array.isArray(sources) && sources.length >= 2,
    'Supply the research prompt and sources',
  )
  assert(
    ['web', 'game'].includes(kind) && sources.some((s) => s.kind === kind),
    'Missing branch evidence',
  )
  member(actor)
  assert(!fs.existsSync(run), 'Use a new run for another direction or revision')
  const captures = new Set()
  const ids = new Set()
  for (const s of sources) {
    assert(
      [s.title, s.url, s.id, s.locator, s.observation, s.image].every(text) &&
        /^https?:\/\//i.test(s.url),
      'Incomplete source',
    )
    assert(
      !ids.has(s.id) && [kind, 'art', 'type'].includes(s.kind),
      'Duplicate ID or wrong branch: ' + s.id,
    )
    ids.add(s.id)
    const stamp = hash(png(inside(src, s.image)).data)
    captures.add(stamp)
  }
  assert(captures.size >= 2, 'Inspect independent frames')
  if (kind === 'web') {
    assert(
      fs.existsSync(path.join(src, 'product.json')),
      'Supply product.json before web research',
    )
    coverage.validate(get(src, 'product.json'), sources)
  }
  balance.origins(sources, kind, Date.now(), (s) =>
    hash(png(inside(src, s.image)).data),
  )
  const dest = path.join(run, 'portfolio')
  if(scout){
    const range=require('./scouting')
    const rows=get(src,'scouting.json')
    const leads=sources.filter(e=>e.kind==='web' && rows.some(r=>r.id===e.id))
    assert(leads.length>=2,'Include two inspected web leads in sources.json')
    const stats=range.check(rows,src,leads,sources)
    range.save(rows,src,path.join(dest,'scouting'),stats)
  }
  const keep = new Set([
    'sources.json',
    'brief.md',
    ...(kind === 'web' ? ['product.json'] : []),
    ...sources.map((s) => s.image),
  ])
  for (const rel of keep) {
    const from = inside(src, rel)
    fs.mkdirSync(path.dirname(path.join(dest, rel)), { recursive: true })
    fs.copyFileSync(from, path.join(dest, rel), fs.constants.COPYFILE_EXCL)
  }
  if (fs.existsSync(path.join(src, 'assets')))
    snapshot(inside(src, 'assets'), path.join(dest, 'assets'))
  const record = step(run, 'research', {
    balanced: true,
    ...(kind === 'web' ? { measuredSystem: true } : {}),
    ...(scout ? {scouting:true} : {}),
    kind,
    actor: member(actor),
    digest: digest(files(dest)),
  })
  gallery(run)
  return record
}
function gallery(run) {
  const { sources } = prior(run)
  const esc = (s) =>
    s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
  const html = sources
    .map((s) => {
      const url =
        'portfolio/' + s.image.split('/').map(encodeURIComponent).join('/')
      return (
        '<figure><a href="' +
        url +
        '"><img loading="lazy" style="max-width:100%" alt="' +
        esc(s.id) +
        '" src="' +
        url +
        '"></a>' +
        '<figcaption><a href="' +
        esc(s.url) +
        '">' +
        esc(s.title) +
        '</a> (' +
        esc(s.id) +
        ')<p>' +
        esc(s.locator) +
        '</p>' +
        esc(s.observation) +
        '</figcaption></figure>'
      )
    })
    .join('\n')
  const file = path.join(run, 'portfolio.html')
  fs.writeFileSync(
    file,
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Portfolio</title><a href="portfolio/brief.md">Brief</a>' +
      (fs.existsSync(path.join(run,'portfolio/scouting/index.html')) ? '<p><a href="portfolio/scouting/index.html">All inspected works</a></p>' : '') + html,
    { flag: 'wx' },
  )
  return file
}
function prior(run) {
  const receipt = get(run, 'research.json'),
    dir = inside(run, 'portfolio')
  assert(
    digest(files(dir)) === receipt.digest,
    'Portfolio changed after research',
  )
  const sources = get(dir, 'sources.json')
  const productMap = fs.existsSync(path.join(dir, 'product.json'))
    ? get(dir, 'product.json')
    : null
  const views = productMap ? coverage.validate(productMap, sources) : []
  return { receipt, sources, views, fullPage: Boolean(productMap?.fullPage) }
}
function plan(run, spec, actor) {
  const { receipt, sources, views } = prior(run),
    order = get(spec, 'order.json'),
    prompt = loadText(spec, 'prompt.md')
  assert(text(prompt), 'Missing downstream assignment')
  validateOrder(receipt.kind, sources, order)
  blueprint.validate(receipt.kind, order, prompt, sources, true)
  if(receipt.scouting){
    const scouting=get(run,'portfolio/scouting/scouting.json')
    const lead=scouting.find(r=>r.id===order.aestheticLead && r.category!=='social')
    assert(lead && sources.some(e=>e.id===lead.id && e.url===lead.url),'Choose a scouted visual lead')
    require('./scouting').composition(order,lead.id,{scouting})
  }
  coverage.commission(views, order)
  if (receipt.measuredSystem && views.length)
    blueprint.validateMeasuredSystem(order, sources)
  const shares = receipt.balanced
    ? balance.plan(
        balance.origins(sources, receipt.kind, Date.parse(receipt.at)),
        order,
      )
    : null
  const data = {
    actor: member(actor, receipt.actor),
    order,
    prompt,
    ...(shares ? { shares } : {}),
    research: receipt.digest,
  }
  return step(run, 'plan', { ...data, commit: digest(data) })
}
function approve(run, kit) {
  const { receipt, sources } = prior(run),
    plan = get(run, 'plan.json')
  const { stage, at, commit, ...data } = plan
  assert(
    commit === digest(data) &&
      plan.research === receipt.digest &&
      same(get(kit, 'order.json'), plan.order),
    'Changed upstream prescription',
  )
  const input = decisions.draft(kit, receipt.kind)
  assert(
    same(input.sources, sources),
    'Evidence must come from the research agent',
  )
  if (receipt.balanced)
    balance.applied(
      plan.order,
      input,
      kit,
      new Set(
        sources.map((s) => hash(png(inside(run, 'portfolio/' + s.image)).data)),
      ),
    )
  const dir = path.join(run, 'kit')
  const result = seal(kit, dir, receipt.kind, sources, plan.prompt)
  return step(run, 'sealed', { ...result, plan: digest(plan) })
}
function approved(run) {
  const { receipt } = prior(run),
    plan = get(run, 'plan.json'),
    kit = get(run, 'sealed.json')
  assert(
    receipt.digest === plan.research &&
      digest(plan) === kit.plan &&
      kit.kind === receipt.kind,
    'Handoff changed',
  )
  return { ...kit, dir: inside(run, 'kit') }
}
// An inspection is independent of authorship. Only the reviewer may identify
// an unsupported decision, the tool checks the ballot and pins the inputs.
function gate(run, kit, phase, report) {
  const { sources, views } = prior(run)
  const accepted = require('./benchmark').validate(
    phase,
    kit.kind,
    report,
    locked(kit).order,
    sources,
    phase === 'compare' ? get(run, 'inspection.json').report : undefined,
  )
  for (const view of views)
    assert(
      report.rows.some(
        (r) => r.axis === 'view-' + view.id && r.source === view.source,
      ),
      'Use the product editor’s exact reference for ' + view.id,
    )
  return accepted
}
function people(run, ...stages) {
  return ['research', 'plan', ...stages].map((s) => get(run, s + '.json').actor)
}
function inspectKit(run, report, actor) {
  const kit = approved(run)
  const reviewer = member(actor, ...people(run))
  const passed = gate(run, kit, 'inspect', report)
  const event = step(run, 'inspection', {
    actor: reviewer,
    digest: kit.digest,
    passed,
    report,
  })
  return { passed, at: event.at }
}
function clearance(run, kit) {
  const inspection = get(run, 'inspection.json')
  member(inspection.actor, ...people(run))
  assert(
    inspection.digest === kit.digest &&
      inspection.passed &&
      gate(run, kit, 'inspect', inspection.report),
    'Revise the kit before issue',
  )
  return inspection
}
function assign(run, dest, actor) {
  const kit = approved(run)
  locked(kit)
  const inspection = clearance(run, kit)
  const name = member(actor, ...people(run, 'inspection'))
  assert(!fs.existsSync(path.join(run, 'assigned.json')), 'Already assigned')
  issue(kit, dest)
  return step(run, 'assigned', {
    actor: name,
    dir: fs.realpathSync(dest),
    digest: kit.digest,
    inspection: digest(inspection),
  })
}
function complete(run, dir) {
  const kit = approved(run),
    assigned = get(run, 'assigned.json')
  assert(
    assigned.dir === fs.realpathSync(dir) && assigned.digest === kit.digest,
    'Check the actual issued folder',
  )
  // An old assignment may still check its inventory. Releasing it through
  // the new route always requires a fresh inspection and issue.
  if (assigned.inspection)
    assert(
      assigned.inspection === digest(clearance(run, kit)),
      'Changed prior inspection',
    )
  return verify(kit, dir)
}
function assembled(run) {
  const assigned = get(run, 'assigned.json')
  assert(assigned.inspection, 'Issue a reviewed kit first')
  member(assigned.actor, ...people(run, 'inspection'))
  const check = complete(run, assigned.dir)
  return {
    kind: get(run, 'research.json').kind,
    fingerprint: digest([assigned, files(assigned.dir)]),
    check,
  }
}
function proof(run, src) {
  const { kind, fingerprint } = assembled(run)
  const { views, fullPage } = prior(run)
  const { order } = locked(approved(run))
  const frames = coverage.frames(views, fullPage)
  const names =
    kind === 'web'
      ? ['screen', 'secondary', 'mobile']
      : [
          'screen',
          'setup',
          'outcome',
          'mobile',
          'cleanPlay',
          ...(order.gameSpec ? ['contact'] : []),
        ]
  const chosen = fs.readdirSync(src).filter((f) => /^[\w-]+\.png$/.test(f))
  for (const file of frames.keys())
    assert(chosen.includes(file), 'Missing product capture: ' + file)
  for (const name of names)
    assert(chosen.includes(name + '.png'), 'Missing view ' + name)
  const shown = new Set()
  const originals = new Set(
    get(run, 'portfolio/sources.json').map((s) =>
      hash(png(inside(run, 'portfolio/' + s.image)).data),
    ),
  )
  for (const name of chosen) {
    const im = png(inside(src, name)),
      key = hash(im.data)
    assert(!originals.has(key), 'A reference cannot stand in for the product')
    if (frames.has(name)) {
      const phone = frames.get(name) === 'phone'
      assert(
        phone ? im.width < 700 : im.width >= 700,
        'Wrong product viewport: ' + name,
      )
    }
    if (name === 'mobile.png' || name === 'mobile-full.png')
      assert(im.height > im.width, 'Portrait mobile evidence required')
    if (frames.has(name) || names.includes(path.basename(name, '.png'))) {
      assert(!shown.has(key), 'Show distinct product states')
      shown.add(key)
    }
  }
  const dest = path.join(run, 'blind')
  fs.mkdirSync(dest)
  for (const name of chosen)
    fs.copyFileSync(
      inside(src, name),
      path.join(dest, name),
      fs.constants.COPYFILE_EXCL,
    )
  return step(run, 'proof', { fingerprint, views: files(dest) })
}
function currentProof(run) {
  const evidence = get(run, 'proof.json')
  const { fingerprint } = assembled(run)
  assert(
    evidence.fingerprint === fingerprint &&
      same(evidence.views, files(inside(run, 'blind'))),
    'Product or proof changed after capture',
  )
  return digest(evidence)
}
function blind(run, report, actor) {
  const name = member(actor, ...people(run, 'inspection', 'assigned'))
  assert(
    ['accept', 'revise'].includes(report?.verdict) &&
      text(report.reading) &&
      text(report.retest),
    'Give a blind reading, verdict and retest',
  )
  blueprint.validateBlindReading(report, locked(approved(run)).order)
  const event = step(run, 'reading', {
    actor: name,
    report,
    proof: currentProof(run),
  })
  return { at: event.at, passed: report.verdict === 'accept' }
}
function reading(run) {
  const event = get(run, 'reading.json')
  member(event.actor, ...people(run, 'inspection', 'assigned'))
  assert(event.proof === currentProof(run), 'Reading for a different product')
  return event
}
function compare(run, report, actor) {
  const first = reading(run)
  const name = member(
    actor,
    ...people(run, 'inspection', 'assigned', 'reading'),
  )
  const passed =
    gate(run, approved(run), 'compare', report) &&
    first.report.verdict === 'accept'
  const event = step(run, 'comparison', {
    actor: name,
    reading: digest(first),
    report,
    passed,
  })
  return { at: event.at, passed }
}
function finish(run) {
  const comparison = get(run, 'comparison.json'),
    first = reading(run),
    kit = approved(run)
  member(comparison.actor, ...people(run, 'inspection', 'assigned', 'reading'))
  assert(
    comparison.reading === digest(first) &&
      comparison.passed &&
      first.report.verdict === 'accept' &&
      gate(run, kit, 'compare', comparison.report),
    'Revise and retest before release',
  )
  return {
    passed: true,
    digest: kit.digest,
    proof: first.proof,
    review: digest(comparison),
  }
}

module.exports = {
  seal,
  verify,
  issue,
  inspect,
  validateOrder,
  research,
  plan,
  approve,
  assign,
  complete,
  inspectKit,
  reading,
  proof,
  blind,
  compare,
  finish,
  gallery,
}
