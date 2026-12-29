// Enforce reference-grounded direction, anti-slop pre-commitment, concrete
// author assembly examples, kit-only CSS classes, and game-feel depth.
const fs = require('node:fs')
const postcss = require('postcss')
const { parse } = require('parse5')
const { assert, inside } = require('./files')

const text = (v) => typeof v === 'string' && v.trim()
const norm = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase()

function validatePremise(premise) {
  assert(
    premise && typeof premise === 'object',
    'Record anti-slop premise (categoryDefault, restrainedDefault, departure, surfaceArchetype, axes) in order.json',
  )
  for (const field of [
    'categoryDefault',
    'restrainedDefault',
    'departure',
    'surfaceArchetype',
  ])
    assert(text(premise[field]), 'Missing premise.' + field)
  assert(
    norm(premise.categoryDefault) !== norm(premise.restrainedDefault),
    'Distinguish categoryDefault from restrainedDefault',
  )
  assert(
    norm(premise.departure) !== norm(premise.categoryDefault) &&
      norm(premise.departure) !== norm(premise.restrainedDefault),
    'Departure must structurally break from both defaults',
  )
  const axes = premise.axes
  assert(
    axes && typeof axes === 'object',
    'Specify structural axes (atmosphere, navigation, entryDominance, typeVoice)',
  )
  const keys = ['atmosphere', 'navigation', 'entryDominance', 'typeVoice']
  const vals = new Set()
  for (const k of keys) {
    assert(text(axes[k]), 'Missing premise.axes.' + k)
    const v = norm(axes[k])
    assert(!vals.has(v), 'Give each structural axis a distinct decision: ' + k)
    vals.add(v)
  }
}

