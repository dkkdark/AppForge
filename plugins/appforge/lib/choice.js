const fs = require('node:fs')
const path = require('node:path')
const { assert, png } = require('./files')
const { PNG } = require('pngjs')

// Separate the shuffled ballot from the stable labels the user has seen.
// Replacing one proposal must never silently swap the others.
function present(s, dest, recommendation) {
  const keys = Object.keys(s.ballot).sort()
  const available = new Set(keys.map((k) => s.ballot[k]))
  const slots = {}
  for (const k of keys) {
    const old = s.presentation?.slots[k]
    if (available.delete(old)) slots[k] = old
  }
  const rest = [...available]
  const folder = path.join(dest, 'comparison')
  fs.mkdirSync(folder)
  const options = keys.map((label, i) => {
    const id = (slots[label] ??= rest.shift())
    const ballotLabel = keys.find((k) => s.ballot[k] === id)
    const files = s.publicViews[ballotLabel]
    const option = { number: i + 1, label }
    if(s.trace)option.decisions=s.concepts[id].decisionFile
    const viewIndices =
      s.preview === 'fast' && s.game
        ? {
            desktop: 0,
            play: 0,
            controls: 1,
            mobile: 2,
            setup: 3,
            outcome: 4,
            cleanPlay: 5,
          }
        : s.preview === 'fast'
          ? { desktop: 0, controls: 1, mobile: 2, detail: 3 }
          : { desktop: 0, mobile: 2, detail: 4, controls: 1 }
    if (s.wholeProduct && !s.game) {
      const extra = Object.keys(s.concepts[id].productViews || {})
      extra.forEach((key, index) => { viewIndices[key] = index + 4 })
    }
    for (const [name, index] of Object.entries(viewIndices)) {
      if (!files[index]) continue
      const file = path.join(folder, label + '-' + name + '.png')
      fs.copyFileSync(files[index], file, fs.constants.COPYFILE_EXCL)
      option[name] = file
    }
    if (s.preview === 'fast') {
      const c = s.concepts[id]
      if (c?.movement) option.movement = c.movement
      if (c?.thesis) option.thesis = c.thesis
      if (c?.compositionProvenance) option.compositionProvenance = c.compositionProvenance
      if (c?.elementProvenance) option.elementProvenance = c.elementProvenance
      if (s.refinements?.[id]?.length) option.refinements = s.refinements[id]
      if (s.choiceWarnings?.[id]) option.warning = s.choiceWarnings[id]
    } else if (s.game?.portfolio) {
      const c = s.concepts[id]
      if (c?.compositionProvenance) option.compositionProvenance = c.compositionProvenance
      if (c?.elementProvenance) option.elementProvenance = c.elementProvenance
    }
    if (s.looks?.[ballotLabel]?.cleanPlay) {
      option.cleanPlay = path.join(folder, label + '-clean.png')
      fs.copyFileSync(
        s.looks[ballotLabel].cleanPlay,
        option.cleanPlay,
        fs.constants.COPYFILE_EXCL,
      )
    }
    const reviewed = s.preview === 'quick' ? s.looks?.[ballotLabel] : null
    // Copy reviewed, metadata-free pixels without depending on ballot offsets.
    const saveFrame = (file, raw, blind) => {
      if (blind) fs.copyFileSync(blind, file, fs.constants.COPYFILE_EXCL)
      else
        fs.writeFileSync(file, PNG.sync.write(png(raw), { deflateLevel: 3 }), {
          flag: 'wx',
        })
    }
    if (s.preview === 'fast' && s.game) {
      // Fast game mode already copied setup, play, outcome, cleanPlay, mobile, controls above
    } else if (s.game?.ui) {
      for (const phase of ['setup', 'outcome']) {
        const file = path.join(folder, label + '-' + phase + '-after.png')
        const src = s.concepts[id].gameArt.interfaceProof[phase].after
        saveFrame(file, src, reviewed?.changes?.[phase])
        option[phase + '_after'] = file
      }
    }
    if (s.preview === 'fast' && s.game) {
      // Fast game mode exposes setup/play/outcome/cleanPlay directly via viewIndices
    } else if (s.game?.previewFirst) {
      for (const key of require('./games').screens) {
        for (const size of ['mobile', 'desktop']) {
          const file = path.join(
            folder,
            label + '-' + key + '-' + size + '.png',
          )
          const primary = size === (s.game.mobile ? 'mobile' : 'desktop')
          const frames = primary
            ? reviewed?.firstReadFrames
            : reviewed?.otherSizeFrames
          saveFrame(file, s.concepts[id].contentViews[key][size], frames?.[key])
          option[key + '_' + size] = file
        }
      }
    } else if (s.game?.mobile) {
      const needs = require('./editorial').spec(s)?.items || []
      for (const [index, key] of needs.entries()) {
        const name = 'scene' + (index + 1)
        const src = s.concepts[id].contentViews[key].mobile
        const frame = png(src)
        if (frame.data.equals(png(option.mobile).data)) continue
        option[name] = path.join(folder, label + '-' + name + '.png')
        fs.writeFileSync(option[name], PNG.sync.write(frame), { flag: 'wx' })
      }
    }
    if (s.game?.scenePreview)
      Object.assign(
        option,
        require('./blender').deliver(s.concepts[id], folder, label),
      )
    Object.assign(option, require('./sources').deliver(s, id, folder, label))
    if (s.preview === 'fast' && option.sources?.layouts) {
      const htmlEntry = path.join(option.sources.layouts, 'index.html')
      if (fs.existsSync(htmlEntry)) option.liveHtml = htmlEntry
    }
    return option
  })
  const gallery = path.join(folder, 'index.html')
  fs.writeFileSync(gallery, page(options, s.game?.mobile, folder))
  s.presentation = { slots, options, gallery, recommendation }
  delete s.selected
  delete s.selectedId
  delete s.explicitChoice
}
function lookup(s, value) {
  const slots = s.presentation?.slots || s.ballot
  const label = String(value ?? '')
    .trim()
    .toUpperCase()
  const key = /^[1-6]$/.test(label)
    ? Object.keys(slots).sort()[Number(label) - 1]
    : label
  assert(
    key && Object.hasOwn(slots, key),
    'Choose one displayed label or number',
  )
  return { label: key, id: slots[key] }
}
function display(s) {
  if (s.stage !== 'choice') return {}
  if (!s.presentation) return { selection: s.publicViews }
  const { options, gallery, slots } = s.presentation
  const labels = Object.keys(s.ballot)
  const selection = Object.fromEntries(
    options.map(({ label }) => [
      label,
      s.publicViews[labels.find((k) => s.ballot[k] === slots[label])],
    ]),
  )
  return {
    options,
    gallery,
    awaiting: 'user',
    selection,
    ...(s.field?.portfolio
      ? {
          portfolio: {
            index: s.field.portfolio.index,
            screenshot: s.field.portfolio.screenshot,
          },
        }
      : {}),
  }
}

