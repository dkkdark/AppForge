// Check provenance, editable sources and submitted details. No submitted code runs here.
const path = require('node:path')
const fs = require('node:fs')
const { assert, inside, hash, png, files } = require('./files')
const { text, record, list, norm } = require('./commission')
const material = require('./material')
const bitmap = /\.(?:png|jpe?g|gif|webp|avif|bmp|tiff?|heic|exr|hdr)$/i
const font = /\.(?:woff2?|otf|ttf|ttc)$/i
const editable =
  /\.(?:svg|fig|ai|afdesign|indd|psd|blend|kra|sketch|xcf|ora|html?|js|mjs|py|gd|tscn|aseprite|procreate|penpot|xd|svelte|tsx?|jsx|vue|css)$/i
const inputs = list(
  record(
    {
      file: text,
      kind: { enum: ['font', 'user', 'photograph', 'render', 'icon'] },
      source: text,
      rights: text,
      ...material.fields,
    },
    Object.keys(material.fields),
  ),
)
const schema = record({ entry: text, tool: text, inputs, receipt: text }, ['receipt'])
const transcript = { type: 'string', maxLength: 32000 }
const liveSchema = record(
  { ...schema.properties, native: record({ board: transcript, uses: transcript, photos: list(text) }) },
  ['receipt', 'native'],
)
const proof = { type: 'array', minItems: 4, maxItems: 4, items: { type: 'integer', minimum: 0 } }
const specimens = record({ signature: proof, mono: proof, graphic: proof })

