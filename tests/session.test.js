const test = require('node:test'),
  assert = require('node:assert/strict')
const path = require('node:path'),
  fs = require('node:fs'),
  os = require('node:os')
const {
  start,
  submit,
  load,
  packet,
} = require('../plugins/appforge/lib/session')
const {
  write,
  read,
  inside,
  snapshot,
} = require('../plugins/appforge/lib/files')
const { check } = require('../plugins/appforge/lib/contracts')
const lab = require('../plugins/appforge/lib/lab')
const { colors, compare } = require('../plugins/appforge/lib/signals')
const { execute } = require('../plugins/appforge/lib/bench')
const studio = require('../plugins/appforge/lib/studio')
const { layers } = require('../plugins/appforge/lib/contracts')
const { PNG } = require('pngjs')
function draw(folder, name, seed, portrait = false) {
  const image = new PNG({
    width: portrait ? 90 : 160,
    height: portrait ? 160 : 106,
  })
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < image.width; x++) {
      const i = (y * image.width + x) * 4
      const p = seed % 2 === 0 ? (y + seed) % 29 : (x + seed) % 23
      image.data.fill(p < 9 ? (seed * 7) % 180 : 230, i, i + 3)
      image.data[i + 3] = 255
    }
  const file = name + '.png'
  fs.writeFileSync(path.join(folder, file), PNG.sync.write(image))
  return file
}
function proposal(folder, i) {
  fs.mkdirSync(path.join(folder, 'sources'), { recursive: true })
  fs.writeFileSync(
    path.join(folder, 'sources', 'stripes.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h150v90H0z"/></svg>',
  )
  return {
    editable: 'sources',
    markRegion: [0, 0, 150, 90],
    premise: 'Test ' + i,
    decisions: Object.fromEntries(
      layers.map((k, j) => [
        k,
        {
          sourceId: j % 2 ? 'po' : 'korg',
          region: [j * 8, 2, 50, 48],
          observation: k,
          construction: 'test',
          rejected: 'test',
          test: k,
        },
      ]),
    ),
    studies: [0, 1].map((n) => ({
      file: draw(folder, 'kit' + i + n, 10 * i + n + 2),
      principle: 'test' + n,
    })),
    selected: 1,
    reason: 'test',
    tools: read(fixture + '/author-1.json').tools,
  }
}
function visualDecision() {
  return {
    firstRead: 'test focus',
    tests: Object.fromEntries(
      ['composition', 'hierarchy', 'controls', 'material', 'continuity'].map(
        (k) => [k, { passed: true, region: 'test', evidence: 'observed' }],
      ),
    ),
    alternative: 'alternate',
    decision: 'pass',
    action: 'preserve',
  }
}
const finish = () => ({
  ...visualDecision(),
  comparison: {
    combination: 'test',
    desktop: 'large',
    mobile: 'small',
    outcome: 'retain',
  },
})
const differences = Object.fromEntries(
  [...layers, 'composition'].map((k) => [
    k,
    { distinct: true, evidence: 'tested ' + k },
  ]),
)
const fixture = path.resolve('evidence/rehearsal')
function setup(t, option) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'appforge-test-')),
    root = path.join(folder, 'run')
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  start(root, 'Rehearsal metronome', option)
  const send = (id, d, who = id) => {
    const file = path.join(folder, id + '.json')
    write(file, d)
    return submit(root, id, file, who)
  }
  return { root, folder, send }
}
const travel = ['tempo', 'meter', 'play', 'restore']
const product = {
  inventory: { speed: 'tempo choice', play: 'play key' },
  domains: [['new', 'domain', 'γ']],
  productTypes: ['unclassified hybrid'],
  intentions: ['test'],
  surfaces: ['invisible keys'],
  interactions: ['counterpoint'],
  purpose: 'Practice',
  audience: ['Students'],
  journeys: travel.map((id) => ({
    id,
    goal: id,
    success: 'observable',
    recovery: 'stop',
  })),
  content: ['BPM'],
  constraints: [],
  assumptions: [],
  unknowns: [],
  specializations: [
    { need: 'phase', investigate: 'Audio clock', test: 'Click interval' },
  ],
  targets: [
    {
      surface: 'invisible keys',
      runtime: 'browser',
      capabilities: ['audio'],
      unavailable: [],
    },
  ],
}
const review = {
  verdict: 'accept',
  findings: [
    {
      region: 'fixture',
      observation: 'test only',
      consequence: 'Synthetic gate exercise',
    },
  ],
  actions: [],
  uncertainty: 'No human judgment',
}
test('novel semantics are independent of executable capabilities', (t) => {
  const { root, send } = setup(t, { preview: 'quick' })
  assert.throws(() => send('discover', { ...product, targets: [] }))
  const d = structuredClone(product)
  d.targets[0].unavailable = ['External hardware']
  assert.equal(send('discover', d).stage, 'blocked')
  assert.deepEqual(load(root).blockers, ['External hardware'])
})
test('real trial integrity, retrieval, visual measurements and evidence mutation', (t) => {
  const { folder } = setup(t)
  const v = path.join(folder, 'copy')
  snapshot('evidence/component/run', v)
  assert.equal(lab.inspect(v).spec.id, 'meter-accent-rail')
  fs.appendFileSync(path.join(v, 'build-0/index.html'), ' ')
  assert.throws(() => lab.inspect(v), /changed/)
  assert.throws(() => inside(v, '../run/session.json'))
  assert.equal(colors({ a: '#000000', b: '#ffffff' }).a.contrast.b, 21)
  assert.equal(
    compare(
      fixture + '/verified/report.json',
      fixture + '/verified/report.json',
    ).colorOverlap,
    1,
  )
  assert(
    lab
      .search('rhythm metronome')
      .some((s) => s.id === 'meter-accent-rail' && s.status === 'verified'),
  )
  assert(lab.search('WebGL shader').some((s) => s.id === 'light-field'))
  for (const name of fs.readdirSync('plugins/appforge/techniques'))
    lab.validate('plugins/appforge/techniques/' + name)
})
const axes = ['visual', 'function', 'content']
const construction = Object.fromEntries(
  ['A', 'B'].map((k, i) => [
    k,
    {
      medium: i ? 'instrument' : 'lettering',
      type: 'workhorse',
      action: 'text',
      structure: i ? 'canvas' : 'document',
      recognizable: true,
      materialHolds: true,
      productCopy: true,
      sharedTaskVisible: true,
      evidence: 'tempo readout',
    },
  ]),
)
const benchmarkReview = Object.fromEntries(
  axes.map((axis) => [
    axis,
    { state: 'tempo', preserved: true, evidence: 'counted pulses' },
  ]),
)
for (const [fixed, quick] of [
  [true, false],
  [false, false],
  [false, true],
])
  test(
    (quick ? 'quick preview ' : 'full preview ') +
      'end-to-end product with real browser evidence and ' +
      (fixed ? 'user-supplied constraints' : 'independent art studio'),
    (t) => {
      const rules = Object.fromEntries(
        [...layers, 'composition'].map((k, j) => [
          k,
          {
            sourceId: j % 2 ? 'po' : 'korg',
            region: [j * 8, 2, 50, 48],
            metric: j === 1 ? 'ink' : 'aspect',
            rule: 'guide ' + k,
            guide: 'brief:fixture',
          },
        ]),
      )
      const { root, folder, send } = setup(t, {
        preview: quick ? 'quick' : 'full',
        rounds: 1,
        ...(fixed
          ? { lockedRules: { 'bind-1': { rules }, 'bind-2': { rules } } }
          : {}),
      })
      const { inventory, ...legacy } = product
      if (!fixed) assert.throws(() => send('discover', legacy), /inventory/)
      send('discover', fixed ? legacy : product)
      const references = ['po', 'korg'].map((id, i) => {
        const image = id + '.png'
        fs.copyFileSync(
          path.join('evidence/component', i ? 'actual.png' : 'stress.png'),
          path.join(folder, image),
        )
        return {
          id,
          image,
          discipline: id,
          source: 'https://' + id + '.example.org/',
          title: id,
          credit: 'test',
          rights: 'test',
          date: '2026-12-12',
          region: '0,0,50,48',
          observation: 'test',
          measurement: 'none',
          hypothesis: 'test',
          principle: 'test',
          impression: 'test',
          transfer: 'test',
          limit: 'test',
        }
      })
      const products = ['po', 'korg', 'pulse'].map((entry) => ({
        name: entry,
        url: 'https://' + entry + '.example.org/',
        entry,
        inside: entry + '2',
        relationship: 'direct',
        visual: 'rail',
        function: 'tap',
        content: 'meter',
        returnPath: 'history',
        limit: 'store',
      }))
      const extra = ['po2', 'korg2', 'pulse', 'pulse2'].map((id, i) => ({
        ...references[0],
        source: 'https://' + id.replace('2', '') + '.example.org/',
        id,
        image: draw(folder, id, 70 + i),
      }))
      send('research', {
        audienceEvidence: ['hypothesis'],
        domainRules: ['music'],
        objects: ['clock'],
        decisions: ['start'],
        opportunities: ['rhythm'],
        gaps: [],
        ...(fixed
          ? { references }
          : { products, references: [...references, ...extra] }),
        investigations: references.map((r, i) => ({
          question: r.id,
          sourceIds: [
            r.id,
            references[1 - i].id,
            ...(fixed ? [] : [r.id + '2']),
          ],
          test: 'tempo',
        })),
        workflows: travel.map((journey) => ({
          journey,
          object: 'clock',
          before: 'setup',
          action: 'start',
          after: 'play',
          costOfError: 'drift',
          source: 'test',
        })),
      })
      assert.equal(packet(root).stage, 'editor')
      const needs = [
        {
          id: 'tempo',
          journeys: travel,
          question: 'Will the click survive a tempo change?',
          rationale: 'Audibility during rehearsal',
          placement: 'Transport',
          test: 'Count intervals',
          decision: 'include',
          evidence: 'artifact',
          medium: 'Transport readout',
          source: 'Recorded product',
        },
      ]
      const media = fixed
        ? {}
        : {
            transfers: Object.fromEntries(
              axes.map((axis, i) => [
                axis,
                {
                  decision: 'change ' + axis,
                  need: 'tempo',
                  journey: 'tempo',
                  origin: 'agent',
                  examples: ['po', i ? 'pulse' : 'korg'],
                  gap: 'drift',
                  test: 'count',
                  reject: 'speed',
                },
              ]),
            ),
            photography: { need: 'unneeded', reason: 'tempo control' },
          }
      assert.throws(() => send('editor', { ...media, needs: [] }))
      assert.throws(
        () => send('editor', { ...media, needs }, 'discover'),
        /independent/,
      )
      assert.throws(
        () =>
          send('editor', {
            ...media,
            needs: [{ ...needs[0], journeys: ['tempo'] }],
          }),
        /every journey/,
      )
      assert.throws(
        () =>
          send('editor', {
            ...media,
            needs: [{ ...needs[0], evidence: 'verified' }],
          }),
        /permission/,
      )
      assert.throws(
        () =>
          send('editor', {
            ...media,
            needs: [
              {
                ...needs[0],
                evidence: 'verified',
                source: 'supplied:source',
                rights: 'test',
                file: 'po.png',
              },
            ],
          }),
        /authenticate/,
      )
      send('editor', { ...media, needs })
      assert.equal(packet(root).stage, fixed ? 'bind' : 'aesthetic')
      const first = proposal(folder, 0)
      if (fixed) {
        assert.throws(() => send('bind-1', { rules: {} }))
        for (const id of ['bind-1', 'bind-2']) send(id, { rules }, 'researcher')
      } else {
        for (const i of [1, 2]) {
          const ref = (key, file) => ({
            title: key,
            source: 'supplied:' + key,
            credit: 'fixture',
            rights: 'test',
            file,
            region: [0, 0, 50, 48],
            observation: key,
            principle: key,
            exclude: key,
          })
          const element = (region) => ({
            region,
            construction: 'line',
            meaning: 'motion',
          })
          const d = {
            art: ref('art' + i, draw(folder, 'art' + i, 36 + i)),
            study: {
              element: 'play',
              gameOrProductRef: 'po',
              method: 'https://example.org/study',
              observed: 'edge',
              choice: 'pulse',
              spatialRule: 'rail ' + i,
              typeAndColor: 'counter',
              subjectDetail: 'pulse',
            },
            artDirection: {
              medium: 'paper',
              defaultLayout: 'dashboard',
              relationship: 'folds',
              translation: 'counts',
              remove: 'decoration',
            },
            web: ref('web', 'korg.png'),
            subject: 'rhythm',
            operation: 'pulse',
            transformation: 'separate beats',
            limits: 'fixture',
            editable: 'sources',
            sheet: draw(folder, 'sheet' + i, 30 + i),
            medium: 'test',
            prompt: 'test fixture',
            colors: {
              origin: 'test',
              roles: { ink: 'foreground' },
              alternative: 'two',
              comparison: 'one',
            },
            elements: {
              speed: element([0, 0, 70, 50]),
              play: element([73, 50, 60, 55]),
            },
            transition: {
              element: 'play',
              before: [0, 0, 70, 50],
              after: [30, 30, 70, 50],
              change: 'test',
            },
            tools: first.tools,
          }
          const who = i === 1 ? 'alice' : 'bob'
          const id = 'aesthetic-' + i
          assert.throws(
            () => send(id, { ...d, art: ref('same', 'po.png') }, who),
            /independent artwork/,
          )
          assert.throws(
            () => send(id, { ...d, sheet: 'po.png' }, who),
            /new component sheet/,
          )
          assert.throws(
            () =>
              send(id, { ...d, elements: { speed: d.elements.speed } }, who),
            /play/,
          )
          assert.throws(
            () =>
              send(
                id,
                {
                  ...d,
                  transition: { ...d.transition, after: d.transition.before },
                },
                who,
              ),
            /visible change/,
          )
          send(id, d, who)
        }
        assert.ok(
          !packet(root, 'identity-1').data.atlas.sheet.includes('aesthetic-2'),
        )
      }
      assert.equal(packet(root).stage, 'identity')
      if (fixed)
        assert.throws(
          () => send('identity-1', first, 'researcher'),
          /independent/,
        )
      if (fixed)
        assert.equal(
          packet(root, 'identity-1').data.binding.mark.expected,
          1.0417,
        )
      const wrong = structuredClone(first)
      wrong.decisions.color.region[0] = 100000
      assert.throws(() => send('identity-1', wrong, 'alice'), /Region/)
      send('identity-1', first, 'alice')
      assert.throws(() => send('identity-2', first, 'bob'), /original/)
      send('identity-2', proposal(folder, 1), 'bob')
      const maker = read('evidence/component/submission.json')
      const m = 'evidence/component/submission.json'
      if (quick) {
        assert.equal(packet(root).stage, 'author')
        assert.throws(() => packet(root, 'maker-1'), /pending/)
        assert.equal(packet(root, 'author-1').data.atlas.study.element, 'play')
      } else {
        assert(
          fs.existsSync(
            packet(root, 'maker-1').data.identity.decisions.mark.crop,
          ),
        )
        assert.equal(
          packet(root, 'maker-1').data.fieldwork.investigations.length,
          1,
        )
        submit(root, 'maker-1', m, 'alice')
        assert.throws(() => submit(root, 'maker-2', m, 'alice'), /independent/)
        assert.throws(
          () => submit(root, 'maker-2', m, 'bob'),
          /independent component alternatives/,
        )
        const other = structuredClone(maker),
          experiment = other.experiments[0]
        snapshot('evidence/phase', path.join(folder, 'phase'))
        experiment.trial = 'phase'
        experiment.technique = 'phase-lens'
        experiment.drawings = experiment.drawings
          .slice(0, 2)
          .map((drawing, i) => ({
            ...drawing,
            file: 'phase/test-' + i + '/view-1.png',
          }))
        send('maker-2', other, 'bob')
      }
      const key = maker.experiments[0].element
      for (const [i, name] of ['alice', 'bob'].entries()) {
        const data = read(fixture + '/author-1.json')
        data.references = { po: 'first', korg: 'second' }
        data.fit = {
          expectation: 'rehearsal',
          wrongDomain: 'stopwatch',
          typeTrial: 'two',
          colorTrial: 'one',
          reason: 'numeric stability',
        }
        data.contentViews = {
          tempo: {
            desktop: 'screen.png',
            mobile: 'mobile' + i + '.png',
            desktopRegion: [52, 44, 50, 48],
            mobileRegion: [5, 4, 50, 48],
            disclosure: 'Real product state',
            placement: 'Transport',
          },
        }
        data.editable = 'sources'
        data.thesis = 'Synthetic ' + i
        data.composition = 'Layout ' + i
        data.components[key] = 'test'
        if (i) data.screen = 'trials/1-1280-composition.png'
        for (const field of ['screen', 'toolkit'])
          (fs.copyFileSync(
            path.join(fixture, data[field]),
            path.join(folder, field + '.png'),
          ),
            (data[field] = field + '.png'))
        for (const [j, item] of data.trials.entries()) {
          fs.copyFileSync(
            path.join(fixture, item.image),
            path.join(folder, j + '.png'),
          )
          item.image = j + '.png'
        }
        if (!fixed) {
          data.alternative = {
            trial: 0,
            mobile: draw(folder, 'alternate' + i, 55 + i, true),
            constant: 'tempo',
            changed: 'grid',
            decision: 'focus',
          }
          fs.copyFileSync(
            path.join(fixture, 'trials/2-1280-composition.png'),
            path.join(folder, '0.png'),
          )
        }
        data.mobile = draw(folder, 'mobile' + i, 21 + i, true)
        data.secondary = draw(folder, 'next' + i, 27 + i)
        const structure = PNG.sync.read(
          fs.readFileSync(path.join(folder, data.screen)),
        )
        for (let y = 0; y < structure.height; y++)
          for (let x = 0; x < structure.width; x++) {
            const n = (y * structure.width + x) * 4
            structure.data.fill((i ? x < 150 : y < 150) ? 30 : 224, n, n + 3)
          }
        data.structure = 'blank' + i + '.png'
        fs.writeFileSync(
          path.join(folder, data.structure),
          PNG.sync.write(structure),
        )
        data.layerTrace = Object.fromEntries(layers.map((k) => [k, 'fixture']))
        if (fixed) {
          data.targets = Object.fromEntries(
            [...layers, 'composition'].map((k, j) => [
              k,
              {
                screen:
                  j === 1 ? [202, 350, 50, 48] : [j * 30 + 52, 44, 50, 48],
                mobile: [j * 5, j * 4, 50, 48],
                adaptation: k,
              },
            ]),
          )
          const swapped = structuredClone(data)
          swapped.targets.mark.screen = [52, 44, 100, 48]
          assert.throws(
            () => send('author-' + (i + 1), swapped, name),
            /diverged/,
          )
        } else {
          data.applications = {
            speed: {
              view: 'screen',
              region: [52, 44, 50, 48],
              continuity: 'test',
            },
            play: {
              view: 'mobile',
              region: [5, 4, 50, 48],
              continuity: 'test',
            },
          }
          assert.throws(
            () =>
              send(
                'author-' + (i + 1),
                { ...data, applications: { speed: data.applications.speed } },
                name,
              ),
            /play/,
          )
        }
        if (!i) {
          const missing = structuredClone(data)
          delete missing.contentViews
          assert.throws(() => send('author-1', missing, name), /contentViews/)
          const outside = structuredClone(data)
          outside.contentViews.tempo.mobileRegion = [9000, 0, 50, 50]
          assert.throws(() => send('author-1', outside, name), /Region/)
        }
        send('author-' + (i + 1), data, name)
      }
      if (!fixed && !quick) {
        assert.equal(packet(root).stage, 'critic')
        assert.throws(() => packet(root, 'jury'), /pending/)
        const visual = packet(root, 'critic')
        assert.deepEqual(Object.keys(visual.data), [
          'brief',
          'scope',
          'candidates',
        ])
        assert(!JSON.stringify(visual).includes('Synthetic 0'))
        for (const candidate of Object.values(visual.data.candidates))
          for (const file of Object.values(candidate))
            assert(fs.existsSync(file))
        const critic = {
          assessment: { A: visualDecision(), B: visualDecision() },
        }
        assert.throws(() => send('critic', critic, 'alice'), /independent/)
        critic.assessment.B.tests.controls.passed = false
        assert.throws(() => send('critic', critic), /Unresolved/)
        critic.assessment.B.tests.controls.passed = true
        send('critic', critic)
      }
      const blind = packet(root, 'jury')
      assert(
        Object.values(blind.data.candidates).every(
          (files) => files.length === (quick ? 11 : fixed ? 12 : 13),
        ),
      )
      assert(!JSON.stringify(blind).includes('Synthetic 0'))
      assert.throws(() => send('jury', { choice: 'A' }))
      assert(blind.data.sequence.includes('tempo desktop'))
      if (quick) {
        assert(blind.data.firstLook.A.alternativeMobile)
        assert(!JSON.stringify(blind.data.firstLook).includes('author-'))
        assert(
          !load(root).log.some((e) => ['maker', 'critic'].includes(e.role)),
        )
      }
      const accepted = quick
        ? {
            firstRead: 'tempo',
            visibleCraft: 'interval',
            alternative: 'grid',
            defects: [],
            decision: 'pass',
            action: 'keep',
            repairStage: 'author',
            answers: { tempo: 'fixture' },
          }
        : {
            domain: 'fixture',
            palette: 'fixture',
            typography: 'fixture',
            controls: 'fixture',
            credibility: 'fixture',
            decision: 'pass',
            action: 'preserve',
            answers: { tempo: 'fixture' },
          }
      send('jury', {
        ...(!fixed ? { construction } : {}),
        admission: { A: accepted, B: accepted },
        choice: 'A',
        distinctPremises: true,
        layers: differences,
        risks: { 'A-B': 'measured', 'B-A': 'measured' },
        difference: 'fixture',
        observations: { A: 'fixture', B: 'fixture' },
        substitution: 'test',
        reason: 'routing test',
      })
      const paused = packet(root)
      assert.equal(paused.stage, 'choice')
      if (!fixed)
        assert.deepEqual(
          paused.improvements.map((t) => t.axis),
          axes,
        )
      assert.equal(paused.awaiting, 'user')
      assert.deepEqual(
        paused.options.map((o) => o.label),
        ['A', 'B'],
      )
      assert(!load(root).selected)
      const html = fs.readFileSync(paused.gallery, 'utf8')
      for (const o of paused.options) {
        for (const view of ['desktop', 'mobile', 'detail', 'controls']) {
          assert(fs.existsSync(o[view]))
          assert(html.includes(path.basename(o[view])))
        }
      }
      assert(!/Synthetic|author-|artwork|trial-|<script|https?:/.test(html))
      assert.throws(() => packet(root, 'build'), /pending/)
      assert.throws(() => send('plan', {}), /Unexpected/)
      assert.throws(() => send('craft', {}), /Unexpected/)
      assert.throws(() => submit(root, 'select', 'Z'), /displayed/)
      assert.deepEqual(packet(root).options, paused.options)
      const target = load(root).ballot.B
      assert.equal(
        submit(root, 'select', fixed ? 'b' : '2').stage,
        quick ? 'maker' : 'craft',
      )
      if (quick) {
        const id = target.replace('author', 'maker')
        assert.deepEqual(packet(root).pending, [id])
        assert.equal(
          packet(root, id).data.approvedDesign.thesis,
          load(root).selected.thesis,
        )
        assert.equal(submit(root, id, m, 'fresh-maker').stage, 'craft')
      }
      assert.equal(load(root).selectedId, target)
      assert.equal(packet(root, 'craft').data.userChoice, 'B')
      assert.throws(() => submit(root, 'select', 'A'), /Unexpected/)
      const craft = read(fixture + '/craft.json')
      craft.comparisons[1].sourceId = 'po'
      snapshot(fixture + '/refined', path.join(folder, 'refined'))
      send('craft', craft, 'lead')
      submit(root, 'plan', fixture + '/plan.json', 'lead')
      const build = {
        contentCaptures: { tempo: { capture: 0, region: [827, 204, 117, 74] } },
        source: 'product',
        entry: 'index.html',
        implemented: read(fixture + '/plan.json').tests,
        boardTrace: {
          composition: 'fixture',
          play: 'key',
          speed: 'tempo',
          [key]: 'test',
          ...Object.fromEntries(layers.map((k) => [k, 'fixture'])),
        },
        passes: [{ focus: 'test', operation: 'PRESERVE', reason: 'test' }],
        tools: read(fixture + '/author-1.json').tools,
        limitations: [],
        blocked: [],
        proofs: ['proof'],
      }
      if (!fixed)
        build.rendered = {
          speed: { capture: 0, region: [827, 204, 117, 74] },
          play: { capture: 7, region: [1027, 216, 206, 50] },
        }
      snapshot(fixture + '/product', path.join(folder, 'product'))
      snapshot(fixture + '/verified', path.join(folder, 'proof'))
      if (!fixed) {
        const missing = structuredClone(build)
        delete missing.rendered
        assert.throws(() => send('build', missing, 'lead'), /rendered/)
        const wrong = structuredClone(build)
        wrong.rendered.play.capture = 9999
        assert.throws(() => send('build', wrong, 'lead'), /runtime capture/)
      }
      const missingContent = structuredClone(build)
      delete missingContent.contentCaptures
      assert.throws(
        () => send('build', missingContent, 'lead'),
        /contentCaptures/,
      )
      send('build', build, 'lead')
      assert(
        fs.existsSync(
          packet(root, 'art').data.candidate.contentCaptures.tempo.file,
        ),
      )
      if (!fixed)
        assert(
          fs.existsSync(
            packet(root, 'art').data.candidate.rendered.play.detail.file,
          ),
        )
      const art = {
        ...review,
        contentReview: {
          tempo: { visible: true, credible: true, evidence: 'captured' },
        },
        slopReview: 'fixture',
        transferReview: Object.fromEntries(
          [...layers, 'composition'].map((k) => [
            k,
            { visible: true, evidence: k },
          ]),
        ),
      }
      if (!fixed) {
        delete art.transferReview
        art.synthesis = {
          original: true,
          reason: 'test',
          palette: 'test',
          controls: 'test',
          substitutions: 'test',
        }
        art.continuity = {
          speed: { preserved: true, evidence: 'tested' },
          play: { preserved: true, evidence: 'tested' },
        }
      }
      assert.throws(() => send('art', art, 'lead'), /independent/)
      const misleading = structuredClone(art)
      misleading.contentReview.tempo.credible = false
      assert.throws(() => send('art', misleading, 'external'), /misleading/)
      const bad = structuredClone(art)
      if (fixed) bad.transferReview.mark.visible = false
      else bad.synthesis.original = false
      assert.throws(
        () => send('art', bad, 'external'),
        /substitutions|derivative/,
      )
      if (!fixed) {
        const q = packet(root, 'finish')
        assert(!q.data.product && !q.data.candidate && !q.data.selected)
        assert(q.data.views.some((v) => v.width === 390))
        assert(fs.existsSync(q.data.alternative.desktop))
        assert.throws(
          () => send('finish', finish(), quick ? 'jury' : 'critic'),
          /independent/,
        )
        send('finish', finish())
      }
      for (const id of ['technical', 'experience', 'art'])
        send(
          id,
          id === 'art'
            ? art
            : id === 'experience' && !fixed
              ? { ...review, benchmarkReview }
              : review,
        )
      const best = packet(root).best
      assert(best)
      send('edit', {
        changes: [
          {
            operation: 'REMOVE',
            target: 'test',
            reason: 'test',
            expected: 'test',
          },
        ],
        compare: 'scenario',
      })
      send('build', build, 'lead')
      if (!fixed) send('finish', finish(), 'finish2')
      for (const id of ['technical', 'art'])
        send(id, id === 'art' ? art : review, id + '2')
      assert.equal(
        send(
          'experience',
          {
            ...review,
            ...(!fixed ? { benchmarkReview } : {}),
            verdict: 'revise',
            actions: ['regression'],
          },
          'ux2',
        ).stage,
        'complete',
      )
      assert.equal(packet(root).best, best)
      fs.appendFileSync(path.join(best, 'index.html'), ' edit')
      assert.throws(() => load(root), /changed/)
    },
  )
