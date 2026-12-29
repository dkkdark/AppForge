// Read authored declarations, never run a submitted script or fetch a URL.
const fs = require('node:fs')
const path = require('node:path')
const { assert, inside, read, hash } = require('./files')
const postcss = require('postcss')
const { parse } = require('parse5')

function annotation(comment) {
  const match = /^@ref\s+([^|]+)\|\s*([\s\S]+)$/.exec(comment?.trim() || '')
  return (
    match && {
      sources: match[1].split(',').map((s) => s.trim()),
      reason: match[2].trim(),
    }
  )
}

function collect(css, file, result, inline) {
  const root = postcss.parse(css, { from: file })
  root.walkAtRules('import', () => {
    throw Error(
      'Audit the compiled local stylesheet instead of @import in ' + file,
    )
  })
  root.walkDecls((d) => {
    const rule = d.parent
    const selectors = []
    for (let n = rule; n && n !== root; n = n.parent)
      selectors.unshift(n.selector || '@' + n.name + ' ' + n.params)
    const base = [file, ...selectors, d.prop].join(' / ')
    let key = base
    for (let i = 2; Object.hasOwn(result.inventory, key); i++)
      key = base + ' #' + i
    const value = d.value + (d.important ? ' !important' : '')
    result.inventory[key] = value
    const prev = rule.prev?.()
    const link = annotation(
      inline || (prev?.type === 'comment' ? prev.text : null),
    )
    if (!link) return // uncovered properties remain visible to the validator
    let row = result.rules.at(-1)
    if (
      !row ||
      row.reason !== link.reason ||
      JSON.stringify(row.sources) !== JSON.stringify(link.sources)
    ) {
      row = { keys: [], values: [], ...link }
      result.rules.push(row)
    }
    row.keys.push(key)
    row.values.push(value)
  })
}

function paths(dir, prefix = '') {
  const out = []
  for (const name of fs.readdirSync(path.join(dir, prefix)).sort()) {
    if (
      ['.godot', '.git', 'node_modules', '.DS_Store', '__pycache__'].includes(
        name,
      )
    )
      continue
    const rel = path.join(prefix, name)
    const file = inside(dir, rel)
    if (fs.statSync(file).isDirectory()) out.push(...paths(dir, rel))
    else if (
      /\.(css|html?|jsx?|mjs|tsx?|svg|gd|tscn|tres|godot|gdshader|cs|blend|glb|ttf|woff2?|otf|webp|png|jpe?g)$/i.test(
        name,
      )
    )
      out.push(rel)
  }
  return out
}
function web(dir, entries, sources) {
  const result = { kind: 'web', sources, inventory: {}, rules: [] }
  for (const key of entries) {
    if (!/\.(css|html?)$/i.test(key)) continue
    const text = fs.readFileSync(inside(dir, key), 'utf8')
    if (/\.css$/i.test(key)) {
      collect(text, key, result)
      continue
    }
    let id = 0
    function visit(node) {
      const attrs = Object.fromEntries(
        (node.attrs || []).map((a) => [a.name, a.value]),
      )
      if (node.tagName === 'style')
        collect(
          node.childNodes.map((n) => n.value).join(''),
          key + ' style ' + ++id,
          result,
        )
      if (attrs.style)
        collect(
          'x{' + attrs.style + '}',
          key + ' inline ' + ++id,
          result,
          attrs['data-ref'],
        )
      for (const child of node.childNodes || []) visit(child)
      if (node.content) visit(node.content)
    }
    visit(parse(text))
  }
  if (fs.existsSync(path.join(dir, 'dynamic.json'))) {
    const extra = read(inside(dir, 'dynamic.json'))
    for (const [key, value] of Object.entries(extra.inventory)) {
      assert(key.startsWith('runtime/'), 'Use runtime/ for manual entries')
      assert(!Object.hasOwn(result.inventory, key), 'Duplicate decision ' + key)
      result.inventory[key] = value
    }
    result.rules.push(...extra.rules)
  }
  return result
}
function draft(dir, kind) {
  const entries = paths(dir)
  assert(['web', 'game'].includes(kind), 'Choose web or game')
  const result =
    kind === 'web'
      ? web(dir, entries, read(inside(dir, 'sources.json')))
      : read(inside(dir, 'decisions.json'))
  assert(result.kind === kind, 'Different reference branch')
  result.files = Object.fromEntries(
    entries.map((key) => [key, hash(fs.readFileSync(inside(dir, key)))]),
  )
  return result
}
function check(dir, kind, expected = []) {
  const saved = read(inside(dir, 'references.json'))
  const current = draft(dir, kind)
  const { audit } = require('./reference-audit')
  const issues = new Set([
    ...audit(saved).issues,
    ...audit(current).issues,
    ...audit({ ...saved, inventory: current.inventory }).issues,
  ])
  if (!issues.size && kind === 'web') requireInks(current, issues)
  const same = (a, b) => require('node:util').isDeepStrictEqual(a, b)
  for (const key of ['kind', 'sources', 'inventory', 'rules'])
    if (!same(saved[key], current[key])) issues.add('Reinspect changed ' + key)
  for (const key of new Set([
    ...Object.keys(saved.files || {}),
    ...Object.keys(current.files),
  ]))
    if (saved.files?.[key] !== current.files[key])
      issues.add('Changed design file ' + key)
  if (!Object.keys(current.files).length) issues.add('No authored files')
  const used = new Set(
    (Array.isArray(saved.rules) ? saved.rules : []).flatMap((r) => r?.sources),
  )
  for (const s of expected)
    if (
      !Array.isArray(saved.sources) ||
      !saved.sources.some((row) => row?.url === s.url && used.has(row.id))
    )
      issues.add('No applied decision from ' + s.id)
  return {
    passed: !issues.size,
    issues: [...issues],
    kind,
    decisions: Object.keys(current.inventory || {}).length,
  }
}
function requirePass(dir, kind, expected) {
  const result = check(dir, kind, expected)
  assert(
    result.passed,
    'Reference review required: ' + result.issues.slice(0, 8).join(', '),
  )
  return result
}
module.exports = { draft, check, requirePass, collect }

function requireInks(current, report) {
  const issues = report ?? new Set()
  // Check literal CSS inks against the cited source notes or a recorded
  // adaptation. URLs, text, non-hex formats and semantic fit need visual review.
  const notes = new Map(current.sources.map((s) => [s.id, s.observation]))
  for (const r of current.rules) {
    const evidence = [r.reason, ...r.sources.map((id) => notes.get(id))]
      .join(' ')
      .toLowerCase()
    for (const [i, value] of r.values.entries()) {
      const paint = value.replace(/url\([^)]*\)|"[^"]*"|'[^']*'/gi, '')
      for (const color of paint.match(
        /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{4}|[\da-f]{3})\b/gi,
      ) || [])
        if (!new RegExp(color + '\\b', 'i').test(evidence))
          issues.add('Locate or explain ' + color + ' in ' + r.keys[i])
    }
  }
  if (!report) assert(!issues.size, [...issues].join(', '))
}
module.exports.requireInks = requireInks
