const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { isDeepStrictEqual: equal } = require('node:util')
const {
  read,
  write,
  hash,
  assert,
  png,
  files,
  inside,
  snapshot,
} = require('./files')
const script = path.join(__dirname, 'render.py')
const phases = ['setup', 'play', 'outcome']
const boards = [
  ...phases,
  ...phases.map((k) => k + 'Mobile'),
  'setupAfter',
  'outcomeAfter',
  'toolkit',
]
function binary() {
  const override = process.env.APPFORGE_BLENDER
  const name = process.platform === 'win32' ? 'blender.exe' : 'blender'
  const candidates = override
    ? [override]
    : [
        '/Applications/Blender.app/Contents/MacOS/Blender',
        ...(process.env.PATH || '')
          .split(path.delimiter)
          .map((d) => path.join(d, name)),
      ]
  return candidates.find((f) => {
    if (!path.isAbsolute(f)) return false
    try {
      fs.accessSync(f, fs.constants.X_OK)
      return fs.statSync(f).isFile()
    } catch {
      return false
    }
  })
}
function validate(views, sheet) {
  const keys = sheet ? ['sheet'] : boards
  assert(
    views && equal(Object.keys(views).sort(), [...keys].sort()),
    'Expected exactly these Blender views: ' + keys.join(', '),
  )
  for (const key of keys) {
    const v = views[key]
    assert(
      v &&
        equal(Object.keys(v).sort(), ['camera', 'frame', 'height', 'width']) &&
        typeof v.camera === 'string' &&
        v.camera.trim() &&
        Number.isInteger(v.frame) &&
        Math.abs(v.frame) <= 1048574 &&
        [v.width, v.height].every(
          (n) => Number.isInteger(n) && n >= 100 && n <= 4096,
        ) &&
        v.width * v.height <= 12000000,
      'Invalid Blender view ' + key,
    )
  }
  return keys
}
function inspect(dir, sheet) {
  const views = read(inside(dir, 'views.json'))
  const keys = validate(views, sheet)
  const report = read(inside(dir, 'render.json'))
  assert(
    report.version &&
      ['CYCLES', 'BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'].includes(report.engine),
    'Missing Blender report',
  )
  const seen = new Set()
  for (const key of keys) {
    const { solids, ...spec } = report.views[key] || {}
    const img = png(inside(dir, key + '.png'))
    assert(
      solids > 0 &&
        equal(spec, views[key]) &&
        img.width === spec.width &&
        img.height === spec.height,
      'Invalid Blender render ' + key,
    )
    seen.add(hash(img.data))
  }
  assert(
    seen.size === keys.length,
    'Use different rendered states for each view',
  )
  const entries = files(dir)
  delete entries['receipt.json']
  assert(
    equal(
      Object.keys(entries).sort(),
      [
        'scene.blend',
        'views.json',
        'render.json',
        ...keys.map((k) => k + '.png'),
      ].sort(),
    ),
    'Unexpected Blender proof contents',
  )
  return { renderer: hash(fs.readFileSync(script)), entries }
}
// Explicit command only. Never open submissions in Blender while grading them.
function render(scene, spec, out) {
  const bin = binary()
  assert(bin, 'Install Blender or set APPFORGE_BLENDER to its executable')
  assert(
    scene &&
      spec &&
      out &&
      /\.blend$/i.test(scene) &&
      fs.statSync(scene).isFile() &&
      fs.statSync(scene).size <= 64 * 1024 * 1024,
    'Provide a trusted .blend under 64 MiB, views.json and a new folder',
  )
  const views = read(spec)
  const sheet = Object.hasOwn(views, 'sheet')
  validate(views, sheet)
  const dir = path.resolve(out)
  fs.mkdirSync(dir)
  const copy = path.join(dir, 'scene.blend')
  fs.copyFileSync(scene, copy, fs.constants.COPYFILE_EXCL)
  write(path.join(dir, 'views.json'), views)
  const proc = spawnSync(
    bin,
    [
      '--background',
      '--factory-startup',
      '--disable-autoexec',
      '-t',
      '4',
      copy,
      '--python-exit-code',
      '1',
      '--python',
      script,
      '--',
      dir,
    ],
    { encoding: 'utf8', timeout: 1800000, maxBuffer: 16000000 },
  )
  if (proc.error) throw proc.error
  assert(
    proc.status === 0,
    'Blender failed: ' + (proc.stdout + proc.stderr).slice(-1800),
  )
  const receipt = inspect(dir, sheet)
  write(path.join(dir, 'receipt.json'), receipt)
  return { sceneProof: dir, views: Object.keys(views) }
}
function coverage(render, board) {
  const a = png(render),
    b = png(board)
  assert(
    a.width === b.width && a.height === b.height,
    'Keep the Blender viewport size',
  )
  let same = 0
  for (let i = 0; i < a.data.length; i += 4)
    if (a.data.readUInt32BE(i) === b.data.readUInt32BE(i)) same++
  return (4 * same) / a.data.length
}
function archive(game, d, source, dest, sheet = false) {
  const dir = path.join(dest, 'scene-proof')
  snapshot(inside(source, d.sceneProof), dir)
  const receipt = read(inside(dir, 'receipt.json'))
  assert(
    equal(receipt, inspect(dir, sheet)),
    'Scene, render or renderer changed. Run blender-preview again',
  )
  d.sceneProof = dir
  const raw = (k) => path.join(dir, k + '.png')
  if (sheet) {
    assert(
      coverage(raw('sheet'), inside(source, d.sheet)) === 1,
      'Use the rendered Blender sheet',
    )
    return
  }
  const main = game.mobile ? 'Mobile' : ''
  assert(
    coverage(raw('play' + main), d.gameArt.cleanPlay) === 1,
    'Use the raw Blender frame for clean play',
  )
  const views = { toolkit: d.toolkit }
  for (const key of phases) {
    views[key] = d.contentViews[key].desktop
    views[key + 'Mobile'] = d.contentViews[key].mobile
  }
  for (const phase of ['setup', 'outcome']) {
    const plan = read(path.join(dir, 'views.json'))
    assert(
      plan[phase + main].camera === plan[phase + 'After'].camera,
      'Keep the same camera for ' + phase,
    )
    views[phase + 'After'] = d.gameArt.interfaceProof[phase].after
  }
  let overlay = false
  for (const [key, file] of Object.entries(views)) {
    const fraction = coverage(raw(key), file)
    assert(
      fraction >= 0.75,
      'Keep at least 75% of the Blender frame intact for ' + key,
    )
    if (fraction < 1) overlay = true
  }
  if (overlay) {
    d.overlays = path.join(dest, 'overlays')
    const entries = snapshot(inside(source, 'overlays'), d.overlays)
    assert(
      Object.keys(entries).every(
        (name) =>
          /\.svg$/i.test(name) &&
          /<svg[\s>]/i.test(
            fs.readFileSync(path.join(d.overlays, name), 'utf8'),
          ),
      ),
      'Supply editable SVG overlays',
    )
  }
  const digest = (f) => hash(png(f).data)
  for (const key of ['screen', 'secondary', 'mobile']) {
    const match = digest(d[key])
    assert(
      phases.some(
        (phase) =>
          digest(views[phase + (key === 'mobile' ? 'Mobile' : '')]) === match,
      ),
      'Use a published Blender view for ' + key,
    )
  }
}
function deliver(concept, folder, label) {
  const out = {}
  for (const [key, name, ext] of [
    ['scene', 'scene.blend', '.blend'],
    ['views', 'views.json', '-views.json'],
  ]) {
    out[key] = path.join(folder, label + ext)
    fs.copyFileSync(
      inside(concept.sceneProof, name),
      out[key],
      fs.constants.COPYFILE_EXCL,
    )
  }
  if (concept.overlays) {
    out.overlays = path.join(folder, label + '-overlays')
    snapshot(concept.overlays, out.overlays)
  }
  return out
}
module.exports = { binary, validate, render, inspect, archive, deliver }
