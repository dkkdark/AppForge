const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const { assert, inside, evidencePng: png, snapshot, hash, write, read, files } = require('./files')
const style = require('./reference-style')
const composition = require('./board-composition')
const { platforms } = require('./balance')
const artwork = require('./artwork')
const text = { type: 'string', pattern: '\\S', maxLength: 1600 }
const obj = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const list = (items, minItems = 0, maxItems = 24) => ({
  type: 'array',
  items,
  minItems,
  maxItems,
})
const rect = list({ type: 'integer', minimum: 0 }, 4, 4)
const observation = obj({
  sourceId: text,
  sourceRect: rect,
  boardRect: rect,
  observed: text,
  transformed: text,
  rejected: text,
})
const schema = (count, referenceStyle = false, artDirection = false) =>
  obj({
    name: text,
    idea: text,
    board: text,
    editable: text,
    mark: artDirection >= 3 ? { anyOf: [text, { type: 'null' }] } : text,
    trials: text,
    textFamily: text,
    typeVerdict: text,
    signatureRule: text,
    exception: text,
    ...(artDirection ? { artwork: artwork.schema, specimens: artwork.specimens } : {}),
    ...(artDirection >= 2
      ? {
          uses: text,
          panels: require('./sheet-render').panelSchema,
          provisional: list(text),
          artwork: artwork.liveSchema,
        }
      : {}),
    palette: {
      ...list({ type: 'string', pattern: '^#[0-9a-fA-F]{6}$' }, 2, 12),
      uniqueItems: true,
    },
    ...(referenceStyle
      ? {
          typeProof: style.typeProof,
          interaction: obj({
            flowIndex: { type: 'integer', minimum: 0 },
            object: text,
            mechanism: text,
            before: text,
            after: text,
            beforeRect: rect,
            afterRect: rect,
          }),
          decisions: obj({
            composition: observation,
            imagery: observation,
            action: observation,
          }),
        }
      : {
          decisions: obj({
            lettering: observation,
            color: observation,
            imagery: observation,
            action: observation,
          }),
        }),
    large: rect,
    small: rect,
    nameCovered: text,
    userLessons: list(text, count, count),
  })