test('benchmark separates blinded labels and preserves equal limits', (t) => {
  const { folder } = setup(t)
  const dir = path.join(folder, 'bench'),
    input = path.join(folder, 'control.json')
  write(input, {
    split: 'holdout',
    brief: 'rhythm',
    turns: 2,
    model: 'fixture',
    modes: ['baseline', 'full'],
  })
  execute('prepare', dir, input)
  for (const name of ['baseline', 'full']) {
    const target = path.join(dir, name)
    snapshot(fixture + '/product', target + '/product')
    snapshot(fixture + '/verified', target + '/proof')
    write(target + '/usage.json', {
      model: 'fixture',
      turns: 2,
      seconds: 1,
      usd: 0,
      interventions: 0,
    })
  }
  const pair = execute('pair', dir, input)
  assert.deepEqual(Object.keys(pair.views), ['A', 'B'])
  write(input, {
    by: 'agent',
    choice: 'tie',
    uncertainty: 'fixture',
    notes: Object.fromEntries(pair.dimensions.map((d) => [d, 'test'])),
  })
  assert.equal(execute('report', dir, input).winner, 'tie')
})

test('blind choice cannot overrule a cloned structure or repeated visual system', (t) => {
  const { folder } = setup(t)
  const views = [0, 1, 2, 3].map((i) =>
    path.join(folder, draw(folder, 'visual' + i, i)),
  )
  const diagnostics = { a: 'B', b: 'A', ...studio.contrast(views, views) }
  const jury = { distinctPremises: true, risks: {}, layers: differences }
  assert.throws(
    () => studio.challenge({ similarity: [diagnostics] }, jury),
    /flagged/,
  )
  jury.risks['B-A'] = 'same'
  assert.match(
    studio.challenge({ similarity: [diagnostics] }, jury),
    /repeated/,
  )
  assert.equal(studio.challenge({ similarity: [] }, jury), undefined)
  const same = structuredClone(jury)
  for (const k of layers.slice(0, 4)) same.layers[k].distinct = false
  assert.match(studio.challenge({ similarity: [] }, same), /mark/)
})
test('design scope refuses application export paths and premature board handoff', (t) => {
  const { folder, root, send } = setup(t, { scope: 'design' })
  assert.throws(
    () => studio.exportBoards(load(root), path.join(folder, 'premature')),
    /reviewed/,
  )
  assert.throws(() => send('build', {}), /Unexpected/)
  assert.equal(packet(root, 'discover').data.scope, 'design')
})
test('imprint comparison treats a reversed mark as the same design', () => {
  const make = (flip, different) => {
    const img = new PNG({ width: 144, height: 96 })
    for (let y = 0; y < 96; y++)
      for (let x = 0; x < 144; x++) {
        const i = (144 * y + x) * 4,
          v = (different ? y > 50 : x > 70) !== flip ? 210 : 25
        img.data.fill(v, i, i + 3)
        img.data[i + 3] = 255
      }
    return studio.imprint(img)
  }
  const a = make(false, false)
  assert.equal(studio.overlap(a, make(true, false)), 1)
  assert(studio.overlap(a, make(false, true)) < 0.8)
})