function validateInputs(dir, manifest, entries, inherited = {}, forbidden = []) {
  const cleared = { ...inherited }
  const seen = new Set()
  for (const { file, kind, source, rights, creator, license, usage } of entries) {
    const digest = manifest[file]
    assert(
      typeof digest === 'string' && !seen.has(file),
      'List each input file once inside its source directory: ' + file,
    )
    seen.add(file)
    assert(!/^(?:unknown|tbd|n\/a|неизвестно)$/i.test(rights.trim()), 'Clarify usage rights for ' + file)
    assert(
      !font.test(file) || kind === 'font' || kind === 'user',
      'Document the actual type licence for ' + file,
    )
    assert(kind !== 'font' || font.test(file), 'The licensed font must be a font file')
    if (kind === 'icon') {
      assert(
        /\.svg$/i.test(file) &&
          creator?.trim() &&
          /^https?:\/\/\S+$/i.test(source) &&
          license !== file &&
          typeof manifest[license] === 'string' &&
          !usage,
        'Give the original icon URL, creator and bundled licence for ' + file,
      )
      const notice = fs.readFileSync(inside(dir, license), 'utf8').trim()
      assert(
        notice.length >= 40 && !/<svg\b/i.test(notice),
        'Include the actual icon licence notice for ' + file,
      )
    }
    const previous = inherited[digest]
    if (previous?.kind === 'icon')
      assert(
        kind === 'icon' &&
          previous.source === source &&
          previous.licenceHash === manifest[license] &&
          previous.creator === creator,
        'Keep the original icon credit and licence for ' + file,
      )
    if (kind === 'photograph') {
      assert(
        bitmap.test(file) &&
          (usage === 'client' || (/^https?:\/\//i.test(source) && new URL(source).hostname)),
        'Credit the actual photograph URL',
      )
    }
    if (kind === 'render') {
      assert(
        bitmap.test(file) && editable.test(source) && typeof manifest[source] === 'string',
        'Include the editable local source for rendered art: ' + file,
      )
    }
    if (kind === 'font' && !/^https?:\/\//i.test(source))
      assert(
        typeof manifest[source] === 'string' && source !== file,
        'Cite a licence file or URL for ' + file,
      )
    cleared[digest] = {
      kind,
      source,
      rights,
      ...(kind === 'photograph' && usage ? { creator, license, usage } : {}),
      ...(kind === 'icon' ? { creator, license, licenceHash: manifest[license] } : {}),
      ...(kind === 'font' && typeof manifest[source] === 'string' ? { licenceHash: manifest[source] } : {}),
    }
  }
  const excluded = new Set(forbidden)
  const assets = new Set(Object.values(manifest))
  for (const [file, digest] of Object.entries(manifest)) {
    assert(!excluded.has(digest), 'Remove private research or review material from ' + file)
    if (cleared[digest]?.kind === 'icon')
      assert(assets.has(cleared[digest].licenceHash), 'Carry the icon licence for ' + file)
    if (bitmap.test(file) || font.test(file)) {
      assert(Object.hasOwn(cleared, digest), 'Credit each bitmap and font in inputs: ' + file)
      const { licenceHash } = cleared[digest]
      assert(
        !licenceHash || assets.has(licenceHash),
        'Carry the font licence or supply updated authorised terms for ' + file,
      )
    }
    if (/\.(?:svg|html?|css|js|mjs|jsx|tsx)$/i.test(file)) {
      const body = fs.readFileSync(inside(dir, file), 'utf8')
      assert(
        !/data:image\/(?:png|jpe?g|webp|gif|avif|bmp)[^,]*;base64,[a-z\d+/=]{128}/i.test(body),
        'Keep raster assets in credited local files: ' + file,
      )
    }
  }
  return cleared
}
function exclusion(s) {
  const files = s.field.scouting.map((r) => r.image)
  for (const t of s.field.peerTests || []) files.push(t.crop, t.phone, t.inside?.image, t.beyond?.image)
  files.push(s.field.signal?.collection?.image, s.field.signal?.trial?.image)
  for (const f of s.field.signal?.collection?.frames || []) files.push(f.crop)
  for (const dir of s.field.directions) files.push(dir.study?.subjectCrop)
  for (const b of Object.values(s.brands || {})) {
    files.push(b.board, b.trials, b.uses)
    for (const name of ['composition', 'imagery', 'action', 'display', 'body'])
      files.push(path.join(path.dirname(b.board), name + '-source.png'))
  }
  for (const target of s.styleTargets || []) {
    files.push(
      target.reference,
      target.fieldFile,
      target.typeReference,
      target.body.crop,
      target.display.crop,
    )
  }
  return [...new Set(files.filter(Boolean))].map((f) => hash(fs.readFileSync(f)))
}
// A decorative thumbnail or a credit far down the page cannot serve as the
// main proof of a physical offer. Check the actual photographed region, then
// leave what it depicts and the quality of the framing to the reviewer.
function photoAtEntry(media, credits, manifest, large, height = 900) {
  const [x, y, w, h] = large
  return media.some((m) => {
    if (credits[manifest[m.file]]?.kind !== 'photograph' || !(m.share >= 2)) return false
    const [l, t, width, depth] = m.rect
    const a = Math.min(l + width, x + w) - Math.max(0, l, x)
    const b = Math.min(height, t + depth, y + h) - Math.max(0, t, y)
    return a >= 160 && b >= 120
  })
}
function admit(s, id, d, src, dest, dir, manifest, sheet, crop, frames = {}) {
  const { entry, receipt } = d.artwork
  assert(
    typeof manifest[entry] === 'string' && editable.test(entry) && entry !== d.mark,
    'Include the editable full sheet separately from the mark',
  )
  if (s.brandMark) {
    assert(manifest[d.mark] === s.brandMark.digest, 'Preserve the supplied mark file unchanged')
    if (bitmap.test(d.mark))
      assert(
        d.artwork.inputs.some((i) => i.file === d.mark && i.kind === 'user'),
        'Credit the supplied bitmap mark as a user input',
      )
  } else if (!(s.artDirection >= 3 && d.mark === null))
    assert(editable.test(d.mark), 'Keep an editable vector or native mark')
  for (const file of [entry, d.mark].filter(Boolean)) {
    const bytes = fs.readFileSync(inside(dir, file))
    assert(bytes.length > 24, 'Missing or empty artwork: ' + file)
    if (/\.svg$/i.test(file))
      assert(
        /<svg[\s>]/i.test(bytes.toString()) &&
          /<(path|text|polygon|polyline|rect|circle|ellipse|line|use)[\s>]/i.test(bytes.toString()),
        'Include original geometry or lettering in ' + file,
      )
  }
  assert(
    !Object.values(manifest).includes(hash(fs.readFileSync(path.join(dest, 'board.png')))),
    'Keep the sheet preview outside its editable sources',
  )
  if (!(s.artDirection >= 3) && s.referenceMode !== 'identity' && !s.fixedMark)
    for (const [slot, b] of Object.entries(s.brands || {})) {
      if (slot !== id) assert(manifest[d.mark] !== b.markHash, 'Draw a distinct identifying mark')
    }
  const credits = validateInputs(
    dir,
    manifest,
    d.artwork.inputs,
    {},
    exclusion(s).filter((digest) => digest !== s.brandMark?.digest),
  )
  let reading, findings, sample
  const direction = s.field.directions[Number(id.split('-')[1]) - 1]
  if (/\.html?$/i.test(entry) || receipt) {
    assert(receipt, 'Use sheet-render for HTML artwork and include artwork.receipt')
    const file = inside(src, receipt)
    const report = require('./sheet-render').verify(
      dir,
      file,
      path.join(dest, 'board.png'),
      path.join(dest, 'trials.png'),
      d,
    )
    if (d.mark === null)
      assert(report.signature?.trim(), 'Use live text in the signature region when no logo file is supplied')
    reading = report.reading
    sample = report.sample
    fs.copyFileSync(file, path.join(dest, 'receipt.json'))
  }
  if (s.artDirection >= 2) {
    material.audit(s, d.artwork.inputs, manifest)
    const native = d.artwork.native
    assert(
      Boolean(reading) !== Boolean(native),
      'Give a rendered receipt or a native transcript with visible photo files',
    )
    if (native) reading = { board: { text: native.board }, uses: { text: native.uses } }
    const review = require('./design-review')
    findings = review.assess(reading, review.instructions(s, id))
    if (!native && s.artDirection >= 4) {
      const peer = s.field.peerTests.find((t) => t.sourceId === d.decisions.composition.sourceId)
      const compare = (features) =>
        require('./task-comparison').navigation(peer, features, review.instructions(s, id), {
          referenceMode: s.referenceMode,
          styleTarget: s.styleTargets?.[Number(id.split('-')[1]) - 1],
        })
      findings.push(...compare(reading.board.features))
      for (const row of sample || []) {
        for (const issue of compare(row.reading?.features)) {
          if (
            !findings.some(
              (f) => f.code === issue.code && f.evidence === issue.evidence && f.blocking === issue.blocking,
            )
          )
            findings.push({ ...issue, surface: 'demo ' + row.width })
        }
      }
    }
    const problems = findings.filter((f) => f.blocking)
    assert(
      !problems.length,
      'Edit the customer-facing work. Keep proof notes in evidence: ' +
        problems.map((f) => f.surface + ' ' + f.code + ' “' + f.evidence + '”').join(', '),
    )
    const visible = native
      ? native.photos
      : reading.board.media
          .filter((m) => m.share >= 2 && Math.max(m.rect[2], m.rect[3]) >= 160)
          .map((m) => m.file)
    if (s.discovery.visualEvidence === 'documentary' || direction.study.medium === 'photo')
      assert(
        visible.some((f) => credits[manifest[f]]?.kind === 'photograph'),
        'Show a credited photograph at a readable scale on the board. A loaded or hidden file does not establish documentary evidence',
      )
    if (require('./commission').needsOpening(s.discovery)) {
      const anchors = s.field.peerTests.map((r) => r.sourceId)
      assert(
        anchors.includes(d.decisions.composition.sourceId),
        'Compare the page composition with an actual first visit',
      )
      if (!native) {
        assert(manifest['demo.html'], 'Preserve the working sample with the editable sources')
        require('./entry-sample').check(
          sample,
          review.instructions(s, id),
          s.discovery.visualEvidence === 'documentary',
          (media, large, height) => photoAtEntry(media, credits, manifest, large, height),
          s.discovery.baseline?.sections,
        )
        require('./entry-sample').archive(inside(src, receipt), sample, dest)
      }
      if (!native && s.discovery.visualEvidence === 'documentary') {
        assert(
          d.panels.large === 'board' && photoAtEntry(reading.board.media, credits, manifest, d.large),
          'Show a substantial credited photo inside the large region of the opening viewport',
        )
      }
    }
    if (!native)
      for (const [surface, row] of Object.entries(reading)) {
        for (const m of row.media) {
          const [, , width, height] = m.rect
          if (m.intrinsic && m.share >= 2 && (width > m.intrinsic[0] * 1.3 || height > m.intrinsic[1] * 1.3))
            findings.push({ surface, code: 'upscaled-media', evidence: m.file, blocking: false })
        }
      }
    if (Object.values(credits).some((c) => c.usage === 'study'))
      assert(d.provisional.length, 'Identify borrowed work and the required replacement outside the artwork')
  }
  const samples = {}
  for (const [name, rect] of Object.entries(d.specimens)) {
    const sample = path.join(dest, name + '.png')
    samples[name] = crop(frames[name] || sheet, rect, sample)
    const { data } = require('pngjs').PNG.sync.read(fs.readFileSync(sample))
    let varied = false
    for (let i = 4; i < data.length; i += 4)
      if (data.readUInt32BE(i) !== data.readUInt32BE(0)) {
        varied = true
        break
      }
    assert(varied, 'Empty specimen: ' + name)
  }
  assert(
    samples.graphic !== samples.mono &&
      samples.graphic !== samples.signature &&
      (s.artDirection >= 3 || samples.signature !== samples.mono),
    'Give the signature, single-ink reproduction and graphic language distinct specimens',
  )
  const refs = new Set()
  for (const [key, v] of Object.entries(d.decisions)) {
    assert(direction.leadIds.includes(v.sourceId), 'Use the assigned evidence for ' + key)
    refs.add(s.artDirection >= 2 ? v.sourceId : s.field.scouting.find((r) => r.id === v.sourceId).category)
    assert(norm(v.observed) !== norm(v.transformed), 'Show what changed for ' + key)
  }
  if (s.artDirection >= 2) assert(refs.size >= 2, 'Use at least two relevant observations across decisions')
  else assert(refs.size === 3, 'Cite product, adjacent and social evidence across the three decisions')
  for (const r of s.field.scouting)
    assert(hash(png(r.image).data) !== hash(sheet.data), 'Do not submit research as a board')
  return { credits, findings, sample }
}
function carry(s, dir, entries, previous, final = false) {
  const manifest = files(dir)
  const b = s.selectedBrand
  const assets = Object.values(manifest)
  if (s.artDirection >= 2) material.audit(s, entries, manifest, previous.credits, final)
  const required = [b.styleComparison.display.assetHash, b.styleComparison.body.assetHash]
  if (b.mark !== null) required.push(b.markHash)
  for (const key of required)
    assert(assets.includes(key), 'Carry the approved mark and both type assets through production')
  return validateInputs(
    dir,
    manifest,
    entries,
    previous.credits,
    exclusion(s).filter((digest) => digest !== s.brandMark?.digest),
  )
}
module.exports = { photoAtEntry, schema, liveSchema, specimens, inputs, admit, carry, validateInputs }
