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
      url: s.source,
      decision: i
        ? 'Synchronize two views along the same baseline'
        : 'Move the active selection inside the working area',
      without: i
        ? 'The user must remember differences'
        : 'The controls would be detached from their effect',
    }))
    payload.portfolio = { index, screenshot, sources }
    payload.restrainedDefault = 'Compact list with times in the margin'
    delete payload.references
    payload.investigations.forEach((v, i) => {
      if (!game) v.displayFamily = 'Onest'
      v.rough = { screen: 'draft-' + i + '.png', mobile: 'phone-' + i + '.png' }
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