test('board proof binds roles and claims to actual ink and immutable views', (t) => {
  const { folder } = setup(t, { scope: 'design' })
  const proof = require('../plugins/appforge/lib/proofs')
  const file = path.join(folder, draw(folder, 'page', 2))
  const state = {
    scope: 'design',
    stage: 'craft',
    selectedId: 'a',
    identities: { a: { selected: 0, studies: [{ file }, { file }] } },
    selected: { screen: file, mobile: file, secondary: file, toolkit: file },
  }
  const opts = {
    roles: { ink: '#0e0e0e', ground: '#e6e6e6' },
    pairs: ['screen', 'mobile'].map((view) => ({
      view,
      ink: 'ink',
      ground: 'ground',
      use: 'text',
      region: 'fixture',
    })),
  }
  const dest = path.join(folder, 'proof')
  proof.record(state, opts, dest)
  const evidence = read(path.join(dest, 'board-proof.json'))
  const d = { winner: 0, colors: opts.roles }
  proof.verify(state, d, evidence)
  assert.throws(
    () => proof.verify(state, { ...d, winner: 1 }, evidence),
    /selected/,
  )
  evidence.comparisons[0].ratio = 21
  assert.throws(() => proof.verify(state, d, evidence), /changed/)
})

test('board diagnostics keep evidence separate from aesthetic judgement', (t) => {
  const { folder } = setup(t, { scope: 'design' })
  const { inspect } = require('../plugins/appforge/lib/inspect')
  const source = path.join(folder, 'type.svg')
  const screen = path.join(folder, draw(folder, 'screen', 4))
  fs.writeFileSync(
    source,
    '<svg><text font-size="68" font-family="Georgia" font-style="italic" letter-spacing="-4">Test</text><text font-size="9">tiny</text></svg>',
  )
  assert.deepEqual(
    inspect(screen, source).findings.map((x) => x.pattern),
    ['tiny-text'],
  )
  assert.deepEqual(inspect(screen).findings, [])
})
test('new inquiries isolate the selected design and enforce supplied sources', (t) => {
  const { folder, root } = setup(t, { scope: 'design', preview: 'quick' })
  const state = load(root)
  delete state.atlases
  const rules = {
    rules: Object.fromEntries(
      [...layers, 'composition'].map((k, j) => [
        k,
        {
          sourceId: j % 2 ? 'a' : 'b',
          region: [j, 0, 50, 45],
          metric: j ? 'ink' : 'aspect',
          rule: 'placement ' + k,
          guide: 'brief:binding',
        },
      ]),
    ),
  }
  assert.throws(() =>
    start(path.join(folder, 'invalid'), 'brief', {
      lockedRules: { 'bind-1': {} },
    }),
  )
  Object.assign(state, {
    stage: 'craft',
    pending: ['craft'],
    selectedId: 'author-1',
    selected: { thesis: 'secret' },
    identities: { 'author-1': { premise: 'secret' } },
    concepts: { 'author-1': { thesis: 'secret' } },
    makers: { 'author-1': {} },
    lockedRules: { 'bind-3': rules },
    discovery: product,
    field: {
      references: [{ id: 'a' }, { id: 'b' }],
      decisions: [],
      opportunities: [],
    },
  })
  write(path.join(root, 'session.json'), state)
  submit(root, 'explore', 'different question')
  const b = packet(root, 'bind-3')
  assert(!JSON.stringify(b).includes('secret'))
  assert.deepEqual(b.data.lockedRules, rules)
  const file = path.join(folder, 'changed.json')
  rules.rules.actions.rule = 'ignore the source'
  write(file, rules)
  assert.throws(
    () => submit(root, 'bind-3', file, 'research'),
    /supplied rules/,
  )
})

