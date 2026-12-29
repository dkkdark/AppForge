const fs = require('node:fs')
const path = require('node:path')
const { diagnosticPng } = require('./files')

// Walk editable/ or product/ source files passively (no code execution).
function collectSourceFiles(dir, out = []) {
  if (!dir || !fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) collectSourceFiles(full, out)
    else if (/\.(html?|css|svg|m?js|jsx|tsx?)$/i.test(entry.name))
      out.push(full)
  }
  return out
}

function svgLength(value) {
  const size = /^(\d*\.?\d+)(px|rem|em)?$/i.exec(value.trim())
  if (!size) return undefined
  return Number(size[1]) * (/^(?:rem|em)$/i.test(size[2]) ? 16 : 1)
}

// Visit leaf rules in source order. Each character is consumed once, including
// quoted asset URLs and brace-free tails. Nested conditional rules remain
// advisory because their applicability depends on the rendering environment.
function* cssLeafRules(css) {
  let start = 0, selectors = null, quote = ''
  for (let i = 0; i < css.length; i++) {
    const ch = css[i]
    if (ch === '\\') {
      i++
      continue
    }
    if (quote) {
      if (ch === quote) quote = ''
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '{') {
      selectors = css.slice(start, i).trim()
      start = i + 1
    } else if (ch === '}') {
      if (selectors) yield { selectors, body: css.slice(start, i) }
      selectors = null
      start = i + 1
    } else if (ch === ';' && selectors === null) {
      start = i + 1
    }
  }
}

