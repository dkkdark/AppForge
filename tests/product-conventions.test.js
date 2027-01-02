const test = require('node:test')
const assert = require('node:assert/strict')
const os = require('node:os')
const path = require('node:path')
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const session = require('../plugins/appforge/lib/session')
const { syncState } = require('../plugins/appforge/lib/workflow')
const { write } = require('../plugins/appforge/lib/files')
const { genre } = require('../plugins/appforge/lib/design-pressure')
const { check } = require('../plugins/appforge/lib/task-comparison')
const { relatedPalette } = require('../plugins/appforge/lib/reference-style')
const { version, executable, directory } = require('../plugins/appforge/lib/runtime')
const temp = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'af-conventions-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('loaded plugin identifies an older checkout without switching to it or executing anything in it', (t) => {
  const cwd = temp(t)
  const other = path.join(cwd, 'plugins/appforge')
  fs.mkdirSync(path.join(other, '.codex-plugin'), { recursive: true })
  const manifest = path.join(other, '.codex-plugin/plugin.json')
  write(manifest, { name: 'appforge', version: '3.3.1' })
  fs.writeFileSync(path.join(other, 'forge.js'), 'throw Error("wrong copy")')
  const run = (expected = version) =>
    JSON.parse(
      execFileSync(process.execPath, [executable, 'doctor', '--brief', expected], { cwd, stdio: 'pipe' }),
    )
  const doctor = run()
  assert.equal(doctor.checkout.version, '3.3.1')
  assert.equal(doctor.directory, directory)
  assert.equal(doctor.executable, executable)
  assert.equal(doctor.version, version)
  assert.equal(version, require('../package.json').version)
  assert.ok(
    fs
      .readFileSync(path.join(directory, 'skills/appforge/SKILL.md'), 'utf8')
      .includes('doctor --brief ' + version),
  )
  assert.throws(() => run('3.3.1'), /loaded AppForge 3.3.1/)
  fs.writeFileSync(manifest, 'broken')
  assert.equal(run().checkout.version, 'unknown')
  write(manifest, { version })
  assert.equal(run().checkout, undefined)
  const root = path.join(cwd, 'private')
  session.start(root, 'Private study', {}, true)
  const packet = session.packet(root, 'discover')
  assert.equal(packet.tools.version, version)
  assert.equal(packet.tools.directory, directory)
  assert.equal(packet.artDirection, 6)
})

test('old 3.5 commissions keep their original guides, baseline and logo contracts', (t) => {
  const root = path.join(temp(t), 'run')
  session.start(root, 'Library', {}, true)
  const prior = session.load(root)
  prior.artDirection = 2
  syncState(prior)
  write(path.join(root, 'session.json'), prior)
  const task = session.packet(root, 'discover')
  assert.equal(task.artDirection, 2)
  assert.ok(!task.schema.properties.baseline)
  assert.ok(task.schema.properties.visualEvidence)
  const file = path.join(directory, 'agents/3.5/discover.md')
  assert.ok(task.instructions.startsWith(fs.readFileSync(file, 'utf8').trim()))
  assert.equal(
    require('../plugins/appforge/lib/brand-board').schema(0, true, 2).properties.mark.type,
    'string',
  )
  assert.ok(!require('../plugins/appforge/lib/task-comparison').fields(2).peers)
})

test('supplementary ink is a contrasting neutral in open palettes only', () => {
  const palette = ['#E97053', '#1FB7E8', '#FFFFFD']
  const chips = palette.map((value) => ({ value }))
  const allowed = (fill, extra = true) => relatedPalette([...palette, fill], chips, extra)
  assert.ok(allowed('#162633'))
  assert.ok(!allowed('#162633', false))
  assert.ok(!allowed('#4F4599'))
  assert.ok(!allowed('#777777'))
  assert.ok(allowed('#767676'))
  assert.ok(!relatedPalette([...palette, '#161616', '#262626'], chips, true))
  assert.ok(!relatedPalette(['#111111', '#E97053'], [{ value: '#333333' }], true))
  assert.ok(relatedPalette(palette, chips, false))
})

test('an open product direction may add a new accent while keeping its source ground and ink', () => {
  const anchors = ['#FAFAFA', '#232323'].map((value) => ({ value }))
  const valid = (...colors) => relatedPalette(colors, anchors, true, true)
  assert.ok(valid('#FFFFFF', '#161617', '#007A56'))
  assert.ok(!valid('#FFFFFF', '#F9F9F9', '#007A56'))
  assert.ok(!valid('#FFFFFF', '#222222', '#007A56', '#E04B22'))
  assert.ok(!relatedPalette(['#FFFFFF', '#222222', '#007A56'], anchors, true))
})
test('direct task comparisons reject unnamed, repeated and unsupported passes', () => {
  const tests = [
    { sourceId: 'one', cue: 'City', check: 'Read the destination' },
    { sourceId: 'two', cue: 'Seats', check: 'Show the available seats' },
  ]
  const peers = tests.map(({ sourceId }, i) => ({
    sourceId,
    result: 'meets',
    evidence: i ? 'Free seats remain visible next to the train' : 'The city fits on the narrow screen',
  }))
  const art = (change = {}, verdict = 'accept') =>
    check('art', tests, { peers: [peers[0], { ...peers[1], ...change }], verdict })
  assert.doesNotThrow(() => art())
  assert.throws(() => art({ sourceId: 'one' }), /comparison once/)
  assert.throws(() => art({ sourceId: 'shop' }), /comparison once/)
  assert.throws(() => art({ evidence: peers[0].evidence }), /observed results/)
  assert.throws(() => art({ evidence: tests[1].check }), /observed results/)
  assert.throws(() => art({ result: 'behind' }), /before accepting/)
  assert.doesNotThrow(() => art({ result: 'unverified' }, 'blocked'))
  assert.doesNotThrow(() => art({ result: 'behind' }, 'revise'))
  assert.throws(() => check('art', tests, { verdict: 'accept', peers: [] }), /direct products/)
})

test('independent readers receive one relevant counterexample after the first look, never a style menu', () => {
  assert.equal(genre('A search page'), '')
  assert.equal(genre('Compare retro and Swiss'), '')
  assert.match(genre('Покажи архитектурные курсы'), /real joint/)
  assert.doesNotMatch(genre('Покажи архитектурные курсы'), /chrome|giant numbers/)
  for (const name of [
    'Swiss',
    'Editorial design',
    'Brutalist',
    'Industrial aesthetic',
    'Architecture',
    'Y2K',
    'Minimalism',
    'Retro',
  ])
    assert.match(genre(name), /single cue/)
})
