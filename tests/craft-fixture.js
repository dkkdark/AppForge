const { axes } = require('../plugins/appforge/lib/craft')

const web = [0xffffff, 0x0f172a, 0xf3f5fc, 0x1d4ed8, 0xff7a00]
const game = [0xf5ecdf, 0x1d2538, 0xc8553d, 0xf4d58d, 0x3b8a6e]

function paint(im, isGame = false) {
  const values = isGame ? game : web
  for (const y of [10, 30]) {
    for (let i = 0; i < values.length; i++) {
      for (let x = 10 + i * 5; x < 15 + i * 5; x++)
        im.data.writeUInt32BE(values[i] * 256 + 255, 4 * (im.width * y + x))
    }
  }
}

function review(isGame = false) {
  const sources = isGame ? 'g01 and g02' : 'insp-01 and insp-02'
  return Object.fromEntries(
    axes(isGame).map((key) => [
      key,
      {
        status: 'keep',
        evidence: key + ' fixture on narrow and wide layouts using ' + sources,
      },
    ]),
  )
}

const pairs = ['screen', 'mobile'].flatMap((view) =>
  [10, 30].map((y) => ({
    view,
    label: 'Label ' + y,
    kind: 'text',
    region: [10, y, 10, 1],
    foreground: 'ink',
    background: 'ground',
  })),
)
module.exports = { paint, review, pairs }

function challenge(game = false) {
  const fields = review(game)
  delete fields.references
  return {
    craftReview: fields,
    treatment: Object.fromEntries(
      require('../plugins/appforge/lib/structural').areas.map((k) => [
        k,
        { evidence: 'Treatment ' + k, unsupported: false },
      ]),
    ),
    challenge: {
      prediction:
        'A headline occupies an isolated strip above repeated choices.',
      difference:
        'Changing the source changes the whole comparison, including the target.',
      interchangeable: false,
      signals: [
        {
          location: 'left',
          cue: 'Printed scale',
          effect: 'Enables comparison of adjacent values',
          justified: true,
        },
        {
          location: 'top',
          cue: 'Accent on selected row',
          effect: 'Keeps current selection identifiable on scroll',
          justified: true,
        },
      ],
    },
  }
}
function directions() {
  return [
    {
      observation: 'Actions in separate rooms collide',
      form: 'Share a clock between rooms',
      tradeoff: 'Less space for the title',
      changedCondition: 'Only one room',
      consequence: 'Drop the shared axis',
    },
    {
      observation: 'Guests need walking time',
      form: 'Give each trip a band between events',
      tradeoff: 'Hide unused rooms',
      changedCondition: 'All rooms are virtual',
      consequence: 'Remove the travel intervals',
    },
  ]
}
function subjectReview(game = false) {
  const { craftReview } = challenge(game)
  return {
    craftReview,
    reading: {
      relation: 'A clash depends on duration',
      visibleChoice: 'Room bars use a shared clock',
      changedState: 'Moving a show trims the overlap',
      nearMiss: 'A single room would lose the comparison row',
      retest: 'Check an exact boundary on mobile',
      verdict: 'supported',
    },
  }
}
module.exports.directions = directions
module.exports.subjectReview = subjectReview
function focused(payload, game = false) {
  if (payload.worldSeeds) {
    payload.worldSeeds = directions()
    payload.sharedCase = 'Start both balances at 100 and apply a 5% loss'
  }
  if (payload.portfolio) {
    const { index, screenshot, inspirations } = payload.portfolio
    const sources = inspirations.slice(0, 2).map((s, i) => ({
      id: s.id,
      title: s.id,
      image: s.image,
      url: "https://studio"+i+".example.org/",
      decision: i
        ? 'Synchronize two views along the same baseline'
        : 'Move the active selection inside the working area',
      without: i
        ? 'The user must remember differences'
        : 'The controls would be detached from their effect',
    }))
    payload.portfolio = { index, screenshot, sources }
    payload.evidence = sources.map(({ id, title, url, image, decision }) => ({
      id, title, url, image, locator: 'center', kind: game ? 'game' : 'web',
      observation: decision + (game
        ? ' #f5ecdf #1d2538 #c8553d #f4d58d #3b8a6e'
        : ' #ffffff #f3f5fc #0f172a #1d4ed8 #ff7a00'),
    }))
    for(const [i,ref] of require('./balance-fixture').extra.entries())
      payload.evidence.push({...ref,locator:'center',image:inspirations[i+2].image})
    if (!game) payload.evidence.forEach((row, i) => {
      row.covers = i < 2 ? ['headings', 'buttons', 'inputs', 'navigation'] : ['surfaces', 'captions']
    })
    payload.restrainedDefault = 'Compact list with times in the margin'
    delete payload.references
    payload.investigations.forEach((v, i) => {
      if (!game) v.displayFamily = 'Onest'
      v.prediction = 'Visible change for ' + v.question
      v.leadSourceId = sources[i].id
      v.typeReason = 'Align changing quantities in a narrow space'
    })
  }
  if (payload.compositionProvenance) {
    payload.antiSlopCheck = {
      screen: 'Full projection',
      changedState: 'Changed projection',
      mobile: 'Two rows remain on mobile',
    }
    delete payload.elementProvenance
    payload.compositionProvenance = payload.compositionProvenance
      .slice(0, 2)
      .map(({ screen, appliedHere }, i) => ({
        screen,
        appliedHere,
        sourceId: (game ? 'g0' : 'insp-0') + (i + 1),
      }))
  }
  return payload
}
module.exports.focused = focused
module.exports.challenge = challenge