function svgStyleRules(styles) {
  const rules = []
  for (const css of styles) {
    for (const { selectors, body } of cssLeafRules(css)) {
      if (!/\b(?:width|height)\s*:/i.test(body)) continue
      for (const selector of commaItems(selectors)) {
        // Only use selectors whose target can be established from the SVG tag.
        if (!/^(?:svg)?(?:[.#][\w-]+)*$/i.test(selector) || !selector) continue
        const tokens = selector.match(/[.#][\w-]+/g) || []
        const specificity = tokens.reduce((n, token) => n + (token[0] === '#' ? 100 : 10), /^svg/i.test(selector) ? 1 : 0)
        rules.push({ tokens, specificity, body })
      }
    }
  }
  return rules.sort((a, b) => a.specificity - b.specificity)
}

function renderedSvgDimensions(attrs, rules) {
  const names = new Set()
  for (const m of attrs.matchAll(/(?:^|\s)(class(?:Name)?|id)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
    const prefix = m[1].toLowerCase() === 'id' ? '#' : '.'
    for (const name of (m[2] ?? m[3] ?? m[4]).split(/\s+/)) names.add(prefix + name)
  }
  const sizes = new Map()
  function apply(body) {
    for (const [, property, value, priority] of body.matchAll(/(?:^|;)\s*(width|height)\s*:\s*([^;!]+?)\s*(!\s*important)?\s*(?=;|$)/gi)) {
      const key = property.toLowerCase()
      if (sizes.get(key)?.important && !priority) continue
      const size = svgLength(value)
      if (size !== undefined || /^(?:auto|inherit|initial|unset|revert|[\d.]+(?:%|vw|vh|vmin|vmax)|(?:var|calc|min|max|clamp)\(.+\))$/i.test(value))
        sizes.set(key, { size, important: !!priority })
    }
  }
  // Presentation attributes have the lowest precedence. Keep each axis
  // independent so an override cannot reintroduce a superseded dimension.
  for (const m of attrs.matchAll(/(?:^|\s)(width|height)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^{}]*)\}|([^\s>]+))/gi)) {
    const value = m[2] ?? m[3] ?? m[4] ?? m[5]
    const size = svgLength(value)
    if (size !== undefined) sizes.set(m[1].toLowerCase(), { size, important: false })
  }
  for (const rule of rules) {
    if (rule.tokens.every((token) => names.has(token))) apply(rule.body)
  }
  const inline = /(?:^|\s)style\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\{([^{}]*)\}\}|([^\s>]+))/i.exec(attrs)
  if (inline?.[3] !== undefined) {
    for (const [, key, value] of inline[3].matchAll(/(?:^|,)\s*['"]?(width|height)['"]?\s*:\s*['"]?(\d*\.?\d+(?:px|rem|em)?)['"]?\s*(?=,|$)/gi))
      apply(`${key}:${value}`)
  } else if (inline) apply(stripComments(inline[1] ?? inline[2] ?? inline[4]))
  return Array.from(sizes.values(), ({ size }) => size).filter(Number.isFinite)
}

// Associate literal graphical assignments with their exact DOM target. Consume
// unrelated strings as whole tokens so quoted examples cannot supply writes.
// Computed IDs, aliases beyond the common $ helper and arbitrary expressions
// require rendered verification. No application code is evaluated.
function svgDrawingTargets(scripts) {
  const targets = new Set()
  const assignment = /(?<![\w$.])(?:\$|document\s*\.\s*getElementById)\s*\(\s*(['"])([\w:.-]+)\1\s*\)\s*\.\s*innerHTML\s*=\s*("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`/g
  for (const script of scripts) {
    if (!script.includes('innerHTML')) continue
    for (const [, , id, literal] of script.matchAll(assignment)) {
      if (!id) continue
      if (/<(?:path|rect|circle|ellipse|line|polyline|polygon)(?=[\s/>])[^<>]*>/i.test(literal))
        targets.add(id)
    }
  }
  return targets
}

// Count primitives within a single illustration. Navigation icons cannot pool
// their paths or qualify just because their internal coordinate system is large.
function richSvg(source, rules = [], drawingTargets = new Set()) {
  const icon = /\b(?:icon|lucide|feather|heroicon|phosphor|octicon|tabler|fa-[\w-]+|bi-[\w-]+)\b/i
  for (const [, attrs, body] of source.matchAll(/<svg\b([^>]*?)(?<!\/)>([\s\S]*?)<\/svg\s*>/gi)) {
    if (/(?:^|\s)data-icon\s*=/i.test(attrs)) continue
    const markers = attrs.matchAll(/(?:^|\s)(?:class(?:Name)?|id)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)
    if (Array.from(markers).some((m) => icon.test(m[1] ?? m[2] ?? m[3]))) continue
    const dims = renderedSvgDimensions(attrs, rules)
    const size = dims.reduce((largest, n) => Math.max(largest, n), 0)
    if (dims.length && size <= 48) continue
    const box = /\bviewBox\s*=\s*["']([^"']+)["']/i.exec(attrs)
    const values = box?.[1].trim().split(/[\s,]+/).map(Number)
    const extent = values?.length === 4 && values.every(Number.isFinite)
      ? Math.max(values[2], values[3]) : null
    // Match dynamic drawings only after applying icon and rendered-size guards.
    // An empty chart or a write to another element contributes no evidence.
    if (drawingTargets.size && (extent >= 120 || size >= 120)) {
      const id = /(?:^|\s)id\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i.exec(attrs)
      if (id && drawingTargets.has(id[1] ?? id[2] ?? id[3])) return true
    }
    const effects = /<(?:filter|linearGradient|radialGradient)\b/i.test(body)
    const shapes = body.match(/<(?:path|rect|circle|ellipse|line|polyline|polygon)\b/gi)?.length || 0
    // A small viewBox alone does not establish rendered size. Explicitly
    // sized icons and icon-library markers have already been excluded.
    if (extent !== null && extent <= 32 && shapes < 4 && !effects) continue
    if (effects || shapes >= 4 || (extent >= 120 && (shapes > 0 || /<(?:text|image|use)\b/i.test(body)))) return true
  }
  return false
}

function signalSummary(flags) {
  const kinds = Object.keys(flags).filter((key) => flags[key]).map((key) => key.slice(3))
  return { ...flags, count: kinds.length, kinds }
}

// Quoted literals and CSS URLs take precedence over comment delimiters.
const quoted = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`/g
function stripComments(text) {
  const token = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|url\(\s*(?:data:|https?:\/\/)[^)]*\)|(?:https?:\/\/|data:)[^\s'"<>)]*|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/gi
  return text.replace(token, (part) => part.startsWith('/') ? ' ' : part)
}

// Keep script boundaries intact so unrelated files cannot supply one half of
// a physics model each. HTML prose is never used as executable evidence.
function sourceParts(raw, extension = '') {
  const text = raw.replace(/<!--[\s\S]*?-->/g, ' ')
  const scripts = []
  const styles = []
  const scriptFile = /^\.(?:m?js|jsx|tsx?)$/i.test(extension)
  if (scriptFile || extension === '.css' || !/^\s*</.test(text)) {
    const clean = stripComments(text)
    // Directory scans know the file type. For raw strings, inspect only the
    // first rule prelude and reject common JavaScript declarations. CSS-in-JS
    // and computed selectors still require verification in the browser.
    const firstBrace = clean.indexOf('{')
    const prelude = firstBrace < 0 ? '' : clean.slice(0, firstBrace).trim()
    const stylesheet = extension === '.css' || (!scriptFile && (
      /^@(?:charset|import|namespace|layer|media|supports|container|font-face|(?:-webkit-)?keyframes)\b/i.test(prelude) ||
      (prelude.length > 0 && !/^(?:const|let|var|function|class|export|import|async|return|if|for|while|switch|try)\b/.test(prelude) &&
        /^[.#*:\[a-z_-]/i.test(prelude) && !/[;`]|=>/.test(prelude) &&
        /(?:^|[\s{;])(?:--[\w-]+|[a-z-]+)\s*:/i.test(clean.slice(firstBrace + 1))) ||
      /^(?:transition|animation)(?:-[\w-]+)?\s*:/i.test(clean.trimStart())
    ))
    if (stylesheet) styles.push(clean)
    else scripts.push(clean)
    // Preserve quoted JSX attributes so SVG sizing and selector matching can
    // use their literal values. Mask tag delimiters inside strings to prevent
    // documentation examples from contributing elements. Dynamic JSX values
    // still require verification against the rendered product.
    const markup = clean.replace(quoted, (literal) => literal.replace(/[<>]/g, ' '))
    return { source: clean, markup, scripts, styles, elements: [], isDocument: false }
  }
  const documentMarkup = text.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (_, attrs, body) => {
    if (!/\btype\s*=\s*['"](?:application\/(?:ld\+)?json|importmap|text\/plain)['"]/i.test(attrs)) scripts.push(stripComments(body))
    return ' '
  }).replace(/<style\b([^>]*)>([\s\S]*?)<\/style\s*>/gi, (_, attrs, body) => {
    const css = stripComments(body)
    const media = /(?:^|\s)media\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs)
    const condition = (media?.[1] ?? media?.[2] ?? media?.[3] ?? '').trim()
    styles.push(condition && !/^all$/i.test(condition) ? `@media ${condition}{${css}}` : css)
    return ' '
  })
  // Attribute values can contain literal markup examples. Mask their tag
  // delimiters for structural scans while retaining the original attributes
  // for inline handlers, CSS declarations and selector matching.
  const openingTag = /<([a-z][\w:.-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi
  const markup = documentMarkup.replace(openingTag, (opening) =>
    opening.replace(/"[^"]*"|'[^']*'/g, (value) => value.replace(/[<>]/g, ' ')),
  )
  // Keep inline declarations attached to their own element. A disabled
  // transition on one instance must leave its siblings unaffected.
  if (styles.length > 1) styles.splice(0, styles.length, styles.join('\n'))
  const elements = []
  for (const [, tag, attrs] of documentMarkup.matchAll(openingTag)) {
    const element = { tag: tag.toLowerCase(), names: new Set(), inline: [] }
    for (const m of attrs.matchAll(/\s(class(?:Name)?|id)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      const prefix = m[1].toLowerCase() === 'id' ? '#' : '.'
      for (const name of (m[2] ?? m[3] ?? m[4]).split(/\s+/)) {
        if (name) element.names.add(prefix + name)
      }
    }
    elements.push(element)
    for (const m of attrs.matchAll(/\s(on[\w]+|style)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^{}]*)\}|([^\s>]+))/gi)) {
      const value = stripComments(m[2] ?? m[3] ?? m[4] ?? m[5])
      if (m[1].toLowerCase() === 'style') element.inline.push(value)
      else scripts.push(value)
    }
    for (const [, style] of attrs.matchAll(/\bstyle\s*=\s*\{\{([^{}]*)\}\}/gi)) element.inline.push(stripComments(style))
  }
  const inline = elements.flatMap((element) => element.inline)
  return { source: [markup, ...styles, ...inline].join('\n'), markup, scripts, styles, elements, isDocument: true }
}

