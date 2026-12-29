const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const workflow = require('../plugins/appforge/lib/workflow')
const { write, read } = require('../plugins/appforge/lib/files')
const session = require('../plugins/appforge/lib/session')
function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-flow-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}
const ids = [
  'discover',
  'research',
  'portfolio',
  'kit-2',
  'kit-1',
  'inspect-1',
  'inspect-2',
  'author-1',
  'author-2',
  'jury',
  'compare-2',
  'compare-1',
  'build',
  'technical',
  'art',
]
function fixture(root, names, overrides = {}) {
  const s = {
    stage: 'complete',
    preview: 'fast',
    scope: 'product',
    directions: 2,
    manual: false,
    brief: 'Catalog',
    pending: [],
    portfolioIndex: path.join(root, 'portfolio/index.html'),
    portfolioReview: { sources: [] },
    log: names.map((id, i) => ({
      id,
      actor: 'worker-' + i,
      packet: 'test-packet-' + id,
      assignedAt: '2026-01-01',
    })),
    ...overrides,
  }
  workflow.initialize(root, s)
  return s
}
test('missing any required role or direction prevents automatic export', (t) => {
  const dir = sandbox(t)
  const out = path.join(dir, 'site')
  for (const name of ids) {
    const s = fixture(
      dir,
      ids.filter((id) => id !== name),
    )
    assert.throws(() => workflow.deliver(s, out), /Missing required step/)
    assert(!fs.existsSync(out + '.review'))
  }
  assert.throws(
    () => workflow.audit(fixture(dir, ids, { manual: true })),
    /selection/,
  )
  const order = ids.slice()
  ;[order[5], order[7]] = [order[7], order[5]]
  assert.throws(() => workflow.audit(fixture(dir, order)), /required step/)
  const reused = fixture(dir, ids)
  reused.log.at(-1).actor = reused.log[0].actor
  workflow.initialize(dir, reused)
  assert.throws(() => workflow.audit(reused), /reused agent/)
})
test('a complete workflow returns a portable portfolio and a separate agent report', (t) => {
  const dir = sandbox(t)
  const s = fixture(dir, ids)
  fs.mkdirSync(path.dirname(s.portfolioIndex))
  fs.writeFileSync(s.portfolioIndex, '<a href="sources.json">Sources</a>')
  write(path.join(dir, 'portfolio/sources.json'), [])
  const out = path.join(dir, 'site')
  const result = workflow.deliver(s, out)
  assert.equal(read(result.report).steps.length, ids.length)
  assert.equal(read(result.report).portfolio, 'portfolio/index.html')
  assert(fs.existsSync(result.portfolio))
  assert(!fs.existsSync(out))
  assert(
    workflow.audit(
      fixture(dir, ids.slice(0, 12), {
        scope: 'design',
        stage: 'design-ready',
      }),
    ).done,
  )
})
test('packets, assignments, and session scope cannot be swapped after dispatch', (t) => {
  const dir = sandbox(t)
  const run = path.join(dir, 'run')
  session.start(run, 'Hair styling website', {}, true)
  const batch = path.join(dir, 'batch')
  session.pack(run, batch)
  const task = session.assign(run, 'discover', 'worker')
  assert.throws(() => session.assign(run, 'discover', 'worker-2'), /Pack/)
  session.assign(run, 'discover', 'worker-2', 'Agent unavailable')
  assert.throws(
    () => session.assign(run, 'discover', 'worker', 'retry'),
    /independent/,
  )
  assert.equal(session.load(run).workflow.events[0].replacedAgent, 'worker')
  fs.appendFileSync(task.packet, ' ')
  const file = path.join(dir, 'response.json')
  write(file, {})
  assert.throws(
    () => session.submit(run, 'discover', file, 'worker-2'),
    /packet changed/,
  )
  const s = session.load(run)
  s.workflow.assignments.discover.actor = 'another'
  write(path.join(run, 'session.json'), s)
  assert.throws(() => session.load(run), /outside the coordinator/)
})
test('web export keeps a portable, required decision report separate from the public product', t => {
  const dir=sandbox(t)
  const decisionFile=path.join(dir,'explanation/index.html')
  const s=fixture(dir,ids,{trace:true,best:{decisionFile}})
  assert.throws(()=>workflow.audit(s),/Missing reviewed screen evidence/)
  fs.mkdirSync(path.dirname(decisionFile))
  fs.writeFileSync(decisionFile,'<h1>Button decisions</h1>')
  write(path.join(dir,'explanation/decisions.json'),{decisions:[]})
  fs.mkdirSync(path.dirname(s.portfolioIndex))
  fs.writeFileSync(s.portfolioIndex,'<h1>Portfolio</h1>')
  const site=path.join(dir,'public')
  const result=workflow.deliver(s,site)
  assert.equal(read(result.report).decisions,'decisions/index.html')
  assert.equal(result.decisions,site+'.review/decisions/index.html')
  assert.match(fs.readFileSync(result.portfolio,'utf8'),/\.\.\/decisions\/index.html/)
  assert(fs.existsSync(path.join(site+'.review','decisions/decisions.json')))
  assert(!fs.existsSync(site))
})