test('fingerprint takes only named examples and distinguishes a missing baseline', (t) => {
  const { folder } = setup(t, { scope: 'design' })
  const picture = draw(folder, 'cover', 4)
  const structure = draw(folder, 'mask', 5)
  const file = path.join(folder, 'comparison.json')
  const candidate = {
    label: 'one',
    domain: 'dance',
    kind: 'author',
    image: picture,
    structure,
  }
  const spec = {
    candidate,
    comparisons: [
      { ...candidate, label: 'other', domain: 'exercise', kind: 'archive' },
    ],
  }
  const { examine } = require('../plugins/appforge/lib/fingerprint')
  const r = examine(file, spec).comparisons[0]
  assert.equal(r.sameModel, null)
  assert.equal(r.sameDomain, false)
  assert.equal(r.structureOverlap, 1)
  assert.equal(r.colorOverlap, 1)
  assert.throws(() => examine(file, { candidate, comparisons: [] }))
})

test('design package exports original drawing pairs and omits private sources', (t) => {
  const { folder } = setup(t, { scope: 'design' })
  const picture = path.join(folder, draw(folder, 'sheet', 7))
  const detail = { file: picture }
  const out = path.join(folder, 'export')
  fs.mkdirSync(out)
  const atlas = {
    art: { source: 'supplied:art', file: '/private/art.png', detail },
    web: { source: 'supplied:web', file: '/private/web.png', detail },
    sheet: picture,
    elements: { play: { detail, meaning: 'play' } },
    transition: { element: 'play', idle: detail, changed: detail },
  }
  require('../plugins/appforge/lib/aesthetic').save(out, atlas, {
    applications: { play: { detail, drawing: picture, view: 'mobile' } },
  })
  assert.equal(fs.readdirSync(path.join(out, 'elements')).length, 4)
  const report = JSON.stringify(read(path.join(out, 'lineage.json')))
  assert(!report.includes('/private/'))
  assert(!report.includes(folder))
  assert(report.includes('supplied:art'))
})

test('inspection counts inherited SVG text sizes objectively without banning italics', (t) => {
  const { folder } = setup(t)
  const file = path.join(folder, draw(folder, 'screen', 3))
  const svg = path.join(folder, 'drawing.svg')
  fs.writeFileSync(
    svg,
    `<svg><g font-family="Baskerville" font-size="80" font-style="italic">
 <text>под вашу цель</text><g style="font-style: normal"><text>Цена</text></g>
 <text font-style="normal">Сумма</text></g>
 <text style="font-size: 90px; font-family: sans-serif; font-style: italic">Display</text></svg>`,
  )
  const out = require('../plugins/appforge/lib/inspect').inspect(file, svg)
  assert.equal(out.explicitTextRows, 4)
  assert.deepEqual(out.findings, [])
})