function validateExamples(examples, sources, prompt) {
  assert(
    Array.isArray(examples) && examples.length >= 2,
    'Provide at least two concrete assembly examples in order.examples',
  )
  const links = new Set(sources.map((s) => s.id))
  const ids = new Set()
  const patterns = new Set()
  for (const ex of examples) {
    assert(
      text(ex?.id) && !ids.has(ex.id),
      'Duplicate or missing example id in order.examples',
    )
    ids.add(ex.id)
    assert(
      Array.isArray(ex.sources) &&
        ex.sources.length &&
        ex.sources.every((id) => links.has(id)),
      'Cite registered source IDs in example: ' + ex.id,
    )
    assert(
      text(ex.do) && text(ex.avoid),
      'Include concrete do and avoid instructions in example: ' + ex.id,
    )
    assert(
      norm(ex.do) !== norm(ex.avoid),
      'Example do and avoid must differ: ' + ex.id,
    )
    const p = norm(ex.do)
    assert(!patterns.has(p), 'Distinct concrete examples required: ' + ex.id)
    patterns.add(p)
  }
  assert(text(prompt), 'Write the author assignment')
  const cited = [...links].filter((id) => {
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(?:\\[|\\b)${escaped}(?:\\]|\\b)`).test(prompt)
  })
  assert(
    cited.length >= Math.min(2, links.size),
    'Ground prompt.md in at least two registered reference IDs',
  )
  const hasExample =
    /```[\s\S]+?```|<[a-z][a-z0-9-]*\b[^>]*>|(?:example|blueprint|pattern|пример|образец)\s*:/i.test(
      prompt,
    )
  assert(
    hasExample,
    'Include concrete assembly examples (markup/structure/API) in prompt.md so the author never guesses design',
  )
  const hasGuard =
    /\b(?:do not|don't|never|forbid\w*|must not|escalat\w*|return\s+(?:any\s+)?gap)\b|(?:не\s+(?:добавляй|меняй|придумывай|используй)|запрещ|возвращай\s+пробел)/i.test(
      prompt,
    )
  assert(
    hasGuard,
    'State explicit forbidden substitutions and gap escalation rules in prompt.md',
  )
}

function validateGameSpec(spec) {
  assert(
    spec && typeof spec === 'object',
    'Specify order.gameSpec (coreChoice, feelLoop, diegeticWorld, assetVariety, antiTriviality) for games',
  )
  for (const field of [
    'coreChoice',
    'diegeticWorld',
    'assetVariety',
    'antiTriviality',
  ])
    assert(text(spec[field]), 'Missing gameSpec.' + field)
  const feel = spec.feelLoop
  assert(
    feel && typeof feel === 'object',
    'Specify gameSpec.feelLoop (input, anticipation, motion, contact, audio, settle)',
  )
  for (const k of [
    'input',
    'anticipation',
    'motion',
    'contact',
    'audio',
    'settle',
  ])
    assert(text(feel[k]), 'Missing gameSpec.feelLoop.' + k)
}

const WEB_ELEMENT_SLOTS = [
  'buttons',
  'inputs',
  'headings',
  'captions',
  'surfaces',
  'navigation',
]
const GAME_ELEMENT_SLOTS = [
  'hudControls',
  'hudType',
  'playfield',
  'actors',
  'feedback',
]

function validateElementRefs(kind, elementRefs, sources) {
  const slots = kind === 'game' ? GAME_ELEMENT_SLOTS : WEB_ELEMENT_SLOTS
  assert(
    elementRefs && typeof elementRefs === 'object',
    'Map every UI/visual element family in order.elementRefs (' +
      slots.join(', ') +
      ') so agents never invent their own styles',
  )
  const byId = new Map(sources.map((s) => [s.id, s]))
  const anatomies = new Set()
  for (const slot of slots) {
    const entry = elementRefs[slot]
    assert(
      entry && typeof entry === 'object',
      'Missing element reference mapping in order.elementRefs.' + slot,
    )
    assert(
      Array.isArray(entry.sources) && entry.sources.length > 0,
      'Cite at least one reference source for elementRefs.' + slot,
    )
    for (const id of entry.sources) {
      const src = byId.get(id)
      assert(src, 'Unknown source in elementRefs.' + slot + ': ' + id)
      if (Array.isArray(src.covers)) {
        assert(
          src.covers.includes(slot),
          'Source ' +
            id +
            ' does not cover ' +
            slot +
            ' (covers: ' +
            src.covers.join(', ') +
            '). Gather a dedicated reference that visibly shows ' +
            slot +
            '.',
        )
      }
    }
    assert(
      text(entry.anatomy),
      'Describe concrete reference anatomy (geometry, radius, border/fill, states) for elementRefs.' +
        slot,
    )
    const a = norm(entry.anatomy)
    assert(
      !anatomies.has(a),
      'Give a distinct reference anatomy per element family: ' + slot,
    )
    anatomies.add(a)
    assert(
      Array.isArray(entry.selectors) &&
        entry.selectors.length > 0 &&
        entry.selectors.every(text),
      'List exact kit selectors/modules implementing elementRefs.' + slot,
    )
  }
}

function validateKitControls(dir, manifest) {
  for (const name of Object.keys(manifest)) {
    if (!/\.css$/i.test(name)) continue
    const css = fs.readFileSync(inside(dir, name), 'utf8')
    const root = postcss.parse(css, { from: name })
    let globalSelectReset = false
    const perClass = new Map()
    root.walkRules((rule) => {
      if (/::/.test(rule.selector)) return
      let hasNone = false
      let hasUnderline = false
      let transparentBg = false
      let borderNone = false
      rule.walkDecls((d) => {
        const prop = d.prop.toLowerCase()
        const val = d.value.trim().toLowerCase()
        if (
          /^(?:-webkit-|-moz-)?appearance$/.test(prop) &&
          val === 'none'
        )
          hasNone = true
        if (
          /^text-decoration(?:-line)?$/.test(prop) &&
          /\bunderline\b/.test(val)
        )
          hasUnderline = true
        if (
          /^background(?:-color)?$/.test(prop) &&
          /^(?:transparent|none)$/.test(val)
        )
          transparentBg = true
        if (/^border$/.test(prop) && /^(?:0|none)$/.test(val))
          borderNone = true
      })
      for (const part of rule.selector.split(',').map((s) => s.trim())) {
        if (/^button$/i.test(part) && hasUnderline && transparentBg && borderNone) {
          assert(
            false,
            'Raw-HTML control degradation in ' +
              name +
              ': do not strip bare `button` elements into transparent underlined text links (`background: transparent; border: none; text-decoration: underline`). Style interactive buttons with intentional surface, border, or tactile craft from contemporary UI references.',
          )
        }
        if (/^select$/i.test(part) && hasNone) globalSelectReset = true
        const match = part.match(/\.([a-zA-Z0-9_-]*select)(?=$|[\s.:#\[>+~])/i)
        if (match) {
          const cls = '.' + match[1]
          perClass.set(cls, perClass.get(cls) || hasNone)
        } else if (/(?:^|[\s>+~])select(?=$|[\s.:#\[>+~])/i.test(part)) {
          perClass.set(part, perClass.get(part) || hasNone)
        }
      }
    })
    if (!globalSelectReset) {
      for (const [sel, ok] of perClass.entries()) {
        assert(
          ok,
          'Native <select> leak on ' +
            sel +
            ' in ' +
            name +
            ': explicitly set appearance: none (and custom indicator/radius) instead of shipping default OS dropdown styling',
        )
      }
    }
  }
}

const HEX_RE = /^#(?:[\da-f]{3}|[\da-f]{6})$/i

function parseHexRgb(hex) {
  let h = hex.slice(1).toLowerCase()
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ]
}

function isChromatic(hex) {
  const [r, g, b] = parseHexRgb(hex)
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b)
  const sat = max === 0 ? 0 : (max - min) / max
  return max - min >= 28 && sat >= 0.16
}

function hueBucket(hex) {
  const [r, g, b] = parseHexRgb(hex).map((v) => v / 255)
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min
  if (d === 0) return -1
  let h =
    max === r
      ? ((g - b) / d) % 6
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4
  h = Math.round(h * 60)
  if (h < 0) h += 360
  return Math.floor(h / 45)
}

// Only new whole-site commissions require a measured system. Keep earlier
// receipts readable and allow isolated component studies with fewer roles.
function validateMeasuredSystem(order, sources) {
  assert(
    order.strictClasses !== false,
    'Use the approved CSS classes for a new web commission',
  )
  const lead = sources.find((s) => s.id === order.aestheticLead)
  for (const ref of sources) {
    assert(
      Array.isArray(ref.covers) && ref.covers.length,
      'Declare visible element families in covers for ' + ref.id,
    )
  }
  assert(lead?.kind === 'web', 'Choose a live web product as aestheticLead')
  assert(
    order.transfers?.some((t) => t.source === lead.id),
    'Missing transfer from aestheticLead',
  )
  assert(order.paletteBudget, 'Supply paletteBudget for the new web direction')
  const mt = order.measuredTokens
  assert(mt?.source === lead.id, 'Set measuredTokens.source to aestheticLead')
  validateCohesion('web', order, sources)
  for (const [field, max] of Object.entries({
    displayFontSize: 1,
    bodyFontSize: 1,
    buttonHeight: 1,
    buttonPadding: 4,
    buttonRadius: 4,
    sectionGap: 2,
  })) {
    const row = mt.provenance?.[field]
    const ref = sources.find((s) => s.id === row?.source)
    assert(
      ref &&
        (ref.kind === 'web' || /^(control|detail)\s*\|/i.test(ref.observation)),
      'Identify a product or UI measurement source for ' + field,
    )
    const slot = field.startsWith('button')
      ? 'buttons'
      : field === 'displayFontSize'
        ? 'headings'
        : null
    if (slot)
      assert(
        ref.covers.includes(slot),
        'Missing visible ' + slot + ' for ' + field,
      )
    assert(
      text(row.locator) && text(row.reason),
      'Locate and explain the adaptation for ' + field,
    )
    for (const value of [mt[field], row.applied]) {
      const parts = text(value) && value.trim().split(/\s+/)
      assert(
        parts &&
          parts.length <= max &&
          parts.every(
            (part) =>
              /^(?:0|(?:\d+\.?\d*|\.\d+)px)$/.test(part) &&
              (max > 1 || parseFloat(part) > 0),
          ),
        'Record original and applied computed CSS pixel values for ' + field,
      )
    }
  }
}

function validateCohesion(kind, order, sources) {
  if (kind !== 'web') return
  const links = new Set(sources.map((s) => s.id))
  if (order.aestheticLead !== undefined) {
    assert(
      text(order.aestheticLead) && links.has(order.aestheticLead),
      'order.aestheticLead must name one registered primary visual reference ID',
    )
  }
  const pb = order.paletteBudget
  if (pb !== undefined) {
    assert(
      pb && typeof pb === 'object',
      'Specify order.paletteBudget (ground, surface, ink, inkMuted, accent, source)',
    )
    assert(
      text(pb.source) && links.has(pb.source),
      'paletteBudget.source must name one registered visual reference ID',
    )
    for (const k of ['ground', 'surface', 'ink', 'inkMuted', 'accent'])
      assert(
        text(pb[k]) && HEX_RE.test(pb[k].trim()),
        'paletteBudget.' + k + ' must be a valid hex color',
      )
    assert(
      pb.ground.toLowerCase() !== pb.ink.toLowerCase(),
      'paletteBudget ground and ink must differ',
    )
  }
  const mt = order.measuredTokens
  if (mt !== undefined) {
    assert(
      mt && typeof mt === 'object',
      'Specify order.measuredTokens harvested from the live visual lead',
    )
    for (const k of [
      'source',
      'displayFontSize',
      'bodyFontSize',
      'buttonHeight',
      'buttonPadding',
      'buttonRadius',
      'sectionGap',
    ])
      assert(text(String(mt[k] ?? '')), 'Missing measuredTokens.' + k)
    assert(
      links.has(mt.source),
      'measuredTokens.source must name a registered reference ID',
    )
  }
}

function validatePaletteDiscipline(dir, manifest, paletteBudget) {
  if (!paletteBudget) return
  const bgColors = new Set()
  const chromaticBgHues = new Set()
  const vars = new Map()
  for (const name of Object.keys(manifest)) {
    if (!/\.css$/i.test(name)) continue
    const css = fs.readFileSync(inside(dir, name), 'utf8')
    const root = postcss.parse(css, { from: name })
    root.walkDecls((d) => {
      if (d.prop.startsWith('--')) {
        const m = d.value.trim().match(/^#(?:[\da-f]{3}|[\da-f]{6})$/i)
        if (m) vars.set(d.prop.trim(), m[0].toLowerCase())
      }
    })
  }
  const resolveHex = (val) => {
    const trimmed = val.trim()
    const direct = trimmed.match(/#(?:[\da-f]{3}|[\da-f]{6})\b/i)
    if (direct) return direct[0].toLowerCase()
    const v = trimmed.match(/var\(\s*(--[\w-]+)\s*\)/)
    if (v && vars.has(v[1])) return vars.get(v[1])
    return null
  }
  for (const name of Object.keys(manifest)) {
    if (!/\.css$/i.test(name)) continue
    const css = fs.readFileSync(inside(dir, name), 'utf8')
    const root = postcss.parse(css, { from: name })
    root.walkDecls((d) => {
      if (!/^background(?:-color)?$/i.test(d.prop)) return
      if (/url\(|gradient\(/i.test(d.value)) return
      const hex = resolveHex(d.value)
      if (!hex) return
      bgColors.add(hex)
      if (isChromatic(hex)) chromaticBgHues.add(hueBucket(hex))
    })
  }
  assert(
    bgColors.size <= 7,
    'Palette sprawl (Frankenstein UI): kit.css uses ' +
      bgColors.size +
      ' distinct background colors (' +
      [...bgColors].join(', ') +
      '). Keep one cohesive visual world (max 7 neutral+accent background fills).',
  )
  assert(
    chromaticBgHues.size <= 2,
    'Clashing chromatic background hues (' +
      chromaticBgHues.size +
      ' distinct hue buckets across ' +
      [...bgColors].filter(isChromatic).join(', ') +
      '). Never mix muddy olive, brown, plum, amber and red bands on one site — stay inside one cohesive palette.',
  )
}

function validate(kind, order, prompt, sources, required = true) {
  if (required || order.premise) validatePremise(order.premise)
  if (required || order.examples)
    validateExamples(order.examples, sources, prompt)
  if (required || order.elementRefs)
    validateElementRefs(kind, order.elementRefs, sources)
  validateCohesion(kind, order, sources)
  if (kind === 'game' && (required || order.gameSpec))
    validateGameSpec(order.gameSpec)
}

function extractKitClasses(dir, manifest) {
  const classes = new Set()
  for (const name of Object.keys(manifest)) {
    if (!/\.css$/i.test(name)) continue
    const css = fs.readFileSync(inside(dir, name), 'utf8')
    const root = postcss.parse(css, { from: name })
    root.walkRules((rule) => {
      for (const m of rule.selector.matchAll(/\.([a-zA-Z_-][a-zA-Z0-9_-]*)/g))
        classes.add(m[1])
    })
  }
  return classes
}

function validateHtmlClasses(htmlText, allowedClasses, file) {
  const visit = (node) => {
    if (node.tagName && Array.isArray(node.attrs)) {
      const clsAttr = node.attrs.find((a) => a.name === 'class')
      if (clsAttr && clsAttr.value.trim()) {
        for (const token of clsAttr.value.trim().split(/\s+/)) {
          if (token.startsWith('js-')) continue
          assert(
            allowedClasses.has(token),
            'Use approved kit CSS classes only: .' + token + ' in ' + file,
          )
        }
      }
    }
    for (const child of node.childNodes || []) visit(child)
    if (node.content) visit(node.content)
  }
  visit(parse(htmlText))
}

function validateBlindReading(report, order) {
  if (!order?.premise) return
  for (const field of ['predictedDefault', 'grayscaleRead', 'slopRisks'])
    assert(
      text(report[field]),
      'Blind reading requires ' +
        field +
        ' to audit predictability and AI slop',
    )
  const seen = new Set([norm(report.reading)])
  for (const field of ['predictedDefault', 'grayscaleRead', 'slopRisks']) {
    const v = norm(report[field])
    assert(!seen.has(v), 'Give a distinct blind observation for ' + field)
    seen.add(v)
  }
}

module.exports = {
  validate,
  validatePremise,
  validateExamples,
  validateElementRefs,
  validateCohesion,
  validateMeasuredSystem,
  validatePaletteDiscipline,
  validateKitControls,
  validateGameSpec,
  extractKitClasses,
  validateHtmlClasses,
  validateBlindReading,
  WEB_ELEMENT_SLOTS,
  GAME_ELEMENT_SLOTS,
}
