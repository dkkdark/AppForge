const fs = require('node:fs'),
  path = require('node:path')
const { spawnSync } = require('node:child_process')
const {
  assert,
  inside,
  read,
  write,
  snapshot,
  files,
  hash,
  png,
} = require('./files')
function binary() {
  return (
    process.env.APPFORGE_GODOT ||
    [
      '/Applications/Godot.app/Contents/MacOS/Godot',
      '/opt/homebrew/bin/godot',
      '/usr/bin/godot',
      '/usr/local/bin/godot',
      ...(process.env.PATH || '')
        .split(path.delimiter)
        .filter(path.isAbsolute)
        .map((p) =>
          path.join(p, process.platform === 'win32' ? 'Godot.exe' : 'godot'),
        ),
    ].find((f) => fs.existsSync(f))
  )
}
function specFor(root) {
  const spec = read(inside(root, 'trial.json'))
  inside(root, 'study.gd')
  assert(
    /^[a-z][a-z0-9-]+$/.test(spec.id) &&
      spec.variants?.length === 2 &&
      spec.variants.every((x) => typeof x === 'string' && x.trim()) &&
      spec.variants[0] !== spec.variants[1],
    'Name two distinct Godot variants',
  )
  assert(
    Array.isArray(spec.steps) &&
      spec.steps.length >= 3 &&
      spec.steps.length <= 16 &&
      new Set(spec.steps.map((x) => x.id)).size === spec.steps.length,
    'Use 3–16 distinct checkpoints',
  )
  const point = (v) =>
    Array.isArray(v) &&
    v.length === 2 &&
    v.every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
  for (const [i, s] of spec.steps.entries()) {
    if (s.drag !== undefined)
      assert(
        i > 0 &&
          Array.isArray(s.drag) &&
          s.drag.length > 0 &&
          s.drag.length <= 30 &&
          s.drag.every(point),
        'Invalid drag path',
      )
    if (s.holdFrames !== undefined)
      assert(
        i > 0 &&
          Number.isInteger(s.holdFrames) &&
          s.holdFrames > 0 &&
          s.holdFrames <= 60,
        'Invalid hold duration',
      )
    assert(
      /^[a-zA-Z0-9_-]+$/.test(s.id) &&
        typeof s.expect === 'string' &&
        s.expect.trim(),
      'Expected state required',
    )
    assert(
      i === 0
        ? !s.tap
        : Array.isArray(s.tap) &&
            s.tap.length === 2 &&
            s.tap.every((x) => Number.isFinite(x) && x >= 0 && x <= 1),
      'First observe, then give normalized touch locations',
    )
  }
  assert(new Set(spec.steps.map((x) => x.expect)).size > 1, 'Expect a change')
  return spec
}
function report(folder, spec, v) {
  const states = []
  for (const width of [390, 768]) {
    const point = (v) =>
      Array.isArray(v) &&
      v.length === 2 &&
      v.every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
    for (const [i, s] of spec.steps.entries()) {
      if (s.drag !== undefined)
        assert(
          i > 0 &&
            Array.isArray(s.drag) &&
            s.drag.length > 0 &&
            s.drag.length <= 30 &&
            s.drag.every(point),
          'Invalid drag path',
        )
      if (s.holdFrames !== undefined)
        assert(
          i > 0 &&
            Number.isInteger(s.holdFrames) &&
            s.holdFrames > 0 &&
            s.holdFrames <= 60,
          'Invalid hold duration',
        )
      const file = v + '-' + width + '-' + i + '.png',
        f = inside(folder, file)
      const img = png(f)
      assert(
        img.width === width && img.height === (width === 390 ? 844 : 1024),
        'Wrong engine viewport',
      )
      states.push({
        id: s.id,
        width,
        file,
        input: 'touch',
        digest: hash(fs.readFileSync(f)),
        assertions: [s.expect],
      })
    }
  }
  assert(
    new Set(states.filter((x) => x.width === 390).map((x) => x.digest)).size >
      1,
    'Show the action result',
  )
  return {
    kind: 'engine',
    engine: 'Godot',
    plan: {
      steps: spec.steps.map((s) => ({
        ...s,
        action: s.drag ? 'drag' : s.holdFrames ? 'hold' : s.tap ? 'tap' : null,
      })),
    },
    passed: true,
    states,
  }
}
function verify(folder) {
  const spec = specFor(folder)
  const evidence = files(folder)
  delete evidence['manifest.json']
  assert(
    JSON.stringify(evidence) ===
      JSON.stringify(read(inside(folder, 'manifest.json'))),
    'Godot experiment changed',
  )
  const log = fs.readFileSync(inside(folder, 'engine.log'), 'utf8')
  assert(
    log.includes('Godot Engine v4.') && !/SCRIPT ERROR:|^ERROR:/m.test(log),
    'Inspect the Godot log',
  )
  const runner = hash(fs.readFileSync(inside(folder, 'runner.gd')))
  // Prior 1.7 trials remain verifiable byte-for-byte, never execute a saved runner.
  assert(
    runner === hash(fs.readFileSync(path.join(__dirname, 'trial.gd'))) ||
      (!spec.steps.some((x) => x.drag || x.holdFrames) &&
        (runner ===
          'e78e995b1b601b4c4da7b2870773dd78c1a39ad7eaaf60e7d54e27ce32527549' ||
          runner ===
            'dc0b864e4f58309723da4fc625fb3aada9a0a56a7e57797ba1d5fc903d181ec0')),
    'Repeat with installed Godot runner',
  )
  const reports = [0, 1].map((v) => report(folder, spec, v))
  for (const [i, r] of reports.entries()) {
    for (const s of r.states)
      assert(
        log
          .split(/\r?\n/)
          .includes(
            'PASS ' + i + ' ' + s.width + ' ' + s.id + ' ' + s.assertions[0],
          ),
        'Missing engine assertion',
      )
    assert(
      JSON.stringify(read(inside(folder, 'test-' + i + '.json'))) ===
        JSON.stringify(r),
      'Changed engine result',
    )
  }
  assert(
    reports[0].states.some((s, i) => s.digest !== reports[1].states[i].digest),
    'Show different variants',
  )
  return { spec, receipt: hash(JSON.stringify(files(folder))) }
}
function trial(src, out) {
  const bin = binary()
  assert(
    bin && path.isAbsolute(bin),
    'Set APPFORGE_GODOT to the installed Godot 4 executable',
  )
  const spec = specFor(src)
  snapshot(src, out)
  fs.copyFileSync(
    path.join(__dirname, 'trial.gd'),
    path.join(out, 'runner.gd'),
    fs.constants.COPYFILE_EXCL,
  )
  fs.writeFileSync(
    path.join(out, 'project.godot'),
    'config_version=5\n[application]\nconfig/name="AppForgeTrial"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n',
    { flag: 'wx' },
  )
  const result = spawnSync(
    bin,
    [
      '--path',
      path.resolve(out),
      '--resolution',
      '390x844',
      '--audio-driver',
      'Dummy',
      '--log-file',
      path.resolve(out, 'godot.log'),
      '--script',
      'res://runner.gd',
    ],
    { timeout: 55000, encoding: 'utf8' },
  )
  if (result.error) throw result.error
  const log = result.stdout + '\n' + result.stderr
  fs.writeFileSync(path.join(out, 'engine.log'), log, { flag: 'wx' })
  assert(
    !result.status && !/SCRIPT ERROR:|^ERROR:/m.test(log),
    log.slice(-1800),
  )
  for (const v of [0, 1])
    write(path.join(out, 'test-' + v + '.json'), report(out, spec, v))
  write(path.join(out, 'manifest.json'), files(out))
  const { receipt } = verify(out)
  return { id: spec.id, states: 4 * spec.steps.length, receipt }
}
module.exports = { binary, trial, verify }