function reviewFixture(t, options = {}) {
  const { root, send } = setup(t, {
    scope: 'design',
    preview: 'full',
    manual: true,
    ...options,
  })
  const s = load(root)
  const blind = path.join(root, 'blind', 'sample')
  fs.mkdirSync(blind, { recursive: true })
  const views = {}
  for (const [i, label] of ['A', 'B'].entries()) {
    const id = 'author-' + (i + 1)
    views[label] = [path.join(blind, draw(blind, label, i + 1))]
    s.concepts[id] = { screen: views[label][0], thesis: 'secret-' + label }
    s.identities[id] = { premise: label }
    s.makers[id] = { experiments: [] }
    s.atlases[id] = { sheet: label }
  }
  const { files, hash } = require('../plugins/appforge/lib/files')
  Object.assign(s, {
    editor: { needs: [] },
    discovery: product,
    field: {
      references: [{ id: 'one' }, { id: 'two' }],
      opportunities: [],
      decisions: [],
    },
    stage: 'jury',
    pending: ['jury'],
    publicViews: views,
    blindHash: hash(JSON.stringify(files(blind))),
    similarity: [],
    ballot: { A: 'author-1', B: 'author-2' },
  })
  write(path.join(root, 'session.json'), s)
  const pass = {
    domain: 'readable',
    palette: 'clear',
    typography: 'clear',
    credibility: 'credible',
    controls: 'fit',
    decision: 'pass',
    action: 'preserve',
  }
  const ballot = {
    ...(s.standard === 'web' ? { construction } : {}),
    choice: 'A',
    layers: differences,
    distinctPremises: true,
    risks: { general: 'test' },
    observations: { A: 'ok', B: 'off domain' },
    difference: 'two directions',
    reason: 'A solves the task',
    substitution: 'test',
    admission: {
      A: pass,
      B: {
        ...pass,
        decision: 'revise',
        action: 'Retest the display with upright type',
      },
    },
  }
  return { root, folder: path.dirname(root), send, ballot }
}
test('a weak runner-up never reaches manual choice, only its slot is redrawn', (t) => {
  const { root, send, ballot } = reviewFixture(t)
  const incomplete = structuredClone(ballot)
  delete incomplete.admission.B
  assert.throws(() => send('jury', incomplete), /B/)
  const outcome = send('jury', ballot)
  assert.deepEqual(outcome.pending, ['aesthetic-2'])
  const s = load(root)
  assert.deepEqual(Object.keys(s.concepts), ['author-1'])
  assert.equal(s.atlases['author-1'].sheet, 'A')
  assert.equal(s.identities['author-2'], undefined)
  const task = packet(root, 'aesthetic-2')
  assert.equal(task.data.revision.correction, ballot.admission.B.action)
  assert(!JSON.stringify(task).includes('secret-A'))
  assert.throws(() => submit(root, 'select', 'B'), /Unexpected/)
})
test('unresolved domain mismatch blocks even an automatic win at zero budget', (t) => {
  const { root, send, ballot } = reviewFixture(t, { rounds: 0, manual: false })
  const result = send('jury', ballot)
  assert.equal(result.stage, 'blocked')
  assert.match(result.blockers[0], /upright/)
  assert.throws(
    () => studio.exportBoards(load(root), root + '-out'),
    /Only reviewed/,
  )
})
test('expansion requests independent product comparisons while preserving an approved identity', (t) => {
  const { root, send } = setup(t, { scope: 'edit', expand: true })
  const { inventory, ...base } = product
  assert.equal(send('discover', base).stage, 'research')
  const research = packet(root, 'research')
  assert(research.schema.required.includes('products'))
  assert.match(research.instructions, /approved existing product/)
  assert.equal(load(root).visual, false)
  assert.throws(() => setup(t, { scope: 'design', expand: true }), /expand/)
})
test('editor can decline unnecessary sections and private sources stay private', (t) => {
  const { folder } = setup(t)
  const editor = require('../plugins/appforge/lib/editorial')
  const state = {
    editorial: true,
    discovery: product,
    field: { references: [] },
  }
  const skip = {
    id: 'quotes',
    journeys: travel,
    decision: 'omit',
    evidence: 'none',
    source: 'not relevant',
  }
  editor.plan(state, { needs: [skip] }, folder)
  assert.deepEqual(editor.sequence(state), [])
  assert.equal(
    require('../plugins/appforge/lib/contracts').live(
      'author',
      true,
      false,
      false,
      product.inventory,
      editor.spec(state),
    ).properties.contentViews,
    undefined,
  )
  const photo = path.join(folder, draw(folder, 'fixture', 1))
  editor.plan(
    state,
    {
      needs: [
        {
          id: 'artist',
          journeys: travel,
          decision: 'include',
          evidence: 'verified',
          source: 'supplied:private',
          rights: 'do not export originals',
          file: 'fixture.png',
        },
      ],
    },
    folder,
    () => photo,
  )
  assert(!JSON.stringify(editor.publicBrief(state)).includes('private'))
  assert(!JSON.stringify(editor.publicBrief(state)).includes('fixture.png'))
  assert.deepEqual(editor.sequence(state), ['artist desktop', 'artist mobile'])
})
test('local edits, archived sessions and release ballots do not require new content', (t) => {
  const { root, send } = setup(t, { scope: 'edit' })
  const { inventory, ...edit } = product
  assert.equal(send('discover', edit).stage, 'plan')
  assert.equal(packet(root, 'plan').data.editorial, undefined)
  assert.match(packet(root, 'plan').instructions,/visual-review before and after/)
  const { live } = require('../plugins/appforge/lib/contracts')
  assert(
    !live('jury', true, false, false, inventory, {
      items: ['proof'],
      labels: ['A', 'B'],
    }).required.includes('admission'),
  )
  assert(
    !live('author', true, false, false, inventory).required.includes('fit'),
  )
})

test('editorial exports contain both authored views but no private source', (t) => {
  const ed = require('../plugins/appforge/lib/editorial')
  const { folder } = setup(t)
  const trial = {
    desktop: draw(folder, 'wide', 2),
    mobile: draw(folder, 'small', 3, true),
    desktopRegion: [12, 10, 110, 80],
    mobileRegion: [10, 11, 57, 120],
    placement: 'under the project cost',
    disclosure: 'Illustrative report',
  }
  const s = {
    field: { references: [] },
    editor: {
      needs: [
        {
          id: 'report',
          decision: 'include',
          evidence: 'sample',
          source: 'supplied:private',
          file: '/private/proof.png',
        },
      ],
    },
  }
  const d = {
    screen: path.join(folder, trial.desktop),
    fit: {},
    contentViews: { report: trial },
  }
  const copy = (name, target) => {
    const file = path.join(folder, target)
    fs.copyFileSync(inside(folder, name), file)
    return file
  }
  ed.views(s, 'author-1', d, folder, folder, copy)
  s.selected = d
  const dest = path.join(folder, 'out')
  fs.mkdirSync(dest)
  ed.save(s, dest, (src, name) => fs.copyFileSync(src, path.join(dest, name)))
  const json = read(path.join(dest, 'content.json'))
  assert(!JSON.stringify(json).includes('private'))
  assert(!JSON.stringify(json).includes(folder))
  for (const k of ['desktop', 'mobile'])
    assert(fs.existsSync(inside(dest, json.items[0][k])))
})
test('redrawing requires a visible change and preserves the other studio', (t) => {
  const { root, send, folder, ballot } = reviewFixture(t)
  send('jury', ballot)
  const s = load(root)
  const ed = require('../plugins/appforge/lib/editorial')
  const old = s.rework['author-2'].previous
  s.field.references = []
  assert.throws(
    () => ed.views(s, 'author-2', { screen: old }, folder, folder),
    /rejected proposal/,
  )
  ed.views(
    s,
    'author-2',
    { screen: path.join(folder, draw(folder, 'replacement', 6)) },
    folder,
    folder,
  )
  assert(s.concepts['author-1'])
})

test('visual veto reopens only the weak anonymous slot before jury or manual selection', (t) => {
  const { root, send } = reviewFixture(t)
  const s = load(root)
  s.stage = 'critic'
  s.pending = ['critic']
  s.concepts['author-2'].structure = s.publicViews.B[0]
  write(path.join(root, 'session.json'), s)
  const b = visualDecision()
  b.tests.composition = {
    passed: false,
    region: 'opening',
    evidence: 'mirrored columns',
  }
  b.decision = 'revise'
  b.action = 'recompose'
  assert.throws(
    () => send('critic', { assessment: { A: visualDecision() } }),
    /B/,
  )
  const outcome = send('critic', { assessment: { A: visualDecision(), B: b } })
  assert.deepEqual(outcome.pending, ['aesthetic-2'])
  const updated = load(root)
  assert.deepEqual(updated.concepts['author-1'], s.concepts['author-1'])
  assert.equal(updated.rework['author-2'].structure, s.publicViews.B[0])
  assert.match(updated.rework['author-2'].correction, /mirrored columns/)
  assert.throws(() => submit(root, 'select', 'A'), /Unexpected/)
})
test('actual visual objection cannot be neutralized by three good checks and PRESERVE', (t) => {
  const { root, send } = setup(t, { rounds: 1, preview: 'quick' })
  const s = load(root)
  Object.assign(s, {
    discovery: product,
    stage: 'review',
    pending: ['finish'],
    reviews: { art: review, technical: review, experience: review },
    candidate: { visual: { comparisonRequired: false, views: [] } },
  })
  write(path.join(root, 'session.json'), s)
  const v = finish()
  v.tests.controls.passed = false
  v.decision = 'revise'
  v.comparison.outcome = 'simplify'
  v.action = 'make the selection visible without colour'
  assert.equal(send('finish', v).stage, 'edit')
  assert.equal(load(root).best, undefined)
  const edit = {
    compare: 'at both widths',
    changes: [
      {
        operation: 'PRESERVE',
        target: 'hero',
        expected: 'same',
        reason: 'works',
      },
    ],
  }
  assert.throws(() => send('edit', edit), /visual review/)
  edit.changes[0].operation = 'REPLACE'
  assert.equal(send('edit', edit).stage, 'build')
})
test('repeated decorative signals require a real comparison, an isolated convention is fine', (t) => {
  const visual = require('../plugins/appforge/lib/visual')
  const boxes = Array.from({ length: 3 }, (_, i) => ({
    tag: 'button',
    css: { borderRadius: '22px' },
    rect: [120 * i, 50, 100, 44],
  }))
  const view = { width: 390, height: 844, boxes }
  const signals = () => visual.observations(view)
  assert.deepEqual(
    signals().map((s) => s.name),
    ['capsule-actions'],
  )
  assert(!visual.release([{ signals: signals() }]).comparisonRequired)
  boxes.push({ tag: 'h1', rect: [0, 120, 350, 112], headingColors: 2, css: {} })
  boxes.push({
    tag: 'p',
    rect: [0, 90, 120, 20],
    css: { textTransform: 'uppercase', letterSpacing: '2px', fontSize: '14px' },
    hidden: true,
  })
  assert.equal(signals().length, 2)
  boxes.at(-1).hidden = false
  const views = [1366, 390].map((width) => ({
    width,
    signals: signals(),
    structure: 'structure',
    quiet: 'quiet',
  }))
  const unresolved = visual.release(views)
  assert(unresolved.comparisonRequired)
  assert.equal(visual.checkFinish(finish(), unresolved).decision, 'revise')
  const { folder } = setup(t)
  const layout = (name, bands) => {
    const image = new PNG({ width: 200, height: 200 })
    for (let y = 0; y < 200; y++)
      for (let x = 0; x < 200; x++) {
        const i = (200 * y + x) * 4
        image.data.fill(
          bands.filter((b) => b <= y).length % 2 === 0 ? 255 : 50,
          i,
          i + 3,
        )
        image.data[i + 3] = 255
      }
    const file = path.join(folder, name + '.png')
    fs.writeFileSync(file, PNG.sync.write(image))
    return file
  }
  views[0].file = layout('one', [20, 132])
  const other = { desktop: layout('two', [20, 129]), mobile: 'mobile' }
  const matched = visual.release(views, other)
  assert(matched.horizontalBreaks.matched)
  assert.equal(visual.checkFinish(finish(), matched).decision, 'revise')
  const different = visual.release(views, {
    ...other,
    desktop: layout('three', [65, 112, 178]),
  })
  assert.equal(visual.checkFinish(finish(), different).decision, 'pass')
  assert.equal(visual.sameBands([0.1], [0.1]), false)
})
test('alternate must change layout and match the actual viewport', (t) => {
  const { folder } = setup(t)
  const visual = require('../plugins/appforge/lib/visual')
  const a = path.join(folder, draw(folder, 'a1', 4))
  const reversed = PNG.sync.read(fs.readFileSync(a))
  for (let i = 0; i < reversed.data.length; i += 4)
    reversed.data[i] = 255 - reversed.data[i]
  const b = path.join(folder, 'a2.png')
  fs.writeFileSync(b, PNG.sync.write(reversed))
  assert.throws(() => visual.compareLayout(a, b), /palette/)
  assert.throws(
    () =>
      visual.compareLayout(a, path.join(folder, draw(folder, 'a3', 5, true))),
    /viewport/,
  )
  visual.compareLayout(a, path.join(folder, draw(folder, 'a4', 5)))
})
test('separate audit verifies diagnostic files and avoids exposing page text', (t) => {
  const { folder } = setup(t)
  const visual = require('../plugins/appforge/lib/visual')
  const { hash } = require('../plugins/appforge/lib/files')
  const shot = (seed) => {
    const file = draw(folder, 'd' + seed, seed)
    return { file, digest: hash(fs.readFileSync(path.join(folder, file))) }
  }
  const state = {
    ...shot(11),
    id: 'opening',
    width: 160,
    structure: shot(13),
    quiet: shot(15),
    accessibility: 'private e-mail',
  }
  write(path.join(folder, 'report.json'), {
    kind: 'runtime',
    passed: true,
    states: [state],
  })
  assert(
    !JSON.stringify(visual.audit(folder, 'work')).includes('private e-mail'),
  )
  fs.appendFileSync(path.join(folder, state.quiet.file), ' ')
  assert.throws(() => visual.audit(folder, 'work'), /Diagnostic view changed/)
})