const slots = (s) => Array.from({ length: s.directions }, (_, i) => 'brand-' + (i + 1))
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
function references(input = []) {
  assert(Array.isArray(input), 'Use an array of local brandReferences paths')
  return input.map((file) => {
    const image = fs.realpathSync(file)
    assert(
      /\.(png|jpe?g|webp)$/i.test(image) && fs.statSync(image).isFile(),
      'Use local PNG, JPEG or WebP references',
    )
    return image
  })
}
function packet(s, id, base) {
  const role = id.split('-')[0]
  const instructions = s.artDirection
    ? ''
    : fs.readFileSync(path.join(base, 'agents', role + '.md'), 'utf8') +
      (s.referenceStyle
        ? '\n' + fs.readFileSync(path.join(base, 'agents', role + '-style.md'), 'utf8')
        : '') +
      (s.distinctBoards
        ? '\n' + fs.readFileSync(path.join(base, 'agents', role + '-composition.md'), 'utf8')
        : '')
  const common = {
    version: 3,
    id,
    role,
    instructions,
    tools: { directory: base },
  }
  const data = {
    brief: s.brief,
    medium: s.discovery.medium,
    userReferences: s.brandReferences,
    referenceMode: s.referenceMode,
    coreFlows: s.discovery.coreFlows,
  }
  if (role === 'curator') {
    const slot = { enum: slots(s) }
    return {
      ...common,
      schema: obj({
        observations: obj(Object.fromEntries(slots(s).map((k) => [k, text]))),
        ...(s.referenceStyle
          ? {
              fidelity: obj(
                Object.fromEntries(
                  slots(s).map((k) => [
                    k,
                    obj({
                      ...require('./task-comparison').fields(s.artDirection, true),
                      ...(require('./commission').needsOpening(s.discovery) && s.brands[k].artwork.receipt
                        ? {
                            visit: obj({
                              desktop: { ...text, maxLength: 320 },
                              phone: { ...text, maxLength: 320 },
                              result: { enum: ['meets', 'behind', 'unverified'] },
                            }),
                          }
                        : {}),
                      ...(s.discovery?.baseline?.sections
                        ? {
                            continuation: obj(
                              Object.fromEntries(
                                s.discovery.baseline.sections.map((id) => [id, { ...text, maxLength: 260 }]),
                              ),
                            ),
                          }
                        : {}),
                      color: text,
                      type: text,
                      productFit: text,
                      ...(s.artDirection
                        ? {
                            firstRead: text,
                            subject: { ...text, maxLength: 96 },
                            grounded: { type: 'boolean' },
                            originality: text,
                            weakestDetail: text,
                            ...(s.artDirection >= 2
                              ? {
                                  markRead: text,
                                  materialTest: text,
                                  editTest: text,
                                  ...(!s.game ? { journeyMode: { enum: ['action', 'reading'] } } : {}),
                                  unresolved: list(text),
                                }
                              : {}),
                            verdict: { enum: ['match', 'drift', 'generic', 'copy', 'unfinished'] },
                          }
                        : { verdict: { enum: ['match', 'drift', 'generic'] } }),
                    }),
                  ]),
                ),
              ),
            }
          : {}),
        ...(s.distinctBoards
          ? {
              compositionComparison: text,
              layoutConstraint: { type: 'string', maxLength: 600 },
            }
          : {}),
        ...(s.distinctMotifs
          ? {
              motifs: obj(
                Object.fromEntries(
                  composition.pairs(s).map((pair) => [
                    pair.join('/'),
                    obj({
                      comparison: text,
                      ...(s.artDirection >= 2
                        ? {
                            consequence: text,
                            encounter: {
                              enum: ['distinct', 'reskin', ...(s.artDirection >= 3 ? ['shared'] : [])],
                            },
                          }
                        : {}),
                      verdict: {
                        enum: [
                          'different',
                          'same',
                          'prescribed',
                          ...(s.artDirection >= 3 ? ['convention'] : []),
                        ],
                      },
                      constraint: { type: 'string', maxLength: 600 },
                    }),
                  ]),
                ),
              ),
            }
          : {}),
        actionComparison: text,
        recommended: slot,
        revisions: list(obj({ slot, fix: text })),
      }),
      data: {
        ...data,
        ...(s.distinctBoards ? { layoutCollisions: composition.collisions(s) } : {}),
        ...(s.artDirection >= 2 ? { copyEchoes: composition.echoes(s) } : {}),
        boards: slots(s).map((slot, index) => {
          const { board, trials, evidence } = s.brands[slot]
          return {
            slot,
            board,
            trials,
            evidence,
            ...(s.artDirection >= 2
              ? {
                  uses: s.brands[slot].uses,
                  findings: s.brands[slot].findings,
                  provisional: s.brands[slot].provisional,
                  glance: path.join(path.dirname(board), 'glance.png'),
                  markRead: path.join(path.dirname(board), 'mark-read.png'),
                  before: path.join(path.dirname(board), 'before.png'),
                  after: path.join(path.dirname(board), 'after.png'),
                }
              : {}),
            ...(s.distinctMotifs
              ? {
                  mark:
                    s.brands[slot].mark === null
                      ? path.join(path.dirname(board), 'signature.png')
                      : path.join(s.brands[slot].editable, s.brands[slot].mark),
                  miniature: path.join(path.dirname(board), 'small.png'),
                  signatureRule: s.brands[slot].signatureRule,
                }
              : {}),
            interaction: s.brands[slot].interaction,
            geometry: s.brands[slot].geometry,
            styleTarget: s.styleTargets?.[index],
            comparison: s.brands[slot].styleComparison,
            action: path.join(path.dirname(board), 'action-board.png'),
          }
        }),
      },
    }
  }
  const i = Number(id.split('-')[1]) - 1
  const sources = s.field.scouting.map(({ id, title, creator, url, image, category }) => ({
    id,
    title,
    creator,
    url,
    image,
    category,
  }))
  return {
    ...common,
    schema: schema(data.userReferences.length, s.referenceStyle, s.artDirection),
    data: {
      ...data,
      sources,
      leadIds: s.field.directions[i].leadIds,
      study: s.field.directions[i].study,
      styleTarget: s.styleTargets?.[i],
      fixedMark: s.fixedMark,
      constraints: s.discovery.constraints,

      previous: s.brands?.[id],
      feedback: s.rework?.[id]?.fix,
    },
  }
}
function crop(image, [x, y, w, h], file) {
  assert(
    w >= 16 && h >= 16 && x + w <= image.width && y + h <= image.height,
    'Use a visible in-bounds crop for ' + path.basename(file),
  )
  const out = new PNG({ width: w, height: h })
  PNG.bitblt(image, out, x, y, w, h, 0, 0)
  fs.writeFileSync(file, PNG.sync.write(out))
  return hash(out.data)
}
function archive(s, id, d, src, dest) {
  const save = (rel, name) => {
    const target = path.join(dest, name)
    fs.copyFileSync(inside(src, rel), target)
    return target
  }
  const board = save(d.board, 'board.png'),
    trials = save(d.trials, 'trials.png')
  const sheet = png(board),
    proof = png(trials)
  let uses
  const frames = {}
  if (s.artDirection >= 2) {
    uses = save(d.uses, 'uses.png')
    const panels = { board: sheet, uses: png(uses), trials: proof }
    assert(
      new Set(Object.values(panels).map((im) => hash(im.data))).size === 3,
      'Provide the finished application, its use at another scale and separate studies',
    )
    const render = require('./sheet-render')
    render.checkRects({ ...panels, rects: render.crops(d), panels: d.panels })
    for (const [k, panel] of Object.entries(d.panels)) frames[k] = panels[panel]
  }
  const digest = hash(sheet.data)
  assert(
    Math.max(sheet.width, sheet.height) >= 1200 && Math.min(sheet.width, sheet.height) >= 800,
    'Render a readable full brand sheet',
  )
  assert(
    Math.min(proof.width, proof.height) >= 160 && hash(proof.data) !== digest,
    'Provide a separate readable lettering comparison',
  )
  const editable = path.join(dest, 'editable')
  const manifest = snapshot(inside(src, d.editable), editable)
  assert(
    (s.artDirection >= 3 && !s.brandMark && !s.fixedMark && d.mark === null) ||
      (typeof d.mark === 'string' && manifest[d.mark] && fs.statSync(inside(editable, d.mark)).size > 0),
    'Missing usable mark in editable',
  )
  assert(
    s.artDirection ||
      Object.keys(manifest).some((f) =>
        /\.(svg|html|fig|ai|psd|afdesign|indd|blend|js|py|sketch|pdf)$/i.test(f),
      ),
    'Include editable artwork',
  )
  const { credits, findings, sample } = s.artDirection
    ? artwork.admit(s, id, d, src, dest, editable, manifest, sheet, crop, frames)
    : {}
  for (const [slot, earlier] of Object.entries(s.brands || {})) {
    if (earlier.digest !== digest) continue
    assert(
      slot === id &&
        uses &&
        earlier.uses &&
        earlier.trials &&
        (hash(png(earlier.uses).data) !== hash(png(uses).data) ||
          hash(png(earlier.trials).data) !== hash(proof.data) ||
          (s.artDirection >= 4 &&
            require('./commission').needsOpening(s.discovery) &&
            require('./entry-sample').revised(earlier.editable, manifest, sample))),
      'Submit a distinct or revised board, application, trial or working sample',
    )
  }
  if (uses) {
    const thumbnail = require('./design-review').thumbnail
    thumbnail(sheet, path.join(dest, 'glance.png'), 320, 300)
    thumbnail(
      PNG.sync.read(fs.readFileSync(path.join(dest, 'signature.png'))),
      path.join(dest, 'mark-read.png'),
      150,
      36,
    )
  }
  assert(
    crop(sheet, d.large, path.join(dest, 'large.png')) !==
      crop(frames.small || sheet, d.small, path.join(dest, 'small.png')),
    'Show two different applications',
  )
  const cited = new Set(),
    networks = new Set(),
    regions = new Set()
  let other = false
  const rows = Object.entries(d.decisions).map(([key, v]) => {
    const ref = s.field.scouting.find((r) => r.id === v.sourceId)
    assert(ref, 'Cite a registered work for ' + key)
    cited.add(ref.id)
    if (ref.category === 'social') {
      const u = new URL(ref.url)
      const net = platforms.find(([h, p]) => h.test(u.hostname) && p.test(u.pathname))
      assert(net, 'Use direct post links')
      networks.add(String(net[0]))
    } else other = true
    const original = png(ref.image)
    assert(hash(original.data) !== digest, 'Do not submit research as a board')
    const observed = crop(original, v.sourceRect, path.join(dest, key + '-source.png'))
    const applied = crop(frames[key] || sheet, v.boardRect, path.join(dest, key + '-board.png'))
    if (s.artDirection) assert(observed !== applied, 'Do not paste a reference crop into the board: ' + key)
    regions.add(applied)
    return `<section><div><a href="${esc(ref.url)}">${esc(ref.creator)}, ${esc(ref.title)}</a><img src="${key}-source.png" alt="${key}"><p>${esc(v.observed)}</p></div><div><b>${esc(d.name)}</b><img src="${key}-board.png" alt="${key}"><p>${esc(v.transformed)}</p><p><i>${esc(v.rejected)}</i></p></div></section>`
  })
  assert(
    cited.has(s.field.directions[slots(s).indexOf(id)].leadIds[0]),
    'Show the assigned primary work in decisions',
  )
  if (!s.artDirection)
    assert(
      networks.size >= 2 && other,
      'Use two creator platforms plus a direct or adjacent work on each board',
    )
  assert(regions.size >= 3, 'Identify distinct areas of the board')
  const target = s.styleTargets?.[slots(s).indexOf(id)]
  const study = s.field.directions[slots(s).indexOf(id)].study
  let observed = ''
  if (s.artDirection && study.subject) {
    const ref = s.field.scouting.find((r) => r.id === study.subject.sourceId)
    const subjectHash = crop(png(ref.image), study.subject.rect, path.join(dest, 'subject-source.png'))
    assert(!regions.has(subjectHash), 'Transform the assigned subject instead of pasting it')
    observed =
      '<section><div><a href="' +
      esc(ref.url) +
      '">' +
      esc(ref.title) +
      '</a><img src="subject-source.png" alt="">' +
      esc(study.subject.cue) +
      '</div><div><b>' +
      esc(d.name) +
      '</b><img src="graphic.png" alt="">' +
      esc(d.signatureRule) +
      '</div></section>'
  }
  const comparison = target
    ? style.inspect(
        target,
        d,
        sheet,
        editable,
        dest,
        !!s.artDirection,
        frames,
        s.artDirection >= 2 && s.referenceMode !== 'identity',
        s.artDirection >= 3,
        require('./commission').needsOpening(s.discovery),
      )
    : null
  if (target) {
    const use = d.interaction
    assert(s.discovery.coreFlows[use.flowIndex], 'Bind the interaction to a real coreFlows index')
    if (s.distinctBoards)
      assert(
        use.flowIndex === s.field.directions[slots(s).indexOf(id)].study.flowIndex,
        'Use the coreFlows index from the assigned study',
      )
    assert(style.normalize(use.before) !== style.normalize(use.after), 'Explain the actual state change')
    const [x, y, w, h] = d.decisions.action.boardRect
    const states = ['before', 'after'].map((key) => {
      const r = use[key + 'Rect']
      assert(
        r[0] >= x && r[1] >= y && r[0] + r[2] <= x + w && r[1] + r[3] <= y + h,
        'Show both states inside the action crop',
      )
      return crop(frames[key] || sheet, r, path.join(dest, key + '.png'))
    })
    assert(states[0] !== states[1], 'Show two different product states')
    const [u, v] = [use.beforeRect, use.afterRect]
    assert(
      u[0] + u[2] <= v[0] || v[0] + v[2] <= u[0] || u[1] + u[3] <= v[1] || v[1] + v[3] <= u[1],
      'Use separate crops for before and after',
    )
    for (const [slot, b] of Object.entries(s.brands || {})) {
      if (slot === id || s.artDirection >= 2) continue
      assert(
        style.normalize(use.mechanism) !== style.normalize(b.interaction.mechanism),
        'Explore a different interaction mechanism',
      )
      if (s.referenceMode !== 'identity') {
        assert(
          style.normalize(d.typeProof.display.family) !== style.normalize(b.typeProof.display.family) &&
            comparison.display.assetHash !== b.styleComparison.display.assetHash,
          'Use a distinct display face or original lettering',
        )
      }
    }
  }
  const ru = /[а-яё]/i.test(d.idea)
  const support = uses
    ? `
    <a href="uses.png"><img alt="${ru ? 'Применение' : 'Applications'}" src="uses.png"></a>
    ${require('./gallery-review').credits(d, esc, ru)}
    <h2>${ru ? 'Рабочая палитра' : 'Working inks'}</h2><div class="inks">${d.palette
      .map((value) => '<span><i style="background:' + value + '"></i>' + esc(value) + '</span>')
      .join('')}</div>
    `
    : ''
  const evidence = path.join(dest, 'evidence.html')
  fs.writeFileSync(
    evidence,
    `<!doctype html><html lang="${/[а-яё]/i.test(d.idea) ? 'ru' : 'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(d.name)}</title>
  <style>body{max-width:1080px;margin:4vw auto;padding:0 4vw;font:17px/1.45 system-ui;color:#222}section{overflow-wrap:anywhere;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4vw;padding:1.75em 0}img{display:block;width:100%;margin:1em auto}section.type img{height:clamp(36px,6vw,88px)}section img{height:clamp(150px,22vw,280px);object-fit:contain;background:#f6f6f6}a{color:#254974;font-weight:510;text-decoration:none}a:hover{background:#edf2f6}a:focus-visible{outline:2px solid;outline-offset:3px}i{color:#555}</style>
  <style>.inks{display:flex;flex-wrap:wrap;gap:12px}.inks span{min-width:100px;flex:auto;font:14px/2 ui-monospace,monospace}.inks i{display:block;height:62px;box-shadow:inset 0 0 0 1px #0001}summary{cursor:pointer;list-style:none;color:#254974;font-weight:510}summary::-webkit-details-marker{display:none}details[open]>summary{color:#111;font-weight:660}body{overflow-wrap:anywhere}table{border-collapse:collapse}td,th{padding:.35em .1em;border-bottom:1px solid #ccc}@media(max-width:600px){section{display:block}section img{height:auto;max-height:68vw}section.type img{height:auto;max-height:21vw}}</style>
  <a href="board.png"><img src="board.png" alt="${esc(d.name)}"></a><h1>${esc(d.name)}</h1><p>${esc(d.idea)}</p>${d.userLessons.map((l) => '<p>' + esc(l) + '</p>').join('')}
  ${support}${target ? proofHtml(target, comparison, d, s.field.scouting) : ''}${observed}${rows.join('')}<img src="trials.png" alt="Aa"><p>${esc(d.typeVerdict)}</p><section><img src="large.png" alt=""><img src="small.png" alt=""></section><p>${esc(d.nameCovered)}</p>`,
  )
  const record = {
    ...d,
    ...(credits
      ? { credits, artwork: { ...d.artwork, ...(d.artwork.receipt ? { receipt: 'receipt.json' } : {}) } }
      : {}),
    ...(comparison ? { styleComparison: comparison } : {}),
    ...(s.distinctBoards ? { geometry: composition.geometry(sheet, d, frames) } : {}),
    board,
    trials,
    ...(uses ? { uses, findings } : {}),
    editable,
    digest,
    evidence,
    markHash: d.mark === null ? null : manifest[d.mark],
  }
  write(path.join(dest, 'identity.json'), record)
  return record
}
// The packet contains only one direction. Use the same admission checks locally
// before send, without touching the live journal or the author's directory.
function checkPacket(packet, d, src) {
  const { sources, leadIds, previous } = packet.data
  const state = {
    directions: 1,
    artDirection: packet.artDirection,
    fixedMark: packet.data.fixedMark,
    brandMark: packet.data.brandMark,
    brief: packet.data.brief,
    productMedia: packet.data.productMedia?.map((r) => ({ ...r, digest: hash(fs.readFileSync(r.file)) })),
    discovery: {
      coreFlows: packet.data.coreFlows,
      visualEvidence: packet.data.productContext?.visualEvidence,
      baseline: packet.data.productContext?.baseline,
    },
    referenceMode: packet.data.referenceMode,
    styleTargets: packet.data.styleTarget ? [packet.data.styleTarget] : undefined,
    distinctBoards: !!packet.data.study,
    field: {
      scouting: sources,
      signal: packet.data.signal,
      peerTests: packet.data.peerTests,
      directions: [{ leadIds, study: packet.data.study }],
    },
    brands: previous ? { 'brand-1': previous } : {},
  }
  const dest = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'forge-board-'))
  try {
    const result = archive(state, 'brand-1', d, src, dest)
    if (packet.artDirection) {
      const { shares, review } = result.styleComparison
      return { shares, review, ...(result.findings ? { findings: result.findings } : {}) }
    }
  } finally {
    fs.rmSync(dest, { recursive: true, force: true })
  }
}
function verifyKit(b, dir) {
  const tokens = read(inside(dir, 'tokens.json'))
  const colors = Object.values(tokens.colors || {}).map((v) => String(v).toLowerCase())
  assert(
    b.palette.every((hex) => colors.includes(hex.toLowerCase())),
    'Carry approved brand colors into tokens.json',
  )
  assert(
    Object.values(tokens.typography || {}).some((t) => t.family === b.textFamily),
    'Carry approved reading family into typography',
  )
  const manifest = files(dir)
  if (b.mark !== null)
    assert(Object.values(manifest).includes(b.markHash), 'Carry original approved mark into the kit')
  style.verifyKit(b, tokens, manifest)
}
function gallery(root, s, dir = path.join(root, 'brand-comparison')) {
  fs.mkdirSync(dir, { recursive: true })
  const ru = /[а-яё]/i.test(s.brief),
    url = s.figma?.stages?.brand?.url
  const options = slots(s).map((slot, i) => {
    const { board, evidence, name, idea, trials, editable } = s.brands[slot]
    // Both authors may have used the product name for the sheet. Preserve it in
    // the artwork, but make the two choices intelligible in the comparison.
    const sharedName =
      s.artDirection &&
      slots(s).some(
        (other) => slot !== other && style.normalize(s.brands[other].name) === style.normalize(name),
      )
    const detail = sharedName && s.curator.fidelity[slot].subject
    return {
      slot,
      label: String.fromCharCode(65 + i),
      board,
      evidence,
      ...(s.brands[slot].uses ? { uses: s.brands[slot].uses } : {}),
      name: detail ? name + ' (' + detail + ')' : name,
      idea,
      trials,
      editable,
      action: path.join(path.dirname(board), 'action-board.png'),
      review: s.curator.observations[slot],
    }
  })
  const link = (file) => esc(path.relative(dir, file).split(path.sep).map(encodeURIComponent).join('/'))
  const index = path.join(dir, 'index.html')
  if (s.distinctBoards) {
    fs.writeFileSync(index, require('./brand-gallery').render({ options, link, esc, ru, url, s }))
    return {
      index,
      options,
      map: Object.fromEntries(options.map((o) => [o.label, o.slot])),
    }
  }
  fs.writeFileSync(
    index,
    `<!doctype html><html lang="${ru ? 'ru' : 'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Brand boards</title>
  <style>body{margin:2.5vw auto;padding:0 3vw;max-width:1800px;font:17px/1.4 system-ui;background:#f5f4f1;color:#242321}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,560px),1fr));gap:3vw}img{display:block;width:100%}article{min-width:0}a{color:#254974;font-weight:510;text-decoration:none}a:hover{background:#edf2f6}a:focus-visible{outline:2px solid;outline-offset:3px}h1{font-size:clamp(24px,3vw,54px);font-weight:500;letter-spacing:-.04em;border-bottom:1px solid}h2{font-size:20px}p{max-width:72ch}.actions{padding-top:2em;border-top:1px solid}.actions img{background:white;object-fit:contain;height:230px}</style>
  <h1>${ru ? 'Визуальная айдентика' : 'Brand boards'}</h1>${url ? '<a href="' + esc(url) + '">Figma</a>' : ''}
  <main>${options.map((o) => `<article><h2>${o.label} &nbsp; ${esc(o.name)}</h2><a href="${link(o.board)}"><img src="${link(o.board)}" alt="${esc(o.name)}"></a><p>${esc(o.idea)}</p><a href="${link(o.evidence)}">${ru ? 'Источники, фрагменты и пробы шрифта' : 'Sources, crops & lettering trials'}</a><p>${esc(o.review)}</p></article>`).join('')}</main>
  <h2 style="margin-top:3em">${ru ? 'Как меняется действие' : 'Interaction details'}</h2>
  <main class="actions">${options.map((o) => `<a href="${link(o.action)}"><img alt="${esc(o.name)}" src="${link(o.action)}"></a>`).join('')}</main>
  <p>${esc(s.curator.actionComparison)}</p></html>`,
  )
  return {
    index,
    options,
    map: Object.fromEntries(options.map((o) => [o.label, o.slot])),
  }
}
module.exports = {
  checkPacket,
  references,
  packet,
  slots,
  schema,
  archive,
  verifyKit,
  gallery,
}

