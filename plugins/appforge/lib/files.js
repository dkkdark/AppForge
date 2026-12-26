const fs = require('node:fs'),
  p = require('node:path'),
  crypto = require('node:crypto')
const { PNG } = require('pngjs')
const hash = (data) => crypto.createHash('sha256').update(data).digest('hex')
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
function assert(ok, message) {
  if (!ok) throw Error(message)
}
function write(file, data) {
  fs.mkdirSync(p.dirname(file), { recursive: true })
  const tmp = file + '.' + crypto.randomUUID() + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' })
  fs.renameSync(tmp, file)
}
function inside(root, relative) {
  assert(
    typeof relative === 'string' && !p.isAbsolute(relative),
    'Use a relative path',
  )
  const real = fs.realpathSync(root),
    file = p.resolve(real, relative)
  assert(
    file.startsWith(real + p.sep) && fs.realpathSync(file) === file,
    'Path escapes root or is linked: ' + relative,
  )
  return file
}
function files(root, sub = '', acc = {}) {
  for (const name of fs.readdirSync(p.join(root, sub)).sort()) {
    if (
      [
        'node_modules',
        '.git',
        '.forge',
        '.venv',
        '.DS_Store',
        '__pycache__',
      ].includes(name)
    )
      continue
    assert(
      !/^\.env($|\.)|^\.(aws|ssh|npmrc)$|\.(key|pem)$/i.test(name),
      'Exclude sensitive file ' + name,
    )
    const rel = p.join(sub, name),
      file = inside(root, rel),
      s = fs.statSync(file)
    if (s.isDirectory()) files(root, rel, acc)
    else {
      assert(
        s.isFile() && s.size <= 64 * 1024 * 1024,
        'Invalid or large file ' + rel,
      )
      acc[rel] = hash(fs.readFileSync(file))
    }
  }
  return acc
}
function pathOverlap(source, destination) {
  const a = fs.realpathSync(source),
    b = p.resolve(destination)
  return a === b || b.startsWith(a + p.sep) || a.startsWith(b + p.sep)
}
function snapshot(src, dst) {
  assert(
    !pathOverlap(src, dst),
    'Source and destination must be separate trees',
  )
  const entries = files(src)
  assert(
    Object.keys(entries).length && !fs.existsSync(dst),
    'Expected nonempty source and new destination',
  )
  for (const rel in entries) {
    fs.mkdirSync(p.dirname(p.join(dst, rel)), { recursive: true })
    fs.copyFileSync(inside(src, rel), p.join(dst, rel))
  }
  assert(
    JSON.stringify(entries) === JSON.stringify(files(dst)),
    'Source changed during snapshot',
  )
  return entries
}
// Single synchronous transaction, read-only decoded pixels. Rehash every read
// so replacement of a file at the same path cannot mask a changed image.
let decoded
function withImages(fn) {
  const prior = decoded
  decoded = { images: new Map(), size: 0 }
  try {
    return fn()
  } finally {
    decoded = prior
  }
}
// Evidence admission requires visible variation. Diagnostic callers also need
// to measure uniform frames, subject to the same decoding and size checks.
function evidencePng(file) {
  return readPng(file, false)
}
function diagnosticPng(file) {
  return readPng(file, true)
}
function png(file) {
  return evidencePng(file)
}
function readPng(file, diagnostic) {
  const raw = fs.readFileSync(file)
  assert(
    raw.length < 32000000 &&
      raw.readUInt32BE(16) * raw.readUInt32BE(20) <= 25000000,
    'PNG too large',
  )
  // A diagnostic cache hit must never satisfy strict evidence admission.
  const key = decoded && (diagnostic ? 'diagnostic:' : 'strict:') + hash(raw)
  if (decoded?.images.has(key)) return decoded.images.get(key)
  const img = PNG.sync.read(raw)
  assert(img.width >= 50 && img.height >= 50, 'Image too small')
  if (!diagnostic) {
    const samples = new Set()
    for (let i = 0; i < img.data.length; i += 4 * 31)
      samples.add(img.data.readUInt32BE(i))
    assert(samples.size > 1, 'Empty image')
  }
  if (decoded && decoded.size + img.data.length <= 96 * 1024 * 1024) {
    decoded.size += img.data.length
    decoded.images.set(key, img)
  }
  return img
}
module.exports = {
  withImages,
  hash,
  read,
  write,
  assert,
  inside,
  files,
  snapshot,
  png,
  evidencePng,
  diagnosticPng,
}