test('weak comparison triggers a fresh visual challenge without changing an accepted build or leaking reviews', (t) => {
  const { root, send, folder } = setup(t, { rounds: 2, preview: 'quick' })
  const s = load(root)
  const box = (n, mobile = false) =>
    path.join(folder, draw(folder, 'c' + n, n, mobile))
  const views = [
    { width: 1366, file: box(1), structure: box(2), quiet: box(3) },
    {
      width: 390,
      file: box(4, true),
      structure: box(5, true),
      quiet: box(6, true),
    },
  ]
  for (const v of views)
    v.signals = ['split-heading-ink', 'round-actions', 'capsule-actions'].map(
      (name) => ({ name }),
    )
  const candidate = {
    source: 'same-source',
    visual: {
      views,
      alternative: { desktop: 'first', mobile: 'second' },
      comparisonRequired: true,
      horizontalBreaks: { matched: true },
    },
  }
  Object.assign(s, {
    discovery: product,
    stage: 'review',
    pending: ['finish'],
    selectedId: 'author-1',
    atlases: { 'author-1': { art: { file: 'one' }, web: { file: 'two' } } },
    reviews: { art: review, technical: review, experience: review },
    candidate,
  })
  write(path.join(root, 'session.json'), s)
  assert.equal(send('finish', finish(), 'reviewer1').stage, 'challenge')
  const job = packet(root, 'challenge')
  assert.equal(job.data.scope, 'design')
  assert(!job.data.reviews)
  const response = {
    desktop: 'c1.png',
    mobile: draw(folder, 'phone', 21, true),
    constant: 'subject',
    changed: 'hierarchy',
    source: 'print',
  }
  assert.throws(() => send('challenge', response, 'reviewer1'), /independent/)
  assert.throws(() => send('challenge', response, 'artist'), /palette/)
  response.desktop = draw(folder, 'wide', 22)
  assert.deepEqual(send('challenge', response, 'artist').pending, ['finish'])
  const second = packet(root, 'finish')
  assert(!second.data.reviews)
  assert(!second.data.horizontalBreaks.matched)
  assert.throws(() => send('finish', finish(), 'reviewer1'), /independent/)
  assert.throws(() => send('finish', finish(), 'artist'), /independent/)
  assert.equal(send('finish', finish(), 'reviewer2').best, 'same-source')
  const r = load(root)
  assert.equal(r.history[0].reviews.finish.verdict, 'revise')
  assert.equal(r.history[1].reviews.finish.verdict, 'accept')
  assert.equal(r.round, 1)
})

test('stacked control and type treatments repeated on phones need a real edit except for explicit choice', () => {
  const visual = require('../plugins/appforge/lib/visual')
  const view = (width, names) => ({
    width,
    signals: names.map((name) => ({ name })),
    structure: 'body',
    quiet: 'plain',
  })
  const accents = [
    'round-actions',
    'capsule-actions',
    'split-heading-ink',
    'tracked-uppercase',
  ]
  const data = {
    comparisonRequired: true,
    views: [view(1366, accents), view(390, accents.slice(0, 3))],
    alternative: { desktop: 'large', mobile: 'small' },
  }
  const accepted = finish()
  const held = visual.checkFinish(accepted, data)
  assert.equal(held.decision, 'revise')
  assert.equal(held.reviewerDecision, 'pass')
  assert.equal(held.reason, 'competing-emphasis')
  assert.equal(accepted.decision, 'pass')
  assert.equal(
    visual.checkFinish(accepted, { ...data, explicitChoice: true }).decision,
    'pass',
  )
  data.views[0] = view(1366, accents.slice(1))
  assert.equal(visual.checkFinish(accepted, data).decision, 'pass')
})

test('product pauses by default, requested automation, edit and design-only keep their own scopes', (t) => {
  for (const [options, manual] of [
    [{}, true],
    [{ scope: 'design' }, true],
    [{ scope: 'design', preview: 'quick' }, false],
    [{ scope: 'edit' }, false],
    [{ manual: false, preview: 'quick' }, false],
    [{ scope: 'design', manual: true }, true],
  ]) {
    const { root } = setup(t, options)
    assert.equal(load(root).manual, manual)
  }
  assert.throws(() => setup(t, { manual: 'false' }), /boolean/)
  assert.throws(() => setup(t, { manual: false }), /user to select/)
  const { root, send, ballot } = reviewFixture(t, {
    scope: 'product',
    manual: false,
  })
  ballot.admission.B = ballot.admission.A
  assert.equal(send('jury', ballot).stage, 'craft')
  assert.equal(load(root).selectedId, 'author-1')
  assert(!load(root).explicitChoice)
})
test('choice supports later delegation and rejects a modified preview', (t) => {
  const { root, send, ballot } = reviewFixture(t)
  ballot.admission.B = ballot.admission.A
  const pause = send('jury', ballot)
  const first = pause.options[0].desktop
  const bytes = fs.readFileSync(first)
  fs.appendFileSync(first, 'changed')
  assert.throws(() => submit(root, 'select', 'A'), /Evidence changed/)
  fs.writeFileSync(first, bytes)
  assert.equal(submit(root, 'select', 'auto').stage, 'craft')
  assert.equal(load(root).selectedId, 'author-1')
  assert(!load(root).explicitChoice)
})
test('feedback reopens one or all slots without automatic approval even at zero retries', (t) => {
  for (const target of ['B', 'all']) {
    const { root, send, ballot } = reviewFixture(t, {
      rounds: 0,
      scope: 'product',
    })
    ballot.admission.B = ballot.admission.A
    const pause = send('jury', ballot)
    assert.throws(() => submit(root, 'revise', 'B', ' '), /feedback/)
    assert.throws(() => submit(root, 'revise', 'C', 'fix'), /displayed/)
    assert.equal(packet(root).gallery, pause.gallery)
    const updated = submit(root, 'revise', target, '  Test a single heading  ')
    assert.deepEqual(
      updated.pending.sort(),
      target === 'all' ? ['aesthetic-1', 'aesthetic-2'] : ['aesthetic-2'],
    )
    assert(!updated.options)
    assert.equal(load(root).round, 0)
    assert.equal(
      packet(root, 'aesthetic-2').data.revision.correction,
      'Test a single heading',
    )
    assert.equal(
      Object.keys(load(root).concepts).length,
      target === 'all' ? 0 : 1,
    )
    assert.throws(() => submit(root, 'select', 'B'), /Unexpected/)
  }
})
test('stable presentation order survives shuffled blind labels', (t) => {
  const { root, folder, send, ballot } = reviewFixture(t)
  ballot.admission.B = ballot.admission.A
  const before = send('jury', ballot)
  const s = load(root)
  s.ballot = { B: 'author-1', A: 'author-2' }
  s.publicViews = { B: s.publicViews.A, A: s.publicViews.B }
  const adapter = require('../plugins/appforge/lib/choice')
  adapter.present(s, folder, 'author-2')
  assert.equal(adapter.lookup(s, '1').id, 'author-1')
  assert.equal(adapter.lookup(s, 'B').id, 'author-2')
  assert.deepEqual(
    fs.readFileSync(adapter.display(s).options[1].desktop),
    fs.readFileSync(before.options[1].desktop),
  )
})

