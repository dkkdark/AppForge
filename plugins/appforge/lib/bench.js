const fs = require('node:fs'),
  path = require('node:path'),
  { randomInt } = require('node:crypto')
const { assert, read, write, hash, files, inside, png } = require('./files')
const { PNG } = require('pngjs')
const modes = {
  baseline: 'Build directly from brief',
  legacy:
    'Use the archived pre-upgrade harness with the same model and budget, record its revision',
  synthesis:
    'Study one artwork and one website and draw components before composing screens',
  field: 'Ground in measured professional examples',
  domain: 'Model the professional workflow first',
  authors: 'Explore independent structural models',
  boards: 'Compare image boards first',
  craft: 'Study palette relationships and real controls',
  critics: 'Use independent reviews',
  edit: 'Test removal against the incumbent',
  full: 'Run the full AppForge method',
}
const tasks = [
  'A multilingual site for a travelling shadow theatre. Let a family plan a matinee.',
  'A cooperative sound puzzle about finding a path in fog.',
  'A lent-book tracker for two households with offline returns.',
  'Compare alternate takes and mark pickups in a radio studio.',
  'Coordinate changing platforms on a crowded commuter railway.',
  'Compose print scores from the gaps between field recordings.',
  'One-handed mobile check-in at a quiet reading room.',
  'A shared live cue sheet for puppeteers and lighting technicians.',
]
const dimensions =
  'understanding domain audience color typography composition hierarchy originality craft meaning interaction complexity functionality accessibility responsive'.split(
    ' ',
  )
function execute(action, dir, file) {
  if (action === 'tasks') return { tasks, modes, dimensions }
  const input = read(file)
  if (action === 'prepare') {
    assert(
      input.modes?.length === 2 &&
        new Set(input.modes).size === 2 &&
        input.modes.every((m) => Object.hasOwn(modes, m)),
      'Choose two modes',
    )
    assert(
      input.model &&
        input.brief &&
        Number.isInteger(input.turns) &&
        input.turns > 0 &&
        ['calibration', 'holdout'].includes(input.split),
      'Declare controls',
    )
    fs.mkdirSync(dir)
    const order = randomInt(2) ? input.modes : [...input.modes].reverse()
    write(path.join(dir, 'private.json'), { ...input, order })
    for (const name of input.modes)
      write(path.join(dir, name, 'request.json'), {
        brief: input.brief,
        model: input.model,
        turns: input.turns,
        method: modes[name],
      })
    return { pending: input.modes }
  }
  const cfg = read(inside(dir, 'private.json')),
    publicDir = path.join(dir, 'public')
  if (action === 'pair') {
    assert(!fs.existsSync(publicDir), 'Already paired')
    const bundle = { brief: cfg.brief, dimensions, views: {} }
    const out = []
    let plan
    for (const [i, name] of cfg.order.entries()) {
      const folder = inside(dir, name),
        usage = read(inside(folder, 'usage.json')),
        proof = inside(folder, 'proof'),
        report = read(inside(proof, 'report.json'))
      assert(
        usage.model === cfg.model &&
          Number.isInteger(usage.turns) &&
          usage.turns > 0 &&
          usage.turns <= cfg.turns,
        'Model or budget mismatch',
      )
      for (const k of ['seconds', 'interventions', 'usd'])
        assert(
          Number.isFinite(usage[k]) && usage[k] >= 0,
          'Missing measured cost ' + k,
        )
      assert(
        report.source ===
          hash(JSON.stringify(files(inside(folder, 'product')))),
        'Source changed',
      )
      const key = JSON.stringify(report.plan)
      assert(!plan || key === plan, 'Different scenarios')
      plan = key
      const label = 'AB'[i]
      bundle.views[label] = report.states.map((r, j) => {
        const source = inside(proof, r.file),
          filename = label + j + '.png'
        assert(hash(fs.readFileSync(source)) === r.digest, 'Screenshot changed')
        out.push([filename, PNG.sync.write(png(source))])
        return filename
      })
    }
    write(path.join(publicDir, 'pair.json'), bundle)
    for (const [name, bytes] of out)
      fs.writeFileSync(path.join(publicDir, name), bytes)
    write(path.join(dir, 'binding.json'), {
      digest: hash(JSON.stringify(files(dir))),
    })
    return bundle
  }
  assert(action === 'report', 'Use tasks, prepare, pair or report')
  const frozen = files(dir)
  delete frozen['binding.json']
  assert(
    read(inside(dir, 'binding.json')).digest === hash(JSON.stringify(frozen)),
    'Benchmark changed',
  )
  assert(
    ['A', 'B', 'tie', 'reject'].includes(input.choice) &&
      ['human', 'agent'].includes(input.by) &&
      input.uncertainty &&
      dimensions.every((k) => input.notes?.[k]),
    'Supply separate judgments, provenance and uncertainty',
  )
  return {
    split: cfg.split,
    assessment: input,
    winner: cfg.order['AB'.indexOf(input.choice)] || input.choice,
    results: cfg.order.map((mode) => ({
      mode,
      usage: read(inside(dir, mode + '/usage.json')),
      passed: read(inside(dir, mode + '/proof/report.json')).passed,
    })),
    promotion: 'No automatic promotion',
  }
}
module.exports = { execute }
