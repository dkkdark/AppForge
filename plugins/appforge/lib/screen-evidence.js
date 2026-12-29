// Browser geometry is measured. The writer and independent reviewer supply the judgments.
const fs = require('node:fs'),
  path = require('node:path')
const { assert, inside, read, write, png, hash, files } = require('./files')

// Executed by the trusted local probe, never on a reference site or at submission.
function measure(full) {
  const result = []
  const w = full ? document.documentElement.scrollWidth : innerWidth
  const h = full ? document.documentElement.scrollHeight : innerHeight
  function visit(el, parent, n) {
    const tag = el.localName
    if (
      [
        'script',
        'style',
        'template',
        'noscript',
        'meta',
        'link',
        'source',
        'track',
      ].includes(tag)
    )
      return
    const css = getComputedStyle(el)
    if (css.display === 'none' || css.opacity === '0') return
    const stable = el.getAttribute('data-decision')
    const id = stable || parent + '/' + tag + (el.id ? '#' + el.id : '-' + n)
    const box = el.getBoundingClientRect()
    const x = box.x + (full ? scrollX : 0),
      y = box.y + (full ? scrollY : 0)
    const l = Math.max(0, Math.floor(x)),
      t = Math.max(0, Math.floor(y))
    const width = Math.min(w, Math.ceil(x + box.width)) - l,
      height = Math.min(h, Math.ceil(y + box.height)) - t
    if (
      width > 0 &&
      height > 0 &&
      css.visibility === 'visible' &&
      box.width > 0 &&
      box.height > 0
    ) {
      const label = (
        el.getAttribute('aria-label') ||
        el.getAttribute('alt') ||
        el.getAttribute('title') ||
        el.getAttribute('placeholder') ||
        Array.from(el.childNodes)
          .filter((node) => node.nodeType === 3)
          .map((node) => node.textContent)
          .join(' ')
          .trim() ||
        (el.matches('button,a,summary,label,[role]') ? el.innerText : '') ||
        ''
      )
        .replace(/\s+/g, ' ')
        .slice(0, 120)
      const action =
        el.matches(
          'button,summary,input,textarea,select,a[href],area[href],[contenteditable=true],[tabindex],[onclick],[role=button],[role=link],[role=switch],[role=tab],[role=menuitem],[role=option],[role=checkbox],[role=radio],[role=slider]',
        ) || el.onclick != null
      const style = Object.fromEntries(
        [
          'fontFamily',
          'fontSize',
          'fontWeight',
          'lineHeight',
          'color',
          'backgroundColor',
          'borderRadius',
          'padding',
          'gap',
          'display',
          'boxShadow',
        ].map((k) => [k, css[k]]),
      )
      const state = [
        'aria-pressed',
        'aria-expanded',
        'aria-checked',
        'aria-selected',
        'disabled',
        'open',
      ]
        .filter((k) => el.hasAttribute(k))
        .map((k) => k + '=' + el.getAttribute(k))
      if (el === document.activeElement && el !== document.body)
        state.push('focused')
      if (el.matches(':checked')) state.push('checked')
      if (el.matches(':hover')) state.push('hover')
      result.push({
        id,
        tag,
        role: el.getAttribute('role') || '',
        label,
        action,
        rect: [l, t, width, height],
        style,
        state,
      })
    }
    if (tag === 'svg') return
    const siblings = new Map()
    for (const child of [...el.children, ...(el.shadowRoot?.children || [])]) {
      const type = child.localName,
        num = (siblings.get(type) || 0) + 1
      siblings.set(type, num)
      visit(child, id, num)
    }
  }
  visit(document.body, location.pathname, 1)
  return result
}
function catalog(frames) {
  const map = new Map()
  for (const f of frames) {
    const seen = new Set()
    assert(
      f.parts?.length,
      'Missing measured parts for ' +
        f.id +
        ' — rerun probe on a whole viewport',
    )
    for (const p of f.parts) {
      assert(
        typeof p.id === 'string' && p.id.trim() && p.tag && !seen.has(p.id),
        'Duplicate or missing element ID ' + p.id + ' in ' + f.id,
      )
      seen.add(p.id)
      const r = map.get(p.id) || {
        id: p.id,
        tag: p.tag,
        role: p.role,
        action: p.action,
        labels: new Set(),
        views: new Set(),
      }
      assert(
        r.tag === p.tag && r.role === p.role && r.action === p.action,
        'Give different elements distinct data-decision IDs: ' + p.id,
      )
      if (p.label) r.labels.add(p.label)
      r.views.add(f.id + ' @ ' + f.width)
      map.set(p.id, r)
    }
  }
  assert(map.size, 'Expected visible screen parts')
  return Array.from(map.values(), (r) => ({
    ...r,
    labels: [...r.labels],
    views: [...r.views],
  }))
}
function draft(dirs) {
  const frames = dirs.flatMap((dir) =>
    read(inside(dir, 'report.json')).states.filter((f) => !f.region),
  )
  const elements = catalog(frames)
  return {
    elements,
    decisions: elements.map(({ id }) => ({
      id,
      choice: '',
      why: '',
      phone: '',
      states: '',
      citations: [{ source: '', region: [], observed: '', inspiration: '' }],
    })),
  }
}
const text = { type: 'string', pattern: '\\S', maxLength: 4000 }
const row = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const list = (items) => ({ type: 'array', minItems: 1, items })
const note = row({
  id: text,
  choice: text,
  why: text,
  phone: text,
  states: text,
  citations: list(
    row({
      source: text,
      region: {
        type: 'array',
        items: { type: 'integer', minimum: 0 },
        minItems: 4,
        maxItems: 4,
      },
      observed: text,
      inspiration: text,
    }),
  ),
})
const valid = new (require('ajv'))().compile(list(note))
const norm = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
function exact(rows, keys) {
  const ids = new Set(rows.map((r) => r.id))
  assert(rows.length === ids.size, 'Repeated decision ID')
  for (const id of keys) assert(ids.has(id), 'Missing decision for ' + id)
  assert(
    rows.length === keys.length,
    'Remove decisions without a rendered element',
  )
}
function bounds(rect, w, h) {
  const [x, y, a, b] = rect
  return (
    rect.length === 4 &&
    rect.every(Number.isInteger) &&
    x >= 0 &&
    y >= 0 &&
    a > 0 &&
    b > 0 &&
    x + a <= w &&
    y + b <= h
  )
}
function validate(rows, elements, refs) {
  assert(
    valid(rows),
    'Supply a decision and exact citations for every element ' +
      JSON.stringify(valid.errors),
  )
  exact(
    rows,
    elements.map((e) => e.id),
  )
  const reasons = new Set()
  for (const r of rows) {
    const why = norm(r.why)
    assert(why && !reasons.has(why), 'Give an individual reason for ' + r.id)
    reasons.add(why)
    const fields = [r.choice, r.why, r.phone, r.states]
    const seen = new Set()
    for (const c of r.citations) {
      const ref = refs.get(c.source)
      assert(ref, 'Unknown or unapproved reference ' + c.source)
      assert(
        bounds(c.region, ref.width, ref.height),
        'Locate source pixels for ' + r.id + ' in ' + c.source,
      )
      const key = JSON.stringify([c.source, c.region])
      assert(!seen.has(key), 'Duplicate source citation for ' + r.id)
      seen.add(key)
      const notes = fields.concat(c.observed, c.inspiration).map(norm)
      assert(
        notes.every(Boolean) && new Set(notes).size === notes.length,
        'Separate observation, inspiration, choice and reason for ' + r.id,
      )
    }
  }
}
function schema(base, role, s) {
  if (!s?.trace) return base
  const add =
    role === 'author' || role === 'build'
      ? { decisionFile: text }
      : role === 'compare' ||
          role === 'art' ||
          (role === 'experience' && s.expand)
        ? {
            decisionReview: list(
              row({
                id: text,
                finding: text,
                verdict: { enum: ['supported', 'unsupported', 'unclear'] },
              }),
            ),
          }
        : null
  if (!add) return base
  const result = structuredClone(base)
  Object.assign(result.properties, add)
  if (role === 'build') {
    result.if ??= { properties: { blocked: { type: 'array', maxItems: 0 } } }
    result.then ??= { required: [] }
    result.then.required.push('decisionFile')
  } else result.required.push(...Object.keys(add))
  return result
}
function review(index, rows, accepted) {
  const data = read(path.join(path.dirname(index), 'decisions.json'))
  exact(
    rows,
    data.decisions.map((r) => r.id),
  )
  const seen = new Set()
  for (const r of rows) {
    const finding = norm(r.finding)
    assert(
      finding && !seen.has(finding),
      'Check each element independently: ' + r.id,
    )
    seen.add(finding)
    assert(
      !accepted || r.verdict === 'supported',
      'Unverified decision ' + r.id + ' requires revision',
    )
  }
}
function reviewTarget(s, role, id) {
  if (role === 'compare') return s.concepts[id.replace('compare-', 'author-')]
  if (role === 'art' || (role === 'experience' && s.expand))
    return s.scope === 'design' ? s.selected : s.candidate
}
function guide(s, packet, id) {
  const role = packet.role
  if (!s.trace || role === 'jury') return packet
  const guide = ' Read skills/aesthetic-studio/foundations/screen-evidence.md. '
  if (role === 'research')
    packet.instructions +=
      ' Search outside the brief in social sources. Any field or medium is eligible. Look at current colors, trends, style, materials and composition independently of subject. '
  if (role === 'kit')
    packet.instructions +=
      guide +
      ' Pre-plan each area, control and state against specific evidence. Include stable data-decision identifiers in the assignment. '
  if (role === 'author' || role === 'build') {
    packet.instructions +=
      guide +
      ' Supply decisionFile outside the product. Write the evidence in the user’s language for EVERY item in decision-draft, including each button. Capture the actual views with probe before submission. '
    if (role === 'build')
      packet.data.decisionSources = s.field.evidence || s.field.references
  }
  const target = reviewTarget(s, role, id)
  if (target) {
    packet.data.decisionIndex = target.decisionFile
    packet.instructions +=
      guide +
      ' Open decisionIndex. Return an independent decisionReview for each ID. Reject a missing, generic or unsupported explanation, including changed states and unmarked controls.'
  }
  return packet
}
function archive(s, d, src, dest, author) {
  const file = read(inside(src, d.decisionFile))
  const dir = path.join(dest, 'decisions')
  fs.mkdirSync(dir)
  const product = author ? d.editable : d.source
  const tree = files(product),
    stamp = hash(JSON.stringify(tree))
  const frames = []
  const expected = author
    ? [d.screen, d.mobile, d.secondary, ...Object.values(d.productViews || {})]
    : []
  const required = new Set(expected.map((f) => hash(fs.readFileSync(f))))
  const desktop = new Set(),
    phone = new Set()
  function frame(source, name, parts, digest) {
    const shot = png(source)
    assert(
      hash(fs.readFileSync(source)) === digest,
      'Changed decision capture ' + name,
    )
    assert(
      parts?.length &&
        parts.every(
          (p) =>
            p.label !== undefined && bounds(p.rect, shot.width, shot.height),
        ),
      'Invalid screen geometry for ' + name,
    )
    required.delete(digest)
    const target = 'screen-' + (frames.length + 1) + '.png'
    fs.copyFileSync(source, path.join(dir, target))
    frames.push({
      id: name,
      file: target,
      width: shot.width,
      height: shot.height,
      parts,
    })
  }
  if (
    author &&
    s.preview !== 'fast' &&
    !Object.keys(tree).some((f) => /\.html?$/i.test(f))
  ) {
    for (const name of ['screen', 'mobile', 'secondary']) {
      assert(
        file.boards?.[name]?.length > 1,
        'Map the areas and controls of ' + name,
      )
      frame(d[name], name, file.boards[name], hash(fs.readFileSync(d[name])))
    }
  } else {
    if (author)
      assert(
        Array.isArray(file.probes) && file.probes.length,
        'Supply the author probe directories in decisionFile.probes',
      )
    const probes = author
      ? file.probes.map((rel) => inside(src, rel))
      : d.proofs.map((p) => p.path)
    for (const proof of probes) {
      const report = read(inside(proof, 'report.json'))
      assert(
        report.kind === 'runtime' && report.passed && report.source === stamp,
        'Stale or unsuccessful decision probe',
      )
      for (const v of report.states) {
        if (v.region) continue
        assert(
          v.partsDigest === hash(JSON.stringify([v.digest, v.parts])),
          'Changed screen inventory or outdated probe',
        )
        assert(
          v.parts?.length &&
            v.parts.every((p) => p.style && typeof p.action === 'boolean'),
          'Missing computed screen evidence',
        )
        assert(
          typeof v.id === 'string' && v.id.trim() && v.parts?.length,
          'Capture each state with the current local probe',
        )
        frame(inside(proof, v.file), v.id, v.parts, v.digest)
        if (v.fullPage) (v.width < 700 ? phone : desktop).add(v.id)
      }
    }
    assert(
      desktop.size && phone.size,
      'Include a fullPage capture at both widths',
    )
    if (s.wholeProduct)
      for (const id of s.discovery.appCompleteness.realViews) {
        assert(
          desktop.has(id) && phone.has(id),
          'Capture fullPage at both widths for ' + id,
        )
        if (author)
          for (const mobile of [false, true]) {
            const f = d.productViews['view-' + id + (mobile ? '-mobile' : '')]
            const digest = hash(fs.readFileSync(f))
            assert(
              frames.some(
                (v) =>
                  v.id === id &&
                  v.width < 700 === mobile &&
                  hash(fs.readFileSync(path.join(dir, v.file))) === digest,
              ),
              'Match the actual destination probe for ' + id,
            )
          }
      }
  }
  assert(
    !required.size,
    'Use probe screenshots for all desktop, phone, secondary and destination views',
  )
  const elements = catalog(frames),
    used = new Set(
      (file.decisions || []).flatMap(
        (r) => r.citations?.map((c) => c.source) || [],
      ),
    )
  const refs = new Map()
  const sourceIds = s.wholeProduct
    ? new Set(read(inside(product, 'sources.json')).map((e) => e.id))
    : null
  for (const ref of s.field.evidence || s.field.references) {
    if (sourceIds ? !sourceIds.has(ref.id) : !used.has(ref.id)) continue
    const image = 'source-' + (refs.size + 1) + '.png'
    const { width, height } = png(ref.image)
    fs.copyFileSync(ref.image, path.join(dir, image))
    const url = ref.url || ref.source
    assert(/^https?:\/\//i.test(url), 'Missing reference URL')
    refs.set(ref.id, {
      id: ref.id,
      title: ref.title,
      url,
      image,
      width,
      height,
      credit:
        s.field.scouting?.find((r) => r.id === ref.id)?.creator ||
        ref.credit ||
        '',
      observation: ref.observation,
    })
  }
  validate(file.decisions, elements, refs)
  let rules = []
  if (s.wholeProduct) {
    const css = require('./decisions').draft(product, 'web')
    rules = css.rules
    for (const rule of rules)
      for (const id of rule.sources)
        assert(sourceIds.has(id), 'Unapproved style source ' + id)
  }
  const data = {
    frames,
    decisions: file.decisions,
    elements,
    sources: [...refs.values()],
    rules,
  }
  write(path.join(dir, 'decisions.json'), data)
  require('./screen-gallery')(dir, data)
  d.decisionFile = path.join(dir, 'index.html')
}
module.exports = {
  measure,
  catalog,
  draft,
  validate,
  schema,
  archive,
  guide,
  review,
  reviewTarget,
}
