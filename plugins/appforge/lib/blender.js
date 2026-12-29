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
function validateKitViews(views) {
  assert(views && typeof views === 'object' && !Array.isArray(views), 'Provide a views.json object for blender-kit')
  const keys = Object.keys(views)
  assert(keys.length >= 1 && keys.length <= 8, 'Provide 1 to 8 named camera views for blender-kit')
  for (const key of keys) {
    assert(/^[a-zA-Z0-9_-]+$/.test(key), 'Use ASCII view keys: ' + key)
    const v = views[key]
    assert(
      v &&
        equal(Object.keys(v).sort(), ['camera', 'frame', 'height', 'width']) &&
        typeof v.camera === 'string' &&
        v.camera.trim() &&
        Number.isInteger(v.frame) &&
        Math.abs(v.frame) <= 1048574 &&
        [v.width, v.height].every((n) => Number.isInteger(n) && n >= 100 && n <= 4096) &&
        v.width * v.height <= 12000000,
      'Invalid Blender kit view ' + key,
    )
  }
  return keys
}
function inspectKit(dir) {
  const views = read(inside(dir, 'views.json'))
  const keys = validateKitViews(views)
  const report = read(inside(dir, 'render.json'))
  assert(
    report.version && ['CYCLES', 'BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'].includes(report.engine),
    'Missing Blender report',
  )
  const seen = new Set()
  for (const key of keys) {
    const { solids, ...spec } = report.views[key] || {}
    const img = png(inside(dir, key + '.png'))
    assert(
      solids > 0 && equal(spec, views[key]) && img.width === spec.width && img.height === spec.height,
      'Invalid Blender kit render ' + key,
    )
    seen.add(hash(img.data))
  }
  assert(seen.size === keys.length, 'Use distinct rendered views for blender-kit')
  return { renderer: hash(fs.readFileSync(script)), views: keys, engine: report.engine, version: report.version }
}
// Flexible Stage 1 Craft Kit / Asset Turnaround renderer (1-8 custom views).
function renderKit(scene, spec, out) {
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
  validateKitViews(views)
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
  assert(proc.status === 0, 'Blender failed: ' + (proc.stdout + proc.stderr).slice(-1800))
  const receipt = inspectKit(dir)
  write(path.join(dir, 'receipt.json'), receipt)
  return { kitProof: dir, views: Object.keys(views), engine: receipt.engine }
}
// Generate a clean Blender 4/5 studio lighting, AgX color management, bevel &
// PBR material helper script so 3D web/game assets avoid flat plastic renders.
function studioRigTemplate() {
  return `"""AppForge 3.0 Studio Lighting, PBR Material & Turnaround Helper (Blender 4/5)."""
import math
import bpy
from mathutils import Vector


def configure_studio(engine="CYCLES", samples=48, bg_rgb=(0.08, 0.085, 0.095)):
    scene = bpy.context.scene
    scene.render.engine = engine
    if engine == "CYCLES":
        scene.cycles.device = "CPU"
        scene.cycles.samples = samples
        scene.cycles.use_denoising = True
        scene.cycles.max_bounces = 8
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        scene.view_settings.view_transform = "Filmic"
    world = scene.world or bpy.data.worlds.new("StudioWorld")
    scene.world = world
    if world.node_tree:
        bg = world.node_tree.nodes.get("Background")
        if bg:
            bg.inputs[0].default_value = (*bg_rgb, 1.0)
            bg.inputs[1].default_value = 0.45
    return scene


def add_area_light(name, loc, target=(0, 0, 0.5), energy=220, size=2.4, color=(1.0, 0.98, 0.95)):
    data = bpy.data.lights.new(name=name, type="AREA")
    data.energy = energy
    data.size = size
    data.color = color
    obj = bpy.data.objects.new(name=name, object_data=data)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


def add_three_point_rig(target=(0, 0, 0.5), scale=1.0):
    s = scale
    key = add_area_light("KeySoftbox", (3.2 * s, -2.6 * s, 3.0 * s), target, 280 * s * s, 2.2 * s, (1.0, 0.97, 0.93))
    fill = add_area_light("FillSoftbox", (-3.4 * s, -1.8 * s, 1.8 * s), target, 90 * s * s, 3.0 * s, (0.88, 0.93, 1.0))
    rim = add_area_light("RimEdge", (-0.8 * s, 3.4 * s, 2.6 * s), target, 210 * s * s, 1.4 * s, (0.96, 0.98, 1.0))
    return key, fill, rim


def make_pbr_material(name, base_color, metallic=0.0, roughness=0.35, coat=0.0, noise_scale=42.0, bump_strength=0.04):
    mat = bpy.data.materials.new(name=name)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if bump_strength > 0:
        tex_coord = nodes.new("ShaderNodeTexCoord")
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = noise_scale
        noise.inputs["Detail"].default_value = 6.0
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.008
        links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
        links.new(noise.outputs["Fac"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def add_camera(name, loc, target=(0, 0, 0.5), lens=65.0):
    data = bpy.data.cameras.new(name)
    data.lens = lens
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


def add_turnaround_cameras(target=(0, 0, 0.5), radius=3.2):
    return {
        "hero": add_camera("CamHero", (radius * 0.45, -radius, radius * 0.42), target, 65.0),
        "angle": add_camera("CamAngle", (-radius * 0.85, -radius * 0.65, radius * 0.55), target, 55.0),
        "detail": add_camera("CamDetail", (radius * 0.25, -radius * 0.58, radius * 0.38), target, 85.0),
        "silhouette": add_camera("CamSilhouette", (0.0, -radius * 1.15, radius * 0.22), target, 70.0),
    }
`
}
function writeStudioRig(outFile) {
  const dest = path.resolve(outFile || 'studio_rig.py')
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(dest, studioRigTemplate())
  return { rigFile: dest }
}
module.exports = { binary, validate, render, inspect, archive, deliver, renderKit, inspectKit, writeStudioRig, studioRigTemplate }