const fs = require('node:fs')
const { join } = require('node:path')
const { write } = require('../plugins/appforge/lib/files')
const decisions = require('../plugins/appforge/lib/decisions')

module.exports.prepareKit = (dir, planned, kind, css, prompt, views = []) => {
  const folder = join(dir, 'kit')
  const sources = planned.map(({ image, ...source }) => source)
  const ids = sources.map(s => s.id)
  const rows = [
    ['form', 'Comparable values share a baseline', 'Align related quantities in one row', 'Trace the row across columns'],
    ['color', 'Dark values contrast with paper', 'Reserve accent for changed values', 'Inspect before and after contrast'],
    ['type', 'Steady numeral widths', 'Apply tabular figures to prices and counts', 'Compare 111 to 888'],
    ['mark', 'Name shares the task heading', 'Use the display face on the title', 'Look for duplicate mastheads'],
    ['interaction', 'Options sit beside affected values', 'Keep the active choice in its row', 'Check the changed row stays visible'],
    ['narrow', 'Vertical comparison on a narrow panel', 'Wrap the control under the value', 'Inspect a long value at phone width'],
  ]
  if (kind === 'game') rows.push(
    ['technique', 'Dark outlines separate coats', 'Outline the inherited color swatches', 'Check the light coat on paper'],
    ['motion', 'Existing traits remain still', 'Move the newborn into the roster', 'Compare the parent positions'],
    ['consequence', 'The forecast changes after pairing', 'Replace odds with the born coat', 'Compare play and outcome'],
  )
  for (const key of views)
    rows.push(['view-'+key, 'Example of '+key, 'Assemble '+key, 'Enter and return from '+key])
  const direction = {}
  if (kind === 'web') {
    Object.assign(direction, require('./balance-fixture').system(ids[0]))
    direction.premise = {
      categoryDefault: 'Full-width promotional image and equal pricing cards',
      restrainedDefault: 'Plain hero followed by a services index',
      departure: 'Compare turnaround against prices inside the selection row',
      surfaceArchetype: 'service ledger',
      axes: { atmosphere: 'bright white counter', navigation: 'anchored services index',
        entryDominance: 'selection and hours on one line', typeVoice: 'tabular prices' },
    }
    direction.elementRefs = Object.fromEntries([
      ['buttons',0,'button','Rounded primary action beside amount'],
      ['inputs',1,'input','Search immediately above the list'],
      ['headings',0,'h1','Service title precedes introduction'],
      ['captions',2,'.meta','Hours aligned on tabular figures'],
      ['surfaces',3,'.row','Flat white lines on pale background'],
      ['navigation',1,'nav','Single row of spaced section links'],
    ].map(([key,i,selector,anatomy]) => [key,{sources:[ids[i]],selectors:[selector],anatomy}]))
    direction.examples = [
      {id:'row',sources:[ids[0]],do:'<article class="row">Service</article>',avoid:'Do not stack the selection'},
      {id:'meta',sources:[ids[1]],do:'<span class="meta">48 h</span>',avoid:'Do not remove hours'},
    ]
    prompt += ' ' + direction.examples.map(e => '['+e.sources[0]+'] '+e.do+' '+e.avoid).join(' ')
    css += '.list{display:block}input{font:inherit}h1{line-height:1.1}'
  }
  write(join(folder, 'order.json'), {
    ...direction,
    components: rows.map(([id, observed, apply, check], i) => ({
      id, observed, apply, check, sources: [ids[i % 2]],
    })),
    outputs: ['index.html'],
  })
  const file=join(folder,'order.json')
  write(file,require('./balance-fixture').mix(JSON.parse(fs.readFileSync(file)),ids[0],ids[1]))
  if (kind === 'web') {
    const sheet = require('postcss').parse(css)
    const annotate = r => r.before({ text: '@ref ' + ids.join(',') + ' | Align ' + (r.selector || r.name) + ' with the comparison' })
    sheet.walkRules(annotate)
    sheet.walkAtRules('font-face', annotate)
    css = sheet.toString()
    write(join(folder, 'sources.json'), sources)
  } else {
    write(join(folder, 'decisions.json'), {
      kind, sources, inventory: { coat: '#c8553d', meter: '#3b8a6e' },
      rules: [{ keys: ['coat', 'meter'], values: ['#c8553d', '#3b8a6e'], sources: ids, reason: 'Separate parent coat markings from stamina bars' }],
    })
  }
  fs.writeFileSync(join(folder, 'style.css'), css)
  return { kit: 'kit', prompt }
}

module.exports.refreshReferences = (folder, kind) =>
  write(join(folder, 'references.json'), decisions.draft(folder, kind))

module.exports.assemble = (editable, receipt, html) => {
  require('../plugins/appforge/lib/preflight').issue(receipt, editable)
  fs.writeFileSync(join(editable, 'index.html'), html)
  module.exports.refreshReferences(editable, receipt.kind)
}

module.exports.benchmark = ({ order, baseline }, failure) => ({
  rows: order.components.map(({ id, sources }) => ({
    axis: id,
    source: sources[0],
    region: 'visible region ' + id,
    standard: 'reference treatment of ' + id,
    observed: (baseline ? 'rendered result for ' : 'kit reading of ') + id + sources.map(s=>' ['+s+']').join(''),
    verdict: failure && id === 'narrow' ? failure : 'meets',
    repair: failure && id === 'narrow' ? 'Keep the quantity visible on phones' : '',
  })),
  verdict: failure ? 'revise' : 'accept',
  summary: failure ? 'Rework phone view' : 'All regions accounted for',
})
