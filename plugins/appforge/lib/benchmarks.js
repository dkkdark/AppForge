const path = require('node:path')
const { assert, png, hash, read, inside } = require('./files')
const axes = ['visual', 'function', 'content']
const norm = (s) =>
  s.trim().normalize('NFKC').toLowerCase().replace(/\s+/g, ' ')
function productKey(url) {
  if (/^supplied:\S+$/.test(url)) return norm(url)
  const u = new URL(url)
  assert(
    u.protocol === 'https:' && !u.username && !u.password,
    'Use public HTTPS product URLs',
  )
  const host = u.hostname.replace(/^www\./, '')
  const id =
    host === 'store.steampowered.com'
      ? u.pathname.match(/\/app\/(\d+)/)?.[1]
      : host === 'apps.apple.com'
        ? u.pathname.match(/\/id(\d+)/)?.[1]
        : host === 'play.google.com'
          ? u.searchParams.get('id')
          : host.endsWith('.itch.io')
            ? u.pathname.split('/')[1]
            : null
  return host + (id ? '/' + id : '')
}
function study(d, folder) {
  assert(
    d.products?.length >= 3 &&
      d.products.filter((p) => p.relationship === 'direct').length >= 2,
    'Compare at least two direct products and one more product',
  )
  assert(
    new Set(d.references.map((r) => r.id)).size === d.references.length,
    'Duplicate field reference',
  )
  const seen = new Set(),
    names = new Set(),
    pixels = new Set(),
    frames = new Map()
  for (const p of d.products) {
    for (const k of [
      'name',
      'visual',
      'function',
      'content',
      'returnPath',
      'limit',
    ])
      assert(typeof p[k] === 'string' && p[k].trim(), 'Describe product ' + k)
    const key = productKey(p.url)
    assert(
      !seen.has(key) && !names.has(norm(p.name)),
      'Compare different products, not subpages or tracking links',
    )
    names.add(norm(p.name))
    seen.add(key)
    for (const id of [p.entry, p.inside]) {
      const r = d.references.find((x) => x.id === id)
      assert(
        r && !frames.has(id) && productKey(r.source) === key,
        'Use an unused frame from the named product for ' + id,
      )
      const im = png(folder ? inside(folder, r.image) : r.image)
      const box = r.region.split(',').map((s) => s.trim())
      const [x, y, w, h] = box.map(Number)
      assert(
        box.length === 4 &&
          box.every((v) => /^\d+$/.test(v)) &&
          w > 0 &&
          h > 0 &&
          x + w <= im.width &&
          y + h <= im.height,
        'Mark an observed x,y,width,height region inside ' + id,
      )
      let varied = false
      for (let n = 4; n < im.data.length; n += 4)
        if (im.data.readUInt32BE(n) !== im.data.readUInt32BE(0)) {
          varied = true
          break
        }
      assert(varied, 'Empty product frame ' + id)
      const fp = hash(im.data)
      assert(!pixels.has(fp), 'Reused product frame ' + id)
      pixels.add(fp)
      frames.set(id, key)
    }
  }
  const sets = new Set()
  for (const a of d.investigations || []) {
    const ids = [...new Set(a.sourceIds)].sort()
    assert(
      ids.some((id) => frames.has(id)),
      'Assign a compared product frame to each inquiry',
    )
    const key = JSON.stringify(ids)
    assert(
      !sets.has(key),
      'Reversing the same reference list cannot establish independent inquiries',
    )
    sets.add(key)
  }
  return frames
}
function decisions(field, editor) {
  const frames = new Map(
    field.products.flatMap((p) =>
      [p.entry, p.inside].map((id) => [id, p.name]),
    ),
  )
  const choices = new Set(),
    sources = new Set()
  for (const axis of axes) {
    const t = editor.transfers[axis]
    const names = t.examples.map((id) => frames.get(id))
    assert(
      !names.includes(undefined) && new Set(names).size >= 2,
      'Ground ' + axis + ' in two different inspected products',
    )
    names.forEach((n) => sources.add(n))
    const need = editor.needs.find((n) => n.id === t.need)
    assert(
      need?.decision === 'include' && need.journeys.includes(t.journey),
      'Show and exercise ' + axis + ' in an included need and its journey',
    )
    assert(
      !choices.has(norm(t.decision)),
      'Propose a separate improvement for ' + axis,
    )
    choices.add(norm(t.decision))
  }
  assert(sources.size >= 3, 'Use the third comparison in at least one decision')
  assert(
    ['function', 'content'].some(
      (axis) => editor.transfers[axis].origin === 'agent',
    ),
    'Identify a missing capability or content decision independently',
  )
}
function review(s, d) {
  if (d.verdict !== 'accept') return
  for (const axis of axes) {
    const check = d.benchmarkReview[axis]
    assert(
      check.preserved &&
        check.state === s.editor.transfers[axis].journey &&
        s.candidate.proofs.some((p) => p.states.includes(check.state)),
      'Missing tested ' +
        axis +
        ' improvement. Request revision with a concrete repair.',
    )
  }
}
function audit(file) {
  const d = read(file)
  const frames = study(d, path.dirname(file))
  if (d.transfers) decisions(d, d)
  return {
    products: d.products.map((p) => p.name),
    frames: [...frames.keys()],
    decisions: d.transfers || undefined,
    limits:
      'Source membership, region, frame and decision links. Inspect the images independently to verify the observations.',
  }
}
const guidance = {
  discover:
    'Keep the original request intact. Identify uncertainties and observable journeys. Do not prescribe features, palette or a benchmark winner to the research or editor agent.',
  research:
    'Study products using skills/fieldwork/products.md. Reuse six raw captures in references. Report actual decisions, available depth and unknowns. Keep each observation short.',
  editor:
    'Read skills/fieldwork/products.md. Inspect all six product frames yourself. Originate the missing improvements. Use transfers to specify what to build and why. Include at least one inferred function or content decision.',
  aesthetic:
    'Use the assigned primary evidence for your own construction. Read data.transfers as outcomes. Study the exact crop, the other state and what must change.',
  author:
    'Demonstrate the three decisions in the mapped contentViews. Preserve the subject and the feature during use.',
  plan: 'Translate each data.transfers test into the indicated journey, including failure and return. Resolve gaps beyond the literal brief.',
  build:
    'Implement every data.transfers decision and run its test in the mapped journey. Capture the working outcome. Surface polish cannot substitute for usable depth.',
  experience:
    'After an unaided attempt, open the cited product frames. Compare the same task and record observed evidence in benchmarkReview. Use the actual journey ID as state. Request revision if a promised improvement is absent or hollow. Propose a specific repair.',
  edit: 'Resolve missing outcomes from data.transfers and review evidence before cosmetic edits.',
}
function guide(role) {
  return guidance[role] ? '\n' + guidance[role] + '\n' : ''
}
function summary(s) {
  const frames = new Map(s.field.references.map((r) => [r.id, r.source]))
  return axes.map((axis) => {
    const { origin, gap, decision, examples, test } = s.editor.transfers[axis]
    return {
      axis,
      origin,
      gap,
      decision,
      test,
      sources: [...new Set(examples.map((id) => frames.get(id)))],
      ...(s.stage === 'complete' && s.best?.improvements?.[axis]
        ? { verified: s.best.improvements[axis] }
        : {}),
    }
  })
}
module.exports = {
  summary,
  axes,
  study,
  decisions,
  review,
  audit,
  guide,
  productKey,
}