function withoutReducedMotion(css) {
  const media = /@media\b[^{}]*\bprefers-reduced-motion\s*:\s*reduce\b[^{}]*\{/gi
  let result = '', start = 0, match
  while ((match = media.exec(css))) {
    result += css.slice(start, match.index) + ' '
    let depth = 1, quote = '', i = media.lastIndex
    for (; i < css.length && depth; i++) {
      const ch = css[i]
      if (quote) {
        if (ch === '\\') i++
        else if (ch === quote) quote = ''
      } else if (ch === '"' || ch === "'") quote = ch
      else if (ch === '{') depth++
      else if (ch === '}') depth--
    }
    start = media.lastIndex = i
  }
  return result + css.slice(start)
}

function commaItems(value) {
  const items = []
  let depth = 0, start = 0
  for (let i = 0; i < value.length; i++) {
    if (value[i] === '(') depth++
    else if (value[i] === ')') depth = Math.max(0, depth - 1)
    else if (value[i] === ',' && !depth) {
      items.push(value.slice(start, i).trim())
      start = i + 1
    }
  }
  items.push(value.slice(start).trim())
  return items
}

function activeDuration(item) {
  if (/\b(?:none|initial|unset|revert)\b/i.test(item)) return false
  // A custom property may describe easing, a delay or a disabled duration.
  // Only credit a concrete duration or an explicit duration fallback.
  const resolved = item.replace(/\bvar\(\s*--[\w-]+\s*(?:,\s*([^()]*))?\)/gi,
    (_, fallback) => fallback ?? ' ')
  const time = /(?:^|\s|\()([+-]?(?:\d*\.)?\d+)(ms|s)\b/i.exec(resolved)
  return !!time && Number(time[1]) * (time[2].toLowerCase() === 's' ? 1000 : 1) >= 10
}

function springTiming(value) {
  for (const [, stops] of value.matchAll(/\blinear\s*\(([^()]*)\)/gi)) {
    const samples = commaItems(stops).map((stop) => {
      const output = stop.split(/\s+/).find((token) => !token.endsWith('%'))
      return Number(output)
    })
    if (samples.length < 5 || !samples.every(Number.isFinite)) continue
    // Ordinary monotone easing curves can also contain many stops.
    // A spring changes direction as it settles toward its target.
    let rising = false, falling = false
    for (let i = 1; i < samples.length; i++) {
      rising ||= samples[i] > samples[i - 1]
      falling ||= samples[i] < samples[i - 1]
    }
    if (rising && falling) return true
  }
  return false
}

// Resolve shorthand resets and longhand overrides in declaration order.
function declarationMotion(block) {
  let durations = [false], properties = [true], timing = [false]
  let animationTiming = [false], animationDurations = [false], animationNames = [false]
  const important = new Set()
  const declaration = /(?:^|[;,\s.])['"]?((?:transition|animation)(?:-?(?:duration|property|timing-?function|name))?)['"]?\s*[:=]\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`|([^;{}]+))/gi
  for (const m of block.matchAll(declaration)) {
    const key = m[1].replace(/-/g, '').toLowerCase()
    const raw = m[2] ?? m[3] ?? m[4] ?? m[5]
    const priority = /!\s*important\s*$/i.test(raw)
    const value = raw.replace(/!\s*important\s*$/i, '').trim()
    const items = commaItems(value)
    const applies = (field) => {
      if (priority) important.add(field)
      return priority || !important.has(field)
    }
    if (key === 'transition') {
      if (applies('transitionduration')) durations = items.map(activeDuration)
      if (applies('transitionproperty')) properties = items.map((item) => !/\bnone\b/i.test(item))
      if (applies('transitiontimingfunction')) timing = items.map(springTiming)
    } else if (key === 'transitionduration' && applies(key)) durations = items.map(activeDuration)
    else if (key === 'transitionproperty' && applies(key)) properties = items.map((item) => !/^none$/i.test(item))
    else if (key === 'transitiontimingfunction' && applies(key)) timing = items.map(springTiming)
    else if (key === 'animation') {
      if (applies('animationduration')) animationDurations = items.map(activeDuration)
      if (applies('animationtimingfunction')) animationTiming = items.map(springTiming)
      if (applies('animationname')) animationNames = items.map((item) => {
        const tokens = item.replace(/[\w-]+\([^()]*\)/g, ' ').split(/\s+/)
        return tokens.some((token) => /^[a-z_][\w-]*$/i.test(token) &&
          !/^(?:none|initial|unset|revert|linear|ease(?:-in|-out|-in-out)?|infinite|normal|reverse|alternate(?:-reverse)?|forwards|backwards|both|running|paused|step-start|step-end)$/i.test(token))
      })
    } else if (key === 'animationtimingfunction' && applies(key)) animationTiming = items.map(springTiming)
    else if (key === 'animationduration' && applies(key)) animationDurations = items.map(activeDuration)
    else if (key === 'animationname' && applies(key)) animationNames = items.map((item) => !/^(?:none|initial|unset|revert)$/i.test(item))
  }
  let transition = false
  let physics = animationNames.some((enabled, i) => enabled &&
    animationDurations[i % animationDurations.length] && animationTiming[i % animationTiming.length])
  for (let i = 0; i < properties.length; i++) {
    if (properties[i] && durations[i % durations.length]) {
      transition = true
      if (timing[i % timing.length]) physics = true
    }
  }
  return { transition, physics }
}

// Resolve only selectors identifiable from a single opening tag. Combinators,
// pseudo-classes, conditional scopes and runtime DOM changes need browser
// verification. Keep unresolved rules as independent advisory evidence.
function motionTargets(selector, elements) {
  const match = /^(\*|[a-z][\w-]*)?((?:[.#][\w-]+)*)$/i.exec(selector)
  if (!match || !selector) return null
  const tag = match[1]?.toLowerCase()
  const tokens = match[2].match(/[.#][\w-]+/g) || []
  const ids = tokens.filter((token) => token.startsWith('#')).length
  const targets = elements.filter((element) =>
    (!tag || tag === '*' || element.tag === tag) &&
    tokens.every((token) => element.names.has(token)))
  return { targets, ids, classes: tokens.length - ids, type: Number(!!tag && tag !== '*') }
}

function styleMotion(source, elements = []) {
  const css = withoutReducedMotion(source)
  const cascades = new Map(elements.map((element) => [element, []]))
  const blocks = []
  const groups = new Map()
  const scopes = []
  let start = 0
  for (const token of css.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[{}]/g)) {
    const ch = token[0]
    if (ch === '{') {
      const selector = css.slice(start, token.index).trim()
      if (scopes.length) scopes.at(-1).nested = true
      scopes.push({ selector, nested: false })
    } else if (ch === '}') {
      const rule = scopes.pop()
      const body = css.slice(start, token.index)
      if (rule && !rule.nested) {
        if (!rule.selector || rule.selector.startsWith('@')) blocks.push(body)
        else {
          const scope = scopes.map((parent) => parent.selector)
          for (const selector of commaItems(rule.selector)) {
            if (elements.length && /\b(?:transition|animation)/i.test(body)) {
              const matched = motionTargets(selector, elements)
              // An empty target list rules out this simple selector in the
              // supplied markup. A null result means the selector is unresolved.
              // Runtime additions and class changes require rendered verification.
              if (matched && !matched.targets.length) continue
              if (matched && !scope.length) {
                const { targets, ids, classes, type } = matched
                for (const element of targets) cascades.get(element).push({ ids, classes, type, body })
                continue
              }
            }
            const key = JSON.stringify([...scope, selector])
            if (!groups.has(key)) groups.set(key, [])
            groups.get(key).push(body)
          }
        }
      }
    } else continue
    start = token.index + 1
  }
  for (const declarations of groups.values()) blocks.push(declarations.join(';'))
  for (const [element, rules] of cascades) {
    if (!rules.length && !element.inline.length) continue
    // Stable sort preserves source order for equal specificity. declarationMotion
    // tracks importance separately for every shorthand and longhand field.
    rules.sort((a, b) => a.ids - b.ids || a.classes - b.classes || a.type - b.type)
    blocks.push([...rules.map((rule) => rule.body), ...element.inline].join(';'))
  }
  if (!/[{}]/.test(css)) blocks.push(css)
  else {
    const outer = css.replace(/\{[^{}]*\}/g, ' ')
    if (/\.transition(?:Duration|Property|TimingFunction)?\s*=/.test(outer)) blocks.push(outer)
  }
  const results = blocks.map(declarationMotion)
  return {
    keyframes: /@(?:-webkit-)?keyframes\s+[\w-]+/i.test(css),
    transitions: results.some((result) => result.transition),
    physics: results.some((result) => result.physics),
  }
}

function scriptSignals(script) {
  // Mask literals before considering JSX. Comparisons and HTML strings in
  // inline JavaScript must never consume the intervening executable code.
  const masked = script.replace(quoted, (literal, offset, text) => {
    const prefix = text.slice(Math.max(0, offset - 100), offset)
    if (/\btype\s*:\s*$/.test(prefix) && /^['"]spring['"]$/.test(literal)) return literal
    if (/\bgetContext\s*\(\s*$/.test(prefix) && /^['"](?:experimental-)?webgl2?['"]$/i.test(literal)) return literal
    if (/\bcreateElement\s*\(\s*$/.test(prefix) && /^['"]canvas['"]$/i.test(literal)) return literal
    if (/\baddEventListener\s*\(\s*$/.test(prefix) && /^['"](?:pointermove|mousemove|touchmove|wheel)['"]$/i.test(literal)) return literal
    return ' '
  })
  // Restrict JSX text removal to actual element boundaries. In particular,
  // comparisons such as i < limit must leave subsequent frame calls intact.
  const code = masked.replace(/(<([A-Za-z][\w.-]*)(?:\s+[^<>;{}]*)?>)[^<>{};]*<\/\2\s*>/g, '$1')
  const explicit = /\b(?:useSpring|useSprings|useTrail|animateSpring|createSpring|springValue)\s*\(|\bMatter\.(?:Engine|Bodies|Body|World)\.\w+\s*\(|\bd3\.forceSimulation\s*\(/.test(code)
  const springOptions = /\b(?:animate|start|transition)\s*(?:\(|[:=]\s*\{)[^;]{0,600}?\btype\s*:\s*['"]spring['"]/.test(code)
  // A frame callback or unrelated counter update cannot activate an unused
  // physics configuration. Require arithmetic involving the model itself.
  const velocityUpdate = /\b(?:velocity|vx|vy|v)\s*(?:[+*/-]=|=(?!=)[^;{}\n]*[+*/-])/i
  const forceUse = /(?:[+*/-]=?\s*(?:[\w$]+\.)?(?:stiffness|tension|springK|damping|friction|inertia|acceleration)\b|\b(?:stiffness|tension|springK|damping|friction|inertia|acceleration)\s*[+*/-])/i
  const integration = velocityUpdate.test(code) && forceUse.test(code)
  return {
    code,
    physics: explicit || springOptions || integration,
    loop: /(?:\brequestAnimationFrame|\.setAnimationLoop)\s*(?:\?\.)?\s*\(\s*(?!null\b|undefined\b)[^\s)]/.test(code),
    animate: /\.animate\s*\(/.test(code),
  }
}

// Accept source text or an array of file contents. Never evaluate scripts or
// resolve URLs. Reduced-motion support is evidence of accessibility only.
function analyzeSourceRichness(input = '', extensions = []) {
  const parts = (Array.isArray(input) ? input : [input]).map((raw, index) =>
    sourceParts(raw, extensions[index]))
  const sources = parts.map((part) => part.source)
  const markupMatches = (pattern) => parts.some(({ markup }) => pattern.test(markup))
  const matches = (pattern) => sources.some((source) => pattern.test(source))
  const hasReducedMotion = parts.some(({ styles, scripts }) =>
    styles.some((css) => /@media\b[^{}]*\(\s*prefers-reduced-motion\b/i.test(css)) ||
    scripts.some((script) => /\bmatchMedia\s*\(\s*['"`][^'"`]*\bprefers-reduced-motion\b/i.test(script) ||
      /\buseReducedMotion\s*\(/.test(script.replace(quoted, ' '))))
  const scripts = parts.flatMap((part) => part.scripts).map(scriptSignals)
  const scriptMatches = (pattern) => scripts.some(({ code }) => pattern.test(code))
  // External stylesheets are advisory across the supplied source set. Keep
  // document-local style blocks isolated when scanning multiple HTML files.
  const documents = parts.filter((part) => part.elements.length)
  const externalCss = parts.filter((part) => !part.isDocument &&
    part.styles.some((css) => /\b(?:transition|animation)[\w-]*\s*:/i.test(css)))
  const styles = []
  for (const part of parts) {
    if (documents.length && externalCss.includes(part)) continue
    if (part.elements.length) {
      const sheets = [...externalCss.flatMap((sheet) => sheet.styles), ...part.styles]
      styles.push(styleMotion(sheets.join('\n'), part.elements))
    } else {
      for (const css of part.styles) styles.push(styleMotion(css))
    }
    for (const script of part.scripts) {
      if (/\btransition\w*\s*[:=]/i.test(script) && !part.styles.includes(script))
        styles.push(styleMotion(script))
    }
  }
  const svgRules = markupMatches(/<svg\b/i)
    ? svgStyleRules(parts.flatMap((part) => part.styles))
    : []
  // HTML opening tags are already tokenized with quoted attributes intact.
  // For JSX embedded in scripts, use the markup with literal delimiters masked.
  // These signals cannot establish visibility or whether a drawing executes.
  const canvasElement = parts.some(({ isDocument, elements, markup }) =>
    isDocument
      ? elements.some(({ tag }) => tag === 'canvas')
      : /<canvas(?=[\s/>])[^<>]*>/i.test(markup))
  const mediaSignals = signalSummary({
    hasCanvas: canvasElement || scriptMatches(/\bcreateElement\s*\(\s*['"]canvas['"]|\bnew\s+OffscreenCanvas\s*\(/i),
    hasWebGL: scriptMatches(/\bgetContext\s*\(\s*['"](?:experimental-)?webgl2?['"]|\bWebGL(?:2?RenderingContext|Renderer)\b|\bgl_FragColor\b/i),
    hasRichSvg: parts.some(({ markup, scripts }) =>
      /<svg\b/i.test(markup) && richSvg(markup, svgRules, svgDrawingTargets(scripts))),
    hasPhotographyOr3D: markupMatches(/<(?:picture|video|model-viewer)\b|<img\b[^>]*\bsrc(?:set)?\s*=\s*['"](?![^'"]*\.svg\b|data:image\/svg)[^'"]+['"]/i) ||
      matches(/\burl\(\s*['"]?[^)]*\.(?:jpe?g|webp|avif|png)\b|\.(?:glb|gltf)\b/i) ||
      scriptMatches(/\bTHREE\.(?:Scene|Mesh|WebGLRenderer)\b|\bGLTFLoader\b/i),
    hasLayeredAtmosphere: matches(/(?:radial|conic|repeating-linear)-gradient\s*\(|linear-gradient\s*\([^;{}]*,\s*(?:linear|radial|conic)-gradient\s*\(|(?:mix|background)-blend-mode\s*:\s*(?!normal\b)[\w-]+|<feTurbulence\b/i),
  })
  const motionSignals = signalSummary({
    hasKeyframes: styles.some((s) => s.keyframes) || scripts.some((s) => s.animate),
    hasTransitions: styles.some((s) => s.transitions),
    hasFrameLoop: scripts.some((s) => s.loop),
    hasInteractivePhysics: scripts.some((s) => s.physics) || styles.some((s) => s.physics),
    hasReducedMotion,
  })
  const hasTopbar = matches(/<header\b|\b(?:class(?:Name)?|id)\s*=\s*['"][^'"]*\b(?:top-?bar|app-?bar|navbar|toolbar)\b/i)
  const hasTableGrid = matches(/<(?:table|thead|tbody|tr)\b|\brole\s*=\s*['"](?:grid|table|row|treegrid)['"]|\b(?:class(?:Name)?|id)\s*=\s*['"][^'"]*\b(?:data-?grid|data-?table|table-?row|table)\b/i)
  const hasRightInspector = matches(/\b(?:class(?:Name)?|id|data-panel)\s*=\s*['"][^'"]*\b(?:inspector|properties|right-?(?:panel|rail|sidebar|inspector)|details?-?(?:pane|panel))\b/i) ||
    (matches(/<aside\b/i) && matches(/\baside\s*\{[^}]*\b(?:border-left|right)\s*:/i))
  const layoutSkeleton = {
    hasTopbar, hasTableGrid, hasRightInspector,
    isTopbarTableInspector: hasTopbar && hasTableGrid && hasRightInspector,
  }
  const activeMotion = motionSignals.count - Number(motionSignals.hasReducedMotion)
  const sterilePlainSource = mediaSignals.count === 0 && activeMotion === 0
  const score = Math.min(1, 0.4 * Math.min(1, mediaSignals.count) +
    0.1 * Math.max(0, mediaSignals.count - 1) + 0.15 * activeMotion)
  return {
    mediaSignals, motionSignals, layoutSkeleton,
    visualRichness: {
      score: +score.toFixed(3), sterilePlainSource,
      warnings: sterilePlainSource ? ['sterile-plain-source'] : [],
    },
  }
}

// Objective static source scan: checks for production stubs, demo disclaimers (in production),
// and accidental unstyled system fallback fonts (Arial/Times/Courier New without loaded web fonts).
// Never imposes arbitrary aesthetic or style bans.
function scanSource(dir, brief = '', { production = false } = {}) {
  const files = collectSourceFiles(dir)
  const sources = []
  const demoCopy = []
  const stubs = []
  const unloadedSystemFonts = []
  const unstyledFormControls = []
  const decorativeArrows = []
  const circularTextStamps = []
  const multiColorHeadings = []
  const cartoonSvgClipart = []
  const microEyebrowSpam = []
  const brandIconStamps = []
  const hardShadowButtons = []
  const cssHexColors = new Set()
  let totalSourceBytes = 0
  let codeBytesWithoutDataUris = 0
  let sectionCount = 0
  let h2Count = 0
  let footerSubstantive = false
  let interactiveControls = 0
  let viewsOrPanels = 0
  let hasSearchOrFilter = false
  let hasInspectorOrDrawer = false
  let hasInlineVisualizations = false
  let hasCommandOrShortcuts = false
  let hasLoadedFont = false
  let hasCustomCheckboxCss = false
  let hasCustomNumberCss = false
  const allowDemo =
    /\b(demo|prototype|concept|illustrative|mock|wireframe)\b|демо|прототип|концепт/i.test(
      brief || '',
    )
  const demoPattern =
    /\b(concept\s+(?:shop|store|site|app|only)|illustrative\s+(?:assortment|prices|example|catalog|only)|(?:assortments?\s+and\s+)?prices\s+are\s+illustrative|for\s+demonstration|demo\s+only|prototype\s+only|lorem\s+ipsum|coming\s+soon|placeholder\s+(?:text|data|content)|mock\s+data|sample\s+(?:only|tutor|lesson|profile|plan|times?|booking|order|menu|data|items?|catalog)|saved\s+only\s+on\s+this\s+(?:device|browser)|on\s+this\s+browser\s+only|no\s+reservation\s+is\s+made|does\s+not\s+reserve|don['’]t\s+reserve|not\s+a\s+real\s+(?:shop|store|product))\b/gi
  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8')
    if (
      /@font-face\b|fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit\.net|api\.fontshare\.com|@fontsource\//i.test(
        raw,
      )
    ) {
      hasLoadedFont = true
    }
    if (/appearance\s*:\s*none/i.test(raw)) hasCustomCheckboxCss = true
    if (/inner-spin-button|appearance\s*:\s*textfield/i.test(raw)) hasCustomNumberCss = true
  }
  for (const file of files) {
    const rel = path.relative(dir, file)
    const raw = fs.readFileSync(file, 'utf8')
    sources.push(raw)
    const ext = path.extname(file).toLowerCase()
    if (/\.(?:html?|css|js|jsx|tsx)$/i.test(ext)) {
      totalSourceBytes += Buffer.byteLength(raw, 'utf8')
      const stripped = raw.replace(/data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+/gi, '')
      codeBytesWithoutDataUris += Buffer.byteLength(stripped, 'utf8')
    }
    if (/\.(?:css|html?)$/i.test(ext)) {
      const styleChunks = ext === '.css'
        ? [raw]
        : [...raw.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1])
      for (const css of styleChunks) {
        for (const m of css.matchAll(/#([0-9a-f]{6})\b/gi)) {
          cssHexColors.add('#' + m[1].toLowerCase())
        }
        for (const { selectors, body } of cssLeafRules(css.replace(/\/\*[\s\S]*?\*\//g, ''))) {
          if (!/\.[\w-]*(?:kicker|eyebrow|overline)\b/i.test(selectors)) continue
          const spacing = /letter-spacing\s*:\s*([\d.]+)(em|px)\b/i.exec(body)
          if (spacing && Number(spacing[1]) >= (spacing[2].toLowerCase() === 'em' ? 0.04 : 0.5) &&
              /text-transform\s*:\s*uppercase/i.test(body)) {
            microEyebrowSpam.push(rel + ': tracked ALL-CAPS micro-eyebrow kicker')
            break
          }
        }
        if (/(?:button|\.btn|\.pill|\.cta|\.primary)\b[^{]*\{[^}]*box-shadow\s*:\s*(?:0|[1-6]px)\s+[2-8]px\s+0(?:px)?\s+(?:#|rgb)/i.test(css)) {
          hardShadowButtons.push(rel + ': Era-3 hard offset shadow sticker button (0 blur solid offset)')
        }
      }
    }
    if (ext === '.svg') {
      const shapes = (raw.match(/<(?:path|circle|ellipse|polygon|rect)\b/gi) || []).length
      const vb = /viewBox\s*=\s*["']([^"']+)["']/i.exec(raw)
      const dims = vb ? vb[1].trim().split(/[\s,]+/).map(Number) : []
      const large = dims.length === 4 && Math.max(dims[2], dims[3]) >= 120
      const hasCartoonCue = /speech|bubble|smile|mouth|cheek|pupil|mascot|character|hand|foot|shoe|headphone|flower/i.test(rel + ' ' + raw)
      if ((large && shapes >= 10 && !/<(?:linearGradient|radialGradient|filter)\b/i.test(raw)) || (large && hasCartoonCue && shapes >= 6)) {
        cartoonSvgClipart.push(rel + ': flat unlit code-drawn SVG cartoon/clipart (' + shapes + ' shapes)')
      }
    }
    if (!hasLoadedFont && /\.(?:css|html?|jsx|tsx)$/i.test(ext)) {
      if (
        /font(?:-family)?\s*:[^;{}]*\b(?:Arial|Georgia|Helvetica|Times New Roman|Courier New)\b/i.test(
          raw,
        )
      ) {
        unloadedSystemFonts.push(
          rel + ': uses raw system fallback font (Arial/Georgia/Helvetica/Times/Courier) with no loaded web font',
        )
      }
    }
    if (production && !allowDemo) {
      for (const m of raw.matchAll(demoPattern))
        demoCopy.push(rel + ': "' + m[0] + '"')
    }
    if (/^\.(?:html?|jsx|tsx)$/i.test(ext)) {
      const visible = raw
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      if (/^\.html?$/i.test(ext) && /<header\b/i.test(visible) && /[·|•]/.test(visible)) {
        // Conservative source hint. The browser checks visibility, separators
        // painted by CSS, and content added after the initial HTML.
        const { parse } = require('parse5')
        const pending = [parse(visible)]
        while (pending.length) {
          const node = pending.pop()
          if (node.attrs?.some(a => ['hidden', 'aria-live', 'aria-haspopup'].includes(a.name) ||
              (a.name === 'role' && ['button', 'status'].includes(a.value)))) continue
          if (['button', 'select', 'time', 'main'].includes(node.tagName)) continue
          const children = node.childNodes || []
          if (node.tagName === 'a' && children.some(c => ['img', 'svg'].includes(c.tagName))) {
            const labels = children.filter(c => ['span', 'small'].includes(c.tagName))
              .map(c => c.childNodes.filter(n => n.nodeName === '#text').map(n => n.value).join('').trim())
              .filter(Boolean)
            let parent = node.parentNode
            while (parent && parent.tagName !== 'header') parent = parent.parentNode
            if (parent && labels.length >= 2 && labels.slice(1).some(l => /[·|•]/.test(l))) {
              brandIconStamps.push(rel + ': check mark, name and static descriptor together')
              break
            }
          }
          pending.push(...children)
        }
      }
      sectionCount += [...visible.matchAll(/<(?:section|header|footer|aside|article|nav|main)\b/gi)].length
      h2Count += [...raw.matchAll(/<h2\b/gi)].length
      for (const fm of visible.matchAll(/<footer\b[^>]*>([\s\S]*?)<\/footer>/gi)) {
        const fText = fm[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
        if (fText.length >= 70) footerSubstantive = true
      }
      interactiveControls += [
        ...visible.matchAll(/<(?:button|input|select|textarea)\b|role=["'](?:tab|switch|slider|menuitem)["']/gi),
      ].length
      viewsOrPanels += [
        ...visible.matchAll(/<(?:aside|dialog)\b|data-(?:view|panel|route|tab)=|role=["']tabpanel["']|\bclass(?:Name)?=["'][^"']*\b(?:inspector|drawer|palette|sidebar|pane|workspace|timeline|modal)\b/gi),
      ].length
      if (/\b(?:search|filter|query|cmdk|command-palette)\b|type=["']search["']/i.test(visible))
        hasSearchOrFilter = true
      if (/<(?:aside|dialog)\b|\b(?:inspector|drawer|detail-pane|properties)\b/i.test(visible))
        hasInspectorOrDrawer = true
      if (/<(?:svg|canvas)\b|\b(?:sparkline|matrix|histogram|chart|waveform|timeline)\b/i.test(visible))
        hasInlineVisualizations = true
      if (/<kbd\b|⌘K|Cmd\+K|Ctrl\+K|\bshortcut/i.test(visible))
        hasCommandOrShortcuts = true
      if (!hasCustomCheckboxCss && /<input\b[^>]*type=["']?(?:checkbox|radio)["']?/i.test(visible))
        unstyledFormControls.push(rel + ': uses raw browser-default checkbox/radio without custom appearance: none styling')
      if (!hasCustomNumberCss && /<input\b[^>]*type=["']?number["']?/i.test(visible))
        unstyledFormControls.push(rel + ': uses raw input[type=number] without hiding native spinner arrows')
      for (const m of visible.matchAll(/<(?:button|a)\b[^>]*>([\s\S]*?)<\/(?:button|a)>/gi)) {
        const label = m[1].replace(/<[^>]+>/g, '').trim()
        if (/[→↗↘⟶]|&rarr;/i.test(label) && label.length >= 4 && label.length <= 60)
          decorativeArrows.push(rel + ': decorative arrow in CTA "' + label.slice(0, 40) + '"')
      }
      if (/<textPath\b/i.test(visible))
        circularTextStamps.push(rel + ': circular curved-text SVG <textPath> stamp')
      for (const m of visible.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)) {
        if (/<(?:span|em|strong)\b[^>]*(?:class|style)=/i.test(m[1]) || /<i\b[^>]*>[\s\S]+?<\/i>/i.test(m[1]))
          multiColorHeadings.push(rel + ': styled/italicized inner highlight inside H1 (keep headline single cohesive style)')
      }
    }
    if (production && /\.(html?|m?js|jsx|tsx?)$/i.test(file)) {
      if (/\b(?:window\.)?alert\s*\(/i.test(raw))
        stubs.push(rel + ': uses alert() instead of real UI feedback')
      if (/\/\/\s*(?:TODO|FIXME)\b/i.test(raw))
        stubs.push(rel + ': unresolved TODO/FIXME stub')
      if (/onclick\s*=\s*["']\s*["']/i.test(raw))
        stubs.push(rel + ': empty onclick handler')
    }
  }
  return {
    ...analyzeSourceRichness(sources, files.map((file) => path.extname(file).toLowerCase())),
    hasLoadedFont,
    totalSourceBytes,
    codeBytesWithoutDataUris,
    sectionCount,
    h2Count,
    footerSubstantive,
    cssHexColors: [...cssHexColors],
    displayItalics: [],
    demoCopy: [...new Set(demoCopy)].slice(0, 8),
    stubs: [...new Set(stubs)].slice(0, 8),
    unloadedSystemFonts: [...new Set(unloadedSystemFonts)].slice(0, 8),
    unstyledFormControls: [...new Set(unstyledFormControls)].slice(0, 8),
    headingDots: [],
    decorativeArrows: [...new Set(decorativeArrows)].slice(0, 8),
    circularTextStamps: [...new Set(circularTextStamps)].slice(0, 8),
    multiColorHeadings: [...new Set(multiColorHeadings)].slice(0, 8),
    cartoonSvgClipart: [...new Set(cartoonSvgClipart)].slice(0, 8),
    hardShadowButtons: [...new Set(hardShadowButtons)].slice(0, 8),
    brandIconStamps,
    splitHeroViolations: [],
    aiBuzzwords: [],
    microEyebrowSpam: [...new Set(microEyebrowSpam)].slice(0, 8),
    productDepth: {
      interactiveControls,
      viewsOrPanels,
      hasSearchOrFilter,
      hasInspectorOrDrawer,
      hasInlineVisualizations,
      hasCommandOrShortcuts,
      shallowLandingWarning: null,
    },
  }
}

// Composite onto white consistently with signals.signature. Retain one row
// of RGB values to measure local flatness without a second full-size image.
function computeVisualRichness({ width, height, data }) {
  const buckets = new Uint32Array(262144)
  const tones = new Uint32Array(256)
  const previous = new Uint8Array(width * 3)
  const total = Math.max(1, width * height)
  let distinctBuckets = 0, dominant = 0, chromatic = 0
  let light = 0, dark = 0, flatNeighbors = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x)
      const alpha = data[i + 3] / 255
      const r = Math.round(255 + (data[i] - 255) * alpha)
      const g = Math.round(255 + (data[i + 1] - 255) * alpha)
      const b = Math.round(255 + (data[i + 2] - 255) * alpha)
      const j = 3 * x
      if (x && y && Math.abs(r - previous[j]) <= 1 &&
          Math.abs(g - previous[j + 1]) <= 1 && Math.abs(b - previous[j + 2]) <= 1 &&
          Math.abs(r - previous[j - 3]) <= 1 && Math.abs(g - previous[j - 2]) <= 1 &&
          Math.abs(b - previous[j - 1]) <= 1) flatNeighbors++
      previous[j] = r
      previous[j + 1] = g
      previous[j + 2] = b
      const bucket = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2)
      if (++buckets[bucket] === 1) distinctBuckets++
      dominant = Math.max(dominant, buckets[bucket])
      const tone = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)
      tones[tone]++
      if (Math.max(r, g, b) - Math.min(r, g, b) >= 24) chromatic++
      else if (tone >= 225) light++
      else if (tone <= 40) dark++
    }
  }
  // Trim sparse ink and isolated highlights before measuring tonal range.
  function percentile(fraction) {
    let count = 0
    for (let tone = 0; tone < tones.length; tone++) {
      count += tones[tone]
      if (count >= total * fraction) return tone
    }
    return 255
  }
  let populatedTones = 0, majorPixels = 0
  const toneThreshold = Math.max(1, total * 0.003)
  for (const count of tones) if (count >= toneThreshold) populatedTones++
  for (let i = 0; i < buckets.length; i++) {
    if (buckets[i] >= total * 0.05) majorPixels += buckets[i]
  }
  const majorFlatShare = majorPixels / total
  const flatNeighborShare = flatNeighbors / Math.max(1, (width - 1) * (height - 1))
  const tonalSpread = (percentile(0.95) - percentile(0.05)) / 255
  const chromaticShare = chromatic / total
  const dominantFlatShare = dominant / total
  // Four-level RGB buckets merge subtle gradients near white and black.
  // Look for a contiguous run of well-represented full-resolution tones.
  // Sparse rules, text antialiasing and isolated highlights lack this coverage.
  let runLength = 0, runPixels = 0, gradedShare = 0
  for (const count of tones) {
    if (count < toneThreshold) {
      runLength = 0
      runPixels = 0
      continue
    }
    runLength++
    runPixels += count
    if (runLength >= 4) gradedShare = Math.max(gradedShare, runPixels / total)
  }
  const peakToneShare = Math.max(...tones) / total
  // Quantized ramps can skip luminance values entirely. Require substantial
  // coverage across several levels so sparse rule and text colors cannot
  // turn a monochrome wireframe into a graded surface.
  let stepCount = 0, stepPixels = 0
  for (const count of tones) {
    if (count < total * 0.05) continue
    stepCount++
    stepPixels += count
  }
  // Four or five broad tonal bands can form a complete ramp. Allow minor
  // rounding differences in four equal bands while requiring high coverage
  // and coherent regions. Sparse ink and dominant wireframe grounds fail
  // the balance test even when several distinct gray shades are present.
  const peakLimit = stepCount === 4 ? 0.27 : 0.25
  const shortRamp = (stepCount === 4 || stepCount === 5) &&
    stepPixels / total >= 0.9 && flatNeighborShare >= 0.95
  const stepped = (stepCount >= 6 || shortRamp) && stepPixels / total >= 0.75 &&
    peakToneShare <= peakLimit && tonalSpread >= 8 / 255
  if (stepped) gradedShare = Math.max(gradedShare, stepPixels / total)
  const graded = gradedShare >= 0.7 && peakToneShare <= 0.45 && flatNeighborShare >= 0.75
  // A shaded subject may occupy only part of an otherwise white or black
  // board. Measure distributed tones independently of the background peak.
  let distributedPixels = 0, distributedTones = 0
  for (const count of tones) {
    if (count < Math.max(1, total * 0.0005) || count >= total * 0.05) continue
    distributedPixels += count
    distributedTones++
  }
  const shaded = distributedTones >= 16 && distributedPixels / total >= 0.12
  const isFlatGround = !graded && !shaded && (dominantFlatShare >= 0.72 ||
    (majorFlatShare >= 0.75 && populatedTones <= 8 && flatNeighborShare >= 0.75))
  const groundKind = isFlatGround && light / total >= 0.72 ? 'flat-white'
    : isFlatGround && dark / total >= 0.72 ? 'flat-black'
      : chromaticShare >= 0.12 ? 'chromatic' : 'tonal'
  const sterilePlainCanvas = width >= 300 && height >= 300 &&
    (groundKind === 'flat-white' || groundKind === 'flat-black') &&
    isFlatGround && chromaticShare < 0.01
  const effectiveFlat = graded ? Math.min(dominantFlatShare, peakToneShare)
    : isFlatGround ? Math.max(dominantFlatShare, majorFlatShare) : dominantFlatShare
  const coverage = 1 - effectiveFlat
  const tonalFactor = Math.max(graded ? gradedShare : 0, Math.min(1, tonalSpread * 2),
    populatedTones >= 10 ? Math.min(1, (populatedTones - 2) / 22) : 0)
  const measuredScore = 0.4 * Math.min(1, chromaticShare / 0.25) +
    0.25 * Math.min(1, coverage * 2) +
    0.2 * tonalFactor * Math.min(1, coverage * 4) +
    0.15 * Math.min(1, (distinctBuckets - 1) / 12) * Math.min(1, coverage * 4)
  const shadingScore = shaded
    ? 0.35 + 0.15 * Math.min(1, distributedPixels / total)
    : 0
  const score = Math.max(measuredScore, shadingScore)
  return {
    score: +score.toFixed(3), distinctBuckets,
    chromaticShare: +chromaticShare.toFixed(5),
    tonalSpread: +tonalSpread.toFixed(5),
    dominantFlatShare: +dominantFlatShare.toFixed(5),
    groundKind, sterilePlainCanvas,
  }
}

// Two lookbacks catch antialiased dividers. Merge adjacent peaks before
// measuring the cadence of repeated horizontal rules.
function detectLayoutSkeleton({ width, height, data }) {
  const horizontal = new Uint32Array(height)
  const vertical = new Uint32Array(width)
  const previous = new Float64Array(width)
  const older = new Float64Array(width)
  for (let y = 0; y < height; y++) {
    let left = 0, fartherLeft = 0
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x)
      const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
      const value = 255 + (lum - 255) * data[i + 3] / 255
      if (y && Math.max(Math.abs(value - previous[x]), y > 1 ? Math.abs(value - older[x]) : 0) >= 6) horizontal[y]++
      if (x && Math.max(Math.abs(value - left), x > 1 ? Math.abs(value - fartherLeft) : 0) >= 6) vertical[x]++
      older[x] = previous[x]
      previous[x] = value
      fartherLeft = left
      left = value
    }
  }
  const top = horizontal.findIndex((count, y) =>
    y >= height * 0.025 && y <= height * 0.24 && count >= width * 0.72)
  const split = vertical.findIndex((count, x) =>
    x >= width * 0.55 && x <= width * 0.92 && count >= height * 0.52)
  const hasTopbarRule = top >= 0
  const hasRightInspectorSplit = split >= 0
  const rows = []
  const rowWidth = hasRightInspectorSplit ? split : width
  let lastEdge = -Infinity
  for (let y = Math.max(1, top + 8); y < height; y++) {
    // Aligned navigation labels and cell text can produce a secondary
    // cadence. Prefer edges spanning most of the table's usable width.
    if (horizontal[y] < rowWidth * 0.5) continue
    if (y - lastEdge > 6) rows.push(y)
    lastEdge = y
  }
  const gaps = rows.slice(1).map((y, index) => y - rows[index])
  const median = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)]
  const hasTabularRows = rows.length >= 4 && median >= 10 &&
    gaps.filter((gap) => Math.abs(gap - median) <= Math.max(3, median * 0.2)).length >= gaps.length * 0.6
  const isTopbarTableInspector = hasTopbarRule && hasTabularRows && hasRightInspectorSplit
  const signature = [hasTopbarRule && 'topbar', hasTabularRows && 'table',
    hasRightInspectorSplit && 'right-inspector'].filter(Boolean).join('+') || 'other'
  return { hasTopbarRule, hasTabularRows, hasRightInspectorSplit, isTopbarTableInspector, signature }
}

// Objective advisory read of a static board. Measures dimensions, surface,
// layout structure, and SVG legibility without imposing aesthetic taste rules.
function inspect(file, source) {
  const { width, height, data } = diagnosticPng(file)
  const findings = []
  const rows = []
  if (source) {
    const svg = fs.readFileSync(source, 'utf8')
    const stack = [{}]
    const length = (value) => Number(String(value || '').replace(/px$/i, ''))
    for (const [, close, element, raw, text] of svg.matchAll(
      /<(\/?)(svg|g|text|tspan)\b([^>]*)>([^<]*)/gi,
    )) {
      if (close) {
        if (stack.length > 1) stack.pop()
        continue
      }
      const attrs = Object.fromEntries(
        Array.from(raw.matchAll(/([\w-]+)\s*=\s*(["'])(.*?)\2/gs), (m) => [
          m[1],
          m[3],
        ]),
      )
      const a = { ...stack.at(-1) }
      for (const field of ['font-size', 'font-family'])
        if (attrs[field]) a[field] = attrs[field]
      for (const decl of (attrs.style || '').split(';')) {
        const [key, value] = decl.split(':').map((x) => x.trim())
        if (value && ['font-size', 'font-family'].includes(key)) a[key] = value
      }
      if (!raw.trimEnd().endsWith('/')) stack.push(a)
      const size = length(a['font-size'])
      if (!size || !text.trim() || !/^(text|tspan)$/i.test(element)) continue
      rows.push({ label: text.trim().slice(0, 55), size })
    }
    const tiny = rows.filter((r) => r.size < 11)
    if (tiny.length)
      findings.push({ pattern: 'tiny-text', evidence: tiny.slice(0, 6) })
  }
  const surface = require('./surface').measure({ width, height, data })
  const visualRichness = computeVisualRichness({ width, height, data })
  const layoutSkeleton = detectLayoutSkeleton({ width, height, data })
  const signals = findings.map((f) => f.pattern)
  return {
    width,
    height,
    surface,
    visualRichness,
    layoutSkeleton,
    explicitTextRows: rows.length,
    findings,
    slopScore: {
      level: signals.length ? 'watch' : 'clean',
      signals,
    },
    limits:
      'Objective measurements only. Aesthetic quality, style fidelity, typography, color harmony, and usability are evaluated directly against the live Style Brief, Product Map, and design foundations.',
  }
}
module.exports = {
  inspect,
  inspectBoard: inspect,
  scanSource,
  computeVisualRichness,
  detectLayoutSkeleton,
  analyzeSourceRichness,
}