const games = require('../plugins/appforge/lib/games')
test('games require an engine, game stores keep their original workflow', (t) => {
  assert.equal(games.route('Сайт про игру'), undefined)
  assert.equal(games.route('game store'), undefined)
  assert.equal(games.route('сделай мобильную игру 3d').mobile, true)
  assert.equal(games.route('iOS game in Unity').engine, 'Unity')
  const { root, send } = setup(t, { game: true, mobile: true, engine: 'Godot', preview: 'quick' })
  assert.match(packet(root, 'discover').instructions, /game-studio/)
  assert.throws(() => send('discover', product), /engine target/)
  const d = structuredClone(product)
  d.targets[0].runtime = 'engine'
  d.targets[0].capabilities = ['engine:Godot']
  assert.throws(() => send('discover', d), /touch/)
  d.targets[0].capabilities.push('touch')
  assert.equal(send('discover', d).stage, 'research')
  assert.equal(packet(root, 'research').data.game.engine, 'Godot')
})
test('each game investigation needs attributable source regions from three channels', (t) => {
  const { folder } = setup(t)
  const references = [
    'https://store.steampowered.com/app/123/',
    'https://studio.itch.io/demo',
    'https://apps.apple.com/us/app/demo/id123',
  ].map((source, id) => ({
    id,
    source,
    region: '0,0,50,50',
    image: path.join(folder, draw(folder, 'shot' + id, id)),
  }))
  assert.equal(
    games.channel('https://store.steampowered.com.example.org/app/123'),
    undefined,
  )
  const validate = (sourceIds) =>
    games.research({ references, investigations: [{ sourceIds }] })
  assert.throws(() => validate([0, 2]), /itch.io/)
  validate([0, 1, 2])
  references[0].region = '20,20,900,500'
  assert.throws(() => validate([0, 1, 2]), /pixels/)
})
test('Godot project and real touch evidence required for mobile builds', (t) => {
  const { folder } = setup(t)
  const game = { engine: 'Godot', mobile: true }
  assert.throws(() => games.build(game, folder, 'index.html'), /entry/)
  fs.writeFileSync(
    path.join(folder, 'project.godot'),
    '[application]\nrun/main_scene="res://main.tscn"',
  )
  games.build(game, folder, 'project.godot')
  const report = {
    engine: 'Godot',
    version: '4',
    testSource: 'checks.gd',
    runnerLog: 'log.txt',
    states: [
      {
        file: draw(folder, 'touch', 1, true),
        width: 90,
        input: 'keyboard',
        assertions: ['won'],
      },
    ],
  }
  for (const name of ['checks.gd', 'log.txt'])
    fs.writeFileSync(path.join(folder, name), 'fixture')
  assert.throws(() => games.proof(game, report, folder), /touch/)
  report.states[0].input = 'touch'
  games.proof(game, report, folder)
})
test(
  'native touch runner compares controls, checks changes and detects tampering',
  { skip: !process.env.APPFORGE_GODOT },
  (t) => {
    const { folder } = setup(t)
    const godot = require('../plugins/appforge/lib/godot')
    const source = path.join(folder, 'study'),
      target = path.join(folder, 'native')
    write(path.join(source, 'trial.json'), {
      id: 'tap-test',
      variants: ['small', 'large'],
      steps: [
        { id: 'idle', expect: 'off' },
        { id: 'select', tap: [0.25, 0.5], expect: 'on' },
        { id: 'reset', tap: [0.75, 0.5], expect: 'off' },
        {
          id: 'cross',
          tap: [0.75, 0.5],
          holdFrames: 2,
          drag: [
            [0.62, 0.5],
            [0.2, 0.5],
          ],
          expect: 'on',
        },
      ],
    })
    fs.writeFileSync(
      path.join(source, 'study.gd'),
      `extends Control
var mode
var hit = false
func prepare(index):
    mode=index
    size=get_viewport_rect().size
    queue_redraw()
func _input(e):
    if e is InputEventScreenDrag and e.relative.x<0:
        hit=e.position.x<get_viewport_rect().size.x*0.5
        queue_redraw()
    if e is InputEventScreenTouch and e.pressed:
        hit=e.position.x<get_viewport_rect().size.x*0.5
        queue_redraw()
func _draw():
    draw_circle(size*0.5,50+mode*20,Color.RED if hit else Color.WHITE)
func observe():
    return "on" if hit else "off"
`,
    )
    const valid = read(path.join(source, 'trial.json'))
    write(path.join(source, 'trial.json'), {
      ...valid,
      steps: [
        ...valid.steps,
        { id: 'bad', tap: [0, 0], drag: [[0, -1]], expect: 'on' },
      ],
    })
    assert.throws(() => godot.trial(source, target), /drag path/)
    write(path.join(source, 'trial.json'), valid)
    assert.equal(godot.trial(source, target).states, 16)
    assert.equal(
      read(path.join(target, 'test-0.json')).plan.steps[3].action,
      'drag',
    )
    fs.appendFileSync(path.join(target, 'study.gd'), ' ')
    assert.throws(() => godot.verify(target), /changed/)
  },
)

test('mobile game gallery opens on the phone and keeps alternate touch scenes', (t) => {
  const { folder } = setup(t)
  const views = Object.fromEntries(
    ['A', 'B'].map((l, i) => [
      l,
      Array.from({ length: 6 }, (_, n) =>
        path.join(folder, draw(folder, l + n, 6 * i + n, n === 2 || n === 5)),
      ),
    ]),
  )
  const s = {
    game: { mobile: true },
    brief: 'Мобильная игра',
    stage: 'choice',
    editorial: true,
    editor: {
      needs: [
        { id: 'cast', decision: 'include' },
        { id: 'duel', decision: 'include' },
      ],
    },
    ballot: { A: 'author-1', B: 'author-2' },
    publicViews: views,
    concepts: {},
  }
  for (const [label, id] of Object.entries(s.ballot))
    s.concepts[id] = {
      contentViews: {
        cast: { mobile: views[label][2] },
        duel: { mobile: views[label][5] },
      },
    }
  const adapter = require('../plugins/appforge/lib/choice')
  adapter.present(s, folder)
  const { options, gallery } = adapter.display(s)
  const html = fs.readFileSync(gallery, 'utf8')
  assert.match(html, /id="mobile" checked/)
  assert.match(html, /Tablet/)
  assert(!html.includes('scene1'))
  assert.deepEqual(
    fs.readFileSync(options[1].scene2),
    fs.readFileSync(views.B[5]),
  )
  assert.equal(adapter.lookup(s, '2').id, 'author-2')
})
test('blind review sees anonymous mobile play and reward alongside training', (t) => {
  const { folder } = setup(t)
  const views = Array.from({ length: 10 }, (_, i) =>
    path.join(folder, draw(folder, 'scene' + i, i, i === 2 || i > 6)),
  )
  const concept = {
    alternative: { trial: 0, mobile: views[7] },
    contentViews: {
      one: { mobile: views[2] },
      two: { mobile: views[8] },
      three: { mobile: views[9] },
    },
  }
  const record = {
    game: { mobile: true },
    ballot: { A: 'slot' },
    concepts: { slot: concept },
    publicViews: { A: views },
    atlases: { slot: { art: { file: views[0] }, web: { file: views[1] } } },
  }
  const { firstLook } = require('../plugins/appforge/lib/visual')
  const data = firstLook(record, folder)
  assert.deepEqual(
    data.A.touchScenes.map((x) => path.basename(x)),
    ['A-touch-0.png', 'A-touch-1.png'],
  )
  assert.deepEqual(
    fs.readFileSync(data.A.touchScenes[0]),
    fs.readFileSync(views[8]),
  )
})

