const fs = require('node:fs')
const path = require('node:path')
const { assert, inside, snapshot } = require('./files')

// Passive storage of original design files. Never execute submitted code.
function archive(d, source, dest) {
  const folder = path.join(dest, 'editable')
  const entries = snapshot(inside(source, d.editable), folder)
  const type =
    /\.(svg|fig|sketch|xd|ai|afdesign|psd|ora|kra|xcf|blend|html|css|tsx?|jsx?|py|glsl|scad|usda|obj)$/i
  assert(
    Object.keys(entries).some(
      (name) =>
        type.test(name) && fs.statSync(path.join(folder, name)).size > 0,
    ),
    'Include editable drawings or modeling source. Flat images alone cannot serve as source.',
  )
  d.editable = folder
}
function deliver(s, id, folder, label) {
  const group = {
    components: s.atlases?.[id],
    identity: s.identities?.[id],
    layouts: s.concepts[id],
  }
  const targets = {}
  for (const [key, d] of Object.entries(group)) {
    if (!d?.editable) continue
    const dir = path.join(folder, label + '-sources', key)
    snapshot(d.editable, dir)
    targets[key] = dir
  }
  return Object.keys(targets).length ? { sources: targets } : {}
}
module.exports = { archive, deliver }
