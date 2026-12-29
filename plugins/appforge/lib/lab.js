const fs = require('node:fs'),
  path = require('node:path')
const {
  assert,
  inside,
  read,
  write,
  files,
  hash,
  snapshot,
  png,
} = require('./files')
// Component trials use a byte-pinned verifier for both new and archived trials.
// Website evidence capture evolves separately from this trial format.
const probe = require('./trial-probe-v1')
const built = path.join(__dirname, '..', 'techniques')
const text = (v) => typeof v === 'string' && v.trim().length
const words = (str) => new Set(str.toLowerCase().match(/[\p{L}\d]{3,}/gu) || [])
function validate(folder) {
  const spec = read(inside(folder, 'technique.json'))
  for (const key of [
    'id',
    'purpose',
    'principle',
    'context',
    'mechanism',
    'author',
    'source',
    'license',
    'alternative',
    'accessibility',
    'performance',
    'limits',
  ])
    assert(text(spec[key]), 'Missing ' + key)
  assert(
    /^[a-z][a-z0-9-]*$/.test(spec.id) &&
      Number.isSafeInteger(spec.version) &&
      spec.version >= 1,
    'Invalid ID or version',
  )
  assert(
    spec.runtime === 'html@1' &&
      Array.isArray(spec.dependencies) &&
      !spec.dependencies.length,
    'Require self-contained html@1',
  )
  assert(
    ['MIT', 'Apache-2.0', 'CC0-1.0', 'BSD-3-Clause', 'ISC'].includes(
      spec.license,
    ),
    'Review license before redistribution',
  )
  const html = fs.readFileSync(inside(folder, 'index.html'), 'utf8')
  const params = [
    ...new Set([...html.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1])),
  ].sort()
  assert(
    params.length && spec.variants.length >= 2 && spec.variants.length <= 6,
    'Two to six parameterizations',
  )
  assert(
    spec.plan.steps.length >= 2 &&
      spec.plan.steps.every((s) => s.id && s.checks?.length) &&
      spec.plan.steps.some((s) => s.action),
    'Missing state assertions or actions',
  )
  for (const v of spec.variants)
    assert(
      JSON.stringify(Object.keys(v).sort()) === JSON.stringify(params) &&
        Object.values(v).every((x) => text(x) || Number.isFinite(x)),
      'Parameter mismatch',
    )
  return { spec, html }
}
async function trial(folder, out) {
  const { spec, html } = validate(folder)
  fs.mkdirSync(out)
  snapshot(folder, path.join(out, 'experiment'))
  const browser = await probe.launch()
  const samples = []
  try {
    for (const [i, v] of spec.variants.entries()) {
      const source = path.join(out, 'build-' + i)
      fs.mkdirSync(source)
      fs.writeFileSync(
        path.join(source, 'index.html'),
        html.replace(/\{\{(\w+)\}\}/g, (_, name) => v[name]),
      )
      const plan = { ...spec.plan, widths: [1280, 390], entry: 'index.html' }
      const result = await probe.run(
        source,
        plan,
        path.join(out, 'test-' + i),
        { browser },
      )
      assert(
        result.passed,
        'Failure ' + spec.id + ': ' + result.errors.join(', '),
      )
      samples.push(result.states.map((r) => r.digest).join())
    }
  } finally {
    await browser.close()
  }
  assert(new Set(samples).size === samples.length, 'Indistinguishable variants')
  const record = {
    status: 'experimental',
    id: spec.id,
    version: spec.version,
    files: files(out),
    probe: hash(fs.readFileSync(require.resolve('./trial-probe-v1'))),
  }
  write(path.join(out, 'trial.json'), record)
  return {
    id: spec.id,
    variants: samples.length,
    states:
      spec.plan.steps.length * 2 * (spec.plan.motion ? 2 : 1) * samples.length,
    receipt: hash(JSON.stringify(record)),
  }
}
function inspect(dir, { skipRetired = false } = {}) {
  const trial = read(inside(dir, 'trial.json')),
    actual = files(dir)
  delete actual['trial.json']
  delete actual['verified.json']
  assert(
    JSON.stringify(actual) === JSON.stringify(trial.files),
    'Experiment changed',
  )
  // Older immutable versions can coexist in a private library. Never return
  // a retired verifier's result as current evidence or admit it for a build.
  const current = hash(fs.readFileSync(require.resolve('./trial-probe-v1')))
  if (skipRetired && trial.probe !== current) return null
  assert(trial.probe === current, 'Repeat with current verifier')
  const { spec } = validate(path.join(dir, 'experiment'))
  for (let i = 0; i < spec.variants.length; i++) {
    const r = read(inside(dir, 'test-' + i + '/report.json'))
    assert(
      r.source === hash(JSON.stringify(files(inside(dir, 'build-' + i)))),
      'Implementation changed',
    )
    assert(
      r.passed &&
        r.errors.length === 0 &&
        [390, 1280].every((w) =>
          spec.plan.steps.every((s) =>
            r.states.some((v) => v.width === w && v.id === s.id),
          ),
        ),
      'Incomplete behavioral coverage',
    )
    for (const w of [390, 1280])
      for (const reduced of spec.plan.motion ? [true, false] : [false]) {
        const sequence = r.states.filter(
          (v) => v.width === w && v.reduced === reduced,
        )
        assert(
          sequence.length === spec.plan.steps.length &&
            sequence.every(
              (step, i) =>
                step.id === spec.plan.steps[i].id &&
                JSON.stringify(step.assertions) ===
                  JSON.stringify(spec.plan.steps[i].checks),
            ),
          'Missing state coverage',
        )
      }
    for (const s of r.states)
      assert(
        trial.files['test-' + i + '/' + s.file] === s.digest,
        'Missing screenshot',
      )
  }
  return { spec, receipt: hash(JSON.stringify(trial)) }
}
async function publish(dir, review, library) {
  const { spec, receipt } = inspect(dir)
  assert(
    review.receipt === receipt &&
      review.accepted === true &&
      text(review.reviewer) &&
      review.reviewer !== spec.author &&
      text(review.findings),
    'Require independent review of this trial',
  )
  const target = path.resolve(library, spec.id, String(spec.version))
  assert(!fs.existsSync(target), 'Version already exists')
  fs.mkdirSync(library, { recursive: true })
  const tmp = fs.mkdtempSync(path.join(library, '.replay-'))
  try {
    const fresh = path.join(tmp, 'version')
    await trial(inside(dir, 'experiment'), fresh)
    const checked = inspect(fresh)
    write(path.join(fresh, 'verified.json'), {
      review,
      status: 'verified',
      receipt: checked.receipt,
    })
    assert(
      !fs.existsSync(path.dirname(target)) ||
        !fs.lstatSync(path.dirname(target)).isSymbolicLink(),
      'Unsafe destination',
    )
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.renameSync(fresh, target)
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
  return target
}
function search(query, optional, limit = 5) {
  const all = read(path.join(__dirname, 'knowledge.json'))
  for (const r of require('./reading-list').select()) {
    all.push({
      id: 'reading-' + r.id,
      status: 'research-lead',
      source: r.url,
      context: [
        r.topic,
        r.title,
        r.author,
        r.topic === 'levels' ? 'level map layout' : '',
      ].join(' '),
      principle: r.exercise,
      limits: r.access,
    })
  }
  for (const name of fs.readdirSync(built)) {
    const folder = path.join(built, name)
    if (!fs.statSync(folder).isDirectory()) continue
    const { spec } = validate(folder)
    all.push({ ...spec, status: 'experimental', folder })
  }
  for (const library of new Set([
    path.join(__dirname, '..', 'library'),
    optional,
  ]))
    if (library && fs.existsSync(library))
      for (const id of fs
        .readdirSync(library)
        .filter((x) => /^[a-z][a-z0-9-]*$/.test(x))) {
        for (const v of fs
          .readdirSync(inside(library, id))
          .filter((x) => /^\d+$/.test(x))) {
          const dir = inside(library, id + '/' + v),
            record = read(inside(dir, 'verified.json'))
          const valid = inspect(dir, { skipRetired: true })
          if (!valid) continue
          const { spec, receipt } = valid
          assert(
            spec.id === id &&
              spec.version === Number(v) &&
              receipt === record.receipt &&
              record.review.accepted === true,
            'Corrupt version',
          )
          all.push({
            ...spec,
            status: 'verified',
            folder: dir,
            example: path.join(dir, 'test-0/view-1.png'),
          })
        }
      }
  const q = words(query)
  const found = all
    .map((t) => {
      const tokens = words([t.id, t.context, t.purpose, t.principle].join(' '))
      return { score: [...q].filter((x) => tokens.has(x)).length, t }
    })
    .filter((r) => r.score)
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.t.version || 0) - (a.t.version || 0) ||
        Number(b.t.status === 'verified') - Number(a.t.status === 'verified'),
    )
  const ids = new Set()
  return found
    .filter(({ t }) => !ids.has(t.id) && ids.add(t.id))
    .slice(0, limit)
    .map(({ t }) => ({
      id: t.id,
      status: t.status,
      principle: t.principle,
      limits: t.limits,
      source: t.source,
      folder: t.folder,
      example: t.example,
    }))
}
function references(query = '') {
  return {
    mode: 'live-research',
    query: String(query || '').trim(),
    guidance: [
      'skills/aesthetic-studio/research/visual-portfolio.md',
      'skills/aesthetic-studio/research/style-research.md',
      'skills/aesthetic-studio/research/product-research.md',
      'skills/aesthetic-studio/foundations/anti-slop.md',
      'skills/aesthetic-studio/foundations/domain-truth-and-copy.md',
      'skills/aesthetic-studio/foundations/composition-and-grids.md',
      'skills/aesthetic-studio/foundations/typography.md',
      'skills/aesthetic-studio/foundations/color-theory.md',
      'skills/aesthetic-studio/foundations/interaction-and-components.md',
    ],
    note: 'Assemble a Visual Reference Portfolio (portfolio/) from live cross-disciplinary + product research (X/Twitter, Pinterest, Cosmos, Are.na, Savee, Behance, Layers, Fonts In Use, posters, interiors, Color-of-the-Day palettes, UI element teardowns), author every UI element bespoke in real tools, and enforce impeccable.style/slop/ anti-AI discipline.',
  }
}
module.exports = { validate, trial, inspect, publish, search, references }
