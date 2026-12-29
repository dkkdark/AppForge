const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const { assert, inside, evidencePng: png, snapshot, hash, write, read, files } = require('./files')
const style = require('./reference-style')
const composition = require('./board-composition')
const { platforms } = require('./balance')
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
const schema = (count, referenceStyle = false) =>
  obj({
    name: text,
    idea: text,
    board: text,
    editable: text,
    mark: text,
    trials: text,
    textFamily: text,
    typeVerdict: text,
    signatureRule: text,
    exception: text,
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
  const instructions =
    fs.readFileSync(path.join(base, 'agents', role + '.md'), 'utf8') +
    (s.referenceStyle ? '\n' + fs.readFileSync(path.join(base, 'agents', role + '-style.md'), 'utf8') : '') +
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
                      color: text,
                      type: text,
                      productFit: text,
                      verdict: { enum: ['match', 'drift', 'generic'] },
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
                      verdict: { enum: ['different', 'same', 'prescribed'] },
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
        boards: slots(s).map((slot, index) => {
          const { board, trials, evidence } = s.brands[slot]
          return {
            slot,
            board,
            trials,
            evidence,
            ...(s.distinctMotifs
              ? {
                  mark: path.join(s.brands[slot].editable, s.brands[slot].mark),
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
    schema: schema(data.userReferences.length, s.referenceStyle),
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
  const digest = hash(sheet.data)
  assert(
    Math.max(sheet.width, sheet.height) >= 1200 && Math.min(sheet.width, sheet.height) >= 800,
    'Render a readable full brand sheet',
  )
  assert(
    Math.min(proof.width, proof.height) >= 160 && hash(proof.data) !== digest,
    'Provide a separate readable lettering comparison',
  )
  assert(
    !Object.values(s.brands || {}).some((b) => b.digest === digest),
    'Submit a distinct or revised board',
  )
  const editable = path.join(dest, 'editable')
  const manifest = snapshot(inside(src, d.editable), editable)
  assert(
    manifest[d.mark] && fs.statSync(inside(editable, d.mark)).size > 0,
    'Missing usable mark in editable',
  )
  assert(
    Object.keys(manifest).some((f) =>
      /\.(svg|html|fig|ai|psd|afdesign|indd|blend|js|py|sketch|pdf)$/i.test(f),
    ),
    'Include editable artwork',
  )
  assert(
    crop(sheet, d.large, path.join(dest, 'large.png')) !== crop(sheet, d.small, path.join(dest, 'small.png')),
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
    crop(original, v.sourceRect, path.join(dest, key + '-source.png'))
    regions.add(crop(sheet, v.boardRect, path.join(dest, key + '-board.png')))
    return `<section><div><a href="${esc(ref.url)}">${esc(ref.creator)} · ${esc(ref.title)} ↗</a><img src="${key}-source.png" alt="${key}"><p>${esc(v.observed)}</p></div><div><b>${esc(d.name)}</b><img src="${key}-board.png" alt="${key}"><p>${esc(v.transformed)}</p><p><i>${esc(v.rejected)}</i></p></div></section>`
  })
  assert(
    cited.has(s.field.directions[slots(s).indexOf(id)].leadIds[0]),
    'Show the assigned primary work in decisions',
  )
  assert(
    networks.size >= 2 && other,
    'Use two creator platforms plus a direct or adjacent work on each board',
  )
  assert(regions.size >= 3, 'Identify distinct areas of the board')
  const target = s.styleTargets?.[slots(s).indexOf(id)]
  const comparison = target ? style.inspect(target, d, sheet, editable, dest) : null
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
      return crop(sheet, r, path.join(dest, key + '.png'))
    })
    assert(states[0] !== states[1], 'Show two different product states')
    const [u, v] = [use.beforeRect, use.afterRect]
    assert(
      u[0] + u[2] <= v[0] || v[0] + v[2] <= u[0] || u[1] + u[3] <= v[1] || v[1] + v[3] <= u[1],
      'Use separate crops for before and after',
    )
    for (const [slot, b] of Object.entries(s.brands || {})) {
      if (slot === id) continue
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
  const evidence = path.join(dest, 'evidence.html')
  fs.writeFileSync(
    evidence,
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(d.name)}</title>
  <style>body{max-width:1080px;margin:4vw auto;padding:0 4vw;font:17px/1.45 system-ui;color:#222}section{overflow-wrap:anywhere;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4vw;border-top:1px solid;padding:2em 0}img{display:block;width:100%;margin:1em auto}section.type img{height:clamp(36px,6vw,88px)}section img{height:clamp(150px,22vw,280px);object-fit:contain;background:#f6f6f6}a{color:inherit}i{color:#555}</style>
  <a href="board.png"><img src="board.png" alt="${esc(d.name)}"></a><h1>${esc(d.name)}</h1><p>${esc(d.idea)}</p>${d.userLessons.map((l) => '<p>' + esc(l) + '</p>').join('')}
  ${target ? proofHtml(target, comparison, d) : ''}${rows.join('')}<img src="trials.png" alt="Aa"><p>${esc(d.typeVerdict)}</p><section><img src="large.png" alt=""><img src="small.png" alt=""></section><p>${esc(d.nameCovered)}</p>`,
  )
  const record = {
    ...d,
    ...(comparison ? { styleComparison: comparison } : {}),
    ...(s.distinctBoards ? { geometry: composition.geometry(sheet, d) } : {}),
    board,
    trials,
    editable,
    digest,
    evidence,
    markHash: manifest[d.mark],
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
    discovery: { coreFlows: packet.data.coreFlows },
    referenceMode: packet.data.referenceMode,
    styleTargets: packet.data.styleTarget ? [packet.data.styleTarget] : undefined,
    distinctBoards: !!packet.data.study,
    field: {
      scouting: sources,
      directions: [{ leadIds, study: packet.data.study }],
    },
    brands: previous ? { 'brand-1': previous } : {},
  }
  const dest = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'forge-board-'))
  try {
    archive(state, 'brand-1', d, src, dest)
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
  assert(Object.values(manifest).includes(b.markHash), 'Carry original approved mark into the kit')
  style.verifyKit(b, tokens, manifest)
}
function gallery(root, s, dir = path.join(root, 'brand-comparison')) {
  fs.mkdirSync(dir, { recursive: true })
  const ru = /[а-яё]/i.test(s.brief),
    url = s.figma?.stages?.brand?.url
  const options = slots(s).map((slot, i) => {
    const { board, evidence, name, idea, trials, editable } = s.brands[slot]
    return {
      slot,
      label: String.fromCharCode(65 + i),
      board,
      evidence,
      name,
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
  <style>body{margin:2.5vw auto;padding:0 3vw;max-width:1800px;font:17px/1.4 system-ui;background:#f5f4f1;color:#242321}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,560px),1fr));gap:3vw}img{display:block;width:100%}article{min-width:0}a{color:inherit}h1{font-size:clamp(24px,3vw,54px);font-weight:500;letter-spacing:-.04em;border-bottom:1px solid}h2{font-size:20px}p{max-width:72ch}.actions{padding-top:2em;border-top:1px solid}.actions img{background:white;object-fit:contain;height:230px}</style>
  <h1>${ru ? 'Визуальная айдентика' : 'Brand boards'}</h1>${url ? '<a href="' + esc(url) + '">Figma ↗</a>' : ''}
  <main>${options.map((o) => `<article><h2>${o.label} &nbsp; ${esc(o.name)}</h2><a href="${link(o.board)}"><img src="${link(o.board)}" alt="${esc(o.name)}"></a><p>${esc(o.idea)}</p><a href="${link(o.evidence)}">${ru ? 'Источники, фрагменты и пробы шрифта' : 'Sources, crops & lettering trials'} ↗</a><p>${esc(o.review)}</p></article>`).join('')}</main>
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

function proofHtml(t, result, d) {
  const ru = /[а-яё]/i.test(d.idea)
  const rows = t.colors
    .map(
      (c, i) =>
        `<tr><td><span style="display:inline-block;width:2em;height:1em;background:${c.value}"></span> ${esc(c.role)}</td><td>${c.value}</td><td>${t.shares[i]}%</td><td>${result.shares[i]}%</td></tr>`,
    )
    .join('')
  const samples = ['display', 'body']
    .map((role) => {
      const ref = t[role],
        art = d.typeProof[role]
      return `<section class="type"><div>${esc(ref.sourceName)} · ${ref.density}%<img src="${role}-source.png" alt="">${esc(ref.traits)}</div><div>${esc(art.family)} · ${art.weight} · ${result[role].density}%<img src="${role}-result.png" alt="">${esc(art.reason)}</div></section>`
    })
    .join('')
  return `<h2>${ru ? 'Цвет и шрифт' : 'Color and type'} · ${esc(t.source)}</h2>
  <section><div>${ru ? 'Образец' : 'Reference'}<a href="field.png"><img src="field.png" alt=""></a></div><div>${esc(d.name)}<a href="board.png"><img src="board.png" alt=""></a></div></section>
  <table style="width:100%;text-align:left;font-size:clamp(12px,2.4vw,16px)"><tr><th>${ru ? 'Роль' : 'Role'}</th><th>HEX</th><th>${ru ? 'Образец' : 'Reference'}</th><th>${ru ? 'Лист' : 'Sheet'}</th></tr>${rows}</table>
  <p>${ru ? 'Доля близких оттенков на изображении приблизительна. Ниже сопоставлены плотности штриха в строке.' : 'Image color shares are approximate. Type samples compare line ink coverage.'}</p>${samples}<h2>${esc(d.interaction.object)}</h2><p>${esc(d.interaction.mechanism)}</p><section><div><img src="before.png" alt="">${esc(d.interaction.before)}</div><div><img src="after.png" alt="">${esc(d.interaction.after)}</div></section>`
}
