// A broad search has different semantics from a small, binding commission.
const fs = require('node:fs')
const path = require('node:path')
const { assert, inside, write, hash, png } = require('./files')
const { platforms } = require('./balance')
const text = { type: 'string', pattern: '\\S', maxLength: 4000 }
const fields = [
  'id',
  'title',
  'url',
  'image',
  'sector',
  'creator',
  'date',
  'observation',
  'transfer',
  'avoid',
  'category',
]
const schema = {
  type: 'array',
  minItems: 20,
  items: {
    type: 'object',
    additionalProperties: false,
    required: fields,
    properties: {
      ...Object.fromEntries(fields.map((k) => [k, text])),
      id: { ...text, pattern: '^[a-zA-Z0-9_-]+$' },
      category: { enum: ['direct', 'adjacent', 'social'] },
      date: { ...text, pattern: '^(archive|[0-9]{4}-[0-9]{2}-[0-9]{2})$' },
    },
  },
}
const valid = new (require('ajv'))().compile(schema)
const norm = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
function social(url) {
  const u = new URL(url)
  return platforms.find(
    ([host, post]) => host.test(u.hostname) && post.test(u.pathname),
  )
}
function domain(host) {
  const parts = host.replace(/\.$/, '').split('.')
  const shared =
    /\.(co\.uk|com\.au|com\.br|co\.nz|co\.jp|co\.in|github\.io|webflow\.io|framer\.website|tilda\.ws)$/
  return parts.slice(shared.test(host) ? -3 : -2).join('.')
}
const UTILITARIAN_DOC_HOSTS = [
  /(^|\.)gov\.uk$/i,
  /(^|\.)designsystem\.digital\.gov$/i,
  /(^|\.)clipboardjs\.com$/i,
  /(^|\.)developer\.mozilla\.org$/i,
  /(^|\.)w3\.org$/i,
  /(^|\.)doc\.wikimedia\.org$/i,
]
function check(rows, root, leads = [], evidence = []) {
  assert(
    valid(rows),
    'Supply at least 20 inspected references with complete scouting records ' +
      JSON.stringify(valid.errors),
  )
  const counts = { direct: 0, adjacent: 0, social: 0 }
  const topics = new Set(),
    networks = new Set(),
    recent = new Set()
  const seen = new Set()
  const once = (key, value) => {
    const token = key + ':' + value
    assert(
      value && !seen.has(token),
      'Repeated or missing ' + key + ' in scouting: ' + value,
    )
    seen.add(token)
  }
  for (const r of rows) {
    const u = new URL(r.url),
      host = u.hostname.replace(/^www\./, '')
    assert(
      /^https?:$/.test(u.protocol) && !u.username && !u.password,
      'Use a public work URL',
    )
    assert(
      !UTILITARIAN_DOC_HOSTS.some((re) => re.test(host)),
      'Do not use utilitarian government portals or developer docs (' +
        host +
        ') as visual scouting references (' +
        r.id +
        '). Accessibility and keyboard mechanics are enforced automatically by `studio-check`; keep visual scouting dedicated to contemporary crafted products and designers.',
    )
    const network = social(r.url)
    once('id', r.id)
    once('observation', norm(r.observation))
    once('transfer', norm(r.transfer))
    once('url', host + u.pathname.replace(/\/+$/, ''))
    if (r.date !== 'archive') {
      const date = Date.parse(r.date)
      assert(
        date <= Date.now() &&
          new Date(date).toISOString().slice(0, 10) === r.date,
        'Invalid date for ' + r.id,
      )
      if (network && Date.now() - date <= 365 * 86400000)
        recent.add(norm(r.creator))
    }
    if (r.category === 'social') {
      assert(
        network,
        'Use a direct creator post, not a feed or profile: ' + r.id,
      )
      const [platform, pattern] = network
      networks.add(platform)
      const match = u.pathname.match(pattern)[0].replace(/\/$/, '')
      once(
        'post',
        String(platform) +
          (/^(x|twitter)\.com$/.test(host) ? match.split('/').pop() : match),
      )
      once('author', norm(r.creator))
    } else {
      assert(
        !platforms.some(([h]) => h.test(host)),
        'Social posts cannot count as live websites',
      )
      once('site', domain(host))
      if (r.category === 'adjacent') topics.add(norm(r.sector))
    }
    const frame = png(inside(root, r.image))
    assert(
      Math.min(frame.width, frame.height) >= 240,
      'Save a readable full frame for ' + r.id,
    )
    once('frame', hash(frame.data))
    counts[r.category]++
  }
  assert(counts.direct >= 4, 'Inspect at least four sites in the actual field')
  assert(
    counts.adjacent >= 6 && topics.size >= 2,
    'Inspect at least six adjacent sites across two or more fields',
  )
  assert(
    counts.social >= 8 && networks.size >= 3,
    'Inspect at least eight independent creators on three or more platforms',
  )
  assert(
    recent.size >= 2,
    'Verify two recent social works within the last year',
  )
  const byId = new Map(rows.map((r) => [r.id, r]))
  const matches = (e) =>
    byId.get(e.id)?.url === (e.url || e.source) && byId.has(e.id)
  if (leads.length) {
    assert(
      leads.every((e) => matches(e) && byId.get(e.id).category !== 'social'),
      'Choose live leads from the inspected scouting records',
    )
    assert(
      leads.some((e) => byId.get(e.id).category === 'adjacent'),
      'Include an adjacent field in the visual shortlist',
    )
  }
  if (evidence.length) {
    const linked = evidence.filter(
      (e) => matches(e) && byId.get(e.id).category === 'social',
    )
    assert(
      new Set(linked.map((e) => e.id)).size >= 2,
      'Bring at least two scouted social works into the working evidence',
    )
    for (const e of linked)
      assert(
        norm(e.observation.split('|')[0]) === norm(byId.get(e.id).creator),
        'Credit the same creator in evidence and scouting',
      )
  }
  return {
    total: rows.length,
    ...counts,
    adjacentFields: topics.size,
    platforms: networks.size,
    recentCreators: recent.size,
  }
}
function save(rows, src, dir, stats) {
  fs.mkdirSync(dir, { recursive: true })
  const local = rows.map((r, i) => {
    const image = 'work-' + (i + 1) + '.png'
    fs.copyFileSync(
      inside(src, r.image),
      path.join(dir, image),
      fs.constants.COPYFILE_EXCL,
    )
    return { ...r, image }
  })
  write(path.join(dir, 'scouting.json'), local)
  write(path.join(dir, 'counts.json'), stats)
  gallery(local, dir)
  return local
}
const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
function gallery(
  rows,
  dir,
  {
    title = 'Reference study',
    intro = 'Open a frame at full size or follow the source link.',
    ru = false,
  } = {},
) {
  const labels = ru
    ? ['Все работы', 'По теме', 'Смежные сферы', 'Соцсети']
    : ['All works', 'Direct', 'Adjacent fields', 'Social']
  const tabs = ['all', 'direct', 'adjacent', 'social']
    .map(
      (key, i) =>
        `<button data-key="${key}" aria-pressed="${!i}">${labels[i]} &nbsp;${rows.filter((r) => !i || r.category === key).length}</button>`,
    )
    .join('')
  const items = rows
    .map(
      (r) =>
        `<article data-group="${r.category}"><a href="${r.image}" target="_blank" rel="noopener"><img src="${r.image}" loading="lazy" alt="${escape(r.title)}"></a><small>${escape(r.sector)} / ${escape(new URL(r.url).hostname.replace(/^www\./, ''))}</small><h2><a href="${escape(r.url)}" target="_blank" rel="noopener">${escape(r.title)}</a></h2>${r.category === 'social' ? '<p>' + escape(r.creator) + (r.date === 'archive' ? '' : ' · ' + escape(r.date)) + '</p>' : ''}<p>${escape(r.observation)}</p><p><b>${ru ? 'Для проекта' : 'Application'}</b>  ${escape(r.transfer)}</p><p><b>${ru ? 'Ограничение' : 'Limit'}</b>  ${escape(r.avoid)}</p></article>`,
    )
    .join('')
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    `<!doctype html><html lang="${ru ? 'ru' : 'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title>
 <style>*{box-sizing:border-box}body{max-width:1700px;margin:auto;padding:3vw 4%;background:#faf9f5;color:#18241f;font:16px/1.45 system-ui,sans-serif}h1{font:normal clamp(38px,5.6vw,88px)/1.07 Georgia,serif;letter-spacing:-.04em;margin:28px 0 16px}body>p{max-width:790px;font-size:18px}nav{background:#faf9f5;display:flex;gap:6px 26px;flex-wrap:wrap;border-bottom:1px solid #18241f;margin:24px 0 30px}button{background:none;border:0;padding:14px 0;font:inherit;color:#575c57;cursor:pointer}button[aria-pressed=true]{box-shadow:inset 0 -3px;color:#143f2c;font-weight:650}main{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:46px 2vw}img{width:100%;aspect-ratio:1.6;display:block;object-fit:contain;background:#ebe9e2;margin-bottom:16px;cursor:pointer}h2{font-size:24px;line-height:1.14;letter-spacing:-.03em;margin:5px 0 12px}a{color:inherit;text-decoration:none}a:hover{color:#254974;background:#edf2f6}small{color:#596459}p{margin:9px 0}article{overflow-wrap:anywhere}@media(max-width:1024px){main{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:640px){main{grid-template-columns:1fr}nav{gap:0 16px;font-size:15px}body{padding:4% 5%}}</style>
 <h1>${escape(title)}</h1><p>${escape(intro)}</p><nav>${tabs}</nav><main>${items}</main>
 <script>const buttons=document.querySelectorAll('button');buttons.forEach(b=>b.onclick=()=>{buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));document.querySelectorAll('article').forEach(el=>el.hidden=b.dataset.key!=='all'&&el.dataset.group!==b.dataset.key)})</script></html>`,
  )
}
function archive(s, d, src, dest) {
  const leads = d.portfolio?.sources || []
  s.scoutCounts = check(d.scouting, src, leads, d.evidence || [])
  if (leads.length || d.references) {
    const used = d.investigations
      .slice(0, s.directions)
      .map((i) => i.leadSourceId || i.sourceIds?.[0])
    assert(
      used.length >= 2 && used[0] !== used[1],
      'Assign different leads to the first two directions',
    )
    if (!leads.length) {
      const selected = new Set(
        d.references
          .filter((e) =>
            d.scouting.some((r) => r.id === e.id && r.url === e.source),
          )
          .map((e) => e.id),
      )
      assert(
        used.every((id) => selected.has(id)),
        'Use inspected references for the investigations',
      )
      assert(
        d.scouting.filter((r) => r.category === 'social' && selected.has(r.id))
          .length >= 2,
        'Include two creator works in the shortlist',
      )
    }
    assert(
      d.scouting.some((r) => r.category === 'adjacent' && used.includes(r.id)),
      'Give an adjacent visual lead to at least one direction',
    )
  }
  const dir = path.join(dest, 'portfolio', 'scouting')
  d.scouting = save(d.scouting, src, dir, s.scoutCounts).map((r) => ({
    ...r,
    image: path.join(dir, r.image),
  }))
}

