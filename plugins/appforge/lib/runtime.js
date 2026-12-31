// A user's project may itself contain a historical checkout. The loaded
// skill owns the executable. Never run or import code from a second checkout.
const fs = require('node:fs')
const path = require('node:path')
const { assert } = require('./files')
const version = require('../.codex-plugin/plugin.json').version
const directory = path.resolve(__dirname, '..')
const executable = path.join(directory, 'forge.js')
function runtime(cwd = process.cwd(), expected) {
  assert(
    !expected || expected === version,
    'AppForge ' +
      version +
      ' is running from ' +
      executable +
      '. Use forge.js beside the loaded AppForge ' +
      expected +
      ' skill.',
  )
  const result = { version, directory, executable }
  const checkout = path.resolve(cwd, 'plugins/appforge')
  const manifest = path.join(checkout, '.codex-plugin', 'plugin.json')
  if (checkout !== directory && fs.existsSync(manifest)) {
    let other = 'unknown'
    try {
      const file = fs.statSync(manifest)
      if (file.isFile() && file.size <= 65536) {
        const local = JSON.parse(fs.readFileSync(manifest, 'utf8'))
        if (/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(local.version)) other = local.version
      }
    } catch {
      /* An unreadable checkout must not take over a commission. */
    }
    if (other !== version)
      result.checkout = {
        directory: checkout,
        version: other,
        notice: 'Different AppForge checkout. Keep using the loaded skill executable for this run.',
      }
  }
  return result
}
module.exports = { runtime, version, directory, executable }