test('compact assignment preserves the original packet, journal checks and stage', (t) => {
  const { root, folder } = setup(t, { game: true, mobile: true })
  const out = path.join(folder, 'batch')
  const { pack } = require('../plugins/appforge/lib/session')
  const result = pack(root, out)
  assert(result.discover.packet > result.discover.task)
  assert.deepEqual(
    read(path.join(out, 'discover/packet.json')),
    JSON.parse(JSON.stringify(packet(root, 'discover'))),
  )
  const task = read(path.join(out, 'discover/task.json'))
  assert.equal(task.data.brief, load(root).brief)
  assert.equal(task.schema, undefined)
  assert(task.output.journeys)
  assert.throws(() => pack(root, path.join(root, 'records')), /outside/)
  assert.throws(() => pack(root, out), /EEXIST/)
  assert.equal(load(root).stage, 'discover')
})
test('compact jury resolves identical frames without hiding different ones', (t) => {
  const { folder } = setup(t)
  const a = path.join(folder, draw(folder, 'start', 1)),
    b = path.join(folder, draw(folder, 'next', 2))
  const { brief } = require('../plugins/appforge/lib/pack')
  const original = {
    role: 'jury',
    schema: { type: 'string' },
    data: {
      sequence: ['a', 'b', 'c'],
      candidates: { A: [a, b, a] },
      references: ['hidden'],
    },
  }
  const task = brief(original)
  assert.deepEqual(task.data.candidates.A, [a, b, { identicalTo: ['A', 0] }])
  assert.equal(task.data.references, undefined)
  assert.equal(original.data.candidates.A[2], a)
})
test('game revisions invalidate exactly the changed dependencies', (t) => {
  for (const [mode, role] of [
    ['--boards', 'author'],
    ['--play', 'maker'],
    [undefined, 'aesthetic'],
  ]) {
    const { root, send, ballot } = reviewFixture(t, { scope: 'product' })
    ballot.admission.B = ballot.admission.A
    send('jury', ballot)
    const s = load(root)
    s.game = { engine: 'Godot' }
    write(path.join(root, 'session.json'), s)
    assert.throws(
      () => submit(root, 'revise', 'B', 'feedback', '--oops'),
      /Focused/,
    )
    const result = submit(root, 'revise', 'B', 'feedback', mode)
    const revised = load(root)
    assert.deepEqual(result.pending, [role + '-2'])
    assert(revised.concepts['author-1'])
    assert(!revised.concepts['author-2'])
    assert.equal(!!revised.makers['author-2'], role === 'author')
    assert.equal(!!revised.identities['author-2'], !!mode)
    assert(!revised.selectedId)
  }
})
test('native game requires two technique citations and ordered tested checkpoints', (t) => {
  const { folder } = setup(t)
  write(path.join(folder, 'trial.json'), {
    steps: ['start', 'miss', 'retry', 'hit'].map((id, i) => ({
      id,
      expect: ['ready', 'miss', 'ready', 'win'][i],
    })),
  })
  const levelSource = 'https://book.leveldesignbook.com/process/blockout',
    gameSource = 'https://subsetgames.com/itb.html'
  const d = {
    play: {
      gameSource,
      levelSource,
      miss: 'miss',
      recovery: 'retry',
      success: 'hit',
    },
    experiments: [
      { trial: folder, techniqueSources: [gameSource, levelSource] },
    ],
  }
  games.play(d, true)
  assert.throws(
    () => games.play({ ...d, play: { ...d.play, miss: 'retry' } }, true),
    /miss/,
  )
  assert.throws(
    () =>
      games.play({ ...d, play: { ...d.play, levelSource: gameSource } }, true),
    /Cite/,
  )
  d.experiments[0].techniqueSources.pop()
  assert.throws(() => games.play(d, true), /Cite/)
})
test('same play view with and without controls and labels is checked by pixels', (t) => {
  const { folder } = setup(t)
  const mobile = path.join(folder, draw(folder, 'full', 0, true))
  const cleanPlay = path.join(folder, draw(folder, 'clean', 2, true))
  const d = {
    contentViews: { fight: { mobile } },
    gameArt: {
      playView: 'fight',
      cleanPlay,
      hud: [],
      visibleLabels: ['Счёт · 4', 'ок'],
    },
    inspection: {},
  }
  const inspect = () => games.hud({ mobile: true }, d, (file) => file)
  assert.throws(inspect, /HUD/)
  d.gameArt.hud.push({ element: 'score' })
  inspect()
  assert(d.inspection.play.changedPixels > 0)
  assert.deepEqual(d.inspection.play.checkGlyphs, ['Счёт · 4'])
  d.gameArt.cleanPlay = mobile
  assert.throws(inspect, /HUD/)
  d.gameArt.hud = []
  inspect()
  d.gameArt.cleanPlay = path.join(folder, draw(folder, 'wide', 2))
  assert.throws(inspect, /viewports/)
})
test('per-submission image cache never reuses pixels for changed files', (t) => {
  const { folder } = setup(t)
  const { withImages, png } = require('../plugins/appforge/lib/files')
  const file = path.join(folder, draw(folder, 'mutable', 4))
  const first = withImages(() => {
    const a = png(file)
    assert.equal(png(file) === a, true)
    draw(folder, 'mutable', 5)
    assert.equal(png(file) === a, false)
    return a
  })
  draw(folder, 'mutable', 4)
  assert.equal(png(file) === first, false)
})
test('new game research assigns different design sources before concurrent studies', (t) => {
  const { root, send, folder } = setup(t, { game: true, preview: 'quick' })
  const d = structuredClone(product)
  d.targets[0].runtime = 'engine'
  d.targets[0].capabilities = ['engine:Godot']
  send('discover', d)
  const schema = packet(root, 'research').schema
  assert(schema.properties.investigations.items.required.includes('study'))
  const sources = [
    'https://store.steampowered.com/app/123/',
    'https://studio.itch.io/demo',
    'https://apps.apple.com/us/app/id123',
  ]
  const references = sources.map((source, i) => ({
    source,
    id: 'g' + i,
    image: path.join(folder, draw(folder, 'g' + i, i)),
    region: '0,0,50,50',
  }))
  const study = {
    gameSource: 'https://subsetgames.com/itb.html',
    levelSource: 'https://book.leveldesignbook.com/process/blockout',
  }
  const a = { sourceIds: references.map((r) => r.id), study }
  assert.throws(
    () => games.research({ references, investigations: [a, a] }),
    /distinct primary/,
  )
  games.research({
    references,
    investigations: [
      a,
      {
        ...a,
        study: {
          ...study,
          gameSource: 'https://developer.apple.com/news/?id=3exkgv43',
        },
      },
    ],
  })
})

test('fresh mobile game artists draw previews before any engine experiment', (t) => {
  const { root, folder, send } = setup(t, {
    game: true,
    mobile: true,
    engine: 'Godot',
    preview: 'quick',
  })
  const s = load(root)
  s.discovery = product
  s.stage = 'identity'
  s.pending = ['identity-1', 'identity-2']
  s.field = {
    investigations: [],
    references: ['po', 'korg'].map((id, i) => ({
      id,
      image: path.join(folder, draw(folder, 'ref' + i, 30 + i)),
    })),
    decisions: [],
    opportunities: [],
  }
  s.editor = {
    needs: games.screens.map((id) => ({
      id,
      decision: 'include',
      evidence: 'artifact',
    })),
  }
  write(path.join(root, 'session.json'), s)
  send('identity-1', proposal(folder, 0))
  const result = send('identity-2', proposal(folder, 1))
  assert.deepEqual(result.pending, ['author-1', 'author-2'])
  assert.throws(() => packet(root, 'maker-1'), /pending/)
  assert.throws(() => submit(root, 'select', 'A'), /Unexpected/)
  assert.equal(packet(root, 'author-2').data.components.experiments.length, 0)
  assert.match(packet(root, 'author-1').instructions, /static concept art/)
  assert.throws(
    () => games.previewPlan(s.editor.needs.slice(0, 2)),
    /three original/,
  )
  games.previewPlan(s.editor.needs)
})
test('a reviewed game exposes setup, play, outcome and controls, then tests only the chosen slot', (t) => {
  const { root, folder, send, ballot } = reviewFixture(t, {
    scope: 'product',
    game: true,
    engine: 'Godot',
    mobile: true,
  })
  const s = load(root)
  s.field.investigations = []
  for (const [index, label] of ['A', 'B'].entries()) {
    const concept = s.concepts[s.ballot[label]]
    concept.gameArt = {
      playView: 'play',
      interfaceProof: {
        setup: {
          after: path.join(
            folder,
            draw(folder, 'setup-after' + index, 86 + index, true),
          ),
        },
        outcome: {
          after: path.join(
            folder,
            draw(folder, 'reward-after' + index, 90 + index, true),
          ),
        },
      },
    }
    concept.contentViews = Object.fromEntries(
      games.screens.map((id, i) => [
        id,
        Object.fromEntries(
          ['desktop', 'mobile'].map((size) => [
            size,
            path.join(
              folder,
              draw(
                folder,
                label + id + size,
                10 * index + i,
                size === 'mobile',
              ),
            ),
          ]),
        ),
      ]),
    )
    games.preview(concept)
    assert.throws(
      () =>
        games.preview({
          ...concept,
          contentViews: {
            ...concept.contentViews,
            play: concept.contentViews.setup,
          },
        }),
      /distinct/,
    )
    s.publicViews[label].push(
      path.join(folder, draw(folder, label + '-kit', 44 + index)),
      concept.contentViews.setup.mobile,
    )
    ballot.admission[label] = {
      ...ballot.admission.A,
      gameFit: {
        modelAndSpace: 'poses',
        interfaceFit: {
          construction: 'shared object',
          action: 'fit',
          defects: [],
        },
        thumbReach: 'yes',
        copyAndColor: 'test',
        readWithoutHud: 'clear',
        levelDecision: 'recover',
        unnecessaryUi: [],
      },
    }
  }
  write(path.join(root, 'session.json'), s)
  const bad = structuredClone(ballot)
  bad.admission.A.gameFit.unnecessaryUi.push('banner')
  assert.throws(() => send('jury', bad), /unnecessary/)
  const defect = structuredClone(ballot)
  defect.admission.B.gameFit.interfaceFit.defects.push('unclear control')
  assert.throws(() => send('jury', defect), /request revision/)
  const result = send('jury', ballot)
  assert.equal(result.stage, 'choice')
  for (const option of result.options)
    for (const k of [
      'setup_mobile',
      'setup_after',
      'play_mobile',
      'outcome_mobile',
      'outcome_after',
      'controls',
      'play_desktop',
    ])
      assert(fs.existsSync(option[k]))
  const html = fs.readFileSync(result.gallery, 'utf8')
  assert.match(html, /id="setup_mobile" checked/)
  assert.match(
    html,
    /id="setup_mobile"[^]*id="setup_after"[^]*id="play_mobile"[^]*id="outcome_mobile"[^]*id="outcome_after"/,
  )
  assert.match(html, /Controls and details/)
  assert.throws(() => packet(root, 'maker-1'), /pending/)
  const status = submit(root, 'select', '2')
  assert.deepEqual(status.pending, ['maker-2'])
  assert.equal(packet(root, 'maker-2').data.approvedDesign.thesis, 'secret-B')
  assert.throws(() => packet(root, 'build'), /pending/)
})
test('a visual or gameplay revision of a new game stays before choice, including design-only requests', (t) => {
  const { root } = setup(t, { scope: 'design', game: true })
  assert.equal(load(root).manual, true)
  const { reopen } = require('../plugins/appforge/lib/editorial')
  const fixture = reviewFixture(t, { scope: 'product', game: true })
  const s = load(fixture.root)
  const maker = s.makers['author-2']
  reopen(
    s,
    [['author-2', { action: 'change play' }]],
    (state, stage, tasks) => {
      assert.equal(stage, 'author')
      assert.deepEqual(tasks, ['author-2'])
    },
    'maker',
  )
  assert.equal(s.makers['author-2'], maker)
  assert(!s.selected)
})
