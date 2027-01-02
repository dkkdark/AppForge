const fs = require('node:fs'),
  path = require('node:path')
const { assert, hash } = require('./files')
// Compact reading aid. Only the original schema is used to validate submissions.
function shape(s, modern = false) {
  if (
    modern &&
    s.type === 'array' &&
    s.minItems === 4 &&
    s.maxItems === 4 &&
    s.items.type === 'integer' &&
    s.items.minimum === 0
  )
    return '[x,y,width,height]'
  if (modern && s.anyOf?.length === 2 && s.anyOf[0].type === 'string' && s.anyOf[1].type === 'null')
    return 'text or null'
  if (s.enum) return s.enum
  if (s.type === 'object' && s.properties)
    return Object.fromEntries(
      Object.entries(s.properties).map(([k, v]) => [
        k + (s.required?.includes(k) ? '' : '?'),
        shape(v, modern),
      ]),
    )
  if (s.type === 'array')
    return {
      min: s.minItems || 0,
      ...(s.maxItems ? { max: s.maxItems } : {}),
      items: shape(s.items, modern),
    }
  if (s.type === 'object' && s.additionalProperties)
    return {
      keys: s.propertyNames?.enum || 'any',
      values: shape(s.additionalProperties, modern),
    }
  if (s.type === 'string' && s.pattern === '\\S') return 'text'
  return s
}
function pick(obj, fields) {
  return Object.fromEntries(fields.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]))
}
function slim(p) {
  const d = { ...p.data }
  if (p.artDirection >= 2) {
    // Keep decision-critical facts inline. Only the maker needs the full
    // terms when copying a selected photograph. Curators have those credits
    // with the actual board in hand.
    if (p.role === 'curator') {
      delete d.firstLook
      d.boards = d.boards.map(({ glance, markRead, board, uses, ...work }) => work)
      delete d.productMedia
    } else if (d.productMedia?.length) {
      const maker = ['kit', 'compose', 'build'].includes(p.role)
      const inventoryOnly = p.artDirection >= 4 && p.role === 'discover'
      d.productMedia = d.productMedia
        .filter((row) => !maker || row.usage !== 'study')
        .map((row) =>
          pick(
            row,
            inventoryOnly
              ? ['id', 'usage', 'observation']
              : ['id', 'creator', 'usage', 'observation', 'file'],
          ),
        )
      if (d.productMedia.length && !inventoryOnly && p.role !== 'research')
        d.terms =
          'Copy complete credit, source, license and rights for each used id from packet.json data.productMedia.'
    }
    if (p.role === 'research' && d.discovery?.inventory)
      d.discovery = {
        ...d.discovery,
        inventory: d.discovery.inventory.map((item) => pick(item, ['id', 'title', 'content'])),
      }
    if (d.productContext && ['brand', 'curator'].includes(p.role)) {
      const inventory = d.productContext.inventory.map((item) => {
        const relevant = !d.journey || !item.journeys?.length || item.journeys.includes(d.journey.id)
        return pick(item, relevant ? ['id', 'title', 'content', 'outcome'] : ['id', 'title', 'content'])
      })
      d.productContext = { ...d.productContext, inventory }
    }
  }
  if (p.artDirection >= 4 && ['art', 'technical', 'critic'].includes(p.role)) {
    // The reviewer inspects the actual submitted materials and selected credits.
    // Keep alternative shots in the full packet only.
    delete d.productMedia
    delete d.terms
  }
  if (p.artDirection >= 3) {
    // The full source catalogue and each maker's input credits remain in
    // packet.json. Pass the compact task only the relevant comparisons.
    if (d.primaryJourney && d.primaryJourney.id === d.journey?.id)
      d.primaryJourney = { id: d.journey.id, details: 'journey' }
    if (p.role === 'brand') {
      d.sources = d.sources.map((r) => pick(r, ['id', 'title', 'category', 'image', 'observation', 'avoid']))
      if (d.signal?.decision === 'leave' && !d.signal.collection)
        d.signal = pick(d.signal, ['decision', 'reason'])
    }
    if (p.role === 'curator') {
      d.boards = d.boards.map((b) => ({
        ...b,
        artwork: { ...b.artwork, inputs: b.artwork.inputs.filter((i) => i.kind !== 'font') },
      }))
      d.terms = 'Review font inputs in packet.json if lettering or rights need inspection.'
    }
  }
  if (d.product)
    d.product = pick(d.product, [
      'purpose',
      'sharedCase',
      ...(p.role === 'research' ? ['worldSeeds'] : []),
      'format',
      'appCompleteness',
      'audience',
      'constraints',
      'journeys',
      'inventory',
      'content',
      'targets',
    ])
  if (d.fieldwork?.references)
    d.fieldwork = {
      ...(d.fieldwork.products ? { products: d.fieldwork.products } : {}),
      ...(d.fieldwork.categoryDefault ? { categoryDefault: d.fieldwork.categoryDefault } : {}),
      ...(d.fieldwork.inferredImprovement ? { inferredImprovement: d.fieldwork.inferredImprovement } : {}),
      investigations: d.fieldwork.investigations,
      gaps: d.fieldwork.gaps,
      references: d.fieldwork.references.map((r) =>
        pick(r, [
          'id',
          'title',
          'source',
          'discipline',
          'region',
          'observation',
          'avoid',
          'opportunity',
          'limit',
          'image',
          'rights',
        ]),
      ),
    }
  if (d.identity)
    d.identity = {
      ...pick(d.identity, ['premise', 'selected', 'markFile']),
      studies: d.identity.studies.map((t) => t.file),
    }
  if (d.atlas)
    d.atlas = pick(d.atlas, [
      'sheet',
      'transition',
      'limits',
      'transformation',
      'study',
      'photo',
      'photoGap',
      'sceneProof',
      'editable',
    ])
  if (d.editorial)
    d.editorial = d.editorial.map((n) =>
      pick(n, ['id', 'journeys', 'question', 'note', 'decision', 'evidence', 'file', 'rights']),
    )
  if (d.components)
    d.components = {
      play: d.components.play,
      experiments: d.components.experiments.map((e) =>
        pick(e, ['element', 'journey', 'selected', 'transfer', 'drawings', 'visual', 'implementation']),
      ),
    }
  if (p.role === 'jury' && d.sequence) {
    delete d.references
    const seen = new Map()
    if (d.firstLook) {
      d.firstLook = structuredClone(d.firstLook)
      // The paths for these images already occur in candidates or firstLook.
      delete d.cleanPlay
      for (const v of Object.values(d.firstLook)) {
        for (const key of ['screen', 'mobile', 'secondary', 'structure']) delete v[key]
      }
    }
    d.candidates = Object.fromEntries(
      Object.entries(d.candidates).map(([label, files]) => [
        label,
        files.map((f, i) => {
          const h = hash(fs.readFileSync(f))
          if (seen.has(h)) return { identicalTo: seen.get(h) }
          seen.set(h, [label, i])
          return f
        }),
      ]),
    )
  }
  return d
}
function brief(p) {
  return {
    ...p,
    schema: undefined,
    data: slim(p),
    output: shape(p.schema, p.artDirection >= 3),
    guide:
      'Full packet.json in this same assignment folder is authoritative. Read individual omitted fields there as needed. ? means optional, a bare array means enum, identicalTo points to an already inspected [label,zero-based index]. Keep evidence, avoid repeating rationale. Validate locally with forge.js check packet.json response.json.',
  }
}
function save(p, out) {
  fs.mkdirSync(out)
  const bytes = {}
  const [mixed, phone] =
    p.artDirection >= 4 && p.role === 'curator'
      ? require('./opening-views').mix(p.data.peerTests, p.data.firstLook, out)
      : []
  // Give the reviewer an opening pass without any rationale or source names.
  const firstLook =
    p.artDirection &&
    (p.role === 'curator'
      ? p.data.firstLook
      : p.role === 'critic'
        ? [pick(p.data.candidate, ['screen', 'mobile', 'secondary', 'mobileSecondary', 'cleanPlay'])]
        : null)
  for (const [name, value] of [
    ...(firstLook
      ? [
          [
            'look',
            {
              instructions:
                (mixed
                  ? 'Before looking at the named files, inspect mixedOpenings together at the same size. Existing products and proposals are in random order. Which view, if any, stands apart for a weaker first impression? Locate the difference in type, photographs, spacing, controls or information. Do not rank originality or guess authorship. Confirm this observation in peers.visual after checking the actual sources. '
                  : '') +
                (phone
                  ? 'Inspect mixedPhones in the same order. Check which actions disappear, change or remain useful at this width. '
                  : '') +
                (p.artDirection >= 2 && p.role === 'curator'
                  ? 'Open markRead alone before the others and record the actual letters or shapes you see. Then inspect glance, board and uses in order. '
                  : 'Open these rendered images first. ') +
                'Note the intended use, first reading, subject, and weakest visible detail for each. Then read task.json in this directory to check your initial reading against the brief and evidence. Return one combined response as instructed there.',
              ...(mixed ? { mixedOpenings: mixed.views.map((v) => v.file) } : {}),
              ...(phone ? { mixedPhones: phone.views.map((v) => v.file) } : {}),
              images: firstLook,
            },
          ],
        ]
      : []),
    ['packet', p],
    ['task', brief(p)],
  ]) {
    const body = JSON.stringify(value)
    fs.writeFileSync(path.join(out, name + '.json'), body, { flag: 'wx' })
    bytes[name] = Buffer.byteLength(body)
  }
  return bytes
}
module.exports = { brief, save }
