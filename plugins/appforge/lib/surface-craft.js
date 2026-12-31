// Runs inside readSurface. Keep one measured example of each device per
// surface. A reviewer decides whether it carries information in context.
module.exports = function surfaceCraft({ root, clean, visible, hidden }) {
  const notes = {},
    repeats = new Map(),
    directions = new WeakMap()
  const at = (el) =>
    (el.id ? '#' + el.id : el.localName + (el.classList[0] ? '.' + el.classList[0] : '')).slice(0, 40)
  const quote = (s) => '“' + clean(s).slice(0, 44) + '”'
  const skip = (el) =>
    el.closest(
      'table,ul,ol,dl,form,summary,output,meter,progress,[aria-current],[aria-live],[aria-expanded],[aria-selected],[role="grid"],[role="list"],[role="timer"],[role="progressbar"],[role="graphics-document"]',
    )
  const solid = (s) => s.backgroundColor !== 'rgba(0, 0, 0, 0)'
  function repeated(el, code, key, example, size) {
    // The same element in a phone, before and after is continuity.
    // Count repeated devices only within one of these views.
    const frame =
      el.closest('[data-proof~="before"],[data-proof~="after"]') ||
      el.closest('[data-proof~="small"],[data-proof~="mono"]')
    if (frame) key = frame.dataset.proof + '|' + key
    const row = repeats.get(key) || { code, example, n: 0, min: size, max: size }
    row.n++
    row.min = Math.min(row.min, size)
    row.max = Math.max(row.max, size)
    repeats.set(key, row)
  }

  // A named disclosure, a link in prose or an actual pager has a direction.
  // A generic button with an arrow appended to its copy does not establish one.
  function direction(el) {
    if (directions.has(el)) return directions.get(el)
    const name = clean(el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText)
    const link = el.matches('a[href]') && !/^(?:#?|javascript:.*)$/i.test(el.getAttribute('href').trim())
    const target = el.getAttribute('aria-controls')
    const nav = el.closest('nav,[role="navigation"]')
    const paging = /^(?:next\b|prev(?:ious)?\b|back\b|forward\b|следующ|предыдущ|назад|впер[её]д)/iu.test(
      name,
    )
    const directed =
      /[\p{L}\d]/u.test(name) &&
      (el.matches('summary,[aria-expanded],[aria-haspopup]:not([aria-haspopup="false"])') ||
        (target && document.getElementById(target)) ||
        (link &&
          (el.matches('[rel~="prev"],[rel~="next"]') ||
            el.closest('p,blockquote,figcaption,td,dd') ||
            (/^\d+$/.test(name) && nav?.querySelector('[aria-current="page"]')) ||
            (!nav && el.closest('li')))) ||
        (paging && nav?.querySelectorAll('a[href],button,[role="link"]').length > 1))
    const result = directed ? at(el) + ' ' + quote(name) : ''
    directions.set(el, result)
    return result
  }

  function numeral(el, s, copy, box, pseudo = '') {
    if (
      !/^(absolute|fixed)$/.test(s.position) ||
      parseFloat(s.fontSize) < 80 ||
      !/^[+−-]?\p{N}[\p{N}.,:/+−– -]{0,12}$/u.test(copy)
    )
      return
    const parent = pseudo ? el : el.parentElement
    if (!parent || skip(el) || el.closest('time,svg')) return
    const p = getComputedStyle(parent)
    const clip = /hidden|clip/.test(p.overflowY) && parent.getBoundingClientRect()
    const cut = clip && box && (box.top < clip.top - 2 || box.bottom > clip.bottom + 2)
    const alpha = Number(s.opacity) * Number(s.color.match(/^rgba\(.+, ([\d.]+)\)$/)?.[1] || 1)
    if (!alpha || (!cut && alpha > 0.5) || (cut && (box.bottom <= clip.top || box.top >= clip.bottom))) return
    notes['backdrop-number'] ||=
      at(el) +
      pseudo +
      ' ' +
      quote(copy) +
      ' ' +
      s.fontSize +
      (cut ? ' clipped in ' + Math.round(clip.height) + 'px' : ' alpha ' + +alpha.toFixed(2))
  }

  function edge(el, s, pseudo = '') {
    if (s.position !== 'absolute' || !solid(s)) return
    const w = parseFloat(s.width),
      h = parseFloat(s.height)
    if (!(w >= 12 && h >= 10 && Math.max(w, h) <= 68)) return
    const corners = [
      s.borderTopLeftRadius,
      s.borderTopRightRadius,
      s.borderBottomRightRadius,
      s.borderBottomLeftRadius,
    ].map((r) => parseFloat(r) >= Math.min(w, h) * 0.4)
    // An arch made of two rounded corners on an edge, or a disc half
    // outside that edge. A fully contained dot is often a state indicator.
    const inset = [s.bottom, s.left, s.top, s.right].map(parseFloat)
    if (
      !corners.some(
        (v, i) =>
          v &&
          corners[(i + 1) % 4] &&
          ((!corners[(i + 2) % 4] && !corners[(i + 3) % 4] && Math.abs(inset[i]) <= 1) ||
            (corners.every(Boolean) && Math.abs(inset[i] + (i % 2 ? w : h) / 2) <= 1)),
      )
    )
      return
    if (!skip(el) && !el.closest('a,button,[role="button"],[role="tab"]'))
      notes['edge-cutout'] ||= at(el) + pseudo + ' rounded edge insert ' + w + '×' + h + 'px'
  }

  function glyph(el, s, copy, pseudo = '') {
    if (!copy || copy.length > 22 || skip(el) || el.closest('svg,nav,a,button,[role="button"],[role="tab"]'))
      return
    const mark = copy.replace(/\s/g, '')
    if (/^([•·◦●○◌◉◆◇▪▫✦✧❖★☆⁕※✱✳✴✹✺✽✻✶✼✷✵✸❋✢♢✚▲△▼▽▶▷◀◁])\1*$/u.test(mark))
      repeated(
        el,
        'repeated-glyph',
        'glyph:' + mark[0],
        (pseudo ? at(el) + pseudo : at(el.parentElement || el)) + ' ' + quote(copy),
        parseFloat(s.fontSize),
      )
  }

  function tilt(el, s, box, copy) {
    const m = s.transform === 'none' ? null : new DOMMatrix(s.transform)
    const angle = (m ? (Math.atan2(m.b, m.a) * 180) / Math.PI : 0) + (parseFloat(s.rotate) || 0)
    const turn = Math.abs(angle)
    if (turn < 1 || turn > 75 || skip(el)) return
    const degrees = +angle.toFixed(1) + '°'
    if (
      turn <= 20 &&
      Math.min(box.width, box.height) >= 90 &&
      (parseFloat(s.paddingTop) || parseFloat(s.borderTopWidth) || s.boxShadow !== 'none')
    ) {
      const art = el.matches('img,svg,canvas,video') ? el : el.querySelector('img,svg,canvas,video')
      if (art && visible(art) && art.getBoundingClientRect().width >= 90)
        notes['tilted-frame'] ||= at(el) + ' ' + degrees + ' around ' + at(art) + ', padding ' + s.paddingTop
    }
    if (turn < 15 || !copy || copy.length > 55) return
    const svg = el.ownerSVGElement
    if (
      svg
        ? svg.querySelectorAll('text').length <= 2 && svg.getBoundingClientRect().width <= 300
        : solid(s) || s.position === 'absolute'
    )
      notes['diagonal-label'] ||= at(svg || el) + ' ' + quote(copy) + ' ' + degrees
  }

  // Use browser line boxes instead of estimating lines from the string
  // length. Check only a bounded set of prominent, flowing headings.
  let headlines = 0
  function lineEnd(el, s) {
    if (
      headlines >= 12 ||
      notes['short-last-line'] ||
      parseFloat(s.fontSize) < 24 ||
      !el.matches('h1,h2,h3,[role="heading"]') ||
      skip(el) ||
      s.writingMode !== 'horizontal-tb' ||
      el.querySelector('br,img,video,svg,button,input,[hidden]') ||
      el.textContent.length > 240
    )
      return
    const copy = clean(el.innerText)
    if (!copy || copy.split(/\s+/).length < 4) return
    headlines++
    const range = document.createRange()
    range.selectNodeContents(el)
    if (range.getClientRects().length < 2) return
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    const lines = []
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.data.trim() || hidden(n.parentElement)) continue
      for (const m of n.data.matchAll(/\S+/gu)) {
        range.setStart(n, m.index)
        range.setEnd(n, m.index + m[0].length)
        const parts = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
        if (parts.length !== 1) return
        const rect = parts[0],
          y = rect.top + rect.height / 2
        let last = lines.at(-1)
        if (!last || y >= last.bottom || y <= last.top) {
          last = { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, words: [] }
          lines.push(last)
        }
        last.left = Math.min(last.left, rect.left)
        last.right = Math.max(last.right, rect.right)
        last.words.push(m[0])
      }
    }
    const last = lines.at(-1)
    if (lines.length < 2 || last.words.length !== 1 || last.words[0].length > 7) return
    const longest = Math.max(...lines.map((row) => row.right - row.left))
    const end = last.right - last.left
    if (end < 0.31 * longest && longest > parseFloat(s.fontSize) * 4)
      notes['short-last-line'] =
        at(el) +
        ' ' +
        quote(copy) +
        ' ends with ' +
        quote(last.words[0]) +
        ' (' +
        Math.round(end) +
        'px of ' +
        Math.round(longest) +
        'px)'
  }

  // A text label can be centred as a CSS box and still sit visibly high or
  // low. Estimate its ink bounds using the rendered font and actual baseline.
  // Leave icons, transforms, multi-line labels and non-centered controls to
  // optical review. No automatic movement or rejection.
  let measured = 0,
    ctx
  // Inspect the first viewport as a whole. A segmented title, a colour or a
  // booking link on its own says nothing about the fit of a design.
  const actions = new Map()
  function tone(css) {
    const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(css)?.slice(1).map(Number)
    if (rgb)
      return {
        hex:
          '#' +
          rgb
            .map((v) => v.toString(16).padStart(2, '0'))
            .join('')
            .toUpperCase(),
        spread: Math.max(...rgb) - Math.min(...rgb),
        warm: Math.min(...rgb) >= 210 && rgb[0] - rgb[2] >= 8,
      }
  }
  function action(el, s, box) {
    if (
      box.top < 0 ||
      box.top >= innerHeight ||
      box.height > 96 ||
      el.closest(
        'form,dialog,[role=toolbar],[role=grid],[aria-pressed],[aria-selected],[aria-expanded],:disabled',
      ) ||
      !el.matches('button,a[href],[role=button],[role=link]')
    )
      return
    const label = clean(el.innerText)
    if (
      !label ||
      label.length > 48 ||
      !el.contains(
        document.elementFromPoint(
          box.left + box.width / 2,
          Math.min(box.top + box.height / 2, innerHeight - 1),
        ),
      )
    )
      return
    const fill = tone(s.backgroundColor)
    const accent = fill?.spread >= 20 ? fill : tone(s.color)
    if (!accent || accent.spread < 20) return
    const key = label.toLowerCase() + accent.hex
    if (!actions.has(key)) actions.set(key, { label, colour: accent.hex, fill: accent === fill, count: 0 })
    actions.get(key).count++
  }
  function opening(features) {
    if (root.matches('[data-uses],[data-trials]')) return
    const title = root.querySelector('h1,[role=heading][aria-level="1"]')
    const inView = title && visible(title) && title.getBoundingClientRect().top < innerHeight
    const italic = (el) => /italic|oblique/.test(getComputedStyle(el).fontStyle)
    const split =
      !!inView &&
      !italic(title) &&
      [...title.querySelectorAll('*')].some((el) => visible(el) && clean(el.textContent) && italic(el))
    if (split || (inView && italic(title))) features.italicTitle = quote(title.innerText)
    const action = [...actions.values()].sort(
      (a, b) => b.count - a.count || Number(b.fill) - Number(a.fill),
    )[0]
    if (!action || action.count < (split ? 2 : 3)) return
    // Sample exposed UI surfaces only. A cream wall or tablecloth in a photo
    // must not be interpreted as the site's paper colour.
    const bounds = root.getBoundingClientRect()
    const grounds = new Map()
    for (let y = 0.5; y < 16; y++)
      for (let x = 0.5; x < 10; x++) {
        let el = document.elementFromPoint(
          bounds.left + (x * Math.min(innerWidth, bounds.width)) / 10,
          bounds.top + (y * Math.min(innerHeight, bounds.height)) / 16,
        )
        if (!el || !root.contains(el) || el.closest('img,svg,video,canvas,button,a,input,select')) continue
        for (; el; el = el.parentElement) {
          const s = getComputedStyle(el)
          if (s.backgroundImage !== 'none') break
          if (!solid(s)) continue
          const paper = tone(s.backgroundColor)
          if (paper?.warm) grounds.set(paper.hex, (grounds.get(paper.hex) || 0) + 1)
          break
        }
      }
    const [ground, hits] = [...grounds].sort((a, b) => b[1] - a[1])[0] || []
    if (hits >= 5) features.opening = { ground, split, ...action }
  }
  function control(el, s, box, copy) {
    action(el, s, box)
    if (
      measured >= 12 ||
      notes['label-position'] ||
      !el.matches('button,[role="button"],a[href]') ||
      !copy ||
      el.childElementCount ||
      copy.length > 46 ||
      !['center', '-webkit-center'].includes(s.textAlign) ||
      s.writingMode !== 'horizontal-tb' ||
      s.textTransform !== 'none' ||
      s.transform !== 'none' ||
      box.height < 30 ||
      (el.matches('a') && !solid(s) && !parseFloat(s.borderTopWidth)) ||
      !['none', 'normal'].includes(getComputedStyle(el, '::before').content) ||
      !['none', 'normal'].includes(getComputedStyle(el, '::after').content)
    )
      return
    const range = document.createRange()
    range.selectNodeContents(el)
    const parts = range.getClientRects()
    if (parts.length !== 1 || !(parts[0].height > 4)) return
    const size = parseFloat(s.fontSize)
    if (box.height < size * 1.35 || box.height > size * 5) return
    measured++
    ctx ??= document.createElement('canvas').getContext('2d')
    if (!ctx) return
    ctx.font = [s.fontStyle, s.fontWeight, s.fontSize, s.fontFamily].join(' ')
    const m = ctx.measureText(copy)
    const bounds = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent
    if (!Number.isFinite(bounds) || Math.abs(bounds - parts[0].height) > 2 || m.actualBoundingBoxAscent <= 0)
      return
    const base = parts[0].top + m.fontBoundingBoxAscent
    const centre = base + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2
    const delta = centre - box.top - box.height / 2
    if (Math.abs(delta) > Math.max(3, 0.19 * size))
      notes['label-position'] =
        at(el) +
        ' ' +
        quote(copy) +
        ' ink centre about ' +
        Math.round(Math.abs(delta)) +
        'px ' +
        (delta < 0 ? 'above' : 'below') +
        ' control centre'
  }

  let previous,
    splits = 0
  function display(el, s, box, copy, heading) {
    const size = parseFloat(s.fontSize)
    if (!/\p{L}/u.test(copy) || copy.length > 100 || skip(el) || el.closest('svg,li,article[itemtype]'))
      return
    const p = previous,
      parent = el.parentElement
    const close =
      p &&
      (heading
        ? heading === p.heading
        : (parent === p.parent || parent === p.parent?.parentElement) &&
          Math.abs(box.left - p.box.left) < size &&
          Math.abs(box.top - p.box.bottom) < size)
    if (close && s.color !== p.s.color && Math.abs(s.fontWeight - p.s.fontWeight) >= 150) {
      splits++
      notes['split-heading'] ||=
        quote(p.copy) + ' / ' + quote(copy) + ' colour and weight ' + p.s.fontWeight + ' to ' + s.fontWeight
    }
    previous = { s, box, parent, heading, copy }

    if (
      !heading ||
      el === heading ||
      el.closest('article,[itemscope]') ||
      !/^\p{L}[\p{L}’-]*[.!?]?$/u.test(copy)
    )
      return
    const title = clean(heading.innerText),
      word = clean(el.innerText)
    if (!word || !title.endsWith(word) || title === word) return
    const base = getComputedStyle(heading)
    const change = ['color', 'fontWeight', 'fontStyle'].filter((k) => s[k] !== base[k]).join(' + ')
    if (change)
      repeated(el, 'final-word', 'ending:' + change, quote(title) + ' last word changes ' + change, size)
  }

  // Compare full-width stacked sections, not repeated cards or product rows.
  let lastSection,
    sequence = 0
  function section(el, s) {
    if (parseFloat(s.fontSize) < 26 || !el.matches('h1,h2,[role="heading"]')) return
    const block = el.parentElement,
      parent = block?.parentElement
    if (
      !block?.matches('section,div') ||
      !parent?.matches('main,body,[data-sheet],[data-uses]') ||
      !root.contains(parent) ||
      skip(el) ||
      block.matches('[itemscope]') ||
      getComputedStyle(parent).display.includes('grid') ||
      block.getBoundingClientRect().width < parent.getBoundingClientRect().width * 0.7 ||
      block.querySelector('img,picture,form,table,ul,ol,[itemprop]')
    )
      return
    const label = el.previousElementSibling,
      body = el.nextElementSibling,
      action = body?.nextElementSibling
    if (
      !label ||
      !body?.matches('p') ||
      !action?.matches('a[href],button,[role="button"]') ||
      ![label, body, action].every(visible)
    )
      return
    const kicker = getComputedStyle(label),
      line = clean(label.innerText)
    if (
      !line ||
      line.length > 46 ||
      !clean(body.innerText) ||
      !clean(action.innerText) ||
      parseFloat(kicker.fontSize) > 17 ||
      !(
        label.matches('small') ||
        kicker.textTransform === 'uppercase' ||
        parseFloat(kicker.letterSpacing) >= 0.5 ||
        (line.toUpperCase() === line && line.toLowerCase() !== line)
      )
    )
      return
    const key = [
      'module',
      s.fontSize,
      s.fontWeight,
      kicker.fontSize,
      getComputedStyle(body).fontSize,
      action.localName,
    ].join('/')
    if (block.previousElementSibling !== lastSection?.block || key !== lastSection?.key) sequence++
    lastSection = { block, key }
    repeated(
      el,
      'section-sequence',
      'module:' + sequence,
      quote(el.innerText) + ' kicker / title / paragraph / action',
      parseFloat(s.fontSize),
    )
  }

  // Measure a limited set of inline strokes sharing one coordinate system.
  // A gap can be intentional. Only report where to check contact.
  function joins(svg) {
    if (notes['drawing-joins'] || !svg.querySelector('polyline,path')) return
    const shapes = svg.querySelectorAll('line,polyline,polygon,rect,path')
    if (shapes.length < 5 || shapes.length > 64 || svg.querySelector('svg,[transform]')) return
    const matrix = svg.getScreenCTM()
    if (!matrix) return
    const strokes = [...shapes].filter((node) => {
      const s = getComputedStyle(node)
      return (
        s.stroke !== 'none' &&
        s.strokeOpacity !== '0' &&
        s.strokeDasharray === 'none' &&
        parseFloat(s.strokeWidth) > 0 &&
        !hidden(node)
      )
    })
    const targets = strokes.filter((node) => node.matches('path,polyline'))
    const lines = strokes.filter((node) => node.matches('line'))
    if (!targets.length || !lines.length || targets.length > 8) return
    const px = (x, y) => Math.hypot(matrix.a * x + matrix.c * y, matrix.b * x + matrix.d * y)
    const note = (node, p, d, to) => {
      notes['drawing-joins'] =
        at(svg) +
        ' ' +
        node.localName +
        ' end (' +
        Math.round(p.x) +
        ', ' +
        Math.round(p.y) +
        ') ~' +
        Math.round(d) +
        'px to ' +
        to +
        ', check join'
    }
    for (const poly of targets.filter((node) => node.matches('polyline'))) {
      if (poly.points.length < 5) continue
      const end = poly.points.getItem(poly.points.length - 1)
      if (strokes.some((s) => s !== poly && s.isPointInStroke(end))) continue
      for (const line of lines)
        for (const i of [1, 2]) {
          const dx = line['x' + i].baseVal.value - end.x,
            dy = line['y' + i].baseVal.value - end.y
          if ((!dx || !dy) && px(dx, dy) >= 2 && px(dx, dy) <= 12)
            return note(poly, end, px(dx, dy), 'line end')
        }
    }
    // Project a straight segment a short way beyond each end. Exclude
    // endpoints already touching another stroke and use screen pixels.
    for (const line of lines) {
      const a = new DOMPoint(line.x1.baseVal.value, line.y1.baseVal.value)
      const b = new DOMPoint(line.x2.baseVal.value, line.y2.baseVal.value)
      const n = px(a.x - b.x, a.y - b.y)
      if (n < 28) continue
      for (const [p, q] of [
        [a, b],
        [b, a],
      ]) {
        if (strokes.some((s) => s !== line && s.isPointInStroke(p))) continue
        for (let d = 1; d <= 12; d++) {
          const point = new DOMPoint(p.x + (d * (p.x - q.x)) / n, p.y + (d * (p.y - q.y)) / n)
          if (!targets.some((t) => t.isPointInStroke(point))) continue
          if (d >= 3) return note(line, p, d, 'stroke along extension')
          break
        }
      }
    }
  }

  function graphic(el, box) {
    if (skip(el) || el.closest('nav,[role="navigation"]')) return
    const size = Math.round(Math.max(box.width, box.height))
    if (el.matches('svg') && box.width >= 240 && box.height >= 140) return joins(el)
    if (size > 150 || size < 6) return
    if (el.matches('img')) {
      if (el.naturalWidth && el.currentSrc) {
        const label = el.currentSrc.startsWith('data:')
          ? quote(el.alt)
          : el.currentSrc.split(/[?#]/)[0].split('/').pop().slice(0, 32)
        repeated(el, 'repeated-mark', el.currentSrc, at(el) + ' ' + label, size)
      }
      return
    }
    const parts = el.querySelectorAll('path,line,rect,polygon,polyline,circle,ellipse,use')
    if (!parts.length || parts.length > 6 || hidden(parts[0])) return
    const first = parts[0]
    const ink = getComputedStyle(first)
    if (
      (ink.stroke === 'none' || ink.strokeOpacity === '0') &&
      (ink.fill === 'none' || ink.fillOpacity === '0')
    )
      return
    if (size <= 30 && parts.length === 1 && first.points?.length === 3 && first.matches('polygon')) {
      repeated(el, 'repeated-triangle', 'triangle', at(el.parentElement) + ' triangular SVG', size)
      return
    }
    const shape = first.getAttribute('d') || first.getAttribute('href')
    if (shape && shape.length < 2048)
      repeated(
        el,
        'repeated-mark',
        'shape:' + shape,
        at(el.parentElement) + ' same SVG ' + first.localName,
        size,
      )
  }

  // Count what looks like a button on an ordinary route. An anchor with a
  // framed caption nested under an already clickable title still has a frame.
  // Never count focus rings, form actions, toolbars, disclosures or toggles.
  const linkStyle = new Map()
  function extraLabel(el, control, text) {
    // A bordered price, date or eligibility label carries information of
    // its own. Only count a second invitation to the very same destination.
    if (el.closest('time,[role="status"],[aria-live],data,output')) return false
    const invitation =
      /^(?:view|show|read|more|learn|explore|details|discover|open|see|find out|go to|visit|browse|watch|en savoir|voir|ver|más|ansehen|mehr|ouvrir|weiter|scopri)(?:\s|$)|^(?:подробн|читать|смотреть|посмотр|открыть|перейти|показать|изучить|узнать|о курсе|к программе|все курсы)/iu
    if (!invitation.test(text) && !/(?:^|[-_ ])(?:cta|btn|button)(?:$|[-_ ])/i.test(el.className))
      return false
    const subject = 'img,h1,h2,h3,h4,h5,h6,[role=heading]'
    if (el !== control && [...control.querySelectorAll(subject)].some((n) => !el.contains(n) && visible(n)))
      return true
    const href = control.getAttribute('href')?.trim()
    if (!href || href === '#' || !control.parentElement) return false
    const container = control.closest('li,article,figure') || control.parentElement
    return [...container.querySelectorAll('a[href]')].some(
      (other) =>
        other !== control &&
        other.getAttribute('href').trim() === href &&
        visible(other) &&
        (other.closest(subject) || [...other.querySelectorAll(subject)].some(visible)),
    )
  }
  function navigation(el, control, s, box) {
    if (
      !control.matches('a[href],[role="link"]') ||
      control.closest(
        'form,[role="toolbar"],[role="tablist"],[role="grid"],table,[aria-pressed],[aria-expanded],[aria-selected],:focus-visible',
      ) ||
      !(el instanceof HTMLElement) ||
      box.width < 25 ||
      box.height < 16 ||
      box.height > 96 ||
      (el !== control && el.matches('h1,h2,h3,h4,h5,h6,figure,picture,img'))
    )
      return
    const text = clean(el.textContent)
    if (!text || text.length > 82) return
    const frame =
      ['Top', 'Bottom', 'Left', 'Right'].every(
        (k) => parseFloat(s['border' + k + 'Width']) > 0 && s['border' + k + 'Color'] !== 'rgba(0, 0, 0, 0)',
      ) ||
      (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 && !control.matches(':focus')) ||
      /(?:^| )0px 0px 0px [1-9]\d*(?:\.\d+)?px(?: |$)/.test(s.boxShadow)
    let parent = el.parentElement
    while (parent && !solid(getComputedStyle(parent))) parent = parent.parentElement
    const background = parent ? getComputedStyle(parent).backgroundColor : 'rgb(255, 255, 255)'
    const fill =
      solid(s) &&
      s.backgroundColor !== background &&
      parseFloat(s.paddingRight) + parseFloat(s.paddingLeft) >= 8
    if (!frame && !fill) return
    const repeated = extraLabel(el, control, text)
    const area = control.closest('[data-proof~="before"],[data-proof~="after"],[data-proof~="small"]') || root
    if (!linkStyle.has(area)) linkStyle.set(area, new Map())
    const actions = linkStyle.get(area)
    if (!actions.has(control) || repeated)
      actions.set(control, {
        kind: fill ? 'filled' : 'outlined',
        frame,
        repeated,
        example: at(el) + ' ' + quote(text),
      })
  }
  function linkSummary(features) {
    for (const actions of linkStyle.values()) {
      const records = [...actions.values()]
      for (const type of ['outlined', 'filled', 'repeated']) {
        const rows = records.filter((r) =>
          type === 'repeated' ? r.repeated : type === 'outlined' ? r.frame : r.kind === 'filled',
        )
        if (!rows.length) continue
        const caps = (features.navigation ||= {})
        if (!caps[type] || caps[type].count < rows.length)
          caps[type] = {
            count: rows.length,
            example: rows[0].example,
            ...(type !== 'repeated' ? { redundant: rows.filter((r) => r.repeated).length } : {}),
          }
      }
    }
  }
  function visit(el, s, box, copy, heading) {
    if (el.matches('img,svg')) graphic(el, box)
    if (s.transform !== 'none' || s.rotate !== 'none') tilt(el, s, box, copy)
    if (!copy && !el.childElementCount) edge(el, s)
    if (heading === el) {
      section(el, s)
      lineEnd(el, s)
    }
    if (!copy) return
    const size = parseFloat(s.fontSize)
    if (size >= 80) numeral(el, s, copy, box)
    if (size >= 24) display(el, s, box, copy, heading)
    if (copy.length <= 22 && !/[\p{L}\d]/u.test(copy)) glyph(el, s, copy)
    if (
      size >= 17 &&
      copy.length <= 60 &&
      solid(s) &&
      box.height <= size * 2.2 &&
      parseFloat(s.paddingLeft) > 0 &&
      parseFloat(s.borderTopLeftRadius) < size * 0.4 &&
      (el.matches('time[datetime]') || /(?<!\p{N})\p{N}{1,2}\D{1,18}\p{N}{4}(?!\p{N})/u.test(copy)) &&
      !skip(el) &&
      el.parentElement &&
      box.width < el.parentElement.getBoundingClientRect().width * 0.95 &&
      getComputedStyle(el.parentElement).backgroundColor !== s.backgroundColor
    )
      notes['date-highlight'] ||=
        at(el) +
        ' ' +
        quote(copy) +
        ' background strip ' +
        Math.round(box.width) +
        '×' +
        Math.round(box.height) +
        'px'
  }
  function pseudo(el, s, copy, name) {
    if (el.closest('a,button,[role="button"],[role="link"]')) return
    if (!copy) return edge(el, s, name)
    glyph(el, s, clean(copy), name)
    numeral(el, s, clean(copy), null, name)
  }
  function finish(features) {
    opening(features)
    linkSummary(features)
    if (splits > 1) notes['split-heading'] += ' (' + splits + ' splits)'
    for (const { code, example, n, min, max } of repeats.values())
      if (n >= (code === 'final-word' ? 2 : 3))
        notes[code] ||= example + ' ×' + n + ', ' + min + (min !== max ? '–' + max : '') + 'px'
    if (Object.keys(notes).length) features.craft = notes
  }
  return { visit, pseudo, direction, control, navigation, finish }
}
