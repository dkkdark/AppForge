// Commission photographs have a separate chain of custody from visual research.
const fs = require('node:fs')
const { assert } = require('./files')
const { text, record } = require('./commission')
const usage = { enum: ['study', 'client', 'licensed'] }
const fields = { creator: text, license: text, usage }
const options = record({ file: text, source: text, rights: text, observation: text, ...fields })
const url = (s) => {
  try {
    const u = new URL(s)
    return /^https?:$/.test(u.protocol) && u.hostname && !u.username && !u.password
  } catch {
    return false
  }
}
function check(row) {
  assert(
    usage.enum.includes(row.usage) && row.creator?.trim() && row.license?.trim(),
    'Give the creator, licence and usage (study, client or licensed) for ' + row.file,
  )
  assert(
    row.usage === 'client' || (url(row.license) && url(row.source)),
    'Cite the original photograph page and terms separately from research images',
  )
  assert(!/^(?:unknown|tbd|n\/a|неизвестно)$/i.test(row.rights.trim()), 'Clarify the rights for ' + row.file)
}
function prepare(rows = []) {
  assert(Array.isArray(rows), 'Use a list of productMedia objects')
  if (!rows.length) return []
  const validate = new (require('ajv'))().compile(options)
  return rows.map((row, i) => {
    assert(validate(row), 'Invalid productMedia #' + (i + 1) + ': ' + JSON.stringify(validate.errors))
    check(row)
    const file = fs.realpathSync(row.file)
    const stat = fs.statSync(file)
    assert(
      /\.(png|jpe?g|webp|avif)$/i.test(file) &&
        stat.isFile() &&
        stat.size >= 24 &&
        stat.size <= 64 * 1024 * 1024,
      'Supply a local photograph up to 64 MiB',
    )
    return { ...row, file, id: 'photo-' + (i + 1) }
  })
}
function audit(s, entries, manifest, inherited = {}, final = false) {
  const sources = new Map((s.productMedia || []).map((r) => [r.digest, r]))
  for (const row of entries) {
    const key = manifest[row.file]
    const known = sources.get(key) || inherited[key]
    if (known?.usage) {
      assert(
        row.kind === 'photograph' &&
          row.usage === known.usage &&
          row.source === known.source &&
          row.creator === known.creator &&
          row.license === known.license &&
          row.rights === known.rights,
        'Keep the original photo credit and permissions for ' + row.file,
      )
    }
    if (row.kind === 'photograph') {
      check(row)
      assert(
        row.usage !== 'client' || known?.usage === 'client',
        'Register client photographs in productMedia. Use study for borrowed examples',
      )
      if (key && !known) sources.set(key, row)
    }
  }
  if (final) {
    const pending = new Set(
      [...sources, ...Object.entries(inherited)].filter(([, v]) => v.usage === 'study').map(([key]) => key),
    )
    for (const row of entries) if (row.usage === 'study') pending.add(manifest[row.file])
    for (const [file, key] of Object.entries(manifest))
      assert(!pending.has(key), 'Replace the study photograph before delivery: ' + file)
  }
}
module.exports = { fields, prepare, audit, options }
