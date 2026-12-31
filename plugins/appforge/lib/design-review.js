// Read what a visitor can see. These are editing checks, not a classifier of authorship.
// This function runs in the browser. Evidence pages are deliberately outside the two public surfaces.
function readSurface(selector, observe, alignedSymbols) {
  const root = document.querySelector(selector || 'body')
  if (!root) throw Error('Missing visible surface ' + selector)
  const bounds = root.getBoundingClientRect()
  const hidden = (el) =>
    !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
    !!el.closest('defs,clipPath,mask,symbol,pattern,script,style,title,noscript,template,metadata,desc')
  const visible = (el) => {
    const box = el.getBoundingClientRect()
    return (
      box.width > 1 &&
      box.height > 1 &&
      box.right > bounds.left &&
      box.left < bounds.right &&
      box.top < bounds.bottom &&
      box.bottom > bounds.top &&
      !hidden(el)
    )
  }
  const clean = (s) =>
    String(s || '')
      .replace(/[\u200b\u00ad\ufeff]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  const media = [],
    words = [],
    features = {},
    repeated = new Map(),
    content = new Map()
  const add = (name) => {
    features[name] = (features[name] || 0) + 1
  }
  const els = [root, ...root.querySelectorAll('*')]
  const craft = observe?.({ root, clean, visible, hidden })
  // A stroked path can be an unlabelled arrow even with no icon font,
  // descriptive class, title or text. Check the two wings and the shaft.
  // Ambiguous marks stay with the visual reviewer.
  function hasArrow(svg) {
    const strokes = [...svg.querySelectorAll('path,line,polyline')]
    if (strokes.length > 5) return false
    const segments = []
    function segment(a, b) {
      if (Math.hypot(a.x - b.x, a.y - b.y) > 0) segments.push([a, b])
    }
    for (const stroke of strokes) {
      const style = getComputedStyle(stroke)
      if (style.stroke === 'none' || hidden(stroke)) continue
      let n
      try {
        n = stroke.getTotalLength()
      } catch {
        continue
      }
      if (!(n > 0)) continue
      const point = (t) => stroke.getPointAtLength(t).matrixTransform(stroke.getScreenCTM())
      // Measure straight pieces and ignore curved outlines.
      function split(t, u, depth) {
        const a = point(t),
          b = point(u),
          m = point((t + u) / 2)
        const deviation = Math.hypot(m.x - (a.x + b.x) / 2, m.y - (a.y + b.y) / 2)
        if (deviation < 0.12) {
          segment(a, b)
          return
        }
        if (depth < 6) {
          split(t, (t + u) / 2, depth + 1)
          split((t + u) / 2, u, depth + 1)
        }
      }
      split(0, n, 0)
      if (segments.length > 44) return false
    }
    if (segments.length < 3) return false
    // At a tip three straight lines meet, two symmetrically off axis.
    for (const edge of segments)
      for (const tip of edge) {
        const vectors = []
        for (const [a, b] of segments) {
          const close = (p) => Math.hypot(tip.x - p.x, tip.y - p.y) <= 1.05
          const end = close(a) ? b : close(b) ? a : null
          if (!end) continue
          const dx = end.x - tip.x,
            dy = end.y - tip.y,
            dist = Math.hypot(dx, dy)
          if (dist > 1.3) vectors.push([dx / dist, dy / dist])
        }
        for (const [x, y] of vectors) {
          const wings = vectors.filter(([a, b]) => a * x + b * y > 0.38 && a * x + b * y < 0.94)
          if (wings.some(([a, b]) => a * y - b * x > 0) && wings.some(([a, b]) => a * y - b * x < 0))
            return true
        }
      }
    return false
  }
  // Separate ordinary controls, active focus and actual data grids from
  // long decorative strokes. Count one shared boundary only once per view.
  const strokes = new Map()
  function noteRule(el, y) {
    const view = el.closest('[data-uses] > *') || root
    let list = strokes.get(view)
    if (!list) strokes.set(view, (list = []))
    if (list.length < 8 && list.every((a) => Math.abs(a - y) > 2)) list.push(Math.round(y))
  }
  const painted = (c) => c && c !== 'transparent' && c !== 'rgba(0, 0, 0, 0)'
  for (const [index, el] of els.entries()) {
    if (el instanceof SVGElement && !el.matches('svg,text,tspan,image,foreignObject')) continue
    const box = el.getBoundingClientRect()
    const thin = box.height > 0 && box.height <= 2 && box.width >= 100
    if (
      !visible(el) &&
      !(
        thin &&
        !hidden(el) &&
        box.top >= bounds.top &&
        box.bottom <= bounds.bottom &&
        box.right > bounds.left &&
        box.left < bounds.right
      )
    )
      continue
    const style = getComputedStyle(el)
    const isDataRow =
      style.display.includes('grid') &&
      el.childElementCount > 1 &&
      box.height <= parseFloat(style.fontSize) * 3.2 &&
      !el.matches('section,header,footer,article') &&
      el.parentElement?.childElementCount > 1 &&
      style.gridTemplateColumns.split(' ').length > 1
    const excludeRule =
      isDataRow ||
      el.closest(
        'table,[role=grid],[role=row],[role=table],input,select,textarea,button,[role=button],svg,:focus-visible',
      )
    if ((thin || box.width >= 120 || el.matches('hr,[role=separator]')) && !excludeRule) {
      if (
        (thin || el.matches('hr,[role=separator]')) &&
        box.width > box.height * 8 &&
        (painted(style.backgroundColor) || parseFloat(style.borderBlockWidth) > 0)
      )
        noteRule(el, box.top)
      else if (
        box.width >= 120 &&
        parseFloat(style.borderLeftWidth) === 0 &&
        parseFloat(style.borderRightWidth) === 0
      ) {
        for (const [side, y] of [
          ['Top', box.top],
          ['Bottom', box.bottom],
        ]) {
          const width = parseFloat(style['border' + side + 'Width'])
          if (width > 0 && width <= 2 && painted(style['border' + side + 'Color'])) noteRule(el, y)
        }
      }
    }
    const control = el.closest(
      'a,button,summary,[role="button"],[role="tab"],[role="link"],[role="menuitem"]',
    )
    const direction = () => control && craft?.direction(control)
    const addArrow = (name) => {
      const label = direction()
      if (label) features.directionalControl ||= label
      else add(name)
    }
    const pair = { before: '', after: '' }
    content.set(el, pair)
    const stateCue = el.closest(
      '[aria-current]:not([aria-current="false"]),[role="tab"][aria-selected="true"],:focus-visible',
    )
    for (const pseudo of ['::before', '::after']) {
      const ps = getComputedStyle(el, pseudo)
      if (ps.display === 'none' || ps.visibility !== 'visible' || ps.opacity === '0') continue
      const value = ps.content
      if (/^["']/.test(value) && value.length > 2 && value.length <= 500)
        pair[pseudo.slice(2)] = value.slice(1, -1)
      if (value === '""' || pair[pseudo.slice(2)]) craft?.pseudo(el, ps, pair[pseudo.slice(2)], pseudo)
      // Some layouts use an empty pseudo-element for every horizontal rule.
      if (
        !excludeRule &&
        value === '""' &&
        parseFloat(ps.width) >= 120 &&
        parseFloat(ps.height) <= 2 &&
        ((parseFloat(ps.height) > 0 && painted(ps.backgroundColor)) ||
          ['Top', 'Bottom'].some(
            (side) => parseFloat(ps['border' + side + 'Width']) > 0 && painted(ps['border' + side + 'Color']),
          ))
      )
        noteRule(el, pseudo === '::before' ? box.top : box.bottom)
      if (
        value === '""' &&
        el.closest('nav,header,button,h1,h2,h3,[role="navigation"]') &&
        parseFloat(ps.width) > 12 &&
        parseFloat(ps.height) <= 2.5 &&
        ((parseFloat(ps.height) > 0 && ps.backgroundColor !== 'rgba(0, 0, 0, 0)') ||
          parseFloat(ps.borderBottomWidth) > 0)
      )
        add(stateCue ? (el.closest(':focus-visible') ? 'focusLine' : 'stateLine') : 'drawnRule')
      // A rotated square with two adjacent painted edges is a common
      // arrowhead that leaves no text or SVG for the ordinary scan.
      if (value === '""' && ps.transform !== 'none' && el.closest('a,button,[role="button"],[role="link"]')) {
        const w = parseFloat(ps.width),
          h = parseFloat(ps.height)
        const edges = ['Top', 'Right', 'Bottom', 'Left'].map(
          (side) =>
            parseFloat(ps['border' + side + 'Width']) > 0 &&
            ps['border' + side + 'Color'] !== 'rgba(0, 0, 0, 0)',
        )
        const matrix = new DOMMatrix(ps.transform)
        if (
          w >= 3 &&
          w <= 32 &&
          Math.abs(w - h) < 2 &&
          edges.filter(Boolean).length === 2 &&
          edges.some((v, i) => v && edges[(i + 1) % 4]) &&
          Math.abs(Math.abs(matrix.a) - Math.abs(matrix.b)) < 0.08 &&
          Math.abs(matrix.a) > 0.2
        )
          addArrow('drawnArrow')
      }
    }
    const raw = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.data)
      .join(' ')
    const copy = clean(raw)
    const nav = el.closest('nav,header,[role="navigation"],[role="tablist"],[role="menu"]')
    const heading = el.closest('h1,h2,h3,h4,h5,h6,[role="heading"]')
    if (!control) craft?.visit(el, style, box, copy, heading)
    else {
      if (control === el) craft?.control(el, style, box, copy)
      craft?.navigation(el, control, style, box)
    }
    // Board studies can draw an action as a plain span outside navigation.
    const line = style.textDecorationLine.includes('underline') && painted(style.textDecorationColor)
    if ((nav || heading || control || line || el.matches('u')) && clean(el.textContent)) {
      // The bottom of a whole row in a header is a divider. Inspect the
      // label itself, including static menu labels in board studies.
      const rule =
        Boolean(heading || (nav && (control || copy || style.display.startsWith('inline')))) &&
        !el.closest('table,[role="grid"],[role="row"]') &&
        parseFloat(style.borderBottomWidth) > 0 &&
        style.borderBottomColor !== 'rgba(0, 0, 0, 0)' &&
        style.borderBottomWidth !== style.borderTopWidth &&
        box.height < parseFloat(style.fontSize) * 3.2
      // Links inside running text need a persistent non-colour cue.
      if (
        (line || rule) &&
        !el.matches('nav,header,[role="navigation"]') &&
        !(control?.matches('a[href]') && !heading && el.closest('p,blockquote,figcaption,td,dd')) &&
        (nav || heading || !el.closest('p,li,blockquote,article,footer,figcaption,small,td,dd'))
      )
        add(el.closest(':focus-visible') ? 'focusLine' : stateCue || direction() ? 'stateLine' : 'labelLine')
      else if (line && !el.closest(':focus-visible')) add('inlineLine')
    }
    // A control may only be drawn as a span in a static study. Record the
    // local edges before flattening the text so the next unrelated caption
    // cannot make a button arrow look like a route or change in a quantity.
    const arrow = /[→↗↘↓←↑↖↙↔⇢⇠⇡⇣➜➝➞➟➔➤➙➡⬅⬆⬇❯❮⟵⟶⟷⟹⟼⮕]/u
    if (control || arrow.test(copy + pair.before + pair.after)) {
      const phrase =
        control || heading || (copy.length === 1 && el.matches('span,i,b,em') ? el.parentElement : el)
      const label = clean(pair.before + (phrase || el).textContent + pair.after).replace(/\uFE0F/g, '')
      if (
        control &&
        (/^(?:[›‹»«><❭❬]|[-=]+>|<[-=]+)$/.test(clean(pair.before + pair.after)) ||
          /^[›‹»«><❭❬]$/.test(label) ||
          /(?:\s[›‹]|[›‹]\s)$/.test(label))
      )
        addArrow('arrowIcon')
      for (const c of [label.at(0), label.at(-1)]) {
        if (!arrow.test(c)) continue
        const key = direction() ? 'directionalArrows' : 'terminalArrows'
        if (!features[key]?.includes(c)) features[key] = (features[key] || '') + c
      }
    }
    if (el === control || el.matches('svg,img,[role="img"]')) {
      const label = clean(
        [el.getAttribute('aria-label'), el.getAttribute('title'), el.getAttribute('alt')]
          .filter(Boolean)
          .join(' '),
      )
      const name = [
        el.id,
        el.getAttribute('class'),
        el.getAttribute('src'),
        el.querySelector('use')?.getAttribute('href'),
      ]
        .filter(Boolean)
        .join(' ')
      const caption = el === control ? clean(el.textContent) : ''
      const search = el.closest('form,[role="search"]')
      const findControl =
        search?.querySelector('input[type="search"],[role="searchbox"]') &&
        /search|найти|поиск|искать/iu.test([label, caption, control?.getAttribute('aria-label')].join(' '))
      if (
        /^(?:крупнее|поближе|увеличить|приблизить|смотреть (?:ближе|крупнее)|показать (?:крупнее|деталь)|рассмотреть (?:ближе|поближе)|zoom(?: in)?|view (?:detail|close[ -]?up)|enlarge)(?:[.!]|$)/iu.test(
          caption,
        ) ||
        /^(?:приблизить|увеличить)\s+(?:фото|сним|детал|изображ|фрагмент|край|стык|шов)/iu.test(caption) ||
        /(?:приблизить|увеличить (?:фото|изображ|деталь)|показать крупнее|zoom[ -]?in|enlarge (?:image|photo))/iu.test(
          label,
        ) ||
        (!findControl && /(?:^|[\s_./#-])(?:zoom|loupe|magnify)(?:$|[\s_./#-])/i.test(name))
      )
        add('zoomControl')
      if (
        /(?:^|[\s_./#-])(?:arrow(?:right|left|up|down)?|chevron|caret)(?:$|[\s_./#-])/i.test(name) ||
        /^(?:стрелка|arrow|chevron)/iu.test(label)
      )
        addArrow('arrowIcon')
      if (
        el === control &&
        el.querySelector('img,svg') &&
        !clean(el.textContent) &&
        /^(?:предыдущ|следующ|next|prev)/iu.test(label)
      )
        addArrow('carousel')
    }
    if (copy && !el.matches('textarea,select,option')) {
      if (parseFloat(style.fontSize) < 11) add('minute')
      if (
        copy.length > 2 &&
        copy.length < 48 &&
        (style.textTransform === 'uppercase' ||
          (copy === copy.toUpperCase() && copy !== copy.toLowerCase())) &&
        parseFloat(style.letterSpacing) > parseFloat(style.fontSize) * 0.055
      )
        add('tracked')
    }
    if (el.matches('input,textarea') && !el.value && el.placeholder) pair.placeholder = el.placeholder
    if (
      el.matches('h1,h2,[role="heading"]') &&
      [...el.children].some((child) => {
        const s = getComputedStyle(child)
        return s.color !== style.color || s.fontStyle !== style.fontStyle || s.backgroundClip === 'text'
      })
    )
      add('isolatedEmphasis')
    if (el.matches('a[href="#"],a[href=""],a[href^="javascript:void"]') && !el.getAttribute('role'))
      add('emptyLink')
    if (box.width > 125 && box.height > 80 && style.backgroundColor !== 'rgba(0, 0, 0, 0)') {
      const k = [Math.round(box.width / 10), Math.round(box.height / 10), style.borderTopLeftRadius].join(',')
      repeated.set(k, (repeated.get(k) || 0) + 1)
      if (parseFloat(style.borderTopLeftRadius) > 6) add('roundedPanel')
    }
    if (parseFloat(style.borderLeftWidth) > 2 && style.borderLeftColor !== style.borderRightColor)
      add('sideStripe')
    if (style.backdropFilter !== 'none') add('glass')
    if (style.backgroundImage.includes('gradient(')) add('gradient')
    if (el.matches('svg')) {
      if (control && box.width <= 105 && box.height <= 105 && hasArrow(el)) addArrow('drawnArrow')
      if (el.querySelector('ellipse') && el.querySelector('feGaussianBlur')) add('ellipseBlur')
      if (el.querySelector('linearGradient,radialGradient')) add('shadedSvg')
      if (el.querySelectorAll('circle').length > 65 || el.querySelector('feTurbulence')) add('texture')
      const uses = el.querySelectorAll('use')
      if (uses.length >= 4 && alignedSymbols && !features.repeatGlyph) {
        const alignment = alignedSymbols(
          [...uses]
            .slice(0, 128)
            .filter(visible)
            .map((v) => v.outerHTML),
        )
        if (alignment) features.repeatGlyph = alignment
      }
    }
    const src = el.currentSrc || (el.matches('image') ? el.href?.baseVal : '')
    const bg = [...style.backgroundImage.matchAll(/url\((["']?)(.*?)\1\)/gi)].map((m) => m[2])
    for (const url of [src, ...bg]) {
      if (!url) continue
      let file
      try {
        const u = new URL(url, document.baseURI)
        if (u.origin !== location.origin) continue
        file = decodeURIComponent(u.pathname.slice(1))
      } catch {
        continue
      }
      const rect = [box.left - bounds.left, box.top - bounds.top, box.width, box.height].map(Math.round)
      media.push({
        file,
        index,
        rect,
        background: url !== src,
        ...(el.naturalWidth ? { intrinsic: [el.naturalWidth, el.naturalHeight] } : {}),
      })
    }
  }
  // Follow the text flow, including a phrase split across nested spans.
  // Keep the continuous text for copy review. A separator in one record
  // must not join the next two records into a single decorative label.
  const breaks = new Set()
  function read(el) {
    const record = el.matches(
      'br,p,li,tr,pre,code,math,[role=math],[role=row],[role=listitem],[role=option],[data-uses] > *',
    )
    if (record) breaks.add(words.length)
    const pair = content.get(el)
    if (pair?.before) words.push(pair.before)
    if (pair?.placeholder) words.push(pair.placeholder)
    for (const n of el.childNodes) {
      if (n.nodeType === 1) read(n)
      else if (n.nodeType === 3 && pair && !el.matches('textarea,select,option') && clean(n.data))
        words.push(n.data)
    }
    if (pair?.after) words.push(pair.after)
    if (record) breaks.add(words.length)
  }
  read(root)
  if (breaks.size || words.some((word) => /[·•∙●]/u.test(word))) {
    let start = 0
    breaks.add(words.length)
    for (const end of breaks) {
      const row = clean(words.slice(start, end).join(' '))
      start = end
      if (/[·•∙●]/u.test(row)) (features.dotRows ||= []).push(row)
      if ((row.match(/[→↗↘↓←↑•·/]/gu) || []).length < 3) continue
      ;(features.separatorGroups ||= []).push(row)
    }
    features.separatorGroups ||= []
    features.dotRows ||= []
  }
  // Inspect the visible panel, including unlabelled overlays implemented with
  // a fixed backdrop. Ignore templates, background decoration and inline help.
  const semantic = 'dialog:modal,[aria-modal="true"],[role="dialog"],[role="alertdialog"]'
  const candidates = semantic + ',.overlay,.popup,[id*="modal" i],[class*="modal" i],[class*="dialog" i]'
  for (const layer of root.querySelectorAll(candidates)) {
    if (hidden(layer)) continue
    const labelled = layer.matches(semantic)
    if (
      !layer.matches('dialog:modal,[aria-modal="true"]') &&
      !['fixed', 'absolute'].includes(getComputedStyle(layer).position)
    )
      continue
    const inputs = 'button,form,input,select,textarea,[role=button]'
    if (!labelled && !layer.querySelector(inputs)) continue
    let panel = layer
    const outer = layer.getBoundingClientRect()
    if (outer.width >= innerWidth - 3 && outer.height >= innerHeight - 3) {
      const content = Array.from(layer.children).filter((el) => !hidden(el) && el.querySelector(inputs))
      if (content.length === 1) panel = content[0]
    }
    const box = panel.getBoundingClientRect()
    if (box.width <= 1 || box.height <= 1) continue
    if (box.bottom <= 0 || box.top >= innerHeight || box.right <= 0 || box.left >= innerWidth) continue
    const centre =
      box.left > 3 &&
      innerWidth - box.right > 3 &&
      box.top > 3 &&
      innerHeight - box.bottom > 3 &&
      Math.abs(box.left + box.right - innerWidth) < innerWidth * 0.22 &&
      Math.abs(box.top + box.bottom - innerHeight) < innerHeight * 0.32
    if (!centre && (!labelled || features.overlay?.centre)) continue
    features.overlay = {
      centre,
      title:
        clean(
          panel.querySelector('h1,h2,h3,[role=heading]')?.innerText ||
            panel.getAttribute('aria-label') ||
            layer.getAttribute('aria-label'),
        ).slice(0, 68) || layer.localName,
    }
  }
  craft?.finish(features)
  const most = [...strokes.values()].sort((a, b) => b.length - a.length)[0]
  if (most?.length) features.sectionRules = most.slice(0, 8)
  features.similarBoxes = Math.max(0, ...repeated.values())
  return { text: clean(words.join(' ')), features, media, origin: [bounds.x, bounds.y] }
}

// Playwright serialises a function without its closure. Supply both readers
// in one evaluation so they share the same visible elements and CSS values.
// Four uses can represent four different symbols or a construction drawing.
// Flag only one symbol repeated in a row at equal scale, not every <use>.
function alignedUses(tags) {
  const groups = new Map()
  for (const tag of tags) {
    const props = Object.fromEntries(
      [...tag.matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g)].map((m) => [m[1], m[2]]),
    )
    const ref = props.href || props['xlink:href']
    if (!ref || !ref.startsWith('#')) continue
    const transform = props.transform || ''
    const shift = /translate\(\s*([-+.\deE]+)(?:[,\s]+([-+.\deE]+))?\s*\)/
    const [, dx = 0, dy = 0] = transform.match(shift) || []
    const x = Number(props.x || 0) + Number(dx),
      y = Number(props.y || 0) + Number(dy)
    if (!Number.isFinite(x + y)) continue
    const key = [ref, props.width, props.height, transform.replace(shift, '').trim()].join('|')
    for (const [axis, value, offset] of [
      ['row', y, x],
      ['column', x, y],
    ]) {
      const id = key + '|' + axis + value
      const offsets = groups.get(id) || new Set()
      offsets.add(offset)
      if (offsets.size >= 4) return ref.slice(0, 48) + ' in one ' + axis + ' (4+)'
      groups.set(id, offsets)
    }
  }
}
const observe = require('./surface-craft')
function readPage(page, selector) {
  return page.evaluate(`(${readSurface})(${JSON.stringify(selector)}, ${observe}, ${alignedUses})`)
}

// Chromium rounds the document size to integral pixels. A panel ending at
// e.g. 1532.125 can lose its final row when Playwright clamps to that size.
async function sheetPixels(page, clip) {
  const image = await page.screenshot({ clip, fullPage: true, animations: 'disabled', caret: 'hide' })
  if (image.readUInt32BE(16) === clip.width && image.readUInt32BE(20) === clip.height) return image
  const session = await page.context().newCDPSession(page)
  try {
    const { data } = await session.send('Page.captureScreenshot', {
      format: 'png',
      clip: { ...clip, scale: 1 },
      captureBeyondViewport: true,
    })
    const bytes = Buffer.from(data, 'base64')
    if (bytes.readUInt32BE(16) !== clip.width || bytes.readUInt32BE(20) !== clip.height)
      throw Error('Clipped sheet capture')
    return bytes
  } finally {
    await session.detach()
  }
}
// Count pixels actually affected by a photo. A request, file on disk or
// a covered, tiny or transparent image is insufficient evidence.
async function capture(page, selector, clip, bytes) {
  const out = await readPage(page, selector)
  const images = out.media.filter(
    (m) => /\.(png|jpe?g|avif|webp)$/i.test(m.file) && m.rect[1] < clip.height && m.rect[0] < clip.width,
  )
  if (!images.length) return out
  const { PNG } = require('pngjs')
  const original = PNG.sync.read(bytes)
  const files = [...new Set(images.map((m) => m.file))]
  // Only test the largest plausible images. Decorative icons need no second capture.
  const tests = files
    .map((file) => images.filter((m) => m.file === file))
    .filter((group) => group.some(({ rect: [, , w, h] }) => w * h >= clip.width * clip.height * 0.01))
    .sort((a, b) => area(b) - area(a))
    .slice(0, 5)
  function area(group) {
    return group.reduce((n, { rect: [, , w, h] }) => n + w * h, 0)
  }
  for (const rows of tests) {
    const saved = await page.evaluate(
      ({ selector, rows }) => {
        const root = document.querySelector(selector),
          els = [root, ...root.querySelectorAll('*')]
        const saved = []
        for (const row of rows) {
          const el = els[row.index]
          // A layered background cannot prove which bitmap supplied the pixels.
          if (row.background && [...getComputedStyle(el).backgroundImage.matchAll(/url\(/g)].length !== 1)
            continue
          saved.push([row.index, el.getAttribute('style')])
          el.style.setProperty(
            row.background ? 'background-image' : 'visibility',
            row.background ? 'none' : 'hidden',
            'important',
          )
        }
        return saved
      },
      { selector, rows },
    )
    if (!saved.length) continue
    let hidden
    try {
      hidden = PNG.sync.read(await sheetPixels(page, clip))
    } finally {
      await page.evaluate(
        ({ selector, saved }) => {
          const root = document.querySelector(selector),
            els = [root, ...root.querySelectorAll('*')]
          for (const [index, style] of saved.reverse()) {
            // Flush pending CSSOM changes before restoring attribute absence.
            els[index].setAttribute('style', style ?? '')
            if (style === null) els[index].removeAttribute('style')
          }
        },
        { selector, saved },
      )
    }
    for (const row of rows) {
      if (!saved.some(([i]) => i === row.index)) continue
      const [x, y, w, h] = row.rect
      let count = 0
      for (let j = Math.max(0, y); j < Math.min(y + h, clip.height); j++)
        for (let i = Math.max(0, x); i < Math.min(x + w, clip.width); i++) {
          const k = 4 * (j * clip.width + i)
          if (
            Math.abs(original.data[k] - hidden.data[k]) +
              Math.abs(original.data[k + 1] - hidden.data[k + 1]) +
              Math.abs(original.data[k + 2] - hidden.data[k + 2]) >
            30
          )
            count++
        }
      row.share = +((100 * count) / (clip.width * clip.height)).toFixed(2)
    }
  }
  return out
}
const cues = [
  [
    'sample-caption',
    /(?:приведен[ыао]?|указан[ыао]?|показан[ыао]?)\s+(?:только\s+)?для примера|(?:for (?:illustrative|demonstration) purposes only|sample data only|placeholder (?:content|text|image))|(?:расписание|каталог|интерфейс|пример|цены|schedule|booking)\s*[\/·|—]\s*(?:пример|демо|example|sample|demo)/iu,
  ],
  [
    'design-notes',
    /(?:в подписях|в заголовках|в интерфейсе|в мелком кегле|в ценах).{0,55}(?:не используем|не применяем|не ставим|используем только)|(?:рабочее название|на этом макете|в этом макете|для демонстрации макета|место для (?:фото|логотипа)|этот блок показывает|добавьте сюда свой|здесь будет (?:фото|текст)|this mockup (?:shows|demonstrates)|insert (?:your )?(?:logo|text|image) here|your (?:logo|brand) here)/iu,
  ],
  [
    'filler',
    /lorem ipsum|dolor sit amet|рыбный текст|текст[- ]заглушка|\{\{\s*(?:name|title|price|date)\s*\}\}/iu,
  ],
  [
    'tutorial',
    /(?:нажмите|нажми|коснись|коснитесь|кликните|тапните|щёлкните|проведите пальцем|click|tap|press|swipe)(?:\s+на)?\s+[^.!?]{1,48}?(?:,?\s+чтобы|\s+to\s+(?:see|view|discover|select|reveal))[^.!?]{0,60}/iu,
  ],
  [
    'inspection-prompt',
    /(?:приблизить|увеличить|приблизьте|рассмотреть|разглядеть)\s+(?:этот\s+)?(?:край|стык|шов|детал[ьи]|фрагмент|снимок|фотографию|поближе|крупнее)|(?:zoom in (?:on|to)|view (?:a )?close[ -]?up of|inspect the (?:edge|seam))\b/iu,
  ],
  ['arrow-glyph', /[→↗↘↓←↑↖↙↔⇢⇠⇡⇣➜➝➞➟➔➤➙➡⬅⬆⬇❯❮⟵⟶⟷⟹⟼⮕]/u],
  [
    'slogan',
    /раскрой(?:те)? (?:весь )?свой потенциал|решения для (?:вашего бизнеса|любых задач)|ваш (?:над[её]жный )?партн[её]р в мире|добро пожаловать в мир|будущее начинается здесь|unlock your (?:full )?potential|elevate your (?:experience|business)|where (?:\w+) meets (?:\w+)|seamless experiences?/iu,
  ],
]
const soft = [
  [
    'verify-scarcity',
    /(?:остал(?:ось|ись|ся|ась)|всего)\s+\d{1,3}\s+(?:мест|шт|слот|билет)|последн(?:ие|ее)\s+(?:мест|шанс)|only \d+ (?:seats?|spots?|left|tickets?)|selling fast|last chance/iu,
  ],
  [
    'verify-number',
    /(?:\d{1,3}[ ,.]?0{2,3}\+|(?:99|100)(?:[.,]\d)?\s*%|[45][.,]\d\s*(?:из|\/|of)\s*5)|(?:доверяют|выбрали|trusted by)\s+[\d ,.]+/iu,
  ],
  [
    'reading-cue',
    /(?:прокрутите|листайте|скролльте|пролистните)\s+(?:вниз|вправо|дальше)|(?:смотрите|рассмотрите) (?:детали|ближе)|scroll (?:down|to explore)|swipe (?:left|right)|hover (?:to|over)/iu,
  ],
  ['counter', /(?:^|[^\d])0[1-9]\s*(?:[—–/]|из|of)\s*0?[2-9](?=\D|$)/iu],
  [
    'rhetoric',
    /(?:не просто|больше, чем)\s+[^.!?]{1,65},?\s+(?:это|а|но)\s|not just [^.!?]{1,50}(?:but|it.s)/iu,
  ],
  ['furniture', /(?:[→↗↘↓←↑•·/].{1,48}){3}/u],
]
// A user's later direction belongs only to the reviewed slot. Internal review
// text must never authorise the same placeholder or device it asks to remove.
function instructions(state, slot) {
  const selected = state.selectedKitId?.replace(/^kit-/, 'brand-')
  const id = slot || selected
  const notes = [
    state.brief,
    ...(state.designNotes?.[id] || []),
    ...(!slot && selected ? [state.kitNotes] : []),
  ]
  return [...new Set(notes.filter(Boolean).reverse())].reverse().join('\n')
}
const arrow = /(?<!\p{L})(?:стрел(?:оче?к|ок|к)\p{L}*|arrows?|chevrons?|carousels?|карусел\p{L}*)(?!\p{L})/iu
const zoom =
  /(?<!\p{L})(?:луп[аыу]|приблиз(?:ить|ьте|ь)|приближен(?:и[еяю]|ии|ием)|приближать|масштабирован\p{L}*|увелич(?:ить|ени[ея])\s+(?:фото|сним|образ|изображ|детал)\p{L}*|зум\p{L}*|zoom(?:ing)?|magnif\p{L}*|loupe)(?!\p{L})/iu
const topics = {
  'inspect-task-dialog':
    /(?:мод[ае]льн\p{L}*\s+(?:окн|окон)|модал(?:к|ок)|всплывающ\p{L}*\s+(?:окн|окон)|\b(?:modals?|pop[ -]?ups?|dialogs?|dialog boxes)\b)/iu,
  'inspect-opening-colours':
    /(?:бежев|(?:кремов|молочн|т[её]пл)\p{L}* (?:фон|подложк)|слонов\p{L}* кост|\b(?:beige|cream (?:paper|background)|ivory|warm paper|off[ -]white)\b)/iu,
  'inspect-italic-heading': /(?:курсив|\bitalics?\b)/iu,
  'dot-separator':
    /(?:точ(?:ки|ек|ку|к[ао]ми|к[ау])\s+(?:между|вместо|как разделител)|точ(?:ечн|к[иа]-)\p{L}*\s*разделител|разделител\p{L}*\s+точк|middle dots?|separator dots?|(?:dot|bullet) separators?)/iu,
  'arrow-glyph': arrow,
  'arrow-icon': arrow,
  'carousel-nav': arrow,
  'inspect-arrow-path': arrow,
  'inspect-directional-control': arrow,
  'label-underline': /(?<!\p{L})(?:подч[её]рк(?:ив|ну)\p{L}*|underlin(?:e[ds]?|ing))(?!\p{L})/iu,
  'zoom-control': zoom,
  'inspection-prompt': zoom,
  'inspect-outlined-links':
    /(?<!\p{L})(?:обвод(?:к|о)\p{L}*|рам(?:ок|к)\p{L}*\s+(?:вокруг\s+|у\s+|на\s+)?(?:кноп|ссыл)\p{L}*|(?:outlined?|bordered)\s+(?:buttons?|links?)|(?:button|link)\s+(?:outlines?|borders?))(?!\p{L})/iu,
  'inspect-filled-links':
    /(?<!\p{L})(?:заливк\p{L}*\s+(?:у\s+)?(?:кноп|ссыл)\p{L}*|(?:filled|solid)\s+(?:buttons?|links?))(?!\p{L})/iu,
  'inspect-section-rules':
    /(?<!\p{L})(?:раздели(?:тел|лит)\p{L}*|лине[ей][кч]\p{L}*|горизонтальн\p{L}*\s+лини\p{L}*|dividers?|separators?|horizontal (?:rules?|lines?))(?!\p{L})/iu,
}
topics['inspect-label-rule'] = topics['label-underline']
topics['inspect-state-line'] = topics['label-underline']
topics['inspect-inline-line'] = topics['label-underline']
const negative =
  /(?<!\p{L})(?:не|нет|без|убер\p{L}*|убрат\p{L}*|исключ\p{L}*|избега\p{L}*|никаких|удал\p{L}*|запре\p{L}*|лишн\p{L}*|forbid(?:den)?|prohibit(?:ed)?|no more|do not|don['’]t|no|never|avoid|without|remove|omit|drop|unnecessary|stop using)(?!\p{L})/iu
const request =
  /(?<!\p{L})(?:нуж\p{L}*|остав\p{L}*|верн\p{L}*|покаж\p{L}*|добав\p{L}*|сдела\p{L}*|долж\p{L}*|сохран\p{L}*|использ\p{L}*|хочу|можно|предусмотр\p{L}*|с\s+(?:подч|луп|зум|стрел)\p{L}*|include|enable|keep|use|allow|want|add|with|need(?:ed)?|require[ds]?|restore|show|must)(?!\p{L})/iu
// Only a relevant instruction overrides the default. Mentions in a critique,
// unrelated substrings and a request to remove a device do not grant permission.
function preference(code, brief) {
  const pattern = topics[code]
  if (!pattern) return
  const phrase = String(brief || '')
    .split(/[\n.!?;]|,\s*(?=(?:но|а |зато|but |instead |остав|верн|добав|убер|без |keep |use |remove ))/iu)
    .reverse()
    .find((line) => pattern.test(line))
  if (!phrase) return
  if (negative.test(phrase) || /признак\p{L}* ии|нейрослоп|ai slop/iu.test(phrase)) return false
  if (request.test(phrase) || /^(?:подчеркни|underline\b|zoom in\b|приблизить фото)/iu.test(phrase.trim()))
    return true
}
function requestedLinkButtons(brief) {
  const phrase = String(brief || '')
    .split(/[\n.!?;]|,\s*(?=но |а |зато |but |instead |остав|верн|добав|убер|без |keep |use |remove )/iu)
    .reverse()
    .find((s) => /(?:кноп(?:к|ок)|buttons?|(?:boxed|outlined|filled) links?)/iu.test(s))
  if (!phrase || negative.test(phrase)) return false
  // "Make all buttons work" and critique of a habitual choice do not ask
  // for a button on every item.
  if (
    /(?:работа|исправн|кажд\p{L}* раз|всегда|ты используешь|you (?:always )?use|buttons? (?:work|must work|should work))/iu.test(
      phrase,
    )
  )
    return false
  return /(?:^|[^\p{L}])(?:добавь(?:те)?|добавить|сделай(?:те)?|нужн\p{L}*|используй(?:те)?|оставь(?:те)?|оставить|сохрани(?:те|ть)?|верни(?:те)?|хочу|use|add|keep|include|require|want|retain|with)\s+[^.!?;\n]{0,62}(?:кноп(?:к|ок)|\bbuttons?\b|\b(?:outlined|filled|boxed) links?\b)|кнопк\p{L}*\s+(?:на кажд\p{L}*|для кажд\p{L}*|нужн\p{L}*|обязательн\p{L}*)|\bbuttons? (?:on |for )?(?:every|each)\b/iu.test(
    phrase,
  )
}
function exception(code, evidence, brief = '') {
  const setting = preference(code, brief)
  if (setting !== undefined) return setting
  const lines = String(brief || '').split('\n')
  if (lines.length > 1) {
    const last = lines.reverse().find((line) => line.toLowerCase().includes(String(evidence).toLowerCase()))
    if (last) return exception(code, evidence, last)
  }
  const normalize = (s) =>
    String(s || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim()
  const requested = normalize(brief)
  const literal = normalize(evidence)
  const at = requested.indexOf(literal)
  if (topics[code] === zoom && /микроскоп|картограф|\b(?:microscopy|cartography)\b/iu.test(brief)) return true
  if (
    topics[code] === arrow &&
    /картограф|математик|клавиатур|схем[уаы]|\b(?:map navigation|keyboard|equation|diagram)\b/iu.test(brief)
  )
    return true
  // A prompt often quotes the exact sample it asks us to remove.
  if (
    at >= 0 &&
    literal &&
    !/(?:не (?:пиши|добавля|использ|надо|хочу|нуж|долж|показ)|убери|убрать|исключ|избега|без|удали|запрещ|remove|without|avoid|never|do not|don.t|\bno\b)[^.!?]{0,80}$/iu.test(
      requested.slice(Math.max(0, at - 110), at),
    )
  )
    return true
  return (
    code === 'tutorial' &&
    /обучаю|инструкц|учебни|tutorial|onboarding|walkthrough|accessibility|подсказк/iu.test(brief)
  )
}
function assess(reading, brief = '') {
  const issues = []
  for (const [surface, row] of Object.entries(reading)) {
    const { text, features: f = {} } = row
    const inspect = (code, evidence, hard = false) =>
      issues.push({ surface, code, evidence: String(evidence).trim().slice(0, 240), blocking: hard })
    const clean = text.normalize('NFKC').replace(/\s+/g, ' ')
    for (const [code, re] of cues) {
      const seen = new Set()
      for (const match of clean.matchAll(new RegExp(re.source, re.flags + 'g'))) {
        const evidence = match[0]
        if (seen.has(evidence)) continue
        seen.add(evidence)
        if (
          code === 'arrow-glyph' &&
          !f.terminalArrows?.includes(evidence) &&
          !f.arrowOnLabel &&
          (f.directionalArrows?.includes(evidence) ||
            (/[\p{L}\d]\s*$/u.test(clean.slice(0, match.index)) &&
              /^\uFE0F?\s*[+\-−]?[\p{L}\d]/u.test(clean.slice(match.index + evidence.length))))
        ) {
          inspect(code, evidence, preference(code, brief) === false)
          if (seen.size >= 6) break
          continue
        }
        const hard = !exception(code, evidence, brief)
        if (hard || seen.size === 1) inspect(code, evidence, hard)
        if (hard && seen.size >= 3) break
      }
    }
    // A single middot between labels can be all the decoration on a page.
    // Read within records. Leave list markers, units, decimals and masked input alone.
    dots: for (const line of f.dotRows || [clean]) {
      const between = /([\p{L}\p{N}\p{Sc}%)]{1,32})(?:\s+[·∙]\s+|\s*[•●]\s*)(?=([\p{L}\p{N}\p{Sc}]{1,32}))/gu
      for (const match of line.matchAll(between)) {
        const parts = match.slice(1)
        if (
          /[·∙]/u.test(match[0]) &&
          !parts.every((s) => /^(?:XX?S|S|M|L|XX?L)$/iu.test(s)) &&
          (parts.every((s) => /^\d+$|^\p{L}{1,2}$/u.test(s)) || /[=±∑∫√]/u.test(line))
        )
          continue
        const sample = match[0] + match[2]
        inspect('dot-separator', sample, !exception('dot-separator', sample, brief))
        break dots
      }
    }
    for (const [code, re] of soft) {
      const sample =
        code === 'furniture' && Array.isArray(f.separatorGroups) ? f.separatorGroups.join('\n') : clean
      const match = re.exec(sample)
      if (match) inspect(code, match[0])
    }
    const chips = clean.match(/#[a-f\d]{6}\b/gi) || []
    if (chips.length >= 2)
      inspect(
        'swatch-sheet',
        chips.slice(0, 6).join(' '),
        surface !== 'product' &&
          !/цветов(?:ой|ая|ые)|колорист|палитр|брендбук|гид по стилю|гайдлайн|hex|colo[u]?r (?:tool|picker|palette)|style guide|brand manual/iu.test(
            brief,
          ),
      )
    if (f.stateLine)
      inspect('inspect-state-line', f.stateLine, preference('inspect-state-line', brief) === false)
    if (f.inlineLine && preference('inspect-inline-line', brief) === false)
      inspect('inspect-inline-line', f.inlineLine, true)
    if (f.sectionRules) {
      const banned = preference('inspect-section-rules', brief) === false
      if (banned || f.sectionRules.length >= 3)
        inspect(
          'inspect-section-rules',
          'horizontal rules at y=' + f.sectionRules.slice(0, 8).join(', '),
          banned,
        )
    }
    for (const [role, row] of Object.entries(f.navigation || {})) {
      const code = role === 'repeated' ? 'inspect-extra-button' : 'inspect-' + role + '-links'
      const banned = preference(code, brief) === false
      if (banned || row.count > 1 || role === 'repeated')
        inspect(code, row.example + ' ×' + row.count, banned)
    }
    if (f.overlay) {
      const banned = preference('inspect-task-dialog', brief) === false
      if (banned || f.overlay.centre) inspect('inspect-task-dialog', f.overlay.title, banned)
    }
    if (f.opening) {
      const { ground, split, label, count, colour, fill } = f.opening
      inspect(
        'inspect-opening-colours',
        ground +
          ' ground, ' +
          (split ? 'split italic title, ' : '') +
          colour +
          (fill ? ' fill ' : ' link ') +
          label +
          ' ×' +
          count,
        preference('inspect-opening-colours', brief) === false,
      )
    }
    if (f.italicTitle && preference('inspect-italic-heading', brief) === false)
      inspect('inspect-italic-heading', f.italicTitle, true)
    if (f.tracked >= 3) inspect('repeated-tracking', f.tracked)
    for (const [feature, code, hint] of [
      ['labelLine', 'label-underline', 'underlined heading, navigation or control'],
      ['zoomControl', 'zoom-control', 'magnifier or zoom control'],
      ['arrowIcon', 'arrow-icon', 'arrow icon'],
      ['carousel', 'carousel-nav', 'previous or next image control'],
    ])
      if (f[feature]) inspect(code, hint + ' (' + f[feature] + ')', !exception(code, hint, brief))
    if (f.similarBoxes >= 3 && f.roundedPanel >= 3) inspect('card-grid', f.similarBoxes)
    if (f.glass >= 2 || f.gradient >= 4)
      inspect('effects', JSON.stringify({ glass: f.glass, gradient: f.gradient }))
    if (f.sideStripe >= 3) inspect('repeated-stripe', f.sideStripe)
    if (f.minute >= 4) inspect('tiny-copy', f.minute)
    if (f.isolatedEmphasis >= 2 && !f.craft?.['final-word']) inspect('repeated-emphasis', f.isolatedEmphasis)
    if (f.emptyLink) inspect('check-link', f.emptyLink)
    if (f.ellipseBlur && f.shadedSvg) inspect('modelled-shadow', f.ellipseBlur)
    if (f.texture) inspect('inspect-texture', f.texture)
    if (f.repeatGlyph) inspect('repeated-device', f.repeatGlyph)
    if (f.directionalControl)
      inspect('inspect-directional-control', f.directionalControl, preference('arrow-icon', brief) === false)
    for (const [code, evidence] of Object.entries(f.craft || {})) inspect('inspect-' + code, evidence)
    for (const [feature, code] of [
      ['drawnArrow', 'inspect-arrow-path'],
      ['drawnRule', 'inspect-label-rule'],
    ])
      if (f[feature]) inspect(code, feature + ' (' + f[feature] + ')', preference(code, brief) === false)
  }
  return issues
}
function inspectVectors(source, rows) {
  const { inside } = require('./files')
  const fs = require('node:fs')
  const seen = new Set()
  for (const { file } of rows.media) {
    if (!/\.svg$/i.test(file) || seen.has(file)) continue
    seen.add(file)
    const svg = fs.readFileSync(inside(source, file), 'utf8')
    if (/<ellipse\b/i.test(svg) && /<feGaussianBlur\b/i.test(svg)) rows.features.ellipseBlur = true
    if (/<(?:linear|radial)Gradient\b/i.test(svg)) rows.features.shadedSvg = true
    if ((svg.match(/<circle\b/gi) || []).length > 65 || /<feTurbulence\b/i.test(svg))
      rows.features.texture = true
    const uses = svg.match(/<use\b[^>]*>/gi)
    if (uses?.length >= 4 && !rows.features.repeatGlyph) {
      const repeat = alignedUses(uses.slice(0, 128))
      if (repeat) rows.features.repeatGlyph = file + ' ' + repeat
    }
  }
}
// A release frame can show a viewport, a full page or a single region.
// Check the actual crop and sample occlusion. This is cheaper than one
// extra exposure per asset on every interaction in a long test run.
function visibleFiles({ media, region, fullPage }) {
  const { left, top } = document.body.getBoundingClientRect()
  const area =
    region ||
    (fullPage
      ? {
          x: -scrollX,
          y: -scrollY,
          width: document.documentElement.scrollWidth,
          height: document.documentElement.scrollHeight,
        }
      : { x: 0, y: 0, width: innerWidth, height: innerHeight })
  const els = [document.body, ...document.body.querySelectorAll('*')]
  const shown = []
  for (const {
    file,
    rect: [x, y, w, h],
    index,
    background,
  } of media) {
    const el = els[index]
    if (!el || shown.includes(file) || (!background && el instanceof HTMLImageElement && !el.naturalWidth))
      continue
    let l = Math.max(area.x, x + left),
      t = Math.max(area.y, y + top)
    let r = Math.min(area.x + area.width, x + left + w),
      b = Math.min(area.y + area.height, y + top + h)
    let opacity = 1
    for (let edge = el; edge; edge = edge.parentElement) {
      const style = getComputedStyle(edge)
      opacity *= Number(style.opacity)
      const box = edge.getBoundingClientRect()
      if (/hidden|clip|scroll|auto/.test(style.overflowX)) {
        l = Math.max(l, box.left)
        r = Math.min(r, box.right)
      }
      if (/hidden|clip|scroll|auto/.test(style.overflowY)) {
        t = Math.max(t, box.top)
        b = Math.min(b, box.bottom)
      }
    }
    if (opacity < 0.12 || Math.max(r - l, b - t) < 100 || Math.min(r - l, b - t) < 48) continue
    // Outside the viewport a full-page shot still records the layout.
    if ((fullPage || region) && (t >= innerHeight || b <= 0)) {
      shown.push(file)
      continue
    }
    let count = 0
    for (const fx of [0.16, 0.5, 0.84])
      for (const fy of [0.16, 0.5, 0.84]) {
        const px = l + fx * (r - l),
          py = Math.max(t, 0) + fy * (Math.min(b, innerHeight) - Math.max(t, 0))
        const at = document.elementsFromPoint(px, py)
        let obscured = false
        for (const upper of at) {
          if (upper === el || upper.contains(el)) break
          const style = getComputedStyle(upper)
          if (Number(style.opacity) < 0.95) continue
          if (upper.matches('img,canvas,video') || /^rgb\(/.test(style.backgroundColor)) {
            obscured = true
            break
          }
        }
        if (!obscured) count++
      }
    if (count >= 2) shown.push(file)
  }
  return shown
}
async function product(page, step = {}) {
  const row = await readPage(page, 'body')
  const media = row.media.filter((m) => Math.max(...m.rect.slice(2)) >= 100)
  const region = media.length && step.region ? await page.locator(step.region).boundingBox() : null
  return {
    version: 1,
    issues: assess({ product: row }),
    ...(row.features.overlay && { overlay: row.features.overlay }),
    ...(row.features.inlineLine ||
    row.features.sectionRules ||
    row.features.navigation ||
    row.features.italicTitle ||
    row.features.opening
      ? {
          lines: {
            inlineLine: row.features.inlineLine,
            sectionRules: row.features.sectionRules,
            navigation: row.features.navigation,
            ...(row.features.opening && { opening: row.features.opening }),
            ...(row.features.italicTitle && { italicTitle: row.features.italicTitle }),
          },
        }
      : {}),
    media: media.length ? await page.evaluate(visibleFiles, { media, region, fullPage: step.fullPage }) : [],
  }
}
function enforce(review, brief, where) {
  const { assert } = require('./files')
  assert(
    review?.version === 1 && Array.isArray(review.issues) && Array.isArray(review.media),
    'Re-run the visual checks for ' + where,
  )
  // Brief-specific exclusions may cover a single divider or an inline link.
  const conditional = review.lines
    ? assess({ product: { text: '', features: review.lines } }, brief).filter(
        (i) => i.blocking && !review.issues.some((f) => f.code === i.code),
      )
    : []
  const remaining = [...review.issues, ...conditional].filter(
    (i) =>
      (i.blocking || (topics[i.code] && preference(i.code, brief) === false)) &&
      !exception(i.code, i.evidence, brief),
  )
  assert(
    !remaining.length,
    'Edit visible product copy at ' + where + ': ' + remaining.map((i) => i.evidence).join(', '),
  )
}
async function inspect(dir, entry, brief = '') {
  const { serveLocal, launch } = require('./probe')
  const { files, inside } = require('./files')
  const source = require('fs').realpathSync(dir)
  inside(source, entry)
  const browser = await launch()
  try {
    const views = [
      { width: 1600, height: 1040 },
      { width: 390, height: 844 },
    ]
    const manifest = files(source)
    const findings = new Map()
    for (const viewport of views) {
      // A fresh touch context catches a mobile-only menu or zoom hint created
      // at startup. Do not count the same fault twice across sizes.
      const context = await browser.newContext({
        viewport,
        hasTouch: viewport.width === 390,
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
      })
      const url = await serveLocal(
        context,
        source,
        entry.split('/').map(encodeURIComponent).join('/'),
        manifest,
      )
      const page = await context.newPage()
      await page.goto(url)
      await page.evaluate(async () => {
        await document.fonts.ready
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      })
      const reading = {}
      for (const [name, sel] of [
        ['board', '[data-sheet]'],
        ['uses', '[data-uses]'],
      ])
        if (await page.locator(sel).count()) reading[name] = await readPage(page, sel)
      if (!reading.board) reading.product = await readPage(page, 'body')
      for (const row of Object.values(reading)) inspectVectors(source, row)
      for (const issue of assess(reading, brief)) {
        const key = JSON.stringify(issue)
        if (!findings.has(key)) findings.set(key, { ...issue, widths: [] })
        const widths = findings.get(key).widths
        if (!widths.includes(viewport.width)) widths.push(viewport.width)
      }
      await context.close()
    }
    const issues = [...findings.values()]
    return { widths: views.map((v) => v.width), blocking: issues.filter((i) => i.blocking).length, issues }
  } finally {
    await browser.close()
  }
}
function thumbnail(im, file, maxW, maxH) {
  const { PNG } = require('pngjs')
  const scale = Math.min(maxW / im.width, maxH / im.height, 1)
  const width = Math.max(1, Math.round(im.width * scale)),
    height = Math.max(1, Math.round(im.height * scale))
  const out = new PNG({ width, height })
  const sums = new Float64Array(width * height * 4),
    counts = new Uint32Array(width * height)
  for (let y = 0; y < im.height; y++)
    for (let x = 0; x < im.width; x++) {
      const i = Math.floor((y * height) / im.height) * width + Math.floor((x * width) / im.width)
      counts[i]++
      for (let k = 0; k < 4; k++) sums[4 * i + k] += im.data[4 * (y * im.width + x) + k]
    }
  for (let i = 0; i < out.data.length; i++) out.data[i] = Math.round(sums[i] / counts[i >> 2])
  require('fs').writeFileSync(file, PNG.sync.write(out))
}
module.exports = {
  readSurface,
  sheetPixels,
  capture,
  assess,
  inspect,
  thumbnail,
  product,
  enforce,
  inspectVectors,
  requestedLinkButtons,
  preference,
  instructions,
}