// Static, relocatable comparison. No generated text, raw references, remote
// resources or author metadata. The host chat owns the final decision.
function page(options, mobile, folder) {
  const titles = ['Desktop', 'Mobile', 'Another screen', 'Controls']
  const views = ['desktop', 'mobile', 'detail', 'controls']
    .map((key, i) => ({ key, title: titles[i] }))
    .filter((v) => options.every((o) => o[v.key]))
  for (const key of Object.keys(options[0]))
    if (/^view-[a-z][a-z0-9-]*$/.test(key) && options.every(o => o[key]))
      views.push({key, title: key.slice(5).replaceAll('-', ' ')})
  if (mobile) {
    views[0].title = 'Tablet'
    const extra = Object.keys(options[0])
      .filter((k) => /^scene\d+$/.test(k) && options.every((o) => o[k]))
      .map((key) => ({ key, title: 'Scene ' + key.slice(5) }))
    views.unshift(views.splice(1, 1)[0], ...extra)
  }
  if (options.every((o) => o.setup && o.play && o.outcome && !o.play_mobile)) {
    const fastGameViews = [
      { key: 'setup', title: 'Setup' },
      { key: 'play', title: 'Gameplay' },
      { key: 'outcome', title: 'Outcome' },
      { key: 'mobile', title: 'Mobile' },
      { key: 'controls', title: 'Controls and details' },
    ].filter((v) => options.every((o) => o[v.key]))
    views.splice(0, views.length, ...fastGameViews)
  } else if (options.every((o) => o.play_mobile)) {
    const screens = require('./games').screens
    const names = ['Setup', 'Gameplay', 'Outcome']
    const sizes = mobile ? ['mobile', 'desktop'] : ['desktop', 'mobile']
    const preview = sizes.flatMap((size, i) =>
      screens.map((k, j) => ({
        key: k + '_' + size,
        title:
          names[j] + (i ? ' (' + (mobile ? titles[0] : titles[1]) + ')' : ''),
      })),
    )
    views.splice(0, views.length, ...preview, {
      key: 'controls',
      title: 'Controls and details',
    })
  }
  if (options.every((o) => o.setup_after && o.outcome_after)) {
    const size = mobile ? 'mobile' : 'desktop'
    for (const [phase, title] of [
      ['setup', 'After selection'],
      ['outcome', 'After action'],
    ]) {
      const before = views.findIndex((v) => v.key === phase + '_' + size)
      views.splice(before + 1, 0, { key: phase + '_after', title })
    }
  }
  if (options.every((o) => o.cleanPlay))
    views.push({ key: 'cleanPlay', title: 'HUD off' })
  const title = 'Compare designs'
  const note =
    'Open a design to inspect it. Reply in chat with its letter or the changes you want.'
  return `<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:clamp(16px,3vw,54px);max-width:2200px;color:#191918;background:#f6f6f4;font:16px/1.45 system-ui,sans-serif}
h1{font-size:clamp(23px,3vw,38px);letter-spacing:-.04em;margin:0}p{margin:.5em 0 1.6em;color:#484846}
input{position:absolute;width:1px;height:1px;opacity:0}
label{display:inline-block;padding:10px 0;margin-right:1.6em;border-bottom:3px solid transparent;cursor:pointer}
input:checked+label{border-color:currentColor;font-weight:650}input:focus-visible+label{outline:2px solid;outline-offset:3px}
section{display:none;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:clamp(16px,2vw,40px);padding-top:22px;border-top:1px solid #ccc}
section:is(.mobile,[class^="scene"],[class$="_mobile"]){grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))}
figure{margin:0}figcaption{font-size:22px;font-weight:650;margin-bottom:8px}img{display:block;width:100%;height:auto;outline:1px solid #0001}
:is(.mobile,[class^="scene"],[class$="_mobile"]) figure{max-width:460px;margin:auto;margin-top:0}a{display:block;cursor:zoom-in}
@media(max-width:760px){section,section.mobile{grid-template-columns:1fr}label{margin-right:1em;font-size:14px}}
@media(max-width:500px){label{width:calc(50% - 6px);margin:0}}
${views.map(({ key }) => '#' + key + ':checked~section.' + key + '{display:grid}').join('\n')}
</style>
<h1>${title}</h1><p>${note}</p>
${options
  .filter((o) => o.liveHtml && folder)
  .map((o) => {
    const rel = path.relative(folder, o.liveHtml).split(path.sep).join('/')
    return `<p style="margin:.3em 0">${o.label} &nbsp; <a style="display:inline;cursor:pointer;color:#1d4ed8;text-decoration:underline" href="${rel}" target="_blank" rel="noopener">Open live interactive HTML prototype</a></p>`
  })
  .join('')}
${options
  .filter((o) => o.scene)
  .map(
    (o) =>
      `<p>${o.label} &nbsp; <a style="display:inline;cursor:pointer" download href="${path.basename(o.scene)}">Blender scene</a> &nbsp; <a style="display:inline;cursor:pointer" download href="${path.basename(o.views)}">Camera list</a></p>`,
  )
  .join('')}
${views.map(({ key, title }, i) => `<input type="radio" name="view" id="${key}" ${i ? '' : 'checked'}><label for="${key}">${title}</label>`).join('\n')}
${views
  .map(
    ({ key, title }) =>
      `<section class="${key}${mobile && key.endsWith('_after') ? ' mobile' : ''}" aria-label="${title}">${options
        .map((o) => {
          const file = path.basename(o[key])
          return `<figure><figcaption>${o.label}</figcaption><a href="${file}" target="_blank" rel="noopener"><img src="${file}" alt="${o.label} · ${title}"></a></figure>`
        })
        .join('\n')}</section>`,
  )
  .join('\n')}
</html>`
}
module.exports = { present, display, lookup }