function proofHtml(t, result, d, sources) {
  const ru = /[а-яё]/i.test(d.idea)
  const credit = (id) => {
    const source = sources.find((row) => row.id === id)
    return source ? `<a href="${esc(source.url)}">${esc(source.creator || source.title || id)}</a>` : esc(id)
  }
  const rows = t.colors
    .map(
      (c, i) =>
        `<tr><td><span style="display:inline-block;width:2em;height:1em;background:${c.value}"></span> ${esc(c.role)}</td><td>${c.sampled && c.sampled !== c.value ? c.sampled + (ru ? ' в источнике<br>' : ' sampled<br>') : ''}${c.value}</td><td>${t.shares[i]}%</td><td>${result.shares[i]}%</td></tr>`,
    )
    .join('')
  const samples = ['display', 'body']
    .map((role) => {
      const ref = t[role],
        art = d.typeProof[role]
      return `<section class="type"><div>${t.typeSource && t.typeSource !== t.source ? credit(t.typeSource) + '<br>' : ''}${esc(ref.sourceName)} (${ref.density}%)<img src="${role}-source.png" alt="">${esc(ref.traits)}</div><div>${esc(art.family)} ${art.weight} (${result[role].density}%)<img src="${role}-result.png" alt="">${esc(art.reason)}</div></section>`
    })
    .join('')
  const details = d.specimens
    ? '<h2>' +
      (ru ? 'Знак, одноцветная версия и графика' : 'Signature, single ink and graphics') +
      '</h2><section style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
      Object.keys(d.specimens)
        .map((key) => '<img alt="' + key + '" src="' + key + '.png">')
        .join('') +
      '</section><p>' +
      esc(d.signatureRule) +
      '</p><p>' +
      esc(d.exception) +
      '</p>'
    : ''
  return `${details}<h2>${ru ? 'Цвет и шрифт' : 'Color and type'}</h2>
  ${t.rationale ? '<p>' + esc(t.rationale) + '</p>' : ''}
  <section><div>${credit(t.source)}<a href="field.png"><img src="field.png" alt=""></a></div><div>${esc(d.name)}<a href="board.png"><img src="board.png" alt=""></a></div></section>
  <table style="width:100%;text-align:left;font-size:clamp(12px,2.4vw,16px)"><tr><th>${ru ? 'Роль' : 'Role'}</th><th>HEX</th><th>${ru ? 'Образец' : 'Reference'}</th><th>${ru ? 'Лист' : 'Sheet'}</th></tr>${rows}</table>
  <p>${ru ? 'Замер включает фотографию и ближайшие к образцу оттенки. Их доля не задаёт пропорции рабочей палитры. Для шрифтов измерена плотность штриха в строке.' : 'Image color shares are approximate. Type samples compare line ink coverage.'}</p>${samples}<h2>${esc(d.interaction.object)}</h2><p>${esc(d.interaction.mechanism)}</p><section><div><img src="before.png" alt="">${esc(d.interaction.before)}</div><div><img src="after.png" alt="">${esc(d.interaction.after)}</div></section>`
}
