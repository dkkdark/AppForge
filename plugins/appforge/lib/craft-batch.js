// Advisory final check for a collection of separate deliverables.
// Never execute candidate code. Compare the submitted PNGs with jury copies.
const fs = require('node:fs')
const path = require('node:path')
const { assert, inside, hash, read, withImages, png } = require('./files')
const craft = require('./craft')
const { contrastFast, sameWireframe } = require('./studio')

function evaluate(item, root) {
  const { id, kind, response, review, sourceIds } = item
  assert(['web', 'game'].includes(kind), 'Expected web or game')
  const board = inside(root, response),
    ballot = inside(root, review)
  const data = read(board),
    verdict = read(ballot)
  const resolve = (file) => inside(path.dirname(board), file)
  const report = craft.check(data, resolve)
  assert(
    Array.isArray(sourceIds) &&
      sourceIds.every(
        (x) => typeof x === 'string' && x.trim() === x && x.length,
      ) &&
      new Set(sourceIds).size === sourceIds.length &&
      sourceIds.length >= 10,
    'List at least ten unique source IDs',
  )
  const game = kind === 'game'
  const views = [
    'screen',
    'mobile',
    ...(game ? ['setup', 'cleanPlay', 'outcome'] : ['secondary']),
  ]
  const images = {}
  for (const name of views) {
    const file = resolve(data[name])
    png(file)
    const shown = inside(path.dirname(ballot), name + '.png')
    assert(
      hash(fs.readFileSync(file)) === hash(fs.readFileSync(shown)),
      id + ' ' + name + ' changed since review',
    )
    images[name] = file
  }
  for (const axis of craft.axes(game)) {
    const row = verdict.craftReview?.[axis]
    assert(
      ['keep', 'repair'].includes(row?.status) &&
        typeof row.evidence === 'string' &&
        row.evidence.trim(),
      'Missing assessment for ' + id + ' / ' + axis,
    )
  }
  const repairs = craft.review(verdict, {
    inspirations: sourceIds.map((id) => ({ id })),
  })
  if (verdict.verdict !== 'accept') repairs.push('Needs acceptance')
  if (!report.passed) repairs.push('Repair local contrast')
  return {
    id,
    images,
    repairs,
    ratios: report.results.map((r) => r.renderedRatio),
  }
}

// Broad horizontal bands can correlate across unrelated media. Require a
// separate grayscale review for a warning. A direct edge match still blocks.
function classify(pair, ballot) {
  const flagged = pair.investigate || sameWireframe(pair)
  if (!flagged) return 'clear'
  if ([pair, pair.narrow].some((view) => view.edgeOverlap >= 0.8))
    return 'repair'
  if (!ballot) return 'review'
  assert(
    [ballot.screen, ballot.mobile].every(
      (s) => typeof s === 'string' && s.trim(),
    ) && ballot.screen.trim() !== ballot.mobile.trim(),
    'Review both viewports independently',
  )
  return ballot.verdict === 'distinct' ? 'distinct' : 'repair'
}

function audit(file) {
  const { items, pairReviews = [] } = read(file)
  const ballots = pairReviews.map((name) =>
    read(inside(path.dirname(file), name)),
  )
  assert(
    Array.isArray(items) &&
      items.length >= 2 &&
      items.every((x) => typeof x.id === 'string' && x.id.trim()) &&
      new Set(items.map((x) => x.id)).size === items.length,
    'Use unique product IDs',
  )
  return withImages(() => {
    const products = items.map((item) => evaluate(item, path.dirname(file)))
    const comparisons = []
    const frames = (p) => [p.images.screen, null, p.images.mobile]
    for (const [i, left] of products.entries())
      for (const right of products.slice(i + 1)) {
        const pair = contrastFast(frames(left), frames(right))
        const votes = ballots.filter(
          (b) => b.left === left.id && b.right === right.id,
        )
        assert(votes.length <= 1, 'Duplicate pair review')
        const status = classify(pair, votes[0])
        comparisons.push({
          left: left.id,
          right: right.id,
          screen: pair.structureOverlap,
          mobile: pair.narrow.structureOverlap,
          investigate: pair.investigate,
          status,
          repair: status === 'repair',
        })
      }
    return {
      passed:
        products.every((p) => !p.repairs.length) &&
        !comparisons.some((p) => p.repair || p.status === 'review'),
      products: products.map(({ id, repairs, ratios }) => ({
        id,
        repairs,
        ratios,
      })),
      comparisons,
    }
  })
}
module.exports = { audit, classify }