// These are two whole-frame tests in addition to the controls and type tests.
// Inspectors freeze both against the primary visual source before assembly.
const axes = ['opening-desktop', 'opening-phone']
function composition(order, lead, field) {
  assert(
    order.aestheticLead === lead,
    'Keep the investigated lead or reopen research',
  )
  const creators = new Set(
    field.scouting.filter((r) => r.category === 'social').map((r) => r.id),
  )
  const checks = new Set()
  let art = false
  for (const axis of axes) {
    const item = order.components.find((c) => c.id === axis)
    const transfers = order.transfers?.filter((t) => t.component === axis) || []
    assert(
      item?.sources.includes(lead) && transfers.some((t) => t.source === lead),
      'Plan an opening against the visual lead for ' + axis,
    )
    assert(
      !checks.has(norm(item.check)),
      'Differentiate the phone reading test from desktop',
    )
    checks.add(norm(item.check))
    art ||= transfers.some(
      (t) => creators.has(t.source) && item.sources.includes(t.source),
    )
  }
  assert(
    art,
    'Translate a shortlisted creator work into the opening composition',
  )
  const study = order.openingStudy
  const fields = [
    'conventional',
    'alternative',
    'tradeoff',
    'visualRelationship',
    'phonePriority',
  ]
  assert(
    fields.every((k) => typeof study?.[k] === 'string' && norm(study[k])) &&
      new Set(fields.map((k) => norm(study[k]))).size === fields.length,
    'Compare a conventional and a distinct composition with the same content in openingStudy',
  )
}
function benchmark(order, report) {
  if (!order.openingStudy) return
  for (const axis of axes)
    assert(
      report.rows.find((r) => r.axis === axis)?.source === order.aestheticLead,
      'Review the whole opening against the chosen lead on ' + axis,
    )
}
function contrasts(labels, rows) {
  const pairs = new Map()
  for (const [i, a] of labels.entries())
    for (const b of labels.slice(i + 1))
      pairs.set([a, b].sort().join('/'), true)
  const collisions = []
  for (const { a, b, desktop, phone, verdict } of rows) {
    assert(
      pairs.delete([a, b].sort().join('/')),
      'Unexpected or repeated visual pair',
    )
    assert(norm(desktop) !== norm(phone), 'Inspect both widths independently')
    if (verdict !== 'distinct')
      collisions.push({ a, b, critique: desktop + ' / ' + phone })
  }
  assert(!pairs.size, 'Compare every pair of opening frames')
  return collisions
}
module.exports = {
  schema,
  check,
  save,
  gallery,
  archive,
  composition,
  benchmark,
  contrasts,
}
