// Compare screenshots at their native CSS viewport. A small version of a
// desktop screenshot is never evidence of a phone layout.
const fs = require('node:fs')
const path = require('node:path')
const { randomInt } = require('node:crypto')
const { publicPage } = require('./commission')
const { PNG } = require('pngjs')
const { assert, inside, hash, png } = require('./files')

function archivePhones(tests, source, dir) {
  const seen = new Set()
  for (const [i, peer] of (tests || []).entries()) {
    if (peer.phone === undefined) continue
    const name = 'Phone view for ' + peer.sourceId
    assert(publicPage(peer.arrival), name + ' belongs to an introduction, catalogue or detail page')
    const file = inside(source, peer.phone)
    assert(/\.png$/i.test(file) && fs.statSync(file).size < 32000000, name + ' must be a local PNG')
    const im = png(file)
    assert(im.width === 390 && im.height === 844, name + ' needs a 390 × 844 viewport at 1×')
    const key = hash(im.data)
    assert(!seen.has(key), 'Use different phone captures for the two sources')
    seen.add(key)
    peer.phone = path.join(dir, 'phone-' + (i + 1) + '.png')
    fs.writeFileSync(peer.phone, PNG.sync.write(im), { flag: 'wx' })
  }
}

// A second view is evidence of a consequence. Compare decoded pixels even
// when the file has been renamed or recompressed. The editor checks meaning.
function archiveInside(field, source, dir) {
  if (!field.extension) return
  const seen = new Set()
  for (const file of [
    ...field.scouting.map((r) => r.image),
    ...field.peerTests.map((t) => t.phone).filter(Boolean),
  ])
    seen.add(hash(png(file).data))
  for (const [i, test] of field.peerTests.entries()) {
    for (const kind of ['inside', 'beyond']) {
      const shot = test[kind]
      if (!shot) continue
      const file = inside(source, shot.image)
      assert(
        /\.png$/i.test(file) && fs.statSync(file).size <= 32000000,
        'Save a local ' + kind + ' PNG for ' + test.sourceId,
      )
      const im = png(file)
      const key = hash(im.data)
      assert(
        !seen.has(key) && Math.min(im.width, im.height) >= 240,
        'Show a different, readable ' + kind + ' state for ' + test.sourceId,
      )
      seen.add(key)
      shot.image = path.join(dir, kind + '-' + (i + 1) + '.png')
      fs.copyFileSync(file, shot.image, fs.constants.COPYFILE_EXCL)
    }
  }
}

// The same shuffle for every device lets a reviewer follow a proposal across
// breakpoints. The caller only reveals identities in the private client copy.
function mix(peers, proposals, dir) {
  if (
    peers?.length !== 2 ||
    !publicPage(peers[0].arrival) ||
    !peers.every((t) => t.arrival === peers[0].arrival && t.opening) ||
    !proposals?.length
  )
    return []
  const order = Array.from({ length: peers.length + proposals.length }, (_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    const temp = order[i]
    order[i] = order[j]
    order[j] = temp
  }
  const sets = []
  function add(refs, width, height) {
    if (!refs.every((im) => im.width === width && im.height >= height)) return
    const files = proposals.map((b) => path.join(path.dirname(b.board), 'entry-' + width + '.png'))
    if (files.some((file) => !fs.existsSync(file))) return
    const candidates = files.map((f) => png(f))
    if (candidates.some((im) => im.width !== width || im.height !== height)) return
    const stack = [...refs, ...candidates]
    const prefix = sets.length ? 'phone-' : 'view-'
    const views = order.map((index, i) => {
      const view = new PNG({ width, height })
      PNG.bitblt(stack[index], view, 0, 0, width, height, 0, 0)
      const file = path.join(dir, prefix + (i + 1) + '.png')
      fs.writeFileSync(file, PNG.sync.write(view), { flag: 'wx' })
      return { file, index }
    })
    sets.push({ width, height, views })
  }
  const originals = peers.map((r) => png(r.opening))
  for (const [w, h] of [
    [1280, 720],
    [1440, 900],
    [390, 844],
  ])
    add(originals, w, h)
  if (peers.every((r) => r.phone) && !sets.some((item) => item.width === 390)) {
    add(
      peers.map((r) => png(r.phone)),
      390,
      844,
    )
  }
  return sets
}

module.exports = { archivePhones, archiveInside, mix }
