const fs = require('node:fs'),
  path = require('node:path')
const { assert, hash } = require('./files')
// Compact reading aid. Only the original schema is used to validate submissions.
function shape(s) {
  if (s.enum) return s.enum
  if (s.type === 'object' && s.properties)
    return Object.fromEntries(
      Object.entries(s.properties).map(([k, v]) => [
        k + (s.required?.includes(k) ? '' : '?'),
        shape(v),
      ]),
    )
  if (s.type === 'array')
    return {
      min: s.minItems || 0,
      ...(s.maxItems ? { max: s.maxItems } : {}),
      items: shape(s.items),
    }
  if (s.type === 'object' && s.additionalProperties)
    return {
      keys: s.propertyNames?.enum || 'any',
      values: shape(s.additionalProperties),
    }
  if (s.type === 'string' && s.pattern === '\\S') return 'text'
  return s
}
function pick(obj, fields) {
  return Object.fromEntries(
    fields.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]),
  )
}
function slim(p) {
  const d = { ...p.data }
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
      ...(d.fieldwork.categoryDefault
        ? { categoryDefault: d.fieldwork.categoryDefault }
        : {}),
      ...(d.fieldwork.inferredImprovement
        ? { inferredImprovement: d.fieldwork.inferredImprovement }
        : {}),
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
      pick(n, [
        'id',
        'journeys',
        'question',
        'note',
        'decision',
        'evidence',
        'file',
        'rights',
      ]),
    )
  if (d.components)
    d.components = {
      play: d.components.play,
      experiments: d.components.experiments.map((e) =>
        pick(e, [
          'element',
          'journey',
          'selected',
          'transfer',
          'drawings',
          'visual',
          'implementation',
        ]),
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
        for (const key of ['screen', 'mobile', 'secondary', 'structure'])
          delete v[key]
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
    output: shape(p.schema),
    guide:
      'Full packet.json in this same assignment folder is authoritative. Read individual omitted fields there as needed. ? means optional, a bare array means enum, identicalTo points to an already inspected [label,zero-based index]. Keep evidence, avoid repeating rationale. Validate locally with forge.js check packet.json response.json.',
  }
}
function save(p, out) {
  fs.mkdirSync(out)
  const bytes = {}
  for (const [name, value] of [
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
