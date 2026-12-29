// Count decisions by original product or creator, never by URL count.
const { assert, inside, png, hash, files } = require('./files')
const clean = (s) =>
  typeof s === 'string'
    ? s
        .normalize('NFKC')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim()
    : ''
const platforms = [
  [
    /^(?:[a-z]+\.)?pinterest\.(?:com|[a-z]{2}|co\.uk|com\.au)$/,
    /^\/pin\/\d+\/?$/,
    'pin',
  ],
  [/(^|\.)contra\.com$/, /^\/(?:p|community)\/[\w-]+/],
  [/(^|\.)artstation\.com$/, /^\/artwork\/[\w-]+/],
  [/(^|\.)linkedin\.com$/, /^\/posts\/[\w-]+/],
  [/(^|\.)behance\.net$/, /^\/gallery\/\d+/],
  [/(^|\.)dribbble\.com$/, /^\/shots\/\d+/],
  [/(^|\.)(?:x|twitter)\.com$/, /^\/[^/]+\/status\/\d+/],
  [/(^|\.)instagram\.com$/, /^\/(?:p|reel)\/[\w-]+/],
  [/(^|\.)are\.na$/, /^\/block\/\d+/],
  [/(^|\.)bsky\.app$/, /^\/profile\/[^/]+\/post\/[\w-]+/],
  [/(^|\.)cosmos\.so$/, /^\/e\/\d+/],
  [/(^|\.)layers\.to$/, /^\/layers\/[\w-]+/],
  [/(^|\.)savee\.it$/, /^\/i\/[\w-]+/],
  [/(^|\.)fontsinuse\.com$/, /^\/uses\/\d+/],
  [/(^|\.)godly\.website$/, /^\/website\/[\w-]+/],
  [/(^|\.)curated\.design$/, /^\/web\/[\w-]+/],
]
function origins(sources, kind, now = Date.now(), stamp) {
  const map = new Map(),
    products = new Set(),
    recent = new Set(),
    pictures = new Map(),
    posts = new Set()
  const communities = new Set()
  for (const s of sources) {
    const u = new URL(s.url),
      host = u.hostname.replace(/^www\./, '')
    const platform = platforms.find(([h]) => h.test(host))
    let key
    if (platform) {
      assert(
        ['type', 'art'].includes(s.kind) && platform[1].test(u.pathname),
        'Supply a direct social post as art or type: ' + s.id,
      )
      const hit = s.observation.match(
        /^([^|]+)\|\s*(\d{4}-\d\d-\d\d|archive)\s*\|\s*(.+)/,
      )
      assert(
        hit && clean(hit[1]) && clean(hit[3]),
        'Credit creator | publication date or archive | observation: ' + s.id,
      )
      key = 'artist:' + clean(hit[1])
      const post =
        String(platform[0]) +
        u.pathname.match(platform[1])[0].replace(/\/$/, '')
      assert(!posts.has(post), 'Repeated social post: ' + s.id)
      posts.add(post)
      communities.add(platform)
      if (hit[2] !== 'archive') {
        const date = Date.parse(hit[2])
        assert(
          date <= now && new Date(date).toISOString().slice(0, 10) === hit[2],
          'Invalid publication date: ' + s.id,
        )
        if (now - date <= 365 * 86400000) recent.add(key)
      }
    } else if (s.kind === kind) {
      key = 'product:' + host
      if (
        kind === 'game' &&
        /^(store\.steampowered\.com|gameuidatabase\.com|interfaceingame\.com)$/.test(
          host,
        )
      )
        key += ':' + (u.searchParams.get('id') || u.pathname.split('/')[2])
      products.add(key)
    } else if (/^(material|specimen|control|detail)\s*\|/i.test(s.observation))
      continue
    else key = 'studio:' + host
    if (stamp) {
      const image = stamp(s)
      assert(
        !pictures.has(image) || pictures.get(image) === key,
        'Inspect independent frames and independent evidence captures for different origins',
      )
      pictures.set(image, key)
    }
    map.set(s.id, key)
  }
  assert(products.size >= 2, 'Use at least two independent product references')
  assert(communities.size >= 2, 'Include two independent social platforms, e.g. Pinterest and Fonts In Use')
  assert(
    recent.size >= 2,
    'Verify recent work by two independent creators within 365 days',
  )
  return map
}
function plan(map, order) {
  const counts = new Map([...map.values()].map((k) => [k, new Set()]))
  const axes = new Map(),
    changes = new Set(),
    roles = new Set()
  assert(
    Array.isArray(order.transfers),
    'Plan equal reference transfers before drawing',
  )
  for (const t of order.transfers) {
    const key = map.get(t?.source),
      c = order.components.find((c) => c.id === t?.component)
    assert(
      key && c?.sources.includes(t.source),
      'Link each transfer to a registered component and source',
    )
    const group = counts.get(key)
    assert(!group.has(c.id), 'Count one example per origin and component')
    group.add(c.id)
    const change = clean(t.change)
    assert(
      clean(t.take) &&
        clean(t.leave) &&
        change &&
        change !== clean(t.take) &&
        change !== clean(t.leave) &&
        !changes.has(change),
      'Describe distinct transformations, not copies',
    )
    changes.add(change)
    if (!axes.has(c.id)) axes.set(c.id, new Set())
    const social = key.startsWith('artist:')
    if (social || key.startsWith('product:'))
      axes.get(c.id).add(social ? 'social' : 'product')
    if (social) roles.add(c.id)
  }
  const vals = [...counts.values()]
  if (order.aestheticLead) {
    assert(
      map.has(order.aestheticLead),
      'Declare a registered source ID for order.aestheticLead',
    )
    assert(
      vals.every((g) => g.size >= 1),
      'Each registered product and creator origin must contribute at least one clear transfer (without forcing clashing equal-weight visual mixing)',
    )
    assert(
      roles.has('type') || roles.has('color') || roles.has('form'),
      'Ground typography, color or form in contemporary visual evidence',
    )
  } else {
    const n = vals[0].size
    assert(
      n >= 2 && vals.every((g) => g.size === n),
      'Assign exactly equal contributions to each product and creator, at least two each',
    )
    assert(
      roles.has('type') &&
        roles.has('color') &&
        ['form', 'mark', 'technique'].some((x) => roles.has(x)),
      'Ground typography, color and visual language in social examples',
    )
    assert(
      [...axes.values()].filter((g) => g.size === 2).length >= 2,
      'Mix product and social evidence in two components',
    )
  }
  for (const c of order.components)
    assert(
      axes.get(c.id)?.size || order.transfers.some((t) => t.component === c.id),
      'Missing transfer for component: ' + c.id,
    )
  return Object.fromEntries([...counts].map(([key, set]) => [key, [...set]]))
}
function applied(order, record, dir, captures) {
  const used = new Set(record.rules.flatMap((r) => r.sources))
  for (const t of order.transfers)
    assert(used.has(t.source), 'Unused transfer: ' + t.source)
  for (const f of Object.keys(files(dir)))
    if (/\.png$/i.test(f))
      assert(
        !captures.has(hash(png(inside(dir, f)).data)),
        'Do not ship reference captures as artwork: ' + f,
      )
}
module.exports = { origins, plan, applied, platforms }
