const fs = require('node:fs'),
  path = require('node:path')
const root = 'dist/forge-studio',
  plugin = path.join(root, 'plugins/appforge')
fs.mkdirSync(root, { recursive: true })
// Only recreate the generated subtree, never touch a marketplace installed by the user.
fs.cpSync('marketplace', root, { recursive: true })
fs.cpSync('plugins/appforge', plugin, { recursive: true })
const lock = require('./package-lock.json')
for (const [folder, pkg] of Object.entries(lock.packages)) {
  if (!folder || pkg.dev) continue
  if (!/^node_modules\/[a-z0-9-]+$/.test(folder))
    throw Error('Unexpected dependency path ' + folder)
  fs.cpSync(folder, path.join(plugin, folder), { recursive: true })
}
fs.copyFileSync('LICENSE', path.join(plugin, 'LICENSE'))
console.log(path.resolve(root))
