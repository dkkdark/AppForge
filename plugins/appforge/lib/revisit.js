// Targeted art-direction feedback can invalidate a sampled palette or subject.
// Preserve unaffected studies and keep the original journal immutable.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { assert, inside } = require('./files')
const { record, list } = require('./commission')

function context(s) {
  const { slots, feedback } = s.researchRequest
  const prior = structuredClone(s.field)
  for (const t of prior.peerTests || []) delete t.crop
  for (const frame of prior.signal?.collection?.frames || []) delete frame.crop
  for (const d of prior.directions) {
    delete d.study.subjectCrop
    // Keep an earlier reviewed subject intact during a partial research revision.
    if (s.artDirection >= 2 && d.study.opening && !d.study.focus) d.study.focus = d.study.subject.cue
  }
  const boards = Object.fromEntries(slots.map((id) => [id, s.brands[id].board]))
  return { slots, feedback, boards, prior }
}
function schema(full, slots) {
  const p = full.properties
  return record(
    {
      additions: { ...list(p.scouting.items), maxItems: 4 },
      directions: record(Object.fromEntries(slots.map((key) => [key, p.directions.items]))),
      dropIds: list({ type: 'string', pattern: '^[a-zA-Z0-9_-]+$' }),
      moodBoard: p.moodBoard,
      signal: p.signal,
      ...(p.peerTests && slots.length === p.directions.maxItems ? { peerTests: p.peerTests } : {}),
    },
    ['dropIds', 'moodBoard', 'signal', 'peerTests'],
  )
}
function materialize({ prior, slots }, change, src, run) {
  const { additions, dropIds = [] } = change
  const field = structuredClone(prior)
  if (change.peerTests) {
    assert(
      prior.peerTests && slots.length === field.directions.length,
      'Change task comparisons only when all directions will be reviewed again',
    )
    field.peerTests = structuredClone(change.peerTests)
  }
  for (const id of dropIds) {
    assert(
      !field.peerTests?.some((t) => t.sourceId === id),
      'Preserve the two direct task comparisons: ' + id,
    )
    assert(
      prior.scouting.some((r) => r.id === id),
      'Cannot remove an unknown work: ' + id,
    )
    assert(
      !prior.directions.some((d, i) => !slots.includes('brand-' + (i + 1)) && d.leadIds.includes(id)),
      'Preserve every source of the unchanged direction: ' + id,
    )
  }
  for (const r of additions)
    assert(!prior.scouting.some((row) => row.id === r.id), 'Use a new id for new evidence: ' + r.id)
  field.scouting = field.scouting.filter((r) => !dropIds.includes(r.id))
  field.scouting.push(...additions.map((r) => ({ ...r, image: inside(src, r.image) })))
  assert(
    field.scouting.length <= Math.max(10, 4 + field.directions.length),
    'Drop unused sources with dropIds before adding more',
  )
  for (const key of slots) field.directions[Number(key.split('-')[1]) - 1] = change.directions[key]
  if (change.moodBoard) field.moodBoard = change.moodBoard
  if (change.signal) field.signal = change.signal
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-restudy-'))
  try {
    // New captures belong to the response. Preserved ones are already
    // validated, absolute paths from the original private study.
    for (const [i, peer] of (field.peerTests || []).entries()) {
      for (const kind of ['inside', 'beyond']) {
        const shot = peer[kind]
        if (!shot) continue
        const image = change.peerTests ? inside(src, shot.image) : shot.image
        assert(
          path.isAbsolute(image) && /\.png$/i.test(image) && fs.statSync(image).size < 32000000,
          'Use local evidence of the ' + kind + ' state',
        )
        shot.image = kind + '-' + (i + 1) + '.png'
        fs.copyFileSync(image, path.join(temp, shot.image))
      }
      if (!peer.phone) continue
      const source = change.peerTests ? inside(src, peer.phone) : peer.phone
      assert(path.isAbsolute(source) && fs.statSync(source).size < 32000000, 'Use local phone evidence')
      peer.phone = 'phone-' + (i + 1) + '.png'
      fs.copyFileSync(source, path.join(temp, peer.phone))
    }
    field.scouting.forEach((row, i) => {
      const file = 'work-' + (i + 1) + '.png'
      assert(
        path.isAbsolute(row.image) && /\.png$/i.test(row.image) && fs.statSync(row.image).size <= 32000000,
        'Use local PNG evidence',
      )
      fs.copyFileSync(row.image, path.join(temp, file))
      row.image = file
    })
    return run(field, temp)
  } finally {
    fs.rmSync(temp, { recursive: true, force: true })
  }
}
module.exports = { context, schema, materialize }
